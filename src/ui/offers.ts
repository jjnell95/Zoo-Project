// Offers and requests from other zoos and people in town. They come as ordinary messages, with a picture, a sentence or two, and two buttons.
import type { Exhibit, Letter, Sim } from '../core/types.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { LETTERS, type LetterText } from '../content/letters.ts';
import type { App } from './app.ts';
import { h, Binds } from './dom.ts';
import { icon } from './icons.ts';
import { btn } from './parts.ts';
import { dayDate, plural } from './text.ts';

/** "Pat Lee, Riverside Zoo" comes apart into who and where. */
export function sender(from: string): [name: string, rest: string] { const i = from.indexOf(', '); return i < 0 ? [from, ''] : [from.slice(0, i), from.slice(i + 2)]; }
const daysTo = (sim: Sim, tick: number) => Math.max(0, Math.ceil((tick - sim.state.tick) / TICKS_PER_DAY));
export const daysLeft = (sim: Sim, tick: number) => { const d = daysTo(sim, tick); return d ? `${plural(d, 'day')} left` : 'Last day'; };
/** An offer of an animal that was taken before there was an exhibit for it. It comes once there is one. */
export const isHeld = (l: Letter) => { const words = (LETTERS as Record<string, LetterText | undefined>)[l.kind]; return !!l.task && !!words && !words.task; };
/** The exhibit a sentence names, so that it can be looked at. The longest name wins: "Exhibit 1" is not "Exhibit 12". */
export const exhibitNamed = (sim: Sim, text: string): Exhibit | undefined => sim.state.exhibits.filter(e => { const i = text.indexOf(e.name); return i >= 0 && !/[\w-]/.test(text[i + e.name.length] ?? ''); }).sort((a, b) => b.name.length - a.name.length)[0];
/** What became of it, in a word or two. */
export const outcomeOf = (l: Letter): string => l.state === 'open' ? 'Waiting for your answer' : isHeld(l) && (l.state === 'taken' || l.state === 'done' || l.state === 'failed') ? { taken: 'Waiting for an exhibit', done: 'Arrived', failed: 'Went to another zoo' }[l.state] : l.state === 'taken' ? 'Accepted' : l.state === 'done' ? (l.task ? 'Done!' : 'Accepted') : l.state === 'failed' ? 'Not done in time' : l.state === 'declined' ? 'You said no thanks' : 'Too late';
const SOON = 7;
/** Offers that want an answer, then what was promised, the most pressing first. */
export const pending = (sim: Sim): Letter[] => (sim.state.letters ?? []).filter(l => l.state === 'open' || l.state === 'taken').sort((a, b) => Number(a.state === 'taken') - Number(b.state === 'taken') || (a.task?.due ?? a.expires) - (b.task?.due ?? b.expires) || a.id - b.id);

const alive = (sim: Sim, l: Letter) => { const r = l.ref, d = sim.d.byId; return !r || !!(r.type === 'animal' ? d.animal(r.id) : r.type === 'exhibit' ? d.exhibit(r.id) : r.type === 'building' ? d.building(r.id) : r.type === 'guest' ? d.group(r.id) : d.staff(r.id)); };
/** One offer in the list of messages. It stays there with its bar until it is done. */
export function offerCard(app: App, get: () => Letter, b: Binds): HTMLElement {
  const sim = app.sim(), l0 = get(), [name, rest] = sender(l0.from), answer = (accept: boolean) => { const o = app.run({ type: 'answerLetter', id: l0.id, accept }, accept ? 'good' : 'close'); if (o.ok) b.update(); };
  return h('article', { class: 'offer' }, h('header', null, icon('gift'), h('div', null, h('b', null, l0.title), h('small', null, rest ? `${name}, ${rest}` : name))), h('p', null, l0.body),
    b.swap(h('div', { class: 'offer-x' }), () => { const l = get(); return `${l.state}|${l.gain}|${l.task?.label ?? ''}`; }, bb => {
      const l = get(); if (l.state === 'open') {
        const can = () => sim.preview({ type: 'answerLetter', id: l.id, accept: true }), yes = bb.attr(btn('Accept', () => answer(true), { kind: 'main', icon: 'check' }), 'aria-disabled', () => String(!can().ok));
        return [h('p', { class: 'offer-gain' }, l.gain), bb.show(bb.text(h('p', { class: 'offer-note' }), () => can().reason ?? ''), () => !!can().reason), h('div', { class: 'btns' }, yes, btn('No thanks', () => answer(false)), place(app, l)), bb.text(h('small', { class: 'offer-until' }), () => `Answer by ${dayDate(sim.state, get().expires, true)}.`)];
      }
      return [l.task && h('p', { class: 'offer-gain' }, l.task.label.replace(/[.]?$/, '.')), l.state === 'taken' && l.task ? h('div', { class: 'offer-bar' }, h('span', { class: 'gauge' }, bb.css(h('i', { class: 'm-good' }), 'width', () => `${Math.round((get().task?.progress ?? 0) * 100)}%`)), bb.cls(bb.text(h('small'), () => daysLeft(sim, get().task?.due ?? 0)), 'warn', () => daysTo(sim, get().task?.due ?? 0) <= SOON)) : null,
        l.state === 'taken' ? h('div', { class: 'btns' }, isHeld(l) && btn('Build an exhibit', () => app.dock('barriers'), { icon: 'wall' }), place(app, l)) : h('small', { class: 'offer-until' }, outcomeOf(l))];
    }));
}
const place = (app: App, l: Letter) => (l.ref || l.at) && alive(app.sim(), l) ? btn('Show me', () => { if (l.ref) app.show(l.ref); else app.go(l.at!.x, l.at!.y); }, { icon: 'crosshair' }) : null;
