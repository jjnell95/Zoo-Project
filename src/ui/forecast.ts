import type { App } from './app.ts';
import { type Binds, h } from './dom.ts';
import { icon } from './icons.ts';
import { btn } from './parts.ts';
import { dayDate } from './text.ts';
import { SPELL, type Weather, weather } from '../sim/weather.ts';
import { stations } from '../sim/feedings.ts';

export const SKY: Record<Weather, string> = {
  clear: 'Sunny', rain: 'Showers', hot: 'Hot', cloudy: 'Cloudy', snow: 'Snow',
};
const guide: Record<Weather, string> = {
  clear: 'A fine day for an outdoor ride. Families with children enjoy the bumblebee flight.',
  hot: 'Guests get thirsty faster in the heat. Put drinks and a safari hat stall along a busy path.',
  rain: 'Guests tire faster in the rain. They can buy an umbrella and eat under a covered pavilion.',
  snow: 'Guests prefer a meal indoors or a table under cover. Hot drinks are popular in winter.',
  cloudy: 'Mild weather for a walk. A picnic table near a food stand gives families a place to eat.',
};
export function forecast(app: App, b: Binds) {
  const sim = app.sim(), st = sim.state;
  const next = () => stations(sim).filter(x => x.open && x.feeding?.exhibit)
    .sort((a, b) => a.feeding!.next - b.feeding!.next)[0];
  return h('div', { class: 'paper outlook' },
    [0, 1, 2, 3].map(i => {
      const sky = () => weather(st, i);
      return h('div', { class: 'sky-row' },
        b.swap(h('i'), sky, () => icon(sky())),
        b.text(h('span'), () => dayDate(st, i === 0 ? st.tick : (Math.floor(st.tick / SPELL) + i) * SPELL, true)),
        b.text(h('b'), () => SKY[sky()]));
    }),
    b.text(h('p', { class: 'note' }), () => guide[weather(st)]),
    b.show(h('div', { class: 'btns' }, btn(b.text(h('span'), () => {
      const f = next()?.feeding;
      return f ? f.until ? 'Feeding talk in progress' : 'Feeding talk on ' + dayDate(st, f.next, true) : '';
    }), () => { const x = next(); if (x) app.show({ type: 'building', id: x.id }); }, { icon: 'calendar' })), () => !!next()));
}
