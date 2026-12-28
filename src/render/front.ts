// The picture behind the title: animals of the game crowding round the sign, close enough to touch, on a sunny day at the zoo.
// It is a little stage of its own, seen at eye level through a long lens, and it borrows the game's animals, plants, buildings and lights.
// Everything is put up piece by piece, a few milliseconds a frame, while the painted cover stays visible.
import * as THREE from 'three';
import type { Animal, AnimalAct, BuildingId, Derived, Exhibit, GameState, GuestGroup, PropId, Sim, SpeciesId, World } from '../core/types.ts';
import { TANK_DEPTH } from '../core/types.ts';
import { SPECIES } from '../content/species.ts';
import { hash2 } from '../core/rng.ts';
import { AnimalRenderer, rigOf } from './animals.ts';
import { Herd } from './view-herd.ts';
import { Shade, patch } from './view-shade.ts';
import { Stuff, buildingShape, propShape } from './view-objects.ts';
import { Culler, Pool } from './view-batch.ts';
import { soilStack } from './view-texture.ts';
import { fillLights, keyLight } from './view-light.ts';

/** Where the eye stands, and how high the lawn lies. The water of the pool is TANK_DEPTH over the bottom of the world, a hand above the lawn. */
const EX = 32, EZ = 46, LAWN = 2, EYE = 1.05, SIDE = 64, WATER = TANK_DEPTH;
const FOV = { wide: 27, tall: 40 } as const;
interface Beast { s: SpeciesId; /** Across the picture, -1 to 1. */ x: number; /** How far from the eye, in tiles. */ d: number; /** Which way it faces: 0 right, 90 at the viewer, 180 left. */ to: number; sex?: 'm' | 'f'; young?: boolean; act?: AnimalAct; leap?: boolean; seed?: number }
const WIDE: Beast[] = [
  { s: 'giraffe', x: -0.84, d: 9.6, to: 50 }, { s: 'elephant', x: -0.7, d: 7.5, to: 56 }, { s: 'lion', x: -0.47, d: 5.7, to: 66 },
  { s: 'penguin', x: -0.93, d: 5, to: 66 }, { s: 'penguin', x: -0.82, d: 5.3, to: 92, sex: 'f' }, { s: 'penguin', x: -0.72, d: 4.9, to: 58 },
  { s: 'zebra', x: -0.33, d: 9, to: 80 }, { s: 'tyrannosaurus', x: 0.93, d: 7.7, to: 142 }, { s: 'dolphin', x: 0.54, d: 7.9, to: 172, leap: true }, { s: 'tiger', x: 0.55, d: 5.7, to: 120 }, { s: 'meerkat', x: 0.84, d: 4.9, to: 112 }, { s: 'meerkat', x: 0.92, d: 5.1, to: 96, sex: 'f' },
];
const TALL: Beast[] = [
  { s: 'giraffe', x: -0.66, d: 12.4, to: 55 }, { s: 'elephant', x: -0.36, d: 8.6, to: 62 }, { s: 'tyrannosaurus', x: 0.86, d: 8.8, to: 140 }, { s: 'lion', x: -0.04, d: 6.7, to: 78 },
  { s: 'penguin', x: -0.84, d: 6.5, to: 62 }, { s: 'penguin', x: -0.6, d: 6.3, to: 84, sex: 'f' }, { s: 'tiger', x: 0.62, d: 6.6, to: 122 },
];

export interface FrontStage {
  /** Now and then somebody calls out. Says who. */
  frame(dt: number): SpeciesId | null;
  /** Everybody is on the stage. */
  ready(): boolean;
  /** Where the pointer is. Heads turn after it. */
  point(clientX: number, clientY: number): void;
  /** Touch an animal: it answers. */
  poke(clientX: number, clientY: number): SpeciesId | null;
  /** One finished picture for tools/pictures.mjs: everybody settled, the dolphin at the top of its leap. */
  still(): void;
  resize(): void; dispose(): void;
}

