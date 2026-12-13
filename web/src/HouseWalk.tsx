import { useCallback, useImperativeHandle, useRef, useState } from 'react';
import type { Ref } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Map as MapIcon, X } from 'lucide-react';
import { useLanguage } from './LanguageContext';
import { atticDeck, doors, floors, hatch, site, stops } from './walk-layout';
import type { WalkStop } from './walk-layout';
import type { WalkFrame } from './walk-controller';
import './house-walk.css';

export const walkCopy={
  en:{
    enter:'Walk through', exit:'Exit walk',jump:'Go to',map:'Floor map', level:['Outside','1F','2F','Attic'],
    hint:'Click the scene for mouse look · WASD to walk · Doors open automatically',
    locked:'Move the mouse to look · WASD to walk · Esc to release',
    bounded:'Move the mouse inside the scene to look · Esc to stop',
    touch:'Hold arrows to move · Drag to look',
    directions:['Forward','Left','Back','Right'], turn:'Turn left on the landing to go upstairs',
    names:{approach:'Street view',parking:'Parking',entry:'Entrance',living:'Living room',kitchen:'Kitchen',dining:'Dining area',wash:'Washroom',bath:'Bath',stairs:'Stairs',hall:'Upstairs hall',master:'Main bedroom',bed2:'West bedroom',bed3:'North bedroom',balcony:'Balcony',attic:'Storage attic'},
    rooms:{ldk:'Living & dining',wc:'WC',foyer:'Entry hall',under_stairs:'Storage',outside:'Courtyard',door:'Doorway'},
  },
  ja:{
    enter:'一人称で歩く', exit:'見学を終了',jump:'移動先',map:'フロアマップ',level:['屋外','1階','2階','小屋裏'],
    hint:'画面をクリックしてマウスで見回す · WASDで移動 · 扉は自動開閉',
    locked:'マウスで見回す · WASDで移動 · Escでカーソルを戻す',
    bounded:'画面内でマウスを動かして見回す · Escで解除',
    touch:'矢印を長押しで移動 · ドラッグで視点変更',
    directions:['前進','左へ','後退','右へ'],turn:'踊り場で左に折り返すと2階です',
    names:{approach:'道路側',parking:'駐車場',entry:'玄関前',living:'リビング',kitchen:'キッチン',dining:'ダイニング',wash:'洗面脱衣室',bath:'浴室',stairs:'階段',hall:'2階ホール',master:'主寝室',bed2:'西側洋室',bed3:'北側洋室',balcony:'バルコニー',attic:'小屋裏収納'},
    rooms:{ldk:'LDK',wc:'トイレ',foyer:'玄関',under_stairs:'階段下収納',outside:'外構',door:'出入口'},
  },
  zh:{
    enter:'第一人称漫游',exit:'退出漫游',jump:'前往',map:'楼层地图',level:['室外','一楼','二楼','阁楼'],
    hint:'点击场景后用鼠标环视 · WASD 移动 · 靠近门时自动开启',
    locked:'移动鼠标环视 · WASD 移动 · 按 Esc 释放鼠标',
    bounded:'在场景内移动鼠标环视 · 按 Esc 停止',
    touch:'长按箭头移动 · 拖动环视',
    directions:['前进','向左','后退','向右'],turn:'在平台向左折返即可上二楼',
    names:{approach:'街景',parking:'停车区',entry:'入户门',living:'客厅',kitchen:'厨房',dining:'餐厅',wash:'洗面脱衣室',bath:'浴室',stairs:'楼梯',hall:'二楼走廊',master:'主卧',bed2:'西侧卧室',bed3:'北侧卧室',balcony:'阳台',attic:'储物阁楼'},
    rooms:{ldk:'客餐厅',wc:'卫生间',foyer:'玄关',under_stairs:'楼梯下储物间',outside:'院子',door:'门口'},
  },
};
export type WalkRequest={stop:WalkStop;seq:number};
export function WalkBar({request,onGo,onExit}:{request:WalkRequest;onGo:(id:WalkStop)=>void;onExit:()=>void}) {
  const {locale}=useLanguage(),copy=walkCopy[locale];
  return <div className="walk-bar">
    <button className="outline-button" type="button" onClick={onExit}><X size={16}/>{copy.exit}</button>
    <label className="walk-jump">
      <span>{copy.jump}</span>
      <select aria-label={copy.jump} value="" onChange={event=>onGo(event.target.value as WalkStop)}>
        <option value="" disabled>{copy.names[request.stop]}</option>
        {(Object.keys(stops) as WalkStop[]).map(id=><option key={id} value={id}>{copy.names[id]}</option>)}
      </select><ChevronDown size={14} aria-hidden/>
    </label>
  </div>;
}
export interface WalkHUDHandle { update: (frame: WalkFrame) => void }
type WalkLocation = Pick<WalkFrame,'level'|'room'|'mouseLook'> & { label: string; ascending: boolean };
const [west,south,east,north]=site.lot_bounds_mm;

