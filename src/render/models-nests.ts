// Nests and eggs. A nest is drawn one tile across and scaled to whoever made it; an egg is one long, lying down with its blunt end along x, and takes its color from the species.
// Nothing here says how many will hatch: a clutch is as many eggs as the species usually lays, up to what can be told apart.
import * as THREE from 'three';
import { nestingOf } from '../core/nests.ts';
import type { SpeciesId } from '../core/types.ts';
import { Kit } from './kit.ts';
import { fan, rock } from './models-bank.ts';
import { orb, rod, seeded, TAU, upper, type V2, type V3 } from './models-util.ts';

export type Bed = 'scrape' | 'mound' | 'turret' | 'woven' | 'heap' | 'pebbles';
export type Shell = 'whole' | 'speckled' | 'cracked' | 'broken' | 'empty';
export interface NestLook {
  bed: Bed;
  eggs: number;
  /** Tones the shell is tinted with. */
  color: string; speckled: boolean;
  /** Width against length. A crocodile's egg is a long one, a hadrosaur's nearly a ball. */
  round: number;
  /** How far the eggs lie in the sand, 0 to 1. */
  buried: number;
  /** Laid in a ring about an empty middle, where the parent sat. */
  ring: boolean;
}

/** Eggs in a usual clutch, where that is not what the kind of nest suggests. */
const CLUTCH: Partial<Record<SpeciesId, number>> = {
  ostrich: 9, chilean_flamingo:1, flamingo: 1, blue_footed_booby: 2, snowy_owl: 6, penguin: 2, peregrine: 4, california_condor: 1, andean_condor: 1, eagle_owl: 3, emu: 8, cassowary: 4,
  dodo: 1, crowned_crane: 3, red_crowned_crane: 2, golden_pheasant: 5, sandhill_crane: 2, shoebill: 2, pelican: 2, brown_pelican: 3, australian_pelican: 2, black_swan: 5, scarlet_ibis: 2, secretary_bird: 2, bald_eagle: 2,
  painted_stork: 3, roadrunner: 4, great_grey_owl: 4, peafowl: 5, guineafowl: 9, wild_turkey: 10, trumpeter_swan: 5, black_necked_swan: 5, canada_goose: 5, nene: 4, bar_headed_goose: 5,
  cockatoo: 2, toucan: 3, kookaburra: 3, kingfisher: 6, puffin: 1, macaw: 3, hyacinth: 2, lorikeet: 2, hornbill: 2, barn_owl: 5, american_kestrel: 5, kestrel: 5,
  leopard_gecko: 2, marine_iguana: 3, box_turtle: 4, radiated_tortoise: 4, thorny_devil: 6, gila_monster: 5, citipati: 12, tyrannosaurus: 6, giganotosaurus: 6, acrocanthosaurus: 6,
};
const SHELLS: Partial<Record<SpeciesId, string>> = {
  ostrich: '#F3E6C4', emu: '#2F5B52', cassowary: '#8FBF6A', citipati: '#6FA79B', blue_footed_booby: '#D6E6E4', chilean_flamingo:'#F3EBDD', flamingo: '#F4F1E8', peregrine: '#C27B52', kestrel: '#CF9668', american_kestrel: '#E7CDB0',
  red_crowned_crane: '#BD9D70', golden_pheasant: '#D7B780', guineafowl: '#DDBB8C', peafowl: '#EAD9B6', wild_turkey: '#E9D8B8', mallard: '#CBD6BE', pintail: '#CDD3B4', shoveler: '#D5D9C0', black_swan: '#D3DFCB', crowned_crane: '#CFE2E6', sandhill_crane: '#CDBB93', roadrunner: '#F3EEE2',
  secretary_bird: '#EDF1EE', scarlet_ibis: '#C9CDAF', dodo: '#EFE9DA', velociraptor: '#7FA5A0', utahraptor: '#86A59B', triceratops: '#E7D3A8', tyrannosaurus: '#D9C29A', parasaurolophus: '#DCC8A8',
};
const SPOTTED = new Set<SpeciesId>(['peregrine', 'kestrel', 'american_kestrel', 'wild_turkey', 'guineafowl', 'red_crowned_crane', 'sandhill_crane', 'scarlet_ibis', 'shoebill',
  'triceratops', 'tyrannosaurus', 'allosaurus', 'spinosaurus', 'parasaurolophus', 'corythosaurus', 'lambeosaurus', 'styracosaurus', 'velociraptor', 'utahraptor']);
