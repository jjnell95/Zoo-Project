// The post: envelopes that wait under the goals, the letter inside, the promises made in answer, and what became of the rest.
import type { Exhibit, Letter, Outcome, Sim } from '../core/types.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { LETTERS, type LetterText } from '../content/letters.ts';
import type { App } from './app.ts';
import type { Dialogs } from './dialogs.ts';
import { h, Binds } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { btn } from './parts.ts';
import { dayDate, plural } from './text.ts';

/** How a sender's paper looks. `firm` is printed letterhead, `note` is a sheet from a pad. */
interface Paper { ic: IconId; hue: 'lagoon' | 'moss' | 'clay' | 'plum' | 'rose'; kind: 'firm' | 'note' }
const paper = (ic: IconId, hue: Paper['hue'], kind: Paper['kind'] = 'firm'): Paper => ({ ic, hue, kind });
const PAPERS: Record<string, Paper> = {
  farm_sale: paper('crate', 'clay'), old_camel: paper('star', 'clay', 'note'), game_warden: paper('leaf', 'moss'), rival_swap: paper('paw', 'plum'), no_papers: paper('truck', 'clay'), feed_surplus: paper('crate', 'moss'), garden_crate: paper('tree', 'moss'), fort_panels: paper('wall', 'clay'),
  picnics: paper('food', 'rose', 'note'), bus_stop: paper('truck', 'lagoon'), department_store: paper('house', 'rose'), peanut_vendor: paper('coin', 'clay', 'note'), retired_foreman: paper('wrench', 'lagoon', 'note'),
  first_picture: paper('book', 'plum'), film_club: paper('eye', 'clay'), pacing_study: paper('pencil', 'lagoon', 'note'), one_side: paper('yard', 'plum'), frightened_child: paper('heart', 'rose', 'note'), hiding_place: paper('leaf', 'moss', 'note'), viewing_blind: paper('eye', 'moss'),
  school_bird: paper('book', 'lagoon'), reading_list: paper('book', 'clay'), calm_yard: paper('cross', 'plum', 'note'), learning: paper('chart', 'lagoon'), two_benches: paper('calendar', 'clay', 'note'), litter: paper('bin', 'plum', 'note'), worth_the_gas: paper('map', 'plum'), new_blood: paper('family', 'lagoon'), cheap_month: paper('ticket', 'clay'),
};
export const paperOf = (l: Letter): Paper => PAPERS[l.kind] ?? paper('mail', 'lagoon');
/** "Gus Pomeroy, retired circus hand" comes apart into who and what. */
export function sender(from: string): [name: string, rest: string] { const i = from.indexOf(', '); return i < 0 ? [from, ''] : [from.slice(0, i), from.slice(i + 2)]; }
const daysTo = (sim: Sim, tick: number) => Math.max(0, Math.ceil((tick - sim.state.tick) / TICKS_PER_DAY));
export const daysLeft = (sim: Sim, tick: number) => { const d = daysTo(sim, tick); return d ? `${plural(d, 'day')} left` : 'Last day'; };
/** An offer of an animal that was taken before there was a yard for it. It is on its way once there is one. */
export const isHeld = (l: Letter) => { const words = (LETTERS as Record<string, LetterText | undefined>)[l.kind]; return !!l.task && !!words && !words.task; };
/** The yard a sentence names, so that it can be looked at. The longest name wins: "Yard 1" is not "Yard 12". */
export const yardNamed = (sim: Sim, text: string): Exhibit | undefined => sim.state.exhibits.filter(e => { const i = text.indexOf(e.name); return i >= 0 && !/[\w-]/.test(text[i + e.name.length] ?? ''); }).sort((a, b) => b.name.length - a.name.length)[0];
/** What became of it, in a word or two. */
export const outcomeOf = (l: Letter): string => l.state === 'open' ? 'Waiting for an answer' : isHeld(l) && (l.state === 'taken' || l.state === 'done' || l.state === 'failed') ? { taken: 'Waiting for a yard', done: 'Arrived', failed: 'Went elsewhere' }[l.state] : l.state === 'taken' ? 'Promised' : l.state === 'done' ? (l.task ? 'Promise kept' : 'Accepted') : l.state === 'failed' ? 'Promise not kept' : l.state === 'declined' ? 'Declined' : 'Lapsed';
const SOON = 7;

