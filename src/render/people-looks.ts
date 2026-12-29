// Who is wearing what. A day at the zoo in the early 2000s: T-shirts in every color, shorts, jeans, sundresses, caps, sunglasses and
// backpacks. Staff are told apart by color first, hat second, and what they carry third.
import * as THREE from 'three';
import type { GuestMember, StaffRole } from '../core/types.ts';
import { hash2 } from '../core/rng.ts';
import { ADULT, PART_IDS, type PartId } from './people-parts.ts';

export type Weather = 'cold' | 'mild' | 'warm';
/** Which joint a part hangs from. `ground` goes ahead of the feet, for what is pushed. */
export const JOINT = { thighL: 0, thighR: 1, shinL: 2, shinR: 3, torso: 4, skirt: 5, armL: 6, armR: 7, head: 8, handL: 9, handR: 10, back: 11, hair: 12, ground: 13 } as const;
export type Joint = keyof typeof JOINT;
export interface Piece { part: PartId; kind: number; joint: number; dye: Float32Array }
export interface Outfit { pieces: Piece[]; size: number; head: number; girth: number; stoop: number; hatted: boolean; skirted: boolean; camera: boolean; bag: boolean }

const cache = new Map<string, number[]>(), col = new THREE.Color();
const lin = (hex: string) => { let c = cache.get(hex); if (!c) { col.set(hex); cache.set(hex, c = [col.r, col.g, col.b]); } return c; };
const dye = (a: string, b = a, c = a) => new Float32Array([...lin(a), ...lin(b), ...lin(c)]);
export const piece = (part: PartId, joint: Joint, a: string, b = a, c = a): Piece => ({ part, kind: PART_IDS.indexOf(part), joint: JOINT[joint], dye: dye(a, b, c) });

const SKIN = ['#FBDFC9', '#F6CDAD', '#EDBB92', '#D9A077', '#BE8459', '#96633F', '#704630'];
const HAIR = ['#2B2023', '#4A2F22', '#7A4C2B', '#A8743A', '#E8BE62', '#B4502B'], GREY = ['#E4E1DC', '#C4C0BC', '#F2EEE8', '#A9A4A0'];
const SHIRT = ['#E8403A', '#2F7FD6', '#FFC62B', '#3FAE4F', '#F7F7F4', '#F0762B', '#8E4FC0', '#27B3B8', '#F56FA6', '#1F3F78', '#9AD04A', '#B0B7BD', '#C22F55'];
const JEANS = ['#3F62A0', '#5B82BC', '#2C4678', '#6E93C6', '#4A5A74'], SHORTS = ['#C8AC78', '#3F62A0', '#8C7A56', '#E6DCC4', '#4F5B4A', '#2F3E5C', '#D8574A', '#7F8790'];
const DRESS: [string, string][] = [['#F56FA6', '#FFFFFF'], ['#FFD23B', '#F0762B'], ['#3CB8D8', '#FFFFFF'], ['#8FD04F', '#FFFFFF'], ['#F2584A', '#FFE0D0'], ['#A66BD4', '#F3DDFF'], ['#FFFFFF', '#F56FA6'], ['#2F7FD6', '#BFE3FF'], ['#FF9A4A', '#FFF1D0']];
const JACKET = ['#D83A34', '#2E6FC0', '#F2A32C', '#3C8F4A', '#7A4FA8', '#22A0A6', '#5A6470', '#E26A9C', '#274B7A'];
const BRIGHT = ['#E8403A', '#FFC62B', '#2F7FD6', '#3FAE4F', '#F56FA6', '#F0762B', '#FFFFFF', '#8E4FC0'], SHOE = ['#FFFFFF', '#F4F4F4', '#3C3F46', '#E8403A', '#2F7FD6', '#8A5A34', '#F56FA6'];
const pickOf = <T>(a: readonly T[], look: number, salt: number): T => a[Math.floor(hash2(look, salt, 77) * a.length)];

const HATS: ReadonlySet<PartId> = new Set(['brim', 'cap', 'beanie', 'hood']);
const wears = (p: Piece[]) => ({ hatted: p.some(e => HATS.has(e.part)), skirted: p.some(e => e.part === 'skirt' || e.part === 'coat' || e.part === 'poncho') });
const SIDES = ['L', 'R'] as const;
const trousers = (p: Piece[], cloth: string, shoe: string, cuff = cloth) => { for (const s of SIDES) p.push(piece('thigh', `thigh${s}`, cloth), piece('shin', `shin${s}`, cloth, cuff, shoe)); };
const shorts = (p: Piece[], cloth: string, skin: string, sock: string, shoe: string) => { for (const s of SIDES) p.push(piece('shorts', `thigh${s}`, cloth, skin), piece('shin', `shin${s}`, skin, sock, shoe)); };
const bare = (p: Piece[], skin: string, sock: string, shoe: string) => { for (const s of SIDES) p.push(piece('thigh', `thigh${s}`, skin), piece('shin', `shin${s}`, skin, sock, shoe)); };
const arms = (p: Piece[], sleeve: string, fore: string, hand: string) => { for (const s of SIDES) p.push(piece('arm', `arm${s}`, sleeve, hand, fore)); };

