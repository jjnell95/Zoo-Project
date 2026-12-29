import type { App } from './app.ts';
import { btn } from './parts.ts';
import { fill,h,type Child } from './dom.ts';
import { cleanText } from '../core/text.ts';
import { footprint } from '../core/grid.ts';
import type { Building } from '../core/types.ts';
import { BUILDINGS,PROPS } from '../content/index.ts';
import { PAINTS,paintable,coatOf } from '../content/paints.ts';
import { REDWOOD_STYLE,STYLES } from '../content/architecture.ts';
import { DISTRICT_NAME,PAVING,type Finish,type DistrictOrder,type Paving } from '../core/district.ts';
import { follows,linkedTo,seeDistrict } from '../sim/district.ts';
import { same } from '../sim/paint.ts';
import { guestMap,type GuestLayer } from './guest-map.ts';
import { GARDENS,shelf,type GardenMix } from './planting.ts';
import { itemOf } from './catalogue.ts';
import { workshopStyles } from './workshop.ts';
import { plural } from './text.ts';
import './districts.css';

export interface DistrictSeed {
  building?:number;
  buildings?:number[];
  paths?:number[];
  name?:string;
  style?:Finish;
  garden?:GardenMix;
}
const surfaces:Record<Paving,string>={
  existing:'Keep each surface',limestone:'Cut limestone',hardwood:'Hardwood deck',mixed:'Limestone with wood inlays',
};
const option=(i:string|number,label:string)=>h('option',{value:String(i)},label);
const label=(title:string,...kids:Child[])=>h('label',null,h('span',null,title),...kids);
const toggle=(name:string)=>{
  const box=h('input',{type:'checkbox',checked:true});
  return {box,el:h('label',{class:'ds-check'},box,name)};
};
const coordinate=(v:number,w:number)=>'X '+(v%w+1)+' · Y '+(Math.floor(v/w)+1);
export function districts(app:App,close:()=>void,seed:DistrictSeed={}){
  const s=app.sim(),z=s.state,w=z.world,all=z.districts??[];
  const sites=z.buildings.filter(b=>paintable(b.def));
  const tile=(b:Building)=>b.x+b.y*w.w;
  const caption=(b:Building)=>(b.facade?.sign||BUILDINGS[b.def].name)+' · '+coordinate(tile(b),w.w);
  const site=new Map(sites.map(b=>[b.id,b]));
  const roads:number[]=[];
  for(let i=0;i<w.path.length;i++)if(w.path[i])roads.push(i);
  const owners=new Map<number,number>(),pavers=new Map<number,number>();
  for(const d of all){
    for(const id of d.buildings)owners.set(id,d.id);
    for(const t of d.paths)pavers.set(t,d.id);
  }
  const linked=seed.building&&linkedTo(z,seed.building)||undefined;
  const original=(seed.building?[seed.building]:seed.buildings??[]).filter(i=>site.has(i));
  const saved=workshopStyles(),mixes=[...shelf(),...GARDENS];
  const styles:Finish[]=[...saved,REDWOOD_STYLE,...STYLES.filter(p=>p!==REDWOOD_STYLE)];
  for(const p of [...all.map(d=>d.style),seed.style])if(p&&!styles.some(q=>same(q,p)))styles.push(p);
  for(const m of [...all.map(d=>d.garden),seed.garden])if(m&&!mixes.some(q=>same(q,m)))mixes.push(m);
  const choose=h('select',{'aria-label':'District'},option(0,'New district'),all.map(d=>option(d.id,d.name)));
  const name=h('input',{type:'text','aria-label':'District name',maxlength:DISTRICT_NAME,autocomplete:'off'});
  const style=h('select',{'aria-label':'Linked style'},styles.map((p,i)=>option(i,p.name+(i<saved.length?' · Saved':''))));
  const surface=h('select',{'aria-label':'Paving finish'},PAVING.map(p=>option(p,surfaces[p])));
  const garden=h('select',{'aria-label':'District planting mix'},option(-1,'No planting mix'),mixes.map((m,i)=>option(i,m.name)));
  const dots=h('span',{class:'ds-dots'});
  const count=h('b'),status=h('span',{role:'status'}),legend=h('small',{class:'ds-legend'});
  const text=h('span',{class:'ds-guide','aria-live':'polite'});
  const kinds=toggle('Buildings'),paths=toggle('Paths');
  const map=guestMap(s,{paths:roads},()=>{});
  const selected=new Set<number>(),held=new Set<number>(),ground=new Set<number>();
  const first=h('img',{draggable:false,alt:'Current finish'}),second=h('img',{draggable:false,alt:'Planned finish'});
  const gallery=h('div',{class:'ds-pair'},h('figure',null,first,h('figcaption',null,'Now')),h('figure',null,second,h('figcaption',null,'Preview')));
  const roster=h('select',{'aria-label':'Preview a building'});
  const state=h('b');
  const groups=h('div',{class:'ds-summary'});
  let active=0,focus=0,prev='',cursor=z.entrance.x+z.entrance.y*w.w,corner=-1,mode=0;
  let hint='',discard=false;
  const owner=(id?:number)=>id&&all.find(d=>d.id===id)?.name;
  function available(i:number){
    const id=owners.get(i);return !id||id===active;
  }
  function mark(id:number,link:boolean){
    if(!link){selected.delete(id);held.delete(id);return;}
    const b=site.get(id);
    if(b&&available(id)&&!selected.has(id)){
      selected.add(id);
      // Preserve existing designs by default, even on the first mass selection.
      if((b.facade||b.paint)&&!follows(b,styles[Number(style.value)]))held.add(id);
    }
  }
  function frame(){
    map.frame([...ground,...[...selected].map(i=>tile(site.get(i)!))]);
  }
  const modes=['Add area','Pick one','Remove area'].map((v,i)=>btn(v,()=>{
    mode=i;corner=-1;hint='';draw();
  }));
  function detail(t:number){
    const b=site.get(s.d.buildingAt[t]),own=owners.get(b?.id??0)??pavers.get(t);
    return (b?BUILDINGS[b.def].name+' · ':'')+coordinate(t,w.w)+(own?' · '+owner(own):'');
  }
  function pick(t:number){
    if(t<0)return;
    hint='';cursor=t;discard=false;
    if(mode===1){
      const b=site.get(s.d.buildingAt[t]);
      if(b&&kinds.box.checked){
        focus=b.id;
        if(!available(b.id))hint='Linked to '+owner(owners.get(b.id))+'. Unlink there first.';
        else mark(b.id,!selected.has(b.id));
      }else if(w.path[t]&&paths.box.checked){
        if(pavers.get(t)&&pavers.get(t)!==active)hint='This path is linked to '+owner(pavers.get(t))+'.';
        else if(ground.has(t))ground.delete(t);else ground.add(t);
      }else hint='Pick a compatible building or a path.';
    }else if(corner===-1){
      corner=t;draw();return;
    }else{
      const from=corner,ax=from%w.w,ay=Math.floor(from/w.w),bx=t%w.w,by=Math.floor(t/w.w);
      let skip=0,preferred=0;
      const seen=new Set<number>();
      for(let y=Math.min(ay,by);y<=Math.max(ay,by);y++)for(let x=Math.min(ax,bx);x<=Math.max(ax,bx);x++){
        const u=y*w.w+x,b=site.get(s.d.buildingAt[u]);
        if(paths.box.checked&&w.path[u]){
          if(pavers.has(u)&&pavers.get(u)!==active)skip++;
          else if(mode===2)ground.delete(u);else ground.add(u);
        }
        if(kinds.box.checked&&b&&!seen.has(b.id)){
          seen.add(b.id);
          if(!available(b.id)){skip++;continue;}
          mark(b.id,mode===0);
          if(!preferred||b.facade)preferred=b.id;
        }
      }
      corner=-1;
      if(preferred)focus=mode===0?preferred:0;
      if(skip)hint=plural(skip,'piece')+' already linked elsewhere.';
    }
    refresh();
  }
  const linkedColor='#78edb1',heldColor='#ffcb65';
  const view:GuestLayer={
    label:'District map. Move with arrows and choose with Enter. Use two corners for an area. Plus and minus zoom.',
    color:t=>!discard&&ground.has(t)?'#70ccea':pavers.has(t)&&pavers.get(t)!==active?'#927aa5':'#948e78',
    cursor:{tile:cursor,move(t){cursor=t;hint='';draw();}},
    plot:{pick,title:t=>t<0?'':detail(t),hide:new Set()},
    draw(g,x,y,k){
      for(const b of sites){
        const t=tile(b),[a,h]=footprint(BUILDINGS[b.def],b.rot),px=x(t)-k*.46,py=y(t)-k*.46;
        if(px>g.canvas.width||py>g.canvas.height||px+a*k<0||py+h*k<0)continue;
        const included=selected.has(b.id)&&!discard;
        g.fillStyle=included?held.has(b.id)?heldColor:linkedColor:available(b.id)?'#f1dfad':'#ad8ac4';
        g.strokeStyle=b.id===focus?'#fff':'#18392e';g.lineWidth=b.id===focus?4:1.75;
        const rw=(a-.08)*k,rh=(h-.08)*k;
        g.fillRect(px,py,rw,rh);g.strokeRect(px,py,rw,rh);
        if(rw>20&&rh>20&&included){
          g.font='bold '+Math.min(23,rh*.7)+'px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#143c2a';
          g.fillText(held.has(b.id)?'•':'✓',px+rw/2,py+rh/2);
        }
      }
      const start=corner<0?cursor:corner;
      const l=Math.min(x(start),x(cursor))-k/2,t=Math.min(y(start),y(cursor))-k/2;
      const rw=Math.abs(x(cursor)-x(start))+k,rh=Math.abs(y(cursor)-y(start))+k;
      g.strokeStyle='#152e21';g.lineWidth=7;g.strokeRect(l,t,rw,rh);
      g.strokeStyle=mode===2?'#ff8a71':'#fff9cf';g.lineWidth=3.5;g.strokeRect(l,t,rw,rh);
      if(corner>=0){
        g.fillStyle=mode===2?'#ff866233':'#bdfcd344';g.fillRect(l,t,rw,rh);
        g.fillStyle='#fff5ce';g.beginPath();g.arc(x(start),y(start),7,0,Math.PI*2);g.fill();
      }
    }
  };
  function draw(){
    view.cursor!.tile=cursor;
    map.overlay(view,-1);
    for(const [i,b] of modes.entries())b.setAttribute('aria-pressed',String(i===mode));
    text.textContent=(hint?hint+' ':mode===1?'Select a piece to toggle its link. ':corner<0?'Choose the first corner. ':'Choose the opposite corner. ')+detail(cursor);
  }
  function order():DistrictOrder{
    const mix=mixes[Number(garden.value)],look=styles[Number(style.value)];
    return {type:'district',id:active,plan:discard?null:{
      name:cleanText(name.value,DISTRICT_NAME),style:{...look,name:cleanText(look.name,64)||'Workshop style',facade:{...look.facade,sign:''}},
      buildings:[...selected],held:[...held],paving:surface.value as Paving,paths:[...ground],...(mix?{garden:mix}:{})
    }};
  }
  function apply(){
    const cmd=order(),q=seeDistrict(z,cmd);
    if(!q.ok)return;
    const result=app.run(cmd,'place');
    if(result.ok){
      close();
      app.toast(q.district?q.district.name+' linked. '+plural(q.changes.length,'finish','finishes')+' changed.':'District unlinked. Buildings keep their designs.','good');
    }else status.textContent=result.reason??'Review this selection.';
  }
  const save=btn('Apply palette',apply,{kind:'main',icon:'check'});
  const remove=btn('Unlink district',()=>{discard=!discard;refresh();},{kind:'quiet'});
  const clear=btn('Clear selection',()=>{
    selected.clear();ground.clear();held.clear();corner=-1;discard=false;hint='';refresh();
  },{kind:'quiet'});
  const fit=btn('Fit selection',frame,{icon:'expand'});
  const link=btn('Link',()=>{mark(focus,!selected.has(focus));hint='';discard=false;refresh();});
  const hold=btn('Keep my design',()=>{
    if(held.has(focus))held.delete(focus);else held.add(focus);
    hint='';discard=false;refresh();
  });
  const brush=btn('Use planting mix',()=>{
    const g=mixes[Number(garden.value)],first=g?.ids.find(id=>s.unlocked(PROPS[id]));
    if(!g||!first)return;
    const item=itemOf('r:'+first);if(!item)return;
    close();app.dock(item.cat,item.key);
    app.tools.setOpts({scatter:true,mix:true,scatterBrush:g.width,garden:structuredClone(g)});
  },{icon:'brush'});
  const go=btn('Locate',()=>{
    const b=site.get(focus);if(!b)return;
    cursor=tile(b);hint='';corner=-1;draw();map.focus(cursor);
  });
  function compare(b:Building|undefined,next?:Partial<Building>){
    const stamp=JSON.stringify([b?.id,next]);
    if(prev===stamp)return;prev=stamp;
    gallery.hidden=!b;
    if(!b)return;
    // One pair at a time, coalesced during keyboard navigation. No new
    // WebGL viewer or extra offscreen park is allocated for this dialog.
    requestAnimationFrame(()=>{
      if(!gallery.isConnected||stamp!==prev)return;
      const a=app.game.view.workshop(b,.34,344);
      first.src=a;second.src=next?app.game.view.workshop({...b,...next},.34,344):a;
    });
  }
  function preview(){
    const cmd=order(),q=seeDistrict(z,cmd),b=site.get(focus),has=selected.has(focus);
    save.disabled=!q.ok;
    save.textContent=discard?'Confirm unlink':active?'Apply changes':'Link district';
    remove.hidden=!active;
    remove.textContent=discard?'Keep district':'Unlink district';
    state.textContent=discard?'Local designs stay':has?held.has(focus)?'Local design':'Follows style':
      available(focus)?'Independent':'Linked to '+owner(owners.get(focus));
    link.textContent=has?'Unlink':'Link';
    link.disabled=!b||!available(focus)||discard;
    hold.textContent=held.has(focus)?'Follow style':'Keep my design';
    hold.disabled=!has||discard;
    go.disabled=!b;
    compare(b,q.changes.find(c=>c.id===focus));
    count.textContent=discard?'Release all links':plural(selected.size,'building')+' · '+plural(ground.size,'path tile');
    status.textContent=q.reason??(discard?'The original paving will show again. Buildings keep their designs.':
      plural(q.changes.length,'design')+' changing · '+held.size+' local · '+q.freed.length+' unlinked · Free');
    const m=mixes[Number(garden.value)];
    brush.hidden=!m;
    brush.disabled=!m?.ids.some(id=>s.unlocked(PROPS[id]))||!!q.ok||discard;
    brush.title=q.ok?'Apply the district first':brush.disabled?'Research these plants to use the mix':'Start a new planting stroke';
    draw();
  }
  function refresh(){
    const old=all.find(d=>d.id===active);
    if(!site.has(focus))focus=[...selected][0]??sites.find(b=>available(b.id))?.id??0;
    const list=(name:string,items:Building[])=>items.length?h('optgroup',{label:name},items.map(b=>option(b.id,caption(b)))):null;
    const grouped={follow:[] as Building[],keep:[] as Building[],other:[] as Building[]};
    for(const b of sites){
      if(selected.has(b.id))(held.has(b.id)?grouped.keep:grouped.follow).push(b);
      else if(available(b.id))grouped.other.push(b);
    }
    fill(roster,list('Follows style',grouped.follow),list('Local design',grouped.keep),list('Independent',grouped.other));
    roster.value=String(focus);
    const title=styles[Number(style.value)];
    const inks=coatOf(z,{def:'gift_shop',paint:title.paint});
    fill(dots,inks.map((ink,i)=>{
      const swatch=h('i',{title:ink?PAINTS[ink].name:'Original'});
      swatch.style.backgroundColor=ink?PAINTS[ink].hex:i?'#f2cd72':'#236958';return swatch;
    }));
    fill(groups,h('span',null,plural(grouped.follow.length,'linked piece')),
      h('span',null,grouped.keep.length+' local'),h('span',null,old?'Editing '+old.name:'New selection'));
    preview();
  }
  name.oninput=()=>{discard=false;preview();};
  name.onblur=()=>{name.value=cleanText(name.value,DISTRICT_NAME);};
  for(const control of [style,surface,garden])control.onchange=()=>{discard=false;refresh();};
  roster.onchange=()=>{focus=Number(roster.value);hint='';preview();};
  function begin(id:number){
    const d=all.find(q=>q.id===id);
    active=d?.id??0;choose.value=String(active);
    mode=0;corner=-1;hint='';discard=false;
    let title=seed.name||'Garden district';
    if(!d&&all.some(q=>q.name===title)){
      let i=2;while(all.some(q=>q.name===title+' '+i))i++;
      title=cleanText(title,DISTRICT_NAME-4)+' '+i;
    }
    name.value=d?.name??title;
    const finish=d?.style??seed.style??REDWOOD_STYLE;
    style.value=String(styles.findIndex(p=>same(p,finish)));
    surface.value=d?.paving??'existing';
    garden.value=String(mixes.findIndex(m=>same(m,d?.garden??seed.garden)));
    selected.clear();ground.clear();held.clear();
    for(const i of d?.buildings??[])selected.add(i);
    for(const i of d?.held??[])held.add(i);
    for(const t of d?.paths??[])ground.add(t);
    for(const i of original)if(available(i))mark(i,true);
    for(const t of seed.paths??[])if(w.path[t]&&(!pavers.has(t)||pavers.get(t)===active))ground.add(t);
    focus=original.find(i=>selected.has(i))??[...selected][0]??0;
    if(focus)cursor=tile(site.get(focus)!);
    if(d&&seed.style&&linked?.id===d.id){
      style.value=String(styles.findIndex(p=>same(p,seed.style)));
    }
    refresh();frame();
  }
  choose.onchange=()=>begin(Number(choose.value));
  fill(legend,h('i'),'Linked',h('i'),'Local design',h('i'),'Paving',h('i'),'Other district');
  const panel=h('div',{class:'ds-body'},
    h('div',{class:'ds-map'},h('div',{class:'ds-row'},label('District',choose),label('Name',name)),
      h('div',{class:'ds-modes'},modes),h('div',{class:'ds-select'},kinds.el,paths.el,fit,clear),
      map.el,text,legend),
    h('div',{class:'ds-controls'},
      h('div',{class:'ds-look'},label('Workshop style',style),dots),
      h('div',{class:'ds-row'},label('Paving finish',surface),label('Planting brush',garden)),
      h('small',null,'Finishes leave routes and prices alone. The brush is stored for your next planting stroke.'),
      groups,label('Review a piece',roster),gallery,
      h('div',{class:'ds-state'},state,go),
      h('div',{class:'ds-modes'},hold,link),brush,
      h('small',null,'Signs keep their text. Later edits to paint or architecture stay local until you choose Follow style.')));
  const bar=h('div',{class:'ds-bar'},h('div',null,count,status),remove,save);
  begin(linked?.id??0);
  return [panel,bar];
}
