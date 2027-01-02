import { tankDepth } from '../core/tank-depth.ts';
import { CANOPY_RISE } from '../core/aviary.ts';
import { LEAF_Y, presenting } from '../core/browse-deck.ts';
import { stations } from '../sim/feedings.ts';
import { riverAt } from '../core/hippos.ts';
import { clamAt } from '../core/clams.ts';
import { beachStride } from './animals-pinnipeds.ts';
import { ambushAt } from '../core/bottom-hunt.ts';
import { octopod, jetPhase } from '../core/octopus.ts';
import { ReefContact } from '../sim/reef-contact.ts';
import { Currents } from './view-currents.ts';
import { swimAt } from '../core/currents.ts';
import { reefFood } from '../sim/reef-life.ts';
import { swimCircuit } from '../sim/acts.ts';
import { shellAt, raftAt } from '../core/otter.ts';
import { lodgeMotion } from './animals-lodge.ts';
import { pondDrop } from './animals-dabble.ts';
import { dabbleAt, onBack, waterfowl } from '../core/waterfowl.ts';
import { biteRadius } from './animals-fruit.ts';
import { fruitSource } from '../sim/orchard.ts';
import { hunt, reefMotion, stationMotion } from '../core/reef-life.ts';
import { spinnerRoll, breachPose } from '../core/breach.ts';
import { MythLight } from './animals-myth-light.ts';
import { Lanterns } from './animals-lantern.ts';
import { pinniped } from '../sim/coastal.ts';
// All animals, instanced per part and animated procedurally.
//
// How to add a species
//   1. Write a RigSpec (animals-motion.ts) in a file named animals-<group>.ts and spread the file into RIGS in animals-species.ts.
//   2. Draw it in metres, side on, facing +x, feet on y=0 (swimmers centred on y=0). `len` is the length in that drawing which
//      SPECIES[].size measures, so the model comes out true to size whatever the units.
//   3. b.part(name, parent, joint, draw) adds a rigid part, parents first, starting with 'torso'. Joints and drawings share
//      the same coordinates: nothing is drawn "relative" to anything. Names decide what moves a part: neck*, head, jaw,
//      earR/earL, tail*, trunk*, wingR/wingL, fin*. Other names stay put unless plan.pose moves them. b.pair() draws the right side once.
//   4. b.leg('front' | 'hind', ...) gives hip, middle joint and sole. The legs are solved to the ground, so gaits, crouching and
//      lying down work without further help. `bend` is the side the middle joint points to: 1 back (elbow, hock), -1 forward (knee, carpus).
//      Give `ankle` and `foot` as well for long flat feet. Bipeds have hind legs only.
//   5. Set b.muzzle to the tip of the mouth. The neck angle for grazing and drinking is worked out from it.
//   6. Shape (animals-rig.ts) draws: hull for trunks, limb for anything along a line, leaf for ears, plate for antlers, foil for fins, stud for
//      armour, stamp to cut markings onto the surface and gaze to set eyes in it. hoofLeg and pawLeg (animals-limbs.ts) make whole legs from a few thicknesses.
//      Where sexes or young differ in outline or colour, branch on b.v and give the part a `tag` so it gets its own mesh. A difference in
//      size alone belongs in RigSpec.female and RigSpec.young. The render test fails if a tag is missing.
//   7. `plan` holds only what is unusual about how it moves. For a biped with small arms, add them as a pair and move them in plan.pose, as the
//      kangaroo does.
//   8. Tank animals set plan.swimmer, which waves the segments named tail, tail2, tail3, pitches and banks the body and brings breathers to
//      the surface. Flippers, wings and arms are worked in plan.pose. Draw their fins with Shape.foil.
import * as THREE from 'three';
import { performancePose } from '../sim/shows.ts';
import { combLocks } from './animals-locks.ts';
import { art } from './asset-registry.ts';
import { ArtSkin, stillPaint } from './art-skin.ts';
import { ledgeAt } from '../core/ledge.ts';
import { ALLOGROOM, groomingFrame, tendingAt } from '../core/grooming.ts';
import { colorIndex, pigmentIndex } from '../core/animal-colors.ts';
import type { Shade } from './view-shade.ts';
import type { Sim, SpeciesId, Animal, World } from '../core/types.ts';
import { biteHeight, mealAt, Mouthfuls, settleBite } from './animals-meal.ts';
import { dish } from '../sim/meals.ts';
import { bathAt, isElephant } from '../core/elephants.ts';
import { BRANCH_TICKS, BEARS, SCENT_TICKS, DUET_TICKS, WATCH_TICKS } from '../core/wildlife.ts';
import type { WaterCue } from '../core/game.ts';
import { TICKS_PER_SEC } from '../core/types.ts';
import { SPRING, springDip } from '../core/springs.ts';
import { fossilCoat, reefSurface, SURFACE } from './animals-surfaces.ts';
import { strokePower } from '../core/strokes.ts';
import { traceSpine, drape } from './animals-snakes.ts';
import { dustAt, wallowAt } from '../core/wallow.ts';
import { Tracks } from './animals-tracks.ts';
import { Bank } from './animals-bank.ts';
import { soilY, waterness, WATER_DROP as POND_SURFACE, WATER_BED as POND_BED, type Relief } from './view-relief.ts';
import { activeToy, foraging, puzzleStep } from '../core/enrichment.ts';
import { drawnSize, STANCE_SAMPLE } from '../core/bodies.ts';
import { angDiff, clamp, DIRS, footprint, groundY, inside, lerp } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { BUILDINGS, SPECIES, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { ageYears } from '../sim/animals.ts';
import { leavesFor } from '../sim/animal-browse.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { transferFor, portraitPaint, projectPattern } from './view-pattern.ts';
import { modelMaterial } from './kit.ts';
import { BONY_FISH, LAND_REPTILES, SHARKS_RAYS, SNAKES } from '../core/wildlife.ts';
import { FIRM, GROUND_LIGHT, bodyPatch, standOut, type Blobs } from './view-blobs.ts';
import type { Culler } from './view-batch.ts';
import { BEND_FLOATS, bendPortrait, bindSkin, writeSkin } from './animals-skin.ts';
import { Footing } from './animals-contact.ts';
import { limbsOf, newGrip, type Grip } from './animals-climbing.ts';
import { highAct, onRopes } from './animals-ropes.ts';
import { treetops, type Net } from '../sim/treetops.ts';
import { isTreetop, KNACKS, type TreetopId } from '../core/treetops.ts';
import type { PlantMotion } from './view-plant-motion.ts';
import type { PondWakes } from './view-wakes.ts';
import { Splashes } from './animals-splash.ts';
import { diveAt, penguin, SPLASH, TAKE_OFF } from '../core/dive.ts';
import { chaseAt } from '../core/lure.ts';
import { Lures } from './animals-lure.ts';
import { FishingPool } from './animals-fishing.ts';
import { HOWL_TICKS } from '../core/chorus.ts';
import { fishingAt, plunger } from '../core/fishing.ts';
import { coat } from './animals-grooming.ts';
import { dipOf, disguise, dives, PLUNGE } from './animals-dips.ts';
import { Cue, Rig, animate, hurry, settle, strideOf, trick, type Joints, type RigSpec } from './animals-motion.ts';
import { PLAIN, PLAIN_SWIMMER, RIGS } from './animals-species.ts';
import { SPRAYS } from './animals-waterlife.ts';

/* ---- rigs, shared by every renderer and portrait ---- */
interface Entry { spec: RigSpec; geometry: Map<string, THREE.BufferGeometry>; rigs: (Rig | undefined)[] }
const entries = new Map<SpeciesId, Entry>();
function specOf(s: SpeciesId): RigSpec {
  const spec = RIGS[s] ?? (SPECIES[s]?.group === 'marine' ? PLAIN_SWIMMER : PLAIN);
  const sp = SPECIES[s];
  if (sp?.biome !== 'mesozoic' || sp.water === 'aquatic' || s === 'dimetrodon') return spec;
  return { ...spec, plan: { ...spec.plan, inertia: Math.min(1, sp.size / 3.5) } };
}
/** The jointed drawing of a species for one sex, grown or young. */
export function rigOf(s: SpeciesId, male: boolean, young: boolean): Rig {
  let e = entries.get(s); if (!e) entries.set(s, e = { spec: specOf(s), geometry: new Map(), rigs: [] });
  const k = (male ? 1 : 0) + (young ? 2 : 0);
  const have = e.rigs[k]; if (have) return have; const rig = e.rigs[k] = new Rig(e.spec, { male, young }, e.geometry), scale = drawnLength(s) / e.spec.len;
  const fossil = rig.plan.inertia !== undefined || !!rig.plan.swimmer && SPECIES[s]?.group === 'prehistoric';
  // Only flexible parts pay for skinning. Penguins share the short neck and tail-root blend.
  const supple = rig.spec.joinedNeck || (!fossil && !rig.spec.continuous && rig.legs.length === 4 &&
    !rig.plan.swimmer && !rig.plan.serpentine && !LAND_REPTILES.has(s) && s !== 'dimetrodon' && !!SPECIES[s]);
  if (fossil || rig.spec.continuous || supple || rig.plan.swimmer?.flippers) rig.bindings = bindSkin(rig,s !== 'asteroceras' && s !== 'anomalocaris' && s !== 'eurypterus',supple,rig.legs.length > 0 && !rig.plan.swimmer);
  rig.supple = supple;
  rig.geo.forEach((g, i) => {
    if (rig.bindings && (!supple && !rig.plan.swimmer?.flippers || rig.bindings[i].links.length)) g.userData.flexible = true;
    g.userData.scale = scale;
    g.userData.swimmer = !!rig.plan.swimmer;
    const partName = rig.parts[i].name;
    const flank=partName==='torso'||partName==='tail'?reefSurface(s):undefined;
    g.userData.coat = rig.plan.skin === 'hide' && partName.startsWith('trunk') ? 188 :
      s === 'sea_otter' && /^(torso|neck|tail|head|jaw|arm|wrist)/.test(partName) ? SURFACE.wetFur :
      s === 'anglerfish' && partName === 'beacon' ? 12 :
      s === 'cuttlefish' && partName === 'torso' ? 76 :
      s === 'japanese_macaque' && (partName === 'head' || partName === 'lids') ? 154 :
      s === 'leafy_seadragon' && SPRAYS.includes(partName) ? COAT.hide :          // matt like weed, where the body has a gloss
      flank??(fossil ? fossilCoat(s, rig.plan.skin) : coatOf(s, rig.plan.skin));
    const part = rig.parts[i];
    g.userData.pattern = s==='guineafowl'&&young?undefined:transferFor(s, part.name, part.at);
  });
  return rig;
}
/** Has this drawing been made already? */
const drawnYet = (s: SpeciesId, male: boolean, young: boolean): boolean => !!entries.get(s)?.rigs[(male ? 1 : 0) + (young ? 2 : 0)];
/** Milliseconds a frame may spend on drawing kinds of animal nobody has seen yet. The rest come a frame or two later, so that opening a zoo does not hang. */
const PATIENCE = 14;
const AHEAD = 8;                     // frames from one animal shaped ahead of time to the next
/** What the herd's shader makes of a skin (view-herd.ts). */
const COAT = { hair: 255, hide: 168, scales: 122, wet: 84 } as const;
function coatOf(s: SpeciesId, skin: 'hair' | 'hide' | 'wet'): number {
  if (s === 'bowhead_whale'||s === 'gray_whale'||s==='right_whale'||s==='fin_whale'||s==='pilot_whale'||s==='irrawaddy') return SURFACE.whale;
  if (s === 'snowshoe_hare') return 246;
  if (BONY_FISH.has(s)) return s === 'moray' || s === 'seahorse' || s === 'leafy_seadragon' ? 84 : 64;
  if (SHARKS_RAYS.has(s)) return 94;
  if (s === 'atlantic_horseshoe_crab') return 124;
  if (s === 'spider_crab' || s === 'spiny_lobster') return 146;
  if (s === 'armadillo' || s === 'pangolin' || s === 'ground_pangolin') return 127;
  if (s === 'marine_iguana' || LAND_REPTILES.has(s) && !SNAKES.has(s)) return 111;
  if (s === 'pallas_cat' || s === 'japanese_macaque' || s === 'mountain_goat' || s === 'musk_ox' || s === 'yak' || s === 'mammoth') return 235;
  if (s === 'hippo' || s === 'pygmy_hippo') return 154;
  if (skin === 'hide' && (SPECIES[s].group === 'prehistoric' || LAND_REPTILES.has(s))) return COAT.scales;
  return COAT[skin];
}
/** Body length in tiles as drawn. The sim keeps to the same measure (core/bodies.ts). */
export function drawnLength(s: SpeciesId): number {
  return drawnSize(SPECIES[s]?.size ?? specOf(s).size);
}
/** How much larger an animal is drawn when a tile is only `dots` pixels wide on the page: they are the stars, and small ones would be lost from further off. Order of size is kept, and close to nothing changes. */
export const fromAfar = (length: number, dots: number): number => { const want = Math.min(1.7, 88 / dots - 0.1); return length >= want ? 1 : Math.min(1.7, (want / length) ** 0.5); };
/** Size against a grown male. */
const build = (spec: RigSpec, grown: number, male: boolean) => { const b = spec.young ?? 0.45; return (b + (1 - b) * grown) * (male ? spec.male??1 : 1 + ((spec.female ?? 1) - 1) * grown); };

/** Frame of a short blink (0 to 16). Snakes and gill breathers lack movable
 * eyelids. Each animal has its own cadence and the pose consumes no RNG. */
export function eyelids(c: Cue, rig: Rig): number {
  if (rig.plan.serpentine || rig.plan.swimmer?.ride === null) return 0;
  if (rig.byName.has('lids')) return 0;     // lids of their own, worked by the pose
  if (c.act === 'sleep' || (rig.plan.shutEyed && (c.dive ?? 0) > .4)) return 16;
  if (c.bath && c.bath > .6 && c.act === 'enrich') return Math.sin(c.t*.31 + c.seed*9) > -.72 ? 9 : 16;     // half shut in the warm water, and now and then all the way
  const gap = 3.1 + c.seed*4.7;
  const t = c.t % gap;
  return Math.round(16*Math.max(0, 1 - Math.abs(t - .5*gap)/.113));
}

/** One mesh per part shape. Slots are refilled from zero every frame. */
class Batch {
  mesh: THREE.InstancedMesh; n = 0;
  lids?: Uint8Array;
  bends?: Float32Array;
  surface?: Uint8Array;
  matrix!: Float32Array; color!: Float32Array; seeds!: Float32Array;         // the live buffers, kept at hand for the inner loop
  constructor(private scene: THREE.Object3D, private geo: THREE.BufferGeometry, private mat: THREE.Material, private cap = 8) { this.mesh = this.make(); }
  private make(): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(this.geo, this.mat, this.cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3).fill(1), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = !this.mat.transparent; m.count = 0; m.raycast = () => {};    // picking goes through AnimalRenderer.pick
    this.matrix = m.instanceMatrix.array as Float32Array; this.color = m.instanceColor.array as Float32Array;
    // Keep identity outside the Three.js matrix, which also positions feet
    // and contact shadows. The herd packs it into the spare fourth column.
    this.seeds = m.userData.coatSeeds = new Float32Array(this.cap);
    if (this.geo.userData.flexible) this.bends = m.userData.bends = new Float32Array(this.cap*BEND_FLOATS);
    if (this.geo.userData.swimmer) this.surface = m.userData.surface = new Uint8Array(this.cap);
    if (this.geo.userData.eyelids) this.lids = m.userData.lids = new Uint8Array(this.cap);
    this.scene.add(m); return m;
  }
  /** Reserve the next slot. */
  slot(): number {
    if (this.n === this.cap) {
      const old = this.mesh, m = this.matrix, c = this.color, seeds = this.seeds, lids = this.lids, surface = this.surface, bends = this.bends; this.cap *= 2; this.mesh = this.make();
      this.matrix.set(m); this.color.set(c); this.seeds.set(seeds); if (lids) this.lids!.set(lids);
      if (surface) this.surface!.set(surface);
      if (bends) this.bends!.set(bends);
      this.scene.remove(old); old.dispose();
    }
    return this.n++;
  }
  flush(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; } this.n = 0; }
  drop(): void { this.scene.remove(this.mesh); this.mesh.dispose(); this.geo.dispose(); }
}