const HADROSAURS = new Set<SpeciesId>(['parasaurolophus', 'corythosaurus', 'lambeosaurus']);

export function nestLook(id: SpeciesId): NestLook {
  const n = nestingOf(id)!, bird = n.sits && id !== 'reticulated_python' || n.place !== 'ground', left = n.keeper === 'nobody', ring = id === 'citipati' || id === 'velociraptor' || id === 'utahraptor';
  const bed: Bed = id === 'flamingo' || id === 'chilean_flamingo' ? 'turret' : n.kind === 'stones' ? 'pebbles' : n.kind === 'sticks' ? (n.sits ? 'woven' : 'heap') : n.sits ? 'scrape' : 'mound';
  return { bed, ring, eggs: CLUTCH[id] ?? (bird ? 7 : 10), color: SHELLS[id] ?? (bird ? '#F6F0E2' : '#EFE8D6'), speckled: SPOTTED.has(id), buried: left ? 0.5 : bed === 'mound' ? 0.32 : bed === 'heap' ? 0.2 : 0.1,
    round: ring ? 0.46 : bird || HADROSAURS.has(id) || /tortoise|turtle|sulcata/.test(id) ? 0.76 : 0.62 };
}
/** From the middle to the rim, and the length of an egg, for an animal drawn this long. Eggs are larger than life, as small animals are. */
export function nestSize(id: SpeciesId, length: number): { rim: number; egg: number } {
  const { bed, eggs } = nestLook(id), sits = nestingOf(id)!.sits, scaly = bed === 'heap' || !sits && length < 2 && bed === 'mound';
  const egg = Math.min(0.21, (0.05 + 0.07 * length) * (scaly ? 0.72 : 1));
  return { egg, rim: Math.min(0.5, bed === 'turret' ? 0.2 : Math.max(0.12 + 0.2 * length, egg * (1.1 + 0.62 * Math.sqrt(eggs)))) };
}
/** Where each egg lies: along and across, and up, in egg lengths, with the way it points. The last few of a large clutch lie on top of the others. */
export function clutch(look: NestLook, seed: number): { x: number; z: number; up: number; turn: number }[] {
  const r = seeded(seed + 1), pile = look.eggs > 7 && !look.ring ? Math.floor(look.eggs / 4) : 0, low = look.eggs - pile;
  return Array.from({ length: look.eggs }, (_, i) => {
    if (look.ring) { const a = (i / look.eggs) * TAU + 0.12 * (r() - 0.5), d = i % 2 ? 1.18 : 1.34; return { x: Math.cos(a) * d, z: Math.sin(a) * d, up: 0, turn: -a + 0.16 * (r() - 0.5) }; }
    const top = i >= low, k = top ? i - low : i, n = top ? pile : low, d = n === 1 ? 0 : (n < 4 ? 0.44 : 0.5 * Math.sqrt(k + 0.6)) * (look.round + 0.24) * (n < 4 ? Math.sqrt(n / 2) : 1);
    const a = seed + (n < 4 ? k * TAU / n : k * 2.4) + (top ? 1.1 : 0);
    // Two or three lie side by side, more of them any way they rolled.
    return { x: Math.cos(a) * d, z: Math.sin(a) * d, up: top ? look.round * 0.66 : 0, turn: n < 4 ? -a + Math.PI / 2 + 0.5 * (r() - 0.5) : r() * TAU };
  });
}

