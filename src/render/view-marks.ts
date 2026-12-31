// Drawn on top of the model: selection rings, outlines, flight distance, ghosts of what is about to be built, and the heat overlays.
import { ropeShape } from './view-ropes.ts';
import { arrivalSex, member } from '../sim/adoption.ts';
import * as THREE from 'three';
import type { Sim, Ghost, OverlayId, Ref, World, BuildingId, PropId, StaffRole } from '../core/types.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { SPECIES } from '../content/species.ts';
import { edgeInfo, edgeTiles, footprint, groundY, lerp } from '../core/grid.ts';
import { buildingTiles } from '../sim/derive.ts';
import { rimEdges } from '../sim/exhibits.ts';
import { FenceLines } from './view-fences.ts';
import { coverOf } from '../sim/blueprint.ts';
import { exposureOn, exposureField } from '../sim/exposure.ts';
import { bestView, viewField } from '../sim/views.ts';
import { ORDER } from './view-water.ts';
import { sketchFlow, type Flow } from './view-flow.ts';
import { wrap } from './view-batch.ts';
import type { Ground } from './view-ground.ts';
import { coatOf } from '../content/paints.ts';
import { paintedColors } from './models-paint.ts';
import { barrierFlip, barrierMatrix, barrierShape, buildingShape, buildingSpot, facing, plantHeight, plantMatrix, besidePath, propShape, shapeOf, styleOf } from './view-objects.ts';
import { plantSeason, monthFloat } from './view-shade.ts';
import { leafy } from './models-foliage.ts';
import type { Brink } from './view-brink.ts';
import { PrintGhost } from './view-blueprint.ts';
import type { AnimalRenderer } from './animals.ts';
import type { PeopleRenderer } from './people.ts';
import { ghostLift } from './view-mood.ts';

type RGB = [number, number, number];
const rgb = (h: string): RGB => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
/** Sun yellow for what is picked, leaf green for yes, red for no, white lines, and dark wood under them so that they show on snow and sand alike. */
const PICKED = rgb('#FFD02E'), YES = rgb('#63D23C'), NO = rgb('#EE3B28'), CHALK = rgb('#FFFFFF'), GOLD = rgb('#F7C531'), BARK = rgb('#2E1B0C'), TEAL = rgb('#1C7F96'), WARN = rgb('#E8432E'), CUT = rgb('#FF9A1F');

/** Flat strips and patches laid over the ground, collected afresh each time and drawn in one call. */
class Ink {
  private pos = new Float32Array(3 * 3000); private col = new Float32Array(4 * 3000); private n = 0;
  readonly geo = new THREE.BufferGeometry(); private a = new THREE.BufferAttribute(this.pos, 3); private b = new THREE.BufferAttribute(this.col, 4);
  constructor() { this.bind(); }
  private bind(): void { this.a = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute('position', this.a); this.geo.setAttribute('color', this.b); }
  begin(): void { this.n = 0; }
  get empty() { return this.n === 0; }
  vert(x: number, y: number, z: number, c: RGB, a: number): void {
    if ((this.n + 1) * 3 > this.pos.length) { const p = new Float32Array(this.pos.length * 2), q = new Float32Array(this.col.length * 2); p.set(this.pos); q.set(this.col); this.pos = p; this.col = q; this.geo.dispose(); this.bind(); }
    const i = this.n++; this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; const j = i * 4; this.col[j] = c[0]; this.col[j + 1] = c[1]; this.col[j + 2] = c[2]; this.col[j + 3] = a;
  }
  quad(p: number[][], c: RGB, a: number, a2 = a): void { const v = (k: number, al: number) => this.vert(p[k][0], p[k][1], p[k][2], c, al); v(0, a); v(1, a2); v(2, a2); v(0, a); v(2, a2); v(3, a); }
  end(): void { this.a.clearUpdateRanges(); this.a.addUpdateRange(0, this.n * 3); this.b.clearUpdateRanges(); this.b.addUpdateRange(0, this.n * 4); this.a.needsUpdate = this.b.needsUpdate = true; this.geo.setDrawRange(0, this.n); }
}

