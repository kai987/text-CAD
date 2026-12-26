import { AmbientLight, Box3, PerspectiveCamera, PointLight, Raycaster, Vector2, Vector3 } from 'three';
import { visibleMeshes } from './model-scene.ts';
import { walkDoors } from './walk-doors.ts';
import { walkLights } from './walk-lights.ts';
import { walkOpenings } from './walk-openings.ts';
import type { RoomControl } from './walk-openings.ts';
import { atticTour, betweenRungs, ladderModel, ladderBlock } from './walk-attic.ts';
import type { LadderAction, LadderState } from './walk-attic.ts';
import { walkSurroundings } from './walk-surroundings.ts';
import { walkFinishes } from './walk-finishes.ts';
import { bindWalkLook } from './walk-look.ts';
import type { MouseLook } from './walk-look.ts';
import type { Object3D, Scene } from 'three';
import { houseRoute } from './walk-layout.ts';
import type { Destinations } from './walk-layout.ts';
import { apartmentRoute } from './apartment-walk-layout.ts';
import { apartmentLights } from './apartment-walk-lights.ts';
import { apartmentFinishes } from './apartment-walk-finishes.ts';
import type { ModelId } from './model-state.ts';
import type { WalkPose, WalkStop, Obstacles, WalkRect } from './walk-layout';

// Use the actual uncut CAD bounds for the large furnishings. Flanking trim,
// ceiling-mounted appliances, and table decorations stay out of the footprint.
export function walkObstacles(objects: ReadonlyMap<string,Object3D>, root:Object3D) {
  root.updateMatrixWorld(true);
  const blocks: Obstacles = {1:[],2:[],3:[]};
  function footprint(o:Object3D):WalkRect {
    const box=new Box3().setFromObject(o).translate(root.position.clone().negate());
    return [box.min.x,-box.max.z,box.max.x,-box.min.z].map(value=>value*1000) as WalkRect;
  }
  for (const [name,o] of objects) {
    if (/^(?:vehicles:(?:century|gtr)|fence:(?:posts|panels):[^:]+|lighting:(?:path|garden):[^:]+)$/.test(name)) {
      blocks[1].push(footprint(o)); continue;
    }
    if (/^attic:storage:[^:]+$/.test(name)) blocks[3].push(footprint(o));
    if (!/^F[12]:/.test(name)) continue;
    if (/^F[12]:(?:fixture_\d+_\w+|storage_\d+)$/.test(name)
        || /^F[12]:furniture:(?!decor:)[^:]+:(?!sofa$)[^:]+$/.test(name)
        || /:sofa:(?:base|chaise_base|arm_left|arm_right)$/.test(name)
        || name.endsWith(':fern:pot')) {
      blocks[name.startsWith('F1') ? 1 : 2].push(footprint(o));
    }
  }
  return blocks;
}

export interface WalkFrame extends WalkPose {
  room:string; height:number; mouseLook:MouseLook; ladder:LadderState;
  action:LadderAction|'openDoor'|'closeDoor'|null;
  roomLight:boolean|null; openings:RoomControl[];
}

/** Back off quickly on slow GPUs. Require sustained headroom before resizing
 * upwards to avoid oscillating between two drawing buffer sizes. */
export function walkResolution(full: number) {
  let ratio = full;
  const minimum = Math.min(.45, full);
  let fastFrames = 0;
  return (seconds: number) => {
    if (seconds === 0) {
      fastFrames = 0;
      return full;
    }
    // Below 10 fps, avoid spending several more frames resizing the buffer
    // through intermediate resolutions. Stationary frames still use full.
    if (seconds >= .1) ratio = minimum;
    else if (seconds > .045) ratio = Math.max(minimum, ratio * .75);
    fastFrames = seconds < .023 && ratio < full ? fastFrames + 1 : 0;
    if (fastFrames >= 30) {
      ratio = Math.min(full, ratio * 1.2);
      fastFrames = 0;
    }
    return ratio;
  };
}

