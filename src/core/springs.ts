// The hot spring, for the model, the water and whoever sits in it. All in tiles, from the middle of its two-by-two plot.
/** Height of the water, half its length and half its width, and how far under the ground outside the pool the bottom lies. */
export const SPRING = { water: 0.15, rx: 0.73, rz: 0.73, deep: 0.175 } as const;
/** Where bathers settle, along the edge with their backs to the stones. Nobody sits under the spout, which turns with the building. */
const SEATS: readonly (readonly [x: number, y: number])[] = [24, 75, 127, 178, 281, 333].map(d => { const a = d * Math.PI / 180; return [Math.cos(a) * 0.46, Math.sin(a) * 0.45] as const; });
const turned = [0, 1, 2, 3].map(rot => { const c = [1, 0, -1, 0][rot], n = [0, 1, 0, -1][rot]; return SEATS.map(([x, y]) => [x * c - y * n, x * n + y * c] as const); });
export const springSeats = (rot: number): readonly (readonly [x: number, y: number])[] => turned[rot & 3];
/** How far a pair of feet is below the ground outside, `dx` and `dy` from the middle: up over the stones, then down into the water. */
export function springDip(dx: number, dy: number): number {
  const r = Math.hypot(dx / SPRING.rx, dy / SPRING.rz), t = Math.min(1, Math.max(0, (1.02 - r) / 0.3));
  return r > 1.45 ? 0 : t > 0 ? -0.06 + (SPRING.deep + 0.06) * t * t * (3 - 2 * t) : -0.06 * Math.min(1, (1.45 - r) / 0.2);
}
