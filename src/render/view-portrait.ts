// Pictures of single things for the interface, taken with the game's own renderer into one small target.
import * as THREE from 'three';
import type { Sim, SpeciesId, PropId, BuildingId, BarrierId, PathId, TerrainId, StaffRole, GuestMember, View, World, GameState, ZooColors } from '../core/types.ts';
import { TERRAIN_IDS, PATH_IDS, BARRIER_IDS, PROP_IDS, BUILDING_IDS, SPECIES_IDS } from '../content/ids.ts';
import { LANDSCAPES } from '../content/wilds.ts';
import { TERRAIN } from '../content/terrain.ts';
import { edgeCount, hEdge } from '../core/grid.ts';
import { AnimalRenderer } from './animals.ts';
import { PeopleRenderer } from './people.ts';
import { Shade } from './view-shade.ts';
import { Ground } from './view-ground.ts';
import { Water } from './view-water.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { diorama } from './view-diorama.ts';
import { snap } from './view-sheet.ts';
import { wrap } from './view-batch.ts';
import { barrierShape, buildingShape, propShape, Stuff } from './view-objects.ts';
import { fillLights, keyLight } from './view-light.ts';
import { isPaint } from '../content/paints.ts';
import { paintedColors } from './models-paint.ts';

type Kind = Parameters<View['portrait']>[0];
/** A guest may come with who it is, as guest:kind:look:party, and then has its own face and clothes. */
const sitter = (id: string): [StaffRole | 'guest', GuestMember?, number?] => { const [role, kind, look, party] = id.split(':'); return kind ? ['guest', { kind: kind as GuestMember['kind'], look: Number(look) || 0 }, Number(party) || 0] : [role as StaffRole | 'guest']; };
const ROLES = ['keeper', 'aquarist', 'vet', 'groundskeeper', 'educator', 'guest'];
export const KNOWN: Record<Kind, readonly string[]> = { species: SPECIES_IDS, prop: PROP_IDS, building: BUILDING_IDS, barrier: BARRIER_IDS, staff: ROLES, path: PATH_IDS, terrain: TERRAIN_IDS };
// Where the camera stands. Animals are seen nearly side on, everything else from the front corner.
const EYE: Record<Kind, [number, number, number]> = { species: [0.42, 0.3, 0.86], prop: [0.5, 0.42, 0.8], building: [0.62, 0.56, 0.86], barrier: [0.42, 0.42, 0.86], staff: [0.42, 0.24, 0.86], path: [-0.7, 0.72, 0.7], terrain: [-0.7, 0.72, 0.7] };
const toLinear = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const toByte = (v: number) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055));

