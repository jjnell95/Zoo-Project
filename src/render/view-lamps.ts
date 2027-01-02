// Lamp light without lamps. Every lit thing in the zoo is stamped into one small map of the land, and every surface reads that map
// once (view-mood.ts). Two hundred lamps cost what one does. Where the light sits on a building comes from its own model: lit globes,
// panes of glass, and the edge of its awning. So a building added later is lit without a word here, and `EXTRA` holds only what no model shows.
import * as THREE from 'three';
import type { TransitView } from './view-transit.ts';
import { housePlan } from './models-workshop.ts';
import type { BuildingId, BuildingRole, Sim, Facade } from '../core/types.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { groundY } from '../core/grid.ts';
import { hub, WHEEL } from './models-midway.ts';
import { LETTERING } from './models-signs.ts';
import { FESTIVE, besidePath, buildingShape, buildingSpot, facing } from './view-objects.ts';
import { APRON, WATER_ID } from './view-relief.ts';
import { GLOW_TOP, type MoodUniforms } from './view-mood.ts';
import { WINDOW, lampOf } from './surface-tag.ts';

type RGB = [number, number, number];
/** Bulbs round the rim of the big wheel. */
const SPOKES = 20;
/** A light on a model, in its own space. `reach` is how far its pool goes, 0 for a bulb that only shines itself. `size` is how wide its halo is, 0 for none. */
export interface Light { x: number; y: number; z: number; reach: number; power: number; size: number; color: RGB; /** The blue of lit water in place of lamp light. */ cool?: true }
const WARM: RGB = [1, 0.68, 0.32], EMBER: RGB = [1, 0.5, 0.2], PARTY: RGB[] = [[1, 0.72, 0.34], [1, 0.42, 0.34], [1, 0.8, 0.42], [0.45, 0.86, 0.7], [1, 0.62, 0.28], [0.98, 0.5, 0.72]];
/** Lights that no model can tell of itself: lamps under water, a spot turned on a statue, a string of bulbs under round eaves. */
const spot = (reach: number, power = 0.5, x = 0, z = 0, y = 0.4): Light => ({ x, y, z, reach, power, size: 0, color: WARM });
const pool = (reach: number, power = 0.55, x = 0, z = 0): Light => ({ x, y: 0.3, z, reach, power, size: 0, color: WARM, cool: true });
const bulb = (x: number, y: number, z: number, size: number, color: RGB = WARM): Light => ({ x, y, z, reach: 0, power: 0, size, color });
const ring = (n: number, r: number, y: number, size = 0.24): Light[] => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * Math.PI * 2; return bulb(Math.cos(a) * r, y - 0.03 * (i % 2), Math.sin(a) * r, size, PARTY[i % PARTY.length]); });
const BOARD = LETTERING.welcome_arch;
const EXTRA: Partial<Record<BuildingId, Light[]>> = {
  exhibit_sign: [spot(1.6, 0.52)],
  welcome_arch: [spot(2.9, 0.85, 0, 0, 1.2), ...Array.from({ length: 15 }, (_, i) => { const t = i / 14; return bulb((t - 0.5) * 1.68, BOARD.y + 0.245 + 0.14 * Math.sin(Math.PI * t) ** 1.2, 0.03, 0.26, PARTY[i % PARTY.length]); })],
  trail_sign: [spot(1.3, 0.4)], flower_arch: [spot(1.6, 0.5), ...Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI; return bulb(Math.cos(a) * 0.4, 1 + Math.sin(a) * 0.42, 0.1, 0.2); })],
  whale_fountain: [pool(2, 0.7), spot(1.9, 0.42)], fountain: [pool(1.8, 0.6), spot(1.9, 0.42)], rock_falls: [pool(2.1, 0.55, 0, 0.4), spot(1.8, 0.35)], koi: [pool(1.5, 0.45)],
  lion_statue: [spot(1.4, 0.55)], award_trophy: [spot(1.4, 0.55)], mammoth_statue: [spot(1.9, 0.55)], sculpture: [spot(1.4, 0.55)], fossil_arch: [spot(1.9, 0.5)],
  trail_lodge:[spot(1.95,.71),bulb(-.819,.945,.834,.62),bulb(.819,.945,.834,.62)],
  quiet_garden:[bulb(-1.115,.625,.747,.62),bulb(1.115,.625,.747,.62)],
  forest_table:[bulb(0,.432,-.46,.65),bulb(0,.432,.46,.65)],
  coral_nursery:[pool(1.88,.58)],fossil_gallery:[spot(2.1,.63)],
  gazebo: [spot(2.2, 0.72), ...ring(16, 0.98, 1.08), bulb(0, 0.98, 0, 0.8)], picnic_pavilion: [spot(2.1, 0.7), bulb(-0.4, 1.1, 0, 0.6), bulb(0.4, 1.1, 0, 0.6)],
  butterfly_dome: [spot(2.6, 0.66), bulb(-0.5, 1, 0.3, 0.8), bulb(0.45, 1.15, -0.2, 0.8), bulb(0.1, 0.8, 0.7, 0.7)], aviary: [spot(2.6, 0.55), bulb(0, 1.3, 0, 0.9)],
  show_stadium: [spot(3.4, 0.62), pool(1.8, 0.7, 0, 0.5)], splash_pad: [pool(1.9, 0.7), spot(1.9, 0.35)], touch_pool: [pool(1.4, 0.6)], swan_lake: [pool(2.4, 0.6), spot(2.4, 0.35)], reef_tunnel: [pool(2.4, 0.8)],
  hot_spring: [spot(2.4, 0.66, 0.5, -0.2)], treetop_tower: [spot(2, 0.45), bulb(0, 1.72, 0, 0.75, EMBER)],
};
/** Where parasols stand in front of a shop, how far forward its own eaves can be. */
const EAVES: Partial<Record<BuildingId, number>> = { rainforest_cafe: 0.27, cafeteria: 0.47 };
/** Who has only a lamp over the door. Shops and the gate hang bulbs along the awning. */
const PORCH: ReadonlySet<BuildingRole> = new Set(['house', 'show', 'restroom', 'firstaid', 'ride', 'teach', 'view', 'staff', 'vet', 'research', 'paleo']);
/** Middles of the lumps a mesh falls into, with how far each reaches. Two are one when they lie within `gap`. */
function lumps(g: THREE.BufferGeometry, gap: number, want: (i: number) => boolean): { x: number; y: number; z: number; nx: number; nz: number; n: number; r: number }[] {
  const p = g.attributes.position, q = g.attributes.normal, all: { x: number; y: number; z: number; nx: number; nz: number; n: number; r: number }[] = [];
  for (let i = 0; i < p.count; i += 3) {
    if (!want(i)) continue; const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    let k = all.find(k => Math.hypot(k.x / k.n - x, k.y / k.n - y, k.z / k.n - z) < gap); if (!k) all.push(k = { x: 0, y: 0, z: 0, nx: 0, nz: 0, n: 0, r: 0 });
    k.x += x; k.y += y; k.z += z; k.nx += q.getX(i); k.nz += q.getZ(i); k.n++; k.r = Math.max(k.r, Math.hypot(p.getX(i) - k.x / k.n, p.getZ(i) - k.z / k.n));
  }
  return all.map(k => ({ ...k, x: k.x / k.n, y: k.y / k.n, z: k.z / k.n }));
}
const known = new Map<BuildingId, Light[]>();
/** Where a building shines, worked out from its model once. */
export function lightsOf(id: BuildingId, f?: Facade): Light[] {
  if (f) {
    const { eave, front, wide, gate, kiosk } = housePlan(id);
    const y = eave - (gate?.391:kiosk?.217:.272) - (f.shade === 'bare' ? .023 : .127) - .065;
    const z = front + (f.shade === 'bare' ? .128 : .304);
    const lights: Light[] = [{ x:0, y, z, reach: 1.5 + wide*.41, power:f.lights?.71:.32, size:0, color:WARM }];
    if (f.lights) for (const s of [-1,1]) lights.push(bulb(s * (wide*.5-.026), y, z, 1.45));
    return lights;
  }
  const have = known.get(id); if (have) return have; const out: Light[] = [], D = BUILDINGS[id], { body, glow } = buildingShape(id); known.set(id, out); if (!D) return out; out.push(...EXTRA[id] ?? []);
  const warm = D.role === 'enrich' || D.role === 'shelter';
  // Treat adjoining clerestory panes as one lamp. A separate pool for
  // each pane washes out the hall and multiplies work across busy plazas.
  const gap = id === 'valley_market' ? .56 : .3;
  if (glow) for (const k of lumps(glow, gap, () => true)) { const lamp = D.role === 'light', small = k.r < 0.12 && !lamp; out.push({ x: k.x, y: k.y, z: k.z, reach: lamp ? 3 : small ? 1.5 : 2.1, power: lamp ? 0.98 : small ? 0.3 : 0.7, size: lamp ? 2.5 : small ? 0.55 : 1.1, color: warm ? EMBER : WARM }); }
  const tags = body.attributes.aGlow; if (tags) for (const k of lumps(body, 0.34, i => lampOf(tags.getX(i)) === WINDOW)) { const l = Math.hypot(k.nx, k.nz) || 1; out.push({ x: k.x + k.nx / l * 0.45, y: k.y, z: k.z + k.nz / l * 0.45, reach: 1.25, power: 0.42, size: 0, color: WARM }); }
  if (id === 'ferris_wheel') { out.push({ x: 0, y: 0.9, z: 0.8, reach: 3.2, power: 0.8, size: 0, color: WARM }); return out; }
  const party = FESTIVE.has(D.role); if (D.onPath || !(party || PORCH.has(D.role))) return out;
  // The front edge of the awning or the eaves, at a height a hand could reach.
  const p = body.attributes.position, most = EAVES[id] ?? 9; let z = -9, x0 = 9, x1 = -9, y = 9; for (let i = 0; i < p.count; i++) { const h = p.getY(i); if (h > 0.68 && h < 1.25 && p.getZ(i) < most) z = Math.max(z, p.getZ(i)); }
  for (let i = 0; i < p.count; i++) { const h = p.getY(i); if (h > 0.68 && h < 1.25 && p.getZ(i) > z - 0.05 && p.getZ(i) < most) { x0 = Math.min(x0, p.getX(i)); x1 = Math.max(x1, p.getX(i)); y = Math.min(y, h); } }
  const wide = x1 - x0;
  if (z < 0) { out.push({ x: 0, y: 1, z: 0, reach: Math.max(D.w, D.d) * 0.85 + 0.6, power: 0.62, size: 0, color: WARM }); return out; }
  out.push({ x: (x0 + x1) / 2, y: y - 0.02, z: z + 0.32, reach: party ? 1.7 + wide * 0.55 : 1.8, power: party ? 0.86 : 0.6, size: 0, color: WARM });
  if (!party) out.push(bulb((x0 + x1) / 2, y - 0.02, z - 0.03, 0.9));      // the pool lies before the door, the lamp itself hangs under the eaves
  if (party && wide > 0.5) { const n = Math.round(wide / 0.13); for (let i = 0; i <= n; i++) { const t = i / n, sag = Math.abs(Math.sin(t * Math.PI * Math.max(1, Math.round(wide)))); out.push({ x: x0 + wide * t, y: y + 0.03 - sag * 0.045, z: z + 0.03, reach: 0, power: 0, size: 0.2, color: PARTY[i % PARTY.length] }); } }
  return out;
}