/** Everything remembered about one animal between frames. */
class Actor {
  depth:number=tankDepth();
  beach?:boolean;
  support = new Bank();
  cue: Cue; seen = 0;
  skin?: ArtSkin;
  pigment: number;
  /** Local bounds of the posed occupant, including the turn to lie down. */
  room?: { id: number; amount: number; ceiling: number; box: THREE.Box3 };
  /** For those who climb: their holds, the pose of the last frame, and the one that is being left behind. */
  high?: { grip: Grip; how: string; last?: Float32Array; from?: Float32Array; fade: number; near: number; tick: number };
  /** Where its body is in the world, for whoever rides on it. */
  seat?: Float32Array;
  feet?: Float32Array;
  outline?: Float32Array; // centres of the animated chest, neck, head and hips
  wake = 0;
  pair?: number;           // 0..1 how far two that groom are drawn at the size they have on the ground
  wetFeet?: number;
  drag?: number;
  crown?: number; // height of the posed head above the belly on a beach
  mud?: number;
  damp = 0;            // 0..1 how wet the fur is
  hue?: [number, number, number];    // what a seadragon has made of its colours to match the weed beside it
  spine?: Float32Array;
  brow?: THREE.Vector4;
  arms?: Float32Array;
  x: number; y: number; z: number; heading: number;
  scale = 1; floor = 0; sink = 0; nextLook = 0; ground = 0; slope = 0; bank = 0; away = false;
  size: number; tone: [number, number, number]; apart = 1;       // apart: how much lighter or darker than life it is drawn, to stand out from the ground

  constructor(public a: Animal, public rig: Rig, public batches: Batch[], grown: number) {
    const v = 0.94 + 0.12 * hash2(a.id, 5), warm = 0.02 * (hash2(a.id, 9) - 0.5);
    this.cue = new Cue(hash2(a.id, 17), a.sex === 'm');
    this.cue.grown = grown;
    this.pigment = pigmentIndex(a.species, colorIndex(a));
    this.x = a.x; this.y = a.z; this.z = a.y; this.heading = a.heading;
    this.size = 0.96 + 0.08 * hash2(a.id, 3);
    this.tone = [v + warm, v, v - warm];
  }
}

const LOOK_RANGE = 6;          // tiles. Visitors further off are not worth turning for
const TOP_CADENCE = 4.2, FAR_REACH = 5;           // strides per second, and how much longer than natural a stride may get. At 8x speed legs would otherwise blur
const root = new Float32Array(12);

/** A handful of soft, overlapping shapes on the same instanced mesh as
 * hoof contact. Projecting the pose avoids a whole extra rendering pass. */
function castAnimal(out:Blobs,w:World,land:Relief|undefined,k:Actor,joints:Float32Array,feet:Float32Array,
                    long:number,wide:number,wader:boolean,dx:number,dz:number){
  const floor=k.ground;
  const x=(i:number)=>joints[i]+dx*Math.max(0,joints[i+1]-floor);
  const z=(i:number)=>joints[i+2]+dz*Math.max(0,joints[i+1]-floor);
  const mark=(u:number,v:number,theta:number,r:number,s:number,alpha:number)=>{
    const y=soilY(w,u,v,land);
    if(Math.abs(y-floor)>.49)return;
    const xx=(soilY(w,u+.12,v,land)-soilY(w,u-.12,v,land))/.24;
    const zz=(soilY(w,u,v+.12,land)-soilY(w,u,v-.12,land))/.24;
    const a=Math.cos(theta),b=Math.sin(theta);
    out.add(u,y,v,theta,r,s,alpha+FIRM,xx*a+zz*b,zz*a-xx*b);
  };
  const span=(a:number,b:number,u:number,v:number,r:number,alpha:number)=>{
    const length=Math.hypot(u-a,v-b);
    if(length>r*.85)mark((a+u)*.5,(b+v)*.5,Math.atan2(v-b,u-a),length*.66+r*.38,r,alpha);
  };
  const bodyX=x(0),bodyZ=z(0);
  mark(bodyX,bodyZ,k.heading,long*.94+.04,wide*1.21+.025,.275);
  const size=Math.max(.029,wide*(wader?.31:.54));
  span(x(3),z(3),x(6),z(6),size,.238);
  mark(x(6),z(6),k.heading,size*1.46,size*1.22,.247);
  for(let i=0;i<feet.length;i+=3){
    const h=Math.max(0,feet[i+1]-floor);
    span(feet[i]+dx*h,feet[i+2]+dz*h,x(i+9),z(i+9),Math.max(.027,wide*(wader?.149:.254)),.189);
  }
}
const PLAIN_HUE = [1, 1, 1] as const;

// A standing box is much too tall for a folded neck, and a resting box
// misses the arch on the way down. Measure the pose once, before choosing
// between the painted skin and the instanced drawing. No vertex scans.
const limb = new THREE.Box3(), joint = new THREE.Matrix4();
function fitUnderRoof(k: Actor, room: NonNullable<Actor['room']>, j: Joints): void {
  const { box, ceiling, amount } = room, m = j.m;
  box.makeEmpty();
  for (let i = 0; i < k.rig.geo.length; i++) {
    const b = k.rig.geo[i].boundingBox;
    if (!b || b.isEmpty()) continue;
    const o = i * 12, x = j.sx[i], y = j.sy[i], z = j.sz[i];
    joint.set(m[o]*x, m[o+1]*y, m[o+2]*z, m[o+3],
      m[o+4]*x, m[o+5]*y, m[o+6]*z, m[o+7],
      m[o+8]*x, m[o+9]*y, m[o+10]*z, m[o+11], 0, 0, 0, 1);
    box.union(limb.copy(b).applyMatrix4(joint));
  }
  if (box.max.y * k.scale > ceiling) {
    const fit = lerp(1, ceiling / (box.max.y * k.scale), amount);
    k.scale *= fit;
    for (let i = 0; i < 12; i++) if (i % 4 !== 3) root[i] *= fit;
  }
}

const groundLight = (w: World, x: number, y: number) => GROUND_LIGHT[w.terrain[Math.min(w.h - 1, Math.max(0, Math.floor(y))) * w.w + Math.min(w.w - 1, Math.max(0, Math.floor(x)))]];
export { standOut };          // how a coat is told from the ground it stands on lives with the patch below it (view-blobs.ts)
/** Writes model space into world space: heading, slope, size and place. */
function setRoot(x: number, y: number, z: number, heading: number, slope: number, bank: number, scale: number): void {
  const ch = Math.cos(heading), sh = Math.sin(heading), cs = Math.cos(slope), ss = Math.sin(slope), cb = Math.cos(bank), sb = Math.sin(bank);
  const fx = ch * cs, fy = ss, fz = sh * cs; let rx = -sh * cb, ry = sb, rz = ch * cb;
  let ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx; const l = Math.sqrt(ux * ux + uy * uy + uz * uz); ux /= l; uy /= l; uz /= l;
  rx = fy * uz - fz * uy; ry = fz * ux - fx * uz; rz = fx * uy - fy * ux;
  root[0] = fx * scale; root[1] = ux * scale; root[2] = rx * scale; root[3] = x; root[4] = fy * scale; root[5] = uy * scale; root[6] = ry * scale; root[7] = y; root[8] = fz * scale; root[9] = uz * scale; root[10] = rz * scale; root[11] = z;
}
/** Column-major 4x4 of root x part x own stretch. */
function writeMatrix(out: Float32Array | number[], o: number, J: Joints, i: number): void {
  const m = J.m, p = i * 12, x = J.sx[i], y = J.sy[i], z = J.sz[i];
  const m0 = m[p] * x, m1 = m[p + 1] * y, m2 = m[p + 2] * z, m3 = m[p + 3], m4 = m[p + 4] * x, m5 = m[p + 5] * y, m6 = m[p + 6] * z, m7 = m[p + 7], m8 = m[p + 8] * x, m9 = m[p + 9] * y, m10 = m[p + 10] * z, m11 = m[p + 11];
  // Store complete columns in sequence. Each world component uses
  // the same three rows and only the last column adds the origin.
  const ax = root[0], ay = root[1], az = root[2];
  const bx = root[4], by = root[5], bz = root[6];
  const cx = root[8], cy = root[9], cz = root[10];
  out[o] = ax * m0 + ay * m4 + az * m8;
  out[o + 1] = bx * m0 + by * m4 + bz * m8;
  out[o + 2] = cx * m0 + cy * m4 + cz * m8;
  out[o + 3] = 0;
  out[o + 4] = ax * m1 + ay * m5 + az * m9;
  out[o + 5] = bx * m1 + by * m5 + bz * m9;
  out[o + 6] = cx * m1 + cy * m5 + cz * m9;
  out[o + 7] = 0;
  out[o + 8] = ax * m2 + ay * m6 + az * m10;
  out[o + 9] = bx * m2 + by * m6 + bz * m10;
  out[o + 10] = cx * m2 + cy * m6 + cz * m10;
  out[o + 11] = 0;
  out[o + 12] = ax * m3 + ay * m7 + az * m11 + root[3];
  out[o + 13] = bx * m3 + by * m7 + bz * m11 + root[7];
  out[o + 14] = cx * m3 + cy * m7 + cz * m11 + root[11];
  out[o + 15] = 1;
}

/** Batch the pose with one pigment seed per animal. Only muddy coats
 * need to be shaded separately for each part of the body. */
function writeParts(k: Actor, J: Joints, tr: number, tg: number, tb: number, surface: number): void {
  const { cue: c, rig, batches } = k, { bindings } = rig;
  const seed = k.pigment + Math.min(c.seed,.999998);
  const spine = rig.plan.serpentine && (k.spine ??= new Float32Array(3*batches.length));
  for (let i = 0; i < batches.length; i++) {
    const b = batches[i], n = b.slot(), t = b.color;
    writeMatrix(b.matrix, n * 16, J, i);
    b.seeds[n] = seed;
    if (b.bends && bindings) writeSkin(b.bends,n,J,bindings[i]);
    if (spine) {
      const p = n * 16 + 12;
      spine[i*3] = b.matrix[p]; spine[i*3+1] = b.matrix[p+1]; spine[i*3+2] = b.matrix[p+2];
    }
    if (b.surface) b.surface[n] = surface;
    if (b.lids) b.lids[n] = eyelids(c, rig);
    if (k.mud) {
      const coat = k.mud * clamp(1.26-.96*rig.parts[i].at[1]/rig.back,.18,1);
      t[n*3]=tr*(1-.179*coat); t[n*3+1]=tg*(1-.44*coat); t[n*3+2]=tb*(1-.611*coat);
    } else {
      t[n*3]=tr; t[n*3+1]=tg; t[n*3+2]=tb;
    }
  }
}

/** Put the root of a baby on the body that carries it: chest to chest, along the back, or belly to belly. Two on one back lie side by side. */
function sitOn(by: Actor, k: Actor, id: number): void {
  const m = by.seat!, how = k.rig.plan.carry!, at = by.rig.parts[0].at, s = k.scale, side = how.how === 'back' ? (id % 2 ? 1 : -1) * how.at[2] : 0, p = [how.at[0] - at[0], how.at[1] - at[1], side], ax = [0, 4, 8].map(o => { const l = Math.hypot(m[o], m[o + 1], m[o + 2]) || 1; return [m[o] / l, m[o + 1] / l, m[o + 2] / l]; });
  const [sx, sy, sz] = how.how === 'chest' ? [-1, 1, -1] : how.how === 'belly' ? [1, -1, -1] : [1, 1, 1], q = how.mine;
  for (let i = 0; i < 3; i++) {
    const X = ax[0][i] * sx * s, Y = ax[1][i] * sy * s, Z = ax[2][i] * sz * s, w = m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i];
    root[i * 4] = X; root[i * 4 + 1] = Y; root[i * 4 + 2] = Z; root[i * 4 + 3] = w - X * q[0] - Y * q[1] - Z * q[2];
  }
  k.x = root[3]; k.floor = root[7]; k.z = root[11];
}
/** A star of the show and the pool it does it in (view-stars.ts): the middle of the building, how it is turned, the height of the water, the ring the simulation has it swim in its own tank, and the one it is drawn on. */
export interface Turn { x: number; z: number; turn: number; water: number; cx: number; cy: number; ring: { x: number; z: number; rx: number; rz: number } }
const waterAt = (w: World, x: number, y: number) => inside(w, Math.floor(x), Math.floor(y)) && !!TERRAIN[TERRAIN_IDS[w.terrain[Math.floor(y) * w.w + Math.floor(x)]]]?.water;

export class AnimalRenderer {
  onWater?:(cue:WaterCue,x:number,up:number,z:number,length:number)=>void;
  private mat = modelMaterial();
  // A single transparent instance batch for jelly bells. The oral arms and
  // radial canals use the opaque herd pass and show through the bell.
  private readonly bell = new THREE.MeshLambertMaterial({
    vertexColors:true, transparent:true, opacity:.45, depthWrite:false, emissive:0x25314e,
  });
  private readonly portraitMat = portraitPaint(modelMaterial());
  private readonly pigmented = new Map<string,THREE.MeshLambertMaterial>();
  private batches = new Map<string, Batch>();
  private actors = new Map<number, Actor>(); 
  /** Who is on in the stadium just now. The view keeps it. */
  readonly cast = new Map<number, Turn>();
  /** The ropes of this zoo. The view keeps it. */
  net: Net | null = null;
  private stills = new Map<string, THREE.BufferGeometry>(); private splashes: Splashes;
  private frame = 0; private dots = 100; private lastTick = -1; private lastAlpha = -1;
  private readonly joint = new THREE.Sphere();
  private readonly sole = new THREE.Matrix4();
  private readonly catchAt = new THREE.Vector3();
  private readonly handful = new THREE.Vector3();
  private readonly wrist = new THREE.Vector3();
  private tracks?: Tracks;
  private minnows?:FishingPool;
  private lures?:Lures;
  private lanterns?:Lanterns;
  private legends?:MythLight;
  private bites?:Mouthfuls;
  roofSeen?:(id:number)=>boolean;
  private currents?:Currents;
  private waterFeatures?:{sim:Sim;version:number;lodges:Sim['state']['buildings'];jets:Sim['state']['buildings']};
  private box = new THREE.Box3(); private ray = new THREE.Ray(); private hit = new THREE.Vector3();
  /** Age in years. A field so that contact sheets and tests can grow animals without a simulation. */
  age: (sim: Sim, a: Animal) => number = ageYears;
  constructor(public scene: THREE.Scene, private relief?: Relief, private shade?: Shade) { this.splashes = new Splashes(scene); }

