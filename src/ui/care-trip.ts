import { dispatchCheck, workerPath, type Case, type WorkPath } from '../sim/care-route.ts';
import { JOB } from '../sim/staff-jobs.ts';
import type { CareRow } from '../sim/care-plan.ts';
import type { Sim, Staff } from '../core/types.ts';
import type { GuestLayer } from './guest-map.ts';
import type { App } from './app.ts';
import { h } from './dom.ts';
import { plural,taskWord } from './text.ts';

function description(q:WorkPath){
  const steps=q.tiles.length;
  const via=q.mode==='Dive'?'Service ladder · '+plural(steps,'dive tile'):
    [q.ladder?'Ladder over a barrier':q.mode,plural(steps,'step'),q.offPath?q.offPath+' off path':''].filter(Boolean).join(' · ');
  return via+(q.obstructed!==undefined?' · Route changed. Checking the next step.':'');
}
export function staffTrip(s:Sim,p:Staff){
  if(p.dive||p.state==='walk')return description(workerPath(s,p));
  if(p.state==='work')return 'On site · '+(Math.ceil(Math.max(0,p.until-s.state.tick)/2)/10)+' days left on this action';
  return p.assigned.length?plural(p.assigned.length,'assigned exhibit'):'Available throughout the zoo';
}

const words:Record<Case['type'],string>={feed:'Meal delivery',clean:'Cleaning',filter:'Water care',heal:'Vet visit',dive:'Dive'};
const key=(j:Case)=>j.type+'-'+j.id;
export function careTrip(app:App,row:CareRow,chosen:string,change:(name:string)=>void,leave:(action:()=>void)=>()=>void){
  const {e,active,sick}=row,s=app.sim();
  const choices:Case[]=sick.map(a=>({type:'heal',id:a.id}));
  for(const p of active)if(p.task.type==='dive'||p.task.type==='heal'&&!sick.some(a=>p.task.id===a.id))
    choices.push({type:p.task.type,id:p.task.id});
  const tasks:Case[]=[{type:'feed',id:e.id},{type:'clean',id:e.id}];
  if(e.tank)tasks.push({type:'filter',id:e.id});
  const rank=(t:Case)=>active.some(p=>p.task.type===t.type)?0:
    (t.type==='clean'?row.dirty:t.type==='filter'?row.foul:row.hungry||row.empty)?1:2;
  choices.push(...tasks.sort((a,b)=>rank(a)-rank(b)));
  const job=choices.find(t=>key(t)===chosen)??choices[0],info=dispatchCheck(s,e,job);
  const select=h('select',{'aria-label':'Care task',onchange:()=>change(select.value)},
    choices.map(t=>h('option',{value:key(t)},words[t.type]+(t.type==='heal'?' · '+s.d.byId.animal(t.id)?.name:''))));
  select.value=key(job);
  const link=(text:string,action:()=>void)=>h('button',{class:'gm-list-link',onclick:leave(action)},text);
  const action=link('Hire a '+JOB[info.role],()=>app.dock('staff','h:'+info.role));
  const noAccess=info.state==='none'||info.state==='unassigned';
  const role=JOB[info.role];
  if(noAccess||!('person' in info))return {name:key(job),el:h('div',{class:'cr-trip'},select,
    h('b',null,info.state==='none'?'No '+role+' on staff.':'None of the '+plural(info.team,role)+' cover this exhibit.'),
    info.state==='none'?action:link('Review assignments',()=>app.show({type:'exhibit',id:e.id},undefined,'care')))};
  const {state,person:p,route:r}=info;
  const plan=state!=='working'&&state!=='coming';
  const label=state==='busy'?'Waiting for staff':state==='soon'?'Next in line':state==='done'?'No call due':
    state==='retry'?'Access restored':state==='blocked'?'No route found':state==='working'?'On site':'On the way';
  const msg=state==='blocked'?'Clear solid obstructions around the worker and exhibit. Unpaved ground is usable.':
    state==='retry'?'The previous check failed. Retry in up to '+info.retry+' days.':
    state==='busy'?plural(info.queued,'unclaimed job')+' for this worker.':
    state==='working'?staffTrip(s,p):'';
  const desc=r?(plan?'Dashed · Possible route':'Solid · Assigned route')+' · '+description(r):'';
  const el=h('div',{class:'cr-trip'},select,
    h('b',null,label+' · '+plural(info.count,'eligible '+role)),
    link(p.name+' · '+taskWord(p),()=>app.show({type:'staff',id:p.id})),
    msg&&h('small',null,msg),desc&&h('small',null,desc),r?.diveNote&&h('small',null,r.diveNote),
    r?.mode==='Over the fence'||r?.ladder||r?.mode==='Gate side'?h('small',null,'A clear gate and feeding approach make service inside the fence easier.'):null,
    state==='busy'&&action);
  const plot:GuestLayer['draw']=(g,x,y)=>{
    if(!r)return;
    const line=[r.from,...r.tiles];
    g.save();
    g.lineWidth=10;g.lineJoin='round';g.lineCap='round';
    g.strokeStyle='#05282e';g.beginPath();
    if(plan)g.setLineDash([15,12]);
    for(let n=0;n<line.length;n++)n?g.lineTo(x(line[n]),y(line[n])):g.moveTo(x(line[n]),y(line[n]));
    g.stroke();g.lineWidth=5;g.strokeStyle='#73fff2';g.stroke();g.setLineDash([]);
    const dot=(t:number,sz:number,fill:string)=>{
      g.beginPath();g.arc(x(t),y(t),sz,0,Math.PI*2);
      g.fillStyle=fill;g.fill();g.lineWidth=3;g.strokeStyle='#123137';g.stroke();
    };
    dot(r.from,10,'#fff');
    dot(line.at(-1)!,7,'#34e5dc');
    if(r.obstructed!==undefined)dot(r.obstructed,9,'#e34824');
    g.restore();
  };
  return {name:key(job),el,plot};
}
