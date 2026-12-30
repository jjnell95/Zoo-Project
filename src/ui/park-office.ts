import { MAX_GUEST_LIMIT } from '../core/types.ts';
import { gateLimit, mostParties } from '../sim/admissions.ts';
import { cleanPaths } from '../sim/clean-paths.ts';
import type { VisitorReport } from '../sim/guest-report.ts';
import { ANGRY_PERCENT, ANGRY_MINIMUM, FULL_ENOUGH, STEADY_DAYS, growthStep, parkCheck, startGrowth, type Concern } from '../sim/park-office.ts';
import type { LeaveSheet } from './sheet-memory.ts';
import type { App } from './app.ts';
import { h, fill, type Child } from './dom.ts';
import type { GuestPage } from './guest-manager.ts';
import { icon, type IconId } from './icons.ts';
import { btn } from './parts.ts';
import { num, plural } from './text.ts';
import './park-office.css';

function nextGoal(n: number) {
  if (n < 500) return Math.min(500, Math.max(150, Math.ceil(n * 1.5 / 50) * 50));
  return [1000, 2000, 3500, 5000, 7500, 10000, 12500, 15000, MAX_GUEST_LIMIT]
    .find(goal => goal >= n * 1.34) ?? MAX_GUEST_LIMIT;
}

/** The desk is paused. Route actions through the same management sheets
 * the player uses by hand. No budget or staffing changes on opening. */