  /** `dots` is device pixels per tile. `cull` spares the joints of whoever is out of the picture. */
  sync(sim: Sim, alpha: number, time: number, dt: number, dots = 100, cull: Pick<Culler, 'sees'> | null = null): void {
    this.dots = dots;
    const st = sim.state, w = st.world, held = st.tick === this.lastTick && alpha === this.lastAlpha;  // paused: hold the stride, keep breathing
    this.lastTick = st.tick; this.lastAlpha = alpha; this.frame++;
    this.legends?.begin();this.lanterns?.begin();this.minnows?.begin();this.lures?.begin();this.bites?.begin();
    if(dots>17&&st.buildings&&sim.d?.versions){
      const version=sim.d.versions.buildings;
      if(this.waterFeatures?.sim!==sim||this.waterFeatures.version!==version){
        const jets=st.buildings.filter(b=>b.def==='bubble_rock'||b.def==='plankton_spring'||b.def==='current_jet');
        this.waterFeatures={sim,version,jets,lodges:st.buildings.filter(b=>b.def==='beaver_lodge')};
        if(jets.length)this.currents??=new Currents(this.scene);
      }
      for(const b of this.waterFeatures.lodges)if(b.sticks&&(!this.roofSeen||this.roofSeen(b.id))&&(!cull||cull.sees(b.x+1,groundY(w,b.x+1,b.y+1)+.75,b.y+1,1.65)))
        (this.bites??=new Mouthfuls(this.scene)).lodge(b,w);
    }
    let spent = 0; for (const a of st.animals) {
      let k = this.actors.get(a.id);
      // A long pan should not keep updating the poses of every animal
      // the camera has ever passed. Retire offscreen actors beyond the
      // interpolation and shelter margin. Rigs and batches stay cached.
      // A show animal may be in the stadium, far from its home tank.
      if ((!k || k.away) && cull && !this.cast.has(a.id)) {
        const len = drawnLength(a.species);
        if (!cull.sees(a.x, groundY(w, a.x, a.y), a.y, 2 + len * fromAfar(len, dots) * 1.25)) continue;
      }
      const grown = Math.min(1, Math.max(0, this.age(sim, a) / (SPECIES[a.species]?.maturity || 1))), young = grown < 0.6;
      if (cull && !k && !drawnYet(a.species, a.sex === 'm', young)) { if (spent > PATIENCE) continue; const t = performance.now(); rigOf(a.species, a.sex === 'm', young); spent += performance.now() - t; }
      if (!k || k.a.species !== a.species) { k?.skin?.dispose(); this.actors.set(a.id, k = this.join(a, grown, young)); }
      else if (k.rig.variant.young !== young) { k.cue.footing = undefined; k.rig = rigOf(a.species, a.sex === 'm', young); k.batches = this.batchesFor(a.species, k.rig); }
      if(k.rig.plan.swimmer)k.depth=tankDepth(sim.d?.byId.exhibit(a.exhibit));
      k.a = a; k.seen = this.frame; this.move(k, a, sim, w, alpha, time, dt, held, grown);
      if (cull && !cull.sees(k.x, groundY(w, k.x, k.z)+(k.rig.plan.swimmer?k.y:0), k.z, k.rig.spec.len * k.scale + (k.away ? 0 : 0.65))) { k.cue.footing = undefined; k.skin?.dispose(); k.skin=undefined; k.away = true; continue; }
      k.away = false;
      const c=k.cue,L=k.rig.plan,half=k.rig.spec.len*k.scale*STANCE_SAMPLE;
      // As a bear rises, balance over its back feet instead of leaning
      // with the whole hillside. Keep the same pivot through the turn.
      // Two that groom sit up straight as well, or a slope would part them.
      const upright=c.scent===undefined?0:clamp(c.p.rear*.748,0,1);
      const tilt=k.beach?c.dry:c.act==='swim'||L.swimmer?0:lerp(L.tilt,1,c.p.dust)*(1-.91*Math.max(upright,k.pair??0));
      let slope = 0, bank = 0, y = groundY(w, k.x, k.z);
      if (k.beach && c.dry>0 || !c.pondMeal && !L.serpentine && !L.swimmer && !c.ledge && !c.branch && c.act !== 'swim' && c.act !== 'fly' && c.act !== 'perch' && !a.aloft) {
        const f = Math.cos(k.heading) * half, g = Math.sin(k.heading) * half, a0 = groundY(w, k.x + f, k.z + g), a1 = groundY(w, k.x - f, k.z - g), b0 = groundY(w, k.x - g, k.z + f), b1 = groundY(w, k.x + g, k.z - f);
        slope = Math.atan2(a0 - a1, 2 * half); bank = Math.atan2(b0 - b1, 2 * half); y = k.beach ? y : (a0 + a1) / 2;
      }
      if(upright){
        const hip=k.rig.hipH[0]*k.scale;
        const bottom=groundY(w,k.x+Math.cos(k.heading)*hip,k.z+Math.sin(k.heading)*hip);
        y=lerp(y,bottom-Math.sin(slope*tilt)*hip,upright);
      }
      const shore=c.shore;
      const pitch=slope*tilt+(shore?.pitch??0)*.84;
      const roll=bank*tilt+(shore?.roll??0)*.59;
      c.incline = pitch;
      c.slope = Math.tan(slope) * (1 - tilt); c.bank = Math.tan(bank) * (1 - tilt); k.floor = y + k.y - k.sink; const star = this.cast.get(a.id); if (star) k.floor = star.water + (k.y - k.depth) * (c.display&&k.y>k.depth ? .66 : .85) - Math.max(0, k.sink) * 0.5;
      k.ground = star ? star.water : L.swimmer ? groundY(w, k.x, k.z) : y; k.slope = Math.tan(slope); k.bank = Math.tan(bank);
      if(c.raft?.role==='pup'&&a.raft){
        const mother=this.actors.get(a.raft.peer);
        const scale=mother?.scale??drawnLength(a.species)/k.rig.spec.len;
        const u=c.raft.close;
        // Rise across the near flank and settle into the mother's arms.
        k.floor+=(.122*scale+.176*k.scale)*u+.076*Math.sin(Math.PI*u);
        if(u>.23)k.wake=0;
      }
      if(c.carriedBySwan&&a.brood){
        // The folded belly rides on the parent's actual plume height.
        // Move up the sloping tail first, then settle between the wings.
        const mother=this.actors.get(a.brood.mother);
        const scale=mother?.scale??drawnLength(a.species)/k.rig.spec.len;
        const back=(a.species==='trumpeter_swan'?.257:.271)*scale;
        const lift=back+(k.rig.float-k.rig.belly-.062)*k.scale;
        const u=c.carriedBySwan;
        k.floor+=lift*u*(1+.58*(1-u));
        if(u>.18)k.wake=0;
      }
      const high = isTreetop(a.species) ? k.high ??= { grip: newGrip(), how: '', fade: 0, near: 0, tick: 0 } : undefined;
      c.hold = undefined; c.beam = 0;
      if (high && a.aloft) {
        const on = onRopes(sim, this.net ?? treetops(sim), a, k, high.grip); k.floor += on.lift; slope = on.slope; c.hold = on.hold; c.beam = on.beam ? 1 : 0; if (on.beam) c.run = Math.min(c.run, 0.3); if (c.hold) c.hold.y = k.floor;
      }
      setRoot(k.x, k.floor, k.z, k.heading, a.aloft ? slope : pitch, roll, k.scale);
      c.barrel=undefined;
      if(c.puzzle!==undefined){
        const x=a.tx-root[3],y=groundY(w,a.tx,a.ty)-root[7],z=a.ty-root[11];
        const local=(i:number)=>(x*root[i]+y*root[i+4]+z*root[i+8])/(k.scale*k.scale);
        c.barrel=[local(0),local(1),local(2)];
      }
      c.clams=undefined;
      const dive=clamAt(a,st.tick-1+alpha);
      if(dive){
        const x=a.tx-root[3],y=soilY(w,a.tx,a.ty,this.relief)-root[7],z=a.ty-root[11];
        const local=(i:number)=>(x*root[i]+y*root[i+4]+z*root[i+8])/(k.scale*k.scale);
        c.clams={...dive,forward:local(0),bed:local(1),side:local(2)};
      }
      c.meal=undefined;c.twigAim=undefined;
      if(a.plan==='handfeed'&&a.species==='giraffe'&&a.act!=='walk'){
        const deck=stations(sim).find(b=>b.feeding?.animal===a.id&&b.feeding.deck)?.feeding?.deck;
        if(deck){
          const weight=presenting(deck,st.tick-1+alpha);
          const x=a.tx-root[3],y=groundY(w,a.tx,a.ty)+LEAF_Y-root[7],z=a.ty-root[11];
          const axis=(i:number)=>(x*root[i]+y*root[i+4]+z*root[i+8])/(k.scale*k.scale);
          c.twigAim={x:axis(0),y:axis(1),z:axis(2),weight};
        }
      }
      const plant=c.act==='eat'&&a.plan==='fruit'&&!a.aloft?fruitSource(sim,a):undefined;
      if(plant){
        const radius=biteRadius(plant,k.rig.spec.len*k.scale);
        const food={x:a.tx,y:a.ty,scale:radius/.107};
        c.meal=mealAt(a.actUntil-(st.tick-1+alpha),biteHeight(w,food,root,k.scale),
          angDiff(k.heading,Math.atan2(a.ty-k.z,a.tx-k.x)));
        if(L.eat==='hold'&&L.hand)c.meal.pickup=Math.hypot(a.tx-k.x,a.ty-k.z)/k.scale;
      }
      if(c.act==='eat'&&a.plan==='feed'&&!a.aloft&&!star&&!L.swimmer&&!L.serpentine){
        const t=sim.d.byId.exhibit(a.exhibit)?.foodAt;
        if(t!==undefined&&t>=0){
          // An animal already eating keeps the old spot until it swallows,
          // even if a new feeding invitation has moved the other dishes.
          const food=dish(sim,a,t);
          food.x=a.tx;food.y=a.ty;
          c.meal=mealAt(a.actUntil-(st.tick-1+alpha),biteHeight(w,food,root,k.scale),
            angDiff(k.heading,Math.atan2(a.ty-k.z,a.tx-k.x)));
        }
      }
      if (k.rig.legs.length && !c.bath && !c.ledge && !c.pondMeal && !a.aloft && (L.walk !== 'sprawl'||L.croc) && (c.act !== 'swim' || shore && shore.stroke < .96) && c.act !== 'fly' && c.act !== 'perch' && half * dots > 11) {
        c.footing ??= new Footing(k.rig.legs.length);
        c.footing.start(w, this.relief, root, k.heading, k.scale, shore ? y-k.sink : y);
      } else if(k.beach && half*dots>7){
        c.footing??=new Footing(4);
        c.footing.start(w,this.relief,root,k.heading,k.scale,k.floor);
      } else c.footing = undefined;
      const lap = high && a.aloft?.way === 'ride' ? this.actors.get(a.aloft.at) : undefined; c.rides = !!lap?.seat && lap.seen === this.frame && !lap.away && Math.abs(a.x - lap.a.x) + Math.abs(a.y - lap.a.y) < 0.3;
      const J = animate(k.rig, c);
      if(k.beach){
        const head=k.rig.head,o=head*12;
        // A swimming sea lion lies flat, then raises the whole neck.
        const y=J.m[o+7]+k.rig.geo[head].boundingBox!.max.y;
        k.crown=Math.max(k.rig.back,y)-k.rig.belly;
      }
      if(c.current?.feed&&a.current&&this.currents&&dots>29){
        const r=k.rig,i=Math.max(0,r.head),at=r.parts[i].at;
        writeMatrix(this.sole.elements,0,J,i);
        const point=this.catchAt.set(r.muzzle[0]-at[0],r.muzzle[1]-at[1],0).applyMatrix4(this.sole);
        this.currents.take(a.current.at,point,c.current.feed);
      }
      if(c.reef&&dots>68&&c.p.fan<.985){
        // Keep the flexible plants in contact with the moving arms,
        // even on a motionless animal. Leave room for a second swimmer.
        const arms=k.arms??=new Float32Array(12);
        for(let i=0;i<4;i++){
          const tip=J.at('tip'+(i<2?i:i+4));
          writeMatrix(this.sole.elements,0,J,tip);
          this.catchAt.set(.208,-.022,0).applyMatrix4(this.sole).toArray(arms,i*3);
        }
      }
      if(c.clams&&dots>73){
        const r=k.rig,at=r.parts[r.head].at;
        writeMatrix(this.sole.elements,0,J,r.head);
        const point=this.catchAt.set(.998-at[0],-.042-at[1],0).applyMatrix4(this.sole);
        (this.bites??=new Mouthfuls(this.scene)).clam(point,a.tx,soilY(w,a.tx,a.ty,this.relief),a.ty,
          a.biteHeading??k.heading,k.scale,c.clams);
        if(!held&&c.dt<1){
          const t=c.clams.t,was=t-c.dt*TICKS_PER_SEC;
          if(t>=24&&t<=51&&Math.floor((t-24)/11)!==Math.floor((was-24)/11)){
            const level=groundY(w,a.tx,a.ty)+(k.beach?-POND_SURFACE:k.depth);
            this.splashes.air(point.x,point.y,point.z,level,r.spec.len*k.scale);
          }
        }
      }
      if(c.ambush&&c.ambush.visible>0&&dots>68){
        const food=reefFood(sim,a);
        if(food){
          const r=k.rig,at=r.parts[0].at;
          writeMatrix(this.sole.elements,0,J,0);
          const gape=c.ambush.kind==='shrimp'?c.ambush.close:0;
          const point=this.catchAt.set(r.muzzle[0]-at[0]-.034*gape,r.muzzle[1]-at[1]-.061*gape,0).applyMatrix4(this.sole);
          (this.bites??=new Mouthfuls(this.scene)).prey(point,groundY(w,food.x,food.y),
            a.biteHeading??k.heading,r.spec.len*k.scale,c.ambush,food);
        }
      }
      if(c.reefBite&&dots>46&&c.reefBite.engage>0){
        const r=k.rig,i=Math.max(0,r.head),at=r.parts[i].at;
        writeMatrix(this.sole.elements,0,J,i);
        const point=this.catchAt.set(r.muzzle[0]-at[0],r.muzzle[1]-at[1],0).applyMatrix4(this.sole);
        const length=r.spec.len*k.scale,food=reefFood(sim,a);
        if(food){
          settleBite(root,point,c.reefBite,food,k.heading,groundY(w,a.tx,a.ty)+a.tz);
          if(dots>85)(this.bites??=new Mouthfuls(this.scene)).graze(point,k.heading,length,c.reefBite,food);
        }
        (k.brow??=new THREE.Vector4()).set(point.x,point.y,point.z,clamp(length*.113,.057,.195));
      }else if(k.brow)k.brow.w=0;
      if (k.room) fitUnderRoof(k, k.room, J);
      if (c.rides) sitOn(lap!, k, a.id); else if (high) {      // from one way of holding on to the next in a quarter of a second, or as long as a sloth takes
        const how = c.hold ? (c.hold.mode === 'rim' ? 'post' : k.rig.tail.length > 3 && !c.hold.moving ? 'tail' : c.hold.mode) : c.beam ? 'beam' : a.aloft ? 'deck' : 'ground';
        if (how !== high.how) { if (high.how && high.last && c.dt < 1 && sim.state.tick - high.tick < 12) { high.from = high.last.slice(); high.fade = 1; } high.how = how; }
        if (high.fade > 0 && high.from) { const u = high.fade; J.blend(high.from, u * u * (3 - 2 * u)); high.fade = Math.max(0, high.fade - c.dt / (KNACKS[a.species as TreetopId].style === 'crawl' ? 1.5 : 0.28)); }
        high.last = J.copy(high.last); high.tick = sim.state.tick;
      }
      if (high) { k.seat ??= new Float32Array(16); writeMatrix(k.seat, 0, J, 0); }
      if (L.serpentine) {
        if(c.branch!==1)traceSpine(J,w,root,k.floor-k.y,this.relief);
        if(c.branch)drape(J,c);
      }
      if (!L.swimmer) k.apart += ((c.act === 'swim' ? 1 : standOut(k.rig.light, groundLight(w, k.x, k.z))) - k.apart) * (1 - Math.exp(-c.dt * 2));
      // Warm colours vanish first with depth. Keep the markings clear at eye level.
      const lit = L.swimmer && !k.beach ? (1 - c.dry) * (1 - c.over) : 0, depth = Math.max(0,1-k.y / k.depth);
      // A soaked coat is darker, and stays so for a while on the bank.
      const soaked = 1 - .21*k.damp, hue = k.hue ?? PLAIN_HUE;
      const tr = hue[0] * k.tone[0] * (1 + (.98 - .67*depth) * lit) * k.apart * soaked;
      const tg = hue[1] * k.tone[1] * (1 + (.42 - .21*depth) * lit) * k.apart * soaked;
      const tb = hue[2] * k.tone[2] * (1 + .23 * lit) * k.apart * (soaked + .05*k.damp);
      // Heights 0..6.2 fit a byte in units of 1/40 tile. Zero means dry.
      const surface = L.swimmer && c.dry < .5 ? Math.round(40 * (star ? star.water : y + (k.beach?-POND_SURFACE:k.depth))) : 0;
      const drawing = art.animal(a.species,k.rig.box.max.y*k.scale*dots,!!k.skin);
      if (drawing) {
        if (!k.skin) {
          k.skin = new ArtSkin(drawing.model,this.shade,c.seed,k.pigment);
          this.scene.add(k.skin.mesh);
        }
        k.skin.pose(c,eyelids(c,k.rig)/16,(i,m) => writeMatrix(m.elements,0,J,i));
        const mud=k.mud??0;
        k.skin.mesh.material.color.setRGB(tr*(1-.16*mud),tg*(1-.37*mud),tb*(1-.53*mud)).multiply(drawing.model.material.color);
      } else if (k.skin) {
        k.skin.dispose();
        k.skin = undefined;
      }
      if (!drawing) writeParts(k,J,tr,tg,tb,surface);
      if (this.shade?.u.uPlain.value && half*dots>6 && !L.swimmer && !L.serpentine && k.rig.legs.length) {
        // Use the same joint positions as the mesh so even a bending
        // neck or a bobbing head keeps the right cast on the grass.
        const joints=k.outline??=new Float32Array(9+3*k.rig.legs.length);
        const put=(part:number,index:number)=>{
          const m=this.sole.elements; writeMatrix(m,0,J,part);
          joints[index]=m[12];joints[index+1]=m[13];joints[index+2]=m[14];
        };
        put(0,0);put(k.rig.neck[0]??0,3);put(k.rig.head>=0?k.rig.head:0,6);
        for(let i=0;i<k.rig.legs.length;i++)put(k.rig.legs[i].upper,9+3*i);
      }
      if ((dots > 55 || !!k.outline) && k.rig.legs.length) {
        // Save the sole positions while these joint matrices still belong
        // to this animal. Its neighbour can borrow the rig on the next pass.
        const feet = k.feet ??= new Float32Array(k.rig.legs.length * 3);
        let next = 0;
        for (const leg of k.rig.legs) {
          const i = leg.foot >= 0 ? leg.foot : leg.lower, M = this.sole.elements;
          writeMatrix(M,0,J,i);
          const base = k.rig.parts[i].at, x = leg.sole[0] - base[0], y = leg.sole[1] - base[1], z = leg.sole[2] - base[2];
          for (let j = 0; j < 3; j++) feet[next++] = M[j]*x + M[j+4]*y + M[j+8]*z + M[j+12];
        }
      }
      if (!held && dots>55 && !star && c.dt<.25) this.footfalls(k,w);
      if(c.observing!==undefined&&dots>12&&(a.species==='dragon'||a.species==='unicorn'||a.species==='phoenix')){
        const lights=this.legends??=new MythLight(this.scene);
        const joint=a.species==='phoenix'?k.rig.tail[0]:k.rig.head;
        writeMatrix(this.sole.elements,0,J,joint);
        if(a.species==='dragon')lights.flame(this.sole,c.observing);
        else if(a.species==='unicorn')lights.starlight(this.sole,c.observing,k.rig.variant.young);
        else lights.sparks(this.sole,c.observing);
      }
      if(a.species==='anglerfish'&&a.sex==='f'&&dots>22){
        writeMatrix(this.sole.elements,0,J,k.rig.byName.get('beacon')!);
        (this.lanterns??=new Lanterns(this.scene)).show(this.sole,k.scale*(.876+.063*Math.sin(c.t*3.1)));
      }
      if (k.wake > 0 && !held) this.wake(k,w,star);
      if (!held && !star && c.act === 'drink' && a.plan === 'drink' && dots > 32) this.sip(k,w,J);
      if(c.twig&&a.gather&&dots>17&&k.rig.head>=0){
        const r=k.rig,h=r.head,at=r.parts[h].at;
        writeMatrix(this.sole.elements,0,J,h);
        const tip=this.catchAt.set(r.muzzle[0]-at[0],r.muzzle[1]-at[1]-.019,0).applyMatrix4(this.sole);
        const home=a.gather.stage==='weave'?sim.d.byId.building(a.gather.lodge):undefined;
        (this.bites??=new Mouthfuls(this.scene)).sticks(tip,k.heading,r.spec.len*k.scale,sim.state.tick-1+alpha,c.twig,home,w);
      }
      if(c.river&&k.rig.plan.bottomWalker&&dots>38&&!held&&c.dt<1&&k.rig.head>=0){
        const r=k.rig,head=r.parts[r.head].at,[x,y,z]=k.rig.plan.bottomWalker;
        const {t}=c.river,was=t-c.dt*TICKS_PER_SEC,len=r.spec.len*k.scale;
        // Follow the raised nostrils on either side of the muzzle.
        // Bubbles originate below water and spray can only rise above it.
        writeMatrix(this.sole.elements,0,J,r.head);
        for(const side of [-1,1]){
          const nose=this.catchAt.set(x-head[0],y-head[1],side*z).applyMatrix4(this.sole);
          if(!waterAt(w,nose.x,nose.z))continue;
          const top=groundY(w,nose.x,nose.z)-POND_SURFACE;
          if(t>78&&t<95&&Math.floor(t/3)!==Math.floor(was/3)){
            this.splashes.air(nose.x,nose.y,nose.z,top,len);
          }
          if(t>=97&&was<97&&nose.y>top-.012){
            this.splashes.snort(nose.x,nose.y,nose.z,top,k.heading,len,side);
            this.splashes.trail(nose.x,top,nose.z,.273*len,k.heading,true);
          }
        }
      }
      if(c.shell&&dots>38&&!held&&c.dt<1){
        const {t}=c.shell,was=t-c.dt*TICKS_PER_SEC;
        if(t>30&&t<71&&Math.floor(t/4)!==Math.floor(was/4)){
          writeMatrix(this.sole.elements,0,J,0);
          const side=Math.sin(Math.floor(t/4)*5.21);
          const p=this.catchAt.set(.132-.008*(t-30),.123,.105*side).applyMatrix4(this.sole);
          this.splashes.air(p.x,p.y,p.z,groundY(w,k.x,k.z)+k.depth,k.rig.spec.len*k.scale);
        }
      }
      if(c.pondMeal&&dots>29&&k.rig.head>=0){
        const {t,grip,throat,swallow}=c.pondMeal;
        const r=k.rig,h=r.head,at=r.parts[h].at,len=r.spec.len*k.scale;
        writeMatrix(this.sole.elements,0,J,h);
        const inward=(1-.63*throat)*.93;
        const bill=this.catchAt.set((r.muzzle[0]-at[0])*inward,(r.muzzle[1]-at[1])*inward-.009,0).applyMatrix4(this.sole);
        if(grip>.01){
          if(a.species==='hooded_merganser')
            (this.minnows??=new FishingPool(this.scene)).carry(bill,k.heading,len,t,grip,throat);
          else if(a.species!=='ruddy_duck')
            (this.bites??=new Mouthfuls(this.scene)).reeds(bill,k.heading,len,t,grip);
        }
        if(!held&&c.dt<1&&swallow>.235&&Math.floor(t)!==Math.floor(t-c.dt*TICKS_PER_SEC)){
          const tip=bill.set(r.muzzle[0]-at[0],r.muzzle[1]-at[1]-.028,0).applyMatrix4(this.sole);
          this.splashes.billDrop(tip.x,tip.y,tip.z,groundY(w,tip.x,tip.z)-POND_SURFACE,k.heading,len);
        }
      }
      if(c.pondMeal&&!held&&dots>23&&c.dt<1){
        const {reach,under,t}=c.pondMeal,was=t-c.dt*TICKS_PER_SEC;
        if(reach>.45&&under<.23)this.sip(k,w,J);
        if(c.pondMeal.meal==='dive'&&under>.38&&Math.floor(t/5)!==Math.floor(was/5))
          this.splashes.fizz(k.x,groundY(w,k.x,k.z)-POND_SURFACE-.082,k.z);
        if(c.pondMeal.meal==='dive'&&t>=51&&was<51)
          this.splashes.burst(k.x,groundY(w,k.x,k.z)-POND_SURFACE,k.z,k.rig.spec.len*k.scale*.41);
      }
      if(c.hunt&&dots>22){
        const M=this.sole.elements;
        writeMatrix(M,0,J,0);
        const [mx,my]=k.rig.muzzle;
        this.splashes.archer(c.hunt,M[12]+M[0]*mx+M[4]*my,M[13]+M[1]*mx+M[5]*my,M[14]+M[2]*mx+M[6]*my,
          a.tx,groundY(w,a.tx,a.ty)+k.depth,a.ty);
      }
      if(c.bite&&dots>46&&k.rig.head>=0){
        // Follow the actual head joint as the neck bends. Keep the leaves
        // at the muzzle and part only the ones in front of the face.
        const r=k.rig, at=r.parts[r.head].at;
        writeMatrix(this.sole.elements,0,J,r.head);
        const dx=r.muzzle[0]-at[0],dy=r.muzzle[1]-at[1];
        const point=this.catchAt.set(dx*.33,dy*.33,0).applyMatrix4(this.sole);
        (k.brow??=new THREE.Vector4()).set(point.x,point.y,point.z,
          clamp(Math.hypot(dx,dy)*k.scale*.69,.11,.46));
      }
      if(c.meal&&(plant?c.meal.left<53:c.meal.grip>0)&&c.meal.swallow<1&&dots>46&&k.rig.head>=0){
        const {rig:r}=k,hand=r.plan.eat==='hold'&&!!r.plan.hand;
        const trunk=r.plan.eat==='trunk'&&r.trunk.length;
        const i=trunk?r.trunk[r.trunk.length-1]:r.head;
        const at=r.parts[i].at,box=r.geo[i].boundingBox!;
        writeMatrix(this.sole.elements,0,J,i);
        const into=1-.21*c.meal.swallow;
        const dx=trunk?(box.min.x+box.max.x)*.5:(r.muzzle[0]-at[0])*into;
        const dy=trunk?box.min.y:(r.muzzle[1]-at[1])*into-(hand?.008:0)*r.spec.len;
        const tip=this.catchAt.set(dx,dy,0).applyMatrix4(this.sole);
        const bites=this.bites??=new Mouthfuls(this.scene);
        if(plant&&hand){
          // Some species have separate wrist joints. Others have the
          // palm built into the forearm. Follow both hands either way.
          this.handful.set(0,0,0);
          let count=0;
          for(const l of r.legs)if(l.front){
            const i=l.foot<0?l.lower:l.foot,o=r.parts[i].at;
            writeMatrix(this.sole.elements,0,J,i);
            this.wrist.set(l.ankle[0]-o[0]+.43*l.toe,l.ankle[1]-o[1],l.ankle[2]-o[2]);
            this.handful.add(this.wrist.applyMatrix4(this.sole));
            count++;
          }
          if(!count)for(const l of limbsOf(r))if(l.front&&l.foot>=0){
            writeMatrix(this.sole.elements,0,J,l.foot);
            const p=r.plan.palm;
            this.handful.add(this.wrist.set(p?.[0]??0,p?.[1]??-l.tip,(p?.[2]??0)*l.side).applyMatrix4(this.sole));
            count++;
          }
          if(count)tip.lerp(this.handful.multiplyScalar(1/count),clamp((c.meal.left-12)/9,0,1));
        }
        if(plant)bites.fruit(w,plant,a.tx,a.ty,c.meal,tip,k.heading,r.spec.len*k.scale,hand);
        else bites.show(a.species,c.meal,tip,k.heading,r.spec.len*k.scale,hand);
      }
      if(c.pursuit&&a.lure&&a.invitedTo&&dots>19&&k.rig.head>=0){
        const b=sim.d.byId.building(a.invitedTo);
        if(b){
          const r=k.rig,at=r.parts[r.head].at;
          writeMatrix(this.sole.elements,0,J,r.head);
          const tip=this.catchAt.set(r.muzzle[0]-at[0],r.muzzle[1]-at[1],0).applyMatrix4(this.sole);
          (this.lures??=new Lures(this.scene)).show(w,b,a.lure.course,c.pursuit,k.x,k.z,r.spec.len*k.scale,tip);
        }
      }
      if(c.fishing&&!star&&dots>29&&waterAt(w,a.tx,a.ty)){
        const {t,bird,held:grasp}=c.fishing,r=k.rig,at=r.parts[r.head].at;
        const reach=r.muzzle[0]-at[0],depth=r.muzzle[1]-at[1];
        writeMatrix(this.sole.elements,0,J,r.head);
        // Close the bill around the fish, then pull it towards the throat.
        const bite=(bird?.093:.06)+.31*c.fishing.gulp;
        const tip=this.catchAt.set(reach*(1-bite),depth*(1-bite)-(bird?.003:.012)*r.spec.len,0).applyMatrix4(this.sole);
        const surface=groundY(w,a.tx,a.ty)-POND_SURFACE,len=r.spec.len*k.scale;
        (this.minnows??=new FishingPool(this.scene)).show(c.fishing,a.tx,surface,a.ty,k.heading,len,tip);
        if(!held&&c.dt<1){
          if(t>29&&grasp<.6)this.sip(k,w,J);
          if(t>=59&&t-c.dt*TICKS_PER_SEC<59){
            this.splashes.burst(lerp(tip.x,a.tx,.39),surface,lerp(tip.z,a.ty,.39),len*(bird?.34:.49),.52);
          }
        }
      }
    }
    for (const [id,k] of this.actors) if (k.seen !== this.frame) { k.skin?.dispose(); this.actors.delete(id); }
    this.currents?.flush(sim,this.waterFeatures?.sim===sim?this.waterFeatures.jets:[],st.tick-1+alpha,dots,cull);
    for (const b of this.batches.values()) b.flush(); this.bites?.flush();this.minnows?.flush();this.lures?.flush(); this.splashes.step(held ? 0 : dt);
    this.tracks?.step(w,this.relief,held?0:dt,dots);
  }

