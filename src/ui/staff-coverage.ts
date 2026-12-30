import type { Staff } from '../core/types.ts';
import { teamLoad,watchedJobs } from '../core/work-log.ts';
import { postRoles, reliefPlan, type PostRole } from '../sim/relief-posts.ts';
import type { VisitorReport } from '../sim/guest-report.ts';
import { parkCheck } from '../sim/park-office.ts';
import { clamp } from '../core/grid.ts';
import type { App } from './app.ts';
import type { GuestMemory, LeaveSheet } from './sheet-memory.ts';
import type { OpenReport } from './guest-mood.ts';
import { h,fill } from './dom.ts';
import { btn,iconBtn } from './parts.ts';
import { guestMap } from './guest-map.ts';
import { taskWord,num,plural,teamLoadSays } from './text.ts';
import './staff-coverage.css';

const titles:Record<PostRole,string>={keeper:'Zookeepers',vet:'Vets',aquarist:'Marine care',groundskeeper:'Maintenance'};
const jobs:Record<string,string>={sweep:'Sweeps',empty:'Bins emptied',repair:'Repairs',feed:'Feedings',clean:'Cleanings',
  filter:'Filters',dive:'Dives',heal:'Treatments',capture:'Captures'};
const fillColor={busy:'#69d6ff',standby:'#aafb88',post:'#ffcf64'};

