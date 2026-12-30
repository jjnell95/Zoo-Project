// A small plan of the grounds, drawn in the same projection as the camera so up is always up.
// The visible area is then a plain rectangle, and turning the camera turns the plan with it.
import { PAINTS } from '../content/paints.ts';
import { traceTrack } from '../core/track.ts';
import { carAt, timetable } from '../core/transport.ts';
import { h } from './dom.ts';
import { TERRAIN, TERRAIN_IDS, PATHS, PATH_IDS, BUILDINGS } from '../content/index.ts';
import { footprint } from '../core/grid.ts';
import type { App } from './app.ts';
import type { Sim } from '../core/types.ts';

const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const CELL = 3; // plan pixels per tile, so fences have somewhere to go
type Frame = { ox: number; oy: number; ux: number; uy: number; vx: number; vy: number };

export function drawPlan(sim: Sim, c: HTMLCanvasElement) {
  const w = sim.state.world; c.width = w.w * CELL; c.height = w.h * CELL;
  const g = c.getContext('2d')!, img = g.createImageData(c.width, c.height), d = img.data;
  const ground = TERRAIN_IDS.map(t => rgb(TERRAIN[t].color)), walk = PATH_IDS.map(p => rgb(PATHS[p].color)), dark: [number, number, number] = [84, 52, 24];
  for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) {
    const i = y * w.w + x, base = w.path[i] ? walk[w.path[i] - 1] : ground[w.terrain[i]], f = w.owned[i] ? 1 : 0.72, trees = sim.d.cover[i] > 0.3 && !w.path[i] ? 0.86 : 1;
    const lift = 1 + (w.heights[y * (w.w + 1) + x] - w.heights[(y + 1) * (w.w + 1) + x + 1]) * 0.09;
    for (let b = 0; b < CELL; b++) for (let a = 0; a < CELL; a++) {
      const north = b === 0 && w.barrier[y * w.w + x], west = a === 0 && w.barrier[w.w * (w.h + 1) + y * (w.w + 1) + x], c3 = north || west ? dark : base, k = ((y * CELL + b) * c.width + x * CELL + a) * 4, m = north || west ? 1 : f * trees * lift;
      d[k] = Math.min(255, c3[0] * m); d[k + 1] = Math.min(255, c3[1] * m); d[k + 2] = Math.min(255, c3[2] * m); d[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  for (const b of sim.state.buildings) { const def = BUILDINGS[b.def]; if (def.onPath) continue; const [fw, fd] = footprint(def, b.rot); g.fillStyle = def.place === 'grounds' ? '#D8432B' : '#94502F'; g.fillRect(b.x * CELL, b.y * CELL, fw * CELL, fd * CELL); }
}

/** Draw on top of the static site plan so a repaint, closure or moving
 * car is reflected without recalculating the terrain. */
export function drawLines(sim:Sim,g:CanvasRenderingContext2D,at:(x:number,y:number)=>[number,number],px:number) {
  const {transport,world:w,tick}=sim.state;
  if(!transport?.length)return;
  const point=(t:number)=>at(t%w.w+.5,Math.floor(t/w.w)+.5);
  g.save();
  g.lineJoin=g.lineCap='round';
  for(const line of transport){
    const color=PAINTS[line.color].hex;
    g.beginPath();
    traceTrack(w,line,(x,y)=>g.lineTo(...at(x,y)));
    if(line.loop)g.closePath();
    g.setLineDash(line.open?[]:[3*px,3*px]);
    g.strokeStyle='#312716';g.lineWidth=2.65*px;g.stroke();
    g.strokeStyle=line.open?color:'#f3d8ac';g.lineWidth=1.44*px;g.stroke();
    g.setLineDash([]);
    for(const {tile} of line.stops){
      g.beginPath();g.arc(...point(tile),2.13*px,0,Math.PI*2);
      g.fillStyle=line.open?'#fffae6':'#a1977d';g.fill();
      g.strokeStyle='#312716';g.lineWidth=.79*px;g.stroke();
    }
    if(line.open){
      g.fillStyle='#fffbd4';
      for(let i=0,n=timetable(w,line).cars;i<n;i++){
        const car=carAt(w,line,i,tick);
        if(!car.progress)continue;
        g.beginPath();g.arc(...at(car.x,car.y),1.33*px,0,Math.PI*2);g.fill();
        g.strokeStyle='#38250b';g.lineWidth=.52*px;g.stroke();
      }
    }
  }
  g.restore();
}

export function drawGuidePlan(sim:Sim,c:HTMLCanvasElement) {
  drawPlan(sim,c);
  drawLines(sim,c.getContext('2d')!,(x,y)=>[x*CELL,y*CELL],Math.max(.9,c.width/190));
}

export class MiniMap {
  el: HTMLCanvasElement; private g: CanvasRenderingContext2D; private plan = document.createElement('canvas'); private key = '';
  private shown = '';
  private sim: Sim | null = null; private map: { f: Frame; s: number; px: number; py: number } | null = null;
  constructor(private app: App) {
    this.el = h('canvas', { class: 'minimap', tabindex: '0', role: 'application', 'aria-label': 'Map of your zoo. Click to move the view.' });
    this.g = this.el.getContext('2d')!;
    let held = false;
    const to = (e: PointerEvent) => { const m = this.map; if (!m) return; const r = this.el.getBoundingClientRect(), p = this.unmap(((e.clientX - r.left) / r.width) * this.el.width, ((e.clientY - r.top) / r.height) * this.el.height); if (p) { app.follow(null); app.game.view.focus(p.x, p.y); } };
    this.el.addEventListener('pointerdown', e => { held = true; try { this.el.setPointerCapture(e.pointerId); } catch { /* synthetic */ } to(e); });
    this.el.addEventListener('pointermove', e => { if (held) to(e); });
    for (const t of ['pointerup', 'pointercancel'] as const) this.el.addEventListener(t, () => { held = false; });
  }
  private frameOf(sim: Sim): Frame | null {
    const v = this.app.game.view, { w, h: hh } = sim.state.world;
    try { const o = v.project(0, 0), a = v.project(w, 0), b = v.project(0, hh); return { ox: o.x, oy: o.y, ux: (a.x - o.x) / w, uy: (a.y - o.y) / w, vx: (b.x - o.x) / hh, vy: (b.y - o.y) / hh }; } catch { return null; }
  }
  private unmap(x: number, y: number) {
    const m = this.map; if (!m || !this.sim) return null; const { ux, uy, vx, vy } = m.f, sx = (x - m.px) / m.s, sy = (y - m.py) / m.s, det = ux * vy - vx * uy; if (Math.abs(det) < 1e-9) return null;
    const w = this.sim.state.world; return { x: Math.min(w.w, Math.max(0, (sx * vy - sy * vx) / det)), y: Math.min(w.h, Math.max(0, (sy * ux - sx * uy) / det)) };
  }
  draw(sim: Sim) {
    const box = this.el.getBoundingClientRect(); if (!box.width) return;
    if(this.sim!==sim)this.key=this.shown='';
    this.sim = sim; const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
    if (this.el.width !== W || this.el.height !== H) { this.el.width = W; this.el.height = H; this.shown=''; }
    const v = sim.d.versions, key = [v.terrain, v.paths, v.barriers, v.props, v.buildings, sim.state.seed].join(); if (key !== this.key) { this.key = key; drawPlan(sim, this.plan); }
    const f = this.frameOf(sim); if (!f) return;
    // Thousands of guest and animal markers cost nothing on a still
    // clock. Panning, projection changes, edits, or the next simulated
    // tick still update both the drawing and the inverse click transform.
    const view=document.documentElement;
    const shown=[key,sim.edits,sim.state.tick,W,H,dpr,view.clientWidth,view.clientHeight,
      f.ox,f.oy,f.ux,f.uy,f.vx,f.vy].join('/');
    if(this.shown===shown)return;
    this.shown=shown;
    const w = sim.state.world, xs = [0, f.ux * w.w, f.vx * w.h, f.ux * w.w + f.vx * w.h], ys = [0, f.uy * w.w, f.vy * w.h, f.uy * w.w + f.vy * w.h];
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = 3 * dpr, s = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
    const px = W / 2 - ((x0 + x1) / 2) * s, py = H / 2 - ((y0 + y1) / 2) * s; this.map = { f, s, px, py };
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.setTransform(f.ux * s, f.uy * s, f.vx * s, f.vy * s, px, py); g.imageSmoothingEnabled = true; g.drawImage(this.plan, 0, 0, w.w, w.h); g.setTransform(1, 0, 0, 1, 0, 0);
    { const q = [[0, 0], [w.w, 0], [w.w, w.h], [0, w.h]].map(([x, y]) => [px + (x * f.ux + y * f.vx) * s, py + (x * f.uy + y * f.vy) * s]); g.beginPath(); q.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.strokeStyle = '#E9D3A1'; g.lineWidth = 2 * dpr; g.lineJoin = 'round'; g.stroke(); }
    const at = (x: number, y: number): [number, number] => [px + (x * f.ux + y * f.vx) * s, py + (x * f.uy + y * f.vy) * s], blob = (x: number, y: number, r: number) => { const [a, b] = at(x, y); g.fillRect(a - r, b - r, 2 * r, 2 * r); };
    g.fillStyle = 'rgba(40,24,10,.6)'; for (const p of sim.state.guests) blob(p.x, p.y, 0.8 * dpr);
    for (const a of sim.state.animals) { g.fillStyle = a.escaped || a.sick ? '#E8402A' : '#FFD02E'; blob(a.x, a.y, (a.escaped ? 2.6 : 1.4) * dpr); }
    drawLines(sim,g,at,dpr);
    const L = px - f.ox * s, T = py - f.oy * s;
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 2 * dpr; g.strokeRect(L, T, view.clientWidth * s, view.clientHeight * s);
    g.strokeStyle = '#3E2611'; g.lineWidth = dpr * 0.75; g.strokeRect(L - 1.4 * dpr, T - 1.4 * dpr, view.clientWidth * s + 2.8 * dpr, view.clientHeight * s + 2.8 * dpr);
  }
}
