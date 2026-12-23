// Who is wearing what. 1962: pressed trousers, summer dresses with a contrasting hem, a hat more often than not.
import * as THREE from 'three';
import type { GuestMember, StaffRole } from '../core/types.ts';
import { hash2 } from '../core/rng.ts';
import { PART_IDS, type PartId } from './people-parts.ts';

export type Weather = 'cold' | 'mild' | 'warm';
/** Which joint a part hangs from. */
export const JOINT = { thighL: 0, thighR: 1, shinL: 2, shinR: 3, torso: 4, skirt: 5, armL: 6, armR: 7, head: 8, handL: 9, handR: 10, back: 11, hair: 12 } as const;
export type Joint = keyof typeof JOINT;
export interface Piece { part: PartId; kind: number; joint: number; dye: Float32Array }
export interface Outfit { pieces: Piece[]; size: number; head: number; girth: number; stoop: number; hatted: boolean; skirted: boolean; camera: boolean; bag: boolean }

const cache = new Map<string, number[]>(), col = new THREE.Color();
const lin = (hex: string) => { let c = cache.get(hex); if (!c) { col.set(hex); cache.set(hex, c = [col.r, col.g, col.b]); } return c; };
const dye = (a: string, b = a, c = a) => new Float32Array([...lin(a), ...lin(b), ...lin(c)]);
export const piece = (part: PartId, joint: Joint, a: string, b = a, c = a): Piece => ({ part, kind: PART_IDS.indexOf(part), joint: JOINT[joint], dye: dye(a, b, c) });

const SKIN = ['#F9E0CC', '#F4CFB1', '#E9BB95', '#DAA47C', '#C08A64', '#9C6D4E', '#7B5542'];
const HAIR = ['#2C2228', '#46302A', '#6B4630', '#9A6B3E', '#D8B062', '#8F4129'], GREY = ['#D8D4CF', '#BDB8B4', '#ECE8E2', '#A09A98'];
const SHIRT = ['#FFFFFF', '#F5DE84', '#8CCDD1', '#12797D', '#F48CA1', '#E08650', '#CADD9C', '#F3ECDD', '#D9536B', '#7FA7C9'];
const TROUSER = ['#CDB78C', '#59636F', '#43324E', '#7C6B58', '#EAE3D3', '#3F6D76', '#8D7A9A', '#A66C49'];
const DRESS: [string, string][] = [['#F2476A', '#FFFFFF'], ['#EBD746', '#F2476A'], ['#0F7D81', '#EBD746'], ['#BFE3EA', '#0B6E72'], ['#FFFFFF', '#F2476A'], ['#F08E60', '#FBE7C9'], ['#9FD3B4', '#FFFFFF'], ['#B99CD2', '#FFFFFF'], ['#F6B8C4', '#C9304F'], ['#E9E0CC', '#C9764A']];
const COAT = ['#B8483F', '#2D626A', '#CB9851', '#58436B', '#6E7F4E', '#E6DFCF', '#3E5272', '#D9774A', '#8E2F4B'];
const KNIT = ['#F2476A', '#E9D43A', '#0F7D81', '#FFFFFF', '#E08650', '#8CCDD1'];
const LEATHER = ['#4A2E2A', '#2F2430', '#7A4B34', '#FFFFFF', '#A3343F'];
const pickOf = <T>(a: readonly T[], look: number, salt: number): T => a[Math.floor(hash2(look, salt, 77) * a.length)];

const wears = (p: Piece[]) => ({ hatted: p.some(e => e.part === 'brim' || e.part === 'cap' || e.part === 'beanie'), skirted: p.some(e => e.part === 'skirt') });
/** Trousers or bare legs, socks and shoes. */
function legs(p: Piece[], thigh: string, shin: string, sock: string, shoe: string) { for (const s of ['L', 'R'] as const) { p.push(piece('thigh', `thigh${s}`, thigh)); p.push(piece('shin', `shin${s}`, shin, sock, shoe)); } }
const arms = (p: Piece[], sleeve: string, fore: string, hand: string) => { for (const s of ['L', 'R'] as const) p.push(piece('arm', `arm${s}`, sleeve, hand, fore)); };

