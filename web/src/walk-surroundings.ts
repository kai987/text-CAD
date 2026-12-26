import {
  BackSide, BoxGeometry, BufferAttribute, Color, CylinderGeometry, DataTexture, DodecahedronGeometry,
  Fog, Group, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BufferGeometry, Scene } from 'three';
import { site } from './walk-layout.ts';
import type { Obstacles } from './walk-layout';

// Walk-only scenery, outside the editable CAD hierarchy. Nothing here affects
// the lot area, the section tool, object picking or the orthographic framing.
export function walkSurroundings(scene:Scene, blocks:Obstacles, apartment=false) {
  const group=new Group();
  const priorFog=scene.fog, fog=new Fog(0xe1ecf1,11,36);
  scene.fog=fog;
  scene.add(group);

  const sphere=new SphereGeometry(56,32,64);
  const vertices=sphere.getAttribute('position');
  const colours=new BufferAttribute(new Float32Array(vertices.count*3),3);
  sphere.setAttribute('color',colours);
  const dome=new Mesh(sphere,new MeshBasicMaterial({side:BackSide,vertexColors:true,fog:false,toneMapped:false}));
  dome.position.set(4,0,0);
  group.add(dome);
  let lastNight:boolean|undefined;
  function sky(night:boolean) {
    if(night===lastNight)return;
    lastNight=night;
    const top=new Color(night?0x030c1c:0x629bd4), colour=new Color();
    fog.color.set(night?0x172a42:0xe1ecf1);
    for (let i=0;i<vertices.count;i++) {
      const h=Math.max(0,(vertices.getY(i)+1)/56);
      colour.copy(fog.color).lerp(top, Math.min(1,Math.sqrt(h)*1.25));
      colours.setXYZ(i,colour.r,colour.g,colour.b);
    }
    colours.needsUpdate=true;
  }

  // Batch the road, kerbs, verge and distant tree line in one draw call.
  const ground=apartment?-7.5:site.grade_z_mm/1000, edge=-site.lot_bounds_mm[1]/1000;
  const context:BufferGeometry[]=[];
  function add(source:BufferGeometry, x:number,y:number,z:number, tint:number) {
    const geometry=source.index ? source.toNonIndexed() : source;
    if(geometry!==source)source.dispose();
    const count=geometry.getAttribute('position').count;
    const values=new BufferAttribute(new Float32Array(count*3),3);
    const c=new Color(tint);
    for(let i=0;i<count;i++)values.setXYZ(i,c.r,c.g,c.b);
    geometry.setAttribute('color',values);
    context.push(geometry.translate(x,ground+y,z));
  }
  add(new BoxGeometry(90,.05,90),4,-.076,0,0x99a47f);
  add(new BoxGeometry(90,.05,10),4,-.026,edge+5,0x63696d);
  for (const z of [edge-.14,edge+10.14]) {
    for (let i=-12;i<=14;i++) {
      if(z<edge && i>=-1 && i<=5) continue;
      add(new BoxGeometry(1.977,.13,.28),i*2,.01,z,0xb9bdba);
    }
  }
  add(new BoxGeometry(90,.095,1.65),4,.012,edge+11.11,0xabb0af);
  for (let i=-8;i<=9;i++) add(new BoxGeometry(2.5,.004,.09),i*5,0,edge+4.8,0xdcd7c2);
  for(let i=0;i<38;i++) {
    const a=i*2.4,r=17+4*(1+Math.cos(i*7)),x=4+r*Math.sin(a),z=r*Math.cos(a);
    if(z>edge-1.5 && z<edge+14) continue;
    const h=3.1+1.35*Math.sin(i*19);
    add(new CylinderGeometry(.09,.16,h,6),x,h/2,z,0x715d4b);
    for (let j=0;j<3;j++) {
      const size=1.25+.22*Math.cos(i*3+j);
      add(new DodecahedronGeometry(size,0).scale(1,1.31,1),x+Math.cos(j*2.2),h+.45*j,z+Math.sin(j*2.2),
        [0x526e48,0x68845a,0x849960][(i+j)%3]);
    }
  }
  // A low-rise streetscape below the balcony. Keep the same single
  // background draw call and leave the site model out of apartment walks.
  if (apartment) {
    for (const side of [-1,1]) for (let i=-3;i<=3;i++) {
      const x=4+i*8.6,z=side*(side>0?19:23)+Math.sin(i*13)*1.8;
      const levels=2+Math.abs(i*7+side)%4;
      const tint=[0xe2d9cd,0xbab4ab,0xc4c9c8,0xd4c6ae][levels-2];
      add(new BoxGeometry(7,levels*2.85,6),x,levels*1.425,z,tint);
      add(new BoxGeometry(7.35,.18,6.35),x,levels*2.85,z,0x6b757c);
      for(let j=0;j<levels;j++) {
        for(const offset of [-2.15,0,2.15]) {
          add(new BoxGeometry(1.52,1.62,.06),x+offset,j*2.85+1.34,z-side*3,0x4b636e);
          add(new BoxGeometry(.064,1.66,.09),x+offset,j*2.85+1.34,z-side*3,0xe8e3da);
        }
        add(new BoxGeometry(7,.17,1.07),x,j*2.85+.08,z-side*3.46,0xa6a4a0);
        add(new BoxGeometry(7,.88,.09),x,j*2.85+.52,z-side*3.95,0xd4d4ce);
      }
    }
  }
  const terrain=new Mesh(mergeGeometries(context),new MeshStandardMaterial({vertexColors:true,roughness:1}));
  context.forEach(g=>g.dispose());
  terrain.receiveShadow=true;
  group.add(terrain);

  // A soft contact patch under large objects grounds furniture even at night.
  const size=64, rgba=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++) {
    const u=2*(i%size+.5)/size-1, v=2*(Math.floor(i/size)+.5)/size-1;
    const falloff=Math.max(0,1-(u**4+v**4));
    rgba.set([255,255,255,Math.round(255*falloff**2)],4*i);
  }
  const map=new DataTexture(rgba,size,size);
  map.magFilter=map.minFilter=LinearFilter;
  map.needsUpdate=true;
  for(const level of [1,2] as const) {
    const patches:BufferGeometry[]=[];
    for(const [l,b,r,t] of blocks[level]) {
      if(Math.min(r-l,t-b)<290)continue;
      const isCar=t<0 && t-b>4000;
      if(!isCar && (b<0 || l<0))continue;
      const height=isCar ? ground+.004 : (level-1)*2.8+.011;
      patches.push(new PlaneGeometry((r-l)/1000+.36,(t-b)/1000+.36).rotateX(-Math.PI/2)
        .translate((l+r)/2000,height,-(b+t)/2000));
    }
    if (!patches.length)continue;
    const material=new MeshBasicMaterial({map,color:0x281b13,transparent:true,depthWrite:false,opacity:.24});
    group.add(new Mesh(mergeGeometries(patches),material));
    patches.forEach(g=>g.dispose());
  }
  return {
    group,sky,
    dispose() {
      group.removeFromParent();
      scene.fog=priorFog;
      map.dispose();
      for (const child of group.children) if(child instanceof Mesh) {
        child.geometry.dispose();child.material.dispose();
      }
    },
  };
}
