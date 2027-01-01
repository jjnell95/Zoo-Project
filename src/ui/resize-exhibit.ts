import { dividePanel } from './divider.ts';
import { SPECIES, PATHS } from '../content/index.ts';
import type { Exhibit } from '../core/types.ts';
import { idx, tx, ty } from '../core/grid.ts';
import { adjacentRooms, afterTrade, boundaryPlan, roomReview, type RoomReview, type Trade } from '../sim/boundary-plan.ts';
import { fitGrowth, growToward } from '../sim/exhibit-growth.ts';
import { MAX_TILES } from '../sim/exhibits.ts';
import { redraw, shiftChoices } from '../sim/resize-exhibit.ts';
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
    const need=exhibitRoom(s,plan.home).grown-plan.home.tiles.length;
    const q=plan.other?plan.fit('enough'):fitGrowth(s,land,routes,need,match.checked);
    if(q.size){
      if(plan.other)replace(q);else offer(q);
    }else message(need<=0?'The group already has room to grow.':'No spare land is available on this side.');
  },{icon:'paw',title:'Fit the adult group. On open land, preview a path shift if the fence cannot grow enough.'});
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
  const directions=['North','East','South','West'];
  const freeSide=directions.map((_,d)=>land.strip(new Map(),d,true).size>0);
  const canGrow=home.tiles.length<MAX_TILES&&freeSide.some(Boolean);
  const routes=shiftChoices(s,home,land.locks);
  const match=h('input',{type:'checkbox',onchange:()=>update()});
  match.checked=true;
  const presets=new WeakMap<Trade,{side:number;percent:number}>();
  const direction=h('select',{'aria-label':'Growth direction',title:'Pick an edge to preview growth in that direction',
    onchange:()=>previewGrowth(presets.get(draft)?.percent??25)},
    h('option',{value:-1},'Any side'),
    directions.map((name,i)=>h('option',{value:i,disabled:!freeSide[i]},name)));
  function previewGrowth(percent:number){
    const side=Number(direction.value);
    const q=side<0?land.grow(percent):growToward(s,land,side,percent);
    if(!q.size){
      direction.value=String(presets.get(draft)?.side??-1);
      message('No clear strip fits there. Try another direction or shift a path.');
      return;
    }
    presets.set(q,{side,percent});
    offer(q);
  }
  const amounts=[10,25,50];
  const grow=amounts.map(n=>btn('+'+n+'%',()=>previewGrowth(n),{
    title:'Preview up to '+plural(Math.ceil(home.tiles.length*n/100),'new tile')+' on open ground'}));
  const choice=h('select',{'aria-label':'Path to shift',onchange:()=>slide()},
    routes.map((r,i)=>h('option',{value:i},directions[r.side]+' · +'+plural(r.take.length,'tile')+' · '+(i+1)+'/'+routes.length)));
  function slide(){
    const q=routes[Number(choice.value)];
    offer(new Map(q.take.map(t=>[t,id])));
  }
  const shift=btn('Shift path',slide,{icon:'path',title:'Move the fence one tile into the path and keep guests connected'});
  const growth=h('section',{class:'sz-growth','aria-label':'Grow exhibit'},
    h('div',null,h('b',null,'Grow exhibit'),(canGrow||routes.length>0)&&before.get(id)?.care.size?
      h('label',{title:'Adjust the new dry ground to suit the group. Existing soil and water stay in place.'},match,'Match soil'):null),
    canGrow?h('div',{class:'pz-tabs sz-grow-side'},direction,grow):null,
    routes.length?h('div',null,shift,choice):null,
    !canGrow&&!routes.length&&h('small',null,home.tiles.length>=MAX_TILES?'Maximum exhibit size reached.':
      options.length?'No open edge. Choose a neighbour below to trade space.':
      'No clear edge. Move a fixture or reroute a path one tile out, then try again.'));
  let keyboard=false,views:number[]=[],lane:number[]=[];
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
      if(lane.length){
        g.save();
        const path=new Path2D();
        for(const t of lane)path.lineTo(tx(w,t)+.5,ty(w,t)+.5);
        g.lineCap='round';g.lineWidth=.6;g.strokeStyle='#583809';g.stroke(path);
        g.lineWidth=.37;g.strokeStyle='#ffc64e';g.stroke(path);g.restore();
      }
      const side=presets.get(draft)?.side;
      if(side!==undefined&&side>=0){
        // Keep the selected face legible even when the player zooms out.
        g.save();g.resetTransform();
        const width=g.canvas.width,height=g.canvas.height;
        const x=[width/2,width-131,width/2,131][side],y=side===2?height-54:54;
        g.fillStyle='#113b33';g.strokeStyle='#74ffe0';g.lineWidth=4;
        g.beginPath();g.roundRect(x-112,y-34,224,68,30);g.fill();g.stroke();
        g.fillStyle='#fff2c9';g.textAlign='center';g.textBaseline='middle';
        g.font='bold 33px sans-serif';g.fillText(directions[side]+' +'+draft.size,x,y);
        g.restore();
      }
    },
  });
  map.canvas.addEventListener('keydown',()=>{keyboard=true;map.draw();});
  map.canvas.addEventListener('pointermove',()=>{keyboard=false;});
  map.canvas.onpointerleave=()=>{hover=undefined;tip.textContent='Drag to mark tiles. Scroll to zoom. Shift and drag to pan.';map.draw();};
  map.buttons.append(moveBack,redo);
  const shifts=h('div',{class:'sz-lines','aria-label':'Move a side one tile'});
  const buttons=directions.map((name,i)=>{
    const change=(out:boolean)=>replace(plan.strip(draft,i,out));
    const plus=iconBtn('plus','Extend '+name.toLowerCase()+' side',()=>change(true));
    const minus=iconBtn('minus','Inset '+name.toLowerCase()+' side',()=>change(false));
    shifts.append(h('div',null,h('small',null,name),h('div',null,minus,plus)));
    return {plus,minus};
  });
  const apply=btn('Move fence',()=>{
    const q=plan.order(draft,match.checked),result=app.run(q,'fence');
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
        growth,summary,status,
        h('label',{class:'sz-pick'},'Other side of the fence',select),
        tools,actions,shifts)),
    h('div',{class:'pz-footer'},h('div',null,area,price),reset,btn('Cancel',close),apply));

  function offer(q:Trade){
    if(plan.other)switchTo(0);
    if(!replace(q)){
      // A tight edge can have the same final size for two requests.
      draft=q;update();
    }
    frameDraft();
  }
  function frameDraft(){
    map.refocus(frameRooms(w,[{...plan.home,tiles:[...plan.home.tiles,...draft.keys()]}]));
  }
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
    if(!plan.other)frameDraft();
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
    const cmd=plan.order(draft,match.checked);
    const preview=draft.size?redraw(s,cmd):'';
    const next=typeof preview==='string'?undefined:afterTrade(s,cmd,preview);
    const route=typeof preview==='string'?undefined:preview.shift;
    lane=[];
    if(route){
      // Draw both turns back onto the original path as well as the
      // parallel boardwalk, so it is clear how guests stay connected.
      const stride=route.side%2?w.w:1;
      lane=[route.take[0]-stride,...route.lane,route.take[route.take.length-1]+stride];
    }
    const active=routes.findIndex(r=>r.take.length===draft.size&&r.take.every(t=>draft.has(t)));
    if(active>=0)choice.value=String(active);
    shift.setAttribute('aria-pressed',String(active>=0));
    const preset=presets.get(draft);
    direction.value=String(preset?.side??-1);
    for(const [i,b] of grow.entries())b.setAttribute('aria-pressed',String(preset?.percent===amounts[i]));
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
        canGrow?'Choose a direction and growth amount, or paint your own outline. Green tiles are added land.':
        routes.length?'Shift a path to free space along the fence. Preview the new route in gold.':
        'Drag on the map to edit the fence by hand.');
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
    if(preset){
      const goal=Math.ceil(plan.home.tiles.length*preset.percent/100);
      if(draft.size<goal)stats.unshift('Room for '+draft.size+' of '+goal+' requested tiles');
    }
    if(preview.shift){
      const {pave,surface}=preview.shift;
      stats.unshift(pave.length?'Gold route adds '+pave.length+' tiles of '+PATHS[surface].name.toLowerCase():'Gold route uses the existing outer lane');
    }
    const added=preview.build.size-preview.moved.size;
    if(added)stats.push(added+' new');
    const removed=preview.remove.length-preview.moved.size;
    if(removed)stats.push(removed+' removed');
    if(preview.shared)stats.push(preview.shared+' shared');
    if(preview.soil?.size)stats.push('Soil matched on '+plural(preview.soil.size,'tile'));
    if(preview.gates.length)stats.push(plural(preview.gates.length,'gate')+' relocated');
    const short=preview.rooms.some(e=>exhibitRoom(s,e).grown>e.tiles.length);
    const lost=preview.rooms.find(e=>before.get(e.id)!.views.length&&!next!.get(e.id)!.views.length);
    const problem=lost?' Guests would lose their view of '+lost.name+'.':short?' Check the space for grown animals.':'';
    message(stats.join(' · ')+'.'+problem,!!problem);
  }
  switchTo(options[0]?.room.id??0);
  return sheet;
}
