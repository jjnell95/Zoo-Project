// Choosing the award on a trophy, while it is in hand and once it stands. A list of the browser's own, so that it works with keys and thumbs alike.
import { AWARD_GROUPS, metalOf } from '../content/awards.ts';
import type { Building } from '../core/types.ts';
import { awardOn, awardsWon, isTrophy, trophyFor } from '../sim/trophies.ts';
import type { App } from './app.ts';
import { h, type Binds } from './dom.ts';
import { section } from './parts.ts';
import { dayDate } from './text.ts';

/** `but` is the trophy the choice is for: what the others show cannot be chosen again. */
export function awardPicker(app: App, b: Binds, get: () => string | undefined, set: (id: string | null) => void, but?: number): HTMLElement {
  const S = () => app.sim().state, taken = (id: string) => !!trophyFor(S(), id, but);
  return b.swap(h('div', { class: 'award-pick' }), () => awardsWon(S()).map(a => a.id + (taken(a.id) ? '!' : '')).join(), bb => {
    const all = awardsWon(S()), pick = h('select', { 'aria-label': 'Award on the trophy', onchange: () => set(pick.value || null) }, h('option', { value: '' }, 'No award'),
      AWARD_GROUPS.map(g => { const l = all.filter(a => a.group === g.id); return l.length ? h('optgroup', { label: `${g.name}, ${metalOf(l[0].id)}` }, l.map(a => h('option', { value: a.id, disabled: taken(a.id) }, taken(a.id) ? `${a.name} (on show)` : a.name))) : null; }));
    bb.add(() => { const v = get() ?? ''; if (pick.value !== v) pick.value = v; });
    return [pick];
  });
}
/** The award on a trophy that stands in the zoo. */
export function trophyPanel(app: App, b: Binds, B: () => Building): HTMLElement | null {
  if (!isTrophy(B().def)) return null; const id = B().id, S = () => app.sim().state, on = () => awardOn(S(), B());
  return section('Award on show', awardPicker(app, b, () => on()?.award.id, award => app.run({ type: 'showAward', building: id, award }, 'click'), id),
    b.text(h('p', { class: 'note' }), () => { const q = on(); return q ? `${q.award.text} Won on ${dayDate(S(), q.tick)}.` : 'The plaque is blank. Choose one of the awards you have won.'; }));
}
