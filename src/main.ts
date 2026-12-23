// Wires sim, view, interface, audio and saves together and runs the clock.
import type { Outcome, Sim, View } from './core/types.ts';
import { TICKS_PER_MONTH, TICKS_PER_SEC } from './core/types.ts';
import type { Game, NewGame, SaveMeta, Speed, Ui } from './core/game.ts';
import { createSim, loadSim, saveSim } from './sim/sim.ts';
import { calendar } from './sim/economy.ts';
import { createView } from './render/view.ts';
import { createUi } from './ui/ui.ts';
import { createAudio } from './audio/audio.ts';
import { openStore } from './saves.ts';
import { SCENARIOS } from './content/index.ts';

/** Milliseconds of real time between autosaves, and before the first one of a new zoo. */
const AUTOSAVE = 45_000, FIRST_SAVE = 8_000, KEEP_AUTO = 10;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function boot(canvas: HTMLCanvasElement, root: HTMLElement): Game {
  const view: View = createView(canvas), audio = createAudio(), store = openStore(), listeners = new Set<() => void>();
  let sim: Sim | null = null, speed: Speed = 0, resume: Speed = 1, acc = 0, last = performance.now(), ui: Ui | null = null, due = 0, autoSlot = 'auto', kept = '', stored = '', orders = 0, fresh = false, warned = false;
  const changed = () => { for (const cb of listeners) cb(); };
  const medals = store.medals();

  /** Changes whenever there is something new to keep. */
  const stamp = (s: Sim) => `${s.state.tick},${orders}`;
  /** Orders are counted, because many cost nothing and can be given with the clock stopped: a new name, an animal moved, a letter answered. */
  function heed(s: Sim) { const { apply, undo } = s, count = (o: Outcome) => { if (o.ok) orders++; return o; }; s.apply = c => count(apply.call(s, c)); s.undo = () => count(undo.call(s)); }
  /** A new zoo nobody has laid a hand on is not worth a place among the autosaves, where it would push out one that somebody has. */
  const untouched = (s: Sim) => fresh && !orders && s.state.tick < TICKS_PER_MONTH;
  /** A new posting opens on the part of the land that tells its story, nearer in on a narrow screen, and on a wide one slid along if that
   *  would leave the gate out of the picture. A phone has no room for both. A zoo taken up again opens at its gate. */
  const survey = (s: Sim) => {
    const { x, y } = s.state.entrance, v = s.scenario.view ?? { x: x + 2, y: y - 8, span: 24 }, span = v.span * Math.min(1, Math.max(0.66, innerWidth / 900));
    const slide = innerWidth < 720 ? 0 : Math.max(0, (x - v.x + y - v.y) / 2 - span * 0.27);       // right on the screen is south-east on the map
    view.focus(v.x + 0.5 + slide, v.y + 0.5 + slide, span);
  };
  /** Each zoo has an autosave of its own, so starting a new one never writes over an old one. */
  function adopt(next: Sim, slot = `auto-${Date.now().toString(36)}`) {
    if (sim) void autosave();
    sim = next; game.sim = next; acc = 0; orders = 0; fresh = false; heed(next); autoSlot = slot; kept = stored = stamp(next); due = performance.now() + FIRST_SAVE; view.setSim(next);
    const { x, y } = next.state.entrance; view.focus(x + 0.5, y - 7, 30);
    next.on('outcome', ({ outcome }) => { audio.play(outcome === 'won' ? 'win' : 'lose'); if (outcome === 'won') { const m = calendar(next).monthsElapsed, id = next.state.scenario; if (!medals[id] || m < medals[id]) { medals[id] = m; store.setMedals(medals); } } });
    next.on('birth', () => audio.play('birth')); next.on('escape', () => audio.play('alarm')); next.on('unlock', () => audio.play('unlock')); next.on('goal', () => audio.play('good'));
    ui?.simChanged(); changed();
  }
  const meta = (slot: string, auto: boolean): SaveMeta => { const s = sim!.state, c = calendar(sim!); return { slot, auto, zooName: s.zooName, scenario: s.scenario, label: `${MONTHS[c.month]} ${c.year}`, when: Date.now(), where: 'browser' }; };
  async function autosave() {
    if (!sim) return; const now = stamp(sim); due = performance.now() + AUTOSAVE; if (now === kept || untouched(sim)) return; kept = now;
    const slot = autoSlot, r = await store.put(meta(slot, true), saveSim(sim));
    if (!r.ok) { if (!warned) { warned = true; ui?.toast('This page cannot keep saved zoos once it closes. Export a zoo code from the menu to keep yours.'); } return; }
    if (slot === autoSlot) stored = now;
    for (const old of (await store.list()).filter(m => m.auto && m.slot !== slot).slice(KEEP_AUTO - 1)) await store.remove(old.slot);
  }
  const attempt = async (f: () => Promise<Sim> | Sim, slot?: string) => { try { adopt(await f(), slot); game.setSpeed(0); return { ok: true }; } catch (e) { return { ok: false, reason: e instanceof Error ? e.message : 'That save could not be read.' }; } };

  const game: Game = {
    sim: null, view, audio, speed: () => speed,
    setSpeed(s) { if (s) resume = s; speed = s; changed(); }, togglePause() { game.setSpeed(speed ? 0 : resume); },
    start(n: NewGame) { const s = createSim(n); adopt(s); survey(s); fresh = true; game.setSpeed(1); }, quitToTitle() { void autosave(); game.setSpeed(0); },
    saves: () => store.list(),
    async save(slot = autoSlot) { if (!sim) return { ok: false, reason: 'There is no zoo to save.' }; return store.put(meta(slot, slot === autoSlot), saveSim(sim)); },
    load: slot => attempt(async () => { const text = await store.get(slot); if (!text) throw new Error('That save is gone.'); return loadSim(text); }, slot.startsWith('auto') ? slot : undefined),
    erase: slot => store.remove(slot),
    async exportCode() { return sim ? store.pack(saveSim(sim)) : ''; }, 
    async importCode(code) { const r = await attempt(async () => loadSim(await store.unpack(code))); if (r.ok) kept = stored = ''; return r; },     // nothing in this browser holds it yet
    medals: () => ({ ...medals }), onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
  };
  ui = createUi(root, game);
  void store.connect().then(host => { if (host.download) game.download = host.download; changed(); });

  function frame(now: number) {
    requestAnimationFrame(frame);                            // first, so one bad frame is not the last
    const dt = Math.min(0.1, Math.max(0, now - last) / 1000); last = now;
    if (sim && speed) {
      acc += dt * TICKS_PER_SEC * speed; const budget = performance.now() + 22; // never let a slow machine spiral
      while (acc >= 1) { sim.step(); acc -= 1; if (performance.now() > budget) { acc = Math.min(acc, 1); break; } }
    }
    if (sim && now > due) void autosave();
    if (sim) { view.frame(dt, speed ? Math.min(1, acc) : 1); audio.update(sim, view.center(), dt); } else audio.update(null, { x: 0, y: 0, zoom: 30 }, dt);
    ui!.frame(dt);
  }
  requestAnimationFrame(t => { last = t; frame(t); });
  addEventListener('resize', () => view.resize()); addEventListener('pointerdown', () => audio.start(), { passive: true }); addEventListener('keydown', () => audio.start());
  /** An autosave still on its way to the database does not count: the page may close under it. */
  const leaving = () => { if (!sim || stamp(sim) === stored || untouched(sim)) return; store.stash(meta(autoSlot, true), saveSim(sim)); void autosave(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) leaving(); }); addEventListener('pagehide', leaving);
  // When the host swaps in a newer build of this page, put the player back in the zoo they were in.
  const hot = (globalThis as { claude?: { hot?: { snapshot(f: () => unknown): void; ready(f: (d: { slot?: string }) => void): void } } }).claude?.hot;
  hot?.snapshot(() => { leaving(); return sim ? { slot: autoSlot } : {}; });
  hot?.ready(d => { if (d?.slot) void game.load(d.slot); });
  return game;
}
export { SCENARIOS };
if (typeof document !== 'undefined') { const c = document.getElementById('c') as HTMLCanvasElement | null, u = document.getElementById('ui'); if (c && u) {
  try { (window as unknown as { menagerie: Game }).menagerie = boot(c, u); document.documentElement.dataset.ready = '1'; }
  catch (e) { const w = document.getElementById('wait'), why = e instanceof Error ? e.message : ''; if (w) w.textContent = `The gates are stuck. ${/WebGL/.test(why) ? why : 'The zoo could not be opened in this browser. Reload the page to try again.'}`; console.error(e); }
} }