export function guestOutfit(m: GuestMember, group: number, weather: Weather): Outfit {
  const L = Number.isInteger(m.look) ? m.look : Math.floor(m.look * 1e9), h = (salt: number) => hash2(L, salt, 5), child = m.kind === 'child', old = m.kind === 'senior', p: Piece[] = [];
  // Families resemble each other; their taste in clothes is their own.
  const base = Math.floor(hash2(group, 1, 9) * SKIN.length), skin = SKIN[Math.max(0, Math.min(SKIN.length - 1, base + Math.floor(h(1) * 3) - 1))], hair = old ? pickOf(GREY, L, 2) : HAIR[base > 3 ? Math.floor(h(2) * 2) : Math.floor((hash2(group, 2, 9) * 4 + h(2) * 2.99))], she = h(3) < 0.5;
  const shoe = pickOf(LEATHER, L, 4), size = child ? 0.6 + h(5) * 0.16 : (old ? 0.95 : 1) * (she ? 0.95 : 1) * (0.96 + h(5) * 0.08), accent = pickOf(KNIT, L, 6);
  let sleeve: string;
  if (weather === 'cold') {
    const coat = pickOf(COAT, L, 7), leg = she && !child ? '#4A3A48' : pickOf(TROUSER, L, 8);
    legs(p, leg, leg, leg, pickOf(LEATHER, L, 4) === '#FFFFFF' ? '#4A2E2A' : shoe); p.push(piece('torso', 'torso', coat, accent, coat), piece('skirt', 'skirt', coat, coat)); arms(p, coat, coat, h(9) < 0.5 ? accent : skin); sleeve = coat;
  } else if (she) {
    const [dress, hem] = pickOf(DRESS, L, 7), cardigan = weather === 'mild' && h(9) < 0.75 ? pickOf(COAT, L, 10) : '', capri = !child && !old && h(11) < 0.28;
    if (capri) { const t = pickOf(TROUSER, L, 8); legs(p, t, t, skin, shoe); p.push(piece('torso', 'torso', cardigan || pickOf(SHIRT, L, 12), '#FFFFFF', t)); }
    else { legs(p, skin, skin, child ? '#FFFFFF' : skin, shoe); p.push(piece('torso', 'torso', cardigan || dress, cardigan ? dress : hem, hem), piece('skirt', 'skirt', dress, hem)); }
    sleeve = cardigan || (capri ? pickOf(SHIRT, L, 12) : dress); arms(p, sleeve, cardigan ? cardigan : skin, skin);
  } else {
    const shirt = pickOf(SHIRT, L, 7), t = pickOf(TROUSER, L, 8), jacket = weather === 'mild' && h(9) < 0.6 ? pickOf(COAT, L, 10) : '', shorts = child && weather === 'warm';
    legs(p, t, shorts ? skin : t, shorts ? '#FFFFFF' : t, shoe); p.push(piece('torso', 'torso', jacket || shirt, jacket ? shirt : h(13) < 0.3 ? accent : shirt, '#3E2F3A')); sleeve = jacket || shirt; arms(p, sleeve, jacket || skin, skin);
  }
  p.push(piece('head', 'head', skin));
  const long = she && !(old && h(14) < 0.4); p.push(piece(long ? 'hairLong' : 'hairShort', 'hair', hair, h(15) < 0.45 ? accent : hair));
  const hat = h(16);
  if (weather === 'cold') { if (hat < 0.3 || child) p.push(piece('beanie', 'head', accent, '#FFFFFF', pickOf(KNIT, L, 17))); else if (hat < (she ? 0.55 : 0.85)) p.push(piece('brim', 'head', she ? sleeve : '#5C5148', she ? accent : '#2F2430')); }
  else if (child) { if (!she && hat < 0.5) p.push(piece('cap', 'head', pickOf(KNIT, L, 17), pickOf(COAT, L, 18))); else if (she && weather === 'warm' && hat < 0.25) p.push(piece('brim', 'head', '#F0DDAA', accent)); }
  else if (hat < (old ? 0.7 : weather === 'warm' ? 0.42 : 0.3)) p.push(piece('brim', 'head', weather === 'warm' ? '#F0DDAA' : she ? pickOf(COAT, L, 17) : '#7A6A5C', she ? accent : '#43324E'));
  return { pieces: p, size, ...wears(p), head: child ? 1.32 : 1, girth: child ? 1.08 : old ? 1.1 : she ? 0.92 : 1, stoop: old ? 0.13 : 0, camera: !child && h(19) < 0.35, bag: she && !child && h(20) < 0.6 };
}

