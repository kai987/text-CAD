from pathlib import Path
import subprocess
import tempfile
import unittest

from prepared_key import payload_key


class PreparedKeyTests(unittest.TestCase):
    def test_key_tracks_real_payloads_and_generators_not_validation_provenance(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            subprocess.run(["git", "init", "-q", folder], check=True)

            def stage(path, text):
                file = root / path
                file.parent.mkdir(exist_ok=True, parents=True)
                file.write_text(text)
                subprocess.run(["git", "-C", folder, "add", "--", path], check=True)
                return payload_key(root)

            key = stage("GLB/model.glb", "original")
            for path in ["checks/test_drawings.py", "src/cad_pipeline.py", "src/cad_release.py",
                         "output/review/cad_release.json", "web/e2e/bridge.spec.ts"]:
                self.assertEqual(stage(path, "validation update"), key, path)
            for path in ["GLB/model.glb", "STEP/tower.step", "DXF/site.dxf",
                         "output/review/design_manifest.json", "models/temple_of_heaven/manifest.json",
                         "web/scripts/artifact-transport.mjs", "web/src/temple-model.ts",
                         "web/src/cad-outlines.ts", "web/package-lock.json", "src/lib/model.py"]:
                changed = stage(path, "payload change")
                self.assertNotEqual(changed, key, path)
                key = changed
