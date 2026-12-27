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
    if (!location()) return 'Needs a viewing path';
    if (!team().length) return 'Needs a tour guide';
    const f = schedule();
    if (f?.until && f.until > st.tick) return 'In progress';
    const next = f && f.next >= st.tick ? f.next : st.tick + LEAD;
    return dayDate(st, next, true);
  };
  return section('Feeding talks',
    h('div', { class: 'facts2' },
      row(b, 'Next talk', status),
      b.show(refLink(app, () => ({ type: 'exhibit', id: site }), b.text(h('span'), () => location()?.name ?? '')), () => !!location()),
      b.show(refLink(app, () => ({ type: 'staff', id: guide()!.id }), b.text(h('span'), () => guide()?.name ?? '')), () => !!guide()),
      row(b, 'Talks given', () => num(schedule()?.sessions ?? 0))),
    b.show(h('p', { class: 'note' }, 'Connect the door to the entrance and a view of the animals within five path tiles.'), () => !location()),
    b.show(h('div', { class: 'btns' }, btn('Hire a tour guide', () => app.dock('staff', 'h:educator'), { icon: 'person' })), () => !!location() && !team().length),
    btn('Events calendar',()=>app.manageGuests('events',undefined,B().id),{icon:'calendar'}),
    segmented(b, 'Time between talks', ([7, 14, 30] as const).map(v => ({ v, text: v + ' days' })),
      () => schedule()?.days ?? 14, days => { app.run({ type: 'talkInterval', building: B().id, days }, 'click'); b.update(); }));
}
