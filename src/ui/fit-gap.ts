import { wallMenu } from './bank-wall.ts';
import { gapMap } from './gap-map.ts';
import { gapSites } from '../sim/gap-sites.ts';
import type { Area } from '../core/blueprint.ts';
import { gapCatalog } from './gap-catalog.ts';
import { adultGroup, filtration, gapCapacity, type GapChoice } from '../sim/gap-choices.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { plural, money } from './text.ts';
import { btn, iconBtn } from './parts.ts';
import { drawingTools } from './drawing-tools.ts';
import { buildSite } from './neighbor-sites.ts';
import { markOf } from './exhibit-plan.ts';
import { showPark } from './park-grid.ts';
import type { Rot } from '../core/types.ts';
import { clamp, idx, inside, tx, ty } from '../core/grid.ts';
import { inspectDrawing } from '../sim/footprint.ts';
import { spaceForGroup, type Enclosure } from '../sim/habitat-print.ts';
import { areaGoal, footprintOf, parkGrid, measureSite, siteCenter, type SiteMark } from '../sim/park-footprint.ts';
import { plannedCare } from '../sim/planned-care.ts';
import type { Neighbor } from '../sim/neighbor-sites.ts';

type Selected={plan:Enclosure;mark:SiteMark};
const sides=['North','East','South','West'];

/** Click once to fill a gap. Each adjustment remains a normal drawing
 * stroke, and a chosen outline can return to the full habitat designer. */
