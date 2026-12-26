import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Scene, Vector3 } from 'three';
import {loadGlbGeometry} from './helpers/load-glb-geometry.mjs';
import {bindCadNodes,centerModelAtFloorDatum,visibleMeshes} from '../src/model-scene.ts';
import {modelLayouts,modelUrl,settingsForPreset} from '../src/model-state.ts';
import {parseStop} from '../src/walk-layout.ts';
import {walkObstacles} from '../src/walk-controller.ts';
import {walkDoors} from '../src/walk-doors.ts';
import {walkOpenings} from '../src/walk-openings.ts';
import {walkFinishes} from '../src/walk-finishes.ts';
import {apartmentFinishes} from '../src/apartment-walk-finishes.ts';
import {apartmentLights} from '../src/apartment-walk-lights.ts';
import {apartmentCanStand,apartmentRoute as route} from '../src/apartment-walk-layout.ts';
import plan from '../../output/review/apartment_2ldk_manifest.json' with {type:'json'};

const gltf=await loadGlbGeometry(new URL('../../GLB/apartment_2ldk.glb',import.meta.url));
const root=gltf.scene, objects=bindCadNodes(gltf);
centerModelAtFloorDatum(root,objects);
const fixed=walkObstacles(objects,root);
const scene=new Scene();
scene.add(root);

test('2LDK destinations match the plan, clear furniture and stay local to the apartment',()=>{
  const stops=Object.values(route.stops);
  assert.equal(stops.length,13);
  for (const stop of stops) {
    assert.equal(stop.level,1);
    assert.ok(apartmentCanStand(stop.x,stop.y,fixed),JSON.stringify(stop));
  }
  for (const room of plan.floors[0].rooms) {
    assert.ok(stops.some(stop=>route.currentRoom(stop)===room.id),room.id);
    const [x,y,r,t]=route.floors[0].rooms.find(r=>r.id===room.id).rect;
    if(room.id!=='balcony') assert.equal((r-x)*(t-y)/1e6,room.area);
  }
  for (const stop of ['attic','parking','stairs','bed3','toString']) assert.equal(parseStop(stop,route.stops),null);
  assert.equal(parseStop('storage',route.stops),'storage');
  assert.equal(parseStop('storage'),null);
  const url='https://localhost/text-CAD/?model=apartment&view=3d&walk=master';
  assert.equal(new URL(modelUrl(url,'1f','apartment')).searchParams.get('walk'),'master');
  assert.ok(!new URL(modelUrl(url,'3d','house')).searchParams.has('walk'));
});

test('walk from the gallery through the genkan to every interior space, with proximity doors',()=>{
  const doors=walkDoors(objects,route);
  const pose={...route.stops.entry};
  function go(x,y,room) {
    const dx=x-pose.x,dy=y-pose.y;
    pose.yaw=Math.atan2(dx,dy);
    const count=Math.ceil(Math.hypot(dx,dy)/60);
    for(let i=0;i<count+12;i++) {
      doors.update(pose,.05,false);
      const obstacles={...fixed,1:fixed[1].slice()};
      doors.blockClosed(obstacles);
      const left=Math.max(1,Math.hypot(x-pose.x,y-pose.y)/60);
      route.advance(pose,(x-pose.x)/left,(y-pose.y)/left,obstacles);
    }
    assert.ok(Math.hypot(x-pose.x,y-pose.y)<1,JSON.stringify({x,y,pose}));
    assert.equal(route.currentRoom(pose),room);
  }
  assert.deepEqual(doors.update(route.stops.hall,1,true).opened,[]);
  go(4250,7600,'foyer');
  go(4100,5950,'hall');
  go(2920,5950,'master');
  go(4100,5950,'hall');
  go(5300,5950,'bed2');
  go(4100,5950,'hall');
  go(4100,3800,'hall');
  go(5400,3800,'wc');
  go(4100,3800,'hall');
  go(2540,3800,'wash');
  go(1050,3800,'bath');
  go(4100,3800,'hall');
  go(4100,2870,'ldk');
  go(6700,2870,'ldk');
  go(6700,3920,'storage');
  go(6700,2870,'ldk');
  go(4250,2870,'ldk');
  go(4250,9850,'outside');
  doors.close();
});

test('both sliding bays require an open leaf and parted curtains on the way out and back',()=>{
  const panels=walkOpenings(objects,true);
  for (const [id,x] of [['W01',2440],['W02',6250]]) {
    const pose={...route.stops.living,x,y:740};
    const outside=()=>route.currentRoom(pose)==='balcony';
    function move(dy) {
      const obstacles={...fixed,1:fixed[1].slice()};
      panels.blockClosed(obstacles[1]);
      route.advance(pose,0,dy,obstacles);
    }
    function toggle(suffix='') {
      assert.ok(panels.command('F1:'+route.currentRoom(pose),'F1:'+id+suffix,pose));
      panels.step(1);
    }
    move(-1600);
    assert.ok(!outside());
    move(350);
    toggle(':curtains');
    toggle();
    move(-1400);
    assert.ok(!outside());
    toggle(':curtains');
    move(-1150);
    assert.ok(outside());
    toggle();
    move(1500);
    assert.ok(outside());
    toggle();
    move(750);
    assert.equal(route.currentRoom(pose),'ldk');
    assert.ok(!panels.command('F1:ldk','F1:'+id,{...pose,y:120}),'slider cannot close through player');
    assert.ok(!apartmentCanStand(x-950,100,fixed),'fixed pane');
  }
  assert.ok(!apartmentCanStand(3100,-1380,fixed));
  assert.ok(!apartmentCanStand(1300,8300,fixed),'bedroom window');
  panels.dispose();
});

test('nine apartment switches are wall-mounted, operate their fixtures independently and restore CAD on exit',()=>{
  const baseline=new Map([...objects.values()].map(o=>[o,[o.visible,o.material,o.geometry,o.children.length]]));
  const lights=apartmentLights(scene,objects,root);
  const decor=apartmentFinishes(scene,root,objects);
  const finishes=walkFinishes(objects,route.floors);
  const openings=walkOpenings(objects,true);
  const walls=visibleMeshes(root).filter(m=>m.userData.cadName?.includes('wall_'));
  assert.equal(lights.group.children.length,9);
  const settings=settingsForPreset('exterior',modelLayouts.apartment);
  const active=()=>lights.runtime.update(settings,lights.powered).activeIds;
  assert.equal(active().length,11);
  lights.reset(false);
  for(const mount of lights.group.children) {
    const dir=new Vector3(0,0,1).applyQuaternion(mount.quaternion);
    const ray=new Raycaster(mount.position.clone().add(root.position).addScaledVector(dir,.25),dir.negate(),0,.36);
    const hit=ray.intersectObjects(walls,false)[0];
    assert.ok(hit && Math.abs(hit.distance-.25)<.001,mount.name);
    const id=mount.name.slice(7);
    lights.toggle(id);
    assert.equal(active().length,id==='F1:ldk'?3:1);
    assert.ok(active().includes('indoor_'+id.replace(':','_')));
    lights.toggle(id);
  }
  assert.deepEqual(active(),[]);
  lights.reset(true);
  assert.equal(active().length,11);
  openings.dispose();finishes.dispose();decor.dispose();lights.dispose();
  for(const [o,[visible,material,geometry,count]] of baseline) {
    assert.equal(o.visible,visible);
    assert.equal(o.material,material);
    assert.equal(o.geometry,geometry);
    assert.equal(o.children.length,count);
  }
  assert.deepEqual(scene.children,[root]);
});
