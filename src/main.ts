// Wires sim, view, interface, audio and saves together and runs the clock.
import type { LedgerKey, Sim } from './core/types.ts';
import { TICKS_PER_MONTH } from './core/types.ts';
import { ParkClock } from './core/park-clock.ts';
import { SaveCapture } from './save-capture.ts';
import type { Game, NewGame, PlanAction, SaveMeta, Speed, Ui } from './core/game.ts';
import { createSim, loadSim, saveSim } from './sim/sim.ts';
import { expandZoo, expansionOffset } from './sim/expand.ts';
import { makePlan } from './sim/remix.ts';
import { editOpening, playOpening } from './sim/opening.ts';
import { calendar } from './sim/economy.ts';
import { monthsPlayed } from './sim/goals.ts';
import { materials } from './render/load-surfaces.ts';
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
  const audio=createAudio(), view=createView(canvas,undefined,loadPrefs().quality==='high',audio.water);
  const store=openStore(), listeners=new Set<() => void>();
  let sim: Sim | null = null, speed: Speed = 0, resume: Speed = 1, last = performance.now(), ui: Ui | null = null, due = 0, autoSlot = 'auto', kept = '', stored = '', initialEdits = 0, fresh = false, warned = false;
  const clock=new ParkClock();
  const capture = new SaveCapture();
  let fallback:number|undefined;
  const changed = () => { for (const cb of listeners) cb(); };
  const medals = store.medals();

  /** Changes whenever there is something new to keep. */
  const stamp = (s: Sim) => `${s.state.tick},${s.edits}`;
  /** A new zoo nobody has laid a hand on is not worth a place among the autosaves, where it would push out one that somebody has. */
  const untouched = (s: Sim) => fresh && initialEdits === s.edits && s.state.tick < TICKS_PER_MONTH;
  /** A new posting opens on the part of the land that tells its story, nearer in on a narrow screen, and on a wide one slid along if that
   *  would leave the gate out of the picture. A phone has no room for both. A zoo taken up again opens at its gate. */
  const survey = (s: Sim) => {
    const { x, y } = s.state.entrance, v = s.scenario.view ?? { x: x + 2, y: y - 8, span: 24 }, span = v.span * Math.min(1, Math.max(0.66, innerWidth / 900));
    const slide = s.scenario.view?.centered || innerWidth < 720 ? 0 : Math.max(0, (x - v.x + y - v.y) / 2 - span * 0.27);       // right on the screen is south-east on the map
    return { x: v.x + 0.5 + slide, y: v.y + 0.5 + slide, span };
  };
  // Slot reads and deflate streams can finish in a different order from
  // the clicks that started them. Opening another park supersedes both.
  let openingRequest = 0;
  /** Each zoo has an autosave of its own, so starting a new one never writes over an old one. */
  function adopt(next: Sim, slot = `auto-${Date.now().toString(36)}`, opening?: ReturnType<typeof survey> & { rot?: number }, mapFirst = false) {
    openingRequest++;
    // Going back to this zoo's own autosave: writing the abandoned one now would replace the very copy that was asked for.
    if (sim && slot !== autoSlot) void autosave();
    else capture.cancel();
    sim = next; game.sim = next; clock.reset(performance.now(),true); initialEdits = next.edits; fresh = false; autoSlot = slot; kept = stored = stamp(next); due = performance.now() + FIRST_SAVE;
    const { x, y } = next.state.entrance;
    view.setSim(next, next.state.openingView ?? opening ?? { x: x + 0.5, y: y - 7, span: 30 }, mapFirst && !next.state.planning);
    next.on('outcome', ({ outcome }) => { audio.play(outcome === 'won' ? 'win' : 'lose'); if (outcome === 'won' && !next.state.design) { const m = monthsPlayed(next), id = next.state.scenario; if (!medals[id] || m < medals[id]) { medals[id] = m; store.setMedals(medals); } } });
    next.on('birth', () => audio.play('birth')); next.on('escape', () => audio.play('alarm')); next.on('unlock', () => audio.play('unlock')); next.on('goal', () => audio.play('good'));
    next.on('money', e => { if (Math.abs(e.delta) >= (TILL[e.key] ?? Infinity)) audio.play('cash'); }); next.on('award', () => audio.play('award')); next.on('reaction', e => { if (e.tone) audio.play(e.tone > 0 ? 'happy' : 'sad'); });
    ui?.simChanged(); changed();
  }
  /** Take the picture before the title screen replaces the canvas. A failed
   * readback or image decode must never prevent the park from being saved. */
  async function photo(): Promise<string> {
    try {
      const map = ui?.liveMap?.thumbnail();
      if (map) return map;
      const small=!titled&&view.thumbnail?.();
      if(small)return small;
      const url = titled ? '' : view.snapshot();
      if (!url) return '';
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas'), scale = Math.max(240 / image.width, 150 / image.height);
      canvas.width = 240; canvas.height = 150;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      ctx.drawImage(image, (240 - image.width * scale) / 2, (150 - image.height * scale) / 2, image.width * scale, image.height * scale);
      return canvas.toDataURL('image/jpeg', 0.8);
    } catch { return ''; }
  }
  /** Write parks in the order the player saved them. Only their pictures may finish out of order. */
  async function savePark(m: SaveMeta, park: Sim, shot?: Promise<string>, text?: string) {
    if (m.slot === autoSlot) capture.cancel();
    const result = await store.put(m, text ?? saveSim(park));
    if (result.ok && shot) void shot.then(thumb => store.thumbnail(m, thumb));
    return result;
  }
  const meta = (slot: string, auto: boolean): SaveMeta => {
    const s=sim!.state,c=calendar(sim!),d=s.design;
    const plan=d && (s.planning||s.openingPlan)?{name:s.planning?s.zooName:d.name,goals:d.tasks.length,brief:d.brief,playing:!s.planning,
      ...(s.planning?{lines:s.transport?.length??0,exhibits:s.exhibits.length}:{})}:undefined;
    return {slot,auto,zooName:s.zooName,scenario:s.scenario,...(plan?{plan}:{}),
      label:s.planning?'Building plan':`${MONTHS[c.month]}, Year ${c.year}`,when:Date.now(),where:'browser'};
  };
  // Starting a saved design always creates a separate park. Never replace
  // its original slot, even if that was an automatic save.
  const readPark=(text:string,action?:PlanAction)=>{
    const park=loadSim(text);
    if(!action)return park;
    const plan=park.state.planning?park:editOpening(park);
    return action==='play'?playOpening(plan):plan;
  };
  async function autosave(shot?: Promise<string>, periodic = false): Promise<void> {
    capture.cancel();
    if (!sim) return;
    const park = sim, now = stamp(park);
    due = performance.now() + AUTOSAVE;
    if ((now === kept && !shot) || untouched(park)) return;
    const m = meta(autoSlot, true);
    // Do not mark the tick as kept until the write starts. A quit or
    // park switch during capture must still take a final synchronous copy.
    if (periodic && capture.start(park.state, text => {
      if (sim !== park || autoSlot !== m.slot) return;
      if (text === null) void autosave();
      else void keep(park, now, m, shot, text);
    })) return;
    await keep(park, now, m, shot);
  }
  async function keep(park: Sim, now: string, m: SaveMeta, shot?: Promise<string>, text?: string) {
    kept = now;
    const slot = m.slot, r = await savePark(m, park, shot, text);
    if (!r.ok) {
      // Retry even if the clock is paused and no more edits are made.
      if (park === sim && kept === now) kept = '';
      if (!warned) { warned = true; ui?.toast('This browser could not keep your zoo. Open Save and choose Download zoo to keep a copy.'); }
      return;
    }
    if (park === sim) stored = now;
    for (const old of (await store.list()).filter(m => m.auto && m.slot !== slot).slice(KEEP_AUTO - 1)) await store.remove(old.slot);
  }
  const attempt = async (read: () => Promise<string | null>, slot?: string, mapFirst = false, action?: PlanAction, current?: () => boolean) => {
    const request = ++openingRequest;
    try {
      const text = await read();
      if (request !== openingRequest || (current && !current())) return { ok: false, reason: 'Load canceled.' };
      if (!text) return { ok: false, reason: 'That save is gone.' };
      adopt(readPark(text, action), slot, undefined, mapFirst);
      game.setSpeed(0);
      return { ok: true };
    } catch (e) { return { ok: false, reason: e instanceof Error ? e.message : 'That save could not be read.' }; }
  };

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
    show(on: boolean) { titled = on; if (on) view.hidePark(); if (!on && stage) strike(); },
    canAnimate: () => !weary && !loadedPrefs().still && loadedPrefs().quality !== 'low',
    animate(on: boolean) { animated = on; },
    ready: () => !!stage?.ready(), point: (x: number, y: number) => stage?.point(x, y), poke: (x: number, y: number) => stage?.poke(x, y) ?? null };
  /** Read again now and then: the options can be changed on the title page. */
  let prefs = loadPrefs(), read = 0; const loadedPrefs = () => { if (performance.now() - read > 500) { read = performance.now(); prefs = loadPrefs(); } return prefs; };

  let visiting:{frame(dt:number,gap:number):void;close():void}|null=null;
  const game: Game = {
    sim: null, view, audio, front, speed: () => speed,
    visit(model,focus,advance) {
      visiting?.close();
      const guest=view.borrow();
      const close=()=>{
        if(visiting?.close!==close)return;
        visiting=null;
        guest.release();
        view.resize();
      };
      visiting={close,frame(dt,gap){
        const {alpha,paused}=advance(gap);
        guest.frame(dt,alpha,paused);
        audio.update(model,guest.center(),dt);
      }};
      try {guest.setSim(model,focus);}
      catch(e){close();throw e;}
      return {view:guest,close};
    },
    setSpeed(s) {
      if(sim?.state.planning)s=0;
      if(s)resume=s;
      if(s!==speed){
        speed=s;
        clock.reset(performance.now());
        schedule();
      }
      changed();
    }, togglePause() { game.setSpeed(speed ? 0 : resume); },
    start(n: NewGame) { const s = createSim(n); adopt(s, undefined, survey(s)); fresh = true; game.setSpeed(1); }, quitToTitle() { openingRequest++; void autosave(photo()); game.setSpeed(0); },
    async saveScenario(options) {
      if(!sim)return {reason:'Open a zoo first.'};
      try {
        const plan=makePlan(sim,options),d=plan.state.design!,when=Date.now(),slot='plan-'+when.toString(36);
        const m:SaveMeta={slot,auto:false,zooName:d.name,scenario:'custom',label:'Building plan',
          plan:{name:d.name,goals:d.tasks.length,brief:d.brief,playing:false,lines:plan.state.transport?.length??0,exhibits:plan.state.exhibits.length},when,where:'browser'};
        const result=await savePark(m,plan,photo());
        return {slot,reason:result.ok?undefined:result.reason};
      }catch(e){return {reason:e instanceof Error?e.message:'The plan could not be saved.'};}
    },
    expand(size, region) {
      if (!sim) return 'Open a zoo first.';
      try {
        const next = expandZoo(sim, size, region);
        const { dx, dy } = expansionOffset(sim.state.world.w, size);
        const { x, y, zoom, rot } = view.center();
        adopt(next);
        view.focus(x + dx, y + dy, zoom, rot);
        kept = stored = '';
        game.setSpeed(0);
      } catch (e) { return e instanceof Error ? e.message : 'The park could not be expanded.'; }
    },
    playPlan(edit) {
      if(!sim)return 'Open a zoo first.';
      try {
        const next=edit?editOpening(sim):playOpening(sim);
        const {x,y,zoom,rot}=view.center();
        adopt(next,undefined,{x,y,span:zoom,rot});
        kept=stored='';
        game.setSpeed(edit?0:1);
      } catch(e) {return e instanceof Error?e.message:'That plan could not be opened.';}
    },
    // Zoos from the first edition were labelled with a real year.
    saves: async () => (await store.list()).map(m => ({ ...m, label: m.label.replace(/ (19\d\d)$/, (_, y) => `, Year ${Math.max(1, Number(y) - 1961)}`) })),
    async save(slot = autoSlot) {
      if (!sim) return { ok: false, reason: 'There is no zoo to save.' };
      return savePark(meta(slot, slot === autoSlot), sim, photo());
    },
    async load(slot,action,mapFirst,current) {
      const r=await attempt(()=>store.get(slot), !action && slot.startsWith('auto')?slot:undefined, mapFirst, action, current);
      if(r.ok && action)kept=stored='';
      return r;
    },
    erase(slot) {
      if (slot === autoSlot) capture.cancel();
      return store.remove(slot);
    },
    // Even if the gallery entry is a played save, export its original
    // opening park. Inspecting a file must not change the active zoo.
    async exportPlan(slot) {
      const text=await store.get(slot);
      if(!text)throw Error('That save is gone.');
      return store.pack(saveSim(readPark(text,'edit')));
    },
    async exportCode() { return sim ? store.pack(saveSim(sim)) : ''; },
    async importCode(code,action,mapFirst,current) { const r = await attempt(() => store.unpack(code), undefined, mapFirst, action, current); if (r.ok) kept = stored = ''; return r; },     // nothing in this browser holds it yet
    medals: () => ({ ...medals }), onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
  };
  ui = createUi(root, game);
  void store.connect().then(host => { if (host.download) game.download = host.download; changed(); });

  function advance(backup:boolean){
    const park=sim;
    if(!park||!speed||visiting||document.hidden)return;
    // A software compositor can block both timers and paint for several
    // ticks. Allow a second ordinary step if it fits, only at normal speed
    // in the 3D park. One time cursor still limits how much work is due.
    const catchUp=speed===1&&view.softwareGraphics&&!ui?.coversPark;
    const start=performance.now(),budget=start+(catchUp?38:22);
    clock.advance(start,speed,backup,()=>park.step(),
      ()=>!speed||park!==sim||performance.now()>budget);
  }
  function schedule(){
    if(fallback!==undefined)window.clearTimeout(fallback);
    fallback=undefined;
    if(!speed||document.hidden)return;
    // A normal frame will have used this interval already. Run no
    // renderer, UI refresh or second catch-up loop on this wakeup.
    fallback=window.setTimeout(()=>{
      fallback=undefined;
      advance(true);
      schedule();
    },speed===1?84:42);
  }
  function frame(now: number) {
    // The running map only updates its markers a few times a second.
    // Keep one clock even when software graphics hold up the next paint.
    // A hidden tab waits for its next visible frame, just like the 3D view.
    if (ui?.liveMap && speed && !document.hidden) {
      setTimeout(() => {
        if (document.hidden) requestAnimationFrame(frame);
        else frame(performance.now());
      }, speed === 1 ? 50 : 16);
    } else requestAnimationFrame(frame);
    const gap = Math.max(0, now - last) / 1000, dt = Math.min(0.1, gap); last = now;
    if (visiting) { visiting.frame(dt,gap); return; }
    advance(false);
    if (sim && now > due) void autosave(undefined, !!speed);
    if (titled) { titleFrame(dt, gap); audio.update(null, { x: 0, y: 0, zoom: 30 }, dt); }
    else if (sim) { view.frame(dt, speed ? clock.alpha : 1, !speed, ui!.coversPark); audio.update(sim, view.center(), dt); } else audio.update(null, { x: 0, y: 0, zoom: 30 }, dt);
    ui!.frame(dt,gap);
  }
  requestAnimationFrame(t => { last = t; frame(t); });
  addEventListener('resize', () => { if (stage) stage.resize(); else view.resize(); }); addEventListener('pointerdown', () => audio.start(), { passive: true }); addEventListener('keydown', () => audio.start());
  /** An autosave still on its way to the database does not count: the page may close under it. */
  const leaving = () => { if (!sim || stamp(sim) === stored || untouched(sim)) return; store.stash(meta(autoSlot, true), saveSim(sim)); void autosave(); };
  document.addEventListener('visibilitychange', () => {
    clock.reset(performance.now());schedule();
    if(document.hidden)leaving();
  });
  addEventListener('pagehide',leaving);
  // When the host swaps in a newer build of this page, put the player back in the zoo they were in.
  const hot = (globalThis as { claude?: { hot?: { snapshot(f: () => unknown): void; ready(f: (d: { slot?: string }) => void): void } } }).claude?.hot;
  // It has to be written down even if nothing has happened in it yet, or there is nothing to come back to.
  hot?.snapshot(() => { leaving(); if (sim && !titled) store.stash(meta(autoSlot, true), saveSim(sim)); return sim ? { slot: autoSlot } : {}; });
  hot?.ready(d => { if (d?.slot) void game.load(d.slot).then(r => { if (r.ok) ui!.loaded(); }); });
  return game;
}
export { SCENARIOS };
/** The loading screen has to be on the screen before the work starts that it is there for. */
const startupMaterials = typeof document === 'undefined' ? undefined : materials(loadPrefs().quality === 'high');
async function open(c: HTMLCanvasElement, u: HTMLElement) {
  await startupMaterials;
  try { (window as unknown as { menagerie: Game }).menagerie = boot(c, u); document.documentElement.dataset.ready = '1'; }
  catch (e) { const w = document.querySelector('#wait p'), why = e instanceof Error ? e.message : ''; if (w) w.textContent = /WebGL/.test(why) ? why : 'The zoo could not be opened in this browser. Reload the page to try again.'; document.documentElement.dataset.failed = '1'; console.error(e); }
}
if (typeof document !== 'undefined') { const c = document.getElementById('c') as HTMLCanvasElement | null, u = document.getElementById('ui'); if (c && u) { if (document.hidden) open(c, u); else requestAnimationFrame(() => setTimeout(() => open(c, u))); } }