  /** The dark patch each animal stands on: deeper where its coat is close to the colour of the ground, fainter the higher it floats, and none under one that is afloat in a pond.
   *  `lamp` says the lamp throws shadows of its own. `close` is the wildlife camera, where each foot gets a firm line of shade that shows past the hoof. */
  ground(out: Blobs, dark: number, w: World, lamp = false, close = false): void {
    for (const k of this.actors.values()) {
      const L = k.rig.plan; if (k.away) continue; if (k.cue.act === 'swim' && !L.swimmer) continue; const up = L.swimmer || k.cue.act === 'fly' || k.cue.act === 'perch' || k.a.aloft || k.cue.ledge || k.cue.branch ? Math.max(0, k.floor - k.ground) : 0, long = k.rig.spec.len * k.scale * 0.42, wide = Math.max(k.rig.halfW * 1.5, k.rig.spec.len * 0.13) * k.scale;
      if (k.sink > 0.05) continue; const body = bodyPatch(dark, long, k.rig.light, groundLight(w, k.x, k.z), lamp && !L.swimmer), alike = body.alike;
      const ledge=k.a.ledge,pose=k.cue.ledge;
      if(ledge&&pose&&pose.across>.79){
        // The rock or cave hides the ordinary ground shadow. Give
        // each animal its own contact patch on the receiving surface.
        const cover=clamp((pose.across-.79)*5,0,1);
        const shade=(.37+.22*pose.rest)*cover;
        const top=groundY(w,ledge.x,ledge.y)+ledge.top;
        out.add(k.x,top,k.z,k.heading,Math.min(ledge.cave?.789:.526,long*1.25),
          Math.min(ledge.cave?.55:.322,wide*1.25),shade);
        if(pose.across===1)continue;
      }
      if (k.spine && this.dots > 90) {
        // A single oval cuts across a coil and misses most of a moving tail.
        const curve = k.spine, scale = k.scale;
        for (let i = 1; i < k.rig.parts.length; i++) {
          const p = k.rig.parts[i], u = i * 3, v = p.parent * 3;
          const x = curve[u], y = curve[u + 1], z = curve[u + 2];
          const floor = soilY(w, x, z, this.relief);
          if (y - floor > scale * (p.at[1] + .25)) continue;
          const dx = x - curve[v], dz = z - curve[v + 2];
          const slope = (y - curve[v + 1]) / Math.max(.01, Math.hypot(dx, dz));
          out.add(x, floor, z, Math.atan2(dz, dx), scale * 1.16, scale * (.37 + p.at[1]), dark * .76, slope);
        }
        continue;
      }
      const fins=k.cue.footing?.flippers;
      if(k.beach&&fins&&this.dots>55){
        // Even when the chest is upright, the wrist and the end of
        // each webbed flipper press a broad oval into the sand.
        for(let i=0;i<24;i+=6){
          if(!Number.isFinite(fins[i]))continue;
          const dx=fins[i]-fins[i+3],dz=fins[i+2]-fins[i+5];
          const x=fins[i]-dx*.18,z=fins[i+2]-dz*.18;
          if(waterAt(w,x,z))continue;
          const floor=soilY(w,x,z,this.relief);
          const r=clamp(.647*Math.hypot(dx,dz),.043,.177);
          const load=clamp(1-(fins[i+1]-floor)/(r*.865),0,1);
          if(load<.07)continue;
          const angle=Math.atan2(dz,dx),a=r*Math.cos(angle),b=r*Math.sin(angle);
          const slope=(soilY(w,x+a,z+b,this.relief)-soilY(w,x-a,z-b,this.relief))/(2*r);
          const bank=(soilY(w,x-b,z+a,this.relief)-soilY(w,x+b,z-a,this.relief))/(2*r);
          out.add(x,floor,z,angle,r*1.27,r*.754,body.feet*load*.644+(close?FIRM:0),slope,bank);
        }
      }
      const wader = k.rig.wings.length > 0 && k.rig.legs.length === 2;
      if(!lamp&&this.shade&&k.outline&&k.feet&&long*this.dots>7&&up<.1&&!k.cue.bath){
        const sun=this.shade.mood.uSunward.value;
        castAnimal(out,w,this.relief,k,k.outline,k.feet,long,wide,wader,-sun.x/sun.y,-sun.z/sun.y);
      }
      if (k.feet && this.dots > 55) {
        let next = 0;
        for (const leg of k.rig.legs) {
          const x = k.feet[next++], y = k.feet[next++], z = k.feet[next++], floor = soilY(w,x,z,this.relief);
          const r = Math.max(.043,(leg.toe + leg.heel)*k.scale*1.21);
          const contact = Math.min(1, 1 - (y - floor)/(r * 1.24));
          // Seen from low down the patch is a sliver that the hoof covers. There it is wider, firm to nearly half way out, and
          // slid a little to the side the lamp's shadow falls on, so that it joins the foot to its shadow.
          if (contact > .04 && close) out.add(x + r*.21, floor, z + r*.13, k.heading, r*(wader?1.2:1.56), r*(wader?.6:1.3), (wader?.5:.68)*contact*body.feet + FIRM, k.slope, k.bank);
          else if (contact > .04) out.add(x, floor, z, k.heading, r*(wader?.92:1.16), r*(wader?.414:.86), (wader?.43:.62)*contact*body.feet, k.slope, k.bank);
        }
      }
      out.add(k.x, k.ground, k.z, k.heading, long * body.size + 0.03 + 0.05 * alike, wide * body.size + 0.03 + 0.06 * alike, body.dark * (wader?.76:1) * (1 - 0.6 * Math.min(1, up / (wader ? .58 : k.depth))), k.slope, k.bank);
    }
  }
  /** A first sighting: no easing, straight into its present act. */
  private join(a: Animal, grown: number, young: boolean): Actor {
    const rig = rigOf(a.species, a.sex === 'm', young);
    return new Actor(a, rig, this.batchesFor(a.species, rig), grown);
  }
  private turn = 0;
  /** While the camera rests, shape the animals that live in other parts of the zoo, one at a time with a pause between, so that they
   *  are there when it moves on. Otherwise a zoo with many species stutters at every exhibit it comes to. */
  prepare(sim: Sim, nearby?: (x:number,y:number)=>boolean): void {
    if (!nearby&&++this.turn % AHEAD) return;
    for (const a of sim.state.animals) {
      if(nearby&&!nearby(a.x,a.y))continue;
      const male = a.sex === 'm', young = this.age(sim, a) / (SPECIES[a.species]?.maturity || 1) < 0.6;
      if (!drawnYet(a.species, male, young)) { rigOf(a.species, male, young); return; }
    }
  }
  private batchesFor(s: SpeciesId, rig: Rig): Batch[] {
    return rig.keys.map((k,i)=>{
      const id = s + '|' + k;
      let b = this.batches.get(id);
      if (!b) {
        const material = (s === 'moon_jelly'||s==='spotted_jelly') && i === 0 ? this.bell : this.mat;
        this.batches.set(id,b = new Batch(this.scene,rig.geo[i],material));
      }
      return b;
    });
  }

