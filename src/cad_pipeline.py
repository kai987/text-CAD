"""Generate and validate the current CAD catalog before publishing (concept geometry only)."""
from __future__ import annotations
import argparse
import ast
from contextlib import contextmanager
from datetime import datetime
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import shlex
import shutil
import subprocess
import sys
import tempfile
from time import perf_counter
from zoneinfo import ZoneInfo
from cad_release import ROOT, RELEASE, artifact_paths, digest, source_paths, verify, verify_snapshot

GENERATORS = ['src/generate_redesign_plans.py', 'src/generate_attic_plan.py',
              'src/generate_structure_plan.py', 'src/generate_site_plan.py',
              'src/house_3d.py', 'src/generate_structural_variants.py',
              'src/generate_structural_cases.py', 'src/apartment_2ldk.py',
              'src/river_3d.py', 'src/generate_river_plans.py',
              'src/towers_3d.py', 'src/generate_tower_plans.py',
              'src/seto_bridge_3d.py', 'src/generate_seto_bridge_plans.py',
              'web/scripts/generate-plan-svg.py']
VALIDATORS = ['checks/validate_redesign_plans.py', 'checks/validate_jp_drafting.py',
              'checks/validate_3d.py', 'checks/validate_site.py', 'checks/validate_structure.py',
              'checks/validate_structural_variants.py', 'checks/validate_structural_cases.py',
              'checks/validate_apartment.py', 'checks/validate_fixtures.py',
              'checks/validate_furniture.py', 'checks/validate_outdoor_lighting.py',
              'checks/validate_glb_native.py', 'checks/validate_indoor_lighting.py',
              'checks/validate_river.py', 'checks/validate_towers.py',
              'checks/validate_seto_bridge.py']
UNIT_TESTS = ['checks/test_cad_release.py', 'checks/test_cad_pipeline.py', 'checks/test_orientation.py',
              'checks/test_step_transport.py', 'checks/test_attic_opening_rules.py',
              'checks/test_glb_export.py',
              'checks/test_attic_layout.py', 'checks/test_upper_layout.py',
              'checks/test_river_geometry.py',
              'checks/test_river_validation.py', 'checks/test_tower_drawings.py', 'checks/test_tower_parameters.py',
              'checks/test_seto_bridge.py',
              'checks/test_tokyo_tower_detail.py', 'checks/test_tokyo_tower_steel.py', 'checks/test_tokyo_tower_base.py', 'checks/test_tokyo_tower_outline.py', 'checks/test_tokyo_tower_r08.py', 'checks/test_tokyo_tower_r09.py', 'checks/test_tokyo_tower_r10.py', 'checks/test_tokyo_tower_r11.py', 'checks/test_skytree_detail.py', 'checks/test_skytree_outline.py', 'checks/test_tower_tubular.py',
              'analysis/test_house_review.py']

# Every CI group reads the same completed release. Heavy native geometry suites
# run in separate jobs, while this catalog retains the complete local suite.
NATIVE_UNIT_GROUPS = {
    'tokyo-r11': ['checks/test_tokyo_tower_r11.py'],
    'tokyo-r09': ['checks/test_tokyo_tower_r09.py'],
    'tokyo-r10': ['checks/test_tokyo_tower_r10.py'],
}
# Reading the two tower STEP files takes roughly as long as all other
# validators together. Start the long groups first on limited runner pools.
TOWER_VALIDATOR = 'checks/validate_towers.py'
VALIDATION_GROUPS = ('artifacts', 'tower-artifacts', 'core', *NATIVE_UNIT_GROUPS, 'analysis')


def validation_group(name: str) -> tuple[list[str], list[str]]:
    """Partition the authoritative validator/unit catalogs without omissions."""
    if name not in VALIDATION_GROUPS:
        raise ValueError(f'Unknown CAD validation group: {name}')
    native = {path for paths in NATIVE_UNIT_GROUPS.values() for path in paths}
    if name in ('artifacts', 'tower-artifacts'):
        towers = name == 'tower-artifacts'
        return [path for path in VALIDATORS if (path == TOWER_VALIDATOR) == towers], []
    if name == 'analysis':
        return [], [path for path in UNIT_TESTS if path.startswith('analysis/')]
    if name == 'core':
        return [], [path for path in UNIT_TESTS if path not in native and not path.startswith('analysis/')]
    return [], list(NATIVE_UNIT_GROUPS[name])

# The analysis tests call the freshness gate. Verify their inputs against the
# unpublished candidate in an isolated process, without creating a usable gate
# before every test has passed. The public --validate path always uses verify().
_CANDIDATE_TEST_RUNNER = '''
import json
import sys
import unittest
from unittest.mock import patch
sys.path.insert(0, 'src')
from cad_release import verify_snapshot
snapshot = json.load(sys.stdin)
with patch('analysis.house_review.verify', lambda root: verify_snapshot(root, snapshot)):
    suite = unittest.defaultTestLoader.loadTestsFromNames(sys.argv[1:])
    result = unittest.TextTestRunner(verbosity=2).run(suite)
sys.exit(0 if result.wasSuccessful() else 1)
'''


TOWER_MODELS = ('tokyo-tower', 'tokyo-skytree')
DRAWING_SCRIPTS = {
    'house': (*GENERATORS[:4], GENERATORS[-1]),
    'apartment': ('src/generate_apartment_plan.py',),
    'river': ('src/generate_river_plans.py',),
    'seto-ohashi': ('src/generate_seto_bridge_plans.py',),
}
DRAWING_MODELS = frozenset((*DRAWING_SCRIPTS, *TOWER_MODELS))
MODELS = ('house', 'apartment', 'river', *TOWER_MODELS, 'seto-ohashi')
_OUTPUT_ROOTS = ('DXF', 'STEP', 'GLB', 'output/pdf', 'output/svg',
                 'output/vector', 'output/review')
