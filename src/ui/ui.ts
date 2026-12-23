// The interface: builds the frame round the world, routes keys, and refreshes live numbers five times a second.
import './style.css';
import type { Game, Ui, NewGame, Sfx } from '../core/game.ts';
import type { Command, OverlayId, Outcome, Ref, ScenarioDef, Sim } from '../core/types.ts';
import type { App, PortraitKind } from './app.ts';
import { h, reducedMotion } from './dom.ts';
import { icon } from './icons.ts';
import { loadPrefs, savePrefs } from './prefs.ts';
import { Tools, type Arrow } from './tools.ts';
import { Hud } from './hud.ts';
import { Dock } from './dock.ts';
import { Inspector, ringWords } from './inspect.ts';
import { Books } from './books.ts';
import { Dialogs } from './dialogs.ts';
import { Title } from './title.ts';
import { Coach } from './coach.ts';
import { Post } from './post.ts';
import { centreOf, refPoint } from './parts.ts';
import { api } from './simapi.ts';
import { notePairs, pairLine, readPair } from './pair.ts';
import { OVERLAY, lower } from './text.ts';

const REFRESH = 0.2, OVERLAYS = Object.keys(OVERLAY) as OverlayId[];

/** Portraits are drawn by the renderer, so they are asked for one or two a frame and only once on screen. */
interface Wanted { img: HTMLImageElement; kind: PortraitKind; id: string; px: number; key: string }
class Portraits {
  private done = new Map<string, string>(); private queue: Wanted[] = []; private seen: IntersectionObserver | null = null; private waiting = new WeakMap<Element, Wanted>();
  constructor(private game: Game) { if (typeof IntersectionObserver !== 'undefined') this.seen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { const w = this.waiting.get(e.target); this.seen!.unobserve(e.target); if (w) this.queue.push(w); } }, { rootMargin: '120px' }); }
  make(kind: PortraitKind, id: string, cls = ''): HTMLElement {
    const px = /\bbig\b/.test(cls) ? 440 : 192, key = `${kind}:${id}:${px}`, img = h('img', { class: 'por', alt: '', draggable: 'false' }), box = h('span', { class: `portrait p-${kind} ${cls}` }, img), url = this.done.get(key);
    img.onload = () => img.classList.remove('wait'); img.classList.add('wait');
    if (url) img.src = url; else if (url === '') img.replaceWith(this.stand(kind)); else { const want = { img, kind, id, px, key }; if (this.seen) { this.waiting.set(img, want); this.seen.observe(img); } else this.queue.push(want); }
    return box;
  }
  /** A pictogram where no picture can be drawn. */
  private stand(k: PortraitKind) { return icon(k === 'species' ? 'paw' : k === 'prop' ? 'tree' : k === 'staff' ? 'person' : k === 'building' ? 'house' : k === 'barrier' ? 'wall' : 'ground', 'por-none'); }
  pump(ms: number) {
    const end = performance.now() + ms;
    while (this.queue.length && performance.now() < end) {
      const q = this.queue.shift()!; let url = this.done.get(q.key);
      if (url == null) { try { url = this.game.view.portrait(q.kind, q.id, q.px) || ''; } catch { url = ''; } this.done.set(q.key, url); }
      if (url) q.img.src = url; else q.img.replaceWith(this.stand(q.kind));
    }
  }
}