export class Studio {
  private readonly scene = new THREE.Scene(); private readonly holder = new THREE.Group(); private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  private readonly sun: THREE.DirectionalLight; private readonly shade = new Shade(); private readonly stuff = new Stuff(this.shade, true);
  private readonly mat = this.stuff.solid; private readonly leaf = this.stuff.plant; private readonly lit = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly pane = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
  private target: THREE.WebGLRenderTarget | null = null; private sheet: HTMLCanvasElement | null = null; private bytes = new Uint8Array(0);
  private animals: AnimalRenderer | null = null; private people: PeopleRenderer | null = null; private readonly done = new Map<string, string>(); private readonly blocks = new Map<number, { sim: Sim; root: THREE.Group; ground: Ground; water: Water }>();
  constructor(private gl: THREE.WebGLRenderer) {
    this.sun = keyLight(this.scene, 512, 2); fillLights(this.scene); this.scene.add(this.holder);
    this.sun.position.set(-6, 8.5, 4.4); this.sun.shadow.camera.near = 0.5; this.sun.shadow.camera.far = 24;
    this.shade.u.uWind.value = 0; this.shade.u.uTime.value = 3; this.shade.u.uLamp.value.set(-0.8, 0.6);
    this.shade.season({ startMonth: 6, tick: 300, climate: 'temperate' } as GameState);
  }
  take(kind: Kind, id: string, px = 128): string {
    const size = Math.max(16, Math.min(512, Math.round(px))), key = `${kind}:${id}:${size}`, have = this.done.get(key); if (have !== undefined) return have;
    if (!KNOWN[kind]?.includes(id.split(':')[0]) || this.gl.getContext().isContextLost()) return '';
    const clear: (() => void)[] = []; let url = '';
    this.pose(kind, id, clear);
    try { url = this.shoot(kind, size); } finally { this.holder.clear(); for (const c of clear) c(); }
    if (!id.startsWith('guest:')) this.done.set(key, url); return url;
  }
  /** A whole blueprint, standing on a cut piece of its own ground. */
  design(print: Blueprint, px = 192, colors?: ZooColors): string {
    if (this.gl.getContext().isContextLost()) return '';
    const clear: (() => void)[] = [], size = Math.max(16, Math.min(640, Math.round(px)));
    const points = diorama(this.holder, print, { solid: this.mat, leaf: this.leaf, lit: this.lit, pane: this.pane, depth: this.stuff.plantDepth }, clear, colors);
    try { return this.shoot('terrain', size, points); } finally { this.holder.clear(); for (const c of clear) c(); }
  }
  private put(g: THREE.BufferGeometry | null, m: THREE.Material, clear: (() => void)[], x = 0): THREE.Mesh | null {
    if (!g) return null; const o = wrap(g), k = new THREE.Mesh(o, m); k.position.x = x;
    if (m === this.leaf) k.customDepthMaterial = this.stuff.plantDepth;
    k.castShadow = k.receiveShadow = m === this.mat || m === this.leaf; this.holder.add(k); clear.push(() => o.dispose()); return k;
  }
  private pose(kind: Kind, id: string, clear: (() => void)[]): void {
    if (kind === 'prop') this.put(propShape(id as PropId, 0, 'summer'), this.leaf, clear);
    else if (kind === 'building') {
      // With its paint after its name: gift_shop:teal:cream. A dash is the color it was built in.
      const [def, main, accent] = id.split(':'), s = buildingShape(def as BuildingId), can = (v?: string) => (isPaint(v) ? v : null), dress = (m: THREE.Mesh | null, g: THREE.BufferGeometry | null) => { if (m && g && (can(main) || can(accent))) m.geometry.setAttribute('color', paintedColors(g, can(main), can(accent))); };
      dress(this.put(s.body, this.mat, clear), s.body); dress(this.put(s.spin, this.mat, clear), s.spin); this.put(s.glow, this.lit, clear); this.put(s.glass, this.pane, clear); }
    else if (kind === 'barrier' && id !== 'moat') { const s = barrierShape(id as BarrierId, false); for (const x of [-0.5, 0.5]) { this.put(s.body, this.mat, clear, x); this.put(s.glass, this.pane, clear, x); } }
    else if (kind === 'species' || kind === 'staff') {
      const o = kind === 'species' ? (this.animals ??= new AnimalRenderer(new THREE.Scene())).portraitModel(id as SpeciesId) : (this.people ??= new PeopleRenderer(new THREE.Scene())).portraitModel(...sitter(id));
      o.traverse(c => { if (c instanceof THREE.Mesh) { c.receiveShadow = c.castShadow = true; const g = c.geometry as THREE.BufferGeometry; clear.push(() => g.dispose()); } }); this.holder.add(o);
    } else this.swatch(kind, id, clear);
  }
  /** A square cut out of real ground, drawn by the same code as the world. One block per size is kept and repainted, because its shader is the slowest thing here to build. */
  private swatch(kind: Kind, id: string, clear: (() => void)[]): void {
    const n = kind === 'terrain' ? 2 : 3; let b = this.blocks.get(n);
    if (!b) {
      const world: World = { w: n, h: n, heights: new Uint8Array((n + 1) ** 2).fill(2), terrain: new Uint8Array(n * n), path: new Uint8Array(n * n), barrier: new Uint8Array(edgeCount(n, n)), barrierCond: new Uint8Array(edgeCount(n, n)).fill(100), litter: new Uint8Array(n * n), owned: new Uint8Array(n * n).fill(1) };
      const sim = { state: { world, exhibits: [], climate: 'temperate' }, d: { exhibitAt: new Int32Array(n * n), buildingAt: new Int32Array(n * n) } } as unknown as Sim, root = new THREE.Group(), ground = new Ground(root, this.shade, sim, true); this.blocks.set(n, b = { sim, root, ground, water: new Water(root, this.shade, ground) });
    }
    const w = b.sim.state.world, rooms = b.sim.d.exhibitAt; w.terrain.fill(0); w.path.fill(0); w.barrier.fill(0); rooms.fill(0);
    if (kind === 'terrain') {
      w.terrain.fill(TERRAIN_IDS.indexOf(id as TerrainId));
      if (TERRAIN[id as TerrainId].water) {
        // Several landscapes share plain fresh water. Its picture keeps the lawn bank of the printed sheet.
        const bank = id === 'pack_ice' ? 'blue_ice' : id === 'meltwater' ? 'moraine' : id === 'fresh' ? 'lawn'
          : LANDSCAPES.find(l => l.pond === id)?.banks[0] ?? (id === 'salt' ? 'sand' : 'lawn');
        w.terrain[0] = w.terrain[1] = TERRAIN_IDS.indexOf(bank);
      }
    }
    else if (kind === 'path') { for (const i of [1, 4, 7, 5]) w.path[i] = PATH_IDS.indexOf(id as PathId) + 1; }
    else { w.terrain.fill(1, 0, 6); rooms.fill(1, 0, 6); for (let x = 0; x < 3; x++) w.barrier[hEdge(w, x, 2)] = BARRIER_IDS.indexOf('moat') + 1; const s = barrierShape('moat', false); for (let x = 0; x < 3; x++) { const m = this.put(s.body, this.mat, clear, x + 0.5)!; m.position.y = 1; m.position.z = 2; m.rotation.y = Math.PI; } }
    b.ground.readTiles(b.sim); b.ground.touch(null); b.ground.update(); b.water.buildPonds(); this.holder.add(b.root);
  }
  private shoot(kind: Kind, size: number, points?: THREE.Vector3[]): string {
    // Frame by the points themselves: a box round a thin diagonal thing leaves it tiny.
    const eye = new THREE.Vector3(...EYE[kind]).normalize(), right = new THREE.Vector3(eye.z, 0, -eye.x).normalize(), up = new THREE.Vector3().crossVectors(eye, right), p = new THREE.Vector3(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    this.holder.updateMatrixWorld(true);
    // A design says itself what has to be in the picture: it has too many leaves to go through.
    for (const q of points ?? []) { const u = q.dot(right), v = q.dot(up), d = q.dot(eye); x0 = Math.min(x0, u - 0.2); x1 = Math.max(x1, u + 0.2); y0 = Math.min(y0, v); y1 = Math.max(y1, v + 0.1); z0 = Math.min(z0, d - 1); z1 = Math.max(z1, d + 1); }
    if (!points) this.holder.traverse(o => { if (!(o instanceof THREE.Mesh)) return; const a = o.geometry.attributes.position as THREE.BufferAttribute | undefined; if (!a) return; const leaf = o.geometry.attributes.aLeaf as THREE.BufferAttribute | undefined, spine = o.geometry.attributes.aSpine as THREE.BufferAttribute | undefined;
      for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); const flat = leaf && !(spine!.getX(i) || spine!.getY(i) || spine!.getZ(i)), r = leaf ? Math.hypot(leaf.getZ(i), leaf.getW(i)) * (flat ? 0.68 : 0.8) : 0, u = p.dot(right), v = p.dot(up), d = p.dot(eye); if (u - r < x0) x0 = u - r; if (u + r > x1) x1 = u + r; if (v - r * 0.6 < y0) y0 = v - r * 0.6; if (v + r > y1) y1 = v + r; if (d - r < z0) z0 = d - r; if (d + r > z1) z1 = d + r; } });
    if (x1 < x0) return '';
    const half = Math.max(x1 - x0, y1 - y0, 0.02) / 2 * 1.06, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, mid = (z0 + z1) / 2, depth = (z1 - z0) / 2, at = new THREE.Vector3().addScaledVector(right, cx).addScaledVector(up, cy).addScaledVector(eye, mid), c = this.cam;
    c.left = c.bottom = -half; c.right = c.top = half; c.near = 0.1; c.far = depth * 2 + 4; c.position.copy(at).addScaledVector(eye, depth + 2); c.up.set(0, 1, 0); c.lookAt(at); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const reach = Math.hypot(half * 1.42, depth), s = this.sun.shadow.camera, dir = p.set(-0.62, 0.86, 0.4).normalize(); s.left = s.bottom = -reach; s.right = s.top = reach; s.near = 0.1; s.far = reach * 2 + 1; s.updateProjectionMatrix(); this.sun.target.position.copy(at); this.sun.position.copy(at).addScaledVector(dir, reach + 0.5); this.sun.shadow.normalBias = reach * 0.012; this.sun.target.updateMatrixWorld();
    if (!this.target || this.target.width !== size) { this.target?.dispose(); this.target = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false }); this.bytes = new Uint8Array(size * size * 4); }
    const land = [...this.blocks.values()].find(b => b.root.parent); if (land) { snap(c, size, size); land.ground.show(this.gl, c, size, size); }
    const gl = this.gl, was = gl.getClearColor(new THREE.Color()), alpha = gl.getClearAlpha(), old = gl.getRenderTarget();
    gl.setRenderTarget(this.target); gl.setClearColor(0, 0); gl.clear(); gl.render(this.scene, c); gl.readRenderTargetPixels(this.target, 0, 0, size, size, this.bytes); gl.setRenderTarget(old); gl.setClearColor(was, alpha);
    const cv = this.sheet ??= document.createElement('canvas'); if (cv.width !== size) cv.width = cv.height = size; const g = cv.getContext('2d', { willReadFrequently: true }); if (!g) return '';
    const img = g.createImageData(size, size), o = img.data, b = this.bytes;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = ((size - 1 - y) * size + x) * 4, j = (y * size + x) * 4, a = b[i + 3]; o[j + 3] = a; if (!a) continue; if (a === 255) { o[j] = b[i]; o[j + 1] = b[i + 1]; o[j + 2] = b[i + 2]; } else for (let k = 0; k < 3; k++) o[j + k] = toByte(toLinear[b[i + k]] / (a / 255)); }
    g.putImageData(img, 0, 0); return cv.toDataURL('image/png');
  }
  dispose(): void { for (const b of this.blocks.values()) { b.water.dispose(); b.ground.dispose(); } this.target?.dispose(); this.animals?.dispose(); this.people?.dispose(); this.shade.dispose(); this.sun.dispose(); this.stuff.dispose(); this.lit.dispose(); this.pane.dispose(); this.done.clear(); }
}