_VALIDATION_ONLY = {'src/cad_pipeline.py', 'src/cad_release.py'}

# Development selection is deliberately separate from the authoritative full
# release catalogs above. New checks must receive an owner here before this
# opt-in path can run; default regeneration and publication still use all of
# VALIDATORS and UNIT_TESTS. Shared validators may inspect retained inputs from
# another model, but an unrelated tower's expensive native suite is omitted.
MODEL_VALIDATORS = {
    'house': ('checks/validate_redesign_plans.py', 'checks/validate_jp_drafting.py',
              'checks/validate_3d.py', 'checks/validate_site.py', 'checks/validate_structure.py',
              'checks/validate_structural_variants.py', 'checks/validate_structural_cases.py',
              'checks/validate_fixtures.py', 'checks/validate_furniture.py',
              'checks/validate_outdoor_lighting.py', 'checks/validate_glb_native.py',
              'checks/validate_indoor_lighting.py'),
    'apartment': ('checks/validate_apartment.py', 'checks/validate_fixtures.py',
                  'checks/validate_furniture.py', 'checks/validate_outdoor_lighting.py',
                  'checks/validate_glb_native.py', 'checks/validate_indoor_lighting.py'),
    'river': ('checks/validate_river.py',),
    'tokyo-tower': ('checks/validate_towers.py',),
    'tokyo-skytree': ('checks/validate_towers.py',),
    'seto-ohashi': ('checks/validate_seto_bridge.py',),
}
COMMON_DEVELOPMENT_TESTS = ('checks/test_cad_release.py', 'checks/test_cad_pipeline.py',
                          'checks/test_orientation.py', 'checks/test_step_transport.py',
                          'checks/test_glb_export.py')
MODEL_UNIT_TESTS = {
    'house': ('checks/test_attic_opening_rules.py', 'checks/test_attic_layout.py',
              'checks/test_upper_layout.py', 'analysis/test_house_review.py'),
    'apartment': (),
    'river': ('checks/test_river_geometry.py', 'checks/test_river_validation.py'),
    'tokyo-tower': ('checks/test_tower_drawings.py', 'checks/test_tower_parameters.py',
                    'checks/test_tokyo_tower_detail.py', 'checks/test_tokyo_tower_steel.py',
                    'checks/test_tokyo_tower_base.py', 'checks/test_tokyo_tower_outline.py',
                    'checks/test_tokyo_tower_r08.py', 'checks/test_tokyo_tower_r09.py',
                    'checks/test_tokyo_tower_r10.py', 'checks/test_tokyo_tower_r11.py',
                    'checks/test_tower_tubular.py'),
    'tokyo-skytree': ('checks/test_tower_drawings.py', 'checks/test_tower_parameters.py',
                      'checks/test_skytree_detail.py', 'checks/test_skytree_outline.py',
                      'checks/test_tower_tubular.py'),
    'seto-ohashi': ('checks/test_seto_bridge.py',),
}


def development_commands(models: tuple[str, ...]) -> tuple[list[str], list[str]]:
    """Return an explicit, coverage-checked development subset, never a gate."""
    if not models or not set(models).issubset(MODELS):
        raise ValueError('Development validation requires known, explicitly selected models.')
    if set(MODEL_VALIDATORS) != set(MODELS) or set(MODEL_UNIT_TESTS) != set(MODELS):
        raise ValueError('Development model catalog does not cover every known model.')
    known_validators = {path for paths in MODEL_VALIDATORS.values() for path in paths}
    known_tests = {*COMMON_DEVELOPMENT_TESTS,
                   *(path for paths in MODEL_UNIT_TESTS.values() for path in paths)}
    if known_validators != set(VALIDATORS) or known_tests != set(UNIT_TESTS):
        raise ValueError('Development ownership catalog differs from the complete validation catalog.')
    validators = {path for model in models for path in MODEL_VALIDATORS[model]}
    tests = {*COMMON_DEVELOPMENT_TESTS,
             *(path for model in models for path in MODEL_UNIT_TESTS[model])}
    return ([path for path in VALIDATORS if path in validators],
            [path for path in UNIT_TESTS if path in tests])