/* ------------------------------------------------------------------ beds */
/** Floor of each bed under the eggs, in rims. */
export const FLOOR: Record<Bed, number> = { scrape: 0.03, mound: 0.16, turret: 0.42, woven: 0.07, heap: 0.31, pebbles: 0.05 };
const SOIL = ['#D7B482', '#D2AD74', '#CEB990'], REED = ['#8B6132', '#B78341', '#CB9A52', '#DAB567'], TWIG = ['#704C35', '#865735', '#A87C4D'], LEAVES = ['#54783A', '#7C9A41', '#63803B', '#A38254'], STONE = ['#94958C', '#AA9A80', '#85887C', '#A99E8C', '#797A72'];
/** How high a profile stands so far from the middle. */
const lie = (l: readonly V2[], d: number) => { for (let i = 1; i < l.length; i++) if (d >= l[i][0]) { const [p, q] = [l[i - 1], l[i]]; return q[1] + (p[1] - q[1]) * Math.min(1, (d - q[0]) / (p[0] - q[0])); } return l[l.length - 1][1]; };
/** Bent stalks laid round on the bed below, each over the one before. */
function weave(k: Kit, below: readonly V2[], n: number, seed: number, at: number, wide: number, thick: number, tones: readonly string[], loose = 1) {
  const r = seeded(seed);
  for (let j = 0; j < n; j++) {
    const a = r() * TAU, d = at + (r() - 0.5) * wide, lift = thick * (0.3 + 2.2 * r()), half = 0.22 + 0.3 * r(), lean = (r() - 0.5) * 0.36 * loose;
    const p = (v: number): V3 => { const q = d + lean * v + 0.05 * v * v, e = Math.abs(v) / half; return [q * Math.cos(a + v), Math.max(0.01, lie(below, q)) + lift + thick * 1.4 * e * e, q * Math.sin(a + v)]; };
    const tone = tones[j % tones.length]; k.add(rod(p(-half), p(-half / 3), thick * 0.8, 4), tone); k.add(rod(p(-half / 3), p(half / 3), thick, 4), tone); k.add(rod(p(half / 3), p(half), thick, 4, thick * 0.5), tone);
  }
}
/** Specks thrown about: grit, chips of shell, down. */
function litter(k: Kit, n: number, seed: number, from: number, to: number, size: number, tones: readonly string[], y = 0.02) {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) { const a = r() * TAU, d = from + r() * (to - from), s = size * (0.5 + r()); k.add(orb(1, 6, 3), tones[i % tones.length], { p: [d * Math.cos(a), y, d * Math.sin(a)], s: [s, s * 0.4, s * 0.75], r: [0, i * 1.7, 0.2 * Math.sin(i)] }); }
}
/** Earth thrown up in a ring: a profile from the outside in, uneven all the way round, in a tone for each stretch of it. */
function dug(k: Kit, profile: V2[], tones: readonly string[], seed: number, wob = 0.05, seg = 26) {
  const r = seeded(seed), bumps = Array.from({ length: 3 }, (_, i) => [i * 2 + 2, r() * TAU, 0.5 + r()]);
  const rings = profile.map(([d, y]) => Array.from({ length: seg }, (_, j): V3 => {
    const a = (j / seg) * TAU, n = bumps.reduce((s, [f, at, w]) => s + w * Math.sin(f * a + at), 0) / 3 * wob, q = d * (1 + n + (r() - 0.5) * wob * 0.6); return [q * Math.cos(a), y > 0 ? y * (1 + n * 2.4) + (r() - 0.5) * wob * 0.16 : y, q * Math.sin(a)];
  }));
  const sets: V3[][][] = tones.map(() => []);
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < seg; j++) { const n = (j + 1) % seg; sets[Math.min(tones.length - 1, Math.floor(i / (rings.length - 1) * tones.length))].push([rings[i][j], rings[i + 1][j], rings[i + 1][n], rings[i][n]]); }
  sets[tones.length - 1].push(...rings[rings.length - 1].map((p, j, l): V3[] => [[0, profile[profile.length - 1][1], 0], l[(j + 1) % seg], p]));
  sets.forEach((q, i) => { if (q.length) upper(k, q, tones[i]); });
}

