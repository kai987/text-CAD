import plan from '../../output/review/design_manifest.json' with { type: 'json' };
import model from '../../output/review/house_3d_assumptions_R01.json' with { type: 'json' };

// Navigation uses CAD millimetres (+X east, +Y north). Camera yaw turns clockwise from north.
export type WalkLevel = 1 | 2 | 3;
export type WalkPose = { x: number; y: number; level: WalkLevel; yaw: number; pitch: number };
export type WalkRect = [number, number, number, number];
export type Obstacles = Record<WalkLevel, WalkRect[]>;
export const floors = plan.floors;
export const site = model.site;
const { deck_bounds_mm: deck, hatch_bounds_mm: opening } = model.attic;
export const atticDeck = [deck[0],deck[1],deck[3],deck[4]];
export const hatch = [opening[0],opening[1],opening[3],opening[4]];
const hatchGuard = [hatch[0]-40,hatch[1]-40,hatch[2]+40,hatch[3]+40];
const p = plan.parameters;
export const storeyHeight=p.storey_height;
const step = p.tread, halfRise = p.storey_height/2;
const stair = floors[1].rooms.find(room => room.id === 'stairs')!.polygon_mm;
const west = Math.min(...stair.map(a => a[0])), east = Math.max(...stair.map(a => a[0]));
const start = Math.min(...stair.map(a => a[1])), landing = start + (p.risers/2-1)*step;
const divider = (west+east)/2;
const radius = 162;
export const stop = (level: WalkLevel, x: number,y: number,yaw: number,pitch = -8): WalkPose =>
  ({ level,x,y,yaw: yaw*Math.PI/180,pitch:pitch*Math.PI/180 });
export const stops = {
  approach: stop(1,2780,-11900,7,10),
  parking: stop(1,3660,-9180,28,-3),
  entry: stop(1,1430,-2850,0,4),
  living: stop(1,2350,3440,134,-12),
  kitchen: stop(1,4000,2790,57,-10),
  dining: stop(1,5330,970,56,-14),
  wash: stop(1,4630,5590,30,-17),
  bath: stop(1,6660,5580,42,-23),
  stairs: stop(1,1630,3510,0,14),
  hall: stop(2,630,3830,90,26),
  master: stop(2,4770,3760,131,-15),
  bed2: stop(2,2230,2940,165,-18),
  bed3: stop(2,3940,4780,69,-12),
  balcony: stop(2,1860,-475,91,-10),
  attic: stop(3,4220,1260,0,-5),
};
export type WalkStop = keyof typeof stops | 'foyer' | 'wc' | 'storage';
export type Destinations = Partial<Record<WalkStop,WalkPose>>;
export function parseStop(value:string|null,available:Destinations=stops):WalkStop|null {
  return value && Object.hasOwn(available,value) ? value as WalkStop : null;
}

const inside = (x:number,y:number,rect:number[]) =>
  x>=rect[0] && x<=rect[2] && y>=rect[1] && y<=rect[3];

// Most samples around the walker's perimeter are in the same room. Reject
// other rooms by bounds before testing the exact (sometimes concave) outline.
const roomsByFloor = floors.map(floor => floor.rooms.map(({id,polygon_mm:polygon}) => {
  const xs=polygon.map(v=>v[0]), ys=polygon.map(v=>v[1]);
  const bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  return {id, polygon, bounds};
}));

function roomAt(x:number,y:number,level:1|2) {
  for (const room of roomsByFloor[level-1]) {
    if (inside(x,y,room.bounds) && within(x,y,room.polygon)) return room.id;
  }
}

