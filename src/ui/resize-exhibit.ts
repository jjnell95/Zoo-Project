import { dividePanel } from './divider.ts';
import { SPECIES } from '../content/index.ts';
import type { Exhibit } from '../core/types.ts';
import { idx, tx, ty } from '../core/grid.ts';
import { adjacentRooms, afterTrade, boundaryPlan, roomReview, type RoomReview, type Trade } from '../sim/boundary-plan.ts';
import { redraw } from '../sim/resize-exhibit.ts';
import { exhibitRoom } from '../sim/suitability.ts';
import type { App } from './app.ts';
import { areaMap } from './area-map.ts';
import { cells, frameRooms, showBoundary } from './boundary-map.ts';
import { h, fill } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { money, plural } from './text.ts';
import './resize-exhibit.css';

export function resizeExhibit(app:App,id:number,close:()=>void){
  const s=app.sim(),home=s.d.byId.exhibit(id),w=s.state.world;
  if(!home)return h('p',null,'Select the exhibit again.');
  const options=adjacentRooms(s,home);
  const land=boundaryPlan(s,home),unused=land.gaps();
  let plan=land;
  let draft:Trade=new Map(),brush:number|null=id,hover:number|undefined;
  const back:Trade[]=[],forward:Trade[]=[];
  const bySide=new Map<number,Trade>();
  const summary=h('div',{class:'sz-meters'});
  const status=h('div',{class:'sz-hint',role:'status'});
  const area=h('b'),price=h('span'),tip=h('span');
  const select=h('select',{'aria-label':'Other side of the fence',onchange:()=>switchTo(Number(select.value))},
    h('option',{value:0},'Open land'+(unused.size?' · '+plural(unused.size,'gap tile'):'')),
    options.map(q=>h('option',{value:q.room.id},q.room.name+' · '+q.length+' shared')));
  const take=btn('Add land',()=>tool(id),{icon:'plus'});
  const give=btn('Give back',()=>tool(plan.side),{icon:'minus'});
  const erase=btn('Restore',()=>tool(null),{title:'Undo the changes on the tiles you mark'});
  const tools=h('div',{class:'pz-tabs sz-tools'},take,give,erase);
  const moveBack=iconBtn('undo','Undo last change',()=>history(back,forward));
  const redo=iconBtn('redo','Redo last change',()=>history(forward,back));
  const reset=btn('Reset',()=>replace(new Map()),{kind:'quiet'});
  const automatic=btn('Fill gaps',()=>replace(plan.paint(draft,unused,id)),{icon:'expand',
    title:'Claim open strips up to three tiles wide between fences or paths'});
  const enough=btn('Fit adult group',()=>{
    const q=plan.fit('enough');
    if(q.size)replace(q);
    else message(exhibitRoom(s,plan.home).grown<=plan.home.tiles.length?
      'The group already has room to grow.':'No spare land is available on this side.');
  },{icon:'paw',title:'Take only the extra space this group needs as adults'});
  const balance=btn('Balance room',()=>{
    const q=plan.fit();
    if(q.size)replace(q);
    else message('No spare tiles to trade for adult space.');
  },{icon:'move',title:'Share extra space after allowing for both groups as adults'});
  const divide=btn('Divide',()=>{
    const before=[...sheet.childNodes];
    const leave=()=>{sheet.replaceChildren(...before);divide.focus({preventScroll:true});};
    fill(sheet,dividePanel(app,land.home,leave,close));
  },{title:'Make a second exhibit inside this one'});
  divide.disabled=land.home.tiles.length<8;
  const actions=h('div',{class:'sz-auto'},automatic,balance,enough,divide);
  const before=new Map([home,...options.map(v=>v.room)].map(e=>[e.id,roomReview(s,e)]));
  let keyboard=false,views:number[]=[];
  const map=areaMap(s,frameRooms(w,[home]),{
    label:'Exhibit boundary. Drag to mark a rectangle. Move with arrows, resize with Shift and arrows. Press Space to paint.',cell:true,
    choose(box){
      const tiles=cells(w,box),q=plan.paint(draft,tiles,brush);
      if(!replace(q)){
        const reason=tiles.map(plan.block).find(Boolean);
        if(reason)message(reason);
        map.draw();
      }
    },
    hover(p){
      const t=idx(w,p.x,p.y);
      if(t===hover)return;
      hover=t;
      const note=plan.block(t)??s.d.byId.exhibit(s.d.exhibitAt[t])?.name??'Open land';
      tip.textContent=(tx(w,t)+1)+', '+(ty(w,t)+1)+' · '+note;
      map.draw();
    },
    paint(g,box,k,dragging){
      showBoundary(s,g,k,plan,draft,views,dragging||keyboard?box:undefined,brush,dragging?undefined:hover);
    },
  });
  map.canvas.addEventListener('keydown',()=>{keyboard=true;map.draw();});
  map.canvas.addEventListener('pointermove',()=>{keyboard=false;});
  map.canvas.onpointerleave=()=>{hover=undefined;tip.textContent='Drag to mark tiles. Scroll to zoom. Shift and drag to pan.';map.draw();};
  map.buttons.append(moveBack,redo);
  const shifts=h('div',{class:'sz-lines','aria-label':'Move a side one tile'});
  const buttons=['North','East','South','West'].map((name,i)=>{
    const change=(out:boolean)=>replace(plan.strip(draft,i,out));
    const plus=iconBtn('plus','Extend '+name.toLowerCase()+' side',()=>change(true));
    const minus=iconBtn('minus','Inset '+name.toLowerCase()+' side',()=>change(false));
    shifts.append(h('div',null,h('small',null,name),h('div',null,minus,plus)));
    return {plus,minus};
  });
  const apply=btn('Move fence',()=>{
    const q=plan.order(draft),result=app.run(q,'fence');
    if(!result.ok){message(result.reason??'Check the boundary.');return;}
    close();
    app.toast('Updated '+plan.home.name+' to '+plural(plan.home.tiles.length,'tile')+'.','good');
  },{kind:'main',icon:'check'});
  const sheet=h('div',{class:'sz-sheet'},
    h('div',{class:'pz-body ws-main'},
      h('div',{class:'pz-view'},map.buttons,map.canvas,
        h('div',{class:'sz-legend'},h('span',null,'Shared fence'),h('span',null,'Gate'),
          h('span',null,'Occupied'),h('span',null,'Removed'),h('span',null,'Guest view')),
        h('div',{class:'rw-note'},tip)),
      h('div',{class:'pz-right'},
        h('label',{class:'sz-pick'},'Other side of the fence',select),
        summary,tools,actions,shifts,status)),
    h('div',{class:'pz-footer'},h('div',null,area,price),reset,btn('Cancel',close),apply));

  function switchTo(target:number){
    bySide.set(plan.side,draft);
    const other=options.find(q=>q.room.id===target)?.room;
    plan=other?boundaryPlan(s,land.home,other):land;
    select.value=String(plan.side);
    draft=bySide.get(plan.side)??new Map();
    back.length=forward.length=0;
    automatic.hidden=!!other;automatic.disabled=!unused.size;
    balance.hidden=!other;
    give.querySelector('span')!.textContent=other?'Trade back':'Release';
    hover=undefined;
    tip.textContent='Drag to mark tiles. Scroll to zoom. Shift and drag to pan.';
    map.refocus(frameRooms(w,other?[plan.home,other]:[plan.home]));
    tool(id);update();
  }
  function history(from:Trade[],to:Trade[]){
    const change=from.pop();
    if(!change)return;
    to.push(draft);draft=change;update();
  }
  function tool(to:number|null){
    brush=to;
    for(const [i,b] of [take,give,erase].entries())
      b.setAttribute('aria-pressed',String(to===[id,plan.side,null][i]));
    map.draw();
  }
  function same(a:Trade,b:Trade){
    if(a.size!==b.size)return false;
    for(const [t,value] of a)if(b.get(t)!==value)return false;
    return true;
  }
  function replace(q:Trade){
    if(same(q,draft))return false;
    back.push(draft);if(back.length>60)back.shift();
    forward.length=0;draft=q;update();return true;
  }
  function meter(e:Exhibit,next?:RoomReview){
    const n=plan.area(e,draft),need=exhibitRoom(s,e),short=need.grown-n;
    const score=n<need.now?'low':short>0?'close':'enough';
    const label=need.now?need.now+' needed now'+(need.grown>need.now?' · '+need.grown+' grown':''):'No group planned';
    const start=before.get(e.id)!;
    views.push(...(next??start).views.map(q=>q.tile));
    const info=[...start.care].map(([id,fit])=>{
      const current=next?.care.get(id)??fit;
      const lowest=current.parts.filter(q=>q.advice).sort((a,b)=>a.score-b.score)[0];
      return SPECIES[id].name+' '+Math.round(current.score)+'%'+(lowest?' · '+lowest.advice:'');
    }).join('\n');
    const care=start.lowest===undefined?'':start.lowest+'%'+(next?' → '+next.lowest+'%':'');
    const seats=start.views.length+(next?' → '+next.views.length:'');
    return h('div',{class:'sz-meter '+score},
      h('div',null,h('b',{title:e.name},e.name),h('strong',null,e.tiles.length+' → '+n)),
      h('div',null,h('small',null,label),h('small',null,short>0?short+' short':need.grown?n-need.grown+' spare':'tiles')),
      h('div',{class:'sz-preview'},
        h('small',{title:'Reachable stops with a view of this exhibit'},'Guest views '+seats),
        care&&h('small',{title:'Lowest group score\n'+info,class:next&&next.lowest!<start.lowest!?'drop':''},'Care '+care)));

  }
  function message(text:string,bad=false){
    status.classList.toggle('warn',bad);
    status.textContent=text;
  }
  function update(){
    const cmd=plan.order(draft);
    const preview=draft.size?redraw(s,cmd):'';
    const next=typeof preview==='string'?undefined:afterTrade(s,cmd,preview);
    views=[];
    fill(summary,meter(plan.home,next?.get(id)),plan.other?meter(plan.other,next?.get(plan.side)):null);
    moveBack.disabled=!back.length;redo.disabled=!forward.length;reset.disabled=!draft.size;
    buttons.forEach(({plus,minus},d)=>{
      plus.disabled=same(draft,plan.strip(draft,d,true));
      minus.disabled=same(draft,plan.strip(draft,d,false));
    });
    map.draw();
    apply.disabled=true;price.textContent='';
    area.textContent=plan.home.name;
    if(!draft.size){
      message(plan.other?'Move a side with + or −, or paint the tiles to trade. Each exhibit keeps its own residents.':
        'Paint adjacent open ground or extend one side. Existing plants and rocks stay where they are.');
      return;
    }
    area.textContent='Added '+cmd.take.length+' · Returned '+cmd.give.length;
    if(typeof preview==='string'){message(preview,true);return;}
    const quote=s.preview(cmd);
    const bill=quote.cost;
    price.textContent=s.state.freeBuild?'Unlimited funds':bill===0?'No charge':(bill>0?'Build for ':'Refund ')+money(Math.abs(bill));
    if(!quote.ok){message(quote.reason??'Choose a new outline.',true);return;}
    apply.disabled=false;
    const stats=[plural(preview.moved.size,'panel')+' moved'];
    const added=preview.build.size-preview.moved.size;
    if(added)stats.push(added+' new');
    const removed=preview.remove.length-preview.moved.size;
    if(removed)stats.push(removed+' removed');
    if(preview.shared)stats.push(preview.shared+' shared');
    if(preview.gates.length)stats.push(plural(preview.gates.length,'gate')+' relocated');
    const short=preview.rooms.some(e=>exhibitRoom(s,e).grown>e.tiles.length);
    const lost=preview.rooms.find(e=>before.get(e.id)!.views.length&&!next!.get(e.id)!.views.length);
    const problem=lost?' Guests would lose their view of '+lost.name+'.':short?' Check the space for grown animals.':'';
    message(stats.join(' · ')+'.'+problem,!!problem);
  }
  switchTo(options[0]?.room.id??0);
  return sheet;
}
