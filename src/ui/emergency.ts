// A breakout as the player meets it: one banner for as long as a dangerous animal is out, and one all clear when it is over.
// The line of news would do for neither. It gives way to the next thing said, and on a phone held sideways it is put away
// while the catalog is open, which is when a fence is being built. The banner has a place of its own at the top of the park.
import type { Animal, Ref, Sim, SimEvents } from '../core/types.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { spoken } from '../sim/animal-names.ts';
import { HUNGRY } from '../sim/animal-mind.ts';
import { breakout } from '../sim/emergency.ts';
import { onTheMend } from '../sim/ruins.ts';
import { helpFor, helpSays, type Help } from '../sim/staff-jobs.ts';
import type { App } from './app.ts';
import { h, Binds } from './dom.ts';
import { icon } from './icons.ts';
import { btn, iconBtn } from './parts.ts';
import { plural } from './text.ts';

const ASK = 1000;                       // milliseconds an answer about who is coming is good for. In a big park the question is a slow one
const CLEAR = 9;                        // seconds the all clear stays up
const EDGE = 48;                        // pixels from the rim of the picture within which an animal still counts as out of sight

/** What has to happen before anybody can bring it home, when that is for the player to do. */
export type Lack = 'vet' | 'exhibit' | null;
/** The banner at one moment. `mood`: what the picture beside the words shows. */
export interface Reading { animal: Animal; more: number; title: string; also: string; says: string; since: string; lack: Lack; mood: 'out' | 'asleep' | 'hungry' | 'carried' }
/** The whole heading, as it is read out and as a wide screen shows it. */
export const heading = (r: Reading) => r.title + r.also;

/** Who the banner is about. The one already on show stays until it is home, or a more dangerous one is up and about: an arrow that
 *  jumps from animal to animal points nowhere. */
export function subject(s: Sim, shown?: number): Animal | undefined {
  const all = breakout(s), now = s.state.tick, first = all[0], had = all.find(a => a.id === shown);
  return had && !(SPECIES[first.species].danger > SPECIES[had.species].danger && first.sedated <= now) ? had : first;
}
/** It only reads the zoo as it stands, so it is right while the game is paused. `help`: an answer already to hand about who is coming. */
export function reading(s: Sim, shown?: number, help?: Help): Reading | null {
  const a = subject(s, shown); if (!a) return null;
  const st = s.state, now = st.tick, more = breakout(s).length - 1, one = spoken(a.species)[0], he = a.sex === 'm' ? 'He' : 'She';
  const hp = help ?? helpFor(s, 'capture', a.id), asleep = a.sedated > now, days = Math.floor((now - (st.emergency?.since ?? now)) / TICKS_PER_DAY);
  // Nobody is hired who could catch it, or there is nowhere to take it. An exhibit that is being mended will do without the player.
  const lack: Lack = hp.state === 'none' ? 'vet' : hp.state === 'nowhere' && !onTheMend(s, a) ? 'exhibit' : null;
  const hungry = a.hunger < HUNGRY / 2 && hp.state !== 'working';
  const says = lack === 'exhibit' ? (asleep ? 'Asleep, and needs an exhibit.' : `${he} has no exhibit to go to.`) : helpSays(s, 'capture', a.id, undefined, hp);
  return { animal: a, more, lack, title: `${a.name} the ${one} is loose`, also: more ? ` and ${more} more` : '',
    says: hungry ? `${says} ${he} is going hungry out here.` : says, since: days < 1 ? 'Just got out' : `Out for ${plural(days, 'day')}`,
    // Asleep is the calmer colour only while somebody will come before it wakes.
    mood: hp.state === 'working' ? 'carried' : hungry ? 'hungry' : asleep && lack !== 'vet' ? 'asleep' : 'out' };
}
/** The end, in a line. `names`: the ones that were out, as far as anybody still remembers them. */
export function allClear(e: Extract<SimEvents['emergency'], { state: 'over' }>, names: readonly string[]): { text: string; glad: boolean } {
  const n = e.animals.length, who = n === 1 ? names[0] ?? 'The animal' : `All ${n} animals`;
  if (e.ending === 'gone') return { glad: false, text: e.lost === n ? `The emergency is over. ${n === 1 ? `${who} did not come back` : 'None of them came back'}.` : `The emergency is over. ${e.lost} of the ${n} animals did not come back.` };
  if (e.ending === 'caught') return { glad: true, text: n === 1 ? `All clear! ${e.by ?? 'Your staff'} brought ${who} home.` : `All clear! ${who} are back in their exhibits.` };
  return { glad: true, text: `All clear! ${who} ${n === 1 ? 'is' : 'are'} behind a fence again.` };
}

export class EmergencyBanner {
  el: HTMLElement; private b: Binds;
  private now: Reading | null = null; private shown = 0; private names = new Map<number, string>();
  private asked: { id: number; at: number; help: Help } | null = null;
  private over: { text: string; glad: boolean; left: number } | null = null;
  private arrow = h('span', { class: 'em-arrow', 'aria-hidden': 'true' }, icon('up'));

