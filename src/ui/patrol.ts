import { clamp, tx, ty } from '../core/grid.ts';
import type { Command, Staff } from '../core/types.ts';
import type { Cleanup } from '../sim/clean-paths.ts';
import type { VisitorReport } from '../sim/guest-report.ts';
import { PATROL_LIMIT, PATROL_REACH, patrolFor, patrolLayout, suggestPatrol } from '../sim/path-patrol.ts';
import { FAR } from '../sim/paths.ts';
import type { App } from './app.ts';
import { fill, h } from './dom.ts';
import { guestMap, TINT, type GuestLayer } from './guest-map.ts';
import { btn, iconBtn } from './parts.ts';
import { num, plural } from './text.ts';

interface Draft {stops:number[];reach:number}

export function editPatrol(app:App,c:Cleanup,r:VisitorReport,tile:number,id:number|undefined,status:HTMLElement,back:()=>void){
  const s=app.sim(),w=s.state.world;
  const map=guestMap(s,r,choose);
  const drafts=new Map<number,Draft>();
  const team=c.team.slice().sort((a,b)=>Number(!!a.patrol)-Number(!!b.patrol));
  let worker=team.find(p=>p.id===id)??team[0];
  let plan:Draft,focus=-1;
  const roster=h('select',{'aria-label':'Maintenance worker'});
  const span=h('select',{'aria-label':'Patrol reach'},PATROL_REACH.map(n=>
    h('option',{value:n},plural(n,'step'))));
  const options=h('div',{class:'gm-detail cl-route'}),info=h('div',{class:'gm-preview'});
  const stops=h('div',{class:'cl-stops'});
  const hint=h('small',{class:'gm-hint'});
  const sheet=h('div',{class:'gm-plan cl-board'},
    h('div',{class:'gm-figure'},map.el,h('div',{class:'gm-key'},
      h('span',null,h('i',{style:'--swatch:'+TINT.short}),'Cleaning area'),
      h('span',null,h('i',{style:'--swatch:#83b6cd'}),'Other patrols'),
      h('span',null,h('i',{class:'circle',style:'--swatch:#fe8750'}),'Needs cleanup'),
      h('span',null,h('i',{class:'square',style:'--swatch:#275337'}),'Trash can')),hint),
    h('div',{class:'gm-side'},options,info,
      h('div',{class:'gm-acts'},btn('Back to cleanup',back,{icon:'left'}))));
  const reach=(p:Staff)=>p.patrol?.reach??PATROL_REACH[1];
  function select(p:Staff,clear=false){
    worker=p;
    if(clear)drafts.delete(p.id);
    plan=drafts.get(p.id)??{stops:p.patrol?.stops.slice()??[],reach:reach(p)};
    drafts.set(p.id,plan);
    focus=plan.stops[0]??tile;
    span.value=String(plan.reach);
    fill(roster,team.map(v=>h('option',{value:v.id},
      v.name+(v.patrol?patrolFor(s,v)?' · '+plural(v.patrol.stops.length,'stop'):' · interrupted':v.assigned.length?' · near '+plural(v.assigned.length,'exhibit'):' · park-wide'))));
    roster.value=String(p.id);
    update();
  }
  roster.onchange=()=>{status.textContent='';select(team.find(p=>p.id===Number(roster.value))!);};
  span.onchange=()=>{plan.reach=Number(span.value);update();};
  function choose(i:number){
    status.textContent='';
    if(i<0||r.gate[i]===FAR){status.textContent='Pick a path connected to the front gate.';return;}
    const j=plan.stops.indexOf(i);
    if(j>=0)plan.stops.splice(j,1);
    else if(plan.stops.length<PATROL_LIMIT)plan.stops.push(i);
    else{status.textContent='Remove a stop to place another one.';return;}
    focus=i;update();
  }
  function update(){
    const {stops:points,reach}=plan;
    const result=patrolLayout(s,points,reach),route=typeof result==='string'?undefined:result;
    const zone=route?.zone,others=new Set<number>();
    for(const p of team)if(p!==worker&&p.patrol){
      const current=patrolFor(s,p);
      if(current)for(const t of current.zone.keys())others.add(t);
    }
    const covered=(list:Iterable<number>)=>[...list].reduce((n,i)=>n+Number(zone?.has(i)??false),0);
    const view:GuestLayer={
      markers:points,
      label:'Maintenance patrol. Pick paths to add stops. Click numbered stops to remove them.',
      color:i=>zone?.has(i)?TINT.short:others.has(i)?'#83b6cd':'#cbb382',
      draw(g,x,y,k){
        g.save();
        const stroke=(color:string,width:number)=>{g.strokeStyle=color;g.lineWidth=width;g.stroke();};
        const dot=(a:number,b:number,r:number,color:string)=>{
          g.beginPath();g.arc(a,b,r,0,Math.PI*2);g.fillStyle=color;g.fill();
        };
        for(const t of c.cans.keys()){
          g.fillStyle='#275337';g.fillRect(x(t)-6,y(t)-6,12,12);
          g.strokeStyle='#fff6d9';g.lineWidth=2;g.strokeRect(x(t)-6,y(t)-6,12,12);
        }
        for(const t of c.trouble){dot(x(t),y(t),7,'#fe8750');stroke('#632e17',2);}
        if(route&&route.length){
          g.beginPath();g.lineCap='round';g.lineJoin='round';g.moveTo(x(points[0]),y(points[0]));
          for(let i=1;i<=points.length;i++)for(const t of route.legs[i%points.length])g.lineTo(x(t),y(t));
          stroke('#173c38',clamp(k*.8,9,15));stroke('#ffed97',clamp(k*.48,4,9));
        }
        for(const [j,t] of points.entries()){
          dot(x(t),y(t),16,route?'#fff1bd':'#ffe0c9');stroke(route?'#623e14':'#b32d1c',3);
          g.font='800 22px Signika,sans-serif';g.fillStyle='#513109';g.fillText(String(j+1),x(t),y(t)+1);
        }
        g.restore();
      }
    };
    map.overlay(view,focus);
    const suggest=btn('Suggest loop',()=>{
      plan.stops=suggestPatrol(s,worker,points[0]??focus,reach,r.load);
      focus=plan.stops[0]??focus;update();
      status.textContent='Suggested near your first stop. Edit the numbered stops before saving.';
    },{icon:'map',title:'Connect busy paths and bins, starting at the first stop'});
    suggest.disabled=focus<0;
    const undo=iconBtn('undo','Remove last stop',()=>{points.pop();focus=points.at(-1)??tile;update();});
    const redo=btn('Reset',()=>{status.textContent='';select(worker,true);},{title:'Reload this worker’s saved patrol'});
    const clear=btn('Clear',()=>{plan.stops=[];update();});
    undo.disabled=clear.disabled=points.length===0;
    const place=(t:number)=>(tx(w,t)+1)+', '+(ty(w,t)+1);
    fill(stops,points.map((t,i)=>btn(String(i+1),()=>{focus=t;update();map.focus(t);},{title:'Center stop '+(i+1)+' · '+place(t)})));
    fill(options,h('div',{class:'cl-jump'},h('b',null,'Path patrol'),h('span',null,points.length+' of '+PATROL_LIMIT+' stops')),
      roster,h('div',{class:'cl-jump'},'Clean side paths within',span),
      h('div',{class:'cl-jump'},suggest,undo,clear,redo),points.length>0&&stops);
    const line=(a:string,b:string)=>h('div',{class:'gm-line'},h('span',null,a),h('strong',null,b));
    const order:Extract<Command,{type:'pathPatrol'}>={type:'pathPatrol',staff:worker.id,stops:points,reach};
    const same=worker.patrol&&worker.patrol.reach===reach&&points.length===worker.patrol.stops.length&&points.every((t,i)=>worker.patrol?.stops[i]===t);
    function save(remove=false){
      const result=app.run(remove?{...order,stops:[]}:order,'click');
      if(!result.ok){status.textContent=result.reason??'Check the route.';return;}
      status.textContent=worker.name+(remove?(worker.assigned.length?' will clean near '+plural(worker.assigned.length,'exhibit')+'.':' will clean throughout the park.'):' will tend this patrol after any current job.');
      select(worker,true);
    }
    const apply=btn(same?'Patrol saved':'Save patrol',()=>save(),{icon:'check',kind:'main'});
    apply.disabled=!!same||!route;
    fill(info,route?[
      line('Circuit',route.length?plural(route.length,'step'):'Stay near one stop'),
      line('Paths to clean',num(zone!.size)+' of '+num(r.paths.length)),
      line('Trash cans in reach',String(covered(c.cans.keys()))),
      line('Current trouble spots',String(covered(c.trouble))),
      line('Shared with other patrols',plural(covered(others),'tile')),
    ]:h('p',{class:points.length?'gm-alert':''},String(result)),
      h('small',null,'This worker sweeps and empties cans in the marked area. They can still help with fence repairs.'),
      h('div',{class:'gm-acts'},worker.patrol&&btn('End patrol',()=>save(true)),apply));
    hint.textContent='Click a path to add a stop or a numbered marker to remove it. Use the numbered buttons to zoom in.';
  }
  select(worker);
  return sheet;
}
