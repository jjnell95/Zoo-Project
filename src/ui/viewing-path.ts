import { EDGING_IDS, EDGINGS, PATH_IDS, PATHS, SPECIES } from '../content/index.ts';
import { idx, tx, ty } from '../core/grid.ts';
import { MAX_TRAILS, MAX_TRAIL_STOPS, sameOrder } from '../core/trails.ts';
import type { Exhibit, PathId, EdgingId } from '../core/types.ts';
import { SIDES } from '../sim/viewing-band.ts';
import { bestSide, boardwalkSigns, suggestBoardwalk, viewingPath, type ViewingOptions } from '../sim/viewing-path.ts';
import { traceTrail, trailStop } from '../sim/trail-planner.ts';
import { areaMap } from './area-map.ts';
import { marker } from './trail-map.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { money, plural } from './text.ts';

export function pathPlanner(app:App,id:number,close:()=>void){
  const s=app.sim(),w=s.state.world,first=s.d.byId.exhibit(id)!;
  const selected=[first];
  let avoid=new Set<number>();
  const roads=PATH_IDS.filter(k=>s.unlocked(PATHS[k]));
  let o:ViewingOptions={sides:[],width:1,surface:roads.includes('paw_stones')?'paw_stones':roads[0],
    edging:null,clear:false,gate:true,avoid};
  let draft:{options:ViewingOptions;selected:Exhibit[];avoid:Set<number>}|undefined;
  o.sides=[bestSide(s,first,o)];
  let plan=viewingPath(s,selected,o);
  const pins=new Map(s.state.exhibits.map(e=>[e,marker(s,e)]));
  const center=(e:Exhibit)=>pins.get(e)!;
  const x=(t:number)=>tx(w,t)+.5,y=(t:number)=>ty(w,t)+.5;
  const distance=(a:number,b:number)=>Math.abs(x(a)-x(b))+Math.abs(y(a)-y(b));
  function bounds(places:Exhibit[],route=false){
    let left=w.w,top=w.h,right=0,bottom=0;
    function include(t:number){
      left=Math.min(left,tx(w,t));right=Math.max(right,tx(w,t));
      top=Math.min(top,ty(w,t));bottom=Math.max(bottom,ty(w,t));
    }
    for(const e of places)for(const t of e.tiles)include(t);
    if(route)for(const t of plan.planned)include(t);
    return {x:left,y:top,w:right-left+1,h:bottom-top+1};
  }
  const map=areaMap(s,bounds(selected,true),{
    label:'Viewing path. Select exhibits for stops or mark ground to keep clear.',cell:true,
    choose(a){
      const e=s.d.byId.exhibit(s.d.exhibitAt[idx(w,a.x,a.y)]);
      if(e&&a.w===1&&a.h===1){if(e!==first)toggle(e);return;}
      const tiles=[];
      for(let j=a.y;j<a.y+a.h;j++)for(let i=a.x;i<a.x+a.w;i++){
        const t=idx(w,i,j);
        if(w.owned[t]&&!s.d.exhibitAt[t]&&!s.d.buildingAt[t]&&!w.path[t])tiles.push(t);
      }
      const all=tiles.every(t=>avoid.has(t));
      for(const t of tiles)if(all)avoid.delete(t);else avoid.add(t);
      refresh();
    },
    paint(g,box,k,dragging){
      g.save();
      function square(t:number,color:string){
        g.fillStyle=color;g.fillRect(tx(w,t),ty(w,t),1,1);
      }
      for(const t of plan.planned){
        square(t,o.upgrade&&plan.upgrades.has(t)?'#ae90ef':w.path[t]?'#fff6cfbf':plan.band.has(t)?'#2ce4d1':'#ffbc49');
        g.strokeStyle='#12312588';g.lineWidth=1.5/k;g.strokeRect(tx(w,t),ty(w,t),1,1);
      }
      for(const t of plan.views){
        g.fillStyle='#064f4d';g.beginPath();g.arc(x(t),y(t),.175,0,2*Math.PI);g.fill();
      }
      for(const t of new Set([...plan.skipped,...avoid])){
        if(avoid.has(t))square(t,'#c637298c');
        g.beginPath();g.moveTo(x(t)-.26,y(t)-.26);g.lineTo(x(t)+.26,y(t)+.26);
        g.moveTo(x(t)+.26,y(t)-.26);g.lineTo(x(t)-.26,y(t)+.26);
        g.lineWidth=3/k;g.strokeStyle='#9d2417';g.stroke();
      }
      g.lineWidth=3/k;g.strokeStyle='#743700';g.setLineDash([7/k,6/k]);
      for(const leg of [...plan.legs,plan.back]){
        if(!leg)continue;
        if(leg===plan.back)g.strokeStyle='#3e3b91';
        g.beginPath();for(const t of leg)g.lineTo(x(t),y(t));g.stroke();
      }
      g.setLineDash([]);
      for(const [i,e] of selected.entries()){
        const t=center(e),r=Math.min(46,Math.max(k*.67,23))/k;
        g.fillStyle='#123f35';g.strokeStyle='#ffe5a2';g.lineWidth=4/k;
        g.beginPath();g.arc(x(t),y(t),r,0,Math.PI*2);g.fill();g.stroke();
        g.fillStyle='#fff5d5';g.textAlign='center';g.textBaseline='middle';
        g.font='bold '+r*1.35+'px sans-serif';g.fillText(String(i+1),x(t),y(t));
      }
      if(dragging||g.canvas.matches(':focus-visible')){
        g.strokeStyle='#fff';g.strokeRect(box.x,box.y,box.w,box.h);
      }
      g.restore();
    }
  });
  const sideBtns=SIDES.map(side=>btn(side,()=>{
    if(o.sides.length===1&&o.sides[0]===side)return;
    o.sides=o.sides.includes(side)?o.sides.filter(k=>k!==side):[...o.sides,side];refresh();
  }));
  const reset=btn('Clear marks',()=>{avoid.clear();refresh();});
  const best=btn('Best side',()=>{o.sides=[bestSide(s,first,o)];refresh();},{icon:'eye'});
  const around=btn('All around',()=>{o.sides=[...SIDES];refresh();});
  const wide=btn('Double width',()=>{o.width=o.width===1?2:1;refresh();});
  const road=h('select',{'aria-label':'Path surface'},roads.map(k=>h('option',{value:k},PATHS[k].name)));
  road.onchange=()=>{o.surface=road.value as PathId;o.upgrade=false;refresh(true);};
  const trim=h('select',{'aria-label':'Path border'},h('option',{value:''},'None'),
    EDGING_IDS.map(k=>h('option',{value:k,title:EDGINGS[k].hint},EDGINGS[k].name)));
  trim.onchange=()=>{o.edging=trim.value as EdgingId||null;refresh();};
  const gate=h('input',{type:'checkbox',checked:true}),clear=h('input',{type:'checkbox'});
  const loop=h('input',{type:'checkbox'}),loopNote=h('small');
  const loopRow=h('label',null,loop,'Return loop',loopNote);
  loop.onchange=()=>{o.loop=loop.checked;refresh(true);};
  gate.onchange=()=>{o.gate=gate.checked;refresh(true);};
  clear.onchange=()=>{o.clear=clear.checked;refresh(true);};
  const upgrade=h('input',{type:'checkbox'}),upgradeCount=h('small');
  const upgradeRow=h('label',null,upgrade,'Upgrade existing paths',upgradeCount);
  const upgradeKey=h('b',null,'Upgrade');
  upgrade.onchange=()=>{o.upgrade=upgrade.checked;refresh();};
  const prompt=h('small',{'aria-live':'polite'});
  const preset=btn('Link by boardwalk',()=>{
    if(draft){
      o=draft.options;avoid=draft.avoid;
      selected.splice(0,selected.length,...draft.selected);
      draft=undefined;
      refresh(true);
    }else{
      draft={options:o,selected:selected.slice(),avoid};
      avoid=new Set(avoid);
      const route=suggestBoardwalk(s,first,avoid);
      o=route.options;
      selected.splice(0,selected.length,...route.selected);
      refresh(true,route.plan);
    }
  },{kind:'main',icon:'signpost'});
  const quick=h('div',{class:'vp-quick'},preset,prompt);
  quick.hidden=!roads.includes('boardwalk');
  const list=h('div',{class:'vp-list'}),note=h('div',{class:'pz-hint',role:'status'});
  const picker=h('select',{'aria-label':'Link another exhibit'});
  picker.onchange=()=>{
    const e=s.d.byId.exhibit(+picker.value);
    if(e)toggle(e);
  };
  function others(){
    const from=center(selected.at(-1)!);
    return s.state.exhibits.filter(e=>!selected.includes(e)).sort((a,b)=>distance(from,center(a))-distance(from,center(b)));
  }
  const nearby=btn('Add nearby',()=>{
    // Grow from the last rail. Skip enclosed or otherwise unreachable sites.
    for(let i=0;i<2&&selected.length<MAX_TRAIL_STOPS;i++){
      const e=others().slice(0,10).find(e=>!viewingPath(s,[...selected,e],{...o,loop:false}).issue);
      if(!e)break;
      selected.push(e);
    }
    refresh(true);
  },{icon:'plus',title:'Link up to two more nearby exhibits'});
  function toggle(e:Exhibit){
    const i=selected.indexOf(e);
    if(i>0)selected.splice(i,1);
    else if(i<0&&selected.length<MAX_TRAIL_STOPS)selected.push(e);
    refresh(true);
  }
  const cost=h('b'),bill=h('small'),stats=h('strong');
  const guest=btn('Walk as guest',()=>{
    if(!app.walkAsGuest(plan.walk,plan.cmd))note.textContent='These stops need a continuous path for the walkthrough.';
  },{icon:'eye'});
  function finish(trail:boolean){
    const signs=trail&&draft&&o.surface==='boardwalk'?boardwalkSigns(s,selected):undefined;
    if(plan.cmd.tiles.length){
      const result=app.run(plan.cmd,'path');
      if(!result.ok){note.textContent=result.reason??'Check your path.';return;}
    }
    close();
    if(!trail)return;
    if(signs){
      // Check the stops guests would actually use, including the walk
      // back to the gate. Allow editing a long outing before posting it.
      if(traceTrail(s,signs.stops.map(id=>trailStop(s,id))).ready){
        const result=app.run({type:'trail',plan:signs},'click');
        if(result.ok){
          app.toast(signs.name+' is open. Follow the paw prints.','good',
            ()=>app.manageGuests('trails',undefined,result.created?.[0]));
          return;
        }
      }else app.toast('Check the stops and return time before opening this trail.','info');
    }
    app.planTrail(selected.map(e=>e.id));
  }
  const build=btn('Build path',()=>finish(false),{kind:'main',icon:'check'});
  const trail=btn('Build & plan trail',()=>finish(true),{icon:'signpost',
    title:'Open these stops in Guest management to review and save the trail.'});
  function refresh(fit=false,proposal?:typeof plan){
    plan=proposal??viewingPath(s,selected,o);
    if(fit)map.refocus(bounds(selected,true));else map.draw();
    road.value=o.surface;trim.value=o.edging??'';
    gate.checked=o.gate;clear.checked=o.clear;loop.checked=!!o.loop;
    upgrade.checked=!!o.upgrade;upgradeRow.hidden=!plan.upgrades.size;
    const upgraded=o.upgrade?plan.upgrades.size:0;
    upgradeKey.hidden=!upgraded;
    upgradeCount.textContent='· '+plural(plan.upgrades.size,'tile');
    trim.options[0].textContent=upgraded?'Keep borders':'None';
    const signs=draft&&o.surface==='boardwalk'&&selected.length>1?boardwalkSigns(s,selected):undefined;
    preset.querySelector('span')!.textContent=draft?'Restore draft':'Link by boardwalk';
    preset.title=draft?'Return to the layout before the suggestion.':'Preview a boardwalk to nearby animals. Keep your paths or replace their paving.';
    prompt.textContent=!draft?'Preview up to 3 stops with a return loop where it fits.':
      signs?plural(signs.stops.length,'stop')+(plan.back?' · Return loop':'')+' · '+signs.name:
      selected.length===1?'Select another exhibit on the map to add a stop.':'Choose Boardwalk to add paw signs.';
    for(const [i,b] of sideBtns.entries()){
      b.setAttribute('aria-pressed',String(o.sides.includes(SIDES[i])));
    }
    wide.setAttribute('aria-pressed',String(o.width===2));
    around.setAttribute('aria-pressed',String(o.sides.length===4));
    reset.hidden=!avoid.size;
    loopRow.hidden=selected.length<2;
    loopNote.textContent=plan.back?'· '+plural(plan.back.length-1,'step')+' back to stop 1':'';
    const more=others(),limit=selected.length>=MAX_TRAIL_STOPS;
    fill(picker,h('option',{value:''},limit?'Trail full':more.length?'Link another exhibit…':'No more exhibits'),
      more.map(e=>h('option',{value:e.id},e.name)));
    nearby.disabled=picker.disabled=!more.length||limit;
    fill(list,selected.map((e,i)=>{
      const animals=[...new Set(s.d.animalsIn(e.id).map(a=>SPECIES[a.species].name))].join(', ');
      const leg=plan.legs[i-1];
      return h('div',null,btn(String(i+1),()=>map.refocus(bounds([e])),{title:'Center on '+e.name}),
        h('div',null,h('b',null,e.name),h('small',null,leg?(leg.length===1?'Shared view':plural(leg.length-1,'step'))+' · ':'',animals||'No residents')),
        i>0&&iconBtn('close','Remove '+e.name,()=>toggle(e)));
    }));
    const n=plan.cmd.tiles.length,full=(s.state.trails?.length??0)>=MAX_TRAILS;
    stats.textContent=plural(plan.views.size,'viewing tile')+(plan.cut.length?' · '+plural(plan.cut.length,'tile')+' out of reach':plan.planned.size?' · Entrance connected':'');
    const closed=signs&&selected.find(e=>e.viewPlan?.pace==='pause'||!s.d.animalsIn(e.id).length);
    const same=signs&&s.state.trails?.find(t=>sameOrder(t.stops,signs.stops));
    const warning=plan.issue||(!plan.views.size?'No clear view here. Try Best side or edit the fence.':
      plan.cut.length?'Guests need a link to the entrance.':
      same?'These stops are already on '+same.name+'.':
      closed?'Check residents and visits at '+closed.name+' before opening.':
      selected.length>1&&full?'Retire a trail to make room for another.':'');
    note.classList.toggle('warn',!!warning||!!plan.cleared);
    note.textContent=[warning||(signs?(n?'Build and open a trail with paw signs. Undo signs and paving separately.':'Already paved. Add paw signs to invite guests.'):
      !n?'Already paved.':selected.length>1?'Review the stops and save your trail to invite guests.':'Link exhibits to create a guest trail.'),
      plan.skipped.size?plural(plan.skipped.size,'tile')+' skipped.':'',
      plan.cleared?'Removes '+plural(plan.cleared,'plant or rock')+'.':''].filter(Boolean).join(' ');
    cost.textContent=(s.state.freeBuild?'Unlimited funds':money(plan.cost))+' · '+(upgraded?plural(upgraded,'upgrade'):plural(n,'new tile'));
    bill.textContent=(upgraded?plural(n-upgraded,'new tile')+' · ':'')+plural(plan.planned.size-n,'existing tile')+' kept';
    build.disabled=!!plan.issue||!n;
    build.querySelector('span')!.textContent=signs?'Pave only':'Build path';
    trail.hidden=selected.length<2;
    trail.disabled=!!plan.issue||!!plan.cut.length||full||!!closed||!!same;
    trail.querySelector('span')!.textContent=signs?(n?'Build & open trail':'Open trail'):n?'Build & plan trail':'Plan trail';
    trail.title=signs?'Invite guests with paw signs. Edit the trail in Guest management.':'Review and save the trail in Guest management.';
    const opening=!!signs&&!trail.disabled;
    build.classList.toggle('btn-main',!opening);build.classList.toggle('btn-plain',opening);
    trail.classList.toggle('btn-main',opening);trail.classList.toggle('btn-plain',!opening);
    guest.disabled=!!plan.issue||!plan.views.size;
  }
  refresh();
  return h('div',null,h('div',{class:'pz-body ws-main vp-main'},
    h('div',{class:'pz-view'},map.buttons,map.canvas,
      h('div',{class:'vp-key'},h('b',null,'Viewing path'),h('b',null,'Link'),h('b',null,'Existing'),upgradeKey,h('span',null,'● Clear view'),h('span',null,'× Skipped')),
      h('small',null,'Select exhibits to link them. Mark ground to keep it clear.'),reset,note),
    h('div',{class:'pz-right'},quick,
      h('strong',null,'Viewing sides · '+first.name),
      h('div',{class:'pz-tabs'},sideBtns),h('div',{class:'pz-tabs'},best,around,wide),
      h('div',{class:'pz-choices'},h('label',null,'Surface',road),h('label',null,'Border',trim)),
      upgradeRow,h('label',null,gate,'Connect to the entrance'),h('label',null,clear,'Allow clearing plants and rocks'),
      h('strong',{class:'vp-section'},'Exhibit connections'),
      h('div',{class:'vp-add'},picker,nearby),list,loopRow,stats)),
    h('div',{class:'pz-footer'},h('div',null,cost,bill),guest,trail,build));
}
