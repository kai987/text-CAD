import { Vector3 } from 'three';
import type { Object3D, Ray } from 'three';
import { houseRoute, storeyHeight } from './walk-layout.ts';
import type { Obstacles, WalkPose, WalkRect } from './walk-layout.ts';

export function walkDoors(objects: ReadonlyMap<string,Object3D>,
  {doors,currentRoom,entryHinge,proximity}:Pick<typeof houseRoute,'doors'|'currentRoom'|'entryHinge'> & {proximity?:number}=houseRoute) {
  const rotatedHinge = new Vector3();
  const parts=doors.filter(d=>d.kind!=='open').map(door=>{
    const prefix='F'+door.level+':'+door.id;
    const names=door.kind==='bypass' ? [prefix+'_slider_frame_2',prefix+'_slider_glass_2']
      : [prefix+'_door_'+door.kind, prefix+'_slide_pull', prefix+':handle'];
    const leaves=names.flatMap(n=>objects.get(n) ?? []);
    const hinge=new Vector3((door.start+(door.hinge_at_end ? door.width : 0))/1000,0,-(door.id==='D01'?entryHinge:door.at)/1000);
    const lower=(door.level-1)*storeyHeight/1000;
    return {door,leaves,hinge,lower,open:0,target:0,manual:null as number|null};
  });
  function set(part:typeof parts[number],open:number) {
    const {door,leaves,hinge}=part;
    part.open=open;
    for (const leaf of leaves) {
      if (door.kind==='swing') {
        leaf.rotation.y=-door.direction*open*Math.PI/2;
        leaf.position.copy(hinge).sub(rotatedHinge.copy(hinge).applyQuaternion(leaf.quaternion));
      } else {
        const travel=(door.kind==='bypass' ? door.width/2-12 : door.direction*door.width)*open/1000;
        if (door.horizontal) leaf.position.x=travel;
        else leaf.position.z=-travel;
      }
    }
  }

  type Panel=typeof parts[number];
  function offset({door}:Panel,pose:WalkPose) {
    const along=door.start+door.passWidth/2;
    const dx=(door.horizontal?along:door.at)-pose.x;
    const dy=(door.horizontal?door.at:along)-pose.y;
    return {dx,dy,distance:Math.hypot(dx,dy)};
  }
  function atThreshold(part:Panel,pose:WalkPose) {
    const {dx,dy}=offset(part,pose);
    return Math.abs(part.door.horizontal?dy:dx)<260 &&
      Math.abs(part.door.horizontal?dx:dy)<part.door.passWidth/2+165;
  }
  function toggle(part:Panel,pose:WalkPose) {
    if (part.target && atThreshold(part,pose)) return;
    part.target=part.manual=1-part.target;
  }
  function facing(pose:WalkPose) {
    const room=currentRoom(pose);
    let best:Panel|undefined, closest=Infinity;
    for (const part of parts) {
      const {door}=part;
      if (door.level!==pose.level || (door.a!==room && door.b!==room)) continue;
      const facingWall=door.horizontal?Math.cos(pose.yaw):Math.sin(pose.yaw);
      if (proximity && Math.abs(facingWall)<.25) continue;
      const {dx,dy,distance}=offset(part,pose);
      if (distance>=(part.manual===null?1800:3250) || distance>=closest || (part.target && atThreshold(part,pose))) continue;
      if (dx*Math.sin(pose.yaw)+dy*Math.cos(pose.yaw)<.62*distance) continue;
      best=part;
      closest=distance;
    }
    return best;
  }
  return {
    prompt(pose:WalkPose):'openDoor'|'closeDoor'|null {
      const panel=facing(pose);
      return panel ? (panel.target?'closeDoor':'openDoor') : null;
    },
    interact(pose:WalkPose,hit?:Object3D) {
      const part=hit ? parts.find(p=>p.leaves.some(leaf=>leaf.getObjectById(hit.id))) : facing(pose);
      if (!part || part.door.level!==pose.level) return false;
      toggle(part,pose);
      return true;
    },
    // A fully open pocket door can be hidden inside the wall. Allow a
    // click in the clear opening up to the first visible surface.
    opening(pose:WalkPose,ray:Ray,maxDistance:number) {
      let nearest:Panel|undefined;
      for (const part of parts) {
        const {door,target}=part;
        if (!target || door.level!==pose.level) continue;
        const axis=door.horizontal?'z':'x';
        const at=(door.horizontal?-door.at:door.at)/1000;
        if (!ray.direction[axis]) continue;
        const distance=(at-ray.origin[axis])/ray.direction[axis];
        if (distance<0 || distance>maxDistance) continue;
        const hit=ray.at(distance,new Vector3());
        const along=(door.horizontal?hit.x:-hit.z)*1000;
        if (along<door.start || along>door.start+door.passWidth || hit.y<part.lower || hit.y>part.lower+2.1) continue;
        nearest=part;
        maxDistance=distance;
      }
      if (!nearest) return false;
      toggle(nearest,pose);
      return true;
    },
    blockClosed(blocks:Obstacles) {
      for (const {door,open,target} of parts) {
        if (!target || open<.9) blocks[door.level as 1|2].push(door.rect as WalkRect);
      }
    },
    update(pose:WalkPose,seconds:number,instant:boolean) {
      let moving=false;
      const opened:string[]=[];
      for (const part of parts) {
        const {door,open}=part;
        const distance=offset(part,pose).distance;
        // A manual override wins even inside the auto-open radius. Restore
        // proximity mode after leaving the vicinity or choosing a new stop.
        if (instant || pose.level!==door.level || distance>3500) part.manual=null;
        // A short trigger distance prevents opening both bedroom doors
        // while passing between them in the narrow apartment hall.
        const range=(door.a==='outside'?1320:proximity??1320)+(open===1?170:0);
        const target=part.manual ?? Number(pose.level===door.level && distance<range);
        part.target=target;
        if (target!==open) {
          const delta=Math.min(Math.abs(target-open),seconds*3.8);
          set(part,instant ? target : open+Math.sign(target-open)*delta);
          moving ||= part.open!==target;
        }
        if (part.open>.9) opened.push(door.id);
      }
      return {moving,opened};
    },
    close() { parts.forEach(part=>set(part,0)); },
  };
}