  /** Follow the moving muzzle (or trunk). On a scalloped shoreline the
   * animal stands on a legal tile, but the rendered edge may be further in. */
  private sip(k: Actor, w: World, J: Joints) {
    const { a, rig:r, cue:c } = k, rate = 1.44;
    if(c.shower?.spray && c.p.trunk< -2.42 && c.dt<1){
      const i=r.trunk[r.trunk.length-1], at=r.parts[i].at;
      const M=this.sole.elements;
      writeMatrix(M,0,J,i);
      // The authored last ring of both elephants' trunks, relative to
      // the final joint. This location follows the head's full rotation.
      const dx=2.624-at[0],dy=.435-at[1];
      const density=88*c.shower.spray, amount=Math.floor(c.t*density)-Math.floor((c.t-c.dt)*density);
      const x=M[0]*dx+M[4]*dy+M[12],y=M[1]*dx+M[5]*dy+M[13],z=M[2]*dx+M[6]*dy+M[14];
      this.splashes.shower(x,y,z,k.x,k.floor+2.98*k.scale,k.z,r.spec.len*k.scale,amount,c.dt);
      return;
    }
    if (Math.floor(c.t*rate) === Math.floor((c.t-c.dt)*rate) || !waterAt(w,a.tx,a.ty)) return;
    if (Math.abs(angDiff(k.heading,Math.atan2(a.ty-k.z,a.tx-k.x))) > .45) return;
    const trunk = r.plan.drink === 'trunk' && r.trunk.length > 0;
    const i = trunk ? r.trunk[r.trunk.length-1] : r.head;
    if (i < 0 || (trunk && c.p.curl < -.46)) return;
    const M = this.sole.elements, at = r.parts[i].at, bounds = r.geo[i].boundingBox!;
    writeMatrix(M,0,J,i);
    const dx = trunk ? (bounds.min.x+bounds.max.x)*.5 : r.muzzle[0]-at[0];
    const dy = trunk ? bounds.min.y : r.muzzle[1]-at[1];
    const high = M[1]*dx + M[5]*dy + M[13] - groundY(w,a.tx,a.ty);
    const length = r.spec.len*k.scale;
    if (high > .075 + length*(trunk ? .19 : .12)) return;   // lifting to swallow
    const x = M[0]*dx + M[4]*dy + M[12], z = M[2]*dx + M[6]*dy + M[14];
    for (let n=0; n<=8; n++) {
      const px=lerp(x,a.tx,n/8), pz=lerp(z,a.ty,n/8);
      if (!waterAt(w,px,pz) || (this.relief && waterness(this.relief,px,pz)<.61)) continue;
      this.splashes.trail(px,groundY(w,px,pz)-POND_SURFACE,pz,clamp(length*.19,.13,.29),k.heading,true);
      break;
    }
  }

  /** Read animated foot positions after inverse kinematics, before the
   * next member of the herd borrows the joint matrices. */
  private footfalls(k:Actor,w:World) {
    const {cue:c,feet,rig:r}=k;
    if(c.shore && c.shore.wet>.05) k.wetFeet=1;
    else if(k.wetFeet)k.wetFeet=Math.max(0,k.wetFeet-c.dt*.282);
    if((c.river?.under??0)>.15)return;
    if(!c.footing || c.mv<.18 || c.p.limp>.86 || c.rides || k.y>.025 || k.room)return;
    if(k.beach){
      this.flipperPrints(k,w,c.footing);
      return;
    }
    if(!feet)return;
    for(let i=0;i<r.legs.length;i++) {
      if(!c.footing.landed[i])continue;
      const leg=r.legs[i], x=feet[i*3],z=feet[i*3+2];
      const length=(leg.toe+leg.heel)*k.scale;
      if(length*this.dots<3.1)continue;
      if(waterAt(w,x,z) || c.shore && this.relief && waterness(this.relief,x,z)>.57) {
        const level=groundY(w,x,z)-POND_SURFACE;
        if(!this.relief || soilY(w,x,z,this.relief)<level-.008) {
          k.wetFeet=1;
          this.splashes.foot(x,level,z,length,k.heading,c.speed*k.scale);
        }
      } else if(this.dots>65) {
        (this.tracks??=new Tracks(this.scene)).stamp(w,this.relief,k.a.species,r,x,z,k.heading,length,k.wetFeet??0);
      }
    }
  }
  /** A wet flipper leaves one fan-shaped print on touchdown. True seals
   * and walruses can leave a broader, shorter-lived trail between them. */
  private flipperPrints(k:Actor,w:World,f:Footing) {
    const {cue:c,rig:r}=k,haul=r.plan.swimmer?.haul;
    const wet=k.wetFeet??0;
    if(!haul)return;
    if(c.dry>.693 && haul!=='lion'&&haul!=='fur'){
      const span=r.halfW*k.scale*.864;
      k.drag=(k.drag??0)+c.speed*k.scale*c.dt;
      if(k.drag>=span){
        k.drag%=span;
        const x=k.x-span*Math.cos(k.heading),z=k.z-span*Math.sin(k.heading);
        if(!waterAt(w,x,z)) (this.tracks??=new Tracks(this.scene))
          .stamp(w,this.relief,k.a.species,r,x,z,k.heading,span*1.42,wet,true);
      }
    }else k.drag=0;
    const p=f.flippers;
    if(!p)return;
    for(let i=0;i<4;i++){
      if(!f.landed[i])continue;
      const o=i*6,x=p[o],z=p[o+2],dx=x-p[o+3],dz=z-p[o+5];
      if(!Number.isFinite(x))continue;
      const span=Math.hypot(dx,dz),angle=Math.atan2(dz,dx);
      if(span*this.dots<4)continue;
      if(waterAt(w,x,z)||this.relief&&waterness(this.relief,x,z)>.55){
        const y=groundY(w,x,z)-POND_SURFACE;
        if(soilY(w,x,z,this.relief)<y-.004){
          this.splashes.foot(x,y,z,span*.77,angle,c.speed*k.scale);
        }
      }else{
        (this.tracks??=new Tracks(this.scene)).stamp(w,this.relief,k.a.species,r,x-.276*dx,z-.276*dz,
          angle,span*.927,wet);
      }
    }
  }
  /** Emit from the surface contact, at intervals of distance travelled.
   * A stationary or submerged animal leaves the last wave to die away. */
  private wake(k: Actor, w: World, star?: Turn) {
    const {cue:c, rig:r, feet} = k, tank = !!r.plan.swimmer && !k.beach;
    if ((c.river?.under??0)>.19 || (c.dive ?? 0) > .35 || (c.porpoise?.air??0)>.28) { k.wake=0; return; }
    if (tank ? c.air < .5 || c.over > .02 || c.dry > .05 :
      c.act === 'fly' || c.act === 'perch' || !waterAt(w,k.x,k.z)) {
      k.wake=0;
      return;
    }

    const wading = !tank && c.act!=='swim' && !!feet?.length;
    // With close foot contact each impact has its own ring. Keep the
    // cheaper distance-based wake for the far view and low crawlers.
    if (wading && c.footing) { k.wake=0; return; }
    const long = Math.min(2,r.spec.len*k.scale);
    const interval = wading ? .1+.125*long : .105+.094*long;
    if (k.wake < interval) return;
    k.wake %= interval;
    let x=k.x, z=k.z;
    if (wading) {
      let foot=0;
      for (let i=3; i<feet.length; i+=3) if (feet[i+1]<feet[foot+1]) foot=i;
      x=feet[foot]; z=feet[foot+2];
      if (!waterAt(w,x,z)) return;
    }
    if (!tank && this.relief && waterness(this.relief,x,z)<.64) return;
    const level = star ? star.water : groundY(w,x,z)+(tank ? k.depth : -POND_SURFACE);
    let span = wading ? .132+.158*long : .173+.246*long;
    // A tank is raised above the walk, so trim crests near its glass.
    if (tank && !star && this.relief) {
      const pond = this.relief.tank, ix=Math.floor(x), iz=Math.floor(z);
      const at = iz*w.w+ix;
      if (!pond[at]) return;
      if (ix===0 || !pond[at-1]) span=Math.min(span,(x-ix)*.75);
      if (iz===0 || !pond[at-w.w]) span=Math.min(span,(z-iz)*.75);
      if (ix+1===w.w || !pond[at+1]) span=Math.min(span,(ix+1-x)*.75);
      if (iz+1===w.h || !pond[at+w.w]) span=Math.min(span,(iz+1-z)*.75);
    }
    if (span*this.dots>7) this.splashes.trail(x,level,z,span,k.heading,wading);
  }