function within(x:number,y:number,polygon:number[][]) {
  let result=false;
  for (let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
    const [a,b]=polygon[i], [c,d]=polygon[j];
    if ((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a) result=!result;
  }
  return result;
}

export function doorway(door:typeof floors[number]['doors'][number],level:number,
  walls:Pick<typeof p,'external_wall'|'internal_wall'>) {
  const horizontal = door.axis==='h';
  const width=door.kind==='bypass' ? door.width/2-50 : door.width;
  const half = (door.a==='outside'||door.b==='balcony' ? walls.external_wall : walls.internal_wall)/2 + 2;
  const rect = horizontal ? [door.start,door.at-half,door.start+width,door.at+half]
    : [door.at-half,door.start,door.at+half,door.start+width];
  return { ...door, horizontal, level, passWidth:width, rect };
}
export const doors = floors.flatMap(f => f.doors.map(door=>doorway(door,f.floor,p)));

const doorways = floors.map(floor => doors.filter(d => d.level===floor.floor).map(d=>d.rect));
const [left,south,right,north] = site.lot_bounds_mm;
const courtyard = [left+210,south,right-210,north-210];

export function currentRoom({x,y,level}: WalkPose) {
  if (level===3) return 'attic';
  return roomAt(x,y,level) ?? (y<0 || x<0 || y>p.depth || x>p.width ? 'outside' : 'door');
}
function permitted(x:number,y:number,level:WalkLevel) {
  if (level===3) return inside(x,y,atticDeck) && !inside(x,y,hatchGuard);
  if (level===1 && (x<0 || x>p.width || y<0 || y>p.depth)) {
    if (y<south+200) return x>=-5200 && x<=p.width+5200 && y>=-14500;
    return inside(x,y,courtyard);
  }
  if (x>=west && x<=east && y>=start && y<landing) {
    // Do not step across the centre stringer or into the opposite flight.
    if (level===2) return x<=west+p.stair_width;
    if (x<east-p.stair_width && y>5260) return false;
  }
  if (roomAt(x,y,level)) return true;
  for (const rect of doorways[level-1]) if (inside(x,y,rect)) return true;
  return false;
}

export function canStand(x:number,y:number,level:WalkLevel,blocks:Obstacles,allows=permitted) {
  if (!allows(x,y,level)) return false;
  for (const [l,b,r,t] of blocks[level]) {
    const dx=Math.max(l-x,x-r,0),dy=Math.max(b-y,y-t,0);
    if (dx*dx+dy*dy < radius*radius) return false;
  }
  for (const [dx,dy] of perimeter) if (!allows(x+dx,y+dy,level)) return false;
  return true;
}
const perimeter = Array.from({length:12},(_,i)=>[radius*Math.cos(i*Math.PI/6),radius*Math.sin(i*Math.PI/6)]);

export function walkHeight(x:number,y:number,level:WalkLevel) {
  if (level===3) return deck[5];
  if (x>=west && x<=east && y>=start && y<=p.depth-p.external_wall &&
      (level===2 || y>=landing || x>=east-p.stair_width)) {
    const f=Math.min(1,(y-start)/(landing-start));
    return halfRise*(level===1 ? f : 2-f);
  }
  if (level===2) return p.storey_height;
  if (x>=0 && x<=p.width && y>=0 && y<=p.depth) return 0;
  if (inside(x,y,site.entrance.footprint_mm)) return y<-1600 ? -330 : y<-1300 ? -160 : -25;
  return site.grade_z_mm;
}

export function advance(pose:WalkPose,dx:number,dy:number,blocks:Obstacles) {
  sweep(pose,dx,dy,(x,y)=>{
    let next=pose.level;
    if (next!==3 && x>west && x<east && y>=landing && y<=p.depth-p.external_wall) {
      next=x<divider ? 2 : 1;
    }
    if (Math.abs(walkHeight(x,y,next)-walkHeight(pose.x,pose.y,pose.level))>190 || !canStand(x,y,next,blocks)) return;
    return next;
  });
}

/** Substep the swept disc to keep it inside the actual door gaps even at a low frame rate. */
export function sweep(pose:WalkPose,dx:number,dy:number,levelAt:(x:number,y:number)=>WalkLevel|undefined) {
  const count=Math.max(1,Math.ceil(Math.hypot(dx,dy)/38));
  function attempt(x:number,y:number) {
    const next=levelAt(x,y);
    if (!next) return;
    pose.x=x;pose.y=y;pose.level=next;
  }
  for(let i=0;i<count;i++) {
    if (dx) attempt(pose.x+dx/count,pose.y);
    if (dy) attempt(pose.x,pose.y+dy/count);
  }
}

export const houseRoute={stops,doors,floors,advance,walkHeight,currentRoom,entryHinge:18};