/** Uniforms read by colour first, hat second, tool third. */
export function staffOutfit(role: StaffRole, seed: number, weather: Weather): Outfit {
  const h = (salt: number) => hash2(seed, salt, 31), skin = pickOf(SKIN, seed, 40), hair = h(41) < 0.15 ? pickOf(GREY, seed, 42) : pickOf(HAIR, seed, 42), she = h(43) < 0.45, p: Piece[] = [], cold = weather === 'cold';
  const lagoon = '#0B7579', citron = '#E3CC30', flamingo = '#F2476A', ink = '#33253F', chalk = '#FFFFFF';
  if (role === 'keeper') { legs(p, lagoon, lagoon, lagoon, '#6B3F2C'); p.push(piece('torso', 'torso', lagoon, chalk, '#075A5E')); arms(p, cold ? lagoon : chalk, cold ? lagoon : skin, skin); }
  else if (role === 'groundskeeper') { legs(p, citron, citron, '#5E8C4A', '#5E8C4A'); p.push(piece('torso', 'torso', citron, '#C9764A', '#B9A21E')); arms(p, cold ? citron : '#C9764A', cold ? citron : skin, skin); }
  else if (role === 'aquarist') { legs(p, ink, ink, flamingo, ink); p.push(piece('torso', 'torso', ink, flamingo, flamingo)); arms(p, ink, ink, skin); p.push(piece('tank', 'back', citron, ink, '#9AA7AC')); }
  else if (role === 'vet') { legs(p, '#8CCDD1', '#8CCDD1', '#8CCDD1', chalk); p.push(piece('torso', 'torso', chalk, '#8CCDD1', chalk), piece('skirt', 'skirt', chalk, chalk)); arms(p, chalk, chalk, skin); }
  else { legs(p, she ? skin : '#F1EDE4', she ? skin : '#F1EDE4', she ? skin : '#F1EDE4', ink); p.push(piece('torso', 'torso', flamingo, chalk, flamingo)); if (she) p.push(piece('skirt', 'skirt', '#F1EDE4', '#F1EDE4')); arms(p, flamingo, flamingo, skin); }
  p.push(piece('head', 'head', skin));
  if (role !== 'aquarist') p.push(piece(she ? 'hairLong' : 'hairShort', 'hair', hair)); else p.push(piece('hairShort', 'hair', ink), piece('beanie', 'head', ink, flamingo, ink));
  if (role === 'keeper') p.push(piece('cap', 'head', lagoon, '#075A5E')); else if (role === 'groundskeeper') p.push(piece('brim', 'head', '#EBD9A4', '#5E8C4A')); else if (role === 'educator') p.push(piece('brim', 'head', '#F7EBC8', flamingo)); else if (role === 'vet') p.push(piece('cap', 'head', chalk, '#8CCDD1'));
  return { pieces: p, size: 1.02 * (0.98 + h(44) * 0.05), head: 1, girth: she ? 0.95 : 1.02, stoop: 0, ...wears(p), camera: false, bag: false };
}

const BALLOON = ['#F2476A', '#E9D43A', '#0F8084', '#F08A5C', '#BFE3EA', '#FFFFFF'], ICE = ['#FF9DB2', '#FFF5DC', '#A9DCC0', '#7A4A35', '#F2C95A'];
export const balloonFor = (id: number) => piece('balloon', 'handR', pickOf(BALLOON, id, 60));
export const foodFor = (look: number) => piece('food', 'handR', pickOf(ICE, look, 61), pickOf(ICE, look, 62), '#D9A25C');
export const souvenirFor = (id: number) => piece('bag', 'handR', pickOf(['#E9D43A', '#0F8084', '#F2476A'], id, 63), '#FFFFFF', '#FFFFFF');
export const handbagFor = (look: number) => { const c = pickOf(['#A3343F', '#4A2E2A', '#FFFFFF', '#2D626A', '#CB9851'], look, 64); return piece('bag', 'handL', c, '#3A2A35', c); };
export const CAMERA = piece('camera', 'handR', '#3A2F40');
export const TOOL: Record<'bucket' | 'pail' | 'broom' | 'case' | 'megaphone', Piece> = {
  bucket: piece('bucket', 'handR', '#A9B4B8', '#8DB255', '#6B7A82'), pail: piece('bucket', 'handR', '#F2476A', '#9CB4C4', '#FFFFFF'), broom: piece('broom', 'handR', '#A9784C', '#E2B94C', '#7A4B34'),
  case: piece('bag', 'handR', '#FFFFFF', '#8CCDD1', '#F2476A'), megaphone: piece('megaphone', 'handR', '#E9D43A', '#FFFFFF', '#33253F'),
};
