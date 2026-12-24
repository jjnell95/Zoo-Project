// The same words a family spoke in the park, with live links while
// their subjects are still here. Older remarks survive a departure.
import type { GuestComment, Ref } from '../core/types.ts';
import type { App } from './app.ts';
import { h, type Binds } from './dom.ts';
import { icon } from './icons.ts';
import { dayDate } from './text.ts';

export function comments(app: App, b: Binds, on: Ref['type'], read: () => GuestComment[] | undefined, empty: string) {
  const sim = app.sim(), by = sim.d.byId;
  return b.list(h('div', { class: 'said' }), () => read() ?? [], c => [c.guest, c.tick, c.animal, c.exhibit, c.text].join('|'), (get, bb) => {
    const q = get();
    function link(ref: Ref, name: () => string | undefined) {
      if (!ref.id || ref.type === on) return null;
      const target = h('button', { class: 'speaker', onclick: () => app.show(ref) },
        icon(ref.type === 'animal' ? 'paw' : ref.type === 'guest' ? 'person' : 'yard'), bb.text(h('span'), () => name() ?? ''));
      return bb.show(target, () => !!name());
    }
    const tag = on === 'guest' ? null : bb.show(h('b', null, q.name), () => !by.group(q.guest));
    return h('div', { class: 'bub quote b' + q.tone },
      h('p', null, q.text),
      h('div', { class: 'speakers' },
        link({ type: 'guest', id: q.guest }, () => by.group(q.guest)?.name), tag,
        link({ type: 'animal', id: q.animal }, () => by.animal(q.animal)?.name),
        link({ type: 'exhibit', id: q.exhibit }, () => by.exhibit(q.exhibit)?.name),
        h('span', { class: 'quote-date', title: dayDate(sim.state, q.tick) }, dayDate(sim.state, q.tick, true))),
    );
  }, empty);
}