export function WalkHUD({ref,steer}:{ref:Ref<WalkHUDHandle>;steer:(key:string,pressed:boolean)=>void}) {
  const {locale}=useLanguage(),copy=walkCopy[locale];
  const [expanded,setExpanded]=useState(true);
  const [place,setPlace]=useState<WalkLocation|null>(null);
  const marker=useRef<SVGGElement|null>(null);
  const transform=useRef('');
  const attachMarker=useCallback((node:SVGGElement|null)=>{
    marker.current=node;
    node?.setAttribute('transform',transform.current);
  },[]);

  // The camera advances on every frame. Only the SVG marker needs those
  // coordinates. Keep React updates for room, label and guidance changes.
  useImperativeHandle(ref,()=>({
    update({x,y,yaw,level,room,mouseLook}) {
      const outside=room==='outside';
      const factor=outside ? 1.65 : level===3 ? .75 : 1;
      const next=`translate(${x} ${-y}) rotate(${yaw*180/Math.PI}) scale(${factor})`;
      if (next!==transform.current) {
        transform.current=next;
        marker.current?.setAttribute('transform',next);
      }
      const label=outside && y<south ? 'approach' : outside && y<0 && x>2800 ? 'parking' : room;
      const ascending=level===1 && room==='stairs' && Math.cos(yaw)>.5;
      if (place?.level!==level || place.room!==room || place.label!==label || place.ascending!==ascending || place.mouseLook!==mouseLook) {
        setPlace({level,room,label,ascending,mouseLook});
      }
    },
  }),[place]);
  if (!place) return null;
  const {level,room:current,ascending,mouseLook}=place;
  const outside=current==='outside';
  const rooms:Record<string,string>={...copy.rooms,...copy.names};
  const map=outside?'-6400 -9150 21000 24750':level===3?'1960 -7360 4260 7620':'-270 -7680 8730 8990';
  return <>
    <div className="walk-location">
      <button type="button" aria-label={copy.map} aria-expanded={expanded} onClick={()=>setExpanded(value=>!value)}>
        <MapIcon size={15}/><span>{copy.level[outside?0:level]}</span>{rooms[place.label]}
      </button>
      {expanded && <svg viewBox={map} className="walk-map" aria-hidden="true">
        {outside && <>
          <rect x={west} y={-north} width={east-west} height={north-south} fill="#a4b8b9" opacity=".35"/>
          <rect x={site.entrance.footprint_mm[0]} y="0" width={site.entrance.path_width_mm} height={-south} fill="#e6c08c"/>
          <path d="M-6400 11300H14600" stroke="#fff" strokeWidth="100" strokeDasharray="1100 850" opacity=".5" />
          {site.parking.vehicle_envelopes_mm.map(([l,b,r,t],i)=><rect key={i} x={l} y={-t} width={r-l} height={t-b} rx="340" fill={i?'#6288b6':'#e4dfd2'} />)}
        </>}
        {level===3 ? <rect x={atticDeck[0]} y={-atticDeck[3]} width={atticDeck[2]-atticDeck[0]} height={atticDeck[3]-atticDeck[1]} fill="#c8d4db"/> :
          floors[level-1].rooms.map(room=><polygon key={room.id} points={room.polygon_mm.map(([x,y])=>x+','+(-y)).join(' ')}
             fill={current===room.id?'#e6c08c':'#dce3e3'} stroke="#364f61" strokeWidth="65"/>)}
        {!outside && doors.filter(d=>d.level===level).map(d=>{
          const [x,y,right,top]=d.rect;
          return <rect key={d.id} x={x} y={-top-38} width={right-x} height={top-y+76} fill="#75b5ac"/>;
        })}
        {level===3 && <rect x={hatch[0]} y={-hatch[3]} width={hatch[2]-hatch[0]} height={hatch[3]-hatch[1]} fill="#364f61"/>}
        <g ref={attachMarker}>
          <path d="M0 0 L-1150 -1660 Q0 -2250 1150 -1660 Z" fill="#1c79ea" opacity=".36"/>
          <path d="M0 -465 L335 335 L0 215 L-335 335 Z" stroke="white" strokeWidth="94" fill="#156ccd" strokeLinejoin="round"/>
        </g>
      </svg>}
    </div>
    {mouseLook==='locked' && <div className="walk-reticle" aria-hidden="true"/>}
    <div className="walk-guidance" role="status">
      {ascending ? copy.turn : mouseLook==='drag' ? <><span>{copy.hint}</span><span>{copy.touch}</span></> : copy[mouseLook]}
    </div>
    <div className="walk-pad">
      {[ArrowUp,ArrowLeft,ArrowDown,ArrowRight].map((Icon,i)=>{
        const key=['KeyW','KeyA','KeyS','KeyD'][i];
        return <button type="button" key={key} aria-label={copy.directions[i]} onPointerDown={e=>{
          e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);steer(key,true);
        }} onLostPointerCapture={()=>steer(key,false)} onKeyDown={e=>{
          if (e.key==='Enter'||e.key===' ') steer(key,true);
        }} onKeyUp={()=>steer(key,false)} onBlur={()=>steer(key,false)}
          onContextMenu={e=>e.preventDefault()}><Icon size={18}/></button>;
      })}
    </div>
  </>;
}