def preflight_seto_manifest(manifest: dict) -> dict:
    """Reject cheap metadata/specification errors without loading a CAD kernel.

    This is not a saved-solid, contact or clearance audit. The full native
    validators still run after generation, including in development checks.
    """
    try:
        restored = json.loads(json.dumps(manifest, ensure_ascii=False, allow_nan=False))
    except (TypeError, ValueError) as error:
        raise ValueError(f'Seto metadata is not finite JSON data: {error}') from error
    if restored != manifest:
        raise ValueError('Seto metadata changes during JSON round-trip; use JSON-compatible lists and keys.')
    if (not isinstance(manifest, dict) or manifest.get('model_id') != 'seto-ohashi'
            or manifest.get('id') != 'seto-ohashi' or manifest.get('units') != 'mm'):
        raise ValueError('Seto metadata identity or units are invalid.')
    parts = manifest.get('components')
    if (not isinstance(parts, list) or not parts or type(manifest.get('component_count')) is not int
            or manifest['component_count'] != len(parts)):
        raise ValueError('Seto metadata component count is invalid.')
    groups = manifest.get('groups')
    if not isinstance(groups, list) or any(not isinstance(group, dict) for group in groups):
        raise ValueError('Seto metadata groups are invalid.')
    group_ids = [group.get('id') for group in groups]
    if (any(not isinstance(name, str) or not name for name in group_ids)
            or len(group_ids) != len(set(group_ids))):
        raise ValueError('Seto metadata group identities are invalid.')

    def number(value):
        # JSON's allow_nan=False already rejects nonfinite values recursively.
        return type(value) in (int, float)
    def vector(value, size, label):
        if not isinstance(value, list) or len(value) != size or not all(number(item) for item in value):
            raise ValueError(f'Seto {label} requires {size} finite numeric coordinates.')
        return value
    def positive(part, key):
        if not number(part.get(key)) or part[key] <= 0:
            raise ValueError(f'Seto {part.get("name", "shape")} requires positive {key}.')
    def bounds(value, label):
        row = vector(value, 6, label)
        if any(row[index+3] <= row[index] for index in range(3)):
            raise ValueError(f'Seto {label} has nonpositive volume bounds.')
    def prism(part):
        outline = part.get('outline')
        if not isinstance(outline, list) or len(outline) < 3:
            raise ValueError('Seto prism outline requires at least three vertices.')
        for point in outline:
            vector(point, 3, 'prism outline')
        direction = vector(part.get('extrusion'), 3, 'prism extrusion')
        if not any(direction):
            raise ValueError('Seto prism extrusion must be nonzero.')
    names = set()
    counts = {group: 0 for group in group_ids}
    for part in parts:
        if not isinstance(part, dict):
            raise ValueError('Seto components must be objects.')
        name, group, kind = part.get('name'), part.get('group'), part.get('kind')
        if not isinstance(name, str) or not name.strip() or name in names:
            raise ValueError('Seto component names must be nonempty and unique.')
        if not isinstance(group, str) or group not in counts or not name.startswith(group + ':'):
            raise ValueError(f'Seto component group does not match its name: {name}')
        names.add(name); counts[group] += 1
        if kind == 'box':
            bounds(part.get('bounds'), name)
        elif kind == 'beam':
            a = vector(part.get('start'), 3, 'beam start')
            b = vector(part.get('end'), 3, 'beam end')
            if a == b:
                raise ValueError(f'Seto beam has zero length: {name}')
            positive(part, 'width_mm'); positive(part, 'depth_mm')
        elif kind == 'prism':
            prism(part)
        elif kind == 'island':
            vector(part.get('centre'), 2, 'island centre')
            radii = vector(part.get('radii'), 2, 'island radii')
            if any(value <= 0 for value in radii):
                raise ValueError(f'Seto island radii must be positive: {name}')
            positive(part, 'height_mm')
        elif kind == 'anchorage':
            outline = part.get('outline_xz')
            if not isinstance(outline, list) or len(outline) < 3:
                raise ValueError(f'Seto anchorage outline is invalid: {name}')
            for point in outline:
                vector(point, 2, 'anchorage outline')
            positive(part, 'width_mm')
        elif kind == 'tower_column':
            low = vector(part.get('base_centre_mm'), 3, 'column base')
            high = vector(part.get('top_centre_mm'), 3, 'column top')
            for key in ('width_mm', 'side_width_mm', 'core_depth_mm', 'base_depth_mm', 'top_depth_mm'):
                positive(part, key)
            if (high[2] <= low[2] or part['width_mm'] <= part['side_width_mm']
                    or min(part['base_depth_mm'], part['top_depth_mm']) <= part['core_depth_mm']):
                raise ValueError(f'Seto tower column sections or levels are invalid: {name}')
        else:
            raise ValueError(f'Unsupported Seto component kind: {kind}')
        cuts, recesses = part.get('clearance_cuts', []), part.get('surface_recesses', [])
        if (not isinstance(cuts, list) or not isinstance(recesses, list)
                or any(not isinstance(item, dict) for item in [*cuts, *recesses])):
            raise ValueError(f'Seto cut/recess specifications are invalid: {name}')
        for cut in cuts:
            bounds(cut.get('bounds'), 'clearance cut')
        for recess in recesses:
            prism(recess)
    if any(type(group.get('count')) is not int or group['count'] != counts[group['id']] for group in groups):
        raise ValueError('Seto group counts do not match named components.')
    return {'model_id': 'seto-ohashi', 'revision': manifest.get('revision'),
            'components': len(parts), 'check': 'JSON/specification preflight; no CAD kernel'}


_SETO_PREFLIGHT = '''
import json
import sys
sys.path.insert(0, 'src')
from cad_pipeline import preflight_seto_manifest
from lib.seto_bridge_geometry import geometry_manifest
print(json.dumps(preflight_seto_manifest(geometry_manifest()), ensure_ascii=False))
'''


def run_model_preflight(models: tuple[str, ...], *, root: Path) -> None:
    if 'seto-ohashi' in models:
        print('CAD pipeline: Seto metadata preflight (no native CAD)', flush=True)
        subprocess.run([sys.executable, '-c', _SETO_PREFLIGHT], cwd=root, check=True,
                       env={**os.environ, 'CADGEN_DAEMON': '0'})


def generation_commands(models: tuple[str, ...], *, drawings_only: bool = False) -> list[str]:
    """Select complete model outputs; shared validators always run afterward."""
    selected = set(models)
    if drawings_only:
        if not selected or not selected.issubset(DRAWING_MODELS):
            raise ValueError('--drawings-only requires a nonempty selection of supported drawing models.')
        scripts = {path for model in selected for path in DRAWING_SCRIPTS.get(model, ())}
        commands = []
        for cmd in generation_commands(models):
            if cmd == 'src/apartment_2ldk.py':
                commands.extend(DRAWING_SCRIPTS['apartment'])
            elif cmd in scripts or cmd.split()[0] == 'src/generate_tower_plans.py':
                commands.append(cmd)
        return commands
    commands = []
    for path in GENERATORS:
        if path in GENERATORS[:7] or path == 'web/scripts/generate-plan-svg.py':
            if 'house' in selected:
                commands.append(path)
        elif path == 'src/apartment_2ldk.py':
            if 'apartment' in selected:
                commands.append(path)
        elif path in ('src/river_3d.py', 'src/generate_river_plans.py'):
            if 'river' in selected:
                commands.append(path)
        elif path in ('src/seto_bridge_3d.py', 'src/generate_seto_bridge_plans.py'):
            if 'seto-ohashi' in selected:
                commands.append(path)
        else:
            towers = [model for model in TOWER_MODELS if model in selected]
            if len(towers) == 2:
                commands.append(path)
            elif towers:
                flag = '--tower' if path == 'src/towers_3d.py' else '--model'
                commands.append(f'{path} {flag} {towers[0]}')
    return commands


