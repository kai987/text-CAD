import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Ray, Raycaster, Scene, Vector3 } from 'three';
import { loadGlbGeometry } from './helpers/load-glb-geometry.mjs';
import { bindCadNodes, visibleMeshes } from '../src/model-scene.ts';
import { settingsForPreset } from '../src/model-state.ts';
import { createIndoorLighting } from '../src/scene-lighting.ts';
import { floors, stops, canStand } from '../src/walk-layout.ts';
import { roomCircuit, walkLights } from '../src/walk-lights.ts';
import { walkOpenings } from '../src/walk-openings.ts';

const model=await loadGlbGeometry(new URL('../../GLB/house_3d.glb',import.meta.url));
const objects=bindCadNodes(model);
const rooms=floors.flatMap(f=>f.rooms.map(r=>'F'+f.floor+':'+r.id)).concat('F3:attic');
const ray=(x,y,z)=>new Ray(new Vector3(x,y,z),new Vector3(1,0,0));

test('each room switch is mounted on a real CAD wall and its rocker faces the room',()=>{
  const lights=walkLights(objects);
  const walls=visibleMeshes(model.scene).filter(o=>/wall_|knee_wall|under_stairs:section/.test(o.userData.cadName));
  lights.group.updateMatrixWorld(true);
  assert.equal(lights.group.children.length,14);
  for(const plate of lights.group.children) {
    const facing=new Vector3(0,0,1).applyQuaternion(plate.quaternion);
    const pick=new Raycaster(plate.position.clone().addScaledVector(facing,.6),facing.negate(),0,.8);
    const wall=pick.intersectObjects(walls,false)[0];
    assert.ok(wall && Math.abs(wall.distance-.6)<.001,plate.name);
    const hit=pick.intersectObjects(plate.children,false)[0];
    assert.ok(hit.distance<wall.distance);
    assert.equal(lights.hit.get(hit.object),plate.name.slice(7));
  }
  lights.dispose();
});

test('independent circuits power only their own diffusers, glows and accent materials',()=>{
  const scene=new Scene();
  const lights=walkLights(objects);
  const lighting=createIndoorLighting(scene);
  lighting.register(model.scene);
  const settings={...settingsForPreset('exterior'),indoorLights:false};
  const active=()=>lighting.update(settings,lights.powered).activeIds;
  lights.reset(false);
  const seen=new Set();
  for (const id of rooms) {
    const [floor,room]=id.split(':');
    const circuit=roomCircuit(Number(floor[1]),room);
    if (room==='balcony') {assert.equal(circuit,null);continue;}
    assert.equal(circuit,id);
    lights.toggle(id);
    const ids=active();
    const prefix=room==='attic'?'indoor_attic':'indoor_'+floor+'_'+room;
    assert.ok(ids.includes(prefix),id);
    for (const lamp of ids) {
      assert.ok(!seen.has(lamp));
      assert.ok(scene.getObjectByName('illumination:'+lamp).intensity>0);
      assert.equal(scene.getObjectByName('glow:'+lamp).visible,true);
      seen.add(lamp);
    }
    assert.equal(objects.get('F1:finishes:kitchen:light_strip').material.emissiveIntensity>0,room==='ldk');
    assert.equal(objects.get('F2:furniture:decor:bed2:lamp_shade').material.emissiveIntensity>0,room==='bed2');
    lights.reset(false); // daylight or camera changes must preserve local overrides
    assert.deepEqual(active(),ids);
    lights.toggle(id);
    assert.deepEqual(active(),[]);
  }
  assert.equal(seen.size,17);
  lights.toggle('F2:wc');
  lights.reset(true);
  assert.equal(active().length,17);
  lighting.dispose();
  lights.dispose();
});

test('all 11 sashes, both vents and six shade sets move independently and restore the source model',()=>{
  const originals=new Map([...objects.values()].map(o=>[o,[o.visible,...o.position,...o.scale]]));
  const parts=walkOpenings(objects);
  const counts={window:0,vent:0,curtains:0,blind:0};
  for(const room of rooms.filter(id=>id!=='F2:balcony')) {
    for(const item of parts.controls(room)) {
      counts[item.kind]++;
      assert.ok(parts.command(room,item.id,stops.living));
      assert.ok(parts.step(.2));
      assert.ok(parts.command(room,item.id,stops.living)); // reverse mid-motion
      parts.step(1);
      assert.deepEqual(parts.controls(room).find(p=>p.id===item.id),item);
      assert.ok(parts.command(room,item.id,stops.living));
      parts.step(1);
      assert.equal(parts.step(.1),false);
      assert.equal(parts.controls(room).find(p=>p.id===item.id).open,!item.open);
    }
  }
  assert.deepEqual(counts,{window:11,vent:2,curtains:3,blind:3});
  const left=new Box3().setFromObject(objects.get('F2:finishes:bed2:curtain:pleat_drape_0'),true);
  const right=new Box3().setFromObject(objects.get('F2:finishes:bed2:curtain:pleat_drape_1'),true);
  assert.ok(Math.abs(left.max.x-right.min.x)<.001);
  const blocks={1:[],2:[],3:[]};
  parts.blockClosed(blocks[2]);
  assert.equal(blocks[2].length,2);
  assert.equal(canStand(1550,270,2,blocks),false);
  assert.ok(parts.command('F2:bed2','KeyC',stops.bed2));
  parts.step(1);
  assert.equal(parts.command('F2:bed2','KeyC',{...stops.bed2,x:1550,y:270}),false);
  parts.dispose();
  for(const [object,original] of originals) assert.deepEqual([object.visible,...object.position,...object.scale],original,object.name);
});

test('an open window has a clear half-span and accepts clicks in the gap only without nearer obstructions',()=>{
  const parts=walkOpenings(objects);
  const target=parts.group.getObjectByName('F2:W02');
  const direction=ray(6.5,4.35,-6.4);
  const picker=new Raycaster(direction.origin,direction.direction);
  function hits() {
    parts.group.updateMatrixWorld(true);
    return picker.intersectObject(target,true);
  }
  assert.ok(hits().length>0);
  assert.equal(parts.command('F2:bed3','KeyV',stops.bed3),true);
  parts.step(1);
  assert.equal(hits().length,0);
  assert.equal(parts.pick(undefined,direction,1,stops.bed3),false);
  assert.equal(parts.pick(undefined,direction,2,stops.bed3),true);
  parts.step(1);
  assert.ok(hits().length>0);
  parts.dispose();
});
