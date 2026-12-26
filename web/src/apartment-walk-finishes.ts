import {
  BoxGeometry, BufferAttribute, CylinderGeometry, DataTexture, Group, LinearFilter,
  LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, RepeatWrapping, RGBAFormat, SRGBColorSpace,
} from 'three';
import type { Object3D, Scene } from 'three';
import { apartmentRoute, corridorDepth } from './apartment-walk-layout.ts';

// Tileable oak boards. Generate once per tour and use the actual CAD axes
// for both the floor and the vertical grain on doors and fitted wardrobes.
function oakMap() {
  const n=512,pixels=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const row=Math.floor(y/64),u=x/n*2*Math.PI;
    const grain=Math.sin(y*1.86+Math.sin(u*3)*.8+Math.sin(u+row)*2);
    const joint=y%64===0 || (x+row*179)%n===0;
    const shade=joint?-25:Math.sin(row*5)*6+grain*3+Math.sin((x+19*y)*132.7)*2;
    pixels.set([214+shade,185+shade,149+shade,255],(y*n+x)*4);
  }
  const texture=new DataTexture(pixels,n,n,RGBAFormat);
  texture.colorSpace=SRGBColorSpace;
  texture.wrapS=texture.wrapT=RepeatWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=LinearMipmapLinearFilter;
  texture.magFilter=LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export function apartmentFinishes(scene:Scene,root:Object3D,objects:ReadonlyMap<string,Object3D>) {
  const group=new Group();
  group.position.copy(root.position);
  scene.add(group);
  const cube=new BoxGeometry(),disk=new CylinderGeometry(1,1,1,40);
  const timber=oakMap();
  const floor=new MeshStandardMaterial({map:timber,roughness:.73});
  const joinery=new MeshStandardMaterial({color:0xd4b694,map:timber,roughness:.61});
  const colours=new Map<number,MeshStandardMaterial>();
  const restore:(()=>void)[]=[];
  function paint(color:number) {
    let mat=colours.get(color);
    if (!mat) {
      mat=new MeshStandardMaterial({color,roughness:.76});
      colours.set(color,mat);
    }
    return mat;
  }
  function add(color:number,x:number,y:number,z:number,w:number,d:number,h:number,parent:Object3D=group) {
    const mesh=new Mesh(cube,paint(color));
    mesh.position.set(x,z,-y).multiplyScalar(.001);
    mesh.scale.set(w,h,d).multiplyScalar(.001);
    mesh.receiveShadow=true;
    parent.add(mesh);
    if(parent!==group) restore.push(()=>mesh.removeFromParent());
    return mesh;
  }
  for(const [name,mesh] of objects) {
    if(!(mesh instanceof Mesh)) continue;
    const slab=name==='F1:floor_slab';
    if(!slab && !/^F1:(storage_\d+|D\d+_door_\w+)$/.test(name)) continue;
    const {geometry,material}=mesh;
    const pos=geometry.getAttribute('position');
    const uv=new BufferAttribute(new Float32Array(pos.count*2),2);
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i),z=pos.getZ(i);
      uv.setXY(i,slab?x/2:pos.getY(i)/2.5,slab?-z/1.12:(x+z)/1.6);
    }
    mesh.geometry=geometry.clone().setAttribute('uv',uv);
    mesh.material=slab?floor:joinery;
    restore.push(()=>{
      mesh.geometry.dispose();
      mesh.geometry=geometry;
      mesh.material=material;
    });
  }

  const metal=0x3c4142,white=0xece7dd,ash=0xa17c58;
  // The shared north gallery and canopy are illustrative, extending only
  // across the frontage of this unit. Its parapet matches the walk boundary.
  const back=8400+corridorDepth;
  add(0x999a98,3900,8400+corridorDepth/2,-95,7800,corridorDepth,190);
  add(white,3900,8400+corridorDepth/2,2600,7800,corridorDepth,200);
  add(white,3900,back-50,530,7800,100,1060);
  add(metal,3900,back-50,1070,7800,124,20);
  for(const x of [50,7750]) add(white,x,8400+corridorDepth/2,1250,100,corridorDepth,2500);
  add(metal,3900,-1450,1110,7800,114,20);
  add(0xa9a9a1,4100,7550,3,1398,1298,6);
  add(ash,4100,6900,5,1400,35,10);
  // Genkan threshold, door viewer, jamb and intercom outside the shoe cabinet.
  add(metal,4250,8375,9,900,155,18);
  for (const x of [3778,4722]) add(metal,x,8300,1060,44,216,2120);
  add(metal,4250,8300,2122,988,216,44);
  const entry=objects.get('F1:D01_door_swing')!;
  add(metal,4250,8319,1560,24,9,24,entry);
  add(metal,4625,8321,1300,55,8,112,entry);
  add(0x283337,4990,8418,1320,139,36,228);
  add(0xbabbb9,4990,8440,1286,121,9,140);
  add(metal,4990,8448,1262,62,8,38);
  add(0x788e9d,4990,8439,1393,35,8,35);
  add(0x766e61,4250,8640,5,830,410,10);
  for (let i=0;i<5;i++) add(0xa59781,4250,8490+i*75,11,810,16,2);
  for(const door of apartmentRoute.doors) {
    if(door.kind==='open') continue;
    const leaf=objects.get('F1:'+door.id+'_door_'+door.kind)!;
    const horizontal=door.horizontal;
    const along=door.start+door.width-(door.direction>0 && door.kind==='slide'?door.width-75:75);
    for(const side of [-1,1]) {
      const offset=door.at+side*22;
      add(metal,horizontal?along:offset,horizontal?offset:along,1060,horizontal?32:10,horizontal?10:32,
        door.kind==='swing'?350:150,leaf);
    }
    for(const end of [door.start-16,door.start+door.width+16]) {
      add(ash,horizontal?end:door.at,horizontal?door.at:end,1050,horizontal?32:118,horizontal?118:32,2100);
    }
    add(ash,horizontal?door.start+door.width/2:door.at,horizontal?door.at:door.start+door.width/2,
      2119,horizontal?door.width+64:118,horizontal?118:door.width+64,38);
  }

  // Cabinet reveals, recessed pulls, and a light oak kitchen valance.
  for (const x of [800,7000]) {
    for(const y of [6000,6500]) add(ash,x+(x===800?1:-1),y,1050,3,5,2092);
    for(const y of [5950,6050]) add(metal,x+(x===800?8:-8),y,1060,16,14,245);
  }
  add(0xddd8cf,1450,3193,1290,2298,13,750);
  for(let i=0;i<4;i++) {
    add(white,588+i*575,3020,1945,570,355,615);
    add(ash,588+i*575,2839,1650,570,12,24);
  }
  add(0xbbada0,6110,1750,5,1450,2030,9);
  // Low skirtings stop at the internal openings and balcony tracks.
  for(const x of [207,7593]) add(ash,x,1700,42,14,3000,84);
  for(const [start,end] of [[200,900],[3000,4800],[6900,7600]]) {
    add(ash,(start+end)/2,207,42,end-start,14,84);
  }
  for(const x of [3407,4793]) {
    for(const [start,end] of [[4300,5550],[6350,8200]]) add(ash,x,(start+end)/2,42,14,end-start,84);
  }
  // A slim timber shelf and two framed prints beside the dining table.
  add(ash,288,1450,962,175,1290,28);
  for (const [i,y] of [1190,1710].entries()) {
    add(0x624d3c,226,y,1480,52,438,650);
    add(white,254,y,1480,6,410,620);
    add(i?0xb86e4f:0x758c87,260,y,1370,6,316,220);
    const disc=new Mesh(disk,paint(i?0x758c87:0xd4a266));
    disc.scale.set(.104,.004,.104);
    disc.rotation.z=Math.PI/2;
    disc.position.set(.263,1.59,-y/1000);
    group.add(disc);
  }
  // Two framed landscape prints face the beds, clear of door openings.
  for(const x of [1770,6110]) {
    add(ash,x,5216,1440,1030,29,710);
    add(0xf6f1e5,x,5233,1440,993,6,677);
    add(0x839993,x,5239,1360,784,6,224);
    add(0x475e63,x,5243,1276,784,6,72);
    const sun=new Mesh(disk,paint(0xc4784b));
    sun.scale.set(.077,.004,.077);
    sun.rotation.x=Math.PI/2;
    sun.position.set(x/1000+.16,1.57,-5.243);
    group.add(sun);
  }
  return {
    group,
    dispose(){
      group.removeFromParent();
      restore.forEach(fn=>fn());
      for(const resource of [cube,disk,timber,floor,joinery,...colours.values()]) resource.dispose();
    },
  };
}
