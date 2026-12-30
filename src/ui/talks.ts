import { BROWSE_REASONS,BROWSE_PORTION,BROWSE_GROUPS,BROWSE_REST } from '../core/browse-deck.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { deckSite } from '../sim/browse-deck.ts';
import type { Building } from '../core/types.ts';
import { LEAD, nearestExhibit } from '../sim/feedings.ts';
import type { App } from './app.ts';
import { h, type Binds, segmented } from './dom.ts';
import { btn, refLink, row, section } from './parts.ts';
import { dayDate, num } from './text.ts';

/** Read the site even when the player has paused to lay paths or move a talk. */
export function feedingPanel(app: App, b: Binds, B: () => Building) {
  const sim = app.sim(), st = sim.state;
  let tick = -1, edits = -1, site = 0;
  const location = () => {
    if (tick !== st.tick || edits !== sim.edits) {
      tick = st.tick;
      edits = sim.edits;
      site = nearestExhibit(sim, B());
    }
    return sim.d.byId.exhibit(site);
  };
  const schedule = () => B().feeding;
  const team = () => st.staff.filter(p => p.role === 'educator' && (!p.assigned.length || p.assigned.includes(location()?.id ?? 0)));
  const guide = () => sim.d.byId.staff(schedule()?.guide ?? 0);
  const status = () => {
    if (!B().open) return 'Closed';
    if (!location()) return B().feeding?.deck?'Check deck access':'Needs a viewing path';
    if (!team().length) return 'Needs a tour guide';
    const f = schedule();
    if (f?.until && f.until > st.tick) return 'In progress';
    const next = f && f.next >= st.tick ? f.next : st.tick + LEAD;
    return dayDate(st, next, true);
  };
  const deck=()=>schedule()?.deck;
  const nextAnimal=()=>sim.d.byId.animal(schedule()?.animal??0);
  const current=()=>{
    const d=deck();
    return !d?'':d.phase==='offering'?'Offering the branch':d.phase==='eating'?'Eating at the rail':
      d.phase==='coming'?'Approaching the rail':d.phase==='talk'?'Diet talk only':guide()?'Boarding':'Waiting for guide';
  };
  const explain=()=>{
    const site=deckSite(sim,B()),d=deck();
    if(site.issue)return site.issue;
    if(!d)return 'The rail fits here. One adult in the first group can offer a branch if a giraffe approaches.';
    if(site.room!.food<BROWSE_PORTION&&d.phase!=='eating')return 'Waiting for a zookeeper to restock the exhibit. The guide can still give a talk.';
    if(d.last&&(d.phase==='waiting'&&!guide()||d.phase==='talk'||d.phase==='eating'))return BROWSE_REASONS[d.last];
    return 'Two groups per talk. One adult offers a branch. Giraffes can choose to stay away.';
  };
  const edit=(mode:'open'|'talk'|'cancel')=>{
    const result=app.run({type:'browseDeck',mode,building:B().id},'click');
    if(result.ok)b.update();
  };
  const change=btn('Giraffe browse deck',()=>edit('open'),{icon:'food',kind:'main'});
  const normal=btn('Ordinary talk',()=>edit('talk'),{icon:'person'});
  const waiting=()=>!schedule()?.guide&&!schedule()?.until;
  b.add(()=>{change.disabled=!waiting()||!!deckSite(sim,B()).issue;normal.disabled=!waiting();});
  return section('Feeding talks',
    h('div', { class: 'facts2' },
      row(b, 'Next talk', status),
      h('div',{class:'talk-team'},b.show(refLink(app, () => ({ type: 'exhibit', id: site }), b.text(h('span'), () => location()?.name ?? '')), () => !!location()),
      b.show(refLink(app, () => ({ type: 'staff', id: guide()!.id }), b.text(h('span'), () => guide()?.name ?? '')), () => !!guide())),
      row(b, 'Talks given', () => num(schedule()?.sessions ?? 0))),
    b.show(h('p', { class: 'note' }, 'Connect the door to the entrance and a view of the animals within five path tiles.'), () => !deck()&&!location()),
    h('div',{class:'deck-card'},
      b.text(h('b'),()=>deck()?'Giraffe browse deck':'Supervised feeding'),
      b.show(h('div',{class:'facts2'},row(b,'Session',current),
        row(b,'Groups',()=> (deck()?.queue.length??0)+' / '+BROWSE_GROUPS),
        b.show(refLink(app,()=>({type:'animal',id:nextAnimal()!.id}),
          b.text(h('span'),()=>nextAnimal()?.name??'')),()=>!!nextAnimal()),
        row(b,'Branches taken',()=>num(deck()?.total??0)),
        row(b,'Talk only',()=>num(deck()?.refused??0)),
        row(b,'Canceled',()=>num(deck()?.canceled??0))),()=>!!deck()),
      b.text(h('small',{role:'status'}),explain),
      h('small',null,'Included in admission · '+BROWSE_PORTION+' meal per branch · '+(BROWSE_REST/TICKS_PER_DAY)+' days per giraffe'),
      b.show(change,()=>!deck()),
      b.show(normal,()=>!!deck()&&waiting()),
      b.show(btn('Cancel session',()=>edit('cancel'),{kind:'warn',icon:'close'}),()=>!!deck()&&!waiting()&&deck()!.phase!=='eating')),
    b.show(h('div', { class: 'btns' }, btn('Hire a tour guide', () => app.dock('staff', 'h:educator'), { icon: 'person' })), () => !!location() && !team().length),
    btn('Events calendar',()=>app.manageGuests('events',undefined,B().id),{icon:'calendar'}),
    segmented(b, 'Time between talks', ([7, 14, 30] as const).map(v => ({ v, text: v + ' days' })),
      () => schedule()?.days ?? 14, days => { app.run({ type: 'talkInterval', building: B().id, days }, 'click'); b.update(); }));
}