def artifact_model(path: str) -> str:
    """Catalog ownership, including retained historical house supplements."""
    name = Path(path).name
    for prefix, model in [('apartment_2ldk', 'apartment'), ('river_demo', 'river'),
                          ('tokyo_tower', 'tokyo-tower'), ('tokyo_skytree', 'tokyo-skytree'),
                          ('seto_ohashi', 'seto-ohashi')]:
        if name.startswith(prefix):
            return model
    return 'house'


def _verification_source(path: str) -> bool:
    return path in _VALIDATION_ONLY or path.startswith('checks/')


def _shared_drawing_imports(tree):
    """Follow globals used by the imported Drawing/FONT API of the legacy CLI.

    Its standalone floor generators also import the house sheets. Importers
    of the primitives do not call those generators.
    """
    needed = {'Drawing', 'FONT'}
    pending = list(tree.body)
    included = []
    while pending:
        deferred = []
        for stmt in pending:
            if isinstance(stmt, (ast.Import, ast.ImportFrom)):
                defines = {alias.asname or alias.name for alias in stmt.names}
            elif isinstance(stmt, (ast.FunctionDef, ast.ClassDef)):
                defines = {stmt.name}
            elif isinstance(stmt, ast.Assign):
                defines = {t.id for t in stmt.targets if isinstance(t, ast.Name)}
            else:
                continue
            if needed.isdisjoint(defines):
                deferred.append(stmt)
            else:
                included.append(stmt)
                needed.update(n.id for n in ast.walk(stmt) if isinstance(n, ast.Name))
        if len(deferred) == len(pending):
            break
        pending = deferred
    return ast.Module(body=included, type_ignores=[])


def dependency_sources(root: Path, model: str, *, commands=None) -> set[str]:
    """Trace generation inputs, including local imports inside functions."""
    all_sources = set(source_paths(root))
    roots = generation_commands((model,)) if commands is None else commands
    pending = [(shlex.split(command)[0], False) for command in roots]
    visited = set()
    excluded = ({'src/lib/skytree_detail.py', 'src/lib/skytree_outline.py', 'src/lib/skytree_parameters.py'} if model == 'tokyo-tower'
                else {'src/lib/tokyo_tower_envelope.py', 'src/lib/tokyo_tower_detail.py', 'src/lib/tokyo_tower_steel.py', 'src/lib/tokyo_tower_parameters.py'} if model == 'tokyo-skytree'
                else set())
    if model == 'apartment' and commands is not None:
        # The full apartment CLI delegates only its 2D outputs to this module.
        excluded.add('src/generate_apartment_plan.py')
    result = set()
    while pending:
        path, primitives_only = pending.pop()
        if (path, primitives_only) in visited or path in excluded or path not in all_sources:
            continue
        visited.add((path, primitives_only))
        result.add(path)
        module_parts = Path(path).relative_to('src').with_suffix('').parts if path.startswith('src/') else ()
        tree = ast.parse((root/path).read_text(), filename=path)
        if primitives_only:
            tree = _shared_drawing_imports(tree)
        for node in ast.walk(tree):
            names = []
            if isinstance(node, ast.Import):
                names = [alias.name for alias in node.names]
            elif isinstance(node, ast.ImportFrom):
                base = list(module_parts[:-node.level]) if node.level else []
                if node.module:
                    base += node.module.split('.')
                names = ['.'.join(base), *['.'.join([*base, alias.name]) for alias in node.names]]
            for name in names:
                candidate = 'src/' + name.replace('.', '/') + '.py'
                if candidate in all_sources:
                    shared = (name == "generate_plans" and isinstance(node, ast.ImportFrom)
                              and {a.name for a in node.names} <= {"Drawing", "FONT"})
                    pending.append((candidate, shared))
    return result


def _hashes(root: Path, paths: list[str]) -> dict[str, str]:
    for relative in paths:
        path = root/relative
        if path.is_symlink() or not path.resolve().is_relative_to(root.resolve()):
            raise ValueError(f'CAD input must be a regular file inside the repository: {relative}')
    return {path: digest(root/path) for path in paths}


def native_model_contract(model: str) -> dict:
    """Use the model's authoritative source list, never its cached metadata."""
    from lib.tower_geometry import TOWERS, geometry_source_paths
    stem = TOWERS[model]['file_stem']
    step, glb = f'STEP/{stem}.step', f'GLB/{stem}.glb'
    return {'manifest': f'output/review/{stem}_manifest.json',
            'artifacts': [step, step + '.json', glb],
            'model_artifacts': [step, glb],
            'sources': [*geometry_source_paths(model), 'src/towers_3d.py']}


