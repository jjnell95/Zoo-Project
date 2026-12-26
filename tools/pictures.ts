// The page side of tools/pictures.mjs: stages each picture with the game's own engine and hands it over as a WebP data URL.
import * as THREE from 'three';
import type { ScenarioDef, Sim, SpeciesId } from '../src/core/types.ts';
import { FREE_MAPS, SCENARIOS, freeMap } from '../src/content/index.ts';
import { createSim } from '../src/sim/sim.ts';
import { materials } from '../src/render/load-surfaces.ts';
import { createView } from '../src/render/view.ts';
import { createFront } from '../src/render/front.ts';

/** Where to stand for each scenario: over which animals, how many tiles across, how far to step aside from them (tiles right and down in the picture), and who stands large in the corner. */
const SHOTS: Record<string, { on: SpeciesId[]; span?: number; dx?: number; dy?: number; star: SpeciesId; big?: number; low?: number; left?: number }> = {
  first_yard: { on: ['lion'], star: 'lion' }, the_pit: { on: ['brown_bear'], star: 'brown_bear' }, no_fences: { on: ['zebra', 'giraffe'], star: 'giraffe', big: 0.98 }, big_cats: { on: ['tiger'], star: 'tiger' }, long_winter: { on: ['polar_bear'], star: 'polar_bear' }, red_ink: { on: [], star: 'elephant' },
  low_tide: { on: ['sea_lion'], star: 'dolphin', left: -0.04 }, rainforest: { on: ['gorilla'], star: 'gorilla' }, short_visit: { on: ['gorilla'], star: 'flamingo', big: 0.95 }, pedigree: { on: ['red_panda', 'snow_leopard'], star: 'giant_panda' }, shark_cove: { on: ['reef_shark'], star: 'great_white', big: 0.9 }, tar_and_ice: { on: ['mammoth'], star: 'mammoth', big: 0.85 }, deep_time: { on: ['triceratops'], star: 'tyrannosaurus', big: 1.02, low: 0.1, left: -0.3 },
};
/** The same for the maps: aside to the right and down, and how wide, so that what makes a map special is in the picture. */
const MAPS: Record<string, [number, number, number]> = { island: [4, -7, 42], valley: [-1, -9, 44], city: [3, -5, 36], jungle: [-7, -1, 34], desert: [5, -2, 32], snowfield: [5, -2, 34], savanna: [-5, -2, 32] };
const G = window as unknown as Record<string, unknown>, canvas = document.getElementById('c') as HTMLCanvasElement; let view: ReturnType<typeof createView> | null = null;
const size = (w: number, h: number) => { canvas.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px`; };
const grab = async (w: number, h: number, q: number, star?: { url: string; big: number; low: number; left: number }) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, w, h);
  if (star) { // the hero of the piece, cut out, in the lower left corner
    const i = new Image(); i.src = star.url; await i.decode(); const t = document.createElement('canvas'); t.width = i.width; t.height = i.height; const x = t.getContext('2d', { willReadFrequently: true })!; x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, t.width, t.height).data; let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; for (let k = 3; k < d.length; k += 4) if (d[k] > 20) { const p = (k - 3) / 4, u = p % t.width, v = Math.floor(p / t.width); if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
    const s = Math.min((h * star.big) / (y1 - y0), (w * (0.64 - star.left)) / (x1 - x0)), W = (x1 - x0) * s, H = (y1 - y0) * s, l = g.createLinearGradient(0, 0, w * 0.75, 0); l.addColorStop(0, 'rgba(20,34,10,.38)'); l.addColorStop(1, 'rgba(20,34,10,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h);
    const put = () => g.drawImage(t, x0, y0, x1 - x0, y1 - y0, w * (0.02 + star.left), h * (1 + star.low) - H, W, H); g.save(); for (let a = 0; a < 16; a++) { g.shadowColor = '#FFF6DC'; g.shadowBlur = 0; g.shadowOffsetX = Math.cos(a / 16 * 6.283) * h * 0.0095; g.shadowOffsetY = Math.sin(a / 16 * 6.283) * h * 0.0095; put(); } g.restore(); put();
  } return c.toDataURL('image/webp', q);
};
async function shoot(s: Sim, x: number, y: number, span: number, w: number, h: number, q: number, star?: { id: SpeciesId; big: number; low: number; left: number }): Promise<string> {
  await materials();
  view ??= createView(canvas); view.setSim(s); for (let i = 0; i < 60; i++) s.step(); size(160, 100); view.focus(x, y, span); view.hold(2); for (let i = 0; i < 16; i++) { s.step(); view.focus(x, y, span); view.frame(0.1, 1); }
  size(w * 2, h * 2); view.resize(); for (let i = 0; i < 3; i++) { view.focus(x, y, span); view.frame(0.1, 1); } return grab(w, h, q, star && { ...star, url: view.portrait('species', star.id, 512) });
}
G.scenario = (id: string, w: number, h: number, q: number) => {
  const def = SCENARIOS.find(s => s.id === id)!, s = createSim({ scenario: def, zooName: 'Zoo' }), k = SHOTS[id], a = s.state.animals.filter(b => k.on.includes(b.species)), mean = (f: (b: { x: number; y: number }) => number) => a.reduce((t, b) => t + f(b), 0) / a.length, v = def.view ?? { x: s.state.entrance.x, y: s.state.entrance.y - 8, span: 24 };
  console.log(id, [...new Set(s.state.animals.map(b => b.species))].join(' ')); const at = a.length ? { x: mean(b => b.x), y: mean(b => b.y) } : v, dx = (k.dx ?? -2.5) * 0.7, dy = (k.dy ?? 0.8) * 0.7; return shoot(s, at.x + dx - dy, at.y + dx + dy, k.span ?? 15, w, h, q, { id: k.star, big: k.big ?? 0.74, low: k.low ?? 0.03, left: k.left ?? 0 });
};
G.map = (id: string, w: number, h: number, q: number) => { const m = FREE_MAPS.find(f => f.id === id)!, s = createSim({ scenario: freeMap(m, true) as ScenarioDef, zooName: 'Zoo' }), v = m.view([s.state.entrance.x, s.state.entrance.y]); const [dx, dy, span] = MAPS[id] ?? [0, 0, 24]; return shoot(s, v.x + (dx - dy) * 0.7, v.y + (dx + dy) * 0.7, span, w, h, q); };
G.front = async (w: number, h: number, W: number, H: number, q: number) => {
  await materials();
  size(W, H); const gl = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; const f = createFront(gl, canvas); for (let i = 0; i < 900 && !f.ready(); i++) { f.frame(1 / 60); await new Promise(r => setTimeout(r, 15)); } f.still(); return grab(w, h, q);
};
G.ids = { scenarios: SCENARIOS.map(s => s.id), maps: FREE_MAPS.map(m => m.id) }; G.__ready = true;
