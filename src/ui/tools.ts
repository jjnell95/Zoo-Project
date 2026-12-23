// Everything the player does to the ground: pointer handling, tool strokes, ghosts and the running cost beside the cursor.
import type { BarrierId, BuildingId, Command, Ghost, Outcome, PathId, Pick, PropId, Rot, SpeciesId, StaffRole, TerrainId } from '../core/types.ts';
import type { Sfx } from '../core/game.ts';
import { BARRIERS, BUILDINGS, PATHS, PATH_IDS, PROPS, SPECIES, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { clamp, edgeTiles, footprint, frontTile, hEdge, idx, inside, tileEdges } from '../core/grid.ts';
import { brushTiles, edgeRun, edgesIn, matePlace, pathTiles, perimeter, rectOf, rectTiles, scatterAt, snapProp, strokeTiles, type Pt } from './geom.ts';
import { api } from './simapi.ts';
import { frontOpen, speciesName, topComplaint } from './parts.ts';
import { FACING, ROLE, cap, inline, join, lower, money, plural, scoreWord, mark } from './text.ts';
import { h } from './dom.ts';
import type { App } from './app.ts';

export type ClearWhat = 'all' | 'props' | 'buildings' | 'paths' | 'barriers';
export type Tool =
  | { kind: 'barrier'; id: BarrierId } | { kind: 'terrain'; id: TerrainId } | { kind: 'sculpt'; op: 'raise' | 'lower' | 'level' }
  | { kind: 'path'; id: PathId } | { kind: 'prop'; id: PropId } | { kind: 'building'; id: BuildingId; move?: number }
  | { kind: 'animal'; id: SpeciesId } | { kind: 'moveAnimal'; animal: number } | { kind: 'staff'; id: StaffRole } | { kind: 'moveStaff'; staff: number }
  | { kind: 'gate'; exhibit: number } | { kind: 'clear' };
export type Sex = 'm' | 'f' | 'pair';
/** 'yard' covers the whole yard under the pointer, and paints like a broad brush outside one. */
export type Brush = 1 | 2 | 3 | 5 | 'rect' | 'yard';
export interface ToolOpts { barrier: 'run' | 'yard'; brush: Brush; brushSet: boolean; dig: Exclude<Brush, 'yard'>; pathWidth: 1 | 2 | 3; scatter: boolean; scatterBrush: 3 | 5 | 7; rot: Rot; rotSet: boolean; sex: Sex; clear: ClearWhat }

interface Plan { cmds: Command[]; ghost: Ghost | null; note: string; free?: string; warn?: string; forecast?: Forecast | null; front?: { x: number; y: number; open: boolean } }
/** `risk` is empty when the fence will hold. `first` is what the animal would complain about first. */
export interface Forecast { exhibit: string; species: SpeciesId; score: number; first: { label: string; advice: string } | null; risk: string; total: number; tank: boolean }
/** What the cost tag and the tool strip both show. */
export interface Readout { cost: string; note: string; bad: string; warn: string; forecast: Forecast | null; ready: boolean }
interface Stroke { a: Pick; seen: Set<number>; last: Pt; items: { x: number; y: number }[]; xFirst: boolean | null }
interface Ptr { x: number; y: number; sx: number; sy: number; type: string; mode: 'none' | 'tool' | 'pan' | 'pinch'; button: number; moved: boolean; held: boolean }

const SOUND: Record<Tool['kind'], Sfx> = { barrier: 'fence', terrain: 'path', sculpt: 'path', path: 'path', prop: 'plant', building: 'place', animal: 'animal', moveAnimal: 'animal', staff: 'good', moveStaff: 'place', gate: 'fence', clear: 'demolish' };
/** Placed with one press: on a touch screen these wait for a confirming tap so the forecast can be read first. */
const single = (t: Tool) => t.kind === 'building' || t.kind === 'animal' || t.kind === 'moveAnimal' || t.kind === 'staff' || t.kind === 'moveStaff' || t.kind === 'gate';
/** Put away after one use, so the next click on an animal looks at it and does not buy another. Shift keeps it in hand. */
const once = (t: Tool) => single(t) && !(t.kind === 'building' && !t.move && BUILDINGS[t.id].onPath);
/** What was last done, for the player who wants it back. Building can be taken back. What `stays` says why it cannot. */
type Deed = { undo: string } | { stays: string };
const DEEDS = 60;                                            // as many as the zoo itself remembers
/** Which way on the ground an arrow key goes: the tile side whose direction on the screen is nearest to this one. */
export type Arrow = 'l' | 'r' | 'u' | 'd';
const ARROW: Record<Arrow, [number, number]> = { r: [2, 1], d: [-2, 1], l: [-2, -1], u: [2, -1] };
const NOTHING: Readout = { cost: '', note: '', bad: '', warn: '', forecast: null, ready: false };

export class Tools {
  tool: Tool | null = null;
  opts: ToolOpts = { barrier: 'yard', brush: 'yard', brushSet: false, dig: 2, pathWidth: 1, scatter: false, scatterBrush: 3, rot: 0, rotSet: false, sex: 'pair', clear: 'all' };
  readout: Readout = NOTHING;
  /** Set when the last pointer was a finger. */
  touch = false;
  /** The view has been moved by hand with a tool out, so the player knows how. */
  shifted = false;
  private hold = false; private used = false;              // Space is down, and whether the view has been taken hold of since
  private ptrs = new Map<number, Ptr>();
  private at: { x: number; y: number } | null = null;     // latest pointer spot
  private dirty = false; private stale = 0; private shift = false;
  private rest: { x: number; y: number } | null = null;    // where the last thing was put down: no second one until the pointer leaves
  private pick: Pick | null = null; private stroke: Stroke | null = null;
  private pinned: Pick | null = null;                      // a touch placement waiting to be confirmed
  private salt = 1; private pinch: { d: number; x: number; y: number } | null = null;
  private plan: Plan | null = null; private keyFore = ''; private fore: Forecast | null = null;
  private tag: HTMLElement; private tagKey = ''; private listeners = new Set<() => void>();
  private front: HTMLElement; private moves: { gone: number; made: number }[] = []; private deeds: Deed[] = [];
  private cursor: Pt | null = null; private home: Pt | null = null;   // the tile the arrow keys are on, and where they were last
  private aloud = h('div', { class: 'sr', role: 'status' });

  constructor(private app: App, private world: HTMLElement) {
    this.tag = h('div', { class: 'tag', hidden: true, 'aria-hidden': 'true' }); this.front = h('div', { class: 'front-mark', hidden: true, 'aria-hidden': 'true' }, h('span')); app.root.append(this.front, this.tag, this.aloud);
    world.addEventListener('pointerdown', e => this.down(e)); world.addEventListener('pointermove', e => this.move(e));
    world.addEventListener('pointerup', e => this.up(e, true)); world.addEventListener('pointercancel', e => this.up(e, false));
    world.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !this.ptrs.size && !this.cursor) { this.at = null; this.clearGhost(); } });
    world.addEventListener('contextmenu', e => e.preventDefault()); world.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });   // the middle button moves the view, and must not start the browser scrolling
    world.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // or the click that follows a tap lands on the panel the tap has just opened
    world.addEventListener('wheel', e => { e.preventDefault(); if (!app.playing()) return; const px = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY; app.game.view.zoomBy(Math.exp(-px * 0.0016), e.clientX, e.clientY); this.dirty = true; }, { passive: false });
  }
  /** At work on the ground with a tool in hand: on a short screen the catalog folds away until it is asked for. */
  private work() { if (this.tool) this.app.root.classList.add('fold'); }
  /** While a stroke is drawn the panels over the ground fade, so the far end can be seen. */
  private drawing(on: boolean) { this.app.root.classList.toggle('drawing', on); }
  onChange(cb: () => void) { this.listeners.add(cb); }
  private changed() { for (const cb of this.listeners) cb(); }

  set(t: Tool | null) {
    const same = JSON.stringify(t) === JSON.stringify(this.tool);
    if (!same) { this.opts.rotSet = false; if (t?.kind === 'building' && t.move) { const b = this.app.sim().d.byId.building(t.move); if (b) { this.opts.rot = b.rot; this.opts.rotSet = true; } } }
    if (t?.kind === 'terrain' && !this.opts.brushSet) this.opts.brush = TERRAIN[t.id].water ? 2 : 'yard';   // a pond is dug to measure
    this.tool = t; this.stroke = null; this.pinned = null; this.rest = null; this.shifted = false; if (!t && this.cursor) { this.cursor = null; this.at = null; } this.clearGhost(); this.dirty = !!this.at; this.app.root.classList.toggle('has-tool', !!t); if (!t) this.app.root.classList.remove('fold'); this.changed();
  }
  /** Step back once: drop the stroke, then the tool. True if something was cancelled. */
  cancel(): boolean {
    if (this.stroke) { this.stroke = null; this.dirty = true; for (const p of this.ptrs.values()) if (p.mode === 'tool') p.mode = 'none'; return true; }
    if (this.pinned) { this.pinned = null; this.clearGhost(); this.changed(); return true; }
    if (this.tool) { this.set(null); this.app.sfx('close'); return true; }
    return false;
  }
  rotate(d: 1 | -1 = 1) { this.opts.rot = ((this.opts.rot + d + 4) % 4) as Rot; this.opts.rotSet = true; this.dirty = true; this.changed(); this.app.sfx('click'); }
  setOpts(o: Partial<ToolOpts>) { Object.assign(this.opts, o); this.dirty = true; this.changed(); }
  /** What undo would take back, for the button's label. */
  undoing(): string { const d = this.deeds[this.deeds.length - 1]; return !d || !this.app.sim().canUndo() ? '' : 'undo' in d ? d.undo : ''; }
  /** Keep a note of something done, wherever it was ordered from. */
  note(cmd: Command, name = '') { const d: Deed | null = cmd.type === 'removeBuilding' ? { undo: 'the demolition' } : cmd.type === 'transferAnimal' ? { stays: `${name || 'That animal'} has left for another zoo.` } : null; if (d) this.done(d); }
  private done(d: Deed) { this.deeds.push(d); if (this.deeds.length > DEEDS) this.deeds.shift(); }
  /** Take back the last piece of building. A moved building goes back in one step, though the zoo counts it as two.
   *  Animals and staff are nobody's to take back, so the first press says so, and only another one goes on to what was built before them. */
  undo(): boolean {
    const top = this.deeds[this.deeds.length - 1];
    if (top && 'stays' in top) { while (this.deeds.length && 'stays' in this.deeds[this.deeds.length - 1]) this.deeds.pop(); const next = this.undoing(); this.app.sfx('deny'); this.app.toast(`${top.stays} ${next ? `Undo again takes back ${next}, from before that.` : 'There is nothing else to undo.'}`); return false; }
    const sim = this.app.sim(), here = (id: number) => !!sim.d.byId.building(id), last = this.moves[this.moves.length - 1], was = !!last && here(last.made), o = sim.undo();
    if (!o.ok) { if (!sim.canUndo()) this.deeds = []; this.app.sfx('deny'); this.app.toast(o.reason ?? 'There is nothing to undo.'); return false; }
    if (was && !here(last.made)) { this.moves.pop(); if (!here(last.gone)) sim.undo(); }
    this.deeds.pop(); this.app.sfx('demolish'); if (top) this.app.toast(`Took back ${(top as { undo: string }).undo}${o.cost < 0 ? `. ${money(-o.cost)} is back in the bank` : ''}.`, 'info', undefined, 2600); this.nudge(); return true;
  }
  /** Space goes down or comes up. While it is down a drag moves the view, whatever is in hand. Coming up, true if there was such a drag. */
  grip(on: boolean): boolean {
    if (on === this.hold) return false; if (on && [...this.ptrs.values()].some(p => p.mode === 'tool')) return false;
    this.hold = on; this.app.root.classList.toggle('grip', on); if (on) { this.used = false; if (this.tool && !this.pinned) this.clearGhost(); } else this.dirty = true; return !on && this.used;
  }
  /** Something else moved the world: look again. */
  nudge() { this.dirty = true; }

  /* ---- keys ---- */
  /** Move the tile cursor. The first press puts it on the ground: where it was last, or in the middle of the picture. False with empty hands. */
  step(dir: Arrow | null, by = 1): boolean {
    if (!this.tool || this.ptrs.size) return false; const w = this.app.sim().state.world, v = this.app.game.view;
    this.touch = false; this.app.root.classList.remove('is-touch'); this.pinned = null; this.rest = null; this.work();
    if (!this.cursor) { const c = v.center(), from = this.home ?? (this.at && this.safePick(this.at.x, this.at.y)?.tile) ?? { x: Math.floor(c.x), y: Math.floor(c.y) }; this.cursor = { x: clamp(from.x, 0, w.w - 1), y: clamp(from.y, 0, w.h - 1) }; }
    else if (dir) {
      const { x, y } = this.cursor, o = v.project(x, y), [ax, ay] = ARROW[dir], way = ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const).map(([dx, dy]) => { const p = v.project(x + dx, y + dy); return { dx, dy, fit: (p.x - o.x) * ax + (p.y - o.y) * ay }; }).sort((p, q) => q.fit - p.fit)[0];
      this.cursor = { x: clamp(x + way.dx * by, 0, w.w - 1), y: clamp(y + way.dy * by, 0, w.h - 1) };
    }
    this.home = this.cursor; this.inView(); this.refresh(); return true;
  }
  /** Enter: put it down, or begin a stroke and then end it. False with empty hands. */
  press(): boolean {
    const t = this.tool; if (!t) return false; if (!this.cursor) return this.step(null);
    this.rest = null; this.look();
    if (single(t) || this.stroke) { this.refresh(); this.commit(); this.stroke = null; } else this.begin();
    if (this.tool) this.refresh(); return true;
  }
  byKey() { return !!this.cursor; }
  /** Bring the picture along when the cursor nears its edge. */
  private inView() {
    const c = this.cursor!, v = this.app.game.view, p = v.project(c.x + 0.5, c.y + 0.5), all = this.world.getBoundingClientRect(), box = (q: string) => { const r = this.app.root.querySelector(q)?.getBoundingClientRect(); return r?.width ? r : null; };
    const side = box('.inspect'), left = all.left + 90, right = (side && side.left > all.left + 40 ? side.left : all.right) - 90, top = (box('.rail')?.bottom ?? all.top) + 70, foot = (box('.dock')?.top ?? all.bottom) - 90;
    const dx = p.x < left ? left - p.x : p.x > right ? right - p.x : 0, dy = p.y < top ? top - p.y : p.y > foot ? foot - p.y : 0; if (dx || dy) { this.app.follow(null); v.pan(dx, dy); }
  }
  /** What the pointer would report from the middle of the cursor's tile. Lines of fence run along its north side. */
  private under(c: Pt): Pick {
    const w = this.app.sim().state.world, t = this.tool, line = t?.kind === 'barrier' && this.opts.barrier === 'run', own = t?.kind === 'gate' ? t.exhibit : 0, d = this.app.sim().d;
    const fenced = t?.kind === 'gate' || (t?.kind === 'clear' && this.opts.clear === 'barriers') ? tileEdges(w, c.x, c.y).find(e => w.barrier[e] && (!own || edgeTiles(w, e).some(q => q >= 0 && d.exhibitAt[q] === own))) : undefined;
    return { tile: { ...c }, fx: c.x + (line ? 0 : 0.5), fy: c.y + (line ? 0 : 0.5), edge: fenced ?? hEdge(w, c.x, c.y), ref: null };
  }

  /* ---- pointers ---- */
  private down(e: PointerEvent) {
    if (!this.app.playing()) return; this.cursor = null;
    (document.activeElement as HTMLElement | null)?.blur?.();
    try { this.world.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    this.shift = e.shiftKey; this.touch = e.pointerType === 'touch'; this.app.root.classList.toggle('is-touch', this.touch);
    const p: Ptr = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, type: e.pointerType, mode: 'none', button: e.button, moved: false, held: this.hold };
    this.ptrs.set(e.pointerId, p); this.at = { x: e.clientX, y: e.clientY };
    if (this.ptrs.size === 2 && this.touch) {                 // second finger: whatever the first was doing, it is a camera move now
      this.stroke = null; for (const q of this.ptrs.values()) q.mode = 'pinch'; this.pinch = null; this.clearGhost(); return;
    }
    if (e.button !== 0 || !this.tool || this.hold) { p.mode = 'pan'; this.used ||= this.hold; this.app.follow(null); return; }
    p.mode = 'tool'; this.work(); if (!single(this.tool)) this.rest = null; this.look();
    if (!single(this.tool)) { this.begin(); this.drawing(!!this.stroke); }
    this.dirty = true;
  }
  private move(e: PointerEvent) {
    if (!this.app.playing()) return;
    const p = this.ptrs.get(e.pointerId);
    if (!p) { if (this.cursor && !e.movementX && !e.movementY) return; if (this.cursor) { this.cursor = null; this.stroke = null; } if (e.pointerType !== 'touch') { this.at = { x: e.clientX, y: e.clientY }; this.dirty = !!this.tool && !this.hold; if (!this.hold) this.work(); } return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (!p.moved && Math.hypot(p.x - p.sx, p.y - p.sy) > (p.type === 'touch' ? 9 : 4)) { p.moved = true; if (p.mode === 'pan') { this.clearHeld(); this.app.game.view.pan(p.x - p.sx - dx, p.y - p.sy - dy); this.app.root.classList.add('panning'); } }
    if (p.mode === 'pan' && p.moved) { this.app.game.view.pan(dx, dy); return; }
    if (p.mode === 'pinch') { this.pinchMove(); return; }
    if (p.mode === 'tool' && e.buttons & 2) { this.cancel(); p.mode = 'none'; return; }   // the other button, pressed halfway through a drag
    if (p.mode === 'tool') { this.at = { x: e.clientX, y: e.clientY }; this.dirty = true; }
  }
  /** The view is on the move: what the tool would do is of no interest until it stops. */
  private clearHeld() { if (!this.tool) return; this.shifted = true; if (!this.pinned) this.clearGhost(); }
  private pinchMove() {
    const [a, b] = [...this.ptrs.values()]; if (!a || !b) return;
    const d = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, v = this.app.game.view;
    if (this.pinch) { this.shifted ||= !!this.tool; v.pan(x - this.pinch.x, y - this.pinch.y); v.zoomBy(d / this.pinch.d, x, y); }
    this.pinch = { d, x, y };
  }
  private up(e: PointerEvent, ok: boolean) {
    const p = this.ptrs.get(e.pointerId); if (!p) return; this.ptrs.delete(e.pointerId); this.app.root.classList.remove('panning'); this.drawing(false);
    if (p.type === 'touch' && p.mode !== 'tool') this.at = null;   // a finger that has been lifted points at nothing
    if (p.mode === 'pinch') { this.pinch = null; for (const q of this.ptrs.values()) q.mode = 'none'; return; }
    if (!ok) { this.stroke = null; this.clearGhost(); return; }
    if (p.mode === 'pan') {
      if (p.moved) return;
      if (p.button === 2) { if (!this.cancel()) this.app.select(null); return; }
      if (p.button === 0 && !p.held) { const hit = this.safePick(p.x, p.y); this.app.sfx('click'); this.app.select(hit?.ref ?? null); }
      return;
    }
    if (p.mode !== 'tool' || !this.tool) return;
    this.at = { x: p.x, y: p.y }; this.refresh();
    if (single(this.tool)) {
      if (p.type === 'touch') { this.pinned = this.pick; this.changed(); this.refresh(); }
      else this.commit();
    } else if (this.stroke) { this.commit(); this.stroke = null; }
    if (p.type === 'touch' && !this.pinned) { this.at = null; this.clearGhost(); } else this.dirty = true;
  }
  private safePick(x: number, y: number): Pick | null { try { return this.app.game.view.pick(x, y); } catch { return null; } }
  private look() { if (this.cursor) { this.pick = this.under(this.cursor); this.at = this.app.game.view.project(this.cursor.x + 0.5, this.cursor.y + 0.5); } else if (this.at) this.pick = this.safePick(this.at.x, this.at.y); }

  /* ---- strokes ---- */
  private begin() {
    const p = this.pick; if (!p?.tile) return;
    this.stroke = { a: p, seen: new Set(), last: p.tile, items: [], xFirst: null }; this.extend();
  }
  private extend() {
    const s = this.stroke, p = this.pick, t = this.tool; if (!s || !p?.tile || !t) return;
    const w = this.app.sim().state.world;
    if (s.xFirst == null || (p.tile.x === s.a.tile!.x && p.tile.y === s.a.tile!.y)) { const dx = Math.abs(p.fx - s.a.fx), dy = Math.abs(p.fy - s.a.fy); s.xFirst = Math.max(dx, dy) < 0.4 ? null : dx >= dy; }
    const size = t.kind === 'prop' ? (this.opts.scatter ? this.opts.scatterBrush : 1) : this.width(t);
    for (const q of strokeTiles(s.last, p.tile)) for (const i of brushTiles(w, q, size)) {
      if (t.kind === 'prop') {
        if (s.seen.has(i)) continue; s.seen.add(i);
        if (this.opts.scatter) { const at = scatterAt({ x: i % w.w, y: (i / w.w) | 0 }, PROPS[t.id].size, this.salt); if (at) s.items.push(at); }
      } else s.seen.add(i);
    }
    if (t.kind === 'prop' && !this.opts.scatter) { const at = snapProp(p.fx, p.fy, PROPS[t.id].size); if (!s.items.some(i => i.x === at.x && i.y === at.y) && (!s.items.length || Math.hypot(at.x - s.items[s.items.length - 1].x, at.y - s.items[s.items.length - 1].y) >= (PROPS[t.id].size === 2 ? 1 : 0.5))) s.items.push(at); }
    s.last = p.tile;
  }

  private width(t: Tool): number { const b = t.kind === 'sculpt' ? this.opts.dig : this.opts.brush; return b === 'yard' ? 3 : b === 'rect' ? 1 : b; }

  /** What would happen if the player let go now. */
  private planFor(p: Pick): Plan | null {
    const t = this.tool; if (!t) return null;
    const sim = this.app.sim(), w = sim.state.world, s = this.stroke, tile = p.tile, o = this.opts;
    if (!tile && t.kind !== 'barrier') return null;
    switch (t.kind) {
      case 'barrier': {
        let edges: number[], note = '';
        if (o.barrier === 'yard' && tile) { const r = s?.a.tile ? rectOf(w, s.a.tile, tile) : { x: tile.x, y: tile.y, w: 1, h: 1 }; edges = perimeter(w, r); note = `${r.w} by ${r.h} yard, ${plural(r.w * r.h, 'tile')}`; }
        else if (s) { const a = { x: Math.round(s.a.fx), y: Math.round(s.a.fy) }, b = { x: Math.round(p.fx), y: Math.round(p.fy) }; edges = edgeRun(w, a, b, s.xFirst ?? true); if (!edges.length) edges = [s.a.edge]; note = plural(edges.length, 'length'); }
        else { edges = [p.edge]; note = BARRIERS[t.id].name; }
        edges = edges.filter(e => e >= 0);
        return edges.length ? { cmds: [{ type: 'barrier', edges, barrier: t.id }], ghost: { kind: 'edges', edges, barrier: t.id }, note } : null;
      }
      case 'terrain': case 'sculpt': {
        const from = s?.a.tile ?? tile!, brush = t.kind === 'sculpt' ? o.dig : o.brush, yard = brush === 'yard' ? sim.d.byId.exhibit(sim.d.exhibitAt[idx(w, from.x, from.y)]) : undefined;
        const tiles = yard ? yard.tiles : brush === 'rect' ? rectTiles(w, from, tile!) : s ? [...s.seen] : brushTiles(w, tile!, this.width(t));
        const cmd: Command = t.kind === 'terrain' ? { type: 'terrain', tiles, terrain: t.id } : { type: 'sculpt', tiles, op: t.op, ...(t.op === 'level' ? { level: w.heights[from.y * (w.w + 1) + from.x] } : {}) };
        return { cmds: [cmd], ghost: { kind: 'tiles', tiles, color: t.kind === 'terrain' ? TERRAIN[t.id].color : undefined }, note: yard ? `All of ${yard.name}, ${plural(tiles.length, 'tile')}` : plural(tiles.length, 'tile') };
      }
      case 'path': {
        const tiles = s ? pathTiles(w, s.a.tile!, tile!, s.xFirst ?? true, o.pathWidth) : brushTiles(w, tile!, o.pathWidth);
        return { cmds: [{ type: 'path', tiles, path: t.id }], ghost: { kind: 'tiles', tiles, color: PATHS[t.id].color }, note: plural(tiles.length, 'tile') };
      }
      case 'prop': {
        const d = PROPS[t.id];
        const items = s ? s.items : o.scatter ? brushTiles(w, tile!, o.scatterBrush).map(i => scatterAt({ x: i % w.w, y: (i / w.w) | 0 }, d.size, this.salt)).filter((i): i is Pt => !!i) : [snapProp(p.fx, p.fy, d.size)];
        if (!items.length) return { cmds: [], ghost: { kind: 'tiles', tiles: brushTiles(w, tile!, o.scatterBrush) }, note: 'Drag to scatter' };
        return { cmds: [{ type: 'prop', items: items.map(i => ({ def: t.id, x: i.x, y: i.y })) }], ghost: { kind: 'prop', def: t.id, items, ok: true }, note: items.length > 1 ? plural(items.length, 'plant') : d.name };
      }
      case 'building': return this.planBuilding(t.id, t.move, p);
      case 'animal': case 'moveAnimal': {
        const a = t.kind === 'moveAnimal' ? sim.d.byId.animal(t.animal) : null, species = t.kind === 'animal' ? t.id : a?.species; if (!species) return null;
        const pair = t.kind === 'animal' && o.sex === 'pair', x = p.fx, y = p.fy, ex = sim.d.exhibitAt[idx(w, tile!.x, tile!.y)];
        const mate = matePlace({ x, y }, 0.5 + SPECIES[species].size * 0.5, (i, j) => inside(w, i, j) && sim.d.exhibitAt[idx(w, i, j)] === ex);
        const cmds: Command[] = a ? [{ type: 'moveAnimal', id: a.id, x, y }] : pair ? [{ type: 'buyAnimal', species, sex: 'm', x, y }, { type: 'buyAnimal', species, sex: 'f', ...mate }] : [{ type: 'buyAnimal', species, sex: o.sex as 'm' | 'f', x, y }];
        return { cmds, ghost: { kind: 'animal', species, x, y, ok: true }, note: a ? `Move ${a.name}` : pair ? `A pair of ${inline(speciesName(species, 2))}` : `One ${o.sex === 'm' ? 'male' : 'female'} ${inline(speciesName(species))}`, free: a ? 'No charge' : undefined, forecast: ex ? this.forecastFor(ex, species, a && a.exhibit === ex ? 0 : pair ? 2 : 1) : null };
      }
      case 'staff': return { cmds: [{ type: 'hire', role: t.id, x: p.fx, y: p.fy }], ghost: { kind: 'staff', role: t.id, x: p.fx, y: p.fy, ok: true }, note: ROLE[t.id].name, free: `${money(api.WAGES[t.id])} a month` };
      case 'moveStaff': { const m = sim.d.byId.staff(t.staff); return m ? { cmds: [{ type: 'moveStaff', id: m.id, x: p.fx, y: p.fy }], ghost: { kind: 'staff', role: m.role, x: p.fx, y: p.fy, ok: true }, note: `Send ${m.name} here`, free: 'No charge' } : null; }
      case 'gate': return p.edge < 0 ? null : { cmds: [{ type: 'moveGate', exhibit: t.exhibit, edge: p.edge }], ghost: { kind: 'edges', edges: [p.edge], barrier: null }, note: 'Put the service gate here', free: 'No charge' };
      case 'clear': {
        if (o.clear === 'barriers') {
          const edges = (s?.a.tile && (s.a.tile.x !== tile!.x || s.a.tile.y !== tile!.y) ? edgesIn(w, rectOf(w, s.a.tile, tile!)) : [p.edge]).filter(e => e >= 0 && w.barrier[e]);
          return edges.length ? { cmds: [{ type: 'barrier', edges, barrier: null }], ghost: { kind: 'edges', edges, barrier: null }, note: `Take out ${plural(edges.length, 'length')} of fence`, warn: this.lettingOut(edges) } : { cmds: [], ghost: { kind: 'tiles', tiles: rectTiles(w, s?.a.tile ?? tile!, tile!) }, note: 'No fence here' };
        }
        const tiles = rectTiles(w, s?.a.tile ?? tile!, tile!);
        return { cmds: [{ type: 'bulldoze', tiles, what: o.clear }], ghost: { kind: 'tiles', tiles, bad: tiles }, note: `Clear ${plural(tiles.length, 'tile')}` };
      }
    }
  }
  /** Who could walk out if these lengths of fence went. */
  private lettingOut(edges: number[]): string {
    const sim = this.app.sim(), w = sim.state.world, yards = new Set(edges.flatMap(e => { const [a, b] = edgeTiles(w, e).map(t => t < 0 ? 0 : sim.d.exhibitAt[t]); return a === b ? [] : [a, b]; }).filter(id => id && sim.d.animalsIn(id).length));
    return yards.size ? `There are animals behind it: ${join([...yards].map(id => sim.d.byId.exhibit(id)!.name))}. They will get out.` : '';
  }
  private planBuilding(id: BuildingId, move: number | undefined, p: Pick): Plan {
    const sim = this.app.sim(), w = sim.state.world, d = BUILDINGS[id];
    const spot = (rot: Rot) => { const [fw, fd] = footprint(d, rot); return { x: Math.round(p.fx - fw / 2), y: Math.round(p.fy - fd / 2) }; };
    const door = (rot: Rot) => { const s = spot(rot), f = frontTile(d, s.x, s.y, rot); return inside(w, f.x, f.y) && w.path[idx(w, f.x, f.y)] > 0; };
    if (d.needsPath && !this.opts.rotSet && !door(this.opts.rot)) { const r = ([0, 1, 2, 3] as Rot[]).find(door); if (r != null) this.opts.rot = r; }  // turn the door to the walk until the player says otherwise
    const rot = this.opts.rot, at = spot(rot), cmds: Command[] = [];
    if (move) cmds.push({ type: 'removeBuilding', id: move });
    cmds.push({ type: 'building', def: id, x: at.x, y: at.y, rot });
    return { cmds, ghost: { kind: 'building', def: id, x: at.x, y: at.y, rot, ok: true }, note: move ? `Move the ${d.name.toLowerCase()}` : d.name, front: d.needsPath ? { ...frontTile(d, at.x, at.y, rot), open: door(rot) } : undefined, warn: d.needsPath && !door(rot) ? `Its front faces ${FACING[rot]} and touches no path, so nobody could use it. Turn it, or lay a path there.` : '' };
  }
  private forecastFor(ex: number, species: SpeciesId, add: number): Forecast | null {
    const sim = this.app.sim(), e = sim.d.byId.exhibit(ex), sp = SPECIES[species]; if (!e || !sp) return null;
    const count = sim.d.animalsIn(ex).filter(a => a.species === species).length + add, v = sim.d.versions, key = [ex, species, count, v.terrain, v.props, v.buildings, v.exhibits, v.barriers].join();
    if (key !== this.keyFore) { this.keyFore = key; const f = api.forecast(sim, ex, species, count), c = topComplaint(f); this.fore = { exhibit: e.name, species, score: Math.round(f.score), first: c, risk: api.holds(sim, ex, species).reason, total: count, tank: e.tank }; }
    return this.fore;
  }

  /** Preview every command. A moved building is judged as if the old one were already gone. */
  private judge(plan: Plan): Outcome {
    const sim = this.app.sim(); let cost = 0, ok = plan.cmds.length > 0, reason: string | undefined, caution: string | undefined, bad: number[] = [];
    const moving = plan.cmds.length === 2 && plan.cmds[0].type === 'removeBuilding';
    for (const c of plan.cmds) { const r = sim.preview(c); cost += r.cost; if (!r.ok && !(moving && c.type === 'building' && this.overOld(plan))) { ok = false; reason ??= r.reason; } if (r.bad) bad = bad.concat(r.bad); if (r.ok) caution ??= r.reason; }
    if (ok && cost > 0 && plan.cmds.length > 1 && !sim.state.freeBuild && cost > sim.state.money) { ok = false; reason = `That comes to ${money(cost)}. There is ${money(sim.state.money)} in the bank.`; }
    return { ok, cost, reason: ok ? caution : reason, bad };
  }
  /** Refused only because the ground is as the player wants it already. */
  private settled(out: Outcome): boolean {
    const t = this.tool, cmd = this.plan?.cmds[0], w = this.app.sim().state.world; if (out.bad?.length) return false;
    if (t?.kind === 'clear') return true;
    return cmd?.type === 'terrain' ? cmd.tiles.every(i => w.terrain[i] === TERRAIN_IDS.indexOf(cmd.terrain)) : cmd?.type === 'path' ? cmd.tiles.every(i => w.path[i] === PATH_IDS.indexOf(cmd.path!) + 1) : false;
  }
  private overOld(plan: Plan): boolean {
    const a = plan.cmds[0], b = plan.cmds[1]; if (a.type !== 'removeBuilding' || b.type !== 'building') return false;
    const old = this.app.sim().d.byId.building(a.id); if (!old) return false;
    const [ow, od] = footprint(BUILDINGS[old.def], old.rot), [nw, nd] = footprint(BUILDINGS[b.def], b.rot);
    return b.x < old.x + ow && b.x + nw > old.x && b.y < old.y + od && b.y + nd > old.y;
  }

  private refresh() {
    this.dirty = false; this.stale = 0;
    if (!this.tool || !this.app.playing()) return;
    if (this.rest) { if (this.at && Math.hypot(this.at.x - this.rest.x, this.at.y - this.rest.y) < 14) return this.clearGhost(); this.rest = null; }
    if (!this.pinned) this.look();
    const p = this.pinned ?? this.pick; if (!p) return this.clearGhost();
    if (this.stroke && !this.pinned) this.extend();
    const plan = this.plan = this.planFor(p); if (!plan) return this.clearGhost();
    const out = plan.cmds.length ? this.judge(plan) : { ok: false, cost: 0 } as Outcome, g = plan.ghost;
    if (!out.ok && this.settled(out)) {                      // nothing to do here, which is no mistake of the player's
      if (g?.kind === 'tiles' || g?.kind === 'edges') g.bad = []; if (g?.kind === 'tiles') g.color = '#FFFFFF';
      this.app.game.view.setGhost(g); this.readout = { ...NOTHING, note: out.reason ?? plan.note }; return this.drawTag();
    }
    if (g) { if (g.kind === 'tiles' || g.kind === 'edges') g.bad = g.bad ?? (out.ok ? out.bad : out.bad?.length ? out.bad : g.kind === 'tiles' ? g.tiles : g.edges); else g.ok = out.ok; }
    this.app.game.view.setGhost(g);
    this.readout = { cost: plan.free ?? (out.cost > 0 ? money(out.cost) : out.cost < 0 ? `${money(-out.cost)} back` : plan.cmds.length ? 'No charge' : ''), note: plan.note, bad: out.ok || !plan.cmds.length ? '' : out.reason ?? plan.warn ?? 'It will not go there.', warn: out.ok ? plan.warn || (plan.cmds.length ? out.reason ?? '' : '') : '', forecast: plan.forecast ?? null, ready: out.ok };
    this.drawTag();
  }
  private clearGhost() { this.plan = null; this.readout = NOTHING; this.tag.hidden = true; this.tagKey = ''; if (this.app.game.sim) this.app.game.view.setGhost(null); }

  commit(): boolean {
    const plan = this.plan, t = this.tool; if (!plan || !t || !plan.cmds.length) return false;
    const sim = this.app.sim(), verdict = this.judge(plan), yards = new Set(sim.state.exhibits.map(e => e.id)), old = t.kind === 'building' && t.move ? { ...sim.d.byId.building(t.move) } : null;
    if (!verdict.ok) { this.app.sfx('deny'); if (verdict.reason) this.app.toast(verdict.reason, this.settled(verdict) ? 'info' : 'bad'); return false; }
    let done = 0, last: Outcome = verdict;
    for (const c of plan.cmds) { last = sim.apply(c); if (!last.ok) break; done++; }
    if (!last.ok) { if (done && t.kind === 'building' && t.move) sim.undo(); this.app.sfx('deny'); this.app.toast(last.reason ?? 'That cannot be done here.', 'bad'); if (!done) return false; }
    else this.app.sfx(SOUND[t.kind], 'id' in t && t.kind === 'animal' ? { species: t.id } : undefined);
    if (last.ok && old && last.created?.[0]) {               // a building keeps its till when it moves
      const id = last.created[0], now = sim.d.byId.building(id);
      if (now && old.price != null && now.price !== old.price) sim.apply({ type: 'setPrice', building: id, price: old.price });
      if (now && old.open === false) sim.apply({ type: 'setOpen', building: id, open: false });
      this.moves.push({ gone: old.id!, made: id });
    }
    if (done) this.done(this.deedOf(t, done)); if (last.ok) this.report(t, last, yards);
    this.salt++; this.keyFore = ''; this.pinned = null; this.stroke = null; this.dirty = true;
    const again = this.shift && (t.kind === 'animal' || t.kind === 'staff' || (t.kind === 'building' && !t.move));
    if (last.ok && once(t) && !again) { this.set(null); if (t.kind === 'building' && t.move && last.created?.[0]) this.app.select({ type: 'building', id: last.created[0] }); }
    else { if (last.ok) this.rest = this.at; this.changed(); }
    if (this.touch) { this.at = null; this.clearGhost(); }
    return last.ok;
  }
  private deedOf(t: Tool, n: number): Deed {
    const { animals, staff } = this.app.sim().state;
    switch (t.kind) {
      case 'animal': return { stays: `${join(animals.slice(-n).map(a => a.name))} ${n > 1 ? 'are' : 'is'} here to stay. The dealer takes no returns.` };
      case 'moveAnimal': return { stays: 'An animal that has been moved can only be moved again.' };
      case 'staff': return { stays: `${staff.at(-1)!.name} has been hired. Click them to let them go.` };
      case 'moveStaff': return { stays: 'Staff go back to their rounds by themselves.' };
      case 'clear': return { undo: 'the clearing' }; case 'gate': return { undo: 'the move of the gate' }; case 'sculpt': return { undo: 'the earthwork' };
      case 'building': return { undo: `${t.move ? 'the move of ' : ''}the ${lower(BUILDINGS[t.id].name)}` };
      default: return { undo: `the ${lower((t.kind === 'barrier' ? BARRIERS[t.id] : t.kind === 'terrain' ? TERRAIN[t.id] : t.kind === 'path' ? PATHS[t.id] : PROPS[t.id]).name)}` };
    }
  }
  /** Say what the ground cannot show: that a yard has closed, or that a building is up and nobody can get in. */
  private report(t: Tool, o: Outcome, before: Set<number>) {
    const sim = this.app.sim(), id = o.created?.[0];
    if (t.kind === 'barrier') { const e = sim.state.exhibits.find(x => !before.has(x.id)); if (e) this.app.toast(e.tank ? `${e.name} holds water: ${plural(e.tiles.length, 'tile')} of it.${api.filtered(sim, e) ? '' : ' It stays clear only with a filtration plant within 12 tiles.'}` : `${e.name} is closed: ${plural(e.tiles.length, 'tile')}. The small gate in the fence is for keepers.`, 'good', () => this.app.show({ type: 'exhibit', id: e.id })); }
    else if (t.kind === 'building' && id) { const b = sim.d.byId.building(id); if (b && !frontOpen(sim, b)) this.app.toast(`The ${BUILDINGS[b.def].name.toLowerCase()} is up, but no path touches its front, so nobody can use it yet.`, 'info', () => this.app.show({ type: 'building', id })); }
  }
  /** A touch placement is on the ground, waiting for a yes. */
  waiting() { return !!this.pinned; }
  waitsForTap() { return !!this.tool && single(this.tool); }

  private drawTag() {
    const r = this.readout, at = this.at; if (!at || this.pinned) { this.tag.hidden = true; return; }
    const key = `${JSON.stringify(r)}${this.cursor ? this.stroke ? 'k' : 'K' : ''}`;
    if (key !== this.tagKey) {
      this.tagKey = key; const f = r.forecast;
      this.tag.replaceChildren(h('div', { class: 'tag-top' }, r.cost && h('b', null, r.cost), h('span', null, r.note)));
      if (r.bad) this.tag.append(h('div', { class: 'tag-bad' }, r.bad));
      if (r.warn) this.tag.append(h('div', { class: 'tag-warn' }, r.warn));
      if (f) this.tag.append(foreCard(f));
      if (this.cursor) { this.tag.append(h('div', { class: 'tag-key' }, this.tool && single(this.tool) ? 'Enter puts it here' : this.stroke ? 'Enter ends it here, Escape drops it' : 'Enter starts here')); this.aloud.textContent = [r.note, r.cost, r.bad || r.warn, f && `${f.score} of 100 in ${f.exhibit}`].filter(Boolean).join('. '); }
      this.tag.classList.toggle('no', !!r.bad);
    }
    this.tag.hidden = false;
    const box = this.app.root.getBoundingClientRect(), floor = (this.app.root.querySelector('.dock')?.getBoundingClientRect().top ?? box.bottom) - 8, tw = this.tag.offsetWidth, th = this.tag.offsetHeight, up = this.touch;
    const high = !up && this.tool?.kind === 'building';      // clear of the ground the front opens on
    let x = up ? at.x - tw / 2 : at.x + (high ? 44 : 20), y = up ? at.y - th - 46 : high ? at.y - th - 18 : at.y + 22;
    if (!up && x + tw > box.right - 8) x = at.x - tw - 16; if (!up && y + th > floor) y = at.y - th - 14;
    this.tag.style.transform = `translate(${Math.round(Math.max(8, Math.min(x, box.right - tw - 8)))}px,${Math.round(Math.max(56, y))}px)`;
  }

  /** Once a frame: catch up with the pointer, and look again now and then because the zoo moves under it. */
  frame(dt: number) {
    this.markFront(); if (!this.tool || this.hold) return; this.stale += dt;
    if ((this.dirty || this.stale > 0.5) && (this.at || this.pinned) && ![...this.ptrs.values()].some(p => p.mode === 'pinch' || p.mode === 'pan')) this.refresh();
  }
  /** A pointer to the tile people come in from: of the building in hand, or of the chosen one while no path reaches it. */
  private markFront() {
    const sim = this.app.sim(), r = this.tool ? null : this.app.selected(), b = r?.type === 'building' ? sim.d.byId.building(r.id) : undefined;
    const f = this.plan?.front ?? (b && !frontOpen(sim, b) ? { ...frontTile(BUILDINGS[b.def], b.x, b.y, b.rot), open: false } : null);
    this.front.hidden = !f; if (!f) return;
    const p = this.app.game.view.project(f.x + 0.5, f.y + 0.5), word = f.open ? 'Front, on a path' : 'Front: needs a path', t = this.front.firstElementChild!; if (t.textContent !== word) t.textContent = word;
    this.front.classList.toggle('open', f.open); this.front.style.transform = `translate(${Math.round(p.x)}px,${Math.round(p.y)}px)`;
  }
  reset() { this.grip(false); this.moves = []; this.deeds = []; this.home = null; this.aloud.textContent = ''; this.ptrs.clear(); this.at = null; this.pick = null; this.set(null); }
}
/** What a yard would mean to a newcomer: the score, whether the fence holds, and the first complaint. */
export const foreCard = (f: Forecast) => h('div', { class: 'fore' }, h('strong', { class: `score m-${mark(f.score)}` }, f.score), h('div', null, h('div', null, `${cap(scoreWord(f.score))} home for ${f.total} in ${f.exhibit}.`),
  h('div', { class: f.risk ? 'fore-bad' : 'fore-ok' }, f.risk || (f.tank ? 'The tank will hold.' : `The fence will hold ${f.total === 1 ? 'it' : 'them'}.`)),
  h('div', { class: 'fore-note' }, f.first ? [h('b', null, `${f.first.label}. `), f.first.advice] : 'Nothing to complain about.')));