  /** Place, pace and mood for this frame. */
  private move(k: Actor, a: Animal, sim: Sim, w: World, alpha: number, time: number, dt: number, held: boolean, grown: number): void {
    const c = k.cue, r = k.rig, jump = Math.abs(a.x - a.px) + Math.abs(a.y - a.py) > 2;
    let x = jump ? a.x : lerp(a.px, a.x, alpha), z = jump ? a.y : lerp(a.py, a.y, alpha), head = a.heading; const y = jump ? a.z : lerp(a.pz, a.z, alpha), star = this.cast.get(a.id);
    c.display=a.act==='show' && sim.d ? performancePose(sim,a,alpha) : undefined;
    if (star) {      // the same round, in the pool in front of the seats
      const c0=Math.cos(star.turn),s0=Math.sin(star.turn),{ring}=star;
      const rate=.069,angle=c.display?c.display.travel*rate+c.display.place*2*Math.PI:Math.atan2(z-star.cy,x-star.cx);
      const lap=swimCircuit(angle,rate,c.display?.flight);
      const lx=ring.x+lap.x*ring.rx,lz=ring.z+lap.z*ring.rz,dx=lap.dx*ring.rx,dz=lap.dz*ring.rz;
      if(c.display?.flight&&c.display.pitch!==undefined)c.display.pitch=Math.atan(Math.tan(c.display.pitch)*1.52);
      x = star.x + lx * c0 + lz * s0; z = star.z - lx * s0 + lz * c0; head = Math.atan2(-dx * s0 + dz * c0, dx * c0 + dz * s0);
    }
    const lots = !star && !r.plan.swimmer && sim.d?.buildingAt;
    const roof = lots && lots[Math.floor(z) * w.w + Math.floor(x)];
    const home = roof ? sim.d.byId.building(roof) : undefined, spring = home?.def === 'hot_spring' ? home : undefined;
    // A giraffe's head reaches the door before its feet. Start dipping on
    // approach and remember that same lintel until the shoulders are out.
    const giraffe = a.species === 'giraffe';
    const door = giraffe && !home && lots && (a.act === 'walk' || a.act === 'run') &&
      (k.room?.id || (a.plan === 'shelter' && lots[Math.floor(a.ty) * w.w + Math.floor(a.tx)]));
    const house = home ?? (door ? sim.d.byId.building(door) : undefined), H = house && BUILDINGS[house.def];
    const lastRoom=k.room;
    let snug = 1;
    c.lowRoof = 0;
    if (house && H && (H.shelter === 'great' || H.shelter === 'heated')) {
      const [fw, fd] = footprint(H, house.rot), cx = house.x + fw / 2, cz = house.y + fd / 2;
      const depth = Math.min(x - house.x, house.x + fw - x, z - house.y, house.y + fd - z);
      const f = clamp(depth / .6, 0, 1);
      const across = fw / Math.max(Math.abs(Math.cos(head)), .001), along = fd / Math.max(Math.abs(Math.sin(head)), .001);
      snug = lerp(1, Math.min(1, .74 * Math.min(across, along) / drawnLength(a.species)), f);
      const [bx, bz] = DIRS[house.rot];  // back wall
      const atDoor = (cx - x) * bx + (cz - z) * bz >= H.d / 2 && Math.abs((cx - x) * bz - (cz - z) * bx) <= H.w / 2;
      const amount = giraffe && (home || atDoor) ? clamp((depth + 1) / .7, 0, 1) : 0;
      // Folded knees extend forwards and the brush of the tail lies flat
      // behind. Keep the sleeping lanes, centred along the cabin's depth.
      if (giraffe && home && (a.act === 'sleep' || a.sedated > sim.state.tick)) {
        x = bx ? cx + bx * .1 : lerp(x, cx, .65);
        z = bz ? cz + bz * .1 : lerp(z, cz, .65);
      } else {
        x += (cx - x) * .7 * f;
        z += (cz - z) * .7 * f;
      }
      if (amount > 0) {
        const room = k.room ??= { id: 0, amount: 0, ceiling: 0, box: new THREE.Box3() };
        room.id = house.id; room.amount = c.lowRoof = amount;
        // Allow for the ears and tail of the authored skin below the
        // eaves in models-toys.ts. The skylight and domes add no headroom.
        room.ceiling = H.shelter === 'heated' ? .8 : 1.72;
      } else k.room = undefined;
    } else k.room = undefined;
    // A giraffe leads with its head. Dip before the first beam reaches
    // its shoulders and lift the neck gradually once the body is clear.
    const span = giraffe && !star && !k.room && sim.d?.byId.exhibit(a.exhibit)?.aviary;
    if (span && span.raised) {
      const east = span.to - span.from < w.w;
      const side = east ? z - Math.floor(span.from / w.w) - .5 : x - span.from % w.w - .5;
      const lead = .78 * (east ? Math.sin(head) : Math.cos(head));
      const gap = Math.max(0, Math.min(side, side + lead), -Math.max(side, side + lead));
      const duck = clamp((1.47 - gap) / .7, 0, 1);
      if (duck > 0) {
        const room = k.room = lastRoom ?? { id: 0, amount: 0, ceiling: 0, box: new THREE.Box3() };
        room.id = 0;
        room.amount = c.lowRoof = duck;
        room.ceiling = CANOPY_RISE - .18;
      }
    }
    const top = star ? star.water : groundY(w, x, z) + k.depth;
    // A pool may be painted under a resting animal or come from an
    // older save with an idle swimmer. Long-legged waders keep walking.
    const afloat=a.act==='swim'||(a.act==='idle'&&SPECIES[a.species]?.water==='swim'&&!a.aloft&&waterAt(w,x,z));
    const gone = Math.sqrt((x - k.x) ** 2 + (z - k.z) ** 2), carried = gone > 1.5, step = Math.max(1e-4, dt);
    let act: Cue['act'] = a.sedated > sim.state.tick ? 'sleep' : a.aloft ? highAct(a) : afloat ? 'swim' : a.act;
    const full = drawnLength(a.species); k.scale = (full / r.spec.len) * build(r.spec, grown, c.male) * k.size * fromAfar(full, this.dots);
    if(a.raft){
      // As the pair come into reach use their true sizes even from
      // above the park. The clasp depends on both shoulder positions.
      const close=a.act==='social'?1:clamp(1-Math.hypot(a.x-a.tx,a.y-a.ty)/.76,0,1);
      k.scale/=1+close*(fromAfar(full,this.dots)-1);
    }
    if(ALLOGROOM.has(a.species)){
      // The same for two that groom. Drawn larger than their ground they would sit inside each other.
      k.pair=(k.pair??0)+((a.groomWith&&(act==='groom'||act==='sit')?1:0)-(k.pair??0))*(c.dt===Infinity?1:1-Math.exp(-dt*2.4));
      k.scale/=1+k.pair*(fromAfar(full,this.dots)-1);
    }
    if (k.high) { k.high.near += ((a.aloft ? 1 : 0) - k.high.near) * (c.dt === Infinity ? 1 : 1 - Math.exp(-dt * 3)); k.scale /= 1 + (Math.max(1, fromAfar(full, this.dots) / 1.08) - 1) * k.high.near; }      // up on a rope there is no room to be drawn any larger
    k.scale *= snug; if (star) k.scale *= Math.min(1, 1 / (full * fromAfar(full, this.dots)));
    const turn = angDiff(k.heading, head), old = k.heading;
    k.heading += carried || c.dt === Infinity || star&&c.display ? turn : turn * (1 - Math.exp(-dt * (act === 'pace' || act === 'fly' ? 13 : act === 'run' ? 9 : 6)));
    const S = r.plan.swimmer;
    k.beach=!!(S&&!star&&pinniped(a.species)&&sim.d?.byId.exhibit(a.exhibit)?.tank===false);
    c.porpoise=diveAt(a,sim.state.tick-1+alpha);
    c.shore=undefined;
    c.river=r.plan.bottomWalker?riverAt(a,sim.state.tick-1+alpha):undefined;
    if (k.beach || (!S && !star && !r.plan.serpentine && !spring && !a.aloft &&
        !a.ledge && y < .05 && act!=='fly' && act!=='perch' && !c.porpoise)) {
      const support=k.support;
      support.sample(w,this.relief,x,z,k.heading,r,k.scale,k.beach,c.river);
      if (support.inWater) c.shore=support;
      // An animal can straddle the painted boundary. It starts walking
      // when it finds purchase, even before it reaches the first dry tile.
      if (!S && act==='swim' && support.stroke<.48) act = c.mv>.24 || gone>.001 ? 'walk':'idle';
    }
    c.scent=act==='rear'&&a.plan!=='toy'&&BEARS.has(a.species)?
      Math.max(0,(sim.state.tick-1+alpha+SCENT_TICKS-a.actUntil)/TICKS_PER_SEC):undefined;
    c.howl=act==='roar'&&a.plan==='chorus'?Math.max(0,(sim.state.tick-1+alpha+HOWL_TICKS-a.actUntil)/TICKS_PER_SEC):undefined;
    c.ledge=a.ledge?.start&&a.plan==='perch'?ledgeAt(a.ledge,sim.state.tick-1+alpha):undefined;
    const tending=a.groomWith?tendingAt(a,sim.state.tick-1+alpha):undefined,companion=tending&&sim.d.byId.animal(a.groomWith!);
    if(tending&&companion?.groomWith===a.id){
      const age=clamp(this.age(sim,companion)/SPECIES[a.species].maturity,0,1),lord=companion.sex==='m';
      const size=(this.actors.get(companion.id)?.scale??k.scale*groomingFrame(lord,age,a.species)/groomingFrame(c.male,grown,a.species))/k.scale;
      const dx=companion.x-x,dz=companion.y-z,far=Math.hypot(dx,dz)/k.scale,rise=(groundY(w,companion.x,companion.y)-groundY(w,x,z))/k.scale;
      c.tend={...tending,...coat(far,angDiff(k.heading,Math.atan2(dz,dx)),angDiff(k.heading,companion.heading),size*(a.species==='tufted_capuchin'?.81:1),a.species==='hamadryas_baboon'&&lord&&age>=.6,rise)};
    }else c.tend=undefined;
    c.pursuit=a.lure&&a.plan==='toy'?chaseAt(a.lure,sim.state.tick-1+alpha):undefined;
    c.fishing=act==='fish'?fishingAt(a,sim.state.tick-1+alpha):undefined;
    c.waterDrop=(c.fishing||act==='drink'&&a.plan==='drink')&&waterAt(w,a.tx,a.ty)?
      Math.min(r.spec.len*.1,POND_SURFACE/k.scale):undefined;
    c.shower=c.waterDrop===undefined?undefined:bathAt(a,sim.state.tick-1+alpha);
    if (act !== c.act) { c.act = act; c.style = hash2(a.id, a.actUntil, 7); }
    c.brooding = !!a.damOfYoung; c.peek = act === 'sit' && a.plan === 'peer' ? 1 : 0; c.bath = spring && act === 'enrich' ? 1 : 0; c.carry = a.plan === 'catch';
    if(a.plan==='branch'&&act==='sit'&&a.z>0){
      const left=a.actUntil-sim.state.tick+1-alpha;
      const u=clamp(Math.min((BRANCH_TICKS-left-12)/19,left/13),0,1);
      c.branch=u*u*(3-2*u);
      c.branchRadius=.065/.44*a.z/k.scale;
    }else c.branch=c.branchRadius=undefined;
    c.observing=act==='enrich'&&a.plan==='observe'?Math.max(0,Math.min(1,1+(sim.state.tick-1+alpha-a.actUntil)/WATCH_TICKS)):undefined;
    c.station=stationMotion(a,sim.state.tick-1+alpha);
    c.hunt=hunt(a,sim.state.tick-1+alpha);
    c.reefBite=reefMotion(a,sim.state.tick-1+alpha);
    c.ambush=ambushAt(a,sim.state.tick-1+alpha);
    if(octopod(a.species))c.jet=jetPhase(a,sim.state.tick-1+alpha);
    if(c.jet!==undefined&&sim.d?.propsAt&&this.dots>54){
      (c.reef??=new ReefContact()).at(sim,a.exhibit,x,z,y,k.heading,k.scale);
    }else c.reef=undefined;
    c.current=swimAt(a,sim.state.tick-1+alpha);
    c.raft=raftAt(a,sim.state.tick-1+alpha);
    c.shell=shellAt(a,sim.state.tick-1+alpha);
    c.urchin=!!c.shell&&sim.d.propsAt.get(Math.floor(a.ty)*w.w+Math.floor(a.tx))?.some(
      p=>p.x===a.tx&&p.y===a.ty&&p.def==='urchin_pool');
    const lastRub=c.wallow?.splash;
    c.wallow=act==='roll' && (a.plan==='wallow'||home?.def==='mud_wallow') ?
      wallowAt(a.actUntil-(sim.state.tick-1+alpha)):undefined;
    const lastDust=c.dust?.puff;
    c.dust=act==='roll'&&!c.wallow?dustAt(a.actUntil-(sim.state.tick-1+alpha),a.species,a.plan==='dust'):undefined;
    c.dig=act==='enrich'&&a.plan==='dig';
    c.paddle=a.species==='beaver';
    c.twig=a.gather?lodgeMotion(a,a.actUntil-sim.state.tick+1-alpha):undefined;
    c.pondMeal=act==='enrich'&&a.plan==='dabble'&&a.pond&&waterfowl(a.species)?
      {...dabbleAt(a.pond.meal,a.actUntil-sim.state.tick+1-alpha),line:r.float,depth:0}:undefined;
    c.carriedBySwan=a.brood?.rider&&a.plan==='brood'?onBack(a.brood,sim.state.tick-1+alpha):0;
    c.paddling=waterfowl(a.species)&&((c.shore?.stroke??0)>.36||!!c.pondMeal);
    c.displayTime=act==='court'&&a.displayWith?
      Math.max(0,(sim.state.tick-1+alpha+DUET_TICKS-a.actUntil)/TICKS_PER_SEC):undefined;
    c.greeting=undefined;c.licking=false;
    if(act==='social'&&a.familyWith&&a.plan==='family'&&SPECIES[a.species]){
      const kin=sim.d.byId.animal(a.familyWith);
      if(kin?.act==='social'&&kin.familyWith===a.id&&kin.species===a.species){
        const dx=kin.x-a.x,dz=kin.y-a.y,bearing=Math.atan2(dz,dx);
        if(Math.cos(k.heading-bearing)>.83&&Math.cos(kin.heading-bearing)<-.83){
          if(a.dam===kin.id)c.greeting=-1;
          else if(kin.dam===a.id){
            const age=clamp(this.age(sim,kin)/SPECIES[a.species].maturity,0,1);
            const cub=rigOf(a.species,kin.sex==='m',age<.6);
            const scale=full/cub.spec.len*build(cub.spec,age,kin.sex==='m')*(.96+.08*hash2(kin.id,3))*fromAfar(full,this.dots);
            c.licking=!!SPECIES[a.species].cat;
            const high=cub.muzzle[1]+cub.spec.len*(c.licking?.08:.047);
            c.greeting=Math.max(.01,(high*scale+groundY(w,kin.x,kin.y)-groundY(w,x,z))/k.scale);
          }
        }
      }
    }
    const toy = act === 'enrich' && !star ? activeToy(sim,a) : undefined;
    c.puzzle=a.species==='tufted_capuchin'&&toy==='puzzle_feeder'?puzzleStep(a.actUntil,sim.state.tick-1+alpha):undefined;
    c.forage = foraging(toy) ? toy : undefined;
    c.bite = act === 'eat' && a.plan === 'browse' ? leavesFor(sim, a)?.z || undefined : undefined;
    if (c.forage === 'browse_rack') {
      const upper = a.species === 'gerenuk' || k.scale * r.box.max.y > 1.07;
      const rise = groundY(w,a.tx,a.ty) - groundY(w,x,z);
      c.bite = Math.max(.12, (upper ? 1.163 : .552) + rise);
    }
    if (c.bite) c.bite /= k.scale;
    c.t = time + c.seed * 100; c.grown = grown; c.droop = a.sick ? 1 : 0;
    // A paused flight keeps the exact wing position, including on reload.
    c.hover=a.flight?.hover;
    c.circle=a.flight?.circle;
    if (a.flight) {
      const elapsed = Math.max(0, sim.state.tick - a.flight.start - 1 + alpha);
      c.crossing = Math.min(1, elapsed / Math.max(1, a.actUntil - a.flight.start));
      c.flightTime = elapsed / TICKS_PER_SEC;
    } else if (c.flightTime !== undefined && c.p.flight > .001 && !carried) {
      // Fold the wings from the final stroke. Switching to the idle clock
      // while they are still open would jump to a different beat on touchdown.
      c.crossing = 1;
    } else c.crossing = c.flightTime = undefined;
    const snap = c.dt === Infinity;
    if (S && SPECIES[a.species].group === 'prehistoric') {
      const thrust = act === 'swim' ? strokePower(a.species, a.id, sim.state.tick - 1 + alpha) : 1;
      c.power = snap || carried ? thrust : lerp(c.power ?? 1, thrust, 1 - Math.exp(-dt * 9));
    }
    if (snap || carried || dt > .24) c.footing = undefined;
    if (snap || carried || k.away || this.dots <= 55) k.wake=0;
    else if (!held) k.wake+=gone;
    if (!held && !carried) {
      // A broad animal pivoting about its hips still takes small steps.
      const arc = r.plan.inertia === undefined ? 0 : Math.abs(angDiff(old, k.heading)) * k.scale * .62 * r.legH;
      // A manta is travelling fastest on some nearly vertical strokes.
      const stroke=c.current?Math.hypot(gone,y-k.y):gone;
      const travel = Math.max(arc, stroke);
      const v = travel / k.scale / step, soft = 1 - Math.exp(-dt * 9), going = S ? Math.min(1, stroke / step / (0.4 * SPECIES[a.species].speed)) : v > 0.06 * r.legH ? 1 : 0;
      c.speed += (v - c.speed) * soft; c.mv += (going - c.mv) * soft; c.run += (Math.max(act === 'run' || (act === 'play' && going) || act === 'show' ? 1 : 0, S || !going ? 0 : hurry(r, c.speed)) - c.run) * (1 - Math.exp(-dt * 5));
      if (S) {
        // A flipper step takes a much shorter distance than a whole
        // swimming stroke. Ease between them as the belly takes weight.
        const dry=k.beach && S.haul?1-k.support.stroke:0;
        const cadence=S.haul?lerp(1/S.stride,1/beachStride(S.haul),dry):1/S.stride;
        const idle=S.idle*(1-c.mv)*(1-dry);
        c.phase=(c.phase+Math.min(v*cadence/r.spec.len*(c.power===undefined?1:.58+.42*c.power)+idle,TOP_CADENCE)*dt)%64;
      }
      else { const n = strideOf(r, c.run, c.speed); c.reach += (Math.min(FAR_REACH, Math.max(1, c.speed / (n * TOP_CADENCE * 0.8))) - c.reach) * soft; c.phase = (c.phase + Math.min(travel / k.scale / (n * c.reach), TOP_CADENCE * dt)) % 1; }
      if(r.plan.croc){
        const cadence=Math.min(1.22,v/(r.spec.len*.57));
        c.sweep=((c.sweep??c.seed)+dt*(cadence+.137*(1-c.mv)))%64;
      }
      c.turn += (angDiff(old, k.heading) / step - c.turn) * soft; c.climb += (Math.atan2(y - k.y, Math.max(gone, 0.3 * dt)) - c.climb) * soft;
    }
    if (act === 'fly' || act === 'perch'||c.ledge) c.mv = c.run = 0;
    k.x = x; k.z = z; k.y = y;
    if (time >= k.nextLook || time < k.nextLook - 2) { // who is worth looking at, a little under twice a second
      k.nextLook = time + 0.5 + 0.2 * c.seed; let best = LOOK_RANGE, look = 0;
      // Whoever brings the bucket is worth more attention than any visitor.
      for (const p of sim.state.staff ?? []) { if (p.task.type !== 'feed' || p.task.id !== a.exhibit || p.state === 'idle') continue; const dx = p.x - x, dz = p.y - z, d = Math.hypot(dx, dz) * 0.25; if (d < best && d < 2.5) { best = d; look = Math.max(-1.6, Math.min(1.6, angDiff(k.heading, Math.atan2(dz, dx)))); } }
      for (const g of sim.state.guests) { const dx = g.x - x, dz = g.y - z; if (dx > best || dx < -best || dz > best || dz < -best) continue; const d = Math.sqrt(dx * dx + dz * dz); if (d >= best) continue; const b = angDiff(k.heading, Math.atan2(dz, dx)); if (Math.abs(b) < 1.9) { best = d; look = b; } }
      c.look = look;
      if (a.species === 'leafy_seadragon' && sim.d) { const to = disguise(sim, a), h = k.hue ??= [...to]; for (let i = 0; i < 3; i++) h[i] += (to[i] - h[i]) * .12; }
    }
    // Afloat, the water line sits where the plan says: at the pond's surface, or in a tank at the height the sim gives. In the shallows it stands on the bed if it is tall enough, and otherwise wades to the elbow.
    const wet = !r.plan.swimmer && act !== 'fly' && act !== 'perch' && waterAt(w, x, z), swim = (act === 'swim'||(wet&&waterfowl(a.species)))&&!r.plan.swimmer;
    const want = c.shore ? c.shore.sink : swim ? (y > 0.05 ? Math.min(y, r.float * k.scale) : r.float * k.scale + POND_SURFACE) : wet ? Math.min(POND_BED, POND_SURFACE + r.legH * 0.4 * k.scale) : spring ? Math.min(springDip(x - spring.x - 1, z - spring.y - 1), Math.max(0, r.box.max.y * k.scale * 0.55 - SPRING.water)) : 0;      // a little one sits where it is shallow
    c.dt = snap ? 1e6 : dt; const ease = 1 - Math.exp(-c.dt * 4);
    if(waterfowl(a.species))c.dive=c.pondMeal?.under??0;
    if(penguin(a.species))c.dive=c.porpoise?.under??0;
    if (dives(a.species)) this.dip(k, a, w, sim.state.tick - 1 + alpha, step, snap, held);
    if (S&&k.beach) {
      const float=k.support.stroke;
      c.dry=1-float;c.air=float;c.over=0;c.spin=0;
      k.sink=k.support.inWater ? k.support.sink : Math.min(0,r.belly)*k.scale;
      this.soak(k,k.support.wet,held,snap);
    } else if (S) {   // breathers ride up until the back shows. Anything that has lost its tank lies on its belly
      const lastAir = c.air, u = S.ride === null ? 0 : Math.min(1, Math.max(0, (y - k.depth + 0.27) / 0.16)); c.air = u * u * (3 - 2 * u);
      c.dry += ((sim.d && !sim.d.byId.exhibit(a.exhibit)?.tank ? 1 : 0) - c.dry) * ease;
      const long = r.spec.len * k.scale, high = Math.max(0, (y - k.depth) / (0.22 * long)), out = Math.min(1, high), was = c.over; c.over = out * out * (3 - 2 * out);
      if (!snap && !held && lastAir < .89 && c.air >= .89 && c.dry < .05 && out === 0 &&
          (a.species==='bowhead_whale'||a.species==='right_whale'||a.species==='gray_whale'||a.species==='fin_whale'||a.species==='pilot_whale'||
           a.species === 'blue_whale' || a.species === 'humpback' || a.species === 'sperm_whale' || a.species === 'livyatan' || a.species === 'basilosaurus')) {
        const blowhole = long * (a.species === 'sperm_whale' || a.species === 'livyatan' ? .425 : a.species === 'basilosaurus' ? .405 : a.species==='pilot_whale' ? .389 : .296);
        const bx=x+Math.cos(k.heading)*blowhole,bz=z+Math.sin(k.heading)*blowhole;
        this.splashes.blow(bx,top,bz,long,a.species==='right_whale'||a.species==='bowhead_whale'?k.heading:undefined);
        this.onWater?.('spout',bx,top,bz,long);
      }
      if(a.species==='giant_oarfish'&&c.observing!==undefined){
        // The tail reaches farther below the pivot than the nose above it.
        // Leave room for the crown and the last stroke of the tail.
        const below=(y-.08)/long-.061,above=(k.depth-y-.08)/long-.1;
        c.displayPitch=Math.asin(clamp(Math.min(below/.619,above/.424),0,1));
      }else c.displayPitch=undefined;
      c.breach=act==='play'&&c.dry<.05?breachPose(a,sim.state.tick-1+alpha,y-k.depth):undefined;
      // Entering a close-up is not a fresh impact. Preserve existing
      // spray at pause, and only launch new water on a real crossing.
      if (!snap&&!held) {
        // Compare the same eased height on both frames. Mixing the raw
        // height with the last eased value skipped impacts at small steps.
        const launch=c.over>=.02&&was<.02,land=c.over<.02&&was>=.02;
        if(launch)c.leaps++;
        if(launch||land) {
          this.splashes.burst(x,top,z,long*(launch?.55:1),c.breach?1.36:1);
          this.onWater?.(launch?'launch':'splash',x,top,z,long);
          if(c.breach){
            const reach=long*(land?.29:-.23);
            this.splashes.skim(x+reach*Math.cos(k.heading),top,z+reach*Math.sin(k.heading),long,k.heading,land);
          }
        }
      }
      if (c.display||c.breach) c.spin=0;
      else if (a.species==='spinner_dolphin') c.spin=act==='play'&&out>0?spinnerRoll(a,sim.state.tick-1+alpha):0;
      else if (!held) { if (c.over > 0.3 && trick(c) === 1) c.spin += dt * 4.6; else { const rest = Math.round(c.spin / (Math.PI * 2)) * Math.PI * 2; c.spin += (rest - c.spin) * (1 - Math.exp(-dt * 7)); if (Math.abs(rest - c.spin) < 0.01) c.spin = 0; } }
      k.sink = lerp(-c.air * (1 - c.over) * (k.depth + (S.ride ?? 0) * k.scale - y), Math.min(0, S.restOnLimbs?r.box.min.y:r.belly) * k.scale, c.dry);
    } else if(c.porpoise){
      const {t,under,air}=c.porpoise,len=r.spec.len*k.scale;
      const depth=this.water(w,k,len*.436)-POND_SURFACE;
      const drop=clamp(depth-r.halfW*k.scale*1.08,0,len*.29);
      k.sink=want+under*drop-air*len*.488;
      if(wet&&!snap&&!held&&this.dots>29){
        const was=t-step*TICKS_PER_SEC,py=groundY(w,x,z)-POND_SURFACE;
        const launch=t>=TAKE_OFF&&was<TAKE_OFF,land=t>=SPLASH&&was<SPLASH;
        const bow=(launch?-.038:.449)*len;
        const px=x+Math.cos(k.heading)*bow,pz=z+Math.sin(k.heading)*bow;
        if(launch||land){
          this.splashes.trail(px,py,pz,len*.61,k.heading,true);
          this.splashes.skim(px,py,pz,len,k.heading,land);
        }else if(under>.47&&Math.floor(t/3)!==Math.floor(was/3)){
          this.splashes.fizz(px,py,pz);
        }
      }
    } else {
      const depth = c.shore?.wet ?? (wet||swim ? 1:0);
      if (depth>.48 && k.sink<POND_SURFACE+.012 && !snap && !held && c.speed>.2)
        this.splashes.burst(x,groundY(w,x,z)-POND_SURFACE,z,
          Math.min(1.2,r.spec.len*k.scale)*(act==='play'||act==='run'?.9:.5));
      let deep=0;
      if(c.pondMeal){
        const d=c.pondMeal;
        const height=(x:number,z:number)=>groundY(w,x,z)-soilY(w,x,z,this.relief);
        // The bird's chest and bill can be over different bed heights.
        const fx=x+Math.cos(k.heading)*r.spec.len*k.scale*.48;
        const fz=z+Math.sin(k.heading)*r.spec.len*k.scale*.48;
        d.depth=Math.max(.02,(Math.min(height(fx,fz),height(a.tx,a.ty))-POND_SURFACE)/k.scale);
        const available=Math.min(height(x,z),this.water(w,k,r.spec.len*k.scale*.207));
        deep=pondDrop(d.under,k.scale,available-POND_SURFACE,want-POND_SURFACE);
        d.line=(want+deep-POND_SURFACE)/k.scale;
      }else if(c.dive)deep=c.dive*Math.max(0,this.water(w,k,r.spec.len*k.scale*.4)+r.belly*k.scale*.55-want);
      // The bank already eases over several triangles. A second lag on
      // the way out would pull the feet back through the ground.
      if (c.shore) k.sink=want+deep;
      else k.sink=Math.max(lerp(k.sink,want,ease),want+deep);
      this.soak(k,depth,held,snap);
    }
    if (c.wallow) {
      const bath=c.wallow;
      if (!held) k.mud=Math.max(k.mud??0,Math.min(1,bath.back*.375+bath.rub*.625));
      if (!snap && !held && bath.splash>=0 && lastRub!==bath.splash && this.dots>48)
        this.splashes.mud(x,groundY(w,x,z),z,r.halfW*k.scale,k.heading,c.seed>.5?1:-1,bath.splash);
    } else if(k.mud && !held) {
      // A swim rinses the flank quickly. Mud dries slowly on land.
      k.mud=Math.max(0,k.mud-dt*(.031+(c.shore?.wet??0)*1.78));
    }
    if(c.dust&&a.plan==='dust'&&!held&&!snap&&!wet&&this.dots>48&&c.dust.puff>=0&&lastDust!==c.dust.puff){
      const soil=TERRAIN[TERRAIN_IDS[w.terrain[Math.floor(x)+Math.floor(z)*w.w]]];
      const side=c.dust.puff%2?-1:1;
      const angle=k.heading+side*1.4,width=r.halfW*k.scale;
      if(soil)this.splashes.soil(x+Math.cos(angle)*width,groundY(w,x,z),z+Math.sin(angle)*width,
        Math.min(.69,r.spec.len*k.scale*.53),angle+Math.PI,side,soil.color);
    }
    if(c.dig&&!wet&&!held&&!snap&&this.dots>48&&Math.floor(c.t*12.6/Math.PI)!==Math.floor((c.t-dt)*12.6/Math.PI)){
      const soil=TERRAIN[TERRAIN_IDS[w.terrain[Math.floor(x)+Math.floor(z)*w.w]]];
      if(soil)this.splashes.soil(x,groundY(w,x,z),z,r.spec.len*k.scale,k.heading,
        Math.cos(c.t*12.6)<0?1:-1,soil.colorB);
    }
    if (c.bath && !held && this.dots > 80 && k.sink > 0.06 && Math.floor(c.t * 0.5) !== Math.floor((c.t - dt) * 0.5)) { this.splashes.trail(x, y + groundY(w, x, z) + SPRING.water, z, r.spec.len * k.scale * 0.62, k.heading, true); }
    settle(r, c);
  }

