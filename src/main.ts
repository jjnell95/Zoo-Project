// Wires sim, view, interface, audio and saves together and runs the clock.
import type { LedgerKey, Outcome, Sim } from './core/types.ts';
import { TICKS_PER_MONTH, TICKS_PER_SEC } from './core/types.ts';
import type { Game, NewGame, SaveMeta, Speed, Ui } from './core/game.ts';
import { createSim, loadSim, saveSim } from './sim/sim.ts';
import { calendar } from './sim/economy.ts';
import { createView } from './render/view.ts';
import { createFront, type FrontStage } from './render/front.ts';
import { createUi } from './ui/ui.ts';
import { createAudio } from './audio/audio.ts';
import { openStore } from './saves.ts';
import { loadPrefs } from './ui/prefs.ts';
import { SCENARIOS } from './content/index.ts';

/** Milliseconds of real time between autosaves, and before the first one of a new zoo. */
const AUTOSAVE = 45_000, FIRST_SAVE = 8_000, KEEP_AUTO = 10;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Sums from this size up ring the till, in the sim's tens of dollars. Tickets and snacks do not: there would be no end to it. */
const TILL: Partial<Record<LedgerKey, number>> = { transfers: 20, grants: 20, refunds: 40, animals: 20, construction: 100, loan: 1 };

