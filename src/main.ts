// Wires sim, view, interface, audio and saves together and runs the clock.
import type { Sim, View } from './core/types.ts';
import { TICKS_PER_SEC } from './core/types.ts';
import type { Game, NewGame, SaveMeta, Speed, Ui } from './core/game.ts';
import { createSim, loadSim, saveSim } from './sim/sim.ts';
import { calendar } from './sim/economy.ts';
import { createView } from './render/view.ts';
import { createUi } from './ui/ui.ts';
import { createAudio } from './audio/audio.ts';
import { openStore } from './saves.ts';
import { SCENARIOS } from './content/index.ts';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function boot(canvas: HTMLCanvasElement, root: HTMLElement): Game {
  const view: View = createView(canvas), audio = createAudio(), store = openStore(), listeners = new Set<() => void>();
  let sim: Sim | null = null, speed: Speed = 0, resume: Speed = 1, acc = 0, last = performance.now(), ui: Ui | null = null, sinceSave = 0, lastMonth = -1;
  const changed = () => { for (const cb of listeners) cb(); };
  const medals = store.medals();

  function adopt(next: Sim) {
    sim = next; game.sim = next; acc = 0; sinceSave = 0; lastMonth = calendar(next).monthsElapsed; view.setSim(next);
    const e = next.state.entrance; view.focus(e.x + 0.5, e.y - 7, 30);
    next.on('outcome', ({ outcome }) => { audio.play(outcome === 'won' ? 'win' : 'lose'); if (outcome === 'won') { const m = calendar(next).monthsElapsed, id = next.state.scenario; if (!medals[id] || m < medals[id]) { medals[id] = m; store.setMedals(medals); } } });
    next.on('birth', () => audio.play('birth')); next.on('escape', () => audio.play('alarm')); next.on('unlock', () => audio.play('unlock')); next.on('goal', () => audio.play('good'));
    ui?.simChanged(); changed();
  }
  const meta = (slot: string, auto: boolean): SaveMeta => { const s = sim!.state, c = calendar(sim!); return { slot, auto, zooName: s.zooName, scenario: s.scenario, label: `${MONTHS[c.month]} ${c.year}`, when: Date.now(), where: 'browser' }; };
  const attempt = async (f: () => Promise<Sim> | Sim) => { try { adopt(await f()); game.setSpeed(0); return { ok: true }; } catch (e) { return { ok: false, reason: e instanceof Error ? e.message : 'That save could not be read.' }; } };

  const game: Game = {
    sim: null, view, audio, speed: () => speed,
    setSpeed(s) { if (s) resume = s; speed = s; changed(); }, togglePause() { game.setSpeed(speed ? 0 : resume); },
    start(n: NewGame) { adopt(createSim(n)); game.setSpeed(1); }, quitToTitle() { void game.save('auto'); game.setSpeed(0); },
    saves: () => store.list(),
    async save(slot = 'auto') { if (!sim) return { ok: false, reason: 'There is no zoo to save.' }; return store.put(meta(slot, slot === 'auto'), saveSim(sim)); },
    load: slot => attempt(async () => { const text = await store.get(slot); if (!text) throw new Error('That save is gone.'); return loadSim(text); }),
    erase: slot => store.remove(slot),
    async exportCode() { return sim ? store.pack(saveSim(sim)) : ''; }, importCode: code => attempt(async () => loadSim(await store.unpack(code))),
    medals: () => ({ ...medals }), onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
  };
  ui = createUi(root, game);
  void store.connect().then(host => { if (host.download) game.download = host.download; changed(); });

  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (sim && speed) {
      acc += dt * TICKS_PER_SEC * speed; const budget = performance.now() + 22; // never let a slow machine spiral
      while (acc >= 1) { sim.step(); acc -= 1; if (performance.now() > budget) { acc = Math.min(acc, 1); break; } }
      sinceSave += dt; const m = calendar(sim).monthsElapsed; if (m !== lastMonth && sinceSave > 45) { lastMonth = m; sinceSave = 0; void game.save('auto'); }
    }
    if (sim) { view.frame(dt, speed ? Math.min(1, acc) : 1); audio.update(sim, view.center(), dt); } else audio.update(null, { x: 0, y: 0, zoom: 30 }, dt);
    ui!.frame(dt); requestAnimationFrame(frame);
  }
  requestAnimationFrame(t => { last = t; frame(t); });
  addEventListener('resize', () => view.resize()); addEventListener('pointerdown', () => audio.start(), { passive: true }); addEventListener('keydown', () => audio.start());
  document.addEventListener('visibilitychange', () => { if (document.hidden && sim) void game.save('auto'); });
  return game;
}
export { SCENARIOS };
if (typeof document !== 'undefined') { const c = document.getElementById('c') as HTMLCanvasElement | null, u = document.getElementById('ui'); if (c && u) { const g = boot(c, u); (window as unknown as { menagerie: Game }).menagerie = g; document.documentElement.dataset.ready = '1'; } }