  /** Bring a pond swimmer's dive, its look round and its scoop up to the clock, with rings where it goes through the surface and bubbles while it is under. */
  private dip(k: Actor, a: Animal, w: World, tick: number, dt: number, snap: boolean, held: boolean): void {
    const c = k.cue, d = dipOf(a, tick, c.grown), was = c.dive ?? 0, beat = c.beat ?? -1, ease = snap ? 1 : held ? 0 : 1 - Math.exp(-dt * 5);
    c.dive = was + (d.under - was) * ease; c.peer = (c.peer ?? 0) + (d.up - (c.peer ?? 0)) * ease; c.beat = d.beat;
    c.plunge = snap || held ? c.plunge ?? 0 : (c.plunge ?? 0) + (Math.max(-1, Math.min(1, (c.dive - was) / dt * .8)) - (c.plunge ?? 0)) * (1 - Math.exp(-dt * 9));
    if (snap || held || this.dots < 34 || !waterAt(w, k.x, k.z)) return;
    const long = k.rig.spec.len * k.scale, top = groundY(w, k.x, k.z) - POND_SURFACE, at = (f: number) => [k.x + Math.cos(k.heading) * long * f, k.z + Math.sin(k.heading) * long * f] as const;
    if ((was < .3) !== (c.dive < .3)) { const [x, z] = at(.2); this.splashes.trail(x, top, z, .2 + .3 * long, k.heading, true); if (d.under > .5 && k.rig.spec.size > .3) this.splashes.burst(x, top, z, .3 * long); }
    else if (c.dive > .6 && Math.floor(tick / 5) !== Math.floor((tick - dt * TICKS_PER_SEC) / 5)) { const [x, z] = at(.3); this.splashes.fizz(x, top, z); }
    if (beat < PLUNGE && d.beat >= PLUNGE && d.beat < .5 && beat >= 0) { const [x, z] = at(.62); this.splashes.burst(x, top, z, .34 * long); }
  }
  /** Depth of the water where it is shallowest under the whole length of a diver, so that it follows a bank up and does not go into it. */
  private water(w: World, k: Actor, reach: number): number {
    let deep = Infinity; for (const f of [-1, 0, 1]) { const x = k.x + Math.cos(k.heading) * reach * f, z = k.z + Math.sin(k.heading) * reach * f; deep = Math.min(deep, groundY(w, x, z) - soilY(w, x, z, this.relief)); } return deep;
  }
  /** Fur and elephants' wrinkled hides retain a film of water on the bank. */
  private soak(k: Actor, wet: number, held: boolean, snap: boolean): void {
    if (held || (k.rig.plan.skin !== 'hair'&&!isElephant(k.a.species)) || k.rig.wings.length) return;
    const was=k.damp;
    if ((k.cue.shower?.spray??0)>.1) wet=1;
    k.damp += (wet-was) * (snap ? (wet ? 1 : 0) : 1 - Math.exp(-k.cue.dt * (wet>was ? 3 : .14)));
    if (!wet && k.damp > .55 && this.dots > 55 && Math.floor(k.cue.t * 7) !== Math.floor((k.cue.t - k.cue.dt) * 7)) this.splashes.drip(k.x, k.floor + k.rig.belly * k.scale, k.z, k.rig.spec.len * k.scale * .3, k.heading, k.ground);
  }

