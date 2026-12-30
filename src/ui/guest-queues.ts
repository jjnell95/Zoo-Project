import { TICKS_PER_SEC } from '../core/types.ts';
import { TRANSIT, lineUpkeep } from '../core/transport.ts';
import type { VisitorReport } from '../sim/guest-report.ts';
import type { App } from './app.ts';
import type { LeaveSheet } from './sheet-memory.ts';
import type { OpenReport } from './guest-mood.ts';
import { h, fill } from './dom.ts';
import { icon } from './icons.ts';
import { btn } from './parts.ts';
import { money, num, plural } from './text.ts';
import './guest-queues.css';

const elapsed=(ticks:number)=>Math.ceil(ticks/TICKS_PER_SEC)+' s';

export function guestQueues(app:App,depart:LeaveSheet,r:VisitorReport,status:HTMLElement,
  open:OpenReport,refresh:()=>VisitorReport){
  const s=app.sim(),w=s.state.world;
  const el=h('div',{class:'gq-queues'});
  let pending=0,undoAt=-1;
  function render(){
    const {transit,serviceWaiting,doors}=r;
    const rows=doors.filter(q=>q.waiting||q.busy).sort((a,b)=>b.waiting-a.waiting||b.wait-a.wait||b.due-a.due);
    const undo=undoAt===s.edits&&s.canUndo()&&app.tools.undoing()==='the transport change'&&
      btn('Undo timetable',()=>{
        if(!app.tools.undo())return;
        r=refresh();pending=0;render();status.textContent='Previous timetable and journeys restored.';
      },{icon:'undo'});
    const lines=transit.lines.map(q=>{
      const {line,cars,next}=q;
      const review=btn('Review line',()=>{depart();app.transport(line.id);},{icon:'map'});
      const platforms=q.stops.filter(stop=>stop.groups);
      const quote={type:'transport' as const,id:line.id,plan:q.extra};
      const more=line.open&&next>cars;
      const change=()=>{
        const result=app.run(quote,'click');
        if(!result.ok){status.textContent=result.reason??'Check this line.';return;}
        pending=0;undoAt=s.edits;r=refresh();render();
        status.textContent=line.name+' now has '+num(next)+' vehicles. Resume to let groups board again.';
      };
      const button=more&&btn('More departures',()=>{
        pending=line.id;status.textContent='';render();
        el.querySelector<HTMLButtonElement>('.gq-check .btn-main')?.focus();
      },{icon:'plus'});
      const oldCost=lineUpkeep(w,line);
      return h('section',{class:'gm-detail gq-line'},
        h('div',{class:'gm-at'},h('h3',null,line.name),h('strong',null,line.open?num(q.waiting)+' waiting':'Closed')),
        h('small',null,TRANSIT[line.kind].name+' · '+plural(cars,'vehicle')+' · '+money(oldCost)+'/month'),
        h('div',{class:'gq-metrics'},h('span',null,num(q.aboard)+' aboard'),h('span',null,num(q.angry)+' angry in line'),
          !!q.waiting&&h('span',null,'Longest wait '+elapsed(q.wait))),
        !!platforms.length&&h('details',{open:true},h('summary',null,plural(q.groups,'group')+' on platforms'),
          platforms.map(p=>h('div',{class:'gm-line'},h('span',null,p.stop.name),h('strong',null,num(p.guests)+' · '+elapsed(p.wait))))),
        h('div',{class:'gm-acts'},review,pending!==line.id&&button),
        pending===line.id&&h('div',{class:'gq-check'},h('b',null,'Frequent service · '+cars+' → '+next+' vehicles'),
          h('p',null,money(q.cost)+' more per month. Restarting puts '+num(q.aboard)+' riders back on their platforms and resets waits. This does not shorten the route.'),
          h('div',{class:'gm-acts'},btn('Start frequent service',change,{kind:'main'}),
            btn('Cancel',()=>{pending=0;render();}))));
    });
    fill(el,h('div',{class:'gq-head'},h('b',null,icon('crowd'),'Guest queues · '+num(r.waiting)),
      h('div',{class:'gm-acts'},undo,btn('Guest mood',()=>open('mood'),{icon:'heart'}),
        btn('Guest routes',()=>open('reach'),{icon:'signpost'}))),
      h('p',null,'Counts include guests heading home. Groups can represent several families. Times show the longest current wait at 1×, not the next departure.'),
      h('div',{class:'gq-columns'},
        h('div',{class:'gm-side'},h('h3',null,'Transit · '+num(transit.waiting)+' waiting'),
          lines.length?lines:h('p',null,'No transport lines in this park.'),
          !!lines.length&&h('small',null,'When a queue is long, groups can take a faster walking route. Connect distant stops by path to give them that choice.')),
        h('div',{class:'gm-side'},h('h3',null,'Facilities · '+num(serviceWaiting)+' waiting'),
          h('div',{class:'gm-detail'},h('div',{class:'gm-acts'},
            btn('All facilities',()=>open('facilities'),{icon:'house'}),
            btn('Service map',()=>open('map'),{icon:'map'}),
            btn('Picnic tables',()=>open('picnic'),{icon:'food'})),
            h('p',null,'Full includes places reserved by groups on their way. People already inside or still walking do not count as waiting.'),
            !rows.length?h('small',null,'No queues or full facilities.'):
              h('div',{class:'gm-list'},rows.slice(0,12).map(q=>{
                const b=q.service.b;
                return h('button',{onclick:()=>open('facilities',b.id)},
                  h('span',null,h('b',null,q.service.def.name),h('small',null,[b.x+1,b.y+1].join(', ')+' · '+num(q.coming)+' on the way')),
                  h('strong',null,q.waiting?num(q.waiting)+' · '+elapsed(q.wait):'Full'),icon('right'));
              })),
            rows.length>12&&h('small',null,'Showing the first 12 of '+num(rows.length)+'. All facilities has the full list.')))));
  }
  render();return el;
}
