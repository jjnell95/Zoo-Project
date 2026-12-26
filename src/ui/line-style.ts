import type { LinePlan, PaintId, StationRoof, Frequency, TransportKind, World } from '../core/types.ts';
import { TICKS_PER_SEC } from '../core/types.ts';
import { STATION_ROOFS, FREQUENCIES, fleetSize } from '../core/transport.ts';
import { h } from './dom.ts';
import { icon } from './icons.ts';
import { MAX_BEND, sections } from '../core/track.ts';
import { plural } from './text.ts';
import type { App } from './app.ts';

export type LineStyle=Pick<LinePlan,'roof'|'frequency'>;

/** Both designers use the same models, timetable and controls. A draft
 * can have a style and color before the first station is on the map. */
export function lineStyle(app:App,kind:TransportKind,color:PaintId,p:LineStyle,edit:(change:()=>void)=>void){
  const choose=<T extends string>(title:string,options:Record<T,string>,initial:T|undefined,reset:string,apply:(v:T|undefined)=>void)=>{
    const select=h('select',{'aria-label':title},
      h('option',{value:'',selected:!initial},reset),
      (Object.keys(options) as T[]).map(value=>h('option',{value,selected:value===initial},options[value])));
    select.onchange=()=>edit(()=>apply((select.value||undefined) as T|undefined));
    return h('label',null,h('span',null,title),select);
  };
  const roof=choose<StationRoof>('Station roof',STATION_ROOFS,p.roof,'Classic',v=>{if(v)p.roof=v;else delete p.roof;});
  const gallery=h('div',{class:'tr-roofs',hidden:true,role:'group','aria-label':'Station roof samples'});
  const preview=h('button',{class:'tr-preview','aria-expanded':'false','aria-label':'Show station roof samples',title:'Show station roof samples'},
    h('img',{src:app.game.view.station(kind,color,p.roof),alt:'Station preview'}),icon('grid'));
  preview.onclick=()=>{
    const open=gallery.hidden;
    preview.setAttribute('aria-expanded',String(open)); gallery.hidden=!open;
    if(!open)return;
    if(!gallery.childElementCount){
      const select=roof.querySelector('select')!;
      for(const option of select.options){
        const style=(option.value||undefined) as StationRoof|undefined;
        gallery.append(h('button',{'aria-pressed':String(style===p.roof),
          onclick:()=>{
            const panel=preview.closest('.tr-body,.zd-content');
            select.value=option.value;select.dispatchEvent(new Event('change'));
            panel?.querySelector<HTMLButtonElement>('.tr-preview')?.focus({preventScroll:true});
          }},h('img',{src:app.game.view.station(kind,color,style),alt:''}),h('span',null,option.text)));
      }
    }
    gallery.scrollIntoView({block:'nearest'});
  };
  return h('div',{class:'tr-style'},preview,roof,
    choose<Frequency>('Service',FREQUENCIES,p.frequency,'Regular',v=>{if(v)p.frequency=v;else delete p.frequency;}),gallery);
}

export function serviceInfo(w:World,p:LinePlan){
  const {cars,period}=fleetSize(w,p);
  if(!cars)return '';
  const seconds=period*(p.loop?2:1)/cars/TICKS_PER_SEC;
  return plural(cars,p.kind==='gondola'?'cabin':'train')+' · Every '+seconds.toFixed(1)+' s each way';
}

/** The arrow names the section, so left and right stay the same when
 * the camera turns. Each direction is relative to the train's heading. */
export function railCurve(p:LinePlan,i:number,edit:(change:()=>void)=>void){
  if(p.kind!=='monorail'||i>=sections(p))return;
  const a=i+1,b=(i+1)%p.stops.length+1,stop=p.stops[i];
  const names=['Deep left','Left','Slight left','Straight','Slight right','Right','Deep right'];
  const label='Track from '+a+' to '+b;
  const options=h('select',{'aria-label':label},
    names.map((word,n)=>h('option',{value:n-MAX_BEND,selected:(stop.bend??0)===n-MAX_BEND},word)));
  options.onchange=()=>edit(()=>{
    const n=Number(options.value);
    if(n)stop.bend=n;else delete stop.bend;
  });
  return h('label',{class:'tr-curve',title:label+' in the order of the stops'},
    icon('curve'),h('span',null,a+' → '+b),options);
}

export function setVehicle(p:LinePlan,kind:TransportKind) {
  p.kind=kind;
  if(kind==='gondola')for(const stop of p.stops)delete stop.bend;
}
