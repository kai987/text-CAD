import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import type { Object3D } from 'three';

// CAD positions in millimetres, with the rocker facing into the occupied room.
// The lower and upper stair fixtures have separate switches on their landings.
const plates:Record<string,[number,number,number,number]>={
  'F1:foyer':[1950,1780,1150,0],
  'F1:ldk':[1940,1880,1150,180],
  'F1:wash':[4040,5280,1150,180],
  'F1:bath':[6190,6350,1150,90],
  'F1:wc':[2180,5500,1150,90],
  'F1:stairs':[2080,4640,1300,-90],
  'F1:under_stairs':[1030,4630,1030,-90],
  'F2:master':[4600,4280,3950,0],
  'F2:bed2':[1670,3280,3950,0],
  'F2:bed3':[3480,4690,3950,90],
  'F2:hall':[1190,4280,3950,0],
  'F2:wc':[2180,5500,3950,90],
  'F2:stairs':[180,4650,3770,90],
  'F3:attic':[5935,3830,6410,-90],
};

export function roomCircuit(level:number,room:string,mounts:typeof plates=plates) {
  const id='F'+level+':'+room;
  return Object.hasOwn(mounts,id) ? id : null;
}

// Include the indirect strips, vanity and bedside shades in the same circuit
// as their room's main light. Match by CAD name, even for identical floor plans.
export function fixtureCircuit(name:string) {
  const [floor,group,room,decor]=name.split(':');
  if (floor==='attic') return 'F3:attic';
  const id=group==='furniture'?decor:room;
  if (id==='dining'||id==='kitchen'||id==='living') return 'F1:ldk';
  return floor+':'+(id==='hall_vanity'?'hall':id);
}

export function walkLights(objects:ReadonlyMap<string,Object3D>,mounts:typeof plates=plates) {
  const group=new Group();
  const hit=new Map<Object3D,string>();
  const geometry=new BoxGeometry();
  const edge=new MeshStandardMaterial({color:0xb9b5a9,roughness:.5});
  const face=new MeshStandardMaterial({color:0xfffcf4,roughness:.42});
  const on=new MeshBasicMaterial({color:0xffb34c});
  const off=new MeshBasicMaterial({color:0x557e89});
  const switches=new Map<string,(enabled:boolean)=>void>();
  let master=true;
  const exceptions=new Set<string>();
  function enabled(id:string) { return master!==exceptions.has(id); }

  for (const [id,[x,y,z,yaw]] of Object.entries(mounts)) {
    const mount=new Group();
    mount.name='switch:'+id;
    mount.position.set(x,z,-y).multiplyScalar(.001);
    mount.rotation.y=yaw*Math.PI/180;
    group.add(mount);
    function piece(w:number,h:number,d:number,depth:number,material:MeshStandardMaterial|MeshBasicMaterial) {
      const part=new Mesh(geometry,material);
      part.scale.set(w,h,d);
      part.position.z=depth;
      mount.add(part);
      hit.set(part,id);
      return part;
    }
    piece(.087,.137,.009,.0045,edge);
    piece(.084,.134,.006,.011,face);
    piece(.066,.098,.002,.015,edge);
    const rocker=piece(.060,.092,.009,.021,face);
    const pilot=piece(.026,.005,.003,.026,on);
    pilot.position.y=.028;
    switches.set(id,powered=>{
      rocker.rotation.x=powered?-.092:.092;
      pilot.position.z=powered ? .024 : .029;
      pilot.material=powered?on:off;
    });
  }
  for (const [name,mesh] of objects) {
    if (name.includes(':indoor_light:') || mesh.userData.interiorAccent==='paper') hit.set(mesh,fixtureCircuit(name));
  }
  function refresh() {
    for (const [id,set] of switches) set(enabled(id));
  }
  refresh();
  return {
    group,hit,enabled,
    circuit:(level:number,room:string)=>roomCircuit(level,room,mounts),
    powered:(name:string)=>enabled(fixtureCircuit(name)),
    reset(value:boolean) {
      if (master===value) return;
      master=value;
      exceptions.clear();
      refresh();
    },
    toggle(id:string) {
      if (!switches.has(id)) return;
      if (!exceptions.delete(id)) exceptions.add(id);
      switches.get(id)!(enabled(id));
    },
    dispose() {
      group.removeFromParent();
      for (const resource of [geometry,edge,face,on,off]) resource.dispose();
    },
  };
}