export function guestOutfit(m: GuestMember, group: number, weather: Weather, safari = false): Outfit {
  const L = Number.isInteger(m.look) ? m.look : Math.floor(m.look * 1e9), h = (salt: number) => hash2(L, salt, 5), child = m.kind === 'child', old = m.kind === 'senior', p: Piece[] = [];
  // Families resemble each other; their taste in clothes is their own.
  const base = Math.floor(hash2(group, 1, 9) * SKIN.length), skin = SKIN[Math.max(0, Math.min(SKIN.length - 1, base + Math.floor(h(1) * 3) - 1))], hair = old ? pickOf(GREY, L, 2) : HAIR[base > 3 ? Math.floor(h(2) * 2) : Math.floor((hash2(group, 2, 9) * 4 + h(2) * 2.99))], she = h(3) < 0.5;
  const shoe = pickOf(SHOE, L, 4), size = ADULT * (child ? 0.56 + h(5) * 0.19 : (old ? 0.95 : 1) * (she ? 0.95 : 1) * (0.96 + h(5) * 0.08)), accent = pickOf(BRIGHT, L, 6), shirt = pickOf(SHIRT, L, 7), hoops = h(21) < (child ? 0.38 : 0.16), print = h(33) < 0.45, other = print || hoops ? (shirt === '#F7F7F4' ? accent : '#FFFFFF') : shirt;      // some shirts have a picture on them
  if (weather === 'cold') {
    const coat = pickOf(JACKET, L, 7); trousers(p, pickOf(JEANS, L, 8), '#5A4030'); p.push(piece('torso', 'torso', coat, accent, coat)); arms(p, coat, coat, h(9) < 0.7 ? accent : skin); if (h(22) < 0.4) p.push(piece('skirt', 'skirt', coat, coat));
  } else {
    const dress = she && h(11) < (weather === 'warm' ? 0.42 : 0.2), jacket = !dress && weather === 'mild' && h(9) < 0.45 ? pickOf(JACKET, L, 10) : '';
    if (dress) { const [cloth, hem] = pickOf(DRESS, L, 7); bare(p, skin, h(23) < 0.5 ? '#FFFFFF' : skin, shoe); p.push(piece('torso', 'torso', cloth, hem, cloth), piece('skirt', 'skirt', cloth, hem)); arms(p, weather === 'warm' ? skin : cloth, skin, skin); }
    else {
      const long = weather === 'mild' ? h(24) < 0.7 : h(24) < (old ? 0.6 : 0.3), cloth = long ? pickOf(JEANS, L, 8) : pickOf(SHORTS, L, 8); if (long) trousers(p, cloth, shoe); else if (she && h(25) < 0.2) { bare(p, skin, '#FFFFFF', shoe); p.push(piece('skirt', 'skirt', cloth, cloth)); } else shorts(p, cloth, skin, h(26) < 0.75 ? '#FFFFFF' : skin, shoe);
      p.push(piece(hoops && !jacket ? 'stripes' : 'torso', 'torso', jacket || shirt, jacket ? shirt : other, cloth)); arms(p, jacket || shirt, jacket || skin, skin);
    }
  }
  p.push(piece('head', 'head', skin));
  const curly = base > 3 && h(27) < 0.4, style: PartId = curly ? 'curls' : she && !(old && h(14) < 0.6) ? (h(15) < 0.42 ? 'ponytail' : 'hairLong') : 'hairShort'; p.push(piece(style, 'hair', hair, accent));
  const hat = h(16);
  if (safari) p.push(piece('brim', 'head', '#FACB64', '#226449'));
  else if (weather === 'cold') { if (hat < 0.55 || child) p.push(piece('beanie', 'head', accent, '#FFFFFF', pickOf(BRIGHT, L, 17))); }
  else if (hat < (child ? 0.42 : old ? 0.3 : weather === 'warm' ? 0.36 : 0.22)) p.push(piece('cap', 'head', pickOf(BRIGHT, L, 17), pickOf(BRIGHT, L, 18))); else if (she && !child && weather === 'warm' && hat < 0.46) p.push(piece('brim', 'head', pickOf(['#FFFFFF', '#F9B8CF', '#BFE3FF', '#FFE27A'], L, 17), accent));
  if (weather === 'warm' && !child && h(28) < 0.34) p.push(piece('shades', 'head', '#26262C', pickOf(['#26262C', '#E8403A', '#FFFFFF'], L, 29)));
  if (h(30) < (child ? 0.3 : old ? 0.12 : 0.3)) p.push(piece('backpack', 'back', pickOf(BRIGHT, L, 31) === '#FFFFFF' ? '#2F7FD6' : pickOf(BRIGHT, L, 31), '#3A3F48'));
  return { pieces: p, size, ...wears(p), head: child ? 1.42 - (size / ADULT - 0.56) * 0.7 : 1.14, girth: child ? 1.08 : old ? 1.08 : (she ? 0.92 : 1) * (0.94 + h(32) * 0.22), stoop: old ? 0.12 : 0, camera: !child && h(19) < 0.4, bag: she && !child && h(20) < 0.4 };
}

