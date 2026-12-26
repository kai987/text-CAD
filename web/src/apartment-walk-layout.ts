import plan from '../../output/review/apartment_2ldk_manifest.json' with {type:'json'};
import {canStand,doorway,stop,sweep} from './walk-layout.ts';
import type {Destinations,Obstacles,WalkPose,WalkRect} from './walk-layout.ts';

// Same reference faces as src/lib/apartment_plan.py. The manifest carries
// the dimensions and openings but only area summaries for the rooms.
const p=plan.parameters;
const {external_wall:e,internal_wall:t,width,depth,balcony_depth:balcony}=p;
const west=e+p.west_room_width, hallLeft=west+t,hallRight=hallLeft+p.hall_width;
const east=hallRight+t, right=width-e, north=depth-e;
const south=e+p.ldk_depth, bedrooms=north-p.bedroom_depth;
const wet=south+t, wetTop=bedrooms-t, bath=e+p.bath_width, wc=east+p.toilet_width;
const foyer=north-p.foyer_depth;
export const corridorDepth=2000;
const bounds:Record<string,WalkRect>={
  ldk:[e,e,right,south],master:[e,bedrooms,west,north],bed2:[east,bedrooms,right,north],
  bath:[e,wet,bath,wetTop],wash:[bath+t,wet,west,wetTop],wc:[east,wet,wc,wetTop],
  storage:[wc+t,wet,right,wetTop],foyer:[hallLeft,foyer,hallRight,north],hall:[hallLeft,wet,hallRight,foyer],
  balcony:[100,-balcony+100,width-100,0],outside:[100,depth,width-100,depth+corridorDepth-100],
};
const rooms=Object.entries(bounds).map(([id,rect])=>{
  const [l,b,r,n]=rect;
  return {id,rect,polygon_mm:[[l,b],[r,b],[r,n],[l,n],[l,b]]};
});
const doors=plan.doors.map(d=>doorway(d,1,p));
// From inside, the east leaf of each south pair slides west. Only that
// half of the threshold joins the balcony. Other windows never allow passage.
export const balconyGaps=plan.windows.filter(w=>w.sill===0).map(w=>({
  id:w.id,rect:[w.start+w.width/2+65,-2,w.start+w.width-50,e+2] as WalkRect,
}));
const portals=[...doors,...balconyGaps];
const contains=(rect:number[],x:number,y:number)=>x>=rect[0] && x<=rect[2] && y>=rect[1] && y<=rect[3];
const roomAt=(x:number,y:number)=>rooms.find(r=>contains(r.rect,x,y))?.id;
function allowed(x:number,y:number) {
  return !!roomAt(x,y) || portals.some(p=>contains(p.rect,x,y));
}
export function apartmentCanStand(x:number,y:number,blocks:Obstacles) {
  return canStand(x,y,1,blocks,allowed);
}
export const apartmentRoute={
  stops:{
    entry:stop(1,4250,9940,180,-9),foyer:stop(1,4250,7680,182,-6),
    hall:stop(1,4090,5400,180,-7),living:stop(1,6420,2930,198,-16),
    dining:stop(1,3400,2170,243,-12),kitchen:stop(1,2900,1150,-44,-12),
    master:stop(1,2850,5550,-28,-13),bed2:stop(1,5290,5680,28,-14),
    wash:stop(1,2810,3600,-22,-17),bath:stop(1,1180,3600,-15,-25),
    wc:stop(1,5400,3630,0,-27),storage:stop(1,6590,3900,62,-12),
    balcony:stop(1,6240,-880,0,-6),
  } satisfies Destinations,
  doors,balconyGaps,entryHinge:doors[0].at,floors:[{rooms}],proximity:650,
  currentRoom:({x,y}:WalkPose)=>roomAt(x,y)??(balconyGaps.some(g=>contains(g.rect,x,y))?'ldk':'door'),
  walkHeight:()=>0,
  advance(pose:WalkPose,dx:number,dy:number,blocks:Obstacles) {
    sweep(pose,dx,dy,(x,y)=>apartmentCanStand(x,y,blocks)?1:undefined);
  },
};