/** Something that throws a pool on the land: where, how far, how strong, and whether it is lamp light or the glow of a tank. */
export interface Pool { x: number; z: number; reach: number; power: number }
export interface Plot { x: number; z: number; w: number; h: number; dots: number }
/** Stamp pools into one channel of the map as square roots, so that dim edges stay smooth. Two pools that meet never burn out. */
export function stamp(map: Uint8Array, plot: Plot, channel: number, pools: Iterable<Pool>): void {
  const { dots, w, h } = plot;
  for (const p of pools) {
    const cx = (p.x - plot.x) * dots - 0.5, cy = (p.z - plot.z) * dots - 0.5, r = p.reach * dots, x0 = Math.max(0, Math.ceil(cx - r)), x1 = Math.min(w - 1, Math.floor(cx + r)), y0 = Math.max(0, Math.ceil(cy - r)), y1 = Math.min(h - 1, Math.floor(cy + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r); if (d >= 1) continue; const add = p.power * (1 - d) * (1 - d) * (0.62 + 0.38 / (1 + 9 * d)), k = (y * w + x) * 4 + channel, was = (map[k] / 255) ** 2;
      map[k] = Math.round(255 * Math.sqrt(was + add - was * add));
    }
  }
}

const VERT = /* glsl */`
attribute vec4 aBulb; varying vec4 vBulb; uniform float uPixels, uTime, uStir;
void main(){ vBulb = vec4(aBulb.rgb, step(aBulb.w, 0.4)); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  gl_Position.z -= 0.24 * abs(projectionMatrix[2][2]);                     // a globe does not stand in its own light
  float wink = 1.0 - uStir * vBulb.w * 0.35 * (0.5 + 0.5 * sin(uTime * 1.9 + position.x * 9.0 + position.z * 13.0));
  vBulb.rgb *= wink; gl_PointSize = clamp(aBulb.w * uPixels, 2.0, 320.0); }
`;
const FRAG = /* glsl */`
varying vec4 vBulb; uniform float uLamps;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float ring = 1.0 - d, wide = ring * ring * ring, core = exp(-d * d * mix(120.0, 7.0, vBulb.w));
  gl_FragColor = vec4((vBulb.rgb * wide * mix(0.42, 0.55, vBulb.w) * sqrt(uLamps) + mix(vBulb.rgb, vec3(1.0, 0.93, 0.78), 0.6) * core * mix(0.7, 0.95, vBulb.w)) * sqrt(uLamps), 1.0); }
`;
/** Keeps the map of lamp light and the halos round the lamps in step with the zoo. Nothing is worked out until some other light than day is wanted. */
export class Lamps {
  private readonly plot: Plot; private readonly map: Uint8Array; private readonly tex: THREE.DataTexture; private seen = ''; private wait = 0;
  readonly halos: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private wheels: { id: number; at: number; x: number; y: number; z: number; c: number; s: number }[] = [];
  /** How often the map has been drawn afresh, for tuning. */
  stamped = 0;
  constructor(private scene: THREE.Object3D, private sim: Sim, private u: MoodUniforms, time: THREE.IUniform, private street: readonly { x: number; y: number; z: number }[],
    private lanterns: readonly {x:number; y:number; z:number}[], private transit:TransitView) {
    const w = sim.state.world, A = APRON + 2, wide = w.w + A * 2, high = w.h + A * 2, dots = Math.min(4, 512 / Math.max(wide, high)); this.plot = { x: -A, z: -A, w: Math.ceil(wide * dots), h: Math.ceil(high * dots), dots };
    this.map = new Uint8Array(this.plot.w * this.plot.h * 4); const t = this.tex = new THREE.DataTexture(this.map as Uint8Array<ArrayBuffer>, this.plot.w, this.plot.h, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter;
    this.halos = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: { uLamps: u.uLamps, uTime: time, uPixels: { value: 1 }, uStir: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.halos.name = 'Lamp light'; this.halos.frustumCulled = false; this.halos.renderOrder = 8; this.halos.visible = false; scene.add(this.halos);
  }
  /** `turn` is how far round a ride is just now. */
  frame(on: boolean, pixels: number, dt: number, still: boolean, turn: (id: number) => number, restyled = 0): void {
    this.halos.visible = on && this.u.uLamps.value > 0.02; if (!on) return;
    let shut = 0; for (const b of this.sim.state.buildings) if (!b.open) shut = (Math.imul(shut, 31) + b.id) | 0;                 // opening and closing is told to nobody else
    const v = this.sim.d.versions, key = `${v.buildings}.${v.props}.${v.terrain}.${v.exhibits}.${shut}.${restyled}.${v.paths}.${this.transit.lightVersion}`; this.wait -= dt;
    // While land is being shaped under the hand, a few times a second will do.
    if (key !== this.seen && (this.wait <= 0 || !this.stamped)) { this.seen = key; this.wait = 0.2; this.draw(); }
    if (!this.halos.visible) return; const m = this.halos.material.uniforms; m.uPixels.value = pixels; m.uStir.value = still ? 0 : 1;
    if (this.wheels.length && this.halos.geometry.attributes.position) { const p = this.halos.geometry.attributes.position as THREE.BufferAttribute; for (const w of this.wheels) this.rim(p, w, turn(w.id)); p.needsUpdate = true; }
  }
  private rim(p: THREE.BufferAttribute, w: Lamps['wheels'][number], turn: number): void {
    for (let i = 0; i < SPOKES; i++) { const [x, y] = hub(i * WHEEL.cars / SPOKES, turn), z = 0.34; p.setXYZ(w.at + i, w.x + x * w.c + z * w.s, w.y + y, w.z - x * w.s + z * w.c); }
  }
  private draw(): void {
    const { sim, map, plot } = this, w = sim.state.world, warm: Pool[] = [], glass: Pool[] = [], pos: number[] = [], bulb: number[] = []; this.stamped++; map.fill(0); this.wheels = [];
    const bulbs = (x: number, y: number, z: number, c: RGB, size: number) => { pos.push(x, y, z); bulb.push(...c, size); };
    for (const b of sim.state.buildings) {
      if (!b.open || !BUILDINGS[b.def]) continue; const s = buildingSpot(sim, b.def, b.x, b.y, b.rot), a = facing(b.rot), c = Math.cos(a), n = Math.sin(a);
      for (const l of lightsOf(b.def, b.facade)) { const x = s.x + l.x * c + l.z * n, z = s.z - l.x * n + l.z * c; if (l.reach) (l.cool ? glass : warm).push({ x, z, reach: l.reach, power: l.power }); if (l.size) bulbs(x, s.y + l.y, z, l.color, l.size); }
      if (b.def === 'ferris_wheel') { this.wheels.push({ id: b.id, at: pos.length / 3, x: s.x, y: s.y, z: s.z, c, s: n }); for (let i = 0; i < SPOKES; i++) bulbs(s.x, s.y, s.z, PARTY[i % PARTY.length], 0.3); }
    }
    for (const p of sim.state.props) {
      if(p.def==='starfall_keep'||p.def==='moon_crystals'||p.def==='elephant_fountain'){
        const [x,z]=besidePath(sim,p.def,p.x,p.y),gate=p.def==='starfall_keep';
        (gate?warm:glass).push({x,z,reach:(gate?2.8:1.74)*p.scale,power:gate?.85:.57});
        const up=groundY(w,x,z),h=gate?1.77:p.def==='moon_crystals'?.602:1.018;
        bulbs(x,up+h*p.scale,z,gate?WARM:[.32,.883,1],p.scale*(gate?1.846:1.136));
        if(gate)bulbs(x,up+.52*p.scale,z,EMBER,1.33*p.scale);
        continue;
      }
      if (p.def !== 'stone_lantern' && p.def !== 'garden_pagoda') continue;
      const [x,z]=besidePath(sim,p.def,p.x,p.y), pagoda=p.def==='garden_pagoda';
      warm.push({x,z,reach:(pagoda?2.55:1.63)*p.scale,power:pagoda?.8:.64});
      const up=groundY(w,x,z);
      for(let i=0;i<(pagoda?5:1);i++)
        bulbs(x,up+(.36+.445*i)*p.scale,z,pagoda?EMBER:WARM,(pagoda?1.52:.76)*p.scale);
    }
    for (const l of this.street) { warm.push({ x: l.x, z: l.z, reach: 3, power: 0.95 }); bulbs(l.x, l.y + 1.01, l.z, WARM, 2.3); }
    for (const p of this.lanterns) {
      warm.push({x:p.x,z:p.z,reach:1.1,power:.47});
      bulbs(p.x,p.y,p.z,WARM,.78);
    }
    for (const p of this.transit.litStations()) {
      // Four globe lamps along the platform and a downlight underneath,
      // transformed by the same station angle as the 3D model.
      warm.push({x:p.x,z:p.z,reach:2.47,power:.88});
      const cos=Math.cos(p.angle),sin=Math.sin(p.angle);
      bulbs(p.x,p.up-.35,p.z,WARM,1.05);
      for(const a of [-.624,.624]) for(const b of [-.822,.822])
        bulbs(p.x+cos*a-sin*b,p.up+p.height-.183,p.z+sin*a+cos*b,WARM,1.04);
    }
    stamp(map, plot, 0, warm);
    for (const e of sim.state.exhibits) if (e.tank) for (const i of e.tiles) glass.push({ x: i % w.w + 0.5, z: ((i / w.w) | 0) + 0.5, reach: 1.7, power: 0.36 }); stamp(map, plot, 1, glass);
    const wet: Pool[] = [], room = sim.d.exhibitAt; for (let i = 0; i < w.terrain.length; i++) if (WATER_ID[w.terrain[i]] && !(room[i] && sim.d.byId.exhibit(room[i])?.tank)) wet.push({ x: i % w.w + 0.5, z: ((i / w.w) | 0) + 0.5, reach: 2.1, power: 0.3 }); stamp(map, plot, 2, wet);
    for (let y = 0; y < plot.h; y++) for (let x = 0; x < plot.w; x++) map[(y * plot.w + x) * 4 + 3] = Math.round(255 / GLOW_TOP * groundY(w, Math.min(w.w, Math.max(0, plot.x + (x + 0.5) / plot.dots)), Math.min(w.h, Math.max(0, plot.z + (y + 0.5) / plot.dots))));
    this.tex.needsUpdate = true; if (this.u.uGlow.value !== this.tex) { this.u.uGlow.value.dispose(); this.u.uGlow.value = this.tex; }
    const k = plot.dots; this.u.uGlowAt.value.set(k / plot.w, k / plot.h, -plot.x * k / plot.w, -plot.z * k / plot.h);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aBulb', new THREE.Float32BufferAttribute(bulb, 4)); this.halos.geometry.dispose(); this.halos.geometry = g;
  }
  dispose(): void {
    this.scene.remove(this.halos); this.halos.geometry.dispose(); this.halos.material.dispose();
    // In daylight the fallback sampler is still bound. A short visit can
    // end without ever switching on the lamps and replacing that texture.
    if(this.u.uGlow.value!==this.tex)this.u.uGlow.value.dispose();
    this.tex.dispose();
  }
}