const PONCHO = ['#FFD23B', '#2F7FD6', '#E0362E', '#D9EAEE'];
/** Does this guest have a poncho along for the rain? */
export const hasPoncho = (look: number) => hash2(look, 81, 77) < 0.6;
/** The same clothes with a poncho over them. The hood takes the place of a hat, and a backpack stays dry underneath. */
export function rainwear(o: Outfit, look: number): Outfit {
  const cloth = pickOf(PONCHO, look, 82), p = o.pieces.filter(e => !HATS.has(e.part) && e.part !== 'backpack').map(e => e.part === 'ponytail' || e.part === 'curls' ? { ...e, part: 'hairShort' as const, kind: PART_IDS.indexOf('hairShort') } : e);
  p.push(piece('poncho', 'torso', cloth), piece('hood', 'head', cloth)); return { ...o, pieces: p, ...wears(p) };
}

/** Uniforms read by color first, hat second, tool third. */
export function staffOutfit(role: StaffRole, seed: number, weather: Weather): Outfit {
  const h = (salt: number) => hash2(seed, salt, 31), skin = pickOf(SKIN, seed, 40), hair = h(41) < 0.15 ? pickOf(GREY, seed, 42) : pickOf(HAIR, seed, 42), she = h(43) < 0.45, p: Piece[] = [], cold = weather === 'cold', style: PartId = she ? 'ponytail' : 'hairShort';
  if (role === 'keeper') { const khaki = '#C9A765', dark = '#9C7A42'; if (cold) trousers(p, khaki, '#6B4226'); else shorts(p, khaki, skin, '#8A9A5A', '#6B4226'); p.push(piece('torso', 'torso', khaki, '#3E8E45', dark), piece('head', 'head', skin), piece(style, 'hair', hair, '#3E8E45'), piece('brim', 'head', '#B8924F', '#5A4022')); arms(p, khaki, cold ? khaki : skin, skin); }
  else if (role === 'groundskeeper') { const blue = '#2F6CC0', shirt = '#FFD23B'; trousers(p, blue, '#5A3E28'); p.push(piece('torso', 'torso', shirt, shirt, blue), piece('bib', 'torso', blue, '#F2D27A'), piece('head', 'head', skin), piece(style, 'hair', hair, blue), piece('cap', 'head', blue, '#1F4F96')); arms(p, shirt, cold ? shirt : skin, skin); }
  else if (role === 'aquarist') { const suit = '#1D2C4A', trim = '#1FB5E0'; for (const s of SIDES) p.push(piece('thigh', `thigh${s}`, suit), piece('shin', `shin${s}`, suit, trim, suit)); p.push(piece('stripes', 'torso', suit, trim, suit), piece('head', 'head', skin), piece('hairShort', 'hair', hair), piece('shades', 'head', '#7FE0F4', '#1FB5E0')); arms(p, trim, suit, skin); }
  else if (role === 'paleontologist') {
    const clay='#A45131', cream='#F6E3B3', ochre='#D9963F', boot='#70432B';
    trousers(p,'#655342',boot);
    p.push(piece('torso','torso',cream,clay,boot),piece('bib','torso',clay,ochre),
      piece('head','head',skin),piece(style,'hair',hair,cream),piece('brim','head',cream,clay),
      piece('backpack','back',ochre,boot));
    arms(p,cream,cold?cream:skin,skin);
  }
  else if (role === 'vet') { trousers(p, '#5FB3A8', '#FFFFFF'); p.push(piece('torso', 'torso', '#FFFFFF', '#5FB3A8', '#FFFFFF'), piece('coat', 'torso', '#FFFFFF', '#D8372F'), piece('head', 'head', skin), piece(style, 'hair', hair, '#FFFFFF')); arms(p, '#FFFFFF', '#FFFFFF', skin); }
  else { const red = '#E0362E'; if (cold) trousers(p, '#F1E6CC', '#FFFFFF'); else shorts(p, '#F1E6CC', skin, '#FFFFFF', '#FFFFFF'); p.push(piece('torso', 'torso', red, '#FFFFFF', '#F1E6CC'), piece('head', 'head', skin), piece(style, 'hair', hair, red), piece('cap', 'head', red, '#FFFFFF')); arms(p, red, cold ? red : skin, skin); }
  return { pieces: p, size: ADULT * 1.02 * (0.98 + h(44) * 0.05), head: 1.14, girth: she ? 0.95 : 1.03, stoop: 0, ...wears(p), camera: false, bag: false };
}

