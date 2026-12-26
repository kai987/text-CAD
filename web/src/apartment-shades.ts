import {BoxGeometry,DoubleSide,Group,Mesh,MeshStandardMaterial,PlaneGeometry,Vector3} from 'three';
import type {Object3D} from 'three';
import type {Opening} from './walk-openings.ts';

// Walk-only hardware is placed from the clear opening of each CAD frame.
// Both sides of the balcony share the same physical panels and controls.
export function apartmentShades(group:Group,parts:Map<string,Opening>,targets:Map<Object3D,string>) {
  const fabric=new MeshStandardMaterial({color:0xcabda9,roughness:.96,side:DoubleSide});
  const washi=new MeshStandardMaterial({color:0xf0e6cf,roughness:.94,side:DoubleSide});
  const wood=new MeshStandardMaterial({color:0xa07954,roughness:.61});
  const box=new BoxGeometry();
  const folds=new PlaneGeometry(1,1,96,8);
  const pos=folds.getAttribute('position');
  for(let i=0;i<pos.count;i++) {
    const t=pos.getX(i)+.5,h=pos.getY(i)+.5;
    pos.setZ(i,.025*Math.sin(t*16*Math.PI+.25*h)+.004*Math.sin(t*32*Math.PI));
  }
  folds.computeVertexNormals();
  for(const window of [...parts.values()]) {
    const {room,side,aperture}=window;
    if(!aperture) continue;
    const {min,max}=aperture;
    const width=max.x-min.x+.29;
    const x=(min.x+max.x)/2;
    const south=!!window.passage;
    const id=window.id+(south?':curtains':':blind');
    const top=max.y+.165,base=south ? .024 : min.y-.085;
    const z=south?-.276:-8.146;
    const centre=new Vector3(x,(base+top)/2,z);
    function mount(mesh:Mesh) {
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.name=id;
      group.add(mesh);
      targets.set(mesh,id);
      return mesh;
    }
    const rail=mount(new Mesh(box,wood));
    rail.scale.set(width+.04,.038,.072);
    rail.position.set(x,top+.019,z);
    if(south) {
      const panels=[-1,1].map(sign=>({sign,mesh:mount(new Mesh(folds,fabric))}));
      const move=(amount:number)=>{
        const span=(width/2)*(1-amount)+.24*amount;
        for(const {sign,mesh} of panels) {
          mesh.scale.set(span,top-base,1);
          mesh.position.set(x+sign*(width-span)/2,centre.y,z);
        }
      };
      move(1);
      parts.set(id,{room,id,kind:'curtains',side,centre,move,open:true,progress:1,
        passage:[min.x*1000,246,max.x*1000,306]});
    } else {
      const cloth=mount(new Mesh(box,washi)),bar=mount(new Mesh(box,wood));
      bar.scale.set(width,.021,.028);
      const move=(amount:number)=>{
        const drop=(top-base)*(1-amount)+.19*amount;
        cloth.scale.set(width,drop,.006);
        cloth.position.set(x,top-drop/2,z);
        bar.position.set(x,top-drop,z);
      };
      move(1);
      parts.set(id,{room,id,kind:'blind',side,centre,move,open:true,progress:1});
    }
  }
  return ()=>{for(const part of [box,folds,fabric,washi,wood])part.dispose();};
}
