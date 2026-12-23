// Small seeded generator. State is one uint32 kept in GameState so saves replay identically.
export interface RngBox { rng: number }
export function rand(s: RngBox): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randInt = (s: RngBox, lo: number, hi: number) => lo + Math.floor(rand(s) * (hi - lo + 1));
export const chance = (s: RngBox, p: number) => rand(s) < p;
export const pick = <T>(s: RngBox, a: readonly T[]): T => a[Math.floor(rand(s) * a.length)];
export const gauss = (s: RngBox) => (rand(s) + rand(s) + rand(s) + rand(s) - 2) / 0.577;
/** Stateless hash noise in [0,1) for cosmetic variation. Never use Math.random in sim code. */
export function hash2(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