export function createWalkController(canvas: HTMLCanvasElement, scene:Scene, root:Object3D,
  objects:Map<string,Object3D>, invalidate:()=>void, report:(frame:WalkFrame)=>void,
  refreshLighting:()=>void, refreshShadows:()=>void,model:ModelId='house') {
  const apartment=model==='apartment';
  const route=apartment?apartmentRoute:houseRoute;
  const {advance,currentRoom,walkHeight}=route;
  const stops:Destinations=route.stops;
  const camera=new PerspectiveCamera(70,1,.032,95);
  const blocks=walkObstacles(objects,root), panels=walkDoors(objects,route);
  const decor=apartment?apartmentFinishes(scene,root,objects):null;
  const finishes=walkFinishes(objects,route.floors);
  const context=walkSurroundings(scene,blocks,apartment);
  const fixed=[0,blocks[1].length,blocks[2].length];
  const ladder=apartment?null:ladderModel(objects.get('attic_access')!);
  const tour=ladder?atticTour(ladder):null;
  const apartmentLighting=apartment?apartmentLights(scene,objects,root):null;
  const lights=apartmentLighting??walkLights(objects), openings=walkOpenings(objects,apartment);
  const extras:Object3D[]=[lights.group,openings.group];
  if(ladder) extras.push(ladder.group);
  for(const group of extras) {
    group.position.copy(root.position);
    scene.add(group);
  }
  const pickRoots=[root,...extras];
  if(apartmentLighting) pickRoots.push(apartmentLighting.fixtures);
  if(decor) pickRoots.push(decor.group);
  let listedRoom='',listedParts:RoomControl[]=[];
  context.group.position.copy(root.position);
  const bounce=new PointLight(0xffdfb7,0,4.6,2);
  const fill=new AmbientLight(0xffddb2,0);
  // Reuse one short-range light in the occupied bedroom. The paper shades
  // themselves remain visible and switchable independently of the camera.
  const bedside=new PointLight(0xffc27a,0,1.55,2);
  const lampPosition=new Map<string,Vector3>();
  for (const [name,object] of objects) {
    if (object.userData.interiorAccent!=='paper') continue;
    const room=name.split(':').at(-2)!;
    lampPosition.set(room,new Box3().setFromObject(object).getCenter(new Vector3()));
  }
  scene.add(bounce,fill,bedside);
  const held=new Set<string>();
  let pose={...stops.entry!},last=0,eye=0,night=false;
  let mouseLook:MouseLook='drag', looked=false;
  function resize() {
    camera.aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
    camera.fov=camera.aspect<1 ? 84 : 69;
    camera.updateProjectionMatrix();
  }
  function look(dx:number,dy:number) {
    if (tour?.busy() || (!dx && !dy)) return;
    looked=true;
    pose.yaw+=dx;
    pose.pitch=Math.max(-1.31,Math.min(1.31,pose.pitch+dy));invalidate();
  }
  function useLadder(command:LadderAction) {
    if (tour?.start(pose,command)) {
      stopMoving();
      invalidate();
    }
  }
  function switchLight(id:string) {
    lights.toggle(id);
    refreshLighting();
    invalidate();
  }
  function openingsChanged() {
    listedRoom='';
    invalidate();
  }
  function key(code:string,pressed:boolean) {
    if (tour?.busy()) return;
    if (code==='KeyL' || code==='KeyV' || code==='KeyC' || code.startsWith('room/')) {
      if (!pressed) return;
      const room=currentRoom(pose);
      const circuit=lights.circuit(pose.level,room);
      if (code==='KeyL') {
        if(circuit) switchLight(circuit);
      } else if (openings.command('F'+pose.level+':'+room,code.replace(/^room\//,''),pose)) {
        openingsChanged();
      }
      return;
    }
    if (code==='KeyF' || code==='KeyR') {
      if (!pressed) return;
      const command=tour?.action(pose);
      if (code==='KeyR') useLadder('retract');
      else if (command) useLadder(command);
      else if (panels.interact(pose)) invalidate();
      return;
    }
    if (held.has(code)===pressed) return;
    if (pressed) held.add(code); else held.delete(code);
    invalidate();
  }
  function stopMoving() { held.clear(); last=0; looked=false; }
  function suspend() { stopMoving(); releaseLook(); }
  function keyboard(e:KeyboardEvent) {
    if (!['KeyA','KeyD','KeyW','KeyS','KeyQ','KeyE','KeyF','KeyR','KeyL','KeyV','KeyC','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)) return;
    if (e.type==='keyup' && held.has(e.code)) { key(e.code,false);return; }
    if (e.repeat||e.altKey||e.metaKey||e.ctrlKey||!canvas.getClientRects().length ||
        (e.type==='keydown' && e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable]'))) return;
    e.preventDefault();key(e.code,e.type==='keydown');
  }
  const events=new AbortController(), options={signal:events.signal};
  const caster=new Raycaster();
  const reach=3.25;
  function pick(x:number,y:number,locked:boolean) {
    if (tour?.busy()) return true;
    const rect=canvas.getBoundingClientRect();
    const aim=locked ? new Vector2() : new Vector2(
      2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height);
    camera.updateMatrixWorld();
    // The north bedroom and living room stops face glazing beyond the
    // furniture. Allow a clear line of sight across the current room.
    caster.far=currentRoom(pose)==='outside' ? reach : 7.5;
    caster.setFromCamera(aim,camera);
    const hits=pickRoots.flatMap(visibleMeshes);
    const hit=caster.intersectObjects(hits,false)[0];
    const localRay=caster.ray.clone();
    localRay.origin.sub(root.position);
    const limit=hit?.distance??caster.far;
    if (openings.pick(hit?.object,localRay,limit,pose)) {
      openingsChanged();
      return true;
    }
    const circuit=hit && lights.hit.get(hit.object);
    if (circuit) {
      switchLight(circuit);
      return true;
    }
    const near=hit && hit.distance<=reach ? hit.object : undefined;
    if ((near && ladder?.group.getObjectById(near.id)) || (tour?.state==='deployed' && betweenRungs(localRay,Math.min(limit,reach)))) {
      useLadder(pose.level===3?'descend':tour?.state==='stowed'?'lower':'retract');
      return true;
    }
    if (panels.opening(pose,localRay,Math.min(limit,reach)) || (near && panels.interact(pose,near))) {
      invalidate();
      return true;
    }
    return false;
  }
  const releaseLook=bindWalkLook(canvas,events.signal,look,mode=>{
    mouseLook=mode;
    if (mode==='drag') stopMoving();
    invalidate();
  },pick);
  window.addEventListener('keydown',keyboard,options);window.addEventListener('keyup',keyboard,options);
  window.addEventListener('blur',suspend,options);document.addEventListener('visibilitychange',suspend,options);
  const input=(...keys:string[])=>Number(keys.some(k=>held.has(k)));
  function step(time:number,instant=false) {
    const dt=last ? Math.min(.22,(time-last)*.001) : 1/60;
    const f=input('KeyW','ArrowUp')-input('KeyS','ArrowDown'),s=input('KeyD')-input('KeyA');
    const turn=input('ArrowRight','KeyE')-input('ArrowLeft','KeyQ');
    const beforeX=pose.x,beforeY=pose.y;
    const travel=tour?.step(pose,dt);
    const animating=openings.step(dt);
    if (animating && !night) refreshShadows();
    pose.yaw+=turn*dt*1.7;
    if(f||s) {
      blocks[1].length=fixed[1];
      blocks[2].length=fixed[2];
      panels.blockClosed(blocks);
      openings.blockClosed(blocks[apartment?1:2]);
      if (tour?.state==='deployed') blocks[2].push(ladderBlock);
      const speed=currentRoom(pose)==='outside'?2350:1420;
      const distance=speed*dt/Math.hypot(f,s), sin=Math.sin(pose.yaw),cos=Math.cos(pose.yaw);
      advance(pose,(sin*f+cos*s)*distance,(cos*f-sin*s)*distance,blocks);
    }
    const floor=travel?.floor??walkHeight(pose.x,pose.y,pose.level);
    const room=currentRoom(pose);
    const circuit=lights.circuit(pose.level,room);
    const indoor=circuit ? lights.enabled(circuit) : null;
    const area='F'+pose.level+':'+room;
    if (listedRoom!==area) {
      listedRoom=area;
      listedParts=openings.controls(area);
    }
    const target=floor+(pose.level===3 ? 980 : room==='under_stairs' ? 1370 : 1550);
    eye=travel?.eye??(instant ? target : eye+(target-eye)*(1-Math.exp(-dt*18)));
    camera.position.set(pose.x/1000,eye/1000,-pose.y/1000).add(root.position);
    camera.rotation.set(pose.pitch,-pose.yaw,0,'YXZ');
    bounce.position.copy(camera.position);
    const inside=room!=='outside' && room!=='balcony';
    const lamp=lampPosition.get(room);
    if (lamp) bedside.position.copy(lamp);
    bedside.intensity=lamp && indoor ? (night ? .34 : .08) : 0;
    bounce.intensity=inside ? (indoor ? (night?1.45:.57) : (night?.025:.27)) : 0;
    fill.intensity=inside && night && indoor ? .45 : 0;
    const {moving,opened}=panels.update(pose,dt,instant);
    const action=tour?.busy() ? null : tour?.action(pose)??panels.prompt(pose);
    const frame:WalkFrame={...pose,room,height:floor,mouseLook,ladder:tour?.state??'stowed',action,roomLight:indoor,openings:listedParts};
    canvas.dataset.walkPose=JSON.stringify(frame);
    const openIds=opened.join(',');
    if (canvas.dataset.openDoors!==openIds) canvas.dataset.openDoors=openIds;
    report(frame);
    const active=animating||tour?.busy()||looked||moving||turn||beforeX!==pose.x||beforeY!==pose.y||Math.abs(target-eye)>.5;
    looked=false;
    last=active ? time : 0;
    if (active) invalidate();
    return active ? dt : 0;
  }
  resize();
  return {
    camera,resize,step,suspend,key,powered:lights.powered,indoor:apartmentLighting?.runtime,
    environment(isNight:boolean,master:boolean) {
      night=isNight;
      lights.reset(master);
      finishes.illuminate(night,lights.enabled('F1:ldk'));
      context.sky(night);
    },
    jump(stop:WalkStop) {
      const next=stops[stop];
      if(!next) return;
      suspend();pose={...next};
      tour?.reset(stop==='attic');
      // Leave both parked vehicles in frame on narrow portrait screens.
      if(stop==='approach' && camera.aspect<1) Object.assign(pose,{x:3650,y:-14000,yaw:.061});
      step(performance.now(),true);
      canvas.focus({preventScroll:true});invalidate();
    },
    dispose() {
      events.abort();panels.close();ladder?.dispose();finishes.dispose();decor?.dispose();context.dispose();
      openings.dispose();lights.dispose();
      scene.remove(bounce,fill,bedside);
      delete canvas.dataset.walkPose;delete canvas.dataset.openDoors;
    },
  };
}