  /** Where an animal is drawn when that is not where it is: the stars of a show, in the stadium. */
  away(id: number): { x: number; y: number; z: number } | null { const k = this.cast.has(id) ? this.actors.get(id) : undefined; return k ? { x: k.x, y: k.floor, z: k.z } : null; }
  /** The top of an animal's head as it is drawn now, for whatever is shown over it. Null when it is out of the picture. */
  /** Frame the whole animal, even before it has entered the old camera's
   * culling volume. A calf needs less room than its parents. */
  framing(sim: Sim, a: Animal) {
    const grown = Math.min(1,Math.max(0,this.age(sim, a) / (SPECIES[a.species].maturity || 1)));
    const r = rigOf(a.species, a.sex === 'm', grown < .6);
    const s = drawnLength(a.species)/r.spec.len * build(r.spec, grown, a.sex === 'm');
    const b = r.box, half = (b.max.x + b.min.x) * s * .33;
    const seen = this.actors.get(a.id), actor = seen?.a.species === a.species ? seen : undefined;
    // A sleep can be extended without the sleeper actually changing sides.
    // Use its chosen pose as long as that act is still being drawn.
    const sleeping = a.act === 'sleep' || a.sedated > sim.state.tick;
    if (sleeping && actor?.cue.lowRoof) {
      const height = b.max.y * s * .49;
      return { wingspan: 0, dx: actor.x - a.x, dz: actor.z - a.y, rise: height * .45,
        heading: a.heading, tucked: hash2(a.id, 17) > .5 ? 1 : -1, length: r.spec.len * s * 1.1, height };
    }
    const style = sleeping ? (actor?.cue.act === 'sleep' ? actor.cue.style : hash2(a.id, a.actUntil, 7)) : 0;
    const pose = sleeping ? r.plan.sleep[Math.floor(style * r.plan.sleep.length)] : null;
    // The cobra's hood can lift well above the straight, resting spine.
    const seated = !a.aloft&&a.act==='eat'&&a.plan==='feed'&&r.plan.eat==='hold'&&!!r.plan.hand;
    const sniff=a.act==='rear'&&a.plan!=='toy'&&BEARS.has(a.species);
    const high = sniff?r.spec.len*1.063:seated||a.plan==='chorus'?Math.max(b.max.y,r.spec.len*.963):
      r.plan.serpentine && a.species === 'king_cobra' ? r.spec.len * .32 : b.max.y;
    // The shore is higher than the wading animal's feet. Follow the same
    // eased waterline as the model. A stadium sightline already uses floor.
    const sink = actor && !this.cast.has(a.id) ? actor.sink : 0;
    // A sloth sits up against the post with its whole length.
    const hugs = a.aloft?.way === 'deck' && isTreetop(a.species) && KNACKS[a.species].style === 'crawl';
    // Choose the angle while still on the deck using the height the
    // crossing will need, including the animal's outstretched arms.
    const reach = a.aloft && (a.aloft.way==='rope' || a.act==='swing') && isTreetop(a.species)
      ? KNACKS[a.species].hang * s * r.spec.len / drawnLength(a.species) : 0;
    const hung = hugs ? r.spec.len * s * .92 : a.aloft?.way==='rope' ? reach : 0;
    const pedestal=sniff&&actor?actor.floor-groundY(sim.state.world,actor.x,actor.z):0;
    const rise = hung ? Math.max(hung, high*s*.6) * .5 : (r.plan.swimmer ? 0 : high*s*(pose && pose !== 'stand' ? .31 : sniff?.479:.51)) - sink + pedestal;
    const tucked = pose === 'curl' ? (hash2(a.id,17) > .5 ? 1 : -1) : 0;
    // A cat may just have turned to lie down. Aim the first portrait at
    // its resting side, even before the previous frame's turn has eased out.
    const heading = tucked ? a.heading : actor?.heading ?? a.heading;
    if(r.plan.swimmer?.haul && !this.cast.has(a.id) && sim.d?.byId.exhibit(a.exhibit)?.tank===false){
      // A rearing bull keeps his head in the picture even with his hips in the shallows.
      const dry=a.act==='roar'&&a.species==='elephant_seal'?1:actor?.cue.dry??(waterAt(sim.state.world,a.x,a.y)?0:1);
      const lion=a.species==='south_american_sea_lion'||a.species==='sea_lion'||a.species==='fur_seal';
      const crown=actor?.crown??r.spec.len*(lion&&!sleeping?.577:.39);
      const h=lerp((b.max.y-b.min.y)*s,crown*s,dry);
      const nose=half-(lion?.051:.012)*dry*r.spec.len*s;
      const ground=actor?-sink:-r.belly*s;
      const level=ground+lerp(.017*r.spec.len*s,h*.5+r.belly*s,dry);
      return {wingspan:0,seated,sniff,heading,tucked:0,dx:Math.cos(heading)*nose,dz:Math.sin(heading)*nose,
        rise:level,length:r.spec.len*s*1.072,height:h};
    }
    if(penguin(a.species)&&a.act==='swim'){
      // A swimming penguin lies forward of its hips. Follow the middle
      // of the bird, and keep the surface in view throughout the leap.
      const length=r.spec.len*s,forward=.331*length;
      // The ordinary reflection is nearly opaque over open water. Leave
      // the portrait's sightline clear during the submerged strokes too,
      // including the very first paused frame from a saved dive.
      const dive=actor?.cue.porpoise?.under??diveAt(a,sim.state.tick)?.under??0;
      return {wingspan:0,seated,sniff,heading,tucked,dive,dx:Math.cos(heading)*forward,dz:Math.sin(heading)*forward,
        rise:-POND_SURFACE+.041*length,length:1.23*length,height:.736*length};
    }
    if(plunger(a.species)&&a.act==='swim'&&a.plan==='fish'){
      // Keep the landing splash and the top of the rising wings in view.
      const length=r.spec.len*s;
      return {wingspan:(r.spec.wingspan??0)*s,seated,sniff,heading,tucked,
        dx:Math.cos(heading)*half,dz:Math.sin(heading)*half,
        rise:-POND_SURFACE+.56*length,length:1.4*length,height:1.54*length};
    }
    const open = a.act === 'fly' || (actor?.cue.p.flight ?? 0) > .28;
    const wingspan = open ? (r.spec.wingspan ?? 0)*s : 0;
    // The roof of a long snout lies just under the surface between the
    // eyes and nostrils. Ease the near reflection over a floating animal.
    const dive=actor?.cue.river?.reveal??actor?.cue.dive??0;
    const reveal=r.plan.croc?Math.max(dive,.51*(actor?.cue.shore?.stroke??0)):dive;
    return { wingspan, seated, sniff, dive:reveal, dx: Math.cos(heading)*half*(hugs ? .2 : 1), dz: Math.sin(heading)*half*(hugs ? .2 : 1), rise, heading, tucked,
      length: (b.max.x-b.min.x)*s*(r.plan.serpentine ? .83 : 1), height: Math.max(hung, reach, (high-b.min.y)*s) };
  }
  /** Part tall grass and soft fronds with the actual feet, head and
   * body. Limit contact samples to the closest residents in the shot. */
  brushPlants(motion:PlantMotion,x:number,z:number,dt:number,follow?:number){
    if(!motion.begin(this.dots))return;
    let first:Actor|undefined,next:Actor|undefined,d1=16,d2=16;
    for(const k of this.actors.values()){
      if(k.away||k.a.aloft||this.cast.has(k.a.id)||k.cue.act==='fly')continue;
      const d=k.a.id===follow?-1:(x-k.x)**2+(z-k.z)**2;
      if(d<d1){next=first;d2=d1;first=k;d1=d;}
      else if(d<d2){next=k;d2=d;}
    }
    if(!first)return;
    const sample=(k:Actor,lead:boolean)=>{
      const r=k.rig,long=r.spec.len*k.scale,wet=r.plan.swimmer||k.cue.act==='swim';
      const radius=clamp((Math.max(r.halfW*1.38,r.spec.len*.172)*k.scale)+.102,.15,.77);
      const h=clamp(wet?radius*1.04:r.back*k.scale*.74,.165,1.18);
      const ax=Math.cos(k.heading),az=Math.sin(k.heading),speed=clamp(k.cue.mv,0,1);
      const y=k.floor+(r.plan.swimmer?0:h*.49),dx=ax*speed,dz=az*speed;
      const strength=clamp(long*1.3,.48,1);
      motion.push(k.x,y,k.z,radius,h,dx,dz,strength);
      if(lead)motion.trail(k.a.id,dt);
      const q=k.brow;
      if(lead&&k.arms&&k.cue.reef&&k.cue.p.fan<.985&&this.dots>68){
        const r=clamp(.176*long,.088,.196);
        for(let i=0;i<12;i+=3)motion.push(k.arms[i],k.arms[i+1],k.arms[i+2],r,r+.051,
          (k.arms[i]-k.x)/long,(k.arms[i+2]-k.z)/long,.83*(1-k.cue.p.fan));
      }
      if(q&&q.w>0&&k.cue.reefBite){
        const {engage,reach,jaw}=k.cue.reefBite;
        // The snout parts the stems on approach. The remaining blades
        // trail the muzzle briefly as it draws back with a mouthful.
        const back=2*jaw-1;
        motion.push(q.x,q.y,q.z,q.w+.124,q.w+.156,ax*back,az*back,engage*(.41+.52*reach));
      }else if(q&&q.w>0)motion.push(q.x,q.y,q.z,q.w+.106,q.w+.15,ax,az,.92);
      else if(speed>.02)motion.push(k.x+ax*long*.241,y,k.z+az*long*.241,radius*.86,h,dx,dz,strength*.8);
      if(lead&&!wet&&k.feet){
        for(let i=0;i<k.feet.length&&!motion.full&&i<12;i+=3){
          const a=k.feet[i+1];
          if(a>k.floor+.25)continue;
          const foot=clamp(radius*.44,.079,.245);
          motion.push(k.feet[i],a+.056,k.feet[i+2],foot,.25,dx,dz,.96);
        }
      }
    };
    sample(first,true);
    if(next&&!motion.full)sample(next,false);
  }

  /** The tracked animal has priority. Include nearby swimmers in the
   * same exhibit without scanning the rest of the zoo on every frame. */
  bowWaves(w:World,focus:Animal,group:readonly Animal[],pond:PondWakes) {
    const lead=this.actors.get(focus.id);
    if(!lead||lead.away||lead.rig.plan.swimmer)return;
    const add=(k:Actor)=>{
      const c=k.cue;
      if(c.act!=='swim'||k.away||k.rig.plan.swimmer||!waterAt(w,k.x,k.z))return;
      const phase=(this.lastTick+this.lastAlpha)/TICKS_PER_SEC+c.seed*2.53;
      pond.add(w,k.x,k.z,k.heading,k.rig.spec.len*k.scale,phase,c.mv,c.river?.under??c.dive??0);
    };
    add(lead);
    for(const a of group){
      if(pond.full)return;
      if(a.id===focus.id||Math.abs(a.x-lead.x)>3||Math.abs(a.y-lead.z)>3)continue;
      const k=this.actors.get(a.id);
      if(k)add(k);
    }
  }

  brow(id:number){ return this.actors.get(id)?.brow; }
  topOf(id: number): { x: number; y: number; z: number } | null { const k = this.actors.get(id); if (!k || k.away) return null;
    if (k.skin) return { x:k.x, y:k.skin.bounds.max.y, z:k.z };
    if (k.spine) {
      const i = k.rig.head * 3;
      return { x: k.spine[i], y: k.spine[i + 1] + k.scale * .45, z: k.spine[i + 2] };
    }
    const b = k.room?.box ?? k.rig.box, f = b.max.x * k.scale * 0.55; return { x: k.x + Math.cos(k.heading) * f, y: k.floor + b.max.y * k.scale, z: k.z + Math.sin(k.heading) * f }; }
  /** Project the same oriented body used for picking. Only called on selection,
   * so this also works for an animal seen at an angle or swimming underwater. */
  screenBox(id: number, project: (x: number, y: number, z: number) => { x: number; y: number }) {
    const k = this.actors.get(id);
    if (!k || k.away) return null;
    const box = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
    const add = (x: number, y: number, z: number) => {
      const q = project(x, y, z);
      box.l = Math.min(box.l, q.x); box.r = Math.max(box.r, q.x);
      box.t = Math.min(box.t, q.y); box.b = Math.max(box.b, q.y);
    };
    if (k.skin) {
      for (const b of k.skin.parts) if (!b.isEmpty()) {
        for (const x of [b.min.x,b.max.x]) for (const y of [b.min.y,b.max.y]) {
          add(x,y,b.min.z); add(x,y,b.max.z);
        }
      }
    } else if (k.spine) {
      for (let i = 0; i < k.spine.length; i += 3) add(k.spine[i], k.spine[i + 1], k.spine[i + 2]);
    } else {
      const { min, max } = k.room?.box ?? k.rig.box, s = k.scale, c = Math.cos(k.heading), h = Math.sin(k.heading);
      for (const x of [min.x, max.x]) for (const z of [min.z, max.z]) {
        for (const y of [min.y, max.y]) add(k.x + s * (x * c - z * h), k.floor + y * s, k.z + s * (x * h + z * c));
      }
    }
    return box;
  }
  /** Nearest animal along a ray in world space. Generous with small animals. */
  pick(ray: THREE.Ray): { id: number; distance: number } | null {
    let best: { id: number; distance: number } | null = null;
    for (const [id, k] of this.actors) {
      if (k.away) continue;
      if (k.skin) {
        if (!ray.intersectsBox(k.skin.bounds)) continue;
        for (const b of k.skin.parts) {
          if (b.isEmpty() || !ray.intersectBox(b,this.hit)) continue;
          const distance = this.hit.distanceTo(ray.origin);
          if (!best || distance<best.distance) best = {id,distance};
        }
        continue;
      }
      if (k.spine) {
        // A standing cobra's head and a coiled tail both leave the rest box.
        this.joint.radius = Math.max(.09, k.scale * 1.1);
        for (let i = 0; i < k.spine.length; i += 3) {
          this.joint.center.fromArray(k.spine, i);
          if (!ray.intersectSphere(this.joint, this.hit)) continue;
          const distance = this.hit.distanceTo(ray.origin);
          if (!best || distance < best.distance) best = { id, distance };
        }
        continue;
      }
      const b = k.room?.box ?? k.rig.box, s = k.scale, p = k.cue.p, pad = Math.max(0.03, 0.14 - (b.max.y - b.min.y) * s * 0.2), ch = Math.cos(k.heading), sh = Math.sin(k.heading);
      const o = ray.origin, d = ray.direction, x = o.x - k.x, z = o.z - k.z, y = o.y - k.floor;
      this.ray.origin.set(x * ch + z * sh, y, -x * sh + z * ch); this.ray.direction.set(d.x * ch + d.z * sh, d.y, -d.x * sh + d.z * ch);
      this.box.min.set(b.min.x * s - pad, b.min.y * s - pad, b.min.z * s - pad); this.box.max.set(b.max.x * s + pad, b.max.y * s * (k.room ? 1 : 1 - 0.35 * Math.max(p.df, 0)) + pad, b.max.z * s + pad);
      if (!this.ray.intersectBox(this.box, this.hit)) continue;
      const dist = this.hit.distanceTo(this.ray.origin); if (!best || dist < best.distance) best = { id, distance: dist };
    }
    return best;
  }

  /** A still model: weight on staggered feet, head turned a little to the +z side, where a three-quarter camera stands. */
  portraitModel(s: SpeciesId, sex: 'm' | 'f' = 'm', young = false, authored = true, color=0): THREE.Object3D {
    const drawing = authored ? art.animal(s, Infinity) : null;
    const id = `${s}|${sex}|${young}|${!!drawing}`; let g = this.stills.get(id);
    if (!g) {
      const rig = rigOf(s, sex === 'm', young), c = new Cue(0.25, sex === 'm'); c.grown = young ? 0.15 : 1; c.p.nyaw = 0.22; c.p.hyaw = 0.2; c.p.still = 1;
      if (rig.plan.walk !== 'hop' && rig.legs.length) { c.mv = 0.5; c.phase = 0.2; c.speed = rig.legH * 0.8; } rig.spec.sitter?.(c);
      const J = animate(rig, c), scale = (drawnLength(s) / rig.spec.len) * build(rig.spec, c.grown, c.male), parts: THREE.BufferGeometry[] = [], m = new THREE.Matrix4();
      setRoot(0, 0, 0, 0, 0, 0, scale);
      if (drawing) {
        const skin = new ArtSkin(drawing.model);
        skin.pose(c, 0, (i, m) => writeMatrix(m.elements, 0, J, i));
        this.stills.set(id, g = skin.still());
        skin.dispose();
      } else {
        rig.geo.forEach((q, i) => { if (q.attributes.position) { writeMatrix(m.elements, 0, J, i); const part = q.clone();
          const uv = projectPattern(q.userData.pattern, q.attributes.position.array as Float32Array, q.attributes.color.array as Float32Array);
          if (!q.userData.pattern && q.userData.loose?.length) combLocks(uv,q.userData.loose,q.userData.mirrored);
          part.setAttribute('aPattern', new THREE.BufferAttribute(uv, 2, true));
          // A statue, a toy or a hedge is cut from the drawing as it stands, so the buildings keep the shapes and the counts they had.
          if (rig.bindings && (authored || !rig.supple || rig.plan.softTrunk&&rig.trunk.includes(i))) bendPortrait(part,J,rig.bindings[i]);
          parts.push(part.applyMatrix4(m)); } });
        this.stills.set(id, g = mergeGeometries(parts)!); parts.forEach(q => q.dispose()); g.computeBoundingBox();
        if (rig.plan.swimmer) g.translate(0, -g.boundingBox!.min.y, 0);     // set down on the floor, as it is when shown at the pointer
        g.computeBoundingBox(); g.computeBoundingSphere();
      }
    }
    const pigment=pigmentIndex(s,color);
    let material=drawing?.model.material ?? this.portraitMat;
    if(pigment){
      const key=(drawing?s:'rig')+pigment;
      let painted=this.pigmented.get(key);
      if(!painted){
        painted=drawing?.model.plate ? stillPaint(material.clone(),drawing.model.plate,pigment) : portraitPaint(modelMaterial(),pigment);
        this.pigmented.set(key,painted);
      }
      material=painted;
    }
    const o = new THREE.Group(), mesh = new THREE.Mesh(g, material); mesh.castShadow = true; o.add(mesh); o.name = s; return o;
  }
  dispose(): void {
    for (const b of this.batches.values()) b.drop(); for (const g of this.stills.values()) g.dispose();
    for (const k of this.actors.values()) k.skin?.dispose();
    for (const m of this.pigmented.values()) m.dispose();
    this.pigmented.clear();
    this.waterFeatures=undefined;
    this.currents?.dispose();this.currents=undefined;
    this.legends?.dispose();this.lanterns?.dispose();this.bites?.dispose();this.minnows?.dispose();this.lures?.dispose(); this.tracks?.dispose(); this.splashes.dispose(); this.batches.clear(); this.stills.clear(); this.actors.clear(); this.mat.dispose(); this.portraitMat.dispose(); this.bell.dispose();
  }
}
