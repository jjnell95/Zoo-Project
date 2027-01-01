import { TANK_DEPTHS } from '../core/tank-depth.ts';
import { FORMS } from '../core/plant-forms.ts';
import { TANK_LIGHTS } from '../core/tank-light.ts';
import { GALLERY_STYLES } from '../core/gallery.ts';
import { isSchedule, MAX_DELAY } from '../core/events.ts';
import { VISITING } from '../core/visiting.ts';
import { ACT_IDS, MAX_ACTS, isProgram } from '../core/marine.ts';
// A blueprint as a short line of text, to keep in the browser, paste to a friend or carry in a file. ZB1. and then bytes: the size, the names of what is
// in it, the ground and paths in runs, and a few bytes for each fence, plant and building. Parts go by name, so a code outlives any change to the
// order of the catalog. A code may come from a stranger, so it is read with care and refused in plain words when anything about it is wrong.
import { PRINT_SIDE, type Blueprint, type PrintRoom, type PrintStand } from '../core/blueprint.ts';
import type { BarrierId, Building, BuildingId, Coat, EdgingId, PaintId, PathId, PropId, Rot, SpeciesId, TerrainId } from '../core/types.ts';
import { BARRIERS, BUILDINGS, EDGINGS, PATHS, PROPS, SPECIES, TERRAIN } from '../content/index.ts';
import { MAX_LEVEL } from './world.ts';
import { edgeCount } from '../core/grid.ts';
import { isFacade, ROOFS, WALLS, SHADES, TOPS, SIGN_LIMIT } from '../content/architecture.ts';
import { PAINTS } from '../content/paints.ts';
import { MAX_COURSE, isCourse } from '../core/lure.ts';
import { finish, signWords } from './paint.ts';
import { MOST_WORDS } from './signs.ts';
import { cleanName } from './sim-core.ts';
import { soundPrint } from './blueprint.ts';
import { groupKeys } from './adoption.ts';
import { MOST } from './population.ts';

export const CODE = 'ZB1.';
/** The most a full drawing can come to, and then some. Longer text is not read at all. */
export const MAX_CODE = 120_000;
// Plant poses use 31 size steps of 629 bearings each. The first
// block remains the original encoding for an unspecified drawing.
const FULL = 629, POSES = 31 * FULL;
/** What follows the rooms, each part behind its own number, and only when there is something to say. A reader that does not know a number says the code is from a newer version. */
// 2 is reserved. Designs follow the optional appearance fields.
const LOOKS = 1, DESIGNS = 3, TITLES = 4, GROUPS = 5, FAMILIES = 6, MEALS = 7, COMPOSITIONS = 8, COURSES = 9, PROGRAMS = 10, VISITS = 11, SCHEDULES = 12, PASSAGES = 13, SIZES = 14, WALKS = 15, TANK_LIGHT = 16, DEPTHS = 17;
// Part order is part of the file format. Append future options to the end.
const parts = [ROOFS, WALLS, SHADES, TOPS].map(menu => Object.keys(menu));

class Out {
  readonly bytes: number[] = [];
  num(v: number): void { while (v > 127) { this.bytes.push((v & 127) | 128); v = Math.floor(v / 128); } this.bytes.push(v); }
  text(t: string): void { const b = new TextEncoder().encode(t); this.num(b.length); this.bytes.push(...b); }
  /** How often, and then what. */
  runs(l: number[]): void { for (let i = 0; i < l.length;) { let n = 1; while (i + n < l.length && l[i + n] === l[i]) n++; this.num(n); this.num(l[i]); i += n; } }
}
class In {
  at = 0;
  constructor(readonly bytes: Uint8Array) {}
  num(most = 1e6): number { let v = 0, k = 1; for (let i = 0; i < 4; i++) { if (this.at >= this.bytes.length) throw 0; const b = this.bytes[this.at++]; v += (b & 127) * k; if (b < 128) { if (v > most) throw 0; return v; } k *= 128; } throw 0; }
  text(most: number): string { const n = this.num(most); if (this.at + n > this.bytes.length) throw 0; return new TextDecoder().decode(this.bytes.subarray(this.at, this.at += n)); }
  runs(n: number, most: number): number[] { const out: number[] = []; while (out.length < n) { const k = this.num(n - out.length), v = this.num(most); if (!k) throw 0; for (let i = 0; i < k; i++) out.push(v); } return out; }
}
/** Two bytes that tell a code cut short or mistyped from a whole one. */
const check = (b: ArrayLike<number>, n: number) => { let h = 0x811c; for (let i = 0; i < n; i++) h = Math.imul(h ^ b[i], 0x193) >>> 0 & 0xffff ^ (h >>> 7); return h & 0xffff; };

