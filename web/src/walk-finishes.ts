import { BufferAttribute, DataTexture, LinearFilter, Mesh, MeshStandardMaterial, RedFormat, RGBAFormat } from 'three';
import type { Object3D } from 'three';
import { floors } from './walk-layout.ts';

// The walk preset always shows the furnished house. Bake soft contact shading
// once per tour, without shadow passes for the indoor fixtures. Coordinates
// are the original GLB metres, before the display translation of the CAD root.
const size = 512;
type Rooms={id:string;polygon_mm:number[][]}[];
function floorOcclusion(floor: number, objects: ReadonlyMap<string,Object3D>, rooms:Rooms) {
  const slab = objects.get('F'+floor+':floor_slab');
  if (!(slab instanceof Mesh)) return null;
  slab.geometry.computeBoundingBox();
  const {max,min} = slab.geometry.boundingBox!;
  const extent = Math.max(max.x,-min.z);
  const scale = size / extent;
  const pixels = new Uint8Array(size*size).fill(255);
  function shade(x1:number,y1:number,x2:number,y2:number,spread:number,opacity:number) {
    const left = Math.max(0,Math.floor((x1-spread)*scale));
    const right = Math.min(size,Math.ceil((x2+spread)*scale));
    const bottom = Math.max(0,Math.floor((y1-spread)*scale));
    const top = Math.min(size,Math.ceil((y2+spread)*scale));
    for (let j=bottom; j<top; j++) {
      const y=(j+.5)/scale, dy=Math.max(0,y1-y,y-y2);
      for (let i=left; i<right; i++) {
        const x=(i+.5)/scale, dx=Math.max(0,x1-x,x-x2);
        const falloff=Math.max(0,1-(dx*dx+dy*dy)/(spread*spread));
        const k=j*size+i;
        pixels[k]=Math.min(pixels[k],255*(1-opacity*falloff*falloff));
      }
    }
  }
  for (const room of rooms) {
    if (room.id==='balcony') continue;
    const outline=room.polygon_mm;
    for (let i=1; i<outline.length; i++) {
      const [a,b]=outline[i-1], [c,d]=outline[i];
      shade(Math.min(a,c)/1000,Math.min(b,d)/1000,Math.max(a,c)/1000,Math.max(b,d)/1000,.23,.28);
    }
  }
  for (const [name,mesh] of objects) {
    if (!name.startsWith('F'+floor+':') || !(mesh instanceof Mesh)) continue;
    if (!/:(storage_|fixture_|furniture:)/.test(name) || /:(rug|mat|runner|weave_)/.test(name)) continue;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const box=mesh.geometry.boundingBox!;
    const gap=box.min.y-max.y;
    if (gap>.75 || gap<-.01) continue;
    const leg=gap<.04 && /(?:leg_\d+|:pot)$/.test(name);
    const spread=leg ? .09 : .15+gap*.48;
    const opacity=leg ? .65 : .72/(1+3.8*gap);
    shade(box.min.x,-box.max.z,box.max.x,-box.min.z,spread,opacity);
  }
  const map=new DataTexture(pixels,size,size,RedFormat);
  map.minFilter=map.magFilter=LinearFilter;
  map.channel=1;
  map.needsUpdate=true;
  return {map,extent};
}

/** Use a second UV set for occlusion and keep the original oak/linen tiling.
 * Dispose only the temporary copies, so ordinary CAD mode can hide furniture
 * or section a slab without leaving shadows from invisible objects. */
export function walkFinishes(objects:ReadonlyMap<string,Object3D>,levels:{rooms:Rooms}[]=floors) {
  const restore:(()=>void)[]=[];
  const litPanels:MeshStandardMaterial[]=[];
  // A narrow strip illuminates only the joinery directly beneath it. A
  // one-dimensional light map avoids adding shadowless lights across walls.
  const fade=new Uint8Array(64*4);
  for (let i=0;i<64;i++) fade.fill(Math.round(255*Math.exp(-i/12)),4*i,4*i+4);
  const wash=new DataTexture(fade,1,64,RGBAFormat);
  wash.minFilter=wash.magFilter=LinearFilter;
  wash.channel=1;
  wash.needsUpdate=true;
  restore.push(()=>wash.dispose());
  for (const [index,{rooms}] of levels.entries()) {
    const floor=index+1;
    const layer=floorOcclusion(floor,objects,rooms);
    if (!layer) continue;
    const {map,extent}=layer;
    restore.push(()=>map.dispose());
    for (const [name,mesh] of objects) {
      if (!name.startsWith('F'+floor+':')) continue;
      const strip=/:(tv_stone_|tv_slats_|kitchen:splash)/.test(name)
        ? objects.get(name.slice(0,name.lastIndexOf(':'))+':light_strip') : undefined;
      if (!strip && !/:(floor_slab|tile|rug|wash:mat|runner)$/.test(name)) continue;
      if (!(mesh instanceof Mesh) || !(mesh.material instanceof MeshStandardMaterial)) continue;
      const {geometry,material}=mesh;
      const positions=geometry.getAttribute('position');
      const uv=new BufferAttribute(new Float32Array(positions.count*2),2);
      mesh.geometry=geometry.clone().setAttribute('uv1',uv);
      mesh.material=material.clone();
      if (strip instanceof Mesh) {
        if (!strip.geometry.boundingBox) strip.geometry.computeBoundingBox();
        const top=strip.geometry.boundingBox!.min.y;
        for (let i=0;i<positions.count;i++) uv.setXY(i,.5,(top-positions.getY(i))/1.25);
        mesh.material.emissive.set('#ffc279');
        mesh.material.emissiveMap=wash;
        litPanels.push(mesh.material);
      } else {
        // The underside of the upper slab is a ceiling. Leave its wood grain
        // intact and sample the unshaded margin instead of the upstairs floor.
        const normal=geometry.getAttribute('normal');
        for (let i=0;i<positions.count;i++) {
          if (normal.getY(i)>.5) uv.setXY(i,positions.getX(i)/extent,-positions.getZ(i)/extent);
          else uv.setXY(i,0,0);
        }
        mesh.material.aoMap=map;
      }
      restore.push(()=>{
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.geometry=geometry;
        mesh.material=material;
      });
    }
  }
  return {
    illuminate(night:boolean,powered:boolean) {
      for (const panel of litPanels) panel.emissiveIntensity=powered ? (night ? .87 : .24) : 0;
    },
    dispose() { restore.forEach(fn=>fn()); },
  };
}
