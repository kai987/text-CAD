"""Generate the A01 2LDK concept: STEP, GLB, editable DXF, PDF and previews.

Run from the repository root: .venv/bin/python src/apartment_2ldk.py
The parametric source is lib/apartment_plan.py; no house files are modified.
"""
import json
import os
from pathlib import Path
import subprocess
import sys

from cadgen import glb, step
from generate_apartment_plan import plan
from house_3d import STATIC_PARTS, restore_glb_hierarchy
from lib.apartment_geometry import assembly
from lib.apartment_plan import manifest
from lib.jp_drafting import SOURCE_URL, STANDARD

ROOT = Path(__file__).resolve().parents[1]
MATERIALS={'definitions':{
    'glass':{'name':'Concept glazing','roughness':.15,'opacity':.45},
    'wall_finish':{'name':'Concept plaster','roughness':.86},
    'wood':{'name':'Concept timber','roughness':.65}},
    'assignments':[
        {'targets':['#F1:external_walls','#F1:partition_walls','#ceiling'],'material':'wall_finish'},
        {'targets':['#F1:floor_slab','#F1:doors','#F1:storage_fixtures'],'material':'wood'},
        {'targets':[f'#F1:W{i:02d}:glass_{j}' for i in range(1,5) for j in (1,2)],'material':'glass'}]}


@step(out='../STEP/apartment_2ldk.step',materials=MATERIALS,animation=STATIC_PARTS)
def apartment_2ldk():
    return assembly()


def model():
    apartment_2ldk()
    step_path=ROOT/'STEP/apartment_2ldk.step'
    glb_path=ROOT/'GLB/apartment_2ldk.glb'
    # One final named export; avoid the material-batched static file that the
    # ordinary @glb decorator would serialize before this occurrence export.
    glb.build(step_path,glb_path,animation={'clip':'named_parts','fps':1,'seconds':1},force=True)
    return restore_glb_hierarchy(
        step_path,glb_path,scene_name='apartment_2ldk',
        source='Parametric Japanese 2LDK concept A01; demonstration dimensions',
    )


def main():
    for folder in ('DXF','STEP','GLB','output/pdf','output/vector','output/review'):
        (ROOT/folder).mkdir(parents=True,exist_ok=True)
    details=model();plan();data=manifest();data['glb_export']=details
    data['drafting_standard']={'name':STANDARD,'url':SOURCE_URL,'scale':'1:50','paper':'A3 landscape',
                              'scope':'Common civil CAD drawing conventions adapted to a residential concept; not SXF delivery.'}
    (ROOT/'output/review/apartment_2ldk_manifest.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    subprocess.run([str(Path(sys.executable).parent/'cadgen'),'step','snapshot',
        str(ROOT/'STEP/apartment_2ldk.step'),str(ROOT/'output/review/apartment_2ldk_iso.png'),
        '--hide','#ceiling','--camera','iso','--width','1600','--height','1200'],
        check=True,cwd=ROOT,env={**os.environ,'CADGEN_DAEMON':'0'})
    print(json.dumps({'model':details,'areas':data['areas'],'outputs':'apartment_2ldk A01'},ensure_ascii=False))


if __name__=='__main__':main()