def verify_reusable_native_inputs(root: Path, previous: dict, models: tuple[str, ...]) -> dict:
    """Authenticate existing native inputs against the completed release.

    This mode cannot repair/rebind a manifest or regenerate a native model.
    Geometry, exporter, native bytes, sidecars and the model manifest itself
    must all be unchanged. Only drawing sources/outputs may be regenerated.
    """
    generation_commands(models, drawings_only=True)  # Validate even direct callers.
    if (previous.get('schema_version') != 1 or not previous.get('validation_commands')
            or not previous.get('unit_test_commands')
            or not isinstance(previous.get('sources'), dict)
            or not isinstance(previous.get('artifacts'), dict)):
        raise ValueError('A completed previous CAD release is required to reuse native artifacts.')
    result = {'artifacts': {}, 'sources': {}}
    for model in models:
        if model in DRAWING_SCRIPTS:
            # Authenticate every skipped generator and its transitive inputs,
            # plus its saved native exports, against the previous release.
            native = [cmd for cmd in generation_commands((model,)) if cmd not in DRAWING_SCRIPTS[model]]
            source_names = dependency_sources(root, model, commands=native) | set(native) | {'requirements.txt'}
            if model == 'house':
                stems = ['house_3d', 'structure_W', 'structure_S', 'structure_RC']
                metadata = ['house_3d_assumptions_R01', 'engineering_inputs_R06', 'regulatory_profiles_R07',
                            'structural_variants_R07', 'structural_cases_R07']
                metadata += [f'cases/{city}_{system}_R07' for city in ('tokyo','osaka','kyoto','nagoya')
                             for system in ('W','S','RC')]
            elif model == 'apartment':
                stems = ['apartment_2ldk']
                metadata = ['apartment_2ldk_manifest']
            else:
                stems = ['river_demo' if model == 'river' else 'seto_ohashi']
                metadata = [stems[0] + '_manifest']
            outputs = [f'output/review/{stem}.json' for stem in metadata]
            for stem in stems:
                outputs.extend((f'STEP/{stem}.step', f'STEP/{stem}.step.json', f'GLB/{stem}.glb'))
            for section, names in [('sources', source_names), ('artifacts', outputs)]:
                current = _hashes(root, sorted(names))
                for name, actual in current.items():
                    if previous[section].get(name) != actual:
                        raise ValueError(f'Native {section} differs from the completed release: {name}')
                result[section].update(current)
            continue
        contract = native_model_contract(model)
        paths = [contract['manifest'], *contract['artifacts']]
        try:
            artifacts = _hashes(root, paths)
            sources = _hashes(root, contract['sources'])
        except (OSError, ValueError) as error:
            raise ValueError(f'Cannot reuse native inputs for {model}: {error}') from error
        for path, actual in artifacts.items():
            if previous['artifacts'].get(path) != actual:
                raise ValueError(f'Native artifact differs from the completed release: {path}')
        for path, actual in sources.items():
            if previous['sources'].get(path) != actual:
                raise ValueError(f'Native source differs from the completed release: {path}')
        manifest = json.loads((root/contract['manifest']).read_text())
        if manifest.get('id') != model:
            raise ValueError(f'Native model identity does not match {model}.')
        bindings = manifest.get('source_sha256')
        if not isinstance(bindings, dict) or set(bindings) != set(contract['sources']):
            raise ValueError(f'Native model source binding catalog differs: {model}')
        for path, actual in sources.items():
            if bindings[path] != actual:
                raise ValueError(f'Native model source binding differs: {path}')
        records = manifest.get('artifacts')
        if not isinstance(records, dict) or set(records) != set(contract['model_artifacts']):
            raise ValueError(f'Native model artifact binding catalog differs: {model}')
        for path in contract['model_artifacts']:
            expected = {'bytes': (root/path).stat().st_size, 'sha256': artifacts[path]}
            if records[path] != expected:
                raise ValueError(f'Native model artifact binding differs: {path}')
        result['artifacts'].update(artifacts)
        result['sources'].update(sources)
    return result


def guard_reused_native_inputs(root: Path, snapshot: dict) -> None:
    """A drawing generator/validator/test may not change a reused input."""
    for section in ('artifacts', 'sources'):
        expected = snapshot[section]
        try:
            current = _hashes(root, list(expected))
        except (OSError, ValueError) as error:
            raise ValueError(f'Reused native inputs changed during staging: {error}') from error
        for path, actual in current.items():
            if actual != expected[path]:
                raise ValueError(f'Reused native inputs changed during staging: {path}')


def check_scope(root: Path, previous: dict, models: tuple[str, ...], *, refresh: bool = False) -> None:
    """Never rebind a source change whose generated consumers were not selected."""
    if previous.get('schema_version') != 1 or not previous.get('validation_commands'):
        raise ValueError('A completed previous CAD release is required for a scoped operation.')
    sources = _hashes(root, source_paths(root))
    changed = {path for path in sources.keys() | previous['sources'].keys()
               if sources.get(path) != previous['sources'].get(path)}
    for path in sorted(changed):
        if _verification_source(path):
            continue
        if refresh:
            raise ValueError(f'Cannot refresh changed generation or analysis source: {path}; regenerate its models.')
        consumers = {model for model in MODELS if path in dependency_sources(root, model)}
        if not consumers or not consumers.issubset(models):
            detail = ', '.join(sorted(consumers - set(models))) or 'unknown dependency'
            raise ValueError(f'Source {path} also requires regeneration of {detail}; select the affected models or --model all.')
    current = set(artifact_paths(root))
    for path in sorted(current | previous['artifacts'].keys()):
        if not refresh and artifact_model(path) in models:
            continue
        if path not in current or previous['artifacts'].get(path) != digest(root/path):
            raise ValueError(f'Unselected CAD artifact changed: {path}; restore it or regenerate its model.')


def _validation_reports(root: Path):
    return sorted(path.relative_to(root).as_posix()
                  for path in (root/'output/review').glob('*validation*.json'))