const own = (g: THREE.BufferGeometry) => { const o = wrap(g); o.userData.mine = true; return o; };
const LIFT = 0.075;                                         // clears a path slab
export class Marks {
  private readonly ink = new Ink(); private readonly draw: THREE.Mesh; private readonly through: THREE.Mesh;
  private readonly matA: THREE.MeshBasicMaterial; private readonly matB: THREE.MeshBasicMaterial;
  private readonly good: THREE.MeshLambertMaterial; /** Green enough to be a plan, and pale enough to show its paint. */ private readonly dyed = ghostMaterial(rgb('#2E8A2A'), rgb('#D3F9B4'), 0.3); private readonly bad: THREE.MeshLambertMaterial; private readonly goodPlant: THREE.MeshLambertMaterial; private readonly badPlant: THREE.MeshLambertMaterial;
  private readonly ghostRoot = new THREE.Group(); private ghostKey = ''; private ghost: Ghost | null = null; private ghostNote = '';
  private overlay: OverlayId = 'none'; private overClock = 9; private overEdits = -1; private overTick = -1; private fade = 0; private overOf = 0; private best = -1;
  private readonly drawing = new PrintGhost({ good: printInk('#2E8A2A', '#D3F9B4', 0.13, 0.93), bad: printInk('#B3200F', '#FF9A86', 0.6, 0.5) });
  selected: Ref | null = null;
  constructor(private scene: THREE.Object3D, private ground: Ground, private animals: AnimalRenderer, private people: PeopleRenderer, private brink: Brink) {
    const m = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o });
    this.matA = m({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); this.matB = m({ depthTest: false, opacity: 0.28 });
    this.draw = new THREE.Mesh(this.ink.geo, this.matA); this.through = new THREE.Mesh(this.ink.geo, this.matB);
    for (const x of [this.draw, this.through]) { x.frustumCulled = false; x.renderOrder = ORDER.marks; x.visible = false; scene.add(x); }
    this.good = ghostMaterial(rgb('#2E8A2A'), rgb('#D3F9B4'), 0.72); this.bad = ghostMaterial(rgb('#B3200F'), rgb('#FF9A86'), 0.86); this.goodPlant = leafy(ghostMaterial(rgb('#2E8A2A'), rgb('#D3F9B4'), 0.72)); this.badPlant = leafy(ghostMaterial(rgb('#B3200F'), rgb('#FF9A86'), 0.86)); scene.add(this.ghostRoot, this.drawing.root);
  }

  /* ---- overlays ---- */
  /** Ground ink and heat maps can use the fast 3D pass. Construction
   * models still need their transparent WebGL preview materials. */
  get previewModels() {return this.ghost?.kind==='stamp'||this.ghostRoot.children.length>0;}
  get selectionInk() { return this.draw.visible ? this.ink.geo : null; }
  get guides() { return [this.draw, this.through, this.ghostRoot, this.drawing.root]; }
  setOverlay(o: OverlayId): void { this.overlay = o; this.overClock = 9; }
  get wantsWear() { return this.overlay === 'barriers'; }
  private heat(sim: Sim, dt: number, running: boolean): void {
    const u = this.ground.u.uOverOn, on = this.overlay !== 'none'; this.fade += ((on ? 1 : 0) - this.fade) * (1 - Math.exp(-dt * 12)); if (this.fade < 0.01) this.fade = 0; if (this.fade > 0.99) this.fade = 1; u.value = this.fade;
    const only = this.overlay === 'views' && this.selected?.type === 'exhibit' ? this.selected.id : 0; if (only !== this.overOf) { this.overOf = only; this.overClock = 9; }
    // A paused view can go to sleep before the next timed refresh. Show the last tick and any edits.
    if (!on || ((this.overClock += dt) < 1 && sim.edits === this.overEdits && (running || this.overTick === sim.state.tick))) return;
    this.overClock = 0; this.overEdits = sim.edits; this.overTick = sim.state.tick;
    const w = sim.state.world, d = sim.d, out = this.ground.over, n = w.w * w.h, put = (i: number, c: RGB, a: number) => { const k = i * 4; out[k] = c[0] * 255; out[k + 1] = c[1] * 255; out[k + 2] = c[2] * 255; out[k + 3] = a * 255; };
    if (this.overlay === 'exposure') { exposureField(sim); for (let i = 0; i < n; i++) { const v = Math.min(1, Math.max(0, d.exposure[i])); put(i, ramp(COOL_HOT, v), 0.5 + 0.36 * Math.min(1, v * 2.5)); } }
    else if (this.overlay === 'views') { const v = viewField(sim, only); this.best = only ? bestView(sim, only)?.spot.tile ?? -1 : -1; for (let i = 0; i < n; i++) { const why = v.why[i]; put(i, why ? why === 1 ? GOLD : FENCED : ramp(SEEN, Math.max(0, v.q[i])), v.q[i] < 0 ? 0 : 0.86); } }
    else if (this.overlay === 'cover') for (let i = 0; i < n; i++) { const v = Math.min(1, d.cover[i]); put(i, ramp(LEAFY, v), 0.25 + 0.6 * v); }
    else if (this.overlay === 'litter') for (let i = 0; i < n; i++) { const v = Math.min(1, w.litter[i] / 160); put(i, ramp(GRUBBY, v), v > 0 ? 0.35 + 0.5 * v : 0); }
    else if (this.overlay === 'scenery') { let top = 4; for (let i = 0; i < n; i++) if (d.scenery[i] > top) top = d.scenery[i]; for (let i = 0; i < n; i++) { const v = d.scenery[i] / top; put(i, v < 0 ? WARN : ramp(PRETTY, v), v < 0 ? Math.min(0.7, -v * 2) : 0.2 + 0.6 * v); } }
    else if (this.overlay === 'quality') { const q = new Map(sim.state.exhibits.map(e => [e.id, d.animalsIn(e.id).length ? e.quality / 100 : -1])); for (let i = 0; i < n; i++) { const v = q.get(d.exhibitAt[i]); put(i, v === undefined || v < 0 ? CHALK : ramp(MARKS, v), v === undefined ? 0 : v < 0 ? 0.35 : 0.72); } }
    else for (let i = 0; i < n; i++) put(i, CHALK, 0);
    this.ground.u.uOver.value!.needsUpdate = true;
  }

  /* ---- drawing on the ground ---- */
  /** Height to draw at: water surface on ponds, otherwise the land or the slab on it. */
  private y(w: World, x: number, z: number): number { return groundY(w, x, z) + LIFT; }
  private strip(w: World, ax: number, ay: number, bx: number, by: number, width: number, c: RGB, a: number, lift = 0): void {
    const l = Math.hypot(bx - ax, by - ay); if (l < 1e-5) return; const n = Math.max(1, Math.ceil(l / 0.5)), nx = -(by - ay) / l * width / 2, ny = (bx - ax) / l * width / 2;
    for (let i = 0; i < n; i++) {
      const x0 = lerp(ax, bx, i / n), y0 = lerp(ay, by, i / n), x1 = lerp(ax, bx, (i + 1) / n), y1 = lerp(ay, by, (i + 1) / n);
      this.ink.quad([[x0 + nx, this.y(w, x0 + nx, y0 + ny) + lift, y0 + ny], [x0 - nx, this.y(w, x0 - nx, y0 - ny) + lift, y0 - ny], [x1 - nx, this.y(w, x1 - nx, y1 - ny) + lift, y1 - ny], [x1 + nx, this.y(w, x1 + nx, y1 + ny) + lift, y1 + ny]], c, a);
    }
  }
  private ring(w: World, x: number, y: number, r: number, width: number, c: RGB, a: number, o: { fill?: number; dash?: boolean; up?: number; spin?: number } = {}): void {
    const n = Math.max(20, Math.min(96, Math.ceil(r * 26))), at = (t: number, q: number) => { const px = x + Math.cos(t) * q, py = y + Math.sin(t) * q; return [px, o.up ?? this.y(w, px, py), py]; };
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * 6.2832 + (o.spin ?? 0), t1 = ((i + 1) / n) * 6.2832 + (o.spin ?? 0);
      if (!o.dash || i % 4 < 2) this.ink.quad([at(t0, r - width / 2), at(t0, r + width / 2), at(t1, r + width / 2), at(t1, r - width / 2)], c, a);
      if (o.fill) for (let k = 0; k < Math.ceil(r); k++) { const q0 = (k / Math.ceil(r)) * (r - width / 2), q1 = ((k + 1) / Math.ceil(r)) * (r - width / 2), f = (q: number) => o.fill! * (0.35 + 0.65 * (q / r)); this.ink.quad([at(t0, q0), at(t0, q1), at(t1, q1), at(t1, q0)], c, f(q0), f(q1)); }
    }
  }
  private patch(w: World, x: number, y: number, c: RGB, a: number, inset = 0, lines?: FenceLines): void {
    const point = (u: number, v: number) => {
      if (lines) [u, v] = lines.at(u, v);
      return [u, this.y(w, u, v), v];
    };
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const q = (v: number, o: number) => Math.min(o + 1 - inset, Math.max(o + inset, v)), x0 = q(x + i / 2, x), x1 = q(x + (i + 1) / 2, x), y0 = q(y + j / 2, y), y1 = q(y + (j + 1) / 2, y); this.ink.quad([point(x0, y0), point(x0, y1), point(x1, y1), point(x1, y0)], c, a); }
  }
  /** The border of a set of tiles, drawn just inside it. */
  private outline(w: World, has: (x: number, y: number) => boolean, tiles: Iterable<number>, width: number, c: RGB, a: number, lines?: FenceLines): void {
    const o = width / 2;
    const segment = (x: number, y: number, u: number, v: number) => {
      if (lines) { [x, y] = lines.at(x, y); [u, v] = lines.at(u, v); }
      this.strip(w, x, y, u, v, width, c, a);
    };
    for (const i of tiles) {
      const x = i % w.w, y = (i / w.w) | 0, n = has(x, y - 1), s = has(x, y + 1), e = has(x + 1, y), v = has(x - 1, y);
      if (!n) segment(x + (v ? 0 : width), y + o, x + 1, y + o); if (!s) segment(x, y + 1 - o, x + 1 - (e ? 0 : width), y + 1 - o);
      if (!v) segment(x + o, y, x + o, y + 1 - (s ? 0 : width)); if (!e) segment(x + 1 - o, y + (n ? 0 : width), x + 1 - o, y + 1);
    }
  }
  /** What is about to be laid, with the outline it will have: the tiles as `flow` draws them, and a line along their open sides. */
  private flowing(w: World, f: Flow, tiles: Iterable<number>, paint: (i: number) => [RGB, number], width: number): void {
    const up = 0.03; let k = 0;
    for (const i of tiles) {
      const x = i % w.w, y = (i / w.w) | 0, rim = f.shape(x, y), [c, a] = paint(k++), n = rim.length; let mx = 0, my = 0; for (const q of rim) { mx += (x + q.ix) / n; my += (y + q.iy) / n; }
      const mid = this.y(w, mx, my) + up;
      for (let j = 0; j < n; j++) {
        const p = rim[j], q = rim[(j + 1) % n], ax = x + p.ix, ay = y + p.iy, bx = x + q.ix, by = y + q.iy; if (Math.abs(ax - bx) + Math.abs(ay - by) < 1e-5) continue;
        this.ink.vert(mx, mid, my, c, a); this.ink.vert(ax, this.y(w, ax, ay) + up, ay, c, a); this.ink.vert(bx, this.y(w, bx, by) + up, by, c, a);
        if (p.open) { const l = Math.hypot(bx - ax, by - ay), nx = ((by - ay) / l) * width / 2, ny = (-(bx - ax) / l) * width / 2; this.strip(w, ax - nx, ay - ny, bx - nx, by - ny, width, CHALK, 0.95, up + 0.002); }
      }
    }
  }
  private drawn: { of: Ghost; flow: Flow } | null = null;
  private at<T extends { x: number; y: number; px: number; py: number }>(o: T, alpha: number): [number, number] { return [lerp(o.px, o.x, alpha), lerp(o.py, o.y, alpha)]; }

  private selection(sim: Sim, alpha: number, time: number, span: number, r=this.selected): void {
    if (!r) return; const w = sim.state.world, line = Math.min(0.16, Math.max(0.04, span * 0.0022)), beat = 1 + Math.sin(time * 3) * 0.035;
    if (r.type === 'animal') {
      const a = sim.d.byId.animal(r.id); if (!a) return; const [x, y] = this.brink.at(a, alpha), size = Math.max(0.24, (SPECIES[a.species]?.size ?? 0.6) * 0.55);
      const e = sim.d.byId.exhibit(a.exhibit), up = e?.tank || a.act==='fly' || a.act==='perch' || a.aloft ? groundY(w, x, y) + this.brink.height(a,alpha) - (e?.tank ? .12 : 0) : undefined;
      // Water hides what is in it from the depth test, so marks in a tank lean on the faint see-through pass, turned up.
      const see = up === undefined ? 1 : 3; this.ring(w, x, y, size * beat, line, PICKED, see, { up });
      if (this.overlay === 'exposure') this.flight(sim, r.id, x, y, alpha, line, see);
    } else if (r.type === 'guest' || r.type === 'staff') { const p = r.type === 'guest' ? sim.d.byId.group(r.id) : sim.d.byId.staff(r.id); if (!p) return; let [x, y] = this.at(p, alpha); if (r.type === 'staff' && this.ground.relief.flow?.fences) [x, y] = this.ground.relief.flow.fences.at(x, y); this.ring(w, x, y, (r.type === 'guest' ? 0.3 : 0.2) * beat, line, PICKED, 1); }
    else if (r.type === 'building') {
      const b = sim.d.byId.building(r.id); if (!b) return; const D = BUILDINGS[b.def];
      if (D.onPath) { const s = buildingSpot(sim, b.def, b.x, b.y, b.rot); this.ring(w, s.x, s.z, 0.27 * beat, line, PICKED, 1); return; }
      if(D.place==='tank'){
        const s=buildingSpot(sim,b.def,b.x,b.y,b.rot);
        this.ring(w,s.x,s.z,Math.max(s.w,s.d)*.48*beat,line*1.25,PICKED,3,{up:s.y+.084});
        return;
      }
      const [fw, fd] = footprint(D, b.rot), list: number[] = []; for (let j = 0; j < fd; j++) for (let i = 0; i < fw; i++) list.push((b.y + j) * w.w + b.x + i);
      this.outline(w, (x, y) => x >= b.x && y >= b.y && x < b.x + fw && y < b.y + fd, list, line * 1.3, PICKED, 1); if (D.radius && D.radius < 20) this.ring(w, b.x + fw / 2, b.y + fd / 2, D.radius + Math.max(fw, fd) / 2, line, PICKED, 0.7, { dash: true, fill: 0.08 });
    } else { const e = sim.d.byId.exhibit(r.id); if (!e) return; const t = new Set(e.tiles); this.outline(w, (x, y) => x >= 0 && y >= 0 && x < w.w && y < w.h && t.has(y * w.w + x), t, line * 1.5, PICKED, 0.95, this.ground.relief.flow?.fences); if (this.overlay === 'views' && this.overOf === r.id && this.best >= 0) this.ring(w, this.best % w.w + 0.5, ((this.best / w.w) | 0) + 0.5, 0.36 * beat, line * 1.3, PICKED, 1); }
  }
  /** The heart of the game made visible: how far this animal needs people to stay, and who is not. */
  private flight(sim: Sim, id: number, x: number, y: number, alpha: number, line: number, see: number): void {
    const a = sim.d.byId.animal(id); if (!a) return; const p = exposureOn(sim, a), w = sim.state.world; if (!(p.flight > 0)) return;
    this.ring(w, x, y, p.flight, line * 1.2, PICKED, 0.95 * see, { dash: true, fill: 0.13 });
    const top = Math.max(1, ...p.sources.map(s => s.amount));
    for (const s of p.sources.slice(0, 24)) { const g = sim.d.byId.group(s.group); if (!g) continue; const [gx, gy] = this.at(g, alpha), k = s.amount / top; this.strip(w, x, y, gx, gy, line * (0.35 + 0.9 * k), PICKED, (0.35 + 0.6 * k) * see, 0.02); this.ring(w, gx, gy, 0.22, line * 0.8, PICKED, 0.4 + 0.6 * k); }
  }

  /* ---- ghosts ---- */
  setGhost(g: Ghost | null): void { this.ghost = g; }
  private proposed?: FenceLines;
  private plan: Ghost | null = null;
  private flow?: Flow;
  /** Use the completed run, including existing neighbours, for the model and its ground marks.
   * Gate and removal previews follow the fence already standing. */
  private planPosts(g: Ghost | null): void {
    if (!g) { this.plan = null; this.proposed = undefined; return; }
    const r = this.ground.relief;
    if (this.plan === g && this.flow === r.flow) return;
    this.plan = g; this.flow = r.flow; this.ghostNote = '';
    this.proposed = r.flow?.fences;
    if (!(g.kind === 'edges' && g.barrier || g.kind === 'habitat' && g.fence)) return;
    const w = r.world, barrier = w.barrier.slice();
    if (g.kind === 'edges') {
      const rejected = new Set(g.bad);
      for (const e of g.edges) if (!rejected.has(e)) barrier[e] = 1;
      this.proposed = new FenceLines({ ...w, barrier }, r.built);
    } else {
      const built = r.built.slice(), inside = new Set(g.tiles);
      for (const e of rimEdges(w, g.tiles, t => inside.has(t))) barrier[e] = 1;
      for (const b of g.structures) for (const t of buildingTiles(w, b)) built[t] = 1;
      this.proposed = new FenceLines({ ...w, barrier, heights: g.heights ?? w.heights }, built);
    }
  }
  private clearGhost(): void { for (const o of [...this.ghostRoot.children]) { this.ghostRoot.remove(o); o.traverse(c => { if (c instanceof THREE.InstancedMesh) c.dispose(); if (c instanceof THREE.Mesh && c.geometry.userData.mine) c.geometry.dispose(); }); } }
  private solidOf(geos: (THREE.BufferGeometry | null | undefined)[], ok: boolean): THREE.Group { const g = new THREE.Group(); for (const x of geos) if (x) { const m = new THREE.Mesh(own(x), ok ? this.good : this.bad); m.renderOrder = ORDER.ghost; g.add(m); } return g; }
  /** Models are rebuilt only when the kind of ghost changes, then moved. */
  private stand(sim: Sim, g: Ghost): void {
    const root = this.ghostRoot, w = sim.state.world, fresh = (key: string, make: () => THREE.Object3D[]) => { if (key === this.ghostKey) return; this.ghostKey = key; this.ghostNote = ''; this.clearGhost(); for (const part of make()) root.add(part); };
    if (g.kind === 'habitat' && g.ok) {
      // A furnished preview. Reuse the same meshes when the player moves the plan.
      const { structures, plants } = g;
      const plot = g.heights ? { ...w, heights: g.heights } : w;
      fresh('h:' + structures.map(b => b.def).join() + '/' + plants.map(p => p.def+':'+(p.form??0)).join(), () => {
        const objects = structures.map(b => { const s = buildingShape(b.def); return this.solidOf([s.body, s.glow, s.spin, s.glass], true); });
        for (const p of plants) objects.push(this.solidOf([propShape(p.def, p.form??0, plantSeason(monthFloat(sim.state), sim.state.climate, 0))], true));
        return objects;
      });
      structures.forEach((b, i) => {
        const p = buildingSpot(sim, b.def, b.x, b.y, b.rot), obj = root.children[i];
        obj.position.set(p.x, p.y, p.z); obj.rotation.y = p.turn;
      });
      plants.forEach((p, i) => {
        const obj = root.children[structures.length + i];
        const [x, y] = this.proposed?.at(p.x, p.y) ?? [p.x, p.y];
        obj.position.set(x, groundY(plot, x, y), y); obj.rotation.y = p.rot; obj.scale.setScalar(p.scale);
      });
    } else if (g.kind === 'building') {
      const coat = g.ok ? coatOf(sim.state, g) : [null, null] as const, dyed = !!(coat[0] || coat[1]), ropes = g.ropes ?? [];
      fresh(`b:${g.def}:${styleOf(g)}:${g.ok}:${coat}:${ropes.map(r => [r.x0, r.y0, r.h0, r.x1, r.y1, r.h1].join()).join('/')}`, () => {
        const s = shapeOf(g), o = this.solidOf([s.body, s.glow, s.spin, s.glass], g.ok);
        if (dyed) for (const [i, geo] of [s.body, s.glow, s.spin, s.glass].filter(x => !!x).entries()) if (geo === s.body || geo === s.spin) { const m = o.children[i] as THREE.Mesh; m.geometry.setAttribute('color', paintedColors(geo!, coat[0], coat[1])); m.material = this.dyed; }
        if (!g.ok || !ropes.length) return [o];
        const m = new THREE.Mesh(ropeShape(ropes, true), this.good); m.geometry.userData.mine = true; m.renderOrder = ORDER.ghost; return [o, m];
      });
      const s = buildingSpot(sim, g.def, g.x, g.y, g.rot); root.children[0].position.set(s.x, s.y, s.z); root.children[0].rotation.y = s.turn;
    } else if (g.kind === 'prop') {
      const groups = new Map<string,{def:PropId;form:number;items:typeof g.items}>();
      for (const p of g.items.slice(0, 400)) {
        const def=p.def??g.def,form=p.form??0,key=def+':'+form,group=groups.get(key);
        if(group)group.items.push(p);
        else groups.set(key,{def,form,items:[p]});
      }
      if (!groups.size) { this.ghostKey = ''; this.clearGhost(); return; }
      const season = plantSeason(monthFloat(sim.state), sim.state.climate, 0), mm = new THREE.Matrix4(), r = this.ground.relief;
      const batches = [...groups.values()].map(({def,form,items}) => ({ def, items, shape: propShape(def, form, season), cap: 1 << Math.ceil(Math.log2(items.length)) }));
      fresh('p:' + g.ok + ':' + batches.map(b => b.shape.id + '/' + b.cap).join(), () => batches.map(b => {
        const m = new THREE.InstancedMesh(own(b.shape), g.ok ? this.goodPlant : this.badPlant, b.cap);
        m.renderOrder = ORDER.ghost; m.frustumCulled = false; return m;
      }));
      batches.forEach(({ def, items }, k) => {
        const m = root.children[k] as THREE.InstancedMesh; m.count = items.length;
        items.forEach((p, i) => {
          const [x, z] = besidePath(sim, def, p.x, p.y), y = plantHeight(r, def, x, z, p.scale);
          m.setMatrixAt(i, plantMatrix(mm, def, x, y, z, p.rot, p.scale));
        });
        m.instanceMatrix.needsUpdate = true;
      });
    } else if (g.kind === 'edges' && g.barrier) {
      const id = g.barrier, bad = new Set(g.bad ?? []), kept=new Set(g.kept), ok = g.edges.filter(e => !bad.has(e)&&!kept.has(e)).slice(0, 600), no = g.edges.filter(e => bad.has(e)).slice(0, 600), key = (n: number) => (n ? 1 << Math.ceil(Math.log2(n)) : 0), note = g.edges.join() + '/' + no.length;
      fresh(`e:${id}:${key(ok.length)}:${key(no.length)}`, () => { const s = barrierShape(id, false), out: THREE.Object3D[] = []; for (const [n, mat] of [[key(ok.length), this.good], [key(no.length), this.bad]] as const) for (const x of [s.body, s.glass]) if (n && x) { const m = new THREE.InstancedMesh(own(x), mat, n); m.renderOrder = ORDER.ghost; m.frustumCulled = false; m.userData.bad = mat === this.bad; out.push(m); } return out; });
      if (note !== this.ghostNote) { this.ghostNote = note; const mm = new THREE.Matrix4(); for (const c of root.children as THREE.InstancedMesh[]) { const list = c.userData.bad ? no : ok; c.count = list.length; list.forEach((e, i) => c.setMatrixAt(i, barrierMatrix(sim, e, mm, 0, barrierFlip(sim, this.ground, e, id), this.proposed))); c.instanceMatrix.needsUpdate = true; } }
    } else if (g.kind === 'animal' || g.kind === 'staff') {
      const ok = g.ok, spots = g.kind === 'animal' && g.spots ? g.spots : [g];
      const key = g.kind === 'animal' ? `a:${g.species}:${g.sex}:${g.family}:${JSON.stringify(g.composition)}:${ok}:${spots.length}` : `s:${g.role}:${ok}`;
      fresh(key, () => {
        return spots.map((_,i)=>{
          const part=g.kind==='animal'&&g.composition?member(g.composition,i):undefined;
          const o=g.kind==='animal'?this.animals.portraitModel(g.species,
            part?(part.male?'m':'f'):arrivalSex(i,spots.length,g.sex??'m',!!g.family),
            part?part.young:!!g.family&&spots.length>1&&i===spots.length-1)
            :this.people.portraitModel(g.role as StaffRole);
          o.traverse(c => { if (c instanceof THREE.Mesh) { c.material = ok ? this.good : this.bad; c.renderOrder = ORDER.ghost; } });
          return new THREE.Group().add(o);
        });
      });
      spots.forEach(({ x, y }, i) => {
        const tile = Math.min(w.h - 1, Math.max(0, Math.floor(y))) * w.w + Math.min(w.w - 1, Math.max(0, Math.floor(x)));
        const [px, py] = this.ground.relief.flow?.fences?.at(x, y) ?? [x, y];
        root.children[i].position.set(px, groundY(w, px, py) + (this.ground.relief.tank[tile] ? 1 : 0), py);
      });
    } else { this.ghostKey = ''; this.clearGhost(); }
  }
  private sketch(sim: Sim, g: Ghost, time: number, span: number): void {
    const w = sim.state.world, line = Math.min(0.16, Math.max(0.045, span * 0.0026)), pulse = 0.8 + 0.2 * Math.sin(time * 5);
    if (g.kind === 'stamp') {
      const p = g.print, cover = coverOf(p), all: number[] = [], has = (x: number, y: number) => { const i = x - g.x, j = y - g.y; return i >= 0 && j >= 0 && i < p.w && j < p.h && x >= 0 && y >= 0 && x < w.w && y < w.h && cover[j * p.w + i] > 0; };
      for (let i = 0; i < cover.length; i++) { const x = g.x + i % p.w, y = g.y + Math.floor(i / p.w); if (has(x, y)) all.push(y * w.w + x); }
      // Around the paths the line runs where their kerb will be, and not up and down the steps of the tiles.
      const { flow, land } = this.drawing, at = land ?? w, ink = g.ok ? CHALK : NO, paved = (t: number) => !!flow && at.path[t] > 0;
      this.outline(at, has, all.filter(t => !paved(t)), line * 2.3, ink, 1, flow?.fences);
      if (flow) for (const t of all) { if (!paved(t)) continue; const x = t % w.w, y = Math.floor(t / w.w); for (let side = 0; side < 4; side++) { const rim = has(x + [-1, 0, 1, 0][side], y + [0, 1, 0, -1][side]) ? [] : flow.kerb(x, y, side); for (let k = 0; k + 1 < rim.length; k++) this.strip(at, rim[k][0], rim[k][1], rim[k + 1][0], rim[k + 1][1], line * 1.7, ink, 1, 0.075); } }
      if (g.from) { const old = new Set(g.from); this.outline(w, (x, y) => x >= 0 && y >= 0 && x < w.w && y < w.h && old.has(y * w.w + x), old, line * 1.6, PICKED, pulse); }
    } else if (g.kind === 'habitat') {
      const all = new Set(g.tiles), has = (x: number, y: number) => x >= 0 && y >= 0 && x < w.w && y < w.h && all.has(y * w.w + x);
      const plot = g.ok && g.heights ? { ...w, heights: g.heights } : w;
      const bad = new Set(g.bad ?? []);                       // where it is known what is in the way, the rest of the plan stays pale
      g.tiles.forEach((t, i) => this.patch(plot, t % w.w, Math.floor(t / w.w), g.ok&&!bad.has(t) ? rgb(g.colors[i]) : NO, g.ok ? 0.77 : bad.has(t) ? 0.8 : bad.size ? 0.22 : 0.48, 0.03, this.proposed));
      this.outline(plot, has, all, line * 2.3, g.ok ? CHALK : NO, 1, this.proposed);
      // An arrow at each way in: leaf green where the player's path is there to meet it.
      for (const j of g.joins ?? []) {
        const a = facing(j.rot), dx = Math.sin(a), dy = Math.cos(a), mx = j.x + 0.5 + dx * 0.22, my = j.y + 0.5 + dy * 0.22;
        for (const s of [-1, 1]) this.strip(w, mx - dy * 0.3 * s, my + dx * 0.3 * s, mx - dx * 0.42, my - dy * 0.42, line * 1.8, !g.ok ? NO : j.open ? YES : CHALK, pulse);
      }
    } else if (g.kind === 'tiles') {
      const bad = new Set(g.bad ?? []), cut = new Set(g.cut ?? []), all = new Set(g.tiles), c = g.color ? rgb(g.color) : YES, has = (x: number, y: number) => x >= 0 && y >= 0 && x < w.w && y < w.h && all.has(y * w.w + x);
      if (g.flow) {
        const f = this.drawn?.of === g ? this.drawn.flow : (this.drawn = { of: g, flow: sketchFlow(this.ground.relief, all, g.flow, bad) }).flow, list = [...all].filter(i => f.has(i)), path = g.flow !== 'patch';
        this.flowing(w, f, list, k => { const i = list[k], b = bad.has(i); return [b ? NO : cut.has(i) ? CUT : c, b ? 0.62 : cut.has(i) ? 0.8 : path ? 0.78 : 0.5]; }, line);
        for (const i of cut) { const [x, y] = f.clear(i % w.w + 0.5, ((i / w.w) | 0) + 0.5, 0.36); this.strip(w, x - 0.2, y + 0.2, x + 0.2, y - 0.2, 0.16, BARK, 0.75, 0.036); }
        return;
      }
      const palette = new Map<string, ReturnType<typeof rgb>>();
      let k = 0;
      for (const i of all) {
        const x = i % w.w, y = (i / w.w) | 0, b = bad.has(i), paint = g.colors?.[k++];
        if (paint && !palette.has(paint)) palette.set(paint, rgb(paint));
        this.patch(w, x, y, b ? NO : cut.has(i) ? CUT : paint ? palette.get(paint)! : c, b ? 0.62 : cut.has(i) ? 0.8 : paint ? 0.83 : 0.5, 0.03);
        if (cut.has(i)) this.strip(w, x + 0.2, y + 0.8, x + 0.8, y + 0.2, 0.16, BARK, 0.75, 0.004);   // a stripe as well as a color, for eyes that see red and orange alike
      }
      this.outline(w, has, all, line, CHALK, 0.95);
      if (g.frame) { const f = g.frame, box: number[] = []; for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) if (x === f.x || y === f.y || x === f.x + f.w - 1 || y === f.y + f.h - 1) box.push(y * w.w + x); this.outline(w, (x, y) => x >= f.x && y >= f.y && x < f.x + f.w && y < f.y + f.h, box, line * 2, CHALK, 1); }
    } else if (g.kind === 'edges') {
      const bad = new Set(g.bad ?? []), kept=new Set(g.kept), one = g.edges.length === 1;
      for (const e of g.edges) {
        const { x, y, horizontal } = edgeInfo(w, e), ex = x + +horizontal, ey = y + +!horizontal, b = bad.has(e) || g.barrier === null;
        const [x0, y0] = this.proposed?.at(x, y) ?? [x, y], [x1, y1] = this.proposed?.at(ex, ey) ?? [ex, ey];
        if(kept.has(e)){this.strip(w,x0,y0,x1,y1,line+.12,GOLD,.7);continue;}
        this.strip(w, x0, y0, x1, y1, line * 2 + 0.36, BARK, 0.35);
        this.strip(w, x0, y0, x1, y1, line * 0.9 + 0.29, b ? NO : CHALK, one ? pulse : 1, 0.004);
        for (const [px, py] of [[x0, y0], [x1, y1]]) this.patchDot(w, px, py, line + 0.17, b ? NO : YES);
      }
      if (g.barrier === 'moat') for (const e of g.edges) { const [a, b] = edgeTiles(w, e); for (const t of [a, b]) if (t >= 0 && this.ground.relief.exhibitAt[t]) this.patch(w, t % w.w, (t / w.w) | 0, YES, 0.16, 0.1, this.proposed); }
    } else if (g.kind === 'building') {
      const D = BUILDINGS[g.def], [fw, fd] = footprint(D, g.rot), c = g.ok ? YES : NO; for (let j = 0; j < fd; j++) for (let i = 0; i < fw; i++) if (g.x + i < w.w && g.y + j < w.h) this.patch(w, g.x + i, g.y + j, c, 0.4, 0.03);
      const list: number[] = []; for (let j = 0; j < fd; j++) for (let i = 0; i < fw; i++) list.push((g.y + j) * w.w + g.x + i); this.outline(w, (x, y) => x >= g.x && y >= g.y && x < g.x + fw && y < g.y + fd, list, line, g.ok ? CHALK : NO, 1);
      // An arrow out of the front door shows which way it faces.
      const a = facing(g.rot), dx = Math.sin(a), dy = Math.cos(a), hw = (g.rot % 2 ? fw : fd) / 2, mx = g.x + fw / 2 + dx * (hw + 0.14), my = g.y + fd / 2 + dy * (hw + 0.14), tip: [number, number] = [mx + dx * 0.34, my + dy * 0.34];
      for (const s of [-1, 1]) this.strip(w, mx - dy * 0.26 * s, my + dx * 0.26 * s, tip[0], tip[1], line * 1.6, g.ok ? CHALK : NO, pulse);
      if (D.radius && D.radius < 20) this.ring(w, g.x + fw / 2, g.y + fd / 2, D.radius + Math.max(fw, fd) / 2, line, c, 0.8, { dash: true, fill: 0.08 });
    } else if (g.kind === 'paint') {
      // The thing itself wears the paint already (Houses and Barriers). This says which one it is.
      const b = g.building && sim.d.byId.building(g.building), e = g.exhibit && sim.d.byId.exhibit(g.exhibit), c = g.ok ? CHALK : NO;
      if (b && BUILDINGS[b.def].onPath) { const s = buildingSpot(sim, b.def, b.x, b.y, b.rot); this.ring(w, s.x, s.z, 0.3, line, c, pulse); }
      else if (b) { const [fw, fd] = footprint(BUILDINGS[b.def], b.rot), t = new Set<number>(); for (let j = 0; j < fd; j++) for (let i = 0; i < fw; i++) t.add((b.y + j) * w.w + b.x + i); this.outline(w, (x, y) => x >= b.x && y >= b.y && x < b.x + fw && y < b.y + fd, t, line * 1.3, c, pulse); }
      else if (e) { const t = new Set(e.tiles); this.outline(w, (x, y) => x >= 0 && y >= 0 && x < w.w && y < w.h && t.has(y * w.w + x), t, line * 1.5, c, pulse); }
    } else if (g.kind === 'prop') {
      for(const t of g.bad??[]){
        const x=t%w.w,y=Math.floor(t/w.w);
        this.patch(w,x,y,NO,.56,.03);
        this.strip(w,x+.2,y+.8,x+.8,y+.2,.113,BARK,.88,.004);
      }
      if (g.items.length <= 60) for (const p of g.items) this.ring(w, p.x, p.y, 0.24, line * 0.8, g.ok ? CHALK : NO, 0.9); }
    else this.ring(w, g.x, g.y, g.kind === 'animal' ? Math.max(0.28, (SPECIES[g.species]?.size ?? 0.6) * 0.55) : 0.22, line, g.ok ? CHALK : NO, 1, { fill: 0.25 });
    if((g.kind==='stamp'||g.kind==='habitat')&&g.ok){
      for(const [edges,tone] of [[g.reuse,'#46ffbc'],[g.change,'#ffc333']] as const){
        if(!edges?.length)continue;
        const tint=rgb(tone);
        for(const e of edges){
          const {x,y,horizontal}=edgeInfo(w,e),u=x+Number(horizontal),v=y+Number(!horizontal);
          this.strip(w,x,y,u,v,line+.46,BARK,.89,.009);
          this.strip(w,x,y,u,v,line+.29,tint,pulse,.018);
        }
      }
    }
  }
  private patchDot(w: World, x: number, y: number, r: number, c: RGB): void { const u = this.y(w, x, y) + 0.008; this.ink.quad([[x, u, y - r], [x - r, u, y], [x, u, y + r], [x + r, u, y]], c, 1); }

  frame(sim: Sim, alpha: number, time: number, dt: number, span: number, running = true): void {
    this.heat(sim, dt, running); this.ink.begin(); this.selection(sim, alpha, time, span);
    if(this.ghost?.kind==='building'&&this.ghost.sight){
      this.selection(sim,alpha,time,span,{type:'animal',id:this.ghost.sight});
    }
    if (this.ghost?.kind === 'stamp') this.drawing.show(sim, this.ghost, this.ground.relief, plantSeason(monthFloat(sim.state), sim.state.climate, 0), span); else this.drawing.hide();
    this.planPosts(this.ghost);
    if (this.ghost) { this.stand(sim, this.ghost); this.sketch(sim, this.ghost, time, span); } else if (this.ghostKey) { this.ghostKey = ''; this.clearGhost(); }
    const on = !this.ink.empty; this.draw.visible = this.through.visible = on; if (on) this.ink.end();
  }
  dispose(): void { this.clearGhost(); this.drawing.dispose(); this.scene.remove(this.drawing.root, this.draw, this.through, this.ghostRoot); this.ink.geo.dispose(); for (const m of [this.matA, this.matB, this.good, this.dyed, this.bad, this.goodPlant, this.badPlant]) m.dispose(); }
}