export class Post {
  el: HTMLElement; private b = new Binds(() => !!this.app.game.sim); private read = new Set<number>();
  constructor(private app: App, private dialogs: Dialogs) {
    const all = () => app.sim().state.letters ?? [], open = () => this.waiting(), taken = () => all().filter(l => l.state === 'taken'), { b } = this;
    this.el = b.show(h('section', { class: 'mail', 'aria-label': 'Post', 'aria-live': 'polite' },
      b.show(h('div', { class: 'vows' }, h('h3', null, icon('check'), 'Promised'), b.list(h('div'), taken, l => l.id, (g, bb) => {
        const bar = h('i'); bb.css(bar, 'width', () => `${Math.round((g().task?.progress ?? 0) * 100)}%`);
        const el = bb.attr(h('button', { class: 'vow', onclick: () => this.open(g().id) }, bb.text(h('span', { class: 'vow-l' }), () => g().task?.label ?? g().title), h('span', { class: 'bar' }, bar), bb.text(h('small'), () => `${Math.round((g().task?.progress ?? 0) * 100)}% there`), bb.text(h('small', { class: 'vow-d' }), () => daysLeft(app.sim(), g().task?.due ?? 0))), 'title', () => `${g().task?.label ?? g().title}. Read the letter again`);
        bb.cls(el, 'late', () => daysTo(app.sim(), g().task?.due ?? 0) <= SOON); return el;
      })), () => taken().length > 0),
      b.list(b.cls(h('div', { class: 'envs' }), 'several', () => open().length > 1), open, l => l.id, (g, bb) => {
        const l = g(), [name] = sender(l.from), el = h('button', { class: `env hue-${paperOf(l).hue}`, title: 'Open the letter', onclick: () => this.open(l.id) }, h('span', { class: 'env-t' }, h('small', null, `From ${name}`), h('b', null, l.title), bb.show(bb.text(h('small', { class: 'env-d' }), () => `Answer by ${dayDate(app.sim().state, g().expires, true)}`), () => daysTo(app.sim(), g().expires) <= SOON), bb.text(h('small', { class: 'env-more' }), () => { const n = open().length - 1; return n ? `and ${plural(n, 'more letter')}` : ''; })), stamp(l));
        bb.cls(el, 'read', () => this.read.has(l.id)); return el;
      })), () => open().length + taken().length > 0);
  }
  /** Letters that want an answer, the most pressing first. */
  private waiting(): Letter[] { return (this.app.sim().state.letters ?? []).filter(l => l.state === 'open').sort((a, b) => a.expires - b.expires || a.id - b.id); }
  update() { this.b.update(); }
  /** The clock stands still while a letter is being read, as it does for any sheet over the zoo. */
  open(id: number) {
    const { app } = this, l = app.sim().state.letters?.find(x => x.id === id); if (!l) return; const { hue, kind } = paperOf(l);
    app.sfx('open'); this.read.add(id); this.dialogs.show(l.title, close => this.sheet(l, close), { cls: `letter hue-${hue} on-${kind}` }); this.b.update();
  }
  private sheet(l: Letter, close: () => void) {
    const { app } = this, sim = app.sim(), p = paperOf(l), [name, rest] = sender(l.from), date = (t: number) => dayDate(sim.state, t);
    const place = l.ref ? () => app.show(l.ref!) : l.at ? () => app.go(l.at!.x, l.at!.y) : null, there = !l.ref || refAlive(sim, l);
    const answer = (accept: boolean) => { const o = app.run({ type: 'answerLetter', id: l.id, accept }, accept ? 'good' : 'close'); if (o.ok) { close(); this.b.update(); } };
    const can: (Outcome & { note?: string }) | null = l.state === 'open' ? sim.preview({ type: 'answerLetter', id: l.id, accept: true }) : null, yes = btn(l.yes, () => answer(true), { kind: 'main' }); if (can && !can.ok) yes.setAttribute('aria-disabled', 'true');
    // What yes would do today, and a look at the yard it speaks of. The letter stays on the desk meanwhile.
    const what = can && (can.reason ?? can.note), yard = what ? yardNamed(sim, what) : undefined, look = yard && btn(`See ${yard.name}`, () => { close(); app.book(null); app.show({ type: 'exhibit', id: yard.id }); app.toast(`${name} is waiting for an answer. Back to the letter.`, 'info', () => this.open(l.id), 15000); }, { kind: 'quiet', icon: 'eye' });
    const next = l.state === 'open' ? ((o: Letter[]) => o[(o.findIndex(x => x.id === l.id) + 1) % o.length])(this.waiting()) : undefined; if (what) yes.setAttribute('aria-describedby', 'lt-what');
    return [h('header', { class: 'lt-head' }, h('span', { class: 'lt-mark' }, icon(p.ic)), h('div', null, h('b', null, name), rest && h('span', null, rest.charAt(0).toUpperCase() + rest.slice(1)))),
      h('div', { class: 'lt-text' }, h('p', { class: 'lt-date' }, date(l.sent)), h('p', { class: 'lt-to' }, `To the director, ${sim.state.zooName}`), h('h3', null, l.title), h('p', null, l.body), h('p', { class: 'lt-sign' }, name)),
      h('footer', { class: 'lt-card' }, l.task && h('p', null, h('b', null, 'What counts. '), `${l.task.label}, by ${date(l.task.due)}.`), h('p', null, h('b', null, l.task ? 'What it brings. ' : 'What it means. '), l.gain),
        l.state === 'open' ? [can && (what || !can.ok) && h('div', { class: can.ok ? 'lt-will' : 'lt-no' }, icon(!can.ok ? 'alert' : yard && !/\buntil\b/.test(what!) ? 'yard' : 'calendar'), h('div', null, h('p', { id: 'lt-what' }, what || 'That cannot be done today.'), look)), h('div', { class: 'btns' }, yes, btn(l.no, () => answer(false))), h('div', { class: 'lt-foot' }, h('small', null, `It can wait until ${date(l.expires)}.`), next && next.id !== l.id && btn('Next letter', () => { close(); this.open(next.id); }, { kind: 'quiet', icon: 'mail' }))]
          : h('p', { class: `lt-state st-${l.state}` }, h('b', null, `${outcomeOf(l)}.`), l.state === 'taken' && l.task ? ` ${Math.round(l.task.progress * 100)}% there, ${daysLeft(sim, l.task.due).toLowerCase()}.` : ''),
        l.state === 'taken' && isHeld(l) && h('div', { class: 'btns' }, btn('Choose a fence', () => { close(); app.dock('barriers'); }, { icon: 'wall' })),
        place && there && h('div', { class: 'btns' }, btn(l.ref?.type === 'animal' ? 'Show the animal' : 'Show the place', () => { close(); app.book(null); place(); }, { kind: 'quiet', icon: 'crosshair' })))];
  }
  /** Every letter there has been, newest first, for the message page. Nothing at all before the first one. */
  history(b: Binds): HTMLElement {
    const { app } = this, s = app.sim().state, all = () => s.letters ?? [];
    return b.show(h('section', { class: 'post-log' }, h('h2', null, 'The post'), b.list(h('div', { class: 'log' }), () => [...all()].reverse(), l => l.id, (g, bb) => h('button', { class: 'ref log-row', onclick: () => this.open(g().id) }, h('i', { class: `hue-${paperOf(g()).hue}` }, icon('mail')), h('span', null, h('b', null, g().title), h('small', null, `${g().from}, ${dayDate(s, g().sent, true)}`)), bb.text(bb.attr(h('small'), 'class', () => `st-${g().state}`), () => outcomeOf(g()))))), () => all().length > 0);
  }
  reset() { this.read.clear(); }
}
const refAlive = (sim: Sim, l: Letter) => { const r = l.ref!, d = sim.d.byId; return !!(r.type === 'animal' ? d.animal(r.id) : r.type === 'exhibit' ? d.exhibit(r.id) : r.type === 'building' ? d.building(r.id) : r.type === 'guest' ? d.group(r.id) : d.staff(r.id)); };
/** Four cents, first class. */
const stamp = (l: Letter) => h('span', { class: 'stamp', 'aria-hidden': 'true' }, h('i', null, icon(paperOf(l).ic), h('b', null, '4¢')));
