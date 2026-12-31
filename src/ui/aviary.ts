import { GALLERY_STYLES, galleryStride, sameGallery } from '../core/gallery.ts';
import { walkCapacity, walkSpan } from '../core/aviary.ts';
import { tx, ty } from '../core/grid.ts';
import type { Command } from '../core/types.ts';
import type { GalleryLine } from '../sim/gallery.ts';
import { aviaryReport, walkLines } from '../sim/aviary.ts';
import { sightingStats } from '../sim/visiting.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { money, num, plural } from './text.ts';
import { finishes, passageMap } from './passage-map.ts';

export function birdEditor(app:App,id:number,close:()=>void){
  const s=app.sim(),e=s.d.byId.exhibit(id);
  if(!e||e.tank)return h('p',null,'Choose a land exhibit for the walk.');
  const w=s.state.world,old=e.aviary;
  const lines=walkLines(s,e).map(({r,block,doors,linked,room})=>({
    gallery:r,obstacle:block,doors,span:walkSpan(w.w,r),room,
    move:0,lost:0,open:linked,linked:linked===2,axis:galleryStride(w.w,r)===1?'across':'along'
  } satisfies GalleryLine&{room:number}));
  if(!lines.length)return h('p',null,'Leave a straight strip at least five tiles long between two walls.');
  type Line=typeof lines[number];
  const was=old&&lines.find(q=>sameGallery(q.gallery,old));
  let line=was??lines[0],style=old?.style??'brass',closed=old?.closed??false,remove=false;
  const proposed=()=>remove?null:{...line.gallery,style,closed};
  const command=():Command=>({type:'aviary',exhibit:id,route:proposed()});
  const note=h('small',{class:'pg-note',role:'status'}),doors=h('div',{class:'pg-doors'});
  const cost=h('b'),action=h('span'),where=h('b'),capacity=h('b'),perches=h('small');
  const choose=(q:Line)=>{line=q;remove=false;draw();};
  function cycle(step:number){
    const sorted=lines.filter(q=>q.axis===line.axis).sort((a,b)=>a.gallery.from-b.gallery.from);
    choose(sorted[(sorted.indexOf(line)+step+sorted.length)%sorted.length]);
  }
  function at(t:number){
    const q=lines.find(q=>q.axis===line.axis&&q.span.includes(t))??lines.find(q=>q.span.includes(t));
    if(q)choose(q);
  }
  const map=passageMap(s,e,at,cycle);
  const axes=(['across','along'] as const).map((axis,i)=>{
    const best=lines.find(q=>q.axis===axis);
    const b=btn(i?'Vertical':'Horizontal',()=>{if(best)choose(best);});
    b.disabled=!best;
    return b;
  });
  const samples=GALLERY_STYLES.map(key=>{
    const f=finishes[key],sample=h('i',{'aria-hidden':true});
    sample.style.background='linear-gradient(125deg,'+f.rib+' 49%,'+f.pin+' 50% 59%,'+f.wood+' 60%)';
    return h('button',{onclick:()=>{style=key;choose(line);}},sample,{brass:'Cedar',lagoon:'Cove',pearl:'Birch'}[key]);
  });
  const use=btn('Build walk',()=>{
    const result=app.run(command(),'place');
    if(!result.ok){note.textContent=result.reason??'Check the selected route.';return;}
    const room=s.d.byId.exhibit(id);
    const report=room?.aviary?aviaryReport(s,room):null;
    app.toast(report?.summary??'Boardwalk removed.',report?.reason&&!closed?'info':'good');
    close();
  },{icon:'check',kind:'main'});
  const reset=btn('Reset',()=>{closed=old?.closed??false;style=old?.style??'brass';choose(was??lines[0]);});
  const lift=btn('Remove',()=>{remove=!remove;draw();},{icon:'trash',kind:'warn'});
  const toggle=btn('Close admissions',()=>{closed=!closed;draw();},{icon:'crowd'});
  const suggest=btn('Best fit',()=>choose(lines[0]),{title:'Prefer clear boardwalks connecting two paths and leaving room for quiet perches'});
  const census=h('div',{class:'pg-history'});
  let previous=false;
  function results(){
    const record=(previous?e!.watchingLast:e!.watching)?.gallery;
    const stat=(key:string,n:number)=>h('div',null,h('b',null,num(n)),h('small',null,key));
    const report=aviaryReport(s,e!);
    fill(census,h('div',null,h('b',null,report.here+' / '+report.capacity+' inside'),
      btn(previous?'Last month':'This month',()=>{previous=!previous;results();})),
      h('div',{class:'pg-tally'},stat('Entered',record?.entered??0),stat('Crossed',record?.crossed??0),
        stat('Stopped',record?.arrived??0),stat('Saw birds',sightingStats(record).saw)));
  }
  function draw(){
    const horizontal=line.axis==='across',r=line.gallery;
    const first=e!.tiles.reduce((min,t)=>Math.min(min,horizontal?ty(w,t):tx(w,t)),Infinity);
    where.textContent=(horizontal?'Row ':'Column ')+((horizontal?ty(w,r.from):tx(w,r.from))-first+1)+' · '+plural(line.span.length,'tile');
    axes.forEach((b,i)=>b.setAttribute('aria-pressed',String(horizontal===(i===0))));
    samples.forEach((b,i)=>b.setAttribute('aria-pressed',String(style===GALLERY_STYLES[i])));
    fill(doors,line.doors.map((door,i)=>{
      const linked=door.linked&&!door.tank&&!door.next,caption=linked?'Path to zoo entrance':
        door.next?'Exhibit wall':door.tile<0?'At map edge':w.path[door.tile]?'Reconnect the path':'Add a guest path';
      const title=(horizontal?['West','East']:['North','South'])[i];
      return h('div',{class:linked?'pg-open':''},h('i',null,String(i+1)),h('span',null,h('b',null,title),h('small',null,caption)));
    }));
    const same=sameGallery(r,old);
    const fresh=remove||!same||style!==old?.style||closed!==old?.closed;
    const quote=s.preview(command()),ok=quote.ok;
    const verb=remove?'Remove walk':!old?'Build walk':!same?'Move walk':style!==old.style?'Update walk':closed?'Confirm closure':'Reopen walk';
    use.disabled=!ok;
    use.querySelector('span')!.textContent=fresh?verb:'No changes';
    lift.hidden=!old;
    lift.querySelector('span')!.textContent=remove?'Keep walk':'Remove';
    lift.setAttribute('aria-pressed',String(remove));
    toggle.querySelector('span')!.textContent=closed?'Allow entry':'Close admissions';
    toggle.setAttribute('aria-pressed',String(!closed));toggle.disabled=remove;
    reset.disabled=old?!fresh:line===lines[0]&&style==='brass'&&!closed;
    cost.textContent=!fresh?'Current walk':ok?s.state.freeBuild?'Unlimited funds':
      quote.cost?money(Math.abs(quote.cost))+(quote.cost<0?' refund':''):'No charge':'Check placement';
    action.textContent=remove?'Residents and plants stay here.':closed?'New groups will wait outside.':'Admission requires all safety checks.';
    capacity.textContent=remove?'Remove both entrances':line.obstacle?'No clear crossing':
      'Up to '+walkCapacity(w.w,r)+' guests · 3 groups';
    perches.textContent=remove?'Any groups inside return to a path.':plural(line.room,'quiet perch','quiet perches')+' · Keep cover two tiles from the walk.';
    const issue=!ok&&fresh?quote.reason:remove||closed?'':same&&old?
      aviaryReport(s,old.closed?{...e!,aviary:{...old,closed:false}}:e!).reason:
      line.obstacle||(!line.linked?'Connect guest paths to both vestibules.':line.room<2?'Plant two perch trees away from the boardwalk.':
        aviaryReport(s,{...e!,aviary:proposed()!}).reason);
    note.classList.toggle('warn',!!issue);
    note.textContent=issue|| (remove?'Occupied groups will be escorted out.':closed?'Closed. Groups inside will finish leaving on foot.':
      same&&old?aviaryReport(s,old.closed?{...e!,aviary:{...old,closed:false}}:e!).summary:'Ready for a bird walk. Both entrances are connected.');
    map.draw(line,style,remove);
  }
  const left=h('div',{class:'pz-view pg-left'},
    h('div',{class:'pg-heading'},h('b',null,e.name),suggest),
    h('div',{class:'pg-stage'},h('div',{class:'pg-plan'},map.canvas)),
    h('div',{class:'pg-position'},iconBtn('left','Previous crossing',()=>cycle(-1)),where,iconBtn('right','Next crossing',()=>cycle(1))),
    h('small',{class:'pg-help'},'Choose a strip on the map or use the arrow keys. Green ends have a path to the entrance.'));
  const side=h('div',{class:'pz-right pg-options'},
    h('div',{class:'pz-tabs'},axes),doors,note,capacity,perches,
    h('small',null,'Suitable residents are Bali mynas, Victoria crowned pigeons, rainbow lorikeets, toco toucans and laughing kookaburras. Leave the birds space to retreat.'),
    h('div',{class:'pg-swatches'},samples),old&&census,
    h('div',{class:'pg-tools'},toggle,reset,lift));
  const footer=h('div',{class:'pz-footer'},h('div',null,cost,action),btn('Cancel',close),use);
  if(old)results();
  draw();
  return [h('div',{class:'pz-body pg-body'},left,side),footer];
}
