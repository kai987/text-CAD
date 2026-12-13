import { BoxGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, Plane, Vector3 } from 'three';
import type { Object3D, Ray } from 'three';
import model from '../../output/review/house_3d_assumptions_R01.json' with { type:'json' };
import { currentRoom, walkHeight } from './walk-layout.ts';
import type { WalkPose, WalkRect } from './walk-layout.ts';

const ladder=model.attic.ladder;
const [foot,centre,lower]=ladder.foot_mm;
const [head,,upper]=ladder.top_mm;
const landing=(bounds:number[]) => (bounds[0]+bounds[2])/2;
const below=landing(ladder.bottom_landing_bounds_mm);
const above=landing(ladder.upper_landing_bounds_mm);
const angle=Math.atan2(upper-lower,head-foot);
const mix=MathUtils.lerp;
const ease=(fraction:number)=>MathUtils.smoothstep(fraction,0,1);

export type LadderState='stowed'|'lowering'|'deployed'|'retracting'|'ascending'|'descending';
export type LadderAction='lower'|'retract'|'climb'|'descend';
export const ladderBlock=ladder.deployed_plan_bounds_mm as WalkRect;

// Include the spaces between rungs without selecting through a nearer wall.
const incline=new Plane().setFromNormalAndCoplanarPoint(
  new Vector3(Math.sin(angle),-Math.cos(angle),0),new Vector3(foot,lower,-centre).multiplyScalar(.001));
export function betweenRungs(ray:Ray,limit:number) {
  const point=ray.intersectPlane(incline,new Vector3());
  return point && point.distanceTo(ray.origin)<=limit && point.y>=lower/1000 && point.y<=upper/1000 &&
    -point.z>=ladderBlock[1]/1000 && -point.z<=ladderBlock[3]/1000;
}

// The source assembly is the fully deployed CAD study. Animate a walk-only
// copy in metres, leaving the selectable model and its section meshes alone.
export function ladderModel(source:Object3D) {
  const group=source.clone();
  group.visible=true;
  const parts=new Map(group.children.map(o=>[o.userData.cadName as string,o]));
  const lid=parts.get('attic_access:hatch_lid')!;
  const rails=['left','right'].map(side=>parts.get('attic_access:'+side+'_stringer')!);
  const hinges=['left','right'].map(side=>parts.get('attic_access:hinge_'+side)!);
  const treads=group.children.filter(o=>o.userData.cadName.includes(':tread_'));
  const hinge=new Vector3(head,ladder.lid_hinge_z_mm,-centre).multiplyScalar(.001);
  const top=new Vector3(head,upper,-centre).multiplyScalar(.001);
  const axis=new Vector3(0,0,1);
  const cover=new Group();
  group.add(cover);
  cover.add(lid);
  // A dark pull and two short stand-offs remain visible against the closed lid.
  const grip=new BoxGeometry();
  const finish=new MeshStandardMaterial({color:0x65442b,roughness:.47,metalness:.3});
  function handle(x:number,y:number,z:number,width:number,height:number,depth:number) {
    const bar=new Mesh(grip,finish);
    bar.scale.set(width,height,depth);
    bar.position.set(x,y,z).applyAxisAngle(axis,angle).add(hinge);
    bar.rotation.z=angle;
    cover.add(bar);
  }
  handle(-.97,-.087,0,.032,.025,.24);
  for (const side of [-1,1]) handle(-.97,-.047,side*.1,.023,.064,.023);
  const offset=new Vector3();
  function set(progress:number) {
    // Open the panel before swinging the nested rails clear. The rungs
    // telescope along their original incline and keep their full dimensions.
    const lidAngle=-angle*(1-ease(progress/.52));
    cover.rotation.z=lidAngle;
    cover.position.copy(hinge).sub(offset.copy(hinge).applyAxisAngle(axis,lidAngle));
    cover.position.y+=(model.attic.slab_bounds_mm[2]/1000-hinge.y)*(1-ease(progress/.24));
    for (const bracket of hinges) bracket.visible=progress>.16;
    const fold=1-ease((progress-.18)/.44);
    const length=mix(.34,1,ease((progress-.55)/.45));
    const rotation=-angle*fold;
    for (const rail of rails) {
      rail.scale.set(length,length,1);
      rail.rotation.z=rotation;
      rail.position.copy(top).sub(offset.copy(top).multiply(rail.scale).applyAxisAngle(axis,rotation));
      rail.position.y+=.072*fold;
    }
    for (const rung of treads) {
      const index=Number(rung.userData.cadName.split('_').at(-1));
      const slide=(1-index/ladder.riser_count)*(1-length);
      rung.rotation.z=rotation;
      offset.set((head-foot)*slide/1000,(upper-lower)*slide/1000,0).sub(top);
      rung.position.copy(top).add(offset.applyAxisAngle(axis,rotation));
      rung.position.y+=.072*fold;
    }
  }
  set(0);
  return {
    group,set,
    dispose(){ group.removeFromParent();grip.dispose();finish.dispose(); },
  };
}

