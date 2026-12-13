import { AmbientLight, Box3, PerspectiveCamera, PointLight, Raycaster, Vector2, Vector3 } from 'three';
import { visibleMeshes } from './model-scene.ts';
import { walkDoors } from './walk-doors.ts';
import { atticTour, betweenRungs, ladderModel, ladderBlock } from './walk-attic.ts';
import type { LadderAction, LadderState } from './walk-attic.ts';
import { walkSurroundings } from './walk-surroundings.ts';
import { walkFinishes } from './walk-finishes.ts';
import { bindWalkLook } from './walk-look.ts';
import type { MouseLook } from './walk-look.ts';
import type { Object3D, Scene } from 'three';
import { advance, currentRoom, stops, walkHeight } from './walk-layout.ts';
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
}

/** Back off quickly on slow GPUs. Require sustained headroom before resizing
 * upwards to avoid oscillating between two drawing buffer sizes. */
export function walkResolution(full: number) {
  let ratio = full;
  let fastFrames = 0;
  return (seconds: number) => {
    if (seconds === 0) {
      fastFrames = 0;
      return full;
    }
    if (seconds > .045) ratio = Math.min(full, Math.max(.45, ratio * .75));
    fastFrames = seconds < .023 && ratio < full ? fastFrames + 1 : 0;
    if (fastFrames >= 30) {
      ratio = Math.min(full, ratio * 1.2);
      fastFrames = 0;
    }
    return ratio;
  };
}

export function createWalkController(canvas: HTMLCanvasElement, scene:Scene, root:Object3D,
  objects:Map<string,Object3D>, invalidate:()=>void, report:(frame:WalkFrame)=>void) {
  const camera=new PerspectiveCamera(70,1,.032,95);
  const blocks=walkObstacles(objects,root), panels=walkDoors(objects);
  const finishes=walkFinishes(objects);
  const context=walkSurroundings(scene,blocks);
  const fixed=[0,blocks[1].length,blocks[2].length];
  const ladder=ladderModel(objects.get('attic_access')!);
  ladder.group.position.copy(root.position);
  scene.add(ladder.group);
  const tour=atticTour(ladder);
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
  let pose={...stops.approach},last=0,eye=0,night=false,indoor=true;
  let mouseLook:MouseLook='drag', looked=false;
  function resize() {
    camera.aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
    camera.fov=camera.aspect<1 ? 84 : 69;
    camera.updateProjectionMatrix();
  }
  function look(dx:number,dy:number) {
    if (tour.busy() || (!dx && !dy)) return;
    looked=true;
    pose.yaw+=dx;
    pose.pitch=Math.max(-1.31,Math.min(1.31,pose.pitch+dy));invalidate();
  }
  function useLadder(command:LadderAction) {
    if (tour.start(pose,command)) {
      stopMoving();
      invalidate();
    }
  }
  function key(code:string,pressed:boolean) {
    if (tour.busy()) return;
    if (code==='KeyF' || code==='KeyR') {
      if (!pressed) return;
      const command=tour.action(pose);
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
    if (!['KeyA','KeyD','KeyW','KeyS','KeyQ','KeyE','KeyF','KeyR','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)) return;
    if (e.type==='keyup' && held.has(e.code)) { key(e.code,false);return; }
    if (e.repeat||e.altKey||e.metaKey||e.ctrlKey||!canvas.getClientRects().length ||
        (e.type==='keydown' && e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable]'))) return;
    e.preventDefault();key(e.code,e.type==='keydown');
  }
  const events=new AbortController(), options={signal:events.signal};
  const caster=new Raycaster();
  caster.far=3.25;
  function pick(x:number,y:number,locked:boolean) {
    if (tour.busy()) return true;
    const rect=canvas.getBoundingClientRect();
    const aim=locked ? new Vector2() : new Vector2(
      2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height);
    camera.updateMatrixWorld();
    caster.setFromCamera(aim,camera);
    const hit=caster.intersectObjects([...visibleMeshes(root),...visibleMeshes(ladder.group)],false)[0];
    const localRay=caster.ray.clone();
    localRay.origin.sub(root.position);
    const limit=hit?.distance??caster.far;
    if ((hit && ladder.group.getObjectById(hit.object.id)) || (tour.state==='deployed' && betweenRungs(localRay,limit))) {
      useLadder(pose.level===3?'descend':tour.state==='stowed'?'lower':'retract');
      return true;
    }
    if (panels.opening(pose,localRay,limit) || (hit && panels.interact(pose,hit.object))) {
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
    const travel=tour.step(pose,dt);
    pose.yaw+=turn*dt*1.7;
    if(f||s) {
      blocks[1].length=fixed[1];
      blocks[2].length=fixed[2];
      panels.blockClosed(blocks);
      if (tour.state==='deployed') blocks[2].push(ladderBlock);
      const speed=currentRoom(pose)==='outside'?2350:1420;
      const distance=speed*dt/Math.hypot(f,s), sin=Math.sin(pose.yaw),cos=Math.cos(pose.yaw);
      advance(pose,(sin*f+cos*s)*distance,(cos*f-sin*s)*distance,blocks);
    }
    const floor=travel?.floor??walkHeight(pose.x,pose.y,pose.level);
    const room=currentRoom(pose);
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
    const action=tour.busy() ? null : tour.action(pose)??panels.prompt(pose);
    const frame={...pose,room,height:floor,mouseLook,ladder:tour.state,action};
    canvas.dataset.walkPose=JSON.stringify(frame);
    const openIds=opened.join(',');
    if (canvas.dataset.openDoors!==openIds) canvas.dataset.openDoors=openIds;
    report(frame);
    const active=tour.busy()||looked||moving||turn||beforeX!==pose.x||beforeY!==pose.y||Math.abs(target-eye)>.5;
    looked=false;
    last=active ? time : 0;
    if (active) invalidate();
    return active ? dt : 0;
  }
  resize();
  return {
    camera,resize,step,suspend,key,
    environment(isNight:boolean,lights:boolean) {
      night=isNight; indoor=lights;
      finishes.illuminate(night,indoor);
      context.sky(night);
    },
    jump(stop:WalkStop) {
      suspend();pose={...stops[stop]};
      tour.reset(stop==='attic');
      // Leave both parked vehicles in frame on narrow portrait screens.
      if(stop==='approach' && camera.aspect<1) Object.assign(pose,{x:3650,y:-14000,yaw:.061});
      step(performance.now(),true);
      canvas.focus({preventScroll:true});invalidate();
    },
    dispose() {
      events.abort();panels.close();ladder.dispose();finishes.dispose();context.dispose();
      scene.remove(bounce,fill,bedside);
      delete canvas.dataset.walkPose;delete canvas.dataset.openDoors;
    },
  };
}
