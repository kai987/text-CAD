import { useState } from 'react';
import { Blinds, ChevronDown, Columns2, Lightbulb, PanelLeftClose, Wind } from 'lucide-react';
import { useLanguage } from './LanguageContext';
import type { RoomControl } from './walk-openings';

const words={
  en:{light:'Room light',panel:'Room controls',east:'East',west:'West',north:'North',south:'South',
    slider:' slider',window:' window',vent:' vent',curtains:'Curtains',blind:'Blinds',open:'Open',close:'Close',westRoom:'West bedroom',mainRoom:'Main bedroom'},
  ja:{light:'部屋の照明',panel:'室内操作',east:'東',west:'西',north:'北',south:'南',
    slider:'側の引き戸',window:'側の窓',vent:'側の換気窓',curtains:'カーテン',blind:'ブラインド',open:'開く',close:'閉じる',westRoom:'西側洋室',mainRoom:'主寝室'},
  zh:{light:'房间灯光',panel:'房间控制',east:'东',west:'西',north:'北',south:'南',
    slider:'侧移门',window:'侧窗户',vent:'侧换气窗',curtains:'窗帘',blind:'百叶帘',open:'打开',close:'关闭',westRoom:'西侧卧室',mainRoom:'主卧'},
};
const icons={slider:Columns2,window:Columns2,vent:Wind,curtains:PanelLeftClose,blind:Blinds};

export function WalkRoomControls({light,items,steer}:{
  light:boolean|null;items:RoomControl[];steer:(code:string,pressed:boolean)=>void;
}) {
  const {locale}=useLanguage(),copy=words[locale];
  const [expanded,setExpanded]=useState(()=>!window.matchMedia('(max-width:760px), (max-height:560px)').matches);
  if (light===null && !items.length) return null;
  return <div className="walk-room" role="group" aria-label={copy.panel}>
    <div className="walk-room-head">
      {light!==null && <button type="button" className="walk-power" role="switch" aria-checked={light}
        aria-label={copy.light} aria-keyshortcuts="L" onClick={()=>steer('KeyL',true)}>
        <Lightbulb size={17} aria-hidden/>{copy.light}<kbd aria-hidden>L</kbd><i aria-hidden/>
      </button>}
      {items.length>0 && <button type="button" className="walk-room-expand" aria-expanded={expanded}
        aria-label={copy.panel} onClick={()=>setExpanded(value=>!value)}>
        {light===null && (items.some(item=>item.kind==='slider')?copy.panel:copy.curtains)}<ChevronDown size={16} aria-hidden/>
      </button>}
    </div>
    {expanded && items.map(({id,kind,side,open})=>{
      const Icon=icons[kind];
      const name=kind==='window'||kind==='vent'||kind==='slider'?copy[side]+copy[kind]:
        kind==='curtains' && side!=='south'?copy[side]+(locale==='en'?' curtains':copy.curtains):
        light===null ? (id.includes(':bed2:')?copy.westRoom:copy.mainRoom) : copy[kind];
      const action=open?copy.close:copy.open;
      const label=locale==='en'?action+' '+name.toLowerCase():locale==='ja'?name+'を'+action:action+name;
      return <button type="button" key={id} className="walk-opening" aria-label={label}
        onClick={()=>steer('room/'+id,true)}>
        <Icon size={16} aria-hidden/>{name}<span>{action}</span>
      </button>;
    })}
  </div>;
}