type Waypoint = Pick<WalkPose,'x'|'y'|'yaw'|'pitch'> & {eye:number; floor:number};

// Approach from the stairs, pass through the centre of the opening on the
// climbing side of the rails, then crouch onto the unguarded east landing.
const bottom:Waypoint={x:below,y:centre,eye:lower+1550,floor:lower,yaw:Math.PI/2,pitch:.94};
const opening:Waypoint={x:head-420,y:centre,eye:upper+75,floor:upper-1010,yaw:Math.PI/2,pitch:.91};
const deck:Waypoint={x:above,y:centre,eye:upper+980,floor:upper,yaw:0,pitch:-.17};

export function atticTour(model:ReturnType<typeof ladderModel>) {
  let state:LadderState='stowed';
  let elapsed=0;
  let from:Waypoint=bottom;
  function busy(){return state!=='stowed' && state!=='deployed';}
  function action(pose:WalkPose):LadderAction|null {
    if (busy()) return null;
    if (pose.level===3) return 'descend';
    if (pose.level!==2 || currentRoom(pose)!=='hall' || Math.abs(pose.y-centre)>450) return null;
    if (pose.x>foot-162) return state==='deployed'?'retract':null;
    return state==='deployed'?'climb':'lower';
  }
  function start(pose:WalkPose,command:LadderAction) {
    const allowed=action(pose);
    if (command!==allowed && !(allowed==='climb' && command==='retract')) return false;
    elapsed=0;
    const floor=walkHeight(pose.x,pose.y,pose.level);
    from={...pose,eye:floor+(pose.level===3?980:1550),floor};
    state=({lower:'lowering',retract:'retracting',climb:'ascending',descend:'descending'} as const)[command];
    return true;
  }
  function step(pose:WalkPose,dt:number) {
    if (!busy()) return;
    elapsed+=dt;
    if (state==='lowering' || state==='retracting') {
      const progress=Math.min(1,elapsed/1.15);
      const lowering=state==='lowering';
      model.set(lowering ? progress : 1-progress);
      if (progress===1) state=lowering?'deployed':'stowed';
      return;
    }
    const up=state==='ascending';
    const initial=up?bottom:deck;
    const approach=Math.max(.48,Math.hypot(from.x-initial.x,from.y-centre)/1670);
    const t=elapsed-approach;
    const west=-Math.PI/2;
    const facingEdge={...deck,yaw:west,pitch:-1.05};
    const through={...opening,yaw:west,pitch:-1.16};
    const exit={...bottom,pitch:.22};
    function move(a:Waypoint,b:Waypoint,fraction:number) {
      const k=ease(fraction);
      const delta=b.yaw-a.yaw;
      pose.x=mix(a.x,b.x,k);pose.y=mix(a.y,b.y,k);
      pose.pitch=mix(a.pitch,b.pitch,k);
      pose.yaw=a.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*k;
      const eye=mix(a.eye,b.eye,k);
      pose.level=eye>=upper?3:2;
      return {eye,floor:mix(a.floor,b.floor,k)};
    }
    if (t<0) {
      // Centre on the clear east aisle before moving along the attic, so
      // approaches from the far side cannot cut across the guardrails.
      if (!up && elapsed<approach*.4) return move(from,{...from,x:above},elapsed/(approach*.4));
      return up ? move(from,bottom,elapsed/approach)
        : move({...from,x:above},facingEdge,(elapsed/approach-.4)/.6);
    }
    if (t>=2.3) state='deployed';
    if (up) return t<1.35 ? move(bottom,opening,t/1.35) : move(opening,deck,(t-1.35)/.95);
    return t<.95 ? move(facingEdge,through,t/.95) : move(through,exit,(t-.95)/1.35);
  }
  return {
    get state(){return state;}, busy, action, start, step,
    reset(attic:boolean) {
      state=attic?'deployed':'stowed';
      model.set(attic?1:0);
    },
  };
}
