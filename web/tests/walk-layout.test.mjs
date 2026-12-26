import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGlbGeometry } from './helpers/load-glb-geometry.mjs';
import { bindCadNodes, centerModelAtFloorDatum } from '../src/model-scene.ts';
import { walkObstacles, walkResolution } from '../src/walk-controller.ts';
import { walkFinishes } from '../src/walk-finishes.ts';
import { Box3, Ray, Vector3 } from 'three';
import { ladderModel, atticTour, ladderBlock, betweenRungs } from '../src/walk-attic.ts';
import { walkDoors } from '../src/walk-doors.ts';
import { stops, advance, canStand, currentRoom, walkHeight, parseStop, hatch } from '../src/walk-layout.ts';

const model = await loadGlbGeometry(new URL('../../GLB/house_3d.glb', import.meta.url));
const objects = bindCadNodes(model);
assert.ok(centerModelAtFloorDatum(model.scene, objects));
const blocks = walkObstacles(objects, model.scene);

test('fold and climb the CAD ladder, keep both landings clear and restore the static assembly',()=>{
  const source=objects.get('attic_access');
  const before=new Box3().setFromObject(source,true);
  const ladder=ladderModel(source);
  const tour=atticTour(ladder);
  const pose={...stops.hall};
  const lid=ladder.group.children.find(child=>child.children.some(node=>node.userData.cadName==='attic_access:hatch_lid'));
  ladder.group.updateMatrixWorld(true);
  const folded=new Box3().setFromObject(lid,true);
  assert.ok(folded.min.y>5.4 && Math.abs(folded.max.y-5.576)<.001);
  assert.equal(tour.action(stops.living),null);
  assert.equal(tour.action({...pose,x:3100}),null);
  function finish(command) {
    assert.ok(tour.start(pose,command));
    assert.equal(tour.action(pose),null);
    assert.equal(tour.start(pose,command),false);
    let last;
    for (let i=0;i<400 && tour.busy();i++) {
      const point=tour.step(pose,.02);
      if (!point) continue;
      if (last) assert.ok(Math.abs(last.eye-point.eye)<40,'continuous eye height');
      if (point.eye>=5540 && point.eye<=5630) {
        assert.ok(pose.x>hatch[0] && pose.x<hatch[2] && pose.y>hatch[1] && pose.y<hatch[3]);
      }
      last=point;
    }
    assert.ok(!tour.busy());
    assert.ok(canStand(pose.x,pose.y,pose.level,blocks));
    return last;
  }
  finish('lower');
  assert.equal(tour.action(pose),'climb');
  const ray=new Ray(new Vector3(.63,4.35,-3.83),new Vector3(1,0,0));
  assert.ok(betweenRungs(ray,3.25));
  assert.ok(!betweenRungs(ray,1));
  const blocked={...blocks,2:[...blocks[2],ladderBlock]};
  advance(pose,3600,0,blocked);
  assert.ok(pose.x<ladderBlock[0] && pose.x>2400);
  assert.equal(finish('climb').floor,5618);
  assert.equal(pose.level,3);
  assert.equal(tour.action(pose),'descend');
  assert.equal(tour.start(pose,'retract'),false);
  assert.equal(finish('descend').floor,2800);
  assert.equal(pose.level,2);
  finish('retract');
  assert.equal(tour.state,'stowed');
  assert.ok(tour.start(pose,'lower'));
  tour.step(pose,.4);
  tour.reset(true);
  assert.equal(tour.action(stops.attic),'descend');
  tour.reset(false);
  assert.equal(tour.action(pose),'lower');
  ladder.dispose();
  assert.ok(before.equals(new Box3().setFromObject(source,true)));
});

test('manually closed doors block movement, reopen on demand and resume proximity mode on departure',()=>{
  const panels=walkDoors(objects);
  const pose={...stops.entry,y:-700};
  const update=()=>panels.update(pose,.5,false).opened.includes('D01');
  assert.equal(update(),true);
  assert.equal(panels.interact(pose,objects.get('F1:D01:handle')),true);
  assert.equal(update(),false);
  const obstacles={1:[],2:[],3:[]};
  panels.blockClosed(obstacles);
  advance(pose,0,1500,obstacles);
  assert.ok(pose.y<0);
  assert.equal(panels.prompt(pose),'openDoor');
  assert.ok(panels.interact(pose));
  assert.equal(update(),true);
  pose.y=90;
  panels.interact(pose,objects.get('F1:D01_door_swing'));
  assert.equal(update(),true,'must not close on the player');
  pose.y=-4000;
  assert.equal(update(),false);
  pose.y=-700;
  assert.equal(update(),true);
  const upper={...stops.hall,x:3900};
  assert.ok(panels.update(upper,.5,true).opened.includes('D21'));
  const gap=new Ray(new Vector3(3.9,4.35,-3.83),new Vector3(1,0,0));
  assert.equal(panels.opening(upper,gap,.1),false);
  assert.equal(panels.opening(upper,gap,1),true);
  assert.ok(!panels.update(upper,.5,false).opened.includes('D21'));
  panels.close();
  assert.equal(objects.get('F2:D21_door_slide').position.length(),0);
});

