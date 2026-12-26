import { Box3, BoxGeometry, Group, InstancedMesh, MathUtils, Mesh, Vector3 } from 'three';
import type { Material, Object3D, Ray } from 'three';
import { apartmentShades } from './apartment-shades.ts';
import { balconyGaps } from './apartment-walk-layout.ts';
import type { WalkPose, WalkRect } from './walk-layout.ts';

type Side='east'|'west'|'north'|'south';
type Kind='slider'|'window'|'vent'|'curtains'|'blind';
export type RoomControl={id:string;kind:Kind;side:Side;open:boolean};
export type Opening=RoomControl & {
  room:string; progress:number; centre:Vector3; move:(value:number)=>void;
  aperture?:Box3; passage?:WalkRect;
};

// Named openings in the furnished R22 GLB. Local +Z faces into the room.
const glazing: [string,string,Side][]=[
  ['F1:W01','F1:ldk','south'], ['F1:W02','F1:ldk','east'],
  ['F1:W03','F1:bath','north'], ['F1:W04','F1:wash','north'],
  ['F1:W05','F1:wc','north'], ['F1:W06','F1:stairs','west'],
  ['F2:W01','F2:master','east'], ['F2:W02','F2:bed3','east'],
  ['F2:W03','F2:bed3','north'], ['F2:W04','F2:wc','north'], ['F2:W05','F2:stairs','west'],
];
const apartmentGlazing:typeof glazing=[
  ['F1:W01','F1:ldk','west'],['F1:W02','F1:ldk','east'],
  ['F1:W03','F1:master','north'],['F1:W04','F1:bed2','north'],
];
const yaw={south:Math.PI,north:0,east:-Math.PI/2,west:Math.PI/2};

function bounds(mesh:Mesh) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox!;
}