  constructor(private app: App, private clock: () => number = () => performance.now()) {
    const b = this.b = new Binds(() => !!app.game.sim), R = () => this.now, me = (): Ref => ({ type: 'animal', id: this.shown });
    const pic = b.swap(h('span', { class: 'em-pic' }), () => R()?.animal.species ?? '', () => (R() ? app.portrait('species', R()!.animal.species) : null));
    const following = () => { const f = app.following(); return f?.type === 'animal' && f.id === this.shown; };
    const follow = btn('Follow', () => { app.sfx('click'); app.follow(following() ? null : me()); this.update(); }, { icon: 'crosshair', cls: 'em-follow', title: 'Keep the view on this animal' });
    b.attr(follow, 'aria-pressed', () => String(following()));
    const need = b.swap(h('span', { class: 'em-need' }), () => R()?.lack ?? '', () => {
      const l = R()?.lack;
      return l === 'vet' ? btn('Hire a veterinarian', () => { app.sfx('open'); app.dock('staff', 'h:vet'); }, { icon: 'person', cls: 'em-main' })
        : l === 'exhibit' ? btn('Build an exhibit', () => { app.sfx('open'); app.habitat(R()!.animal.species, undefined, true); }, { icon: 'wall', cls: 'em-main' }) : null;
    });
    const live = h('div', { class: 'em-live' }, h('span', { class: 'em-face' }, pic, this.arrow),
      h('div', { class: 'em-words' }, h('b', { class: 'em-title' }, b.text(h('span'), () => R()?.title ?? ''), b.text(h('span', { class: 'em-also' }), () => R()?.also ?? ''), b.text(h('span', { class: 'em-plus', 'aria-hidden': 'true' }), () => (R()?.more ? `+${R()!.more}` : ''))), h('span', { class: 'em-sub' }, b.text(h('span', { class: 'em-says' }), () => R()?.says ?? ''), b.text(h('small', { class: 'em-since' }), () => R()?.since ?? ''))),
      h('div', { class: 'em-acts' }, need, btn('Show me', () => { app.sfx('click'); app.show(me()); }, { icon: 'eye', cls: 'em-show', title: 'Bring this animal into view' }), follow));
    const done = h('div', { class: 'em-done', role: 'status' }, h('span', { class: 'em-tick', 'aria-hidden': 'true' }, icon('check')), b.text(h('b'), () => this.over?.text ?? ''), iconBtn('close', 'Close', () => { app.sfx('close'); this.over = null; this.update(); }, 'sm em-x'));
    b.show(live, () => !!R()); b.show(done, () => !R() && !!this.over);
    this.el = h('div', { class: 'emergency', role: 'alert' }, live, done);
    // Named apart from everything else on the page: `.carried` alone is the animal hanging from the player's hand.
    for (const m of ['asleep', 'hungry', 'carried'] as const) b.cls(this.el, `em-${m}`, () => R()?.mood === m);
    b.cls(this.el, 'em-clear', () => !R() && !!this.over?.glad);
    b.show(this.el, () => !!R() || !!this.over);
  }
  /** Listen to a fresh sim. Returns the unsubscriber. */
  attach(sim: Sim): () => void {
    this.now = null; this.over = null; this.shown = 0; this.asked = null; this.names.clear();
    const off = sim.on('emergency', e => {
      if (e.state !== 'over') { this.over = null; return; }
      const said = allClear(e, e.animals.map(id => this.names.get(id)).filter((n): n is string => !!n));
      this.over = { ...said, left: CLEAR }; this.names.clear();
      if (said.glad && this.app.playing()) this.app.sfx('good');
      this.update();
    });
    this.update(); return off;
  }
  /** A few times a second, and after anything the player does. */
  update() {
    const { app } = this; if (!app.game.sim) return;
    const s = app.sim(), a = subject(s, this.shown);
    if (!a) { this.now = null; this.asked = null; this.b.update(); return; }
    // Remembered while they can still be asked: the all clear has to name one that is home, and one that is gone.
    for (const o of breakout(s)) this.names.set(o.id, o.name);
    const t = this.clock(); if (this.asked?.id !== a.id || t - this.asked.at >= ASK) this.asked = { id: a.id, at: t, help: helpFor(s, 'capture', a.id) };
    this.shown = a.id; this.now = reading(s, a.id, this.asked.help); this.b.update();
  }
  /** The arrow turns with the picture every frame. The all clear takes itself down. */
  frame(dt: number) {
    if (this.over && !this.now) { this.over.left -= dt; if (this.over.left <= 0) { this.over = null; this.b.update(); } }
    const a = this.now?.animal; if (!a) return;
    const r = this.app.root.getBoundingClientRect(), p = this.app.game.view.project(a.x, a.y), seen = p.x > r.left + EDGE && p.x < r.right - EDGE && p.y > r.top + EDGE && p.y < r.bottom - EDGE;
    this.arrow.classList.toggle('seen', seen);
    if (!seen) this.arrow.style.setProperty('--turn', `${Math.round(Math.atan2(p.x - (r.left + r.right) / 2, (r.top + r.bottom) / 2 - p.y) * 180 / Math.PI)}deg`);
  }
}
