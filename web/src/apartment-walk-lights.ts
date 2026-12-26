import { CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import type { Object3D, Scene } from 'three';
import { createIndoorLighting } from './scene-lighting.ts';
import { walkLights } from './walk-lights.ts';

// Millimetres and yaw into the room. Fixtures and switches belong to the
// walk scene only. The apartment source has no electrical equipment layer.
const switches:Record<string,[number,number,number,number]>={
  'F1:foyer':[4800,7620,1140,-90],
  'F1:hall':[3400,4900,1140,90],
  'F1:ldk':[3160,3200,1140,0],
  'F1:master':[3300,6570,1140,-90],
  'F1:bed2':[4900,6570,1140,90],
  'F1:wc':[4900,4490,1140,90],
  'F1:storage':[6130,3300,1140,180],
  'F1:wash':[3300,4530,1140,-90],
  'F1:bath':[1600,4370,1140,-90],
};
const locations:[string,number,number,number][]=[
  ['foyer',4100,7530,103],['hall',4100,4890,130],
  ['ldk',5500,1800,330],['dining',1650,1325,265],['kitchen',1600,2660,122],
  ['master',1780,6600,268],['bed2',6240,6520,244],
  ['bath',900,4160,117],['wash',2500,4100,132],['wc',5400,3970,101],['storage',6600,4200,116],
];

export function apartmentLights(scene:Scene,objects:ReadonlyMap<string,Object3D>,origin:Object3D) {
  const lights=walkLights(objects,switches);
  const fixtures=new Group();
  fixtures.position.copy(origin.position);
  scene.add(fixtures);
  const cylinder=new CylinderGeometry(1,1,1,40);
  const shade=new CylinderGeometry(.54,1,1,48);
  const ash=new MeshStandardMaterial({color:0xad845b,roughness:.66});
  const trim=new MeshStandardMaterial({color:0x514a42,roughness:.48});
  const paper=new MeshStandardMaterial({color:0xfff8e8,roughness:.92});
  for(const [room,x,y,r] of locations) {
    const pendant=room==='dining';
    const bottom=pendant?1.76:2.412;
    const name='F1:indoor_light:'+room;
    function round(material:MeshStandardMaterial,radius:number,z:number,height:number,taper=false) {
      const mesh=new Mesh(taper?shade:cylinder,material);
      mesh.scale.set(radius/1000,height,radius/1000);
      mesh.position.set(x/1000,z,-y/1000);
      fixtures.add(mesh);
      lights.hit.set(mesh,'F1:'+(['kitchen','dining'].includes(room)?'ldk':room));
      return mesh;
    }
    round(trim,pendant?57:r*.88,2.486,.028);
    if(pendant) {
      round(trim,4,2.21,.54);
      round(ash,r+5,1.855,.18,true);
      round(trim,29,1.957,.03);
    } else round(ash,r,2.463,.029);
    const face=round(paper,r-5,bottom+.019,.038);
    face.name=face.userData.cadName=name+':diffuser';
    face.userData.indoorLight={
      id:'indoor_F1_'+room,category:'indoor',diffuser_label:face.name,
      light_position_glb_m:[x/1000,bottom-.02,-y/1000],target_glb_m:[x/1000,0,-y/1000],
      color_hex:pendant?'#ffda9f':'#ffe2b9',beam_angle_degrees:114,
      visual_intensity:pendant?1.8:r>200?5:2.7,visual_range_m:pendant?2.35:3.65,
    };
  }
  const runtime=createIndoorLighting(scene);
  runtime.register(fixtures);
  return {
    ...lights,runtime,fixtures,
    dispose(){
      lights.dispose();
      runtime.dispose();
      fixtures.removeFromParent();
      for(const resource of [cylinder,shade,ash,trim,paper]) resource.dispose();
    },
  };
}