const WOVEN: V2[] = [[1.04, -0.1], [0.98, 0.04], [0.88, 0.13], [0.78, 0.15], [0.64, 0.1], [0.45, 0.07], [0.2, 0.06]], HEAP: V2[] = [[1.16, -0.12], [1.02, 0.05], [0.88, 0.19], [0.74, 0.31], [0.62, 0.38], [0.5, 0.37], [0.36, 0.32], [0.18, 0.31]];
const BEDS: Record<Bed, (k: Kit) => void> = {
  // Kicked out with the feet: a shallow ring, with scratches running out of it.
  scrape(k) {
    dug(k, [[1.2, -0.1], [1.06, 0.015], [0.94, 0.085], [0.82, 0.12], [0.72, 0.1], [0.6, 0.06], [0.4, 0.035], [0.18, 0.03]], [SOIL[0], SOIL[2], SOIL[1], '#BCAA83'], 5, 0.13);
    litter(k, 24, 71, 0.72, 1.12, 0.05, SOIL, 0.02); litter(k, 10, 72, 0.8, 1.2, 0.04, STONE); litter(k, 9, 33, 0.3, 0.75, 0.035, ['#F1EADB', '#D7B482'], 0.05);
  },
  // Buried and scraped open again on top.
  mound(k) {
    dug(k, [[1.2, -0.1], [1.06, 0.02], [0.9, 0.12], [0.76, 0.22], [0.66, 0.26], [0.56, 0.24], [0.46, 0.17], [0.22, 0.16]], [SOIL[0], SOIL[2], SOIL[1], '#BCAA83'], 11, 0.15);
    litter(k, 34, 52, 0.84, 1.2, 0.06, SOIL, 0.02); litter(k, 26, 8, 0.52, 0.78, 0.07, SOIL, 0.19); litter(k, 9, 53, 0.9, 1.25, 0.05, [...STONE, ...TWIG], 0.01);
  },
  // A flamingo piles mud up with its bill, a beakful at a time.
  turret(k) {
    dug(k, [[1.25, -0.1], [1.12, 0.06], [1.02, 0.2], [0.96, 0.34], [0.93, 0.48], [0.86, 0.56], [0.74, 0.54], [0.55, 0.45], [0.25, 0.42]], ['#8F6C49', '#A38254', '#AF8F66', '#987556'], 7, 0.045);
    const r = seeded(4); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 0.04 + 0.44 * (i / 26), d = 1.12 - y * 0.32, s = 0.11 + 0.05 * r(); rock(k, d * Math.cos(a), y - 0.05, d * Math.sin(a), s, s * 0.85, s, ['#896748', '#987556', '#8F6C49'][i % 3], i + 40); }
    litter(k, 8, 14, 1.15, 1.5, 0.07, ['#796148', '#8F6C49'], 0);
  },
  woven(k) {
    dug(k, WOVEN, [REED[0], REED[0], '#A38254'], 17, 0.05, 20);
    weave(k, WOVEN, 26, 9, 0.98, 0.26, 0.026, TWIG, 1.6); weave(k, WOVEN, 64, 3, 0.86, 0.3, 0.022, REED); weave(k, WOVEN, 20, 21, 0.5, 0.42, 0.012, ['#DAB567', '#C7A469'], 2);
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; fan(k, [1.02 * Math.cos(a), 0.01, 1.02 * Math.sin(a)], 0.24, 0.2, 5, ['#63803B', '#7E9A40', '#95A747'], i + 60, 0.034); }
  },
  // Leaves and stalks raked together to rot and keep the eggs warm.
  heap(k) {
    dug(k, HEAP, ['#6B4A28', '#7B5039', '#876749'], 23, 0.13);
    weave(k, HEAP, 44, 5, 0.9, 0.44, 0.022, [...REED, TWIG[1], '#63803B'], 2); weave(k, HEAP, 22, 31, 0.58, 0.2, 0.017, REED, 1.4);
    const r = seeded(77), leaves: V3[][][] = LEAVES.map(() => []);
    for (let i = 0; i < 120; i++) {
      const a = r() * TAU, d = 0.5 + 0.64 * Math.sqrt(r()), w = 0.07 + 0.08 * r(), b = r() * TAU, c = Math.cos(b), s = Math.sin(b), lift = 0.02 + 0.045 * r();
      const at = (u: number, v: number, h = 0): V3 => { const x = d * Math.cos(a) + u * c - v * s, z = d * Math.sin(a) + u * s + v * c; return [x, Math.max(0.01, lie(HEAP, Math.hypot(x, z))) + lift + h, z]; };
      leaves[i % LEAVES.length].push([at(-w, 0), at(-w * 0.1, w * 0.42, 0.012), at(w, 0), at(-w * 0.1, -w * 0.42, 0.012)]);
    }
    leaves.forEach((q, i) => upper(k, q, LEAVES[i]));
  },
  // A ring of stones, carried there one at a time, on a floor of small ones.
  pebbles(k) {
    dug(k, [[0.98, -0.1], [0.9, 0.03], [0.6, 0.045], [0.3, 0.035]], ['#A99E8C', '#BCAA83'], 29, 0.05, 20);
    const r = seeded(12);
    for (const [n, d, y, size] of [[17, 0.86, 0, 0.17], [13, 0.78, 0.1, 0.13], [9, 1.06, 0, 0.09]] as const) for (let i = 0; i < n; i++) { const a = (i + 0.4 * r()) / n * TAU + y * 9, q = d + (r() - 0.5) * 0.1, s = size * (0.8 + 0.45 * r()); rock(k, q * Math.cos(a), y, q * Math.sin(a), s * 1.12, s * (0.8 + 0.3 * r()), s, STONE[Math.floor(r() * STONE.length)], i + n); }
    litter(k, 24, 19, 0.08, 0.66, 0.05, STONE, 0.03);
  },
};
export const bedModel = (bed: Bed): THREE.BufferGeometry => { const k = new Kit(); BEDS[bed](k); return k.build(); };