def _output_paths(root: Path) -> list[str]:
    result = []
    for directory in _OUTPUT_ROOTS:
        for path in (root/directory).glob('**/*'):
            if path.is_file() and 'validation' not in path.stem and path.name != Path(RELEASE).name:
                if path.is_symlink():
                    raise ValueError(f'CAD output must not be a symlink: {path}')
                result.append(path.relative_to(root).as_posix())
    if (root/'web/src/plan-preview-metadata.json').is_file():
        result.append('web/src/plan-preview-metadata.json')
    return sorted(result)


@contextmanager
def staged_tree(root: Path, *, keep_failed: bool = False):
    """Copy inputs, retaining failed generation candidates for diagnosis."""
    stage = Path(tempfile.mkdtemp(prefix='text-cad-stage-'))
    completed = False
    try:
        for name in ('src', 'checks', 'analysis', 'references', 'rust', 'docs',
                     'DXF', 'STEP', 'GLB', 'output', 'web/scripts', 'web/src'):
            source = root/name
            if source.is_dir():
                shutil.copytree(source, stage/name,
                                ignore=shutil.ignore_patterns('__pycache__', 'target', '*.pyc'))
        for name in ('requirements.txt', 'README.md', 'README.ja.md', 'README.en.md'):
            if (root/name).is_file():
                shutil.copy2(root/name, stage/name)
        yield stage
        completed = True
    finally:
        if completed or not keep_failed:
            shutil.rmtree(stage, ignore_errors=True)
        else:
            print(f'CAD candidate retained after failure: {stage}', file=sys.stderr, flush=True)


