// The problems of the zoo as the player meets them: the badge on the map, the list, and the key that goes from one to the next.
import type { Sim } from '../core/types.ts';
import { problemHelp, problems, type Problem } from '../sim/problems.ts';
import type { App } from './app.ts';
import { h, type Binds } from './dom.ts';
import { icon } from './icons.ts';

const EVERY = 1000;                     // milliseconds a reading is good for, whatever the speed of the game

/** One reading of the zoo a second at most, shared by the badge, the list and the key. */
export class Watch {
  private list: Problem[] = []; private sim: Sim | null = null; private at = 0; private stamp = ''; private said = new Map<string, string>(); private been = new Map<string, Problem>(); private last = '';
  constructor(private app: App, private clock: () => number = () => performance.now()) {}
  now(): Problem[] {
    const s = this.app.sim(), t = this.clock(), stamp = `${s.state.tick} ${s.edits}`;
    if (s !== this.sim) { this.sim = s; this.been.clear(); this.last = ''; } else if (stamp === this.stamp || t - this.at < EVERY) return this.list;
    this.at = t; this.stamp = stamp; this.said.clear(); this.list = problems(s);
    // What is solved is forgotten, and so is a look at something that has got worse since: that is news again.
    for (const [k, was] of this.been) { const p = this.list.find(q => q.key === k); if (!p || p.many > was.many || p.urgent && !was.urgent) this.been.delete(k); else this.been.set(k, p); }
    return this.list;
  }
  /** Who is coming. Only a line that can be read is worth asking about: `seen` says whether this one can. */
  help(p: Problem, seen: () => boolean): string | null {
    const had = this.said.get(p.key); if (had !== undefined) return had; if (!seen()) return null;
    const say = problemHelp(this.app.sim(), p); this.said.set(p.key, say); return say;
  }
  current() { return this.last; }
  visit(p: Problem) {
    const { app } = this, w = app.sim().state.world.w; this.last = p.key; this.been.set(p.key, p);
    if (p.ref) app.show(p.ref);
    if (!p.ref || p.cause === 'down' || p.cause === 'weak') app.go(p.tile % w + 0.5, Math.floor(p.tile / w) + 0.5);      // to that stretch of the fence, not the middle of the exhibit
  }
  /** The worst one not looked at yet. After the last it starts over, so a new escape comes before what is left of the round. */
  next() {
    const { app } = this, all = this.now(); if (!all.length) { app.toast('Nothing needs you right now.', 'good'); return; }
    let p = all.find(q => !this.been.has(q.key)); if (!p) { this.been.clear(); p = all.find(q => q.key !== this.last) ?? all[0]; }
    app.sfx('click'); this.visit(p); const say = this.help(p, () => true);
    app.toast(`${all.indexOf(p) + 1} of ${all.length}. ${p.text}.${say ? ` ${say}` : ''}`, p.urgent ? 'bad' : 'info', () => app.list('problems'));
  }
  /** "3 urgent, 7 soon", in two halves so that a narrow badge can break between them. */
  count() { const all = this.now(), n = all.filter(p => p.urgent).length; return { urgent: n, soon: all.length - n }; }
  badge(b: Binds): HTMLElement {
    const { app } = this, part = (cls: 'urgent' | 'soon') => b.show(b.text(h('span', { class: cls }), () => { const n = this.count()[cls]; return n ? `${n} ${cls}` : ''; }), () => this.count()[cls] > 0);
    const x = h('button', { class: 'watch', 'aria-keyshortcuts': 'Shift+N', onclick: () => { const open = app.listOpen() === 'problems'; app.sfx(open ? 'close' : 'open'); app.list(open ? null : 'problems'); } }, icon('alert'), h('span', { class: 'watch-n' }, part('urgent'), part('soon')));
    const words = () => { const { urgent, soon } = this.count(); return [urgent && `${urgent} urgent`, soon && `${soon} soon`].filter(Boolean).join(', '); };
    b.attr(x, 'aria-label', () => `Problems: ${words()}`); b.attr(x, 'title', () => `Problems: ${words()}. Shift N goes to the next one`); b.attr(x, 'aria-pressed', () => String(app.listOpen() === 'problems')); b.cls(x, 'hot', () => this.count().urgent > 0);
    return b.show(x, () => this.now().length > 0);
  }
}