test('walkthrough shading stays on the finished floor and is removed on exit', () => {
  const slab=objects.get('F2:floor_slab');
  const panel=objects.get('F1:finishes:living:tv_stone_3_0');
  const {geometry,material}=slab;
  const originalPanel=panel.material;
  const tour=walkFinishes(objects);
  const normals=slab.geometry.getAttribute('normal');
  const uv=slab.geometry.getAttribute('uv1');
  const map=slab.material.aoMap;
  assert.equal(map.channel,1);
  assert.equal(map.image.data[0],255);
  assert.ok(map.image.data.some(value=>value<150));
  for(let i=0;i<normals.count;i++){
    if(normals.getY(i)<0) assert.deepEqual([uv.getX(i),uv.getY(i)],[0,0]);
    if(normals.getY(i)>.5) assert.ok(uv.getX(i)>0 && uv.getY(i)>0);
  }
  tour.illuminate(true,true);
  assert.ok(panel.material.emissiveIntensity>0);
  tour.illuminate(true,false);
  assert.equal(panel.material.emissiveIntensity,0);
  tour.dispose();
  assert.equal(slab.material,material);
  assert.equal(slab.geometry,geometry);
  assert.equal(panel.material,originalPanel);
  assert.equal(geometry.getAttribute('uv1'),undefined);
});

test('a severe frame stall reduces fill cost immediately without upscaling small buffers', () => {
  const ratio = walkResolution(2);
  assert.equal(ratio(.2), .45);
  assert.equal(ratio(0), 2);
  assert.equal(ratio(.016), .45);
  assert.equal(walkResolution(.4)(.2), .4);
});

test('walking resolution recovers after a slowdown and always rests at native resolution', () => {
  const resolution = walkResolution(2);
  assert.equal(resolution(.06),1.5);
  for (let i=0;i<29;i++) assert.equal(resolution(.016),1.5);
  assert.equal(resolution(.035),1.5);
  for (let i=0;i<80;i++) resolution(.016);
  assert.equal(resolution(.016),2);
  for (let i=0;i<12;i++) resolution(.12);
  assert.equal(resolution(.12),.45);
  assert.equal(resolution(0),2);
});

function follow(pose, points) {
  for (const [x, y] of points) {
    advance(pose, x-pose.x, y-pose.y, blocks);
    assert.ok(Math.hypot(pose.x-x,pose.y-y)<.01,
      'Unreachable waypoint '+[x,y]+' from '+JSON.stringify(pose));
  }
  return currentRoom(pose);
}

test('walk stops clear real furniture and structure in the saved house GLB', () => {
  assert.equal(parseStop('toString'), null);
  assert.equal(parseStop(''), null);
  for (const [name, pose] of Object.entries(stops)) {
    assert.equal(parseStop(name), name);
    assert.ok(canStand(pose.x,pose.y,pose.level,blocks),name);
  }
  assert.equal(currentRoom(stops.bed2),'bed2');
  assert.equal(currentRoom(stops.bed3),'bed3');
  assert.equal(currentRoom(stops.master),'master');
  assert.equal(currentRoom(stops.attic),'attic');
});

test('street to genkan, upper landing, bedrooms, balcony and all the way back', () => {
  const pose = {...stops.entry,y:-11500};
  const ascent = [[1430,900],[1430,2650],[1600,2650],[1600,6710],[630,6710],[630,3850]];
  assert.equal(follow(pose,ascent),'hall');
  assert.equal(pose.level,2);
  assert.equal(walkHeight(pose.x,pose.y,pose.level),2800);
  const bedroom = [[5460,3850],[5540,2900],[5800,2900],[5800,1810],[6240,1810]];
  assert.equal(follow(pose,bedroom),'master');
  assert.equal(follow(pose,[[6240,-480],[1700,-480]]),'balcony');
  assert.equal(follow(pose,[[1700,710]]),'bed2');
  assert.equal(follow(pose,[[1700,-480],[6240,-480],...bedroom.reverse(),...ascent.reverse(),[1430,-11500]]),'outside');
  assert.equal(pose.level,1);
  assert.equal(walkHeight(pose.x,pose.y,pose.level),-500);
});

test('independent paths to both WCs, wet rooms, storage and smaller bedrooms', () => {
  const downstairs = {...stops.living}, upstairs = {...stops.hall};
  assert.equal(follow(downstairs,[[630,3440],[630,4800]]),'under_stairs');
  assert.equal(follow(downstairs,[[630,3440],[2620,3440],[2620,5920]]),'wc');
  assert.equal(follow(downstairs,[[2620,4160],[4620,4160],[4620,5800]]),'wash');
  assert.equal(follow(downstairs,[[7150,5800]]),'bath');
  assert.equal(follow(upstairs,[[2200,3830],[2200,2820]]),'bed2');
  assert.equal(follow(upstairs,[[2200,3830],[2500,3830],[2500,5900]]),'wc');
  assert.equal(follow(upstairs,[[2500,3830],[3870,3830],[3870,5610]]),'bed3');
});

test('perimeter path through both gates stays clear of both cars', () => {
  const pose = {...stops.entry,y:-10200};
  assert.equal(follow(pose,[[1430,-3010],[-380,-3010],[-380,7620],[8660,7620],
    [8660,-365],[6070,-365],[6070,-8500]]),'outside');
  for (const [x,front] of [[4440,-5355],[7440,-5850],[2640,-6320]]) {
    const p={...pose,x};
    advance(p,0,11000,blocks);
    assert.ok(p.y < front && p.y > front-220, 'stop at vehicle or fence at x='+x);
  }
});

test('long motion cannot tunnel through a wall, an upper window, an object or the stair void', () => {
  const living = {...stops.living};
  advance(living,0,-10000,blocks);
  assert.ok(living.y>0);
  const hall = {...stops.hall,x:1580};
  advance(hall,0,4100,blocks);
  assert.ok(hall.y<4280);
  const balcony={...stops.balcony};
  advance(balcony,0,-3000,blocks);
  assert.ok(balcony.y>-900);
  for (const [x,y,level] of [[3300,1800,1],[4500,3470,1],[7000,1500,2],[3400,3910,3]]) {
    assert.equal(canStand(x,y,level,blocks),false);
  }
});