const BALLOON = ['#E8403A', '#FFD23B', '#2F7FD6', '#3FBF5A', '#F56FA6', '#F0862B', '#A66BD4'], ICE = ['#FF9FC0', '#FFF3D2', '#A6E3B8', '#7A4A30', '#FFD26A', '#F7F7F4'];
export const umbrellaFor = (id: number) => piece('umbrella', 'handR', pickOf(['#E43647', '#385EBF', '#199A95', '#DE54A1', '#FF8412'], id, 91), '#FFF4CB');
export const balloonFor = (id: number) => piece('balloon', 'handR', pickOf(BALLOON, id, 60));
export const foodFor = (look: number) => (hash2(look, 65, 77) < 0.6 ? piece('food', 'handR', pickOf(ICE, look, 61), pickOf(ICE, look, 62), '#D9994E') : piece('cup', 'handR', pickOf(['#E8403A', '#2F7FD6', '#F0862B'], look, 61), '#FFFFFF', pickOf(['#E8403A', '#FFFFFF', '#FFD23B'], look, 62)));
const PLUSH: [string, string, string][] = [['#B5763C', '#F0CF9A', '#8E5A2C'], ['#FAFAF7', '#FFFFFF', '#2A2A2E'], ['#F2932E', '#FFF0D8', '#3A2A20'], ['#9FB0C2', '#DCE4EC', '#8798AC'], ['#F7C948', '#FFF1C4', '#B5722B']];
/** A cuddly animal, or a bag from the gift shop. */
export const souvenirFor = (id: number) => { if (hash2(id, 66, 77) < 0.65) { const [a, b, c] = pickOf(PLUSH, id, 63); return piece('plush', 'handR', a, b, c); } return piece('bag', 'handR', pickOf(['#3FAE4F', '#FFC62B', '#E8403A'], id, 63), '#FFFFFF', '#FFFFFF'); };
export const handbagFor = (look: number) => { const c = pickOf(['#C22F55', '#6B4226', '#F7F7F4', '#22A0A6', '#F0A830'], look, 64); return piece('bag', 'handL', c, '#4A3A35', c); };
/** A stroller, with who sits in it: skin and shirt are the child's own. */
export const strollerFor = (o: Outfit, look: number) => { const s = pickOf(['#E8403A', '#2F7FD6', '#3FAE4F', '#F0862B', '#8E4FC0'], look, 67), hex = (d: Float32Array, i: number) => '#' + col.setRGB(d[i], d[i + 1], d[i + 2]).getHexString(); return piece('stroller', 'ground', s, hex(o.pieces.find(e => e.part === 'head')!.dye, 0), hex((o.pieces.find(e => e.part === 'torso' || e.part === 'stripes') ?? o.pieces[0]).dye, 0)); };
export const TWIG = piece('twig','handR','#744329','#92c04c','#4f9238');
export const CAMERA = piece('camera', 'handR', '#3A2F40');
export const BARROW = [piece('barrow', 'ground', '#4F9A53', '#8D969C', '#5E4727')], BARROW_BY = [piece('barrowBy', 'ground', '#4F9A53', '#8D969C', '#5E4727')];
export const TOOL: Record<'shovel' | 'hammer' | 'bucket' | 'pail' | 'broom' | 'case' | 'flag' | 'notes' | 'bottle', Piece> = {
  shovel: piece('shovel', 'handR', '#C08A4E', '#AEB8BD', '#8A5A34'), hammer: piece('hammer', 'handR', '#C08A4E', '#6F7A80'),
  bottle:piece('flask','handR','#298A92','#FEB643','#FFF6D2'),
  notes:piece('notebook','handR','#873D20','#FFFADE','#4B3124'),
  bucket: piece('bucket', 'handR', '#B9C3C8', '#6DB648', '#7C868C'), pail: piece('bucket', 'handR', '#FFC62B', '#9FC2D6', '#FFFFFF'), broom: piece('broom', 'handR', '#C08A4E', '#E9BE4C', '#8A5A34'),
  case: piece('bag', 'handR', '#FFFFFF', '#D8372F', '#D8372F'), flag: piece('flag', 'handR', '#FF8A1F', '#FFF3CF'),
};