export function printCode(p: Blueprint): string {
  const o = new Out(), names = (l: string[]) => { const all = [...new Set(l)]; o.num(all.length); for (const id of all) o.text(id); return new Map(all.map((id, i) => [id, i])); };
  o.text(p.name); o.num(p.w); o.num(p.h);
  const soil = names(p.soil.filter((t): t is TerrainId => !!t)), path = names(p.path.filter((t): t is PathId => !!t)), fence = names(p.fence.map(f => f[1])), plant = names(p.plants.map(q => q.def)), stand = names(p.stands.map(b => b.def)), species = names(p.rooms.flatMap(r => r.community ?? (r.species ? [r.species] : [])));
  o.runs(p.soil.map(t => (t ? soil.get(t)! + 1 : 0))); o.runs(p.path.map(t => (t ? path.get(t)! + 1 : 0)));
  const rails = Array<number>(edgeCount(p.w, p.h)).fill(0); for (const [e, id] of p.fence) rails[e] = fence.get(id)! + 1; o.runs(rails);
  o.num(p.rise ? 1 : 0); if (p.rise) o.runs(p.rise);
  // A plant: how many half tiles on from the last one, what it is, and its turn and size in one number.
  const half = 2 * p.w, spot = (q: { x: number; y: number }) => Math.floor(q.y * 2) * half + Math.floor(q.x * 2), plants = [...p.plants].sort((a, b) => spot(a) - spot(b)); let last = 0;
  o.num(plants.length); for (const q of plants) { const s = spot(q); o.num(s - last); last = s; o.num(plant.get(q.def)!); o.num((q.form===undefined?0:q.form+1)*POSES+Math.round((q.scale - 0.85) * 100) * FULL + Math.round(q.rot * 100)%FULL); }
  o.num(p.stands.length); for (const b of p.stands) { o.num(stand.get(b.def)! * 4 + b.rot); o.num(b.y * p.w + b.x); }
  o.num(p.rooms.length); for (const r of p.rooms) { o.num(r.at); o.num(r.species ? species.get(r.species)! + 1 : 0); o.num(r.salinity === 'salt' ? 2 : r.salinity ? 1 : 0); o.num(r.gate === undefined ? 0 : r.gate + 1); }
  const designs = p.stands.flatMap((b, i) => b.facade ? [{ i, f: b.facade }] : []);
  const titles=p.rooms.flatMap((r,i)=>r.name?[{i,name:r.name}]:[]);
  const plans=p.rooms.flatMap((r,i)=>r.community?[{i,members:r.community}]:[]);
  const families=p.rooms.flatMap((r,i)=>r.family?[i]:[]);
  const meals=p.rooms.flatMap((r,i)=>r.feedingSpot!==undefined?[{i,tile:r.feedingSpot}]:[]);
  const groups=p.rooms.flatMap((r,i)=>r.groups?[{i,animals:r.groups}]:[]);
  const courses=p.stands.flatMap((b,i)=>b.course?[{i,from:b.course}]:[]);
  const programs=p.stands.flatMap((b,i)=>b.program?[{i,show:b.program}]:[]);
  const visits=p.rooms.flatMap((r,i)=>r.viewPlan?[{i,plan:r.viewPlan}]:[]);
  const dates=p.stands.flatMap((b,i)=>b.schedule?[{i,plan:b.schedule}]:[]);
  const galleries=p.rooms.flatMap((r,i)=>r.gallery?[{i,g:r.gallery}]:[]);
  const sizes=p.rooms.flatMap((r,i)=>r.sizes?[{i,keep:r.sizes}]:[]);
  const walks=p.rooms.flatMap((r,i)=>r.aviary?[{i,g:r.aviary}]:[]);
  const lights=p.rooms.flatMap((r,i)=>r.tankLight?[{i,light:r.tankLight}]:[]);
  const depths=p.rooms.flatMap((r,i)=>r.tankDepth?[{i,depth:r.tankDepth}]:[]);
  const tails=walks.length||lights.length||depths.length;
  const further=courses.length||programs.length||visits.length||dates.length||galleries.length||sizes.length||tails;
  const living=families.length||meals.length||groups.length||further;
  // Every optional section requires its predecessors, including an
  // empty paint section when a plain room only carries visit settings.
  const more=!!(designs.length || titles.length || plans.length || living);
  looksOut(o,p,names,more);
  if (more) {
    o.num(DESIGNS); o.num(designs.length);
    for (const { i, f } of designs) {
      o.num(i);
      [f.roof, f.walls, f.shade, f.top].forEach((key, k) => o.num(parts[k].indexOf(key)));
      o.num(+f.flowers + 2 * +f.lights); o.text(f.sign);
    }
  }
  if(titles.length || plans.length || living) {
    o.num(TITLES); o.num(titles.length);
    for(const {i,name} of titles){o.num(i);o.text(name);}
  }
  if(plans.length||living) {
    o.num(GROUPS);o.num(plans.length);
    for(const {i,members} of plans){
      o.num(i);o.num(members.length);
      for(const id of members)o.num(species.get(id)!);
    }
  }
  if(living){
    o.num(FAMILIES);o.num(families.length);
    for(const i of families)o.num(i);
  }
  if(meals.length||groups.length||further){
    o.num(MEALS);o.num(meals.length);
    for(const meal of meals){o.num(meal.i);o.num(meal.tile);}
  }
  if(groups.length||further){
    o.num(COMPOSITIONS);o.num(groups.length);
    for(const {i,animals} of groups){
      o.num(i);
      const ids=Object.keys(animals) as SpeciesId[];
      o.num(ids.length);
      for(const id of ids){
        o.num(species.get(id)!);
        for(const field of groupKeys)o.num(animals[id]![field]);
      }
    }
  }
  if(further){
    o.num(COURSES);o.num(courses.length);
    for(const {i,from:[u,v]} of courses){o.num(i);o.num(u+MAX_COURSE);o.num(v+MAX_COURSE);}
  }
  if(programs.length||visits.length||dates.length||galleries.length||sizes.length||tails){
    o.num(PROGRAMS);o.num(programs.length);
    for(const {i,show} of programs){
      o.num(i); o.text(show.title); o.num(show.days==='monthly'?31:show.days); o.num(+(show.stage==='tank'));
      o.num(show.acts.length);
      for(const a of show.acts)o.num(ACT_IDS.indexOf(a));
    }
  }
  if(visits.length||dates.length||galleries.length||sizes.length||tails){
    o.num(VISITS);o.num(visits.length);
    for(const {i,plan} of visits){
      o.num(i);o.num(VISITING.indexOf(plan.pace));o.num(plan.inside?5:plan.side===undefined?0:plan.side+1);
    }
  }
  if(dates.length||galleries.length||sizes.length||tails){
    o.num(SCHEDULES);o.num(dates.length);
    for(const {i,plan} of dates){o.num(i);o.num(plan.delay??0);o.num((plan.days??0)+(plan.inGuide?32:0)+(plan.browse?64:0));}
  }
  if(galleries.length||sizes.length||tails){
    o.num(PASSAGES);o.num(galleries.length);
    for(const {i,g} of galleries){
      o.num(i);o.num(g.from);o.num(g.to);o.num(GALLERY_STYLES.indexOf(g.style));
    }
  }
  if(sizes.length||tails){
    o.num(SIZES);o.num(sizes.length);
    for(const {i,keep} of sizes){
      const ids=Object.keys(keep) as SpeciesId[];
      o.num(i);o.num(ids.length);
      for(const id of ids){o.num(species.get(id)!);o.num(keep[id]!);}
    }
  }
  if(tails){
    o.num(WALKS);o.num(walks.length);
    for(const {i,g} of walks){
      o.num(i);o.num(g.from);o.num(g.to);o.num(GALLERY_STYLES.indexOf(g.style));o.num(+g.closed+(g.raised?2:0));
    }
  }
  if(lights.length||depths.length){
    o.num(TANK_LIGHT);o.num(lights.length);
    for(const {i,light} of lights){o.num(i);o.num(TANK_LIGHTS.indexOf(light));}
  }
  if(depths.length){
    o.num(DEPTHS);o.num(depths.length);
    for(const {i,depth} of depths){o.num(i);o.num(TANK_DEPTHS.indexOf(depth));}
  }
  const h = check(o.bytes, o.bytes.length); o.bytes.push(h & 255, h >> 8);
  let s = ''; for (let i = 0; i < o.bytes.length; i += 4096) s += String.fromCharCode(...o.bytes.slice(i, i + 4096));
  return CODE + btoa(s).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

/** Paint, words on signs, stained fences and borders of paths. */
function looksOut(o: Out, p: Blueprint, names: (l: string[]) => Map<string, number>, more:boolean): void {
  const dressed = p.stands.flatMap((b, i) => (b.paint || b.words ? [{ i, coat: b.paint ?? [null, null], words: b.words ?? '' }] : [])), stained = p.rooms.flatMap((r, i) => (r.stain ? [{ i, stain: r.stain }] : []));
  if (!more && !dressed.length && !stained.length && !p.edging) return;
  o.num(LOOKS);
  const paint = names([...dressed.flatMap(d => d.coat.filter((v): v is PaintId | 'own' => !!v)), ...stained.map(r => r.stain)]), can = (v: string | null) => (v ? paint.get(v)! + 1 : 0);
  o.num(dressed.length); for (const d of dressed) { o.num(d.i); o.num(can(d.coat[0])); o.num(can(d.coat[1])); o.text(d.words); }
  o.num(stained.length); for (const r of stained) { o.num(r.i); o.num(can(r.stain)); }
  const trim = names((p.edging ?? []).filter((t): t is EdgingId => !!t)); if (trim.size) o.runs(p.edging!.map(t => (t ? trim.get(t)! + 1 : 0)));
}
const CANS = { ...PAINTS, own: true };

/** Read a code. A string back is the reason it is no good, for the player to see. */
export function readPrintCode(text: unknown): Blueprint | string {
  const newer = 'That blueprint was made by a newer version of the game.';
  if (typeof text !== 'string' || !text.trim()) return 'Paste a blueprint code first.';
  if (text.length > MAX_CODE) return 'That is far too long to be a blueprint.';
  const code = text.replace(/\s+/g, '');
  if (code.startsWith('MM1.')) return 'That is the code of a whole zoo. Open it from Load game.';
  if (!code.startsWith(CODE)) return /^ZB\d+\./.test(code) ? newer : 'That is not a blueprint code. Codes begin with ZB1.';
  const damaged = 'That code is damaged. Copy all of it and try again.'; let raw: string;
  try { raw = atob(code.slice(CODE.length).replace(/-/g, '+').replace(/_/g, '/')); } catch { return damaged; }
  const b = Uint8Array.from(raw, c => c.charCodeAt(0)), n = b.length - 2; if (n < 8 || check(b, n) !== (b[n] | (b[n + 1] << 8))) return damaged;
  const i = new In(b.subarray(0, n)); let strange = false;
  try {
    const names = <T extends string>(table: object, most: number): T[] => Array.from({ length: i.num(most) }, () => { const id = i.text(60); if (!Object.prototype.hasOwnProperty.call(table, id)) strange = true; return id as T; });
    const name = cleanName(i.text(400)), w = i.num(PRINT_SIDE), h = i.num(PRINT_SIDE); if (!w || !h) return damaged;
    const soil = names<TerrainId>(TERRAIN, 255), path = names<PathId>(PATHS, 255), fence = names<BarrierId>(BARRIERS, 255), plant = names<PropId>(PROPS, 2000), stand = names<BuildingId>(BUILDINGS, 1000), species = names<SpeciesId>(SPECIES, 400);
    if (strange) return 'That blueprint uses something this version of the game does not have.';
    const from = <T>(l: T[]) => (v: number): T | null => (v ? l[v - 1] : null), tiles = i.runs(w * h, soil.length).map(from(soil)), paths = i.runs(w * h, path.length).map(from(path));
    const rails = i.runs(edgeCount(w, h), fence.length).flatMap((v, e): [number, BarrierId][] => (v ? [[e, fence[v - 1]]] : [])), rise = i.num(1) ? i.runs((w + 1) * (h + 1), MAX_LEVEL) : undefined; let at = 0;
    const pick = <T>(l: readonly T[], k: number) => { if (k >= l.length) throw 0; return l[k]; };
    const plants = Array.from({ length: i.num(4 * w * h) }, () => {
      at += i.num(4 * w * h); const def = pick(plant, i.num()), encoded=i.num((1+FORMS.length)*POSES-1),pose=encoded%POSES, x = (at % (2 * w)) / 2, y = Math.floor(at / (2 * w)) / 2, whole = PROPS[def].size === 2;
      return { def,...(encoded>=POSES?{form:FORMS[Math.floor(encoded/POSES)-1]}:{}), x: whole ? Math.floor(x) + 0.5 : x + 0.25, y: whole ? Math.floor(y) + 0.5 : y + 0.25, rot: (pose % FULL) / 100, scale: Math.round(85 + Math.floor(pose / FULL)) / 100 };
    });
    const stands = Array.from({ length: i.num(w * h) }, () => { const k = i.num(), t = i.num(w * h - 1); return { def: pick(stand, k >> 2), x: t % w, y: Math.floor(t / w), rot: (k & 3) as Rot }; });
    const rooms = Array.from({ length: i.num(w * h) }, () => { const at = i.num(w * h - 1), s = i.num(species.length), salt = i.num(2), gate = i.num(edgeCount(w, h)); return { at, ...(s ? { species: species[s - 1] } : {}), ...(salt ? { salinity: salt === 2 ? 'salt' as const : 'fresh' as const } : {}), ...(gate ? { gate: gate - 1 } : {}) }; });
    let edging: (EdgingId | null)[] | undefined;
    if (i.at < n) {
      if (i.num() !== LOOKS) return newer;
      const paint = names<PaintId | 'own'>(CANS, 200), can = () => { const v = i.num(paint.length); return v ? paint[v - 1] : null; };
      for (let k = i.num(stands.length); k > 0; k--) { const b: PrintStand = pick(stands, i.num()), coat: Coat = [can(), can()], words = i.text(4 * MOST_WORDS); if (!strange) finish(b as Building, { paint: coat, words: signWords(words) }); }
      for (let k = i.num(rooms.length); k > 0; k--) { const r: PrintRoom = pick(rooms, i.num()), stain = can(); if (stain && stain !== 'own') r.stain = stain; }
      const trim = names<EdgingId>(EDGINGS, 100); if (trim.length) edging = i.runs(w * h, trim.length).map(from(trim));
      if (strange) return 'That blueprint uses something this version of the game does not have.';
    }
    if (i.at < n) {
      if (i.num() !== DESIGNS) return newer;
      for (let k = i.num(stands.length); k > 0; k--) {
        const b: PrintStand = pick(stands, i.num());
        const [roof, walls, shade, top] = parts.map(list => pick(list, i.num())), flags = i.num(3);
        const f = { roof, walls, shade, top, flowers: !!(flags & 1), lights: !!(flags & 2), sign: i.text(4 * SIGN_LIMIT) };
        if (b.facade || !isFacade(f)) return damaged;
        b.facade = f;
      }
    }
    if (i.at<n) {
      if(i.num()!==TITLES) return newer;
      for(let k=i.num(rooms.length); k>0; k--){
        const r:PrintRoom=pick(rooms,i.num());
        if(r.name!==undefined)return damaged;
        r.name=i.text(4*40);
      }
    }
    if(i.at<n){
      if(i.num()!==GROUPS)return newer;
      for(let k=i.num(rooms.length);k>0;k--){
        const r:PrintRoom=pick(rooms,i.num());
        if(r.community)return damaged;
        r.community=Array.from({length:i.num(3)},()=>pick(species,i.num()));
      }
    }
    if(i.at<n){
      if(i.num()!==FAMILIES)return newer;
      for(let k=i.num(rooms.length);k>0;k--){
        const r:PrintRoom=pick(rooms,i.num());
        if(r.family)return damaged;
        r.family=true;
      }
    }
    if(i.at<n){
      if(i.num()!==MEALS)return newer;
      for(let k=i.num(rooms.length);k>0;k--){
        const r:PrintRoom=pick(rooms,i.num());
        if(r.feedingSpot!==undefined)return damaged;
        r.feedingSpot=i.num();
      }
    }
    if(i.at<n){
      if(i.num()!==COMPOSITIONS)return newer;
      for(let k=i.num(rooms.length);k>0;k--){
        const r:PrintRoom=pick(rooms,i.num());
        if(r.groups)return damaged;
        r.groups={};
        for(let l=i.num(3);l>0;l--){
          const id:SpeciesId=pick(species,i.num());
          if(r.groups[id])return damaged;
          r.groups[id]={females:i.num(100),males:i.num(100),youngFemales:i.num(100),youngMales:i.num(100)};
        }
      }
    }
    if(i.at<n){
      if(i.num()!==COURSES)return newer;
      for(let k=i.num(stands.length);k>0;k--){
        const b:PrintStand=pick(stands,i.num());
        if(b.course||b.def!=='lure_reel')return damaged;
        const mark=[i.num(MAX_COURSE*2)-MAX_COURSE,i.num(MAX_COURSE*2)-MAX_COURSE];
        if(!isCourse(mark))return damaged;
        b.course=mark;
      }
    }
    if(i.at<n){
      if(i.num()!==PROGRAMS)return newer;
      for(let k=i.num(stands.length);k>0;k--){
        const b:PrintStand=pick(stands,i.num());
        if(b.program||b.def!=='show_stadium')return damaged;
        // Days 0–30 retain their original on-demand / post-show rest meaning.
        const title=i.text(144),days=i.num(31);
        const program={title,days:days===31?'monthly':days,stage:i.num(1)?'tank':'pool',
          acts:Array.from({length:i.num(MAX_ACTS)},()=>pick(ACT_IDS,i.num())),tank:0,cast:[]};
        if(!isProgram(program))return damaged;
        b.program=program;
      }
    }
    if(i.at<n){
      if(i.num()!==VISITS)return newer;
      for(let k=i.num(rooms.length);k>0;k--){
        const r:PrintRoom=pick(rooms,i.num());
        if(r.viewPlan)return damaged;
        const pace=pick(VISITING,i.num()),side=i.num(5);
        r.viewPlan={pace,...(side===5?{inside:true as const}:side?{side:(side-1) as 0|1|2|3}:{})};
      }
    }
    if(i.at<n){
      if(i.num()!==SCHEDULES)return newer;
      for(let k=i.num(stands.length);k>0;k--){
        const b:PrintStand=pick(stands,i.num());
        const delay=i.num(MAX_DELAY),flags=i.num(126),days=flags&31;
        const plan={...(delay?{delay}:{}),...(days?{days}:{}),...(flags&32?{inGuide:true}:{}),...(flags&64?{browse:true}:{})};
        if(b.schedule||!isSchedule(b.def,plan))return damaged;
        b.schedule=plan;
      }
    }
    if(i.at<n){
      if(i.num()!==PASSAGES)return newer;
      for(let k=i.num(rooms.length);k>0;k--){
        const r:PrintRoom=pick(rooms,i.num());
        if(r.gallery)return damaged;
        r.gallery={from:i.num(),to:i.num(),style:pick(GALLERY_STYLES,i.num())};
      }
    }
    if(i.at<n){
      if(i.num()!==SIZES)return newer;
      for(let k=i.num(rooms.length);k>0;k--){
        const r:PrintRoom=pick(rooms,i.num());
        if(r.sizes)return damaged;
        r.sizes={};
        for(let l=i.num(3);l>0;l--){
          const id:SpeciesId=pick(species,i.num());
          if(r.sizes[id])return damaged;
          r.sizes[id]=i.num(MOST);
        }
      }
    }
    if(i.at<n){
      if(i.num()!==WALKS)return newer;
      for(let k=i.num(rooms.length);k>0;k--){
        const r:PrintRoom=pick(rooms,i.num());
        if(r.aviary)return damaged;
        const from=i.num(),to=i.num(),style=pick(GALLERY_STYLES,i.num()),flags=i.num(3);
        r.aviary={from,to,style,closed:!!(flags&1),...(flags&2?{raised:true}:{})};
      }
    }
    if(i.at<n){
      if(i.num()!==TANK_LIGHT)return newer;
      for(let k=i.num(rooms.length);k>0;k--){
        const r:PrintRoom=pick(rooms,i.num());
        if(r.tankLight||!r.salinity)return damaged;
        r.tankLight=pick(TANK_LIGHTS,i.num());
      }
    }
    if(i.at<n){
      if(i.num()!==DEPTHS)return newer;
      for(let k=i.num(rooms.length);k>0;k--){
        const r:PrintRoom=pick(rooms,i.num());
        if(r.tankDepth||!r.salinity)return damaged;
        r.tankDepth=pick(TANK_DEPTHS,i.num());
      }
    }
    const p: Blueprint = { name: name || 'Blueprint', w, h, soil: tiles, path: paths, ...(edging ? { edging } : {}), fence: rails, plants, stands, rooms, ...(rise ? { rise } : {}) };
    if (i.at < n) return newer;       // which may write more behind what there is today
    return soundPrint(p) ? p : damaged;
  } catch { return damaged; }
}