export function walkOpenings(objects:ReadonlyMap<string,Object3D>,apartment=false) {
  const group=new Group();
  const box=new BoxGeometry();
  const restore:(()=>void)[]=[];
  const parts=new Map<string,Opening>();
  const targets=new Map<Object3D,string>();
  function source(name:string):Mesh {
    const mesh=objects.get(name);
    if (!(mesh instanceof Mesh)) throw new Error('Missing residential part '+name);
    return mesh;
  }
  function hide(mesh:Mesh) {
    const previous=mesh.visible;
    mesh.visible=false;
    restore.push(()=>{mesh.visible=previous;});
  }
  // New parts share the original glazing and paint. No changes to CAD geometry,
  // material ownership, or the cached outline and section meshes.
  function piece(parent:Object3D,id:string,material:Material|Material[],width:number,height:number,depth:number,x=0,y=0,z=0) {
    const part=new Mesh(box,material);
    part.position.set(x,y,z);
    part.scale.set(width,height,depth);
    part.receiveShadow=true;
    parent.add(part);
    targets.set(part,id);
    return part;
  }
  function frames(id:string) {
    for(let i=1;i<=4;i++) targets.set(source(id+':frame_'+i),id);
    return source(id+':frame_1').material;
  }

  for (const [id,room,side] of apartment?apartmentGlazing:glazing) {
    const pane=source(id+(apartment?':glass_1':':glass'));
    const aperture=bounds(pane).clone();
    const passage=apartment ? balconyGaps.find(w=>'F1:'+w.id===id)?.rect : undefined;
    if (apartment) {
      const far=source(id+':glass_2');
      aperture.union(bounds(far));
      hide(far);
    }
    const centre=aperture.getCenter(new Vector3());
    const size=aperture.getSize(new Vector3());
    const width=Math.max(size.x,size.z), h=size.y;
    const trim=frames(id);
    hide(pane);
    if(objects.has(id+':frame_5')) hide(source(id+':frame_5'));
    const surround=new Group();
    surround.name=id;
    surround.position.copy(centre);
    // East/west distinguish the two openings on the same south wall.
    surround.rotation.y=yaw[passage?'south':side];
    group.add(surround);
    function sash(span:number) {
      const leaf=new Group();
      surround.add(leaf);
      piece(leaf,id,pane.material,span-.038,h-.038,.009);
      for(const sign of [-1,1]) {
        piece(leaf,id,trim,.019,h,.024,sign*(span-.019)/2);
        piece(leaf,id,trim,span-.038,.019,.024,0,sign*(h-.019)/2);
      }
      return leaf;
    }
    let move:(value:number)=>void;
    if (width>1) {
      // Separate tracks let the near leaf slide behind the meeting stile
      // without coincident surfaces or stretching the original glazing.
      const span=width/2;
      const fixed=sash(span), slider=sash(span);
      fixed.position.set(span/2,0,-.015);
      slider.position.z=.015;
      piece(slider,id,trim,.014,.12,.019,span/2-.012,0,.021);
      move=value=>{slider.position.x=-span/2+(span-.045)*value;};
    } else {
      // High windows project outwards about the head rail, clear of fixtures.
      const pivot=new Group(), leaf=sash(width);
      surround.add(pivot);
      pivot.position.y=h/2;
      pivot.add(leaf);
      leaf.position.y=-h/2;
      piece(leaf,id,trim,.105,.012,.025,0,-h/2+.022,.024);
      move=value=>{pivot.rotation.x=value*Math.PI/4;};
    }
    move(0);
    parts.set(id,{id,room,kind:passage?'slider':'window',side,centre,open:false,progress:0,move,aperture,passage});
  }

  if(apartment) restore.push(apartmentShades(group,parts,targets));
  else addHouseTreatments();

  function addHouseTreatments() {
    for (const side of ['east','west'] as const) {
      const id='attic:north_vent:'+side;
      const trim=frames(id);
      const aperture=new Box3();
      const slats:Mesh[]=[];
      for(let i=1;i<=6;i++) {
        const original=source(id+':louver_0'+i);
        const b=bounds(original);
        const blade=piece(group,id,trim,b.max.x-b.min.x,.006,.064);
        b.getCenter(blade.position);
        aperture.union(b);
        hide(original);
        slats.push(blade);
      }
      const move=(value:number)=>{for(const blade of slats) blade.rotation.x=1.53-value*1.27;};
      move(1);
      parts.set(id,{id,room:'F3:attic',kind:'vent',side,centre:aperture.getCenter(new Vector3()),open:true,progress:1,move,aperture});
    }

    for(const [id,room] of [['F1:finishes:living:linen','F1:ldk'],['F2:finishes:master:curtain','F2:master'],['F2:finishes:bed2:curtain','F2:bed2']]) {
      const rail=source(id+':rail');
      targets.set(rail,id);
      const centre=bounds(rail).getCenter(new Vector3());
      const panels:((value:number)=>void)[]=[];
      for (const layer of ['sheer','drape']) for (const side of [0,1]) {
        const panel=source(id+':pleat_'+layer+'_'+side);
        const b=bounds(panel);
        const edge=side?b.max.x:b.min.x;
        const fullWidth=Math.abs(centre.x-edge);
        const span=b.max.x-b.min.x;
        targets.set(panel,id);
        // Anchor the outer hem. Preserve the fabric's depth and vertical folds.
        const move=(value:number)=>{
          panel.scale.x=MathUtils.lerp(fullWidth/span,1,value);
          panel.position.x=edge*(1-panel.scale.x);
        };
        panels.push(move);
        restore.push(()=>move(1));
      }
      const move=(value:number)=>panels.forEach(set=>set(value));
      const b=bounds(rail);
      const passage:WalkRect|undefined=room.startsWith('F2')?[b.min.x*1000,195,b.max.x*1000,295]:undefined;
      parts.set(id,{id,room,kind:'curtains',side:'south',centre,open:true,progress:1,move,passage});
    }

    for(const [prefix,room] of [['F1:finishes:dining','F1:ldk'],['F2:finishes:master','F2:master'],['F2:finishes:bed3','F2:bed3']]) {
      const id=prefix+':blind';
      const head=source(id+'_head');
      targets.set(head,id);
      const centre=bounds(head).getCenter(new Vector3());
      const top=bounds(head).min.y, bottom=bounds(source(prefix+':sill')).max.y;
      const stock=source(id+'_slat_0');
      const span=bounds(stock).getSize(new Vector3()).z;
      for(const [name,child] of objects) if(name.startsWith(id+'_slat_') && child instanceof Mesh) hide(child);
      const tapes=[source(id+'_tape_0'),source(id+'_tape_1')];
      for(const tape of tapes) targets.set(tape,id);
      // Each blind needs just one draw call. Recompute its picking bounds when
      // the bottom rail moves, including after reversing a partial animation.
      const slats=new InstancedMesh(box,stock.material,Math.ceil((top-bottom)/.044));
      const blade=new Group();
      blade.scale.set(.052,.004,span);
      blade.position.copy(centre);
      slats.receiveShadow=true;
      slats.castShadow=true;
      group.add(slats);
      targets.set(slats,id);
      restore.push(()=>slats.dispose());
      function move(value:number) {
        const drop=MathUtils.lerp(top-bottom,.25,value);
        blade.rotation.z=1.16*(1-value);
        for(let i=0;i<slats.count;i++) {
          blade.position.y=top-drop*(i+.5)/slats.count;
          blade.updateMatrix();
          slats.setMatrixAt(i,blade.matrix);
        }
        slats.instanceMatrix.needsUpdate=true;
        slats.computeBoundingSphere();
        for(const tape of tapes) {
          const b=bounds(tape);
          tape.scale.y=drop/(b.max.y-b.min.y);
          tape.position.y=top-b.max.y*tape.scale.y;
        }
      }
      move(1);
      restore.push(()=>{for(const tape of tapes) {tape.position.y=0;tape.scale.y=1;}});
      parts.set(id,{id,room,kind:'blind',side:'east',centre,open:true,progress:1,move});
    }
  }

  function available(part:Opening,room:string) {
    return part.room===room || (room===(apartment?'F1:balcony':'F2:balcony') && !!part.passage);
  }
  function toggle(part:Opening,pose:WalkPose) {
    const area=part.passage;
    if (area && part.open && pose.level===(apartment?1:2) && pose.y>area[1]-162 && pose.y<area[3]+162 &&
        pose.x>area[0]-162 && pose.x<area[2]+162) return false;
    part.open=!part.open;
    return true;
  }
  return {
    group,
    controls(room:string) {
      const list:RoomControl[]=[];
      for(const part of parts.values()) if(available(part,room)) {
        const {id,kind,side,open}=part;
        list.push({id,kind,side,open});
      }
      return list;
    },
    command(room:string,code:string,pose:WalkPose) {
      const part=parts.get(code);
      if (part) return available(part,room) && toggle(part,pose);
      if (code!=='KeyV' && code!=='KeyC') return false;
      let best:Opening|undefined, score=-Infinity;
      for(const candidate of parts.values()) {
        if (!available(candidate,room) || (code==='KeyV')!==!!candidate.aperture) continue;
        const dx=candidate.centre.x*1000-pose.x,dy=-candidate.centre.z*1000-pose.y;
        const angle=(dx*Math.sin(pose.yaw)+dy*Math.cos(pose.yaw))/Math.max(1,Math.hypot(dx,dy));
        if(angle>score) {score=angle;best=candidate;}
      }
      return !!best && toggle(best,pose);
    },
    pick(hit:Object3D|undefined,ray:Ray,limit:number,pose:WalkPose) {
      // An open sash or louver leaves a real gap. Keep the opening clickable
      // up to the first solid surface, even between the blades.
      let id=hit && targets.get(hit);
      const point=new Vector3();
      for (const part of parts.values()) {
        if (!part.aperture || !part.open || !ray.intersectBox(part.aperture,point)) continue;
        const distance=point.distanceTo(ray.origin);
        if (distance<limit) {limit=distance;id=part.id;}
      }
      return !!id && toggle(parts.get(id)!,pose);
    },
    blockClosed(blocks:WalkRect[]) {
      for(const part of parts.values()) if(part.passage && (!part.open || part.progress<.95)) blocks.push(part.passage);
    },
    step(dt:number) {
      let changed=false;
      for(const part of parts.values()) {
        const delta=Number(part.open)-part.progress;
        if (!delta) continue;
        const speed=part.aperture?1.7:1.2;
        part.progress+=Math.sign(delta)*Math.min(Math.abs(delta),dt*speed);
        part.move(MathUtils.smoothstep(part.progress,0,1));
        changed=true;
      }
      return changed;
    },
    dispose() {
      group.removeFromParent();
      box.dispose();
      restore.forEach(reset=>reset());
    },
  };
}