def _replace_bytes(path: Path, source: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(prefix=f'.{path.name}.cad-', dir=path.parent, delete=False) as pending:
        temporary = Path(pending.name)
    try:
        shutil.copy2(source, temporary)
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def promote_outputs(root: Path, stage: Path, paths: list[str]) -> None:
    """Publish the gate last; rollback all replaced files on a caught failure.

    Multi-file replacement cannot be one filesystem rename. While promotion is
    in progress no valid gate exists, so concurrent builds fail closed.
    """
    destinations = [*paths, RELEASE]
    with tempfile.TemporaryDirectory(prefix='text-cad-rollback-', dir=root.parent) as temporary:
        backup = Path(temporary)
        existed = set()
        for relative in destinations:
            target = root/relative
            if target.is_symlink() or not target.resolve().is_relative_to(root.resolve()):
                raise ValueError(f'CAD destination must be inside the repository and not a symlink: {relative}')
            if target.is_file():
                existed.add(relative)
                (backup/relative).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(target, backup/relative)
        (root/RELEASE).unlink(missing_ok=True)
        replaced = []
        try:
            for relative in destinations:
                replaced.append(relative)
                _replace_bytes(root/relative, stage/relative)
        except BaseException:
            # Restore the previous gate only after its full artifact set.
            for relative in [*reversed([p for p in replaced if p != RELEASE]), RELEASE]:
                if relative in existed:
                    _replace_bytes(root/relative, backup/relative)
                else:
                    (root/relative).unlink(missing_ok=True)
            raise


def run(paths: list[str], *, root: Path | None = None) -> None:
    root = ROOT if root is None else root
    for path in paths:
        print(f'CAD pipeline: {path}', flush=True)
        subprocess.run([sys.executable, *shlex.split(path)], cwd=root, check=True,
                       env={**os.environ, 'CADGEN_DAEMON': '0'})


def run_unit_tests(snapshot: dict | None = None, *, root: Path | None = None,
                   tests: list[str] | None = None) -> None:
    root = ROOT if root is None else root
    # Keep provenance analysis independent of native CAD kernels and mutable
    # fixture imports. Both processes verify the same unpublished candidate.
    catalog = UNIT_TESTS if tests is None else tests
    groups = [('CAD', [p for p in catalog if not p.startswith('analysis/')]),
              ('analysis', [p for p in catalog if p.startswith('analysis/')])]
    for label, tests in groups:
        if not tests:
            continue
        print(f'CAD pipeline: Python {label} unit tests', flush=True)
        if snapshot is None:
            command = [sys.executable, '-m', 'unittest', *tests, '-v']
            kwargs = {}
        else:
            verify_snapshot(root, snapshot)
            names = [path.removesuffix('.py').replace('/', '.') for path in tests]
            command = [sys.executable, '-c', _CANDIDATE_TEST_RUNNER, *names]
            kwargs = {'input': json.dumps(snapshot), 'text': True}
        subprocess.run(command, cwd=root, check=True,
                       env={**os.environ, 'CADGEN_DAEMON': '0'}, **kwargs)
        if snapshot is not None:
            verify_snapshot(root, snapshot)


def run_validation_group(name: str, *, root: Path | None = None) -> None:
    """Read-only CI entry point, guarded before and after one complete group."""
    root = ROOT if root is None else root
    validators, tests = validation_group(name)
    gate_bytes = (root/RELEASE).read_bytes()
    snapshot = json.loads(gate_bytes)
    print(json.dumps(verify_snapshot(root, snapshot), ensure_ascii=False), flush=True)
    try:
        if validators:
            run(validators, root=root)
        if tests:
            run_unit_tests(root=root, tests=tests)
    finally:
        verify_snapshot(root, snapshot)
        if (root/RELEASE).read_bytes() != gate_bytes:
            raise RuntimeError('CAD release changed during grouped validation.')


def validate_development_models(models: tuple[str, ...], *, root: Path | None = None) -> dict:
    """Check selected saved models privately without publishing their state.

    Generation may have made selected outputs newer than the production gate.
    Existing dependency ownership still rejects changed unselected consumers.
    All checks run in a disposable stage, so even validator reports stay out
    of live previews. An ephemeral source/artifact snapshot serves only the
    unit-test freshness guards; it is never written as cad_release.json.
    """
    root = ROOT if root is None else root
    validators, tests = development_commands(models)
    started = perf_counter()
    gate_path = root/RELEASE
    if gate_path.is_symlink() or not gate_path.resolve().is_relative_to(root.resolve()):
        raise ValueError('The existing CAD release must be a regular file inside the repository.')
    gate_bytes = gate_path.read_bytes()
    previous = json.loads(gate_bytes)
    check_scope(root, previous, models)
    sources = _hashes(root, source_paths(root))
    outputs = _hashes(root, _output_paths(root))

    def unchanged(target: Path, expected_sources: dict, expected_outputs: dict, *, live=False):
        try:
            same = (expected_sources == _hashes(target, source_paths(target))
                    and expected_outputs == _hashes(target, _output_paths(target)))
            gate_same = ((target/RELEASE).read_bytes() == gate_bytes) if live else not (target/RELEASE).exists()
        except (OSError, ValueError) as error:
            raise RuntimeError('CAD inputs changed during development validation; no release was updated.') from error
        if not same or not gate_same:
            raise RuntimeError('CAD inputs changed during development validation; no release was updated.')

    try:
        with staged_tree(root) as stage:
            (stage/RELEASE).unlink()
            stage_sources = _hashes(stage, source_paths(stage))
            stage_outputs = _hashes(stage, _output_paths(stage))
            if stage_sources != sources or stage_outputs != outputs:
                raise RuntimeError('CAD inputs changed while staging development validation.')
            try:
                run_model_preflight(models, root=stage)
                unchanged(stage, stage_sources, stage_outputs)
                run(validators, root=stage)
                unchanged(stage, stage_sources, stage_outputs)
                # This context verifies current bytes before/after tests. It
                # records the checks selected here, not full-release success.
                context = {**previous, 'operation': 'development_validation_context',
                           'selected_models': list(models), 'validation_commands': validators,
                           'unit_test_commands': tests, 'sources': stage_sources,
                           'artifacts': _hashes(stage, artifact_paths(stage))}
                run_unit_tests(context, root=stage, tests=tests)
            finally:
                unchanged(stage, stage_sources, stage_outputs)
    finally:
        unchanged(root, sources, outputs, live=True)
    result = {'operation': 'model_development_validation', 'status': 'passed',
              'development_only': True, 'release_ready': False, 'production_gate_updated': False,
              'models': list(models), 'validation_commands': validators, 'unit_test_commands': tests,
              'selected_artifacts': [path for path in artifact_paths(root) if artifact_model(path) in models],
              'duration_seconds': round(perf_counter()-started, 3),
              'next_step': 'Run the complete cad_pipeline --regenerate or --refresh-validation before publication.'}
    print(json.dumps(result, ensure_ascii=False), flush=True)
    return result


def build_release(root: Path, commands: list[str], models: tuple[str, ...], *, refresh: bool = False) -> dict:
    font = Path(os.environ.get('TEXT_CAD_CJK_FONT', '/System/Library/Fonts/Supplemental/Arial Unicode.ttf'))
    plan = json.loads((root/'output/review/design_manifest.json').read_text())
    model = json.loads((root/'output/review/house_3d_assumptions_R01.json').read_text())
    return {
        'schema_version': 1, 'drawing_revision': plan['drawing_revision'], 'model_revision': model['revision'],
        'generated_at': datetime.now(ZoneInfo('Asia/Tokyo')).isoformat(),
        'scope': 'Current house, apartment, river, Tokyo landmarks and Seto Ohashi reference geometry/drawings. No survey, engineering or regulatory approval.',
        'generation_commands': commands, 'validation_commands': VALIDATORS,
        'unit_test_commands': UNIT_TESTS, 'selected_models': list(models),
        'operation': 'validation_refresh' if refresh else 'staged_regeneration',
        'toolchain': {'python': platform.python_version(), 'platform': platform.system(),
                     'packages': {name: importlib.metadata.version(name) for name in
                                  ['cadgen', 'build123d', 'ezdxf', 'shapely', 'reportlab', 'PyMuPDF']},
                     'font': {'name': font.name, 'sha256': digest(font)}},
        'sources': _hashes(root, source_paths(root)),
        'artifacts': _hashes(root, artifact_paths(root)),
    }


def regenerate(models: tuple[str, ...], *, refresh: bool = False, drawings_only: bool = False) -> None:
    root = ROOT
    if drawings_only and refresh:
        raise ValueError('--drawings-only applies only to --regenerate.')
    previous = json.loads((root/RELEASE).read_text()) if (root/RELEASE).is_file() else None
    reused_native = verify_reusable_native_inputs(root, previous or {}, models) if drawings_only else None
    if refresh or drawings_only or set(models) != set(MODELS):
        check_scope(root, previous or {}, models, refresh=refresh)
    source_snapshot = _hashes(root, source_paths(root))
    output_snapshot = _hashes(root, _output_paths(root))
    reports_before = _hashes(root, _validation_reports(root)) if not refresh else {}
    gate_snapshot = (root/RELEASE).read_bytes() if (root/RELEASE).is_file() else None
    commands = [] if refresh else generation_commands(models, drawings_only=drawings_only)
    with staged_tree(root, keep_failed=True) as stage:
        (stage/RELEASE).unlink(missing_ok=True)
        if not refresh:
            run_model_preflight(models, root=stage)
        run(commands, root=stage)
        if reused_native is not None:
            guard_reused_native_inputs(stage, reused_native)
        run(VALIDATORS, root=stage)
        if reused_native is not None:
            guard_reused_native_inputs(stage, reused_native)
        candidate = build_release(stage, commands, models, refresh=refresh)
        if reused_native is not None:
            candidate.update(operation='staged_drawings_regeneration', drawings_only=True,
                             reused_native_artifacts=reused_native['artifacts'],
                             reused_native_sources=reused_native['sources'])
        if refresh:
            # These bytes were authored previously. Retain their generation
            # timestamp/toolchain/commands; record this runner as validation.
            validation = candidate
            candidate = {**previous, 'operation': 'validation_refresh',
                         'validated_at': validation['generated_at'],
                         'validation_toolchain': validation['toolchain'],
                         **{key: validation[key] for key in ('validation_commands', 'unit_test_commands',
                                                            'selected_models', 'sources', 'artifacts')}}
            candidate.setdefault('generation_commands', [])
        run_unit_tests(candidate, root=stage)
        if reused_native is not None:
            guard_reused_native_inputs(stage, reused_native)
        from cad_release import verify_snapshot
        verify_snapshot(stage, candidate)
        # Editors may keep working while an expensive export runs. Never
        # overwrite their changed sources, outputs or previous release gate.
        if source_snapshot != _hashes(root, source_paths(root)) or output_snapshot != _hashes(root, _output_paths(root)):
            raise RuntimeError('CAD sources or outputs changed during staging; live files were not replaced.')
        if gate_snapshot != ((root/RELEASE).read_bytes() if (root/RELEASE).is_file() else None):
            raise RuntimeError('CAD release changed during staging; live files were not replaced.')
        stage_outputs = _output_paths(stage)
        removed = set(output_snapshot) - set(stage_outputs)
        if removed:
            raise ValueError(f'Staged generation removed an existing CAD output: {sorted(removed)[0]}')
        changed = [path for path in stage_outputs
                   if output_snapshot.get(path) != digest(stage/path)]
        if refresh and changed:
            raise ValueError(f'Validation refresh changed CAD output: {changed[0]}')
        if drawings_only:
            for path in changed:
                if path.startswith(('STEP/', 'GLB/')):
                    raise ValueError(f'Drawings-only generation changed a native output: {path}')
        if not refresh:
            for path in changed:
                if artifact_model(path) not in models:
                    raise ValueError(f'Scoped generation changed an unselected output: {path}')
        if not refresh:
            # Reports with embedded DXF/PDF hashes must travel with the drawings.
            # They remain outside the release hash catalog (some record run times).
            for path in _validation_reports(stage):
                if digest(stage/path) != reports_before.get(path):
                    current = digest(root/path) if (root/path).is_file() else None
                    if current != reports_before.get(path):
                        raise RuntimeError(f'CAD validation report changed during staging: {path}')
                    changed.append(path)
        (stage/RELEASE).write_text(json.dumps(candidate, ensure_ascii=False, indent=2)+'\n')
        promote_outputs(root, stage, changed)
    print(json.dumps(verify(root), ensure_ascii=False), flush=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--regenerate', action='store_true', help='Rebuild house, apartment, river and landmark outputs, validate, then record provenance.')
    parser.add_argument('--validate', action='store_true', help='Verify provenance first, then validate saved CAD; never bless modified inputs.')
    parser.add_argument('--validate-model', action='store_true', help='Development only: privately validate explicitly selected saved models without updating the production release gate.')
    parser.add_argument('--validation-group', choices=VALIDATION_GROUPS,
                        help='Run one read-only CI group from the complete validation catalog.')
    parser.add_argument('--refresh-validation', action='store_true', help='Revalidate unchanged saved CAD after pipeline/check-only changes; generation and analysis changes are rejected.')
    parser.add_argument('--model', choices=['all', *MODELS], action='append', help='Model to regenerate or development-validate; repeat for shared dependencies. Regeneration defaults to all.')
    parser.add_argument('--drawings-only', action='store_true', help='Regenerate selected drawings, reusing strictly verified unchanged native artifacts.')
    parser.add_argument('--dry-run', action='store_true', help='Print selected generation commands without changing any files.')
    args = parser.parse_args()
    if sum((args.regenerate, args.validate, args.validate_model, args.refresh_validation)) != 1:
        parser.error('Choose exactly one of --regenerate, --validate, --validate-model or --refresh-validation.')
    if (args.model or args.dry_run) and not (args.regenerate or args.validate_model):
        parser.error('--model and --dry-run apply only to --regenerate or --validate-model.')
    if args.validate_model and (not args.model or 'all' in args.model):
        parser.error('--validate-model requires explicit --model selections; use --validate for the complete release.')
    if args.validation_group and not args.validate:
        parser.error('--validation-group applies only to --validate.')
    if args.drawings_only and not args.regenerate:
        parser.error('--drawings-only applies only to --regenerate.')
    models = tuple(MODELS if not args.model or 'all' in args.model else [model for model in MODELS if model in args.model])
    if args.drawings_only and not args.model:
        parser.error('--drawings-only requires --model with a model name or all.')
    if args.dry_run:
        if args.validate_model:
            validators, tests = development_commands(models)
            print(json.dumps({'operation': 'model_development_validation', 'development_only': True,
                              'release_ready': False, 'models': models, 'staged': True,
                              'generation_commands': [], 'preflight_models': [model for model in models if model == 'seto-ohashi'],
                              'validation_commands': validators, 'unit_test_commands': tests}, ensure_ascii=False, indent=2))
            return
        print(json.dumps({'models': models, 'generation_commands': generation_commands(models, drawings_only=args.drawings_only),
                          'validation_commands': VALIDATORS, 'staged': True}, ensure_ascii=False, indent=2))
        return
    if args.validate_model:
        validate_development_models(models)
        return
    if args.validate:
        if args.validation_group:
            run_validation_group(args.validation_group)
            return
        print(json.dumps(verify(), ensure_ascii=False), flush=True)
        run(VALIDATORS)
        run_unit_tests()
        return
    regenerate(models, refresh=args.refresh_validation, drawings_only=args.drawings_only)


if __name__ == '__main__':
    main()