export function parkOffice(app: App, report: VisitorReport, status: HTMLElement, depart: LeaveSheet,
  show: (page: GuestPage, cans?: number[]) => void) {
  const s = app.sim(), st = s.state, d = parkCheck(s), plan = st.growth, limit = gateLimit(st);
  const trouble = d.holds[0], done = plan && plan.limit >= plan.target;
  const closeToFull = !!plan && d.here >= FULL_ENOUGH * plan.limit;
  const byHand = st.guestLimit ? num(st.guestLimit) : 'Unlimited';
  const first = plan?.target ?? nextGoal(d.here);
  const input = h('input', {id:'po-size',type:'number', min:1, max:MAX_GUEST_LIMIT, step:1, value:first,
    inputmode:'numeric', 'aria-label':'Guest target'});
  const explain = h('p', {class:'po-explain','aria-live':'polite'});
  const go = btn(plan ? 'Update target' : 'Grow gradually', () => start(input.valueAsNumber), {kind:'main',icon:'chart'});
  const preview = () => {
    const goal = input.valueAsNumber;
    go.disabled = !input.validity.valid || !input.value || goal === plan?.target;
    if (!input.validity.valid || !input.value) { explain.textContent = 'Choose a whole number from 1 to 20,000.'; return; }
    const initial = goal === plan?.target ? plan.limit : startGrowth(st,goal).limit;
    explain.textContent = initial < goal
      ? (plan && goal === plan.target ? 'Current limit ' : 'Start at ') + num(initial) + '. Add up to ' + num(Math.min(goal - initial, growthStep(initial))) +
        ' places after five steady days if at least 85% full.'
      : 'Keep the limit at ' + num(goal) + '. Everyone already inside can finish their visit.';
  };
  function start(target: number) {
    if (target !== 0 && go.disabled) return;
    const r = app.run({type:'growth',target}, 'click');
    if (!r.ok) { status.textContent = r.reason ?? 'Check the target.'; return; }
    show('office');
    status.textContent = target ? 'Plan saved. Resume play for guests to arrive.' : 'Manual settings restored.';
  }
  input.oninput = preview;
  input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (!go.disabled) start(input.valueAsNumber); } };
  preview();

  const stage = done ? 'Target limit set' : !plan ? 'Set a growth plan' : trouble ? 'Holding the limit'
    : !closeToFull ? 'Room to fill' : 'Growing gradually';
  const detail = done ? 'Families arrive as demand allows.' : plan && trouble ? trouble.reason :
    !plan ? 'Choose how many guests to welcome.' : !closeToFull ? 'Waiting for ' + num(Math.ceil(plan.limit * FULL_ENOUGH)) + ' guests.'
    : num(plan.steady) + ' of ' + STEADY_DAYS + ' steady days before the next increase.';
  const meter = h('div', {class:'po-meter','aria-hidden':'true'});
  const paint = () => {
    const max = input.validity.valid && input.valueAsNumber > 0 ? input.valueAsNumber : first;
    const pct = (n:number) => Math.min(100, 100*n/max) + '%';
    fill(meter, h('i',{style:'width:' + pct(d.here)}), plan && h('b',{style:'left:' + pct(plan.limit)}));
  };
  input.addEventListener('input',paint);
  paint();
  const next = nextGoal(first);
  const quiet = h('input',{type:'checkbox', 'aria-label':'Quiet news'});
  quiet.checked = app.prefs.quietNews;
  quiet.onchange = () => { app.prefs.quietNews = quiet.checked; app.prefsChanged(); };
  const target = h('section',{class:'po-admit'},
    h('div',{class:'po-head'},
      h('div',null,h('h3',null,icon('ticket'),'Attendance'), h('strong',null,num(d.here)),h('span',null,' on site')),
      h('div',{class:'po-gate'},h('span',null,'Gate limit'),h('b',null,limit ? num(limit) : 'Unlimited'))),
    meter,
    h('div',{class:'po-state'+(plan && trouble && !done?' po-hold':'')},
      icon(done?'flag':plan && trouble?'alert':plan?'calendar':'gate'),h('div',null,h('b',null,stage),h('span',null,detail))),
    btn('See staff workload',()=>{board.focus({preventScroll:true});board.scrollIntoView({block:'start'});},{icon:'down',kind:'quiet',cls:'po-jump'}),
    h('div', null,
      h('div',{class:'po-size'},h('label',{for:'po-size'}, 'Guest target'),
        plan && next > first && h('button',{class:'po-focus',onclick:()=>{
          input.value = String(next); preview(); paint(); go.focus();
        }},'Try '+num(next))),
      h('div',{class:'po-form'},input,go)),
    explain,
    h('p',{class:'po-note'},'Growth waits for healthy animals, safe fences, clean paths and happy guests. It also pauses if '+ANGRY_PERCENT+'% or more are angry ('+ANGRY_MINIMUM+' people minimum).'),
    h('label',{class:'tick po-quiet'},quiet, h('i',{'aria-hidden':'true'},icon('check')),
      h('span',null,'Quiet news'),h('small',null,'Keep warnings. Read routine news in Messages.')),
    h('div',{class:'po-links'},
      btn('Gate & tickets',()=>show('gate'),{icon:'gate',kind:'quiet'}),
      plan && btn('Stop growth',()=>start(0),{kind:'quiet',icon:'pause',title:'Restore the previous limit and crowd size'})),
    plan && h('small',null,'When stopped · ',byHand,' · ',st.crowd ?? 'usual',' crowd.'));

  const affected = (area: Concern) => d.holds.some(h => h.area === area);
  const list = (id:'problems'|'staff', filter?:string) => { depart(); app.list(id, filter); };
  function row(area: Concern, id: IconId, label: string, figure: Child, line: Child, link: string, click: () => void) {
    const issue = d.holds.find(x => x.area === area);
    const subject = area === 'care' && d.starving ? st.animals.find(a=>a.exhibit && a.hunger<10) : undefined;
    return h('div',{class:'po-row'+(issue?' po-alert':'')},
      h('span',{class:'po-symbol'},icon(id)),
      h('div',{class:'po-facts'},h('h4',null,label),h('strong',null,figure),h('span',null,line),
        subject ? h('button',{class:'po-focus',onclick:()=>{depart();app.show({type:'animal',id:subject.id});}},
          icon('crosshair'),subject.name+' is extremely hungry. Find animal') :
          issue && h('small',null,icon('alert'),issue.reason)),
      btn(link,click,{kind:'quiet'}));
  }
  const paths = cleanPaths(s, report);
  const waitingAngry=report.transit.lines.reduce((n,q)=>n+q.angry,0);
  const cans = btn('Plan trash cans', () => {
    const spots = paths.suggest(12);
    if (!spots.length) { status.textContent = 'No uncovered path has room for another can.'; return; }
    show('clean',spots);
    status.textContent = 'Review the numbered sites. Nothing is built until you choose Build.';
  }, {icon:'trash', title:'Preview up to 12 sites near food stands, crowds and litter'});
  cans.disabled = !report.paths.length || paths.installed.size >= report.paths.length;
  const care = () => { depart('report'); app.manageCare(); };
  const urgent = d.loose + d.broken + d.failing + d.weak;
  const board = h('section',{class:'po-board',tabindex:-1,'aria-label':'Staff workload'},
    h('div',{class:'po-heading'},h('h3',null,icon('person'),'On duty'),btn(plural(st.staff.length,'staff member'),()=>list('staff'),{kind:'quiet',icon:'right'})),
    row('care','paw','Animal care',
      plural(d.sick,'sick animal') + ' · ' + plural(d.dirty,'dirty exhibit'),
      num(d.feeding)+' feeding · '+num(d.cleaning)+' cleaning · '+num(d.treating)+' treating',
      'Care rounds',care),
    row('clean','trash','Paths & trash',
      plural(d.litter,'littered tile') + ' · ' + plural(d.full,'full can'),
      num(d.tidying)+' of '+num(d.maintenance)+' on cleanup · '+num(paths.covered.size)+' of '+num(report.paths.length)+' path tiles covered',
      'Cleanliness',()=>show('clean')),
    row('safety','wrench','Fence repairs',
      d.broken||d.failing ? num(d.broken)+' down · '+num(d.failing)+' at risk' :
        plural(d.repairs-d.early,'panel')+' due · '+num(d.early)+' preventive',
      num(d.mending)+' of '+num(d.maintenance)+' on repairs'+
        (d.broken||d.failing?' · '+num(d.repairs)+' panels in all':''),
      urgent ? 'Problems' : 'View crew',()=>urgent ? list('problems') : list('staff','groundskeeper')),
    row('services','crowd','Guest comfort',
      (d.mood===null?'No rating yet':d.mood+'/100 mood')+' · '+num(report.transit.waiting)+' for transit · '+num(report.serviceWaiting)+' at counters',
      d.upset?num(d.upset)+' angry · '+num(waitingAngry)+' of them waiting for transit':
        num(st.guests.length)+' of '+num(mostParties(st))+' groups on site',
      'Guest mood',()=>show('mood')),
    h('div',{class:'po-actions'},
      !st.planning && btn('Live map',()=>{depart('map');app.livePark();},{icon:'map',kind:'main',title:'Run the zoo in a top-down view (Shift + U)'}),
      btn('Staff coverage',()=>show('coverage'),{icon:'person'}),cans,btn('Guest routes',()=>show('reach'),{icon:'signpost'}),btn('Garden walk',()=>show('garden'),{icon:'leaf'}),btn('Guest trails',()=>show('trails'),{icon:'signpost'}),
      affected('gate') ? btn('Open gate settings',()=>show('gate'),{icon:'gate'}) :
        btn('Events',()=>show('events'),{icon:'calendar'})));
  return h('div',{class:'po'},target,board);
}