function paint(w: number, h: number, f: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const sky = () => paint(16, 512, g => { const l = g.createLinearGradient(0, 0, 0, 512); for (const [at, c] of [[0, '#2C8FE0'], [0.3, '#5FB6F2'], [0.52, '#A9DDFB'], [0.62, '#E4F6FF'], [1, '#E4F6FF']] as const) l.addColorStop(at, c); g.fillStyle = l; g.fillRect(0, 0, 16, 512); });
/** A heap of summer cloud: white on top, blue in the folds, flat at the foot. */
const cloud = (seed: number) => paint(512, 256, g => {
  const r = (k: number) => hash2(k, seed, 77), puffs = Array.from({ length: 26 }, (_, i) => { const u = r(i), x = 70 + u * 372, top = Math.sin(u * Math.PI) ** 0.8; return { x, y: 196 - r(i + 40) * 120 * top, r: 22 + r(i + 80) * 34 * (0.4 + top) }; }).sort((a, b) => a.y - b.y);
  for (const [dx, dy, k, c] of [[0, 7, 1.02, '#9CC4E4'], [0, 2, 0.98, '#D8ECFA'], [-3, -5, 0.86, '#FFFFFF']] as const) for (const p of puffs) { const f = g.createRadialGradient(p.x + dx, p.y + dy, p.r * k * 0.55, p.x + dx, p.y + dy, p.r * k); f.addColorStop(0, c); f.addColorStop(1, c + '00'); g.fillStyle = f; g.fillRect(0, 0, 512, 214); }
  const f = g.createLinearGradient(0, 184, 0, 216); g.globalCompositeOperation = 'destination-out'; f.addColorStop(0, '#0000'); f.addColorStop(1, '#000F'); g.fillStyle = f; g.fillRect(0, 180, 512, 80);
});

const GROUND = /* glsl */`
{ vec2 p = vWorld.xz; float n = nz(p * 0.35).x, m = nz(p * 1.3 + 9.0).y, far = smoothstep(10.0, 34.0, ${EZ.toFixed(1)} - p.y);
  vec4 a = texture(uSoil, vec3(p / 1.5, 0.0)), b = texture(uSoil, vec3(p / 1.7, 1.0)), s = texture(uSoil, vec3(p / 1.6, 4.0));
  vec3 lawn = mix(vec3(0.150, 0.420, 0.050), vec3(0.330, 0.590, 0.085), clamp(a.g * 0.75 + (n - 0.5) * 0.9, 0.0, 1.0)) * (0.45 + 1.15 * a.r);
  vec3 dry = mix(vec3(0.800, 0.560, 0.150), vec3(0.930, 0.720, 0.260), clamp(b.g + (n - 0.5), 0.0, 1.0)) * (0.45 + 1.15 * b.r);
  vec3 sand = vec3(0.830, 0.640, 0.400) * (0.45 + 1.1 * s.r);
  float gold = smoothstep(0.42, 0.62, nz(p * 0.11 + 31.0).z + far * 0.35 + (b.b - 0.5) * 0.25);
  float bend = ${EX.toFixed(1)} + 1.6 * sin((${EZ.toFixed(1)} - p.y) * 0.21) + 0.1 * (m - 0.5), way = 1.0 - smoothstep(0.86, 1.02, abs(p.x - bend) + (a.b - 0.5) * 0.3);
  diffuseColor.rgb = mix(mix(lawn, dry, gold), sand, way); }`;

/** A zoo with nobody in it yet and every list and lookup an animal may be drawn by. Room 9 is the pool. */
export function stageZoo(world: World, guests: GuestGroup[]): Sim {
  const none = () => undefined, tiles = world.w * world.h, pool = { id: 9, tank: true, tiles: [] as number[] } as unknown as Exhibit;
  const state: Pick<GameState, 'tick' | 'world' | 'animals' | 'guests' | 'staff' | 'buildings' | 'exhibits' | 'props'> = { tick: 0, world, animals: [], guests, staff: [], buildings: [], exhibits: [], props: [] };
  const d: Pick<Derived, 'exhibitAt' | 'buildingAt' | 'propsAt' | 'versions' | 'byId' | 'animalsIn'> = {
    exhibitAt: new Int32Array(tiles), buildingAt: new Int32Array(tiles), propsAt: new Map(), versions: { terrain: 0, paths: 0, barriers: 0, props: 0, buildings: 0, exhibits: 0 },
    byId: { exhibit: id => (id === pool.id ? pool : undefined), animal: id => state.animals.find(a => a.id === id), building: none, group: none, staff: none }, animalsIn: () => state.animals,
  };
  return { state, d } as Sim;
}

export function createFront(gl: THREE.WebGLRenderer, canvas: HTMLCanvasElement): FrontStage {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV.wide, 1.6, 0.5, 220), shade = new Shade(), stuff = new Stuff(shade), herd = new Herd(scene, shade), zoo = new AnimalRenderer(herd.pen,undefined,shade), sea = new AnimalRenderer(herd.pen), cull = new Culler(), pools: Pool[] = [];
  const textures: THREE.Texture[] = [], rest: (() => void)[] = [], sun = keyLight(scene, 2048, 2.4), ages = new Map<number, number>(), clouds: { o: THREE.Mesh; v: number }[] = [];
  let tall = false, time = 0, ticks = 0, aspect = 0, posed = false, lit = 2, builds = 0;
  fillLights(scene); shade.under(0, 0, SIDE, SIDE); shade.clouds = 0.05; shade.season({ startMonth: 6, tick: 0, climate: 'tropical' } as never);
  scene.background = textures[textures.push(sky()) - 1]; scene.fog = new THREE.Fog('#CFEBFA', 16, 95);
  const at = new THREE.Vector3(EX, LAWN, EZ - 7.5), dir = new THREE.Vector3(-0.55, 0.95, 0.72).normalize(); sun.target.position.copy(at); sun.position.copy(at).addScaledVector(dir, 40); const sc = sun.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 8; sc.bottom = -6; sc.near = 10; sc.far = 70; sc.updateProjectionMatrix(); sun.shadow.normalBias = 0.02; shade.u.uLamp.value.set(dir.x, dir.z).normalize();

  /* ---- a zoo with nothing in it but what the renderer asks about ---- */
  const n = SIDE * SIDE, world = { w: SIDE, h: SIDE, heights: new Uint8Array((SIDE + 1) ** 2).fill(LAWN * 2), terrain: new Uint8Array(n), path: new Uint8Array(n), barrier: new Uint8Array(1), barrierCond: new Uint8Array(1), litter: new Uint8Array(n), owned: new Uint8Array(n) };
  const guest = { x: EX, y: EZ - 1 } as GuestGroup, sim = stageZoo(world, [guest]);
  /** The pool is as deep as a tank, so whoever swims in it lives in a world whose floor is that much lower. */
  const deep = stageZoo({ ...world, heights: new Uint8Array((SIDE + 1) ** 2) }, []);
  zoo.age = sea.age = (_s, a) => ages.get(a.id) ?? 99;

  const across = (x: number, d: number) => EX + x * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect * d;
  const stand = (g: THREE.BufferGeometry | null, material: THREE.Material, depth: THREE.Material | undefined, spots: [x: number, z: number, size: number, turn: number, y?: number][], cast = true) => {
    if (!g) return; const p = new Pool(scene, g, { material, depth, cast }), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); pools.push(p);
    for (const [x, z, k, t, y] of spots) { const v = 0.93 + 0.14 * hash2(Math.round(x * 50), Math.round(z * 50), 5); p.add({ pool: null, i: -1 }, m.compose(new THREE.Vector3(x, LAWN + (y ?? 0), z), q.setFromAxisAngle(up, t), new THREE.Vector3(k, k, k)), v, v, v, 10.99); } p.commit(cull);
  };
  const plant = (id: PropId, spots: [number, number, number, number][], variant = 0) => stand(propShape(id, variant, 'summer'), stuff.plant, stuff.plantDepth, spots);
  const house = (id: BuildingId, x: number, z: number, turn: number, k = 1) => { const s = buildingShape(id); stand(s.body, stuff.solid, stuff.solidDepth, [[x, z, k, turn]]); stand(s.glow, stuff.solid, stuff.solidDepth, [[x, z, k, turn]]); stand(s.spin, stuff.solid, stuff.solidDepth, [[x, z, k, turn]]); };
  /** Scatter over a strip in front of the eye, from `d0` to `d1` tiles off, `k` of them, between `a` and `b` across the picture. */
  const strew = (seed: number, k: number, d0: number, d1: number, a: number, b: number, lo: number, hi: number): [number, number, number, number][] => Array.from({ length: k }, (_, i) => { const r = (q: number) => hash2(i, q, seed), d = d0 + (d1 - d0) * r(1); return [across(a + (b - a) * r(2), d), EZ - d, lo + (hi - lo) * r(3), r(4) * 6.28]; });

  const beasts: { a: Animal; b: Beast; x: number; z: number; until: number }[] = [];
  function bring(b: Beast, id: number): void {
    const x = across(b.x, b.d), z = EZ - b.d, h = (b.to * Math.PI) / 180;
    const a = { id, species: b.s, name: '', sex: b.sex ?? 'm', born: 0, x, y: z, z: 0, px: x, py: z, pz: 0, heading: h, act: b.act ?? 'idle', actUntil: 0, exhibit: 9, sick: null, sedated: 0, bold: 0.5 } as unknown as Animal;
    ages.set(id, b.young ? (SPECIES[b.s].maturity || 1) * 0.15 : 99); (b.leap ? deep : sim).state.animals.push(a); beasts.push({ a, b, x, z, until: 0 });
  }

  /* ---- what has to be put up, in order ---- */
  let jobs: (() => void)[] = [];
  function plan(): void {
    for (const p of pools) p.dispose(); pools.length = 0; for (const f of rest.splice(0)) f(); sim.state.animals.length = deep.state.animals.length = 0; beasts.length = 0; clouds.length = 0; posed = false;
    const cast = tall ? TALL : WIDE;
    jobs = [
      () => { // sky, hills and lawn
        const lawn = new THREE.Mesh(new THREE.PlaneGeometry(260, 200).rotateX(-Math.PI / 2), patch(new THREE.MeshLambertMaterial(), shade, { key: 'front', uniforms: { uSoil: { value: soilStack() } }, fragmentPars: 'uniform highp sampler2DArray uSoil;', color: GROUND })); lawn.position.set(EX, LAWN, EZ - 96); lawn.receiveShadow = true; scene.add(lawn);
        const hills = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: '#7DB548' }), dome = new THREE.SphereGeometry(1, 40, 20); for (const [x, d, w, h] of [[-34, 74, 30, 7], [4, 84, 36, 8.5], [40, 70, 30, 6], [-8, 62, 20, 3.2], [22, 58, 18, 3]]) { const o = new THREE.Mesh(dome, mat); o.position.set(EX + x, LAWN - 0.4, EZ - d); o.scale.set(w, h, 9); hills.add(o); } scene.add(hills);
        for (let i = 0; i < 6; i++) { const t = cloud(i + 3); textures.push(t); const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); const k = 26 + 16 * hash2(i, 1, 4); o.scale.setScalar(k); o.position.set(EX - 62 + i * 25 + 8 * hash2(i, 2, 4), LAWN + 15 + 17 * hash2(i, 3, 4) + (i % 2) * 7, EZ - 130); o.renderOrder = -1; clouds.push({ o, v: 0.25 + 0.2 * hash2(i, 5, 4) }); scene.add(o); }
        rest.push(() => { scene.remove(lawn, hills); lawn.geometry.dispose(); lawn.material.dispose(); dome.dispose(); mat.dispose(); for (const c of clouds) { scene.remove(c.o); c.o.geometry.dispose(); (c.o.material as THREE.Material).dispose(); } });
      },
      () => plant('acacia', [...strew(3, 9, 20, 44, -1, 1, 1.1, 1.6), [across(-1.02, 11.5), EZ - 11.5, 1.5, 1]]), () => plant('kapok', [[across(0.86, 14), EZ - 14, 1.3, 0.4], [across(1.12, 11), EZ - 11, 1.25, 2]]), () => plant('date_palm', [[across(0.36, 15), EZ - 15, 1.35, 0.3], [across(0.44, 17), EZ - 17, 1.2, 2.2], [across(-0.5, 19), EZ - 19, 1.3, 1]]),
      () => plant('maple', strew(8, 22, 30, 56, -1.05, 1.05, 1.5, 2.2)), () => house('carousel', across(-0.42, 17), EZ - 17, 0.3, 1.15), () => house('snack_kiosk', across(tall ? 0.3 : 0.98, 15), EZ - 15, tall ? 0 : -0.35, 1.1),
      () => { if (!cast.some(b => b.leap)) return; pool(cast.find(b => b.leap)!); },
      () => plant('elephant_grass', strew(5, 26, 9, 16, -1.1, 1.1, 0.7, 1.1)), () => plant('flower_bed_red', strew(21, 5, tall ? 5.2 : 3.6, tall ? 6 : 5.4, -1, 1, 0.75, 1)), () => plant('flower_bed_yellow', strew(23, 5, tall ? 5.2 : 3.6, tall ? 6 : 5.6, -1, 1, 0.75, 1)),
      ...cast.map((b, i) => () => { rigOf(b.s, (b.sex ?? 'm') === 'm', !!b.young); bring(b, i + 1); }),
    ];
  }
  function pool(b: Beast): void {
    const x = across(b.x, b.d), z = EZ - b.d, R = 1.75, r = 1.05, g = new THREE.Group();
    const water = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#2FA8DC', emissive: '#0B5F96', emissiveIntensity: 0.5 })); water.scale.set(R, 1, r); water.position.set(x, WATER - 0.02, z); water.receiveShadow = true; g.add(water);
    const stone = new THREE.MeshLambertMaterial({ color: '#CDBB98' }), pebble = new THREE.IcosahedronGeometry(1, 1), m = new THREE.InstancedMesh(pebble, stone, 46), o = new THREE.Object3D(); for (let i = 0; i < 46; i++) { const t = (i / 46) * Math.PI * 2, k = 0.92 + 0.3 * hash2(i, 3, 9); o.position.set(x + Math.cos(t) * (R + 0.06), LAWN + 0.1, z + Math.sin(t) * (r + 0.06)); o.rotation.set(0, -t + hash2(i, 1, 9), 0); o.scale.set(0.15 * k, 0.17 * k, 0.17 * k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color().setScalar(0.8 + 0.3 * hash2(i, 5, 9))); } m.castShadow = m.receiveShadow = true; g.add(m); scene.add(g);
    rest.push(() => { scene.remove(g); water.geometry.dispose(); water.material.dispose(); stone.dispose(); pebble.dispose(); m.dispose(); });
  }

  function size(): void {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight), a = w / h, t = a < 1; gl.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); gl.setSize(w, h, false);
    if (Math.abs(a - aspect) < 1e-3 && posed) return; const again = !aspect || t !== tall || Math.abs(a - aspect) > 0.02; aspect = a; tall = t;
    cam.fov = t ? FOV.tall : FOV.wide; cam.aspect = a; cam.position.set(EX, LAWN + EYE, EZ); cam.lookAt(EX, LAWN + EYE + (t ? -0.62 : 0.14), EZ - 8); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (again) plan();
  }
  /** Out of the water on one side, over, and in again on the other, with time to breathe between. */
  function leap(b: { a: Animal; x: number; z: number }): void {
    const u = ((time * 0.24 + 0.77) % 1) / 0.5, a = b.a, side = Math.cos(a.heading); a.px = a.x; a.py = a.y; a.pz = a.z; a.act = 'show';
    if (u < 1) { a.x = b.x + side * (u - 0.5) * 2.1; a.z = WATER - 0.55 + Math.sin(u * Math.PI) * 1.45; } else { const v = u - 1; a.x = b.x + side * 1.05 * Math.cos(v * Math.PI); a.z = WATER - 1.3; } a.px = a.x; a.pz = a.z;
  }
  /** Roar, trumpet or bray, for as long as one breath takes. */
  const call = (b: { a: Animal; b: Beast; until: number }) => { b.a.act = 'roar'; b.a.actUntil++; b.until = time + 2.6; }; let next = 5;
  const ray = new THREE.Raycaster(), nose = new THREE.Vector2();
  size();
  return {
    ready: () => !jobs.length && lit === 2 && posed,
    still() { time = 0; next = 99; for (let i = 0; i < 40; i++) this.frame(0.05); },
    resize: size,
    frame(dt) {
      if (canvas.clientWidth && (Math.abs(canvas.clientWidth / canvas.clientHeight - aspect) > 1e-3 || Math.abs(canvas.width - canvas.clientWidth * gl.getPixelRatio()) > 1.5)) size();
      // Nobody sees the stage until it is whole, so nothing is drawn before: first the things, then their shaders, and only then the picture.
      if (jobs.length) { const end = performance.now() + 9; do { jobs.shift()!(); } while (jobs.length && performance.now() < end); if (jobs.length) return null; lit = 0; }
      time += dt; shade.u.uTime.value = time; shade.drift(dt); sim.state.tick = deep.state.tick = ++ticks;
      for (const c of clouds) { c.o.position.x += c.v * dt; if (c.o.position.x > EX + 95) c.o.position.x -= 190; }
      for (const b of beasts) { if (b.b.leap) leap(b); else if (b.until && time > b.until) { b.until = 0; b.a.act = b.b.act ?? 'idle'; } }
      let who: SpeciesId | null = null; if (posed && time > next) { next = time + 7 + 7 * hash2(ticks, 3); const b = beasts[Math.floor(hash2(ticks, 5) * beasts.length)]; if (!b.b.leap && !b.until) { call(b); who = b.b.s; } }
      zoo.sync(sim, 1, time + 20, Math.max(dt, 1e-4), 400, null); sea.sync(deep, 1, time + 20, Math.max(dt, 1e-4), 400, null); herd.gather(0, 1);
      if (lit === 0) { lit = 1; const turn = ++builds; void gl.compileAsync(scene, cam).catch(() => {}).then(() => { if (turn === builds) lit = 2; }); } if (lit < 2) return null;
      gl.render(scene, cam); posed = true; return who;
    },
    point(x, y) { const r = canvas.getBoundingClientRect(), nx = ((x - r.left) / r.width) * 2 - 1, ny = ((y - r.top) / r.height) * 2 - 1; guest.x = across(nx, 3.4); guest.y = EZ - 3.4 + ny * 0.6; },
    poke(x, y) {
      const r = canvas.getBoundingClientRect(); ray.setFromCamera(nose.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), cam); const hit = [zoo.pick(ray.ray), sea.pick(ray.ray)].filter(q => !!q).sort((a, b) => a.distance - b.distance)[0], b = hit && beasts.find(q => q.a.id === hit.id); if (!b) return null;
      if (!b.b.leap) call(b); return b.b.s;
    },
    dispose() { jobs = []; builds++; for (const f of rest.splice(0)) f(); for (const p of pools) p.dispose(); zoo.dispose(); sea.dispose(); herd.dispose(); stuff.dispose(); shade.dispose(); for (const t of textures) t.dispose(); sun.dispose(); scene.clear(); },
  };
}