export function fitGap(app:App,p:Enclosure,adopt:boolean,near:number|undefined,mark:SiteMark|undefined,turn:Rot,flip:boolean,
    finish:(choice?:Selected)=>void,close:()=>void,startWithList=false){
  const s=app.sim(),w=s.state.world;
  const home=siteCenter(s,near,app.game.view.center());
  const origin=mark&&!startWithList?{x:mark.x+(turn%2?p.depth:p.width)/2,y:mark.y+(turn%2?p.width:p.depth)/2}:home;
  const original=p;let picked:GapChoice|undefined,comparing=startWithList;
  const authored=!!(p.arrangement||p.paint||p.sections||p.elevations||p.feedingSpot||p.course);
  const bank=wallMenu(s,()=>{
    grid=parkGrid(s,p,{x:grid.x+d.w/2,y:grid.y+d.h/2},near,d,comparing,bank.value());
    refresh();
  });
  bank.show(s.state.exhibits.length>0);
  bank.menu.value=mark?.bank??'';
  let grid=parkGrid(s,p,origin,near,undefined,comparing,bank.value());
  const d=grid.d;
  let seed=grid.start(!!mark?.clear),mode=mark||authored?3:0,radius=0,frame=0;
  let site:Neighbor|undefined,choice:Selected|undefined;
  let need=spaceForGroup(p.species,p.neighbors,p.groups);
  let goal=areaGoal(p);
  const source=near?s.d.byId.exhibit(near):undefined;
  const canvas=h('canvas',{width:d.w*30,height:d.h*30,tabindex:0,'aria-label':'Park footprint',
    'aria-description':'Click free ground to fit a group. Add or erase tiles with a drag, or use the arrow keys and Space.'});
  const thumb=h('img',{alt:'Fitted exhibit',draggable:false}),model=h('div',{class:'sk-model'},thumb);
  const details=h('div',{class:'fg-details'}),hint=h('div',{class:'pz-hint',role:'status'});
  const area=h('b'),cost=h('span'),amount=h('input',{type:'number',min:4,max:d.tiles.length,step:1,value:goal,'aria-label':'Target tiles'});
  const clear=h('input',{type:'checkbox',checked:mark?.clear});
  const filter=h('input',{type:'checkbox',checked:p.filter});
  const walk=h('select',{'aria-label':'Path on site'},
    h('option',{value:'none'},'Existing paths'),h('option',{value:'front'},'Front path'),
    h('option',{value:'design'},'Designed path'));
  if(mode===3&&p.walk!=='none')walk.value='design';
  const face=h('select',{'aria-label':'Viewing side'},h('option',{value:'auto'},'Face path'),
    sides.map((name,i)=>h('option',{value:i},name)));
  if(mode===3)face.value=String((turn+2)%4);
  const allowed=(i:number)=>!!grid.free[i]&&(clear.checked||!grid.plants[i]);
  function fit(at:number){
    const tiles=grid.fit(at,goal,clear.checked);
    if(tiles){seed=at;d.tiles=tiles;}
  }
  function onMap(a:number,b:number,rot:Rot){
    const shape=footprintOf(p,rot,flip);
    if(!shape.w||!shape.h)return;
    const left=clamp(a,0,d.w-shape.w),top=clamp(b,0,d.h-shape.h);
    d.tiles.fill(0);
    for(let r=0;r<shape.h;r++)d.tiles.set(shape.tiles.subarray(r*shape.w,(r+1)*shape.w),idx(d,left,top+r));
  }
  function placeAt(to:number){
    const rot=face.value==='auto'?turn:(Number(face.value)+2)%4 as Rot;
    face.value=String((rot+2)%4);
    seed=to;
    onMap(tx(d,to)-Math.floor((rot%2?p.depth:p.width)/2),ty(d,to)-Math.floor((rot%2?p.width:p.depth)/2),rot);
  }
  let anchor=-1,stroke:Uint8Array|undefined;
  function clickFit(from:number,to:number,initial:Uint8Array){
    if(mode===4){
      if(initial!==stroke){stroke=initial;anchor=from;}
      seed=to;d.tiles=grid.box(anchor,to,clear.checked);
    }else if(mode===3)placeAt(to);else fit(to);
  }
  const tools=drawingTools(canvas,d,()=>mode===1||mode===2?{radius,value:mode===1}:{radius:0,value:1,paint:clickFit},
    refresh,draw,undefined,(i,v)=>!v||allowed(i));
  const undo=iconBtn('undo','Undo footprint stroke',tools.undo);
  const redo=iconBtn('redo','Redo footprint stroke',tools.redo);
  const modes=['Auto-fit','Add tiles','Erase','My shape','Box'].map((label,i)=>btn(label,()=>{
    mode=i;
    if(i===3){
      const {x0,y0,x1,y1,area}=inspectDrawing(d);
      const center=area?idx(d,Math.ceil((x0+x1)/2),Math.ceil((y0+y1)/2)):seed;
      face.value=String((turn+2)%4);
      tools.commit(()=>placeAt(center>=0?center:idx(d,d.w>>1,d.h>>1)));
    }else select();
  }));
  const sizes=[1,3,5].map((v,i)=>btn(v+' × '+v,()=>{if(mode!==2)mode=1;radius=i;select();}));
  const empty=btn('Clear outline',()=>{tools.commit(()=>d.tiles.fill(0));});
  const pan=([dx,dy]:readonly number[])=>{
    const next=parkGrid(s,p,{x:grid.x+d.w/2+dx*8,y:grid.y+d.h/2+dy*8},near,d,comparing,bank.value());
    if(next.x===grid.x&&next.y===grid.y)return;
    const shift=(i:number)=>{
      const a=grid.x+tx(d,i)-next.x,b=grid.y+ty(d,i)-next.y;
      return inside(d,a,b)?idx(d,a,b):-1;
    };
    if(d.tiles.some((v,i)=>v&&shift(i)<0)){
      app.toast('Clear the outline to move beyond its edge.');return;
    }
    const moved=new Uint8Array(d.tiles.length);
    d.tiles.forEach((v,i)=>{if(v)moved[shift(i)]=1;});
    seed=seed>=0?shift(seed):-1;
    d.tiles=moved;grid=next;
    tools.clearHistory();refresh();
  };
  const moves=([['left',-1,0],['up',0,-1],['down',0,1],['right',1,0]] as const).map(([id,u,v])=>
    iconBtn(id,'Move map '+id,()=>pan([u,v])));
  function refit(){
    mode=0;
    tools.commit(()=>fit(allowed(seed)?seed:grid.start(clear.checked)));
  }
  const group=btn('Fit group',()=>{goal=need;amount.value=String(goal);refit();},
    {title:'Aim for the space needed by the planned animals'});
  amount.onchange=()=>{
    goal=Math.max(4,Math.min(d.tiles.length,Math.round(amount.valueAsNumber)||need));
    amount.value=String(goal);refit();
  };
  clear.onchange=()=>{
    if(!clear.checked)tools.commit(()=>{for(let i=0;i<d.tiles.length;i++)if(!allowed(i))d.tiles[i]=0;});
    else if(!d.tiles.some(Boolean))refit();
    else refresh();
  };
  for(const el of [walk,filter])el.onchange=()=>refresh();
  face.onchange=()=>{
    if(mode===3&&seed>=0&&face.value!=='auto')tools.commit(()=>placeAt(seed));
    else refresh();
  };
  const keep=btn('Customize',()=>{if(choice)finish(choice);},{icon:'pencil',
    title:'Keep this site and adjust the habitat in the designer'});
  const use=btn('Build here',()=>{if(site)buildSite(app,site,adopt,close);},{icon:'check',kind:'main'});
  const header=h('b'),filterRow=h('label',null,filter,'Filter');
  const compare=btn('What fits?',()=>switchView(true),{icon:'paw',title:'Compare animals for this outline'});
  const count=h('input',{type:'number',min:1,'aria-label':'Adults in this habitat'});
  const room=h('small');
  const restore=btn('Original plan',()=>preview(original),{title:'Keep the outline and return to the original animals'});
  const groupSize=h('div',{class:'gc-count'},h('label',null,'Adults',count),room,restore);
  const catalog=gapCatalog(app,(draft,q)=>preview(draft.plan,q),()=>switchView(false));
  const body=h('div',{class:'pz-body sk-body eg-body fg-body'});
  function switchView(show:boolean){
    comparing=show;
    grid=parkGrid(s,p,{x:grid.x+d.w/2,y:grid.y+d.h/2},near,d,comparing,bank.value());
    fill(body,map,show?catalog.root:side);
    refresh();
    if(show)catalog.focus();else compare.focus({preventScroll:true});
  }
  function preview(plan:Enclosure,q?:GapChoice){
    p=plan;picked=q;
    filter.checked=p.filter;
    need=spaceForGroup(p.species,p.neighbors,p.groups);
    if(q){
      count.value=String(q.count);count.min=String(q.min);count.max=String(q.max);
      goal=inspectDrawing(d).area;amount.value=String(goal);
    }
    switchView(false);
  }
  count.onchange=()=>{
    if(!picked)return;
    const n=clamp(Math.round(count.valueAsNumber)||picked.min,picked.min,Number(count.max));
    p={...p,groups:adultGroup(p.species,n)};
    grid=parkGrid(s,p,{x:grid.x+d.w/2,y:grid.y+d.h/2},near,d,comparing,bank.value());
    need=spaceForGroup(p.species,[],p.groups);
    count.value=String(n);
    refresh();
  };
  function draw(){
    canvas.dataset.x=String(grid.x);canvas.dataset.y=String(grid.y);
    showPark(canvas,s,grid,clear.checked,near,tools.tip,mode===1||mode===2?radius:0,mode===2,site);
  }
  function select(){
    modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(mode===i)));
    sizes.forEach((b,i)=>b.setAttribute('aria-pressed',String((mode===1||mode===2)&&radius===i)));
    undo.disabled=!tools.canUndo;redo.disabled=!tools.canRedo;
    empty.disabled=!d.tiles.some(Boolean);
    moves[0].disabled=!grid.x;moves[1].disabled=!grid.y;
    moves[2].disabled=grid.y+d.h>=w.h;moves[3].disabled=grid.x+d.w>=w.w;
    draw();
  }
  function refresh(live=false){
    site=undefined;choice=undefined;keep.disabled=use.disabled=true;
    cancelAnimationFrame(frame);
    const shape=inspectDrawing(d);
    area.textContent=plural(shape.area,'habitat tile')+(comparing?'':' · '+need+' needed');
    header.textContent=p.name;
    groupSize.hidden=!picked;filterRow.hidden=!grid.tank;
    if(comparing)cost.textContent='Draw a box or edit the outline to compare groups.';
    if(live){select();return;}
    fill(details);
    let warning='',displaced=false;
    const next=grid.design({clear:clear.checked,filter:filter.checked,flip,walk:walk.value==='front',retainWalk:walk.value==='design',
      front:face.value==='auto'?undefined:Number(face.value)});
    if(comparing){
      const neighbors=grid.neighbors();
      const problem=neighbors==='mixed'?'Choose a retaining wall under Land and water to use both sides of this gap.':
        typeof next==='string'?next:'';
      catalog.update(typeof next==='string'?undefined:next,shape.area,neighbors==='mixed'?'either':neighbors,problem);
      select();return;
    }
    if(picked){
      const current=gapCapacity(p.species,shape.area);
      count.max=String(current?.max??picked.min);
      room.textContent=current?'Room for '+current.max:'Needs more room';
    }
    if(typeof next==='string')warning=shape.area?next:'Click an open tile to start. Use Add tiles to paint by hand.';
    else{
      choice=next;keep.disabled=false;
      displaced=p===original&&!next.same&&authored;
      const fit=measureSite(s,next.plan,next.mark);
      if(typeof fit==='string')warning=fit;
      else {
        site=fit.site;
        const {preview,reuse,change,linked,windows,price,clearing}=site;
        const results=plannedCare(s,preview);
        const worst=Math.min(...[...results.values()].map(f=>f.score));
        const first=[...results.values()].flatMap(f=>f.parts).filter(q=>q.advice).sort((a,b)=>a.score-b.score)[0];
        const water=filtration(s,site);
        use.disabled=false;
        cost.textContent=s.state.freeBuild?'Unlimited funds':money(price)+' · '+money(s.state.money)+' available';
        fill(details,h('div',null,h('b',null,results.size===1?'Suitability':'Lowest suitability'),markOf(worst)),
          water&&h('div',{class:water==='Add a filter nearby'?'fg-alert':''},'Water filter',h('b',null,water)),
          h('div',null,site.retaining?plural(site.retaining,'retaining panel'):'Fence panels',h('b',null,reuse.length+' kept · '+change.length+' upgraded')),
          h('div',null,'Guest view',h('b',{class:windows?'eg-up':'fg-alert'},windows?
            plural(windows,'linked panel'):linked?'Add a window':'Connect a path')),
          clearing>0&&h('div',{class:'fg-alert'},'Clears',h('b',null,plural(clearing,'plant or rock','plants or rocks'))));
        if(fit.need>fit.area)warning='Add '+plural(fit.need-fit.area,'tile')+' to fit the planned animals.';
        else if(first&&worst<86)warning=first.advice;
        if(displaced)warning='A new outline redistributes the habitat. Customize to place items by hand again.';
        frame=requestAnimationFrame(()=>{
          if(thumb.isConnected)thumb.src=app.game.view.design(preview,596,undefined,adopt,'day');
        });
      }
    }
    if(!site){cost.textContent='';thumb.removeAttribute('src');}
    model.classList.toggle('empty',!site);
    hint.textContent=warning||(mode===4?'Drag from one corner to the other. Paths and occupied land stay clear.':mode===3?'Click to move your design. Choose a viewing side to turn it.':
      'Click open land to fit a new outline. Customize to arrange plants, terrain or furnishings.');
    hint.classList.toggle('warn',!!warning&&!!shape.area);
    select();
  }
  function moveTo(a:Area,open:boolean){
    clear.checked=open;
    grid=parkGrid(s,p,{x:a.x+a.w/2,y:a.y+a.h/2},near,d,comparing,bank.value());
    const from=idx(d,a.x-grid.x,a.y-grid.y);
    if(a.w===1&&a.h===1){
      seed=allowed(from)?from:grid.start(open);d.tiles.fill(0);fit(seed);
    }else{
      const to=idx(d,a.x-grid.x+a.w-1,a.y-grid.y+a.h-1);
      d.tiles=grid.box(from,to,open);
      const land=d.tiles.findIndex(Boolean);
      seed=land<0?grid.start(open):land;
      goal=Math.max(4,inspectDrawing(d).area);
      amount.value=String(goal);
    }
    mode=4;face.value='auto';tools.clearHistory();
  }
  function survey(){
    const v=inspectDrawing(d);
    const start=v.area?{x:grid.x+v.x0,y:grid.y+v.y0,w:v.x1-v.x0+1,h:v.y1-v.y0+1}:
      {x:grid.x+(d.w>>1),y:grid.y+(d.h>>1),w:1,h:1};
    const previous=body.className,buttons=[...footer.childNodes];
    const leave=()=>{
      body.className=previous;fill(body,map,comparing?catalog.root:side);
      footer.replaceChildren(...buttons);refresh();
      mapButton.focus({preventScroll:true});
    };
    const next=gapMap(s,near,start,clear.checked,leave,(a,c)=>{moveTo(a,c);leave();},!!bank.value());
    body.className='pz-body ws-main';fill(body,next.view,next.side);fill(footer,next.foot);
    next.view.querySelector('canvas')?.focus({preventScroll:true});
  }
  const mapButton=btn('Zoo map',survey,{icon:'map',title:'Find gaps across the whole zoo'});
  const suggestion=startWithList?gapSites(s,home,near,clear.checked,!!bank.value()).find(q=>near?q.near:q.distance<=13):undefined;
  if(suggestion)moveTo(suggestion,clear.checked);
  else if(mark&&!startWithList){
    onMap(mark.x-grid.x,mark.y-grid.y,turn);
    const {x0,x1,y0,y1}=inspectDrawing(d);
    seed=idx(d,Math.ceil((x0+x1)/2),Math.ceil((y0+y1)/2));
  }else if(seed>=0){
    fit(seed);
    if(mode===3){
      const {x0,x1,y0,y1}=inspectDrawing(d);
      placeAt(idx(d,Math.ceil((x0+x1)/2),Math.ceil((y0+y1)/2)));
    }
  }
  const map=h('div',{class:'pz-view'},
    h('div',{class:'sk-buttons fg-mode'},modes,undo,redo),
    h('div',{class:'sk-board'},canvas),
    h('div',{class:'sk-buttons fg-nav'},moves,sizes,empty),
    bank.field,h('small',{class:'fg-key'},h('span',null,'New habitat'),h('span',null,'Shared panel'),
      h('span',null,'Upgrade'),h('span',null,'Path')));
  const side=h('div',{class:'pz-right'},h('div',{class:'gc-heading'},h('div',{class:'eg-sub'},header,source&&'Beside '+source.name),compare),groupSize,
    h('div',{class:'fg-options'},h('label',null,'Target',amount),group,face),
    h('div',{class:'fg-checks'},h('label',null,clear,'Allow clearing'),walk,
      filterRow),model,details,hint);
  const footer=h('div',{class:'pz-footer sk-footer'},h('div',null,area,cost),
    mapButton,btn('Back',()=>comparing?switchView(false):finish()),keep,use);
  if(comparing)mode=4;
  fill(body,map,comparing?catalog.root:side);
  refresh();
  return [body,footer];
}