export function boot(canvas: HTMLCanvasElement, root: HTMLElement): Game {
  const view = createView(canvas), audio = createAudio(), store = openStore(), listeners = new Set<() => void>();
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
    next.on('money', e => { if (Math.abs(e.delta) >= (TILL[e.key] ?? Infinity)) audio.play('cash'); }); next.on('award', () => audio.play('award')); next.on('reaction', e => { if (e.tone) audio.play(e.tone > 0 ? 'happy' : 'sad'); });
    ui?.simChanged(); changed();
  }
  /** A small picture of the zoo as it is on the screen, for the list of saves. Taken at once, before the title page takes the canvas over. */
  const photo = (): Promise<string> => { const url = titled ? '' : view.snapshot(); if (!url) return Promise.resolve(''); const i = new Image(); i.src = url; return i.decode().then(() => { const c = document.createElement('canvas'), k = Math.max(240 / i.width, 150 / i.height); c.width = 240; c.height = 150; c.getContext('2d')?.drawImage(i, (240 - i.width * k) / 2, (150 - i.height * k) / 2, i.width * k, i.height * k); return c.toDataURL('image/jpeg', 0.8); }).catch(() => ''); };
  let shot: Promise<string> | null = null;
  const meta = (slot: string, auto: boolean): SaveMeta => { const s = sim!.state, c = calendar(sim!); return { slot, auto, zooName: s.zooName, scenario: s.scenario, label: `${MONTHS[c.month]}, Year ${c.year}`, when: Date.now(), where: 'browser' }; };
  async function autosave(leave = false) {
    if (!sim) return; const now = stamp(sim); due = performance.now() + AUTOSAVE; if ((now === kept && !leave) || untouched(sim)) return; kept = now;
    const slot = autoSlot, m = meta(slot, true), text = saveSim(sim); let r = await store.put(m, text); if (leave && r.ok && shot) { const thumb = await shot; if (thumb) r = await store.put({ ...m, thumb }, text); }
    if (!r.ok) { if (!warned) { warned = true; ui?.toast('This page cannot keep saved zoos once it closes. To keep yours, open Options, Save, and export it as a code.'); } return; }
    if (slot === autoSlot) stored = now;
    for (const old of (await store.list()).filter(m => m.auto && m.slot !== slot).slice(KEEP_AUTO - 1)) await store.remove(old.slot);
  }
  const attempt = async (f: () => Promise<Sim> | Sim, slot?: string) => { try { adopt(await f(), slot); game.setSpeed(0); return { ok: true }; } catch (e) { return { ok: false, reason: e instanceof Error ? e.message : 'That save could not be read.' }; } };

  /* ---- the title: a stage of its own on the same canvas, up only while the title page is ---- */
  let titled = false, animated = false, stage: FrontStage | null = null, weary = false, gaps = 0, seen = 0;
  const strike = () => { stage?.dispose(); stage = null; view.resize(); };
  /** A machine that cannot keep it moving gets the still picture instead, and so does whoever asks for less motion. */
  function titleFrame(dt: number, gap: number): void {
    const p = loadedPrefs(); if (!animated || weary || p.still || p.quality === 'low') { if (stage) strike(); return; }
    if (!stage) { try { stage = createFront(view.gl, canvas); } catch (e) { console.error(e); weary = true; return; } gaps = seen = 0; }
    const who = stage.frame(dt); if (who) audio.play('animal', { species: who, far: true }); if (stage.ready() && !document.hidden) { seen++; gaps += Math.min(0.5, gap); if (gaps > 2.5) { if (gaps / seen > 0.09) { weary = true; strike(); } gaps = seen = 0; } }
  }
  const front = {
    show(on: boolean) { titled = on; if (!on && stage) strike(); },
    canAnimate: () => !weary && !loadedPrefs().still && loadedPrefs().quality !== 'low',
    animate(on: boolean) { animated = on; },
    ready: () => !!stage?.ready(), point: (x: number, y: number) => stage?.point(x, y), poke: (x: number, y: number) => stage?.poke(x, y) ?? null };
  /** Read again now and then: the options can be changed on the title page. */
  let prefs = loadPrefs(), read = 0; const loadedPrefs = () => { if (performance.now() - read > 500) { read = performance.now(); prefs = loadPrefs(); } return prefs; };

  const game: Game = {
    sim: null, view, audio, front, speed: () => speed,
    setSpeed(s) { if (s) resume = s; speed = s; changed(); }, togglePause() { game.setSpeed(speed ? 0 : resume); },
    start(n: NewGame) { const s = createSim(n); adopt(s); survey(s); fresh = true; game.setSpeed(1); }, quitToTitle() { shot = photo(); void autosave(true); game.setSpeed(0); },
    // Zoos from the first edition were labelled with a real year.
    saves: async () => (await store.list()).map(m => ({ ...m, label: m.label.replace(/ (19\d\d)$/, (_, y) => `, Year ${Math.max(1, Number(y) - 1961)}`) })),
    async save(slot = autoSlot) { if (!sim) return { ok: false, reason: 'There is no zoo to save.' }; const m = meta(slot, slot === autoSlot), text = saveSim(sim), thumb = await photo(); return store.put({ ...m, thumb }, text); },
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
    const gap = Math.max(0, now - last) / 1000, dt = Math.min(0.1, gap); last = now;
    if (sim && speed) {
      acc += dt * TICKS_PER_SEC * speed; const budget = performance.now() + 22; // never let a slow machine spiral
      while (acc >= 1) { sim.step(); acc -= 1; if (performance.now() > budget) { acc = Math.min(acc, 1); break; } }
    }
    if (sim && now > due) void autosave();
    if (titled) { titleFrame(dt, gap); audio.update(null, { x: 0, y: 0, zoom: 30 }, dt); }
    else if (sim) { view.frame(dt, speed ? Math.min(1, acc) : 1); audio.update(sim, view.center(), dt); } else audio.update(null, { x: 0, y: 0, zoom: 30 }, dt);
    ui!.frame(dt);
  }
  requestAnimationFrame(t => { last = t; frame(t); });
  addEventListener('resize', () => { if (stage) stage.resize(); else view.resize(); }); addEventListener('pointerdown', () => audio.start(), { passive: true }); addEventListener('keydown', () => audio.start());
  /** An autosave still on its way to the database does not count: the page may close under it. */
  const leaving = () => { if (!sim || stamp(sim) === stored || untouched(sim)) return; store.stash(meta(autoSlot, true), saveSim(sim)); void autosave(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) leaving(); }); addEventListener('pagehide', leaving);
  // When the host swaps in a newer build of this page, put the player back in the zoo they were in.
  const hot = (globalThis as { claude?: { hot?: { snapshot(f: () => unknown): void; ready(f: (d: { slot?: string }) => void): void } } }).claude?.hot;
  hot?.snapshot(() => { leaving(); return sim ? { slot: autoSlot } : {}; });
  hot?.ready(d => { if (d?.slot) void game.load(d.slot).then(r => { if (r.ok) ui!.loaded(); }); });
  return game;
}
export { SCENARIOS };
/** The loading screen has to be on the screen before the work starts that it is there for. */
function open(c: HTMLCanvasElement, u: HTMLElement): void {
  try { (window as unknown as { menagerie: Game }).menagerie = boot(c, u); document.documentElement.dataset.ready = '1'; }
  catch (e) { const w = document.querySelector('#wait p'), why = e instanceof Error ? e.message : ''; if (w) w.textContent = /WebGL/.test(why) ? why : 'The zoo could not be opened in this browser. Reload the page to try again.'; document.documentElement.dataset.failed = '1'; console.error(e); }
}
if (typeof document !== 'undefined') { const c = document.getElementById('c') as HTMLCanvasElement | null, u = document.getElementById('ui'); if (c && u) { if (document.hidden) open(c, u); else requestAnimationFrame(() => setTimeout(() => open(c, u))); } }
