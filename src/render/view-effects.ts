import { tankDepth } from '../core/tank-depth.ts';
import { weather } from '../sim/weather.ts';
// Small effects: dust when something is built, hearts, confetti, sleep marks, feed flying from a bucket, what the season
// sheds from the trees and the sky, and the odd escaped balloon.
// One instanced mesh per shape, a fixed number of pieces each, no allocation while running.
import * as THREE from 'three';
import type { Diet, PropId, Sim } from '../core/types.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { PROPS } from '../content/props.ts';
import { hash2 } from '../core/rng.ts';
import { monthFloat, snowCover } from './view-shade.ts';
import { edgeInfo, edgeMid, edgeTiles, footprint, groundY, lerp } from '../core/grid.ts';
import { BARRIERS, BARRIER_IDS } from '../content/index.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { SPECIES } from '../content/species.ts';
import { Kit, PAL } from './kit.ts';
import { itemModel } from './models.ts';
import type { Rig } from './view-camera.ts';

type Kind = 'puff' | 'heart' | 'bit' | 'zed' | 'balloon' | 'feed' | 'leaf' | 'petal' | 'spray';
const CAP: Record<Kind, number> = { puff: 140, spray: 260, heart: 40, bit: 160, zed: 60, balloon: 8, feed: 72, leaf: 150, petal: 112 };
interface Piece { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; spin: number; turn: number; delay: number; floor: number }
const heart = () => new Kit().slab([[0, -0.5], [0.46, 0.02], [0.44, 0.32], [0.24, 0.44], [0, 0.24], [-0.24, 0.44], [-0.44, 0.32], [-0.46, 0.02]], 0.14, PAL.flamingo).build();
const zed = () => new Kit().slab([[-0.36, 0.42], [0.36, 0.42], [0.36, 0.24], [-0.06, -0.24], [0.36, -0.24], [0.36, -0.42], [-0.36, -0.42], [-0.36, -0.24], [0.06, 0.24], [-0.36, 0.24]], 0.12, PAL.chalk).build();
// A cupped petal with a split tip. The crease catches the sun as it turns.
const petal = () => new Kit().sheet([
  [[0,0,-.52],[-.354,.08,.057],[-.28,.12,.39],[-.115,.06,.49],[0,.01,.331]],
  [[0,0,-.52],[.354,.08,.057],[.28,.12,.39],[.115,.06,.49],[0,.01,.331]],
], '#FFFFFF').build();
const bit = () => new Kit().sheet([[[-0.5, 0, -0.3], [0.5, 0, -0.3], [0.5, 0, 0.3], [-0.5, 0, 0.3]]], PAL.chalk).build();
const puff = () => new Kit().ball(0.5, PAL.bone, { detail: 0 }).build();
const CONFETTI = [PAL.flamingo, PAL.citron, PAL.lagoon, PAL.chalk, PAL.sky].map(c => new THREE.Color(c)), BALLOONS = [PAL.flamingo, PAL.citron, PAL.sky, PAL.chalk].map(c => new THREE.Color(c));
const paint = (...l: string[]) => l.map(c => new THREE.Color(c));
/** What is in the bucket, by diet. */
const GREENS = paint('#7FA34A', '#5E8C4A', '#D98A3A'), MEAT = paint('#A8443C', '#8C342F', '#C9776A'), FISH = paint('#A9C0C6', '#8AA6AE', '#D5DEDD');
const MUCK = paint('#5E4727', '#7C6238'), CHIPS = paint('#D9A867', '#B98548'), SPARK = paint('#FFD35C', '#FFF3C4');
const SPRAY = paint('#BFEFFD', '#F4FFFF', '#95D9EF');
const FEED: Record<Diet, THREE.Color[]> = { grazer: GREENS, browser: GREENS, omnivore: GREENS, carnivore: MEAT, piscivore: FISH, insectivore: MEAT, filter: FISH };
const SHED = { autumn: paint('#C8662B', '#D99A35', '#A8432C', '#B9862F'), spring: paint('#F6EDE6', '#F0C9CF', '#F6EDE6'), winter: paint('#FFFFFF', '#F2F7FA', '#E6EEF4') };
const cherry=paint('#FFF4EE','#FFB4D4','#FFCCE0','#FF88AF');
const plum=paint('#FF507A','#ED3561','#FFF1D8','#FF8498');
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Trees that turn and drop their leaves, and those that flower. */
const LEAFY: ReadonlySet<PropId> = new Set(['oak', 'maple', 'birch', 'willow', 'ginkgo', 'larch', 'katsura', 'japanese_maple', 'fringe_tree']), BLOSSOM: ReadonlySet<PropId> = new Set(['berry_bush', 'acacia', 'kapok']);
/** Pull on a thrown handful, tiles a second squared. */
const FALL = 6;
export class Effects {
  private readonly sets = {} as Record<Kind, { mesh: THREE.InstancedMesh; live: Piece[]; free: Piece[]; tint: THREE.Color[] }>;
  private readonly mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly marks = new THREE.MeshBasicMaterial({ vertexColors: true });
  private clock = 0; private nextBalloon = 12; private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(); private readonly p = new THREE.Vector3(); private readonly s = new THREE.Vector3();
  /** Fewer, stiller effects for people who ask for less motion. */
  calm = false;
  constructor(private scene: THREE.Object3D) {
    const make: Record<Kind, () => THREE.BufferGeometry> = { puff, spray: puff, heart, bit, zed, feed: puff, leaf: bit, petal, balloon: () => itemModel('balloon').clone() };
    for (const k of Object.keys(CAP) as Kind[]) {
      const g = make[k](); if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
      const mesh = new THREE.InstancedMesh(g, k === 'heart' || k === 'zed' ? this.marks : this.mat, CAP[k]); mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP[k] * 3).fill(1), 3);
      mesh.userData.effect=k;
      mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.castShadow = k === 'balloon'; scene.add(mesh);
      this.sets[k] = { mesh, live: [], free: [], tint: [] };
    }
  }
  private emit(k: Kind, x: number, y: number, z: number, o: Partial<Piece> & { color?: THREE.Color } = {}): void {
    const s = this.sets[k]; if (s.live.length >= CAP[k]) return; const p = s.free.pop() ?? ({} as Piece);
    p.x = x; p.y = y; p.z = z; p.vx = o.vx ?? 0; p.vy = o.vy ?? 0; p.vz = o.vz ?? 0; p.age = 0; p.life = o.life ?? 1; p.size = o.size ?? 0.1; p.spin = o.spin ?? 0; p.turn = o.turn ?? 0; p.delay = o.delay ?? 0; p.floor = o.floor ?? -99; s.live.push(p); s.tint.push(o.color ?? CONFETTI[3]);
  }
  /** Dust kicked up round a footprint. */
  dust(x: number, y: number, z: number, w: number, d: number): void {
    if (this.calm) return; const n = Math.min(12, 4 + Math.round((w + d) * 1.4));
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + rnd(-0.3, 0.3), c = Math.cos(a), s = Math.sin(a); this.emit('puff', x + c * w * 0.45, y + 0.05, z + s * d * 0.45, { vx: c * rnd(0.25, 0.6), vz: s * rnd(0.25, 0.6), vy: rnd(0.2, 0.55), life: rnd(0.4, 0.75), size: rnd(0.09, 0.18), spin: rnd(-2, 2), delay: rnd(0, 0.06) }); }
  }
  confetti(x: number, y: number, z: number): void {
    if (this.calm) { this.emit('heart', x, y + 0.7, z, { life: 2.2, size: 0.2 }); return; }
    for (let i = 0; i < 46; i++) { const a = rnd(0, 6.283), f = rnd(0.2, 1.1); this.emit('bit', x, y + 0.5, z, { vx: Math.cos(a) * f, vz: Math.sin(a) * f, vy: rnd(1.4, 2.9), life: rnd(1.6, 2.6), size: rnd(0.05, 0.09), spin: rnd(-9, 9), turn: rnd(0, 6), delay: rnd(0, 0.12), color: CONFETTI[i % CONFETTI.length] }); }
  }
  /** Marks over animals and the balloon cart. Runs a few times a second and only for what is in view. */
  private watch(sim: Sim, alpha: number, rig: Rig): void {
    const w = sim.state.world, far = rig.span > 44, near = (x: number, y: number) => { const dx = x - rig.x, dy = y - rig.y, u = dx * rig.right.x + dy * rig.right.z, v = (dx * rig.up.x + dy * rig.up.z); return Math.abs(u) < rig.span * 0.55 && Math.abs(v) < rig.span / rig.aspect * 0.6; };
    if (!far && !rig.close) for (const a of sim.state.animals) {
      if (a.act !== 'court' && a.act !== 'sleep') continue; if (Math.random() > (a.act === 'court' ? 0.36 : 0.24)) continue;
      const x = lerp(a.px, a.x, alpha), z = lerp(a.py, a.y, alpha); if (!near(x, z)) continue; const size = SPECIES[a.species]?.size ?? 0.7, y = groundY(w, x, z) + lerp(a.pz, a.z, alpha) + Math.min(1.5, 0.28 + size * (a.act === 'sleep' ? 0.35 : 0.62));
      if (a.act === 'court') this.emit('heart', x + rnd(-0.12, 0.12), y, z + rnd(-0.12, 0.12), { vy: this.calm ? 0 : 0.34, life: 1.7, size: rnd(0.13, 0.19), turn: rnd(0, 6) });
      else this.emit('zed', x, y, z, { vy: this.calm ? 0 : 0.24, vx: this.calm ? 0 : rig.right.x * 0.1, vz: this.calm ? 0 : rig.right.z * 0.1, life: 2, size: rnd(0.1, 0.17), turn: rnd(0, 6) });
    }
    if (rig.span < 34) for (const p of sim.state.staff) {
      if (p.state !== 'work' || p.task.type !== 'feed' || !near(p.x, p.y)) continue; const e = sim.d.byId.exhibit(p.task.id), herd = e ? sim.d.animalsIn(e.id) : [], who = herd.reduce((a, b) => (Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a), herd[0]); if (!e || !who) continue;
      // It flies from the hand toward the trough, or toward whoever is waiting if the keeper stands at it, and never over the fence.
      let dx = (e.foodAt % w.w) + 0.5 - p.x, dz = ((e.foodAt / w.w) | 0) + 0.5 - p.y; if (Math.hypot(dx, dz) < 0.35) { dx = who.x - p.x; dz = who.y - p.y; } const d = Math.max(0.01, Math.hypot(dx, dz)), reach = Math.min(1, 0.95 / d); dx *= reach; dz *= reach; const from = groundY(w, p.x, p.y) + 0.3, dye = FEED[SPECIES[who.species]?.diet ?? 'grazer'], T = 0.52;
      for (let i = 0; i < 6; i++) { const x = p.x + dx * rnd(0.75, 1.15) + rnd(-0.16, 0.16), z = p.y + dz * rnd(0.75, 1.15) + rnd(-0.16, 0.16), t = Math.floor(z) * w.w + Math.floor(x), floor = groundY(w, x, z) + (e.tank ? tankDepth(e) : 0) + 0.015; if (sim.d.exhibitAt[t] !== e.id) continue; this.emit('feed', p.x, from, p.y, { vx: (x - p.x) / T, vz: (z - p.y) / T, vy: (floor - from) / T + FALL * T / 2, floor, life: e.tank ? T : rnd(2, 3.4), size: rnd(0.045, 0.085), spin: rnd(-8, 8), turn: rnd(0, 6), delay: rnd(0, 0.22), color: dye[Math.floor(Math.random() * dye.length)] }); }
    }
    if (!this.calm && rig.span < 34) this.toil(sim, near);
    if (!this.calm && !far) {
      this.shed(sim, rig);
      if (rig.span<27 && !rig.still) this.petals(sim,rig);
      for (const b of sim.state.buildings) {
        const type = b.def;
        if (!b.open || (type !== 'rock_falls' && type !== 'splash_pad' && type !== 'whale_fountain' && type!=='mist_arch') || !near(b.x, b.y)) continue;
        const [width, depth] = footprint(BUILDINGS[type], b.rot), ox = b.x + width / 2, oz = b.y + depth / 2, oy = groundY(w, ox, oz);
        const a = -b.rot * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a);
        if(type==='mist_arch'){
          if(weather(sim.state)==='hot')for(let i=0;i<14;i++){
            const x=i%2?.32:-.32,z=rnd(-.03,.03),dx=-1.65*x,dz=rnd(-.49,.49);
            this.emit('spray',ox+c*x+sn*z,oy+1.01,oz+c*z-sn*x,{
              life:.374,delay:i/56,size:rnd(.011,.048),color:SPRAY[i%3],
              vx:c*dx+sn*dz,vy:rnd(-.58,-.12),vz:c*dz-sn*dx,
            });
          }
          continue;
        }
        for (let i = 0; i < 8; i++) {
          const angle = rnd(0, 6.283), jet = type === 'whale_fountain', falls = type === 'rock_falls';
          const x = falls ? rnd(-0.53, 0.53) : jet ? 0.089 : rnd(-0.84, 0.84);
          const z = falls ? 0.279 : jet ? 0 : ((i % 3) - 1) * 0.63;
          const dx = jet ? Math.cos(angle) * 0.69 : rnd(-0.115, 0.115), dz = falls ? 0.53 : jet ? Math.sin(angle) * 0.69 : 0;
          this.emit('spray', ox + c * x + sn * z, oy + (falls ? 1.483 : jet ? 1.366 : 0.95 - 0.65 * x * x), oz + c * z - sn * x, {
            life: falls ? 0.498 : jet ? 0.853 : 0.44, delay: i / 32, size: rnd(0.04, 0.098), color: SPRAY[i % 3],
            vx: c * dx + sn * dz, vy: falls ? -1.08 : jet ? rnd(1.1, 1.67) : -0.28, vz: c * dz - sn * dx,
          });
          if (falls && i % 2 === 0) this.emit('puff', ox + c * x + sn * 0.59, oy + 0.292, oz + c * 0.59 - sn * x,
            { delay: i / 32, size: rnd(0.087, 0.199), vy: 0.58, life: 0.585, color: SPRAY[1] });
        }
      }
    }
    if (this.calm || (this.nextBalloon -= 0.25) > 0) return; this.nextBalloon = rnd(18, 45);
    const carts = sim.state.buildings.filter(b => b.def === 'balloon_cart' && b.open), kids = sim.state.guests.filter(g => g.carry === 'balloon');
    const from = kids.length && Math.random() < 0.6 ? kids[Math.floor(Math.random() * kids.length)] : null, cart = carts[Math.floor(Math.random() * carts.length)];
    const at = from ? { x: from.x, y: from.y } : cart ? { x: cart.x + 0.5, y: cart.y + 0.5 } : null; if (!at) return;
    this.emit('balloon', at.x, groundY(w, at.x, at.y) + (cart && !from ? BUILDINGS.balloon_cart.height * 0.8 : 0.45), at.y, { vy: 0.62, vx: 0.13, vz: 0.05, life: 14, size: 1, turn: rnd(0, 6), color: BALLOONS[Math.floor(Math.random() * BALLOONS.length)] });
  }
  private leaks: number[] = []; private looked = 0;
  /** Muck off a shovel, chips and sparks from under a hammer, and water through a tank wall that ought to have seen one. */
  private toil(sim: Sim, near: (x: number, y: number) => boolean): void {
    const w = sim.state.world;
    for (const p of sim.state.staff) {
      if (p.state !== 'work' || p.dive || !near(p.x, p.y)) continue; const y = groundY(w, p.x, p.y), c = Math.cos(p.heading), s = Math.sin(p.heading);
      if (p.task.type === 'clean' && p.role === 'keeper') for (let i = 0; i < 3; i++) this.emit('feed', p.x + c * 0.2, y + 0.12, p.y + s * 0.2, { vx: s * 0.35 - c * 0.3 + rnd(-0.1, 0.1), vz: -c * 0.35 - s * 0.3 + rnd(-0.1, 0.1), vy: rnd(1, 1.35), floor: y + 0.012, life: 0.75, size: rnd(0.03, 0.055), spin: rnd(-8, 8), delay: rnd(0, 0.2), color: MUCK[i % 2] });
      if (p.task.type === 'repair') { const id = BARRIER_IDS[w.barrier[p.task.id] - 1], hot = /steel|chain|electric|iron|glass/.test(id ?? ''), at = edgeMid(w, p.task.id); for (let i = 0; i < 4; i++) this.emit(hot ? 'spray' : 'feed', at.x + rnd(-0.05, 0.05), y + 0.32, at.y + rnd(-0.05, 0.05), { vx: rnd(-0.6, 0.6), vz: rnd(-0.6, 0.6), vy: rnd(0.5, 1.2), floor: y + 0.01, life: rnd(0.3, 0.6), size: rnd(0.02, 0.04), spin: rnd(-9, 9), delay: rnd(0, 0.2), color: hot ? SPARK[i % 2] : CHIPS[i % 2] }); }
    }
    if (sim.state.tick - this.looked > 40 || sim.state.tick < this.looked) { this.looked = sim.state.tick; this.leaks.length = 0; for (let e = 0; e < w.barrier.length; e++) if (w.barrier[e] && w.barrierCond[e] < 45 && BARRIERS[BARRIER_IDS[w.barrier[e] - 1]]?.tank) this.leaks.push(e); }
    for (const e of this.leaks) {
      const at = edgeMid(w, e); if (w.barrierCond[e] >= 45 || !near(at.x, at.y)) continue; const [a, b] = edgeTiles(w, e), wet = (t: number) => t >= 0 && !!sim.d.byId.exhibit(sim.d.exhibitAt[t])?.tank; if (wet(a) === wet(b)) continue;
      const across = edgeInfo(w, e).horizontal, out = wet(a) ? 1 : -1, high = 0.35 + 0.7 * hash2(e, 3, 9), hard = 1 - w.barrierCond[e] / 60, y = groundY(w, at.x, at.y);
      for (let i = 0; i < 5; i++) { const v = out * rnd(0.5, 0.9) * hard; this.emit('spray', at.x + (across ? 0.3 * (hash2(e, 4, 9) - 0.5) : out * 0.06), y + high, at.y + (across ? out * 0.06 : 0.3 * (hash2(e, 4, 9) - 0.5)), { vx: across ? rnd(-0.05, 0.05) : v, vz: across ? v : rnd(-0.05, 0.05), vy: rnd(0, 0.15), life: Math.sqrt(2 * high / 6.45), delay: i / 20, size: rnd(0.025, 0.05), color: SPRAY[i % 3] }); }
    }
  }
  /** A small circle around the camera, irrespective of park size. Stagger
   * the starting tile so two neighbouring trees both get their turn. */
  private petals(sim:Sim,rig:Rig) {
    const {world:w,climate}=sim.state, m=monthFloat(sim.state);
    if (m<2.4 || m>8.72 || snowCover(m,climate)>.02) return;
    const radius=rig.close?5:Math.min(10,Math.ceil(rig.span*.61)+1);
    const width=2*radius+1, total=width*width, first=Math.floor(Math.random()*total);
    let left=6;
    for(let n=0;n<total&&left>0;n++){
      const i=(n+first)%total, x=Math.floor(rig.x)+i%width-radius,
        z=Math.floor(rig.y)+Math.floor(i/width)-radius;
      if(x<0||z<0||x>=w.w||z>=w.h)continue;
      const plants=sim.d.propsAt.get(z*w.w+x);
      if(!plants)continue;
      for(const p of plants){
        if(p.def!=='weeping_cherry'&&p.def!=='flowering_plum'&&!(p.def==='cherry'&&m<4.7))continue;
        const colors=p.def==='flowering_plum'?plum:cherry, y=groundY(w,p.x,p.y);
        const a=Math.random()*Math.PI*2,d=(p.def==='weeping_cherry'?.465:.313)*p.scale;
        for(let j=0;j<2&&left>0;j++,left--){
          const px=p.x+Math.cos(a+j)*d,pz=p.y+Math.sin(a+j)*d;
          this.emit('petal',px,y+PROPS[p.def].height*p.scale*rnd(.54,.85),pz,{
            vy:rnd(-.325,-.218),vx:rnd(.03,.174),vz:rnd(-.071,.116),floor:y+.009,delay:rnd(0,.21),
            life:rnd(4.54,6.47),spin:rnd(-3.4,3.4),size:rnd(.027,.054),turn:rnd(0,6),color:colors[Math.floor(Math.random()*4)],
          });
        }
      }
    }
  }
  /** Leaves in autumn, blossom in spring, and snow on some days of a winter that has any. */
  private shed(sim: Sim, rig: Rig): void {
    const w = sim.state.world, m = monthFloat(sim.state), day = Math.floor(sim.state.tick / TICKS_PER_DAY), at = (h: number) => { const u = rnd(-0.55, 0.55) * rig.span, v = rnd(-0.62, 0.62) * rig.span / rig.aspect / 0.577; return { x: rig.x + rig.right.x * u - rig.toEye.x * v / 0.816, z: rig.y + rig.right.z * u - rig.toEye.z * v / 0.816, h }; };
    if (snowCover(m, sim.state.climate) > 0.02 && hash2(day >> 2, sim.state.seed, 61) < 0.4) for (let i = 0; i < 6; i++) { const p = at(2.6), y = groundY(w, p.x, p.z); this.emit('leaf', p.x, y + p.h, p.z, { vx: 0.16, vz: 0.07, vy: -0.62, floor: y + 0.02, life: 4.2, size: rnd(0.028, 0.045), spin: rnd(-1.5, 1.5), turn: rnd(0, 6), color: SHED.winter[i % 3] }); }
    if (sim.state.climate === 'tropical' || sim.state.climate === 'arid') return; const autumn = m > 8.6 && m < 11.2, spring = m > 2.7 && m < 4.4; if (!autumn && !spring) return;
    const list = sim.state.props; if (!list.length) return; let left = 4;
    for (let tries = 0; tries < 90 && left > 0; tries++) {
      const p = list[Math.floor(Math.random() * list.length)], D = PROPS[p.def], dx = p.x - rig.x, dz = p.y - rig.y; if (!D || !(autumn ? LEAFY : BLOSSOM).has(p.def) || Math.abs(dx * rig.right.x + dz * rig.right.z) > rig.span * 0.55 || Math.abs(dx * rig.up.x + dz * rig.up.z) > rig.span / rig.aspect * 0.6) continue;
      const y = groundY(w, p.x, p.y), dye = autumn ? SHED.autumn : SHED.spring, r = D.size === 2 ? 0.6 : 0.4; left--; this.emit('leaf', p.x + rnd(-r, r), y + D.height * p.scale * rnd(0.45, 0.85), p.y + rnd(-r, r), { vx: rnd(0.08, 0.34), vz: rnd(0, 0.16), vy: rnd(-0.42, -0.26), floor: y + 0.012, life: rnd(4, 6.5), size: rnd(0.06, 0.1), spin: rnd(-5, 5), turn: rnd(0, 6), color: dye[Math.floor(Math.random() * dye.length)] });
    }
  }
  frame(sim: Sim, alpha: number, dt: number, rig: Rig, running: boolean): void {
    if (running && (this.clock += dt) > 0.25) { this.clock = 0; this.watch(sim, alpha, rig); }
    const face = Math.atan2(rig.toEye.x, rig.toEye.z), big = Math.min(2.2, Math.max(1, rig.span / 22));
    for (const k of Object.keys(CAP) as Kind[]) {
      const s = this.sets[k]; if (!s.live.length) { s.mesh.visible = false; continue; } let n = 0;
      for (let i = 0; i < s.live.length; i++) {
        const p = s.live[i], c = s.tint[i];
        const step=k==='petal'&&!running?0:dt;
        if (p.delay > 0) p.delay -= step; else p.age += step;
        if (p.age >= p.life) { s.free.push(p); const last = s.live.length - 1; s.live[i] = s.live[last]; s.tint[i] = s.tint[last]; s.live.pop(); s.tint.pop(); i--; continue; }
        if (p.delay > 0) continue; const t = p.age / p.life; p.turn += p.spin * step; let size = p.size, sx = 1, sy = 1;
        if (k === 'puff') { p.vx *= 1 - 3.2 * dt; p.vz *= 1 - 3.2 * dt; p.vy *= 1 - 2.4 * dt; size *= Math.sin(Math.min(1, t * 1.15 + 0.18) * Math.PI) * 1.3; }
        else if (k === 'bit') { p.vy = Math.max(-0.75, p.vy - 4.6 * dt); p.vx *= 1 - 1.3 * dt; p.vz *= 1 - 1.3 * dt; if (t > 0.85) size *= (1 - t) / 0.15; }
        else if (k === 'spray') { p.vy -= dt * 6.45; sy = 1 + Math.abs(p.vy) * 0.53; size *= Math.min(1, t * 6, (1 - t) * 7); }
        else if (k === 'feed') { if (p.y > p.floor || p.vy > 0) p.vy -= FALL * dt; else { p.y = p.floor; p.vx = p.vy = p.vz = p.spin = 0; } if (t > 0.85) size *= (1 - t) / 0.15; }
        else if (k === 'leaf' || k === 'petal') { if (p.y <= p.floor) { p.y = p.floor; p.vx = p.vy = p.vz = p.spin = 0; } size *= Math.min(1, p.age * 4) * (t > 0.85 ? (1 - t) / 0.15 : 1); }
        else if (k === 'balloon') { size *= Math.min(1, t * 20) * (t > 0.92 ? (1 - t) / 0.08 : 1); }
        else { const pop = Math.min(1, t * 7), out = t > 0.75 ? (1 - t) / 0.25 : 1; size *= big * pop * out; if (k === 'heart' && !this.calm) sx = sy = 1 + Math.sin(p.age * 9) * 0.06; }
        const sway = k === 'balloon' ? 0.22 : k === 'petal' ? (p.y > p.floor ? .084 : 0) : k === 'leaf' ? (p.y > p.floor ? 0.06 : 0) : k === 'puff' || k === 'bit' || k === 'feed' || k === 'spray' || this.calm ? 0 : 0.05;
        p.x += p.vx * step; p.y += p.vy * step; p.z += p.vz * step; const wob = Math.sin(p.age * (k === 'balloon' ? 0.9 : 2.6) + p.turn) * sway;
        if (k === 'heart' || k === 'zed') this.e.set(0, face, k === 'zed' ? -0.15 : wob * 2, 'YXZ'); else if (k === 'bit' || ((k === 'leaf' || k === 'petal') && p.y > p.floor)) this.e.set(p.turn, p.turn * 0.7, p.turn * 0.4); else this.e.set(0, p.turn, 0);
        this.m.compose(this.p.set(p.x + rig.right.x * wob, p.y, p.z + rig.right.z * wob), this.q.setFromEuler(this.e), this.s.set(size * sx, size * sy, size)); s.mesh.setMatrixAt(n, this.m); s.mesh.setColorAt(n, c); n++;
      }
      // Keep ageing marks from the park view without putting a floating
      // heart or sleep symbol across the animal's face in a photograph.
      s.mesh.count = n; s.mesh.visible = n > 0 && !(rig.close && s.mesh.material === this.marks); if (n) { s.mesh.instanceMatrix.needsUpdate = true; s.mesh.instanceColor!.needsUpdate = true; }
    }
  }
  dispose(): void { for (const s of Object.values(this.sets)) { this.scene.remove(s.mesh); s.mesh.dispose(); s.mesh.geometry.dispose(); } this.mat.dispose(); this.marks.dispose(); }
}
