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
    finish:(choice?:Selected)=>void,close:()=>void){
  const s=app.sim(),w=s.state.world;
  const home=siteCenter(s,near,app.game.view.center());
  const origin=mark?{x:mark.x+(turn%2?p.depth:p.width)/2,y:mark.y+(turn%2?p.width:p.depth)/2}:home;
  const authored=!!(p.arrangement||p.paint||p.sections||p.elevations||p.feedingSpot||p.course);
  let grid=parkGrid(s,p,origin,near);
  const d=grid.d;
  let seed=grid.start(!!mark?.clear),mode=mark||authored?3:0,radius=0,frame=0;
  let site:Neighbor|undefined,choice:Selected|undefined;
  const need=spaceForGroup(p.species,p.neighbors,p.groups);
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
  function clickFit(_from:number,to:number){if(mode===3)placeAt(to);else fit(to);}
  const tools=drawingTools(canvas,d,()=>mode===1||mode===2?{radius,value:mode===1}:{radius:0,value:1,paint:clickFit},
    refresh,draw,undefined,(i,v)=>!v||allowed(i));
  const undo=iconBtn('undo','Undo footprint stroke',tools.undo);
  const redo=iconBtn('redo','Redo footprint stroke',tools.redo);
  const modes=['Auto-fit','Add tiles','Erase','My shape'].map((label,i)=>btn(label,()=>{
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
    const next=parkGrid(s,p,{x:grid.x+d.w/2+dx*8,y:grid.y+d.h/2+dy*8},near,d);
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
  function draw(){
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
    area.textContent=plural(shape.area,'habitat tile')+' · '+need+' needed';
    if(live){select();return;}
    fill(details);
    let warning='',displaced=false;
    const next=grid.design({clear:clear.checked,filter:filter.checked,flip,walk:walk.value==='front',retainWalk:walk.value==='design',
      front:face.value==='auto'?undefined:Number(face.value)});
    if(typeof next==='string')warning=shape.area?next:'Click an open tile to start. Use Add tiles to paint by hand.';
    else{
      choice=next;keep.disabled=false;
      displaced=!next.same&&authored;
      const fit=measureSite(s,next.plan,next.mark);
      if(typeof fit==='string')warning=fit;
      else {
        site=fit.site;
        const {preview,reuse,change,linked,windows,price,clearing}=site;
        const results=plannedCare(s,preview);
        const worst=Math.min(...[...results.values()].map(f=>f.score));
        const first=[...results.values()].flatMap(f=>f.parts).filter(q=>q.advice).sort((a,b)=>a.score-b.score)[0];
        use.disabled=false;
        cost.textContent=s.state.freeBuild?'Unlimited funds':money(price)+' · '+money(s.state.money)+' available';
        fill(details,h('div',null,h('b',null,results.size===1?'Suitability':'Lowest suitability'),markOf(worst)),
          h('div',null,'Fence panels',h('b',null,reuse.length+' kept · '+change.length+' upgraded')),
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
    hint.textContent=warning||(mode===3?'Click to move your design. Choose a viewing side to turn it.':
      'Click open land to fit a new outline. Customize to arrange plants, terrain or furnishings.');
    hint.classList.toggle('warn',!!warning&&!!shape.area);
    select();
  }
  if(mark){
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
    h('div',{class:'sk-buttons'},modes,undo,redo),
    h('div',{class:'sk-board'},canvas),
    h('div',{class:'sk-buttons fg-nav'},moves,sizes,empty),
    h('small',{class:'fg-key'},h('span',null,'New habitat'),h('span',null,'Shared panel'),
      h('span',null,'Upgrade'),h('span',null,'Path')));
  const side=h('div',{class:'pz-right'},h('div',{class:'eg-sub'},h('b',null,p.name),source&&'Beside '+source.name),
    h('div',{class:'fg-options'},h('label',null,'Target',amount),group,face),
    h('div',{class:'fg-checks'},h('label',null,clear,'Allow clearing'),walk,
      grid.tank&&h('label',null,filter,'Filter')),model,details,hint);
  const footer=h('div',{class:'pz-footer sk-footer'},h('div',null,area,cost),
    btn('Back',()=>finish()),keep,use);
  refresh();
  return [h('div',{class:'pz-body sk-body eg-body fg-body'},map,side),footer];
}