const COOL_HOT: RGB[] = [TEAL, rgb('#5FB4B2'), rgb('#F4E3C1'), rgb('#F58E8C'), WARN], LEAFY: RGB[] = [rgb('#F1EDE4'), rgb('#A9C68A'), rgb('#3D6B3C')], SEEN: RGB[] = [rgb('#F1EDE4'), rgb('#8FC1BF'), TEAL], FENCED = rgb('#5A2312'), GRUBBY: RGB[] = [GOLD, rgb('#E08A3A'), rgb('#8E3B2E')], PRETTY: RGB[] = [rgb('#F1EDE4'), rgb('#E9D43A'), rgb('#0B6E72')], MARKS: RGB[] = [WARN, rgb('#F2A65A'), GOLD, rgb('#7FB069'), TEAL];
const ramp = (r: RGB[], v: number): RGB => { const k = Math.min(0.9999, Math.max(0, v)) * (r.length - 1), i = Math.floor(k), f = k - i, a = r[i], b = r[i + 1]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)]; };

/** Paper tinted one colour in the shade and another in the light, see-through but with its near faces hiding its far ones. */
function ghostMaterial(dark: RGB, light: RGB, strength: number): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.78, depthWrite: true });
  m.onBeforeCompile = s => { s.uniforms.uLift = ghostLift; s.fragmentShader = 'uniform float uLift;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ float l = clamp(sqrt(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * 1.25 - 0.1, 0.0, 1.0); vec3 t = mix(vec3(${dark.map(v => v.toFixed(4)).join()}), vec3(${light.map(v => v.toFixed(4)).join()}), l); diffuseColor.rgb = mix(diffuseColor.rgb, t, ${strength.toFixed(2)}); totalEmissiveRadiance += diffuseColor.rgb * uLift; }`); };
  m.customProgramCacheKey = () => `mm-ghost-${strength}`; return m;
}
/** For a whole design in hand: near enough its own colors to be judged by, with a breath of green for yes, or red for no. */
const printInk = (dark: string, light: string, strength: number, opacity: number) => { const ink = () => Object.assign(ghostMaterial(rgb(dark), rgb(light), strength), { opacity }); return { solid: ink(), leaf: leafy(ink()) }; };