/* ------------------------------------------------------------------ eggs */
/** How wide the shell is along its length, -0.5 to 0.5, with the blunt end forward. 1 at the widest. */
const girth = (x: number) => Math.sqrt(Math.max(0, 1 - 4 * x * x)) * (1 + 0.22 * x) / 1.006;
/** A point on the shell: along it, round it from straight up, and how far off the surface. */
const skin = (x: number, a: number, out = 1): V3 => [x * out, 0.5 * girth(x) * out * Math.cos(a), 0.5 * girth(x) * out * Math.sin(a)];
/** One egg, lying on its side about its own middle, as wide as it is long until it is scaled. White, so that it takes any tint. */
export function eggModel(shell: Shell): THREE.BufferGeometry {
  const k = new Kit(), WHITE = '#FFFFFF', INK = '#3A2A1C', r = seeded(8);
  const patch = (x: number, a: number, w: number, h: number, tone: string, n = 6, out = 1.012) => { const q: V3[] = Array.from({ length: n }, (_, i) => { const t = -(i / n) * TAU, s = 0.75 + 0.5 * r(); return skin(x + w * s * Math.cos(t), a + h * s * Math.sin(t), out); }); k.sheet([q], tone); };
  if (shell === 'empty') {
    // Half a shell with a torn edge, lying open.
    const N = 14, R = 5, at = (i: number, j: number, out = 1): V3 => { const x = -0.5 + (i / R) * (0.52 + (i === R ? 0.1 * (j % 2 ? 1 : -1) * (0.6 + 0.4 * Math.sin(j * 5)) : 0)); return skin(x, (j / N) * TAU, out); };
    const side = (out: number): V3[][] => Array.from({ length: R * N }, (_, m) => { const i = Math.floor(m / N), j = m % N; return [at(i, j, out), at(i + 1, j, out), at(i + 1, j + 1, out), at(i, j + 1, out)]; });
    k.sheet(side(1), WHITE); k.sheet(side(0.94), '#E8DCC4'); return k.build();
  }
  const g = orb(0.5, 16, 10), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) - 0.5, w = 1 + 0.22 * y; p.setXYZ(i, y, p.getX(i) * w / 1.006, -p.getZ(i) * w / 1.006); }
  k.add(g, WHITE);
  if (shell === 'speckled') for (let i = 0; i < 40; i++) { const x = -0.45 + 0.9 * r(), s = (0.012 + 0.03 * r() * r()); patch(x, r() * TAU, s, s * 2 / Math.max(0.3, girth(x)), i % 3 ? '#8A6242' : '#5F4432', 5); }
  if (shell === 'cracked' || shell === 'broken') {
    // The crack runs round the middle in a zigzag, and at the last a piece of the shell has gone.
    const all = shell === 'broken', reach = all ? Math.PI : 1.25, n = all ? 26 : 12, line = (pts: [number, number][], wide: number) => k.sheet(pts.slice(1).map(([x, a], i) => { const [u, b] = pts[i], e = (i + 1 === pts.length - 1 ? 0.2 : 1) * wide, f = (i ? 1 : 0.2) * wide; return [skin(u - f, b, 1.014), skin(u + f, b, 1.014), skin(x + e, a, 1.014), skin(x - e, a, 1.014)]; }), INK);
    const zig = Array.from({ length: n + 1 }, (_, i): [number, number] => [0.1 + (i % 2 ? 0.062 : -0.045) * (0.6 + 0.8 * r()), -reach + (i / n) * 2 * reach]); line(zig, all ? 0.02 : 0.015);
    line([[0.1, 0.25], [0.2, 0.42], [0.26, 0.3], [0.36, 0.55]], 0.012); line([[0.06, -0.3], [-0.06, -0.5], [-0.1, -0.38], [-0.24, -0.62]], 0.012);
    if (all) { patch(0.13, 0.1, 0.11, 0.34, INK, 7, 1.02); line([[0, 0.6], [-0.14, 0.86], [-0.2, 0.72], [-0.34, 1]], 0.012); }
  }
  return k.build();
}