export function createUi(root: HTMLElement, game: Game): Ui {
  const prefs = loadPrefs(), portraits = new Portraits(game), keys = new Set<string>(), world = h('div', { class: 'world' });
  let playing = false, wanted = false, overlay: OverlayId = 'none', following: Ref | null = null, grid = false, clock = 0, detach: (() => void) | null = null, bound: Sim | null = null;
  root.classList.add('mm'); root.append(world);

  let raised = 0;                                            // pixels the picture has been moved up for the catalog

  const app: App = {
    game, root, prefs, tools: null as unknown as Tools,
    sim: () => { if (!game.sim) throw new Error('No zoo is open.'); return game.sim; }, playing: () => playing && !!game.sim,
    sfx: (s: Sfx, o) => game.audio.play(s, o), toast: (t, tone, go, ms) => hud.toast(t, tone, go, ms), ask: q => dialogs.ask(q),
    run(cmd: Command, sfx?: Sfx): Outcome { const name = cmd.type === 'transferAnimal' ? app.sim().d.byId.animal(cmd.id)?.name : '', o = app.sim().apply(cmd); if (o.ok) { app.tools.note(cmd, name); if (sfx) app.sfx(sfx); } else { app.sfx('deny'); app.toast(o.reason ?? 'That cannot be done here.', 'bad'); } return o; },
    selected: () => inspect.current(),
    select(ref, tab) { if (following && (!ref || ref.type !== following.type || ref.id !== following.id)) app.follow(null); inspect.open(ref, tab); game.view.select(ref); if (ref?.type === 'animal') { const a = app.sim().d.byId.animal(ref.id); if (a) app.sfx('animal', { species: a.species }); } dock.update(); if (ref) uncover(ref); },
    show(ref) { const p = refPoint(app.sim(), ref); if (narrow()) books.open(null); app.select(ref); if (p) aim(p.x, p.y); },
    go(x, y) { if (narrow()) books.open(null); app.follow(null); aim(x, y); },
    follow(ref) { if (!ref && !following) return; following = ref; game.view.follow(ref); root.classList.toggle('following', !!ref); }, following: () => following,
    book: (t, a) => { hud.closePop(); books.open(t, a); }, bookOpen: () => books.current(),
    dock: (c, item, suits) => { books.open(null); makeRoom(() => dock.open(c, item, suits)); }, dockOpen: () => dock.category(),
    overlay: () => overlay, setOverlay(o) { overlay = o; game.view.setOverlay(o); root.dataset.overlay = o; const l = OVERLAY[o]; legend.replaceChildren(h('b', null, l.name), legendText, l.ramp ? h('span', { class: 'ramp' }, l.ends![0], h('i', { style: `background:linear-gradient(90deg,${l.ramp.join()})` }), l.ends![1]) : ''); legend.hidden = o === 'none'; explain(); },
    portrait: (k, id, cls) => portraits.make(k, id, cls), letter: id => post.open(id), postLog: b => post.history(b), menu: () => dialogs.menu(toTitle), saveDialog: m => dialogs.saves(m, loaded), settings: () => dialogs.settings(), help: () => dialogs.help(),
    prefsChanged() { savePrefs(prefs); applyPrefs(); if (playing && game.sim && !prefs.coachDone && !coach.active()) coach.start(game.sim); }, touch: () => app.tools.touch,
  };
  const narrow = () => root.clientWidth < 1000;
  /** Bring a spot to the middle of the picture that is left once the bars and the open panel have taken their share. */
  function aim(x: number, y: number, zoom?: number) {
    const all = world.getBoundingClientRect(), panel = inspect.el.getBoundingClientRect(), top = Math.max(hud.rail.getBoundingClientRect().bottom, narrow() ? coach.el.getBoundingClientRect().bottom : 0), side = panel.width > 0 && panel.left > all.left + 40;
    const right = side ? panel.left : all.right, foot = Math.min(dock.el.getBoundingClientRect().top, panel.width > 0 && !side ? panel.top : Infinity);
    const left = narrow() || hud.left.hidden ? all.left : hud.left.getBoundingClientRect().right;
    offCentre(x, y, (all.right - right - left + all.left) / 2, (all.top + all.bottom - top - foot) / 2, zoom);
  }
  /** The panel about a thing must not lie on top of it. */
  function uncover(ref: Ref) {
    const p = refPoint(app.sim(), ref), b = inspect.el.getBoundingClientRect(); if (!p || !b.width || following) return;
    const s = game.view.project(p.x, p.y); if (s.x > b.left - 12 && s.y > b.top - 12) aim(p.x, p.y);
  }
  /** Glide until the spot sits this many pixels left of and above the middle of the picture. */
  function offCentre(x: number, y: number, px: number, py: number, zoom?: number) {
    const v = game.view, k = zoom ? zoom / v.center().zoom : 1, dx = px * k, dy = py * k, o = v.project(x, y), a = v.project(x + 1, y), b = v.project(x, y + 1), ux = a.x - o.x, uy = a.y - o.y, wx = b.x - o.x, wy = b.y - o.y, det = ux * wy - wx * uy;
    if (Math.abs(det) < 1e-6) v.focus(x, y, zoom); else v.focus(x + (dx * wy - dy * wx) / det, y + (dy * ux - dx * uy) / det, zoom);
  }
  /** The catalogue takes the lower part of the picture when it opens. Move the zoo up out of its way, and back again after. */
  function makeRoom(f: () => void) {
    f(); const c = dock.category(), open = playing && root.clientWidth >= 720 && !!c && c !== 'clear', by = open ? raised || dock.tray.offsetHeight / 2 : 0, step = by - raised; raised = by;
    if (!step || following) return; const at = game.view.center(); offCentre(at.x, at.y, 0, step);
  }
  const legend = h('div', { class: 'legend', hidden: true, role: 'status' }), legendText = h('span', { class: 'legend-t' });
  /** The words beside the colors. With an animal chosen, exposure is told from where that animal stands. */
  function explain() {
    if (overlay === 'none') return; const r = inspect.current(), a = overlay === 'exposure' && r?.type === 'animal' ? app.sim().d.byId.animal(r.id) : undefined;
    const e = overlay === 'exposure' && r?.type === 'exhibit' ? app.sim().d.byId.exhibit(r.id) : undefined, p = e && readPair(app.sim(), e);
    const t = e && p ? `${e.name}: ${lower(pairLine(p))}. Pink ground is where the crowd presses.` : a && !a.escaped ? ringWords(a.name, api.exposureOn(app.sim(), a)) : overlay === 'exposure' && app.sim().state.animals.length ? `${OVERLAY[overlay].blurb} ${app.touch() ? 'Tap' : 'Click'} an animal to see its ring.` : OVERLAY[overlay].blurb;
    if (legendText.textContent !== t) legendText.textContent = t;
  }
  app.tools = new Tools(app, world);
  const hud = new Hud(app), dock = new Dock(app, from => hud.popover(from, 'Overlays', b => hud.overlayCard(b)), () => hud.toggleMap()), inspect = new Inspector(app), books = new Books(app, t => { if (t === 'messages') hud.read(); if (t) { hud.closePop(); if (dock.category()) makeRoom(() => dock.open(null)); if (narrow()) app.select(null); } }), dialogs = new Dialogs(app), coach = new Coach(app), post = new Post(app, dialogs);
  const title = new Title(app, dialogs, begin, loaded);
  hud.left.children[0].after(post.el, coach.el); hud.rail.after(legend);
  root.append(inspect.el, books.el, dock.el, title.el);

  function applyPrefs() { game.audio.setMusic(prefs.music); game.audio.setEffects(prefs.effects); game.view.quality(prefs.quality); document.documentElement.classList.toggle('mm-still', prefs.still); document.documentElement.classList.toggle('mm-large', prefs.size === 'large'); }
  /** A first day starts with the clock stopped, and so does a posting whose brief has just been `read` on the title page: there is a place to look over. Otherwise the brief comes first, and opening the gate starts the clock. */
  function begin(n: NewGame, read = false) {
    wanted = true; dialogs.release(); game.start(n);
    if (coach.active()) game.setSpeed(0); else if (read) { game.setSpeed(0); hud.toast(`The gate of ${n.zooName} is still shut. Look the place over, and press play when you are ready.`, 'info', undefined, 9000); } else if (n.scenario.goals.length) dialogs.brief();
  }
  function loaded() { if (!playing) { wanted = true; ui.simChanged(); } if (!game.speed()) hud.toast('The clock is stopped where you left it. Press play when you are ready.'); }
  function toTitle(next?: ScenarioDef) { game.quitToTitle(); enter(false, next); }
  /** Where to look first: from the gate towards the nearest yard, or over the empty ground beside the walk. */
  function opening(s: Sim) {
    const e = s.state.entrance, near = s.state.exhibits.map(x => centreOf(s, x)).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
    return near ? { x: (e.x + 2 * near.x) / 3, y: (e.y + 2 * near.y) / 3 } : narrow() ? { x: e.x - 1.5, y: e.y - 4.5 } : { x: e.x - 3, y: e.y - 8 };
  }
  function enter(play: boolean, next?: ScenarioDef) {
    playing = play; root.classList.toggle('playing', play); app.tools.reset(); dock.reset(); raised = 0; hud.closePop(); app.setOverlay('none'); following = null; post.reset(); root.classList.remove('following'); game.view.follow(null); inspect.open(null); if (books.current()) books.open(null); if (game.sim) game.view.select(null); keys.clear();
    if (play) title.hide(); else { coach.stop(); hud.clearNews(); title.show(next); }
  }
  /** A sim arrives from the title page (wanted), or replaces the one being played. Anything else is scenery behind the title. */
  const ui: Ui = {
    simChanged() {
      if (bound !== game.sim) { detach?.(); detach = null; bound = game.sim; if (bound) { const s = bound, off = [hud.attach(s), s.on('outcome', e => { if (playing) { app.setOverlay('none'); app.tools.set(null); app.select(null); } setTimeout(() => { if (game.sim === s && playing) dialogs.outcome(e.outcome === 'won', toTitle); }, 700); })]; detach = () => { for (const f of off) f(); }; } }
      if (!game.sim) { if (playing) enter(false); return; }
      if (wanted || playing) { wanted = false; enter(true); dialogs.release(); coach.start(game.sim); refresh(); const p = opening(game.sim); aim(p.x, p.y, Math.min(30, Math.max(14, root.clientWidth / 26))); }   // a finger needs bigger tiles than a mouse
    },
    toast: (t, tone) => hud.toast(t, tone),
    frame(dt) {
      if (!playing || !game.sim) { title.frame(dt); portraits.pump(6); return; }
      pan(dt); app.tools.frame(dt); hud.frame(dt); portraits.pump(5); clock += dt; if (clock >= REFRESH) { clock = 0; refresh(); }
    },
  };
  function refresh() { notePairs(app.sim()); post.update(); hud.update(); dock.update(); inspect.update(); books.update(); coach.update(); explain(); }
  function pan(dt: number) { if (!keys.size) return; const s = 900 * dt, x = (keys.has('l') ? 1 : 0) - (keys.has('r') ? 1 : 0), y = (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0); if (x || y) { app.follow(null); game.view.pan(x * s, y * s); app.tools.nudge(); } }

  /* ---- keys ---- */
  const MOVE: Record<string, string> = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd' };
  const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.matches('input:not([type=checkbox]):not([type=range]),textarea,select') || t.isContentEditable);
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (typing(e.target) && !dialogs.open()) { e.preventDefault(); (e.target as HTMLElement).blur(); return; } if (dialogs.back() || (!playing && title.back()) || hud.closePop()) e.preventDefault(); else if (playing) { e.preventDefault(); if (app.tools.cancel()) return; if (books.current()) books.open(null); else if (inspect.current()) app.select(null); else if (dock.category()) app.dock(null); else app.menu(); } return; }
    if (typing(e.target) || !playing || dialogs.open()) return;
    const onButton = document.activeElement instanceof HTMLElement && document.activeElement.matches('button:focus-visible,summary:focus-visible,input:focus-visible');
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.shiftKey) { e.preventDefault(); app.tools.undo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!onButton && app.tools.tool) { const a = e.code.startsWith('Arrow') ? MOVE[e.code] as Arrow : null; if (a ? app.tools.step(a, e.shiftKey ? 5 : 1) : e.key === 'Enter' && !e.repeat && app.tools.press()) { e.preventDefault(); return; } }
    const m = MOVE[e.code]; if (m && !(onButton && e.code.startsWith('Arrow'))) { keys.add(m); if (e.code.startsWith('Arrow')) e.preventDefault(); return; }
    if (e.repeat) return;
    const v = game.view;
    if (e.code === 'Space') { if (onButton) return; e.preventDefault(); game.togglePause(); refresh(); }
    else if (e.key === '?' || e.key === 'F1') { e.preventDefault(); app.help(); }
    else if (e.code === 'KeyQ' || e.key === ',') { v.rotate(-1); app.tools.nudge(); } else if (e.code === 'KeyE' || e.key === '.') { v.rotate(1); app.tools.nudge(); }
    else if (e.code === 'KeyR') { if (app.tools.tool?.kind === 'building') app.tools.rotate(e.shiftKey ? -1 : 1); }
    else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') { game.setSpeed(e.code === 'Digit1' ? 1 : e.code === 'Digit2' ? 3 : 8); refresh(); }
    else if (e.code === 'KeyX' || e.key === 'Delete') app.dock(dock.category() === 'clear' ? null : 'clear');
    else if (e.code === 'KeyG') { grid = !grid; v.showGrid(grid); app.sfx('click'); } else if (e.code === 'KeyM') hud.toggleMap();
    else if (e.code === 'KeyO') { app.setOverlay(OVERLAYS[(OVERLAYS.indexOf(overlay) + (e.shiftKey ? OVERLAYS.length - 1 : 1)) % OVERLAYS.length]); app.sfx('click'); refresh(); }
    else if (e.key === '+' || e.key === '=') v.zoomBy(1.25); else if (e.key === '-') v.zoomBy(0.8);
  });
  addEventListener('keyup', e => { const m = MOVE[e.code]; if (m) keys.delete(m); }); addEventListener('blur', () => keys.clear());
  root.addEventListener('focusin', e => { if (!(e.target instanceof HTMLElement) || reducedMotion()) return; if (e.target.matches('.card:focus-visible')) e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  root.addEventListener('contextmenu', e => { if (!typing(e.target)) e.preventDefault(); });
  game.onChange(() => { if (playing && game.sim) hud.update(); });

  applyPrefs(); title.show();
  return ui;
}