export function staffCoverage(app:App,depart:LeaveSheet,r:VisitorReport,status:HTMLElement,open:OpenReport,m:GuestMemory){
  const s=app.sim(),st=s.state,w=st.world;
  const plans=postRoles.map(role=>reliefPlan(s,role)), memory=m.spot.crew;
  let role=memory?.role??'groundskeeper',id=memory?.id,last=memory?.last??false;
  m.page=()=>{m.spot.crew={role,id,last};};
  const index=parkCheck(s);
  const map=guestMap(s,{paths:r.paths},()=>{});
  const post=h('div',{class:'gm-detail sc-post'});
  const tabs=h('div',{class:'sc-teams',role:'group','aria-label':'Choose a team'});
  const card=h('div',{class:'gm-detail sc-card'});
  const member=h('div',{class:'sc-member'});
  const tile=(p:Staff)=>clamp(Math.floor(p.y),0,w.h-1)*w.w+clamp(Math.floor(p.x),0,w.w-1);
  const active=(p:Staff)=>p.task.type!=='none'&&p.task.type!=='patrol';
  const spot=(p:Staff)=>p.patrol?'On a patrol':p.assigned.length?plural(p.assigned.length,'assignment'):'Roaming';
  const count=plans.reduce((n,t)=>n+t.free.length,0);
  const legend=h('div',{class:'gm-key'},Object.entries({busy:'On a call',standby:'Available',post:'Standby post'}).map(([k,label])=>
    h('span',null,h('i',{style:'--swatch:'+fillColor[k as keyof typeof fillColor],class:k==='post'?'square':'circle'}),label)));
  function settings(){
    const enabled=!!st.reliefPosts;
    const switcher=btn(enabled?'Turn off':'Turn on',()=>{
      const outcome=app.run({type:'reliefPosts',enabled:!enabled},'click');
      if(!outcome.ok){status.textContent=outcome.reason??'Check the current park.';return;}
      settings();post.querySelector('button')?.focus({preventScroll:true});
      status.textContent=enabled?'Roaming staff will resume their usual walks.':'Staff will spread out as they finish their calls.';
    },{kind:enabled?undefined:'main',icon:enabled?'check':'person'});
    switcher.setAttribute('aria-label',enabled?'Turn off standby posts':'Turn on standby posts');
    switcher.setAttribute('aria-pressed',String(enabled));
    fill(post,h('div',{class:'gm-at'},h('b',null,'Standby posts · ',enabled?'On':'Off'),switcher),
      h('small',null,'Spread ',num(count),' roaming staff across paths and service gates between calls. All four teams can still respond anywhere. Keeps your assignments and patrols. No extra wages.'));
  }
  function render(){
    const {team,free,posts}=plans.find(plan=>plan.role===role)!;
    const sorted=team.slice().sort((a,b)=>Number(active(b))-Number(active(a))||b.path.length-a.path.length||a.id-b.id);
    const p=team.find(q=>q.id===id)??sorted[0];
    id=p?.id;
    fill(tabs,plans.map(plan=>h('button',{'aria-pressed':String(role===plan.role),onclick:()=>{
      role=plan.role;id=undefined;render();tabs.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true});
    }},h('b',null,titles[plan.role]),h('small',null,num(plan.team.length),' · ',num(plan.team.filter(active).length),' busy'))));
    const change=(q:Staff)=>{id=q.id;render();member.querySelector('select')?.focus({preventScroll:true});};
    const pins=new Map(sorted.map(q=>[tile(q),q]));
    map.overlay({
      label:'Staff coverage. Choose a person on the map or use the list below. Gold squares show suggested waiting posts.',
      color:()=>'#f2dcc2',markers:[...pins.keys()],
      plot:{hide:new Set(),pick:t=>{const q=pins.get(t);if(q)change(q);},title:t=>{
        const q=pins.get(t);return q?q.name+' · '+taskWord(q):'';
      }},
      draw(g,x,y,k){
        g.save();
        const radius=clamp(k*.42,9,13);
        if(p&&p.path.length){
          g.lineCap=g.lineJoin='round';g.beginPath();g.moveTo(x(tile(p)),y(tile(p)));
          for(const t of p.path)g.lineTo(x(t),y(t));
          g.lineWidth=9;g.strokeStyle='#13372b';g.stroke();g.lineWidth=5;g.strokeStyle='#fcffbc';g.stroke();
        }
        g.strokeStyle='#153633';g.lineWidth=4;
        for(const {tile:t} of posts){
          const a=radius+4;
          g.fillStyle=fillColor.post;
          g.fillRect(x(t)-a,y(t)-a,2*a,2*a);g.strokeRect(x(t)-a,y(t)-a,2*a,2*a);
        }
        for(const [t,q] of pins){
          g.fillStyle=active(q)?fillColor.busy:fillColor.standby;
          g.beginPath();g.arc(x(t),y(t),radius,0,Math.PI*2);g.fill();g.stroke();
        }
        g.restore();
      }
    },p?tile(p):-1);
    if(p){
      const select=h('select',{'aria-label':'Follow staff'},sorted.map(q=>
        h('option',{value:q.id},q.name+' · '+taskWord(q))));
      select.value=String(id);select.onchange=()=>change(team.find(q=>q.id===+select.value)!);
      fill(member,h('div',{class:'gr-switch'},select,iconBtn('crosshair','Find staff in zoo',()=>{depart();app.show({type:'staff',id:p.id});})),
        h('small',null,spot(p),' · ',p.path.length?plural(p.path.length,'step')+' to go · ':'',plural(p.done,'job'),' completed'));
    }else fill(member,h('p',null,'Hire staff for this team to see their calls and routes.'));
    const period=h('select',{'aria-label':'Work log period'},h('option',{value:'month'},'This month'),h('option',{value:'last'},'Last month'));
    period.value=last?'last':'month';
    period.onchange=()=>{last=period.value==='last';render();card.querySelector('select')?.focus({preventScroll:true});};
    const work=st.workLog?.[last?'last':'month']?.[role],load=teamLoad(st,role,last);
    const records=watchedJobs[role].map(job=>{
      const entry=work?.[job],n=team.filter(q=>q.task.type===job&&!q.dive?.served).length;
      const ratio=entry&&entry.walk+entry.work?Math.round(100*entry.walk/(entry.walk+entry.work))+'%':'—';
      return h('tr',null,h('th',{scope:'row'},jobs[job]),h('td',null,num(n)),h('td',null,num(entry?.done??0)),h('td',null,ratio));
    });
    const help=role==='groundskeeper'?plural(index.litter,'littered tile')+' · '+num(index.full)+' full bins · '+num(index.repairs)+' repairs due':
      role==='vet'?plural(index.sick,'sick animal')+' · '+num(index.waiting)+' waiting for a vet':
      role==='aquarist'?plural(index.water,'tank')+' with poor water':
      num(index.hungry)+' exhibits with hungry animals · '+num(index.dirty)+' due for cleaning';
    fill(card,h('div',{class:'gm-at'},h('b',null,'Work log'),period),
      h('div',{class:'gm-line'},h('span',null,num(free.length)+' roaming'),h('strong',null,plural(posts.length,'post'))),
      h('table',null,h('thead',null,h('tr',null,['Job','Now','Done','Travel'].map(label=>h('th',{scope:'col'},label)))),h('tbody',null,records)),
      h('small',null,'Now shows current calls. Done counts completed jobs. Travel is the share of time on a call spent walking.'),
      !work&&h('small',null,'Recording begins when you resume play.'),
      load&&h('p',{class:'sc-load '+load.load},teamLoadSays(load,last)),
      h('p',null,help),h('div',{class:'gm-acts'},
        role==='groundskeeper'?btn('Cleanup map',()=>open('clean'),{icon:'trash'}):
          btn('Care rounds',()=>{depart('report');app.manageCare(p?.assigned[0]);},{icon:'paw'}),
        btn('Staff list',()=>{depart();app.list('staff',role);},{icon:'person'})));
  }
  settings();render();
  return h('div',{class:'gm-plan sc-desk'},h('div',{class:'gm-figure'},
      h('div',{class:'gm-at'},h('b',null,'Staff coverage'),btn('Park office',()=>open('office'),{icon:'chart',kind:'quiet'})),
      map.el,legend,member),h('div',{class:'gm-side'},post,tabs,card));
}
