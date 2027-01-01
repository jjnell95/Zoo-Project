import { idx, inside, tx, ty } from '../core/grid.ts';

export const SIDES = ['North', 'East', 'South', 'West'] as const;
export type Side = typeof SIDES[number];

/** Paving just outside a footprint, in blueprint or park coordinates.
 * For a single side, follow the outermost tile in each row or column.
 * Carry the higher of two steps across the join so guests never need to
 * walk diagonally. Adjacent sides share the little square at a corner. */
export function viewingBand(w: {w: number; h: number}, home: ReadonlySet<number>,
  sides: readonly Side[], width: 1 | 2) {
  const band = new Set<number>();
  function add(x: number, y: number) {
    if (!inside(w, x, y)) return;
    const t = idx(w, x, y);
    if (!home.has(t)) band.add(t);
  }
  if (SIDES.every(side => sides.includes(side))) {
    // Include inset bays even if the opening is around a bend.
    for (const t of home) for (let i = -width; i <= width; i++) {
      for (let j = -width; j <= width; j++) add(tx(w, t) + i, ty(w, t) + j);
    }
    return band;
  }
  for (const side of sides) {
    const vertical = side === 'East' || side === 'West';
    const sign = side === 'South' || side === 'East' ? 1 : -1;
    const edge = new Map<number, number>();
    for (const t of home) {
      const x = tx(w, t), y = ty(w, t);
      const along = vertical ? y : x, out = sign * (vertical ? x : y);
      edge.set(along, Math.max(edge.get(along) ?? -Infinity, out));
    }
    for (const [i, depth] of edge) {
      let far = depth;
      for (let j = i - width; j <= i + width; j++) far = Math.max(far, edge.get(j) ?? depth);
      for (let d = depth + 1; d <= far + width; d++) {
        if (vertical) add(sign * d, i);
        else add(i, sign * d);
      }
      if (vertical) continue;
      for (const step of [-1, 1]) {
        if (edge.has(i + step) || !sides.includes(step < 0 ? 'West' : 'East')) continue;
        for (let a = 1; a <= width; a++) for (let b = 1; b <= width; b++) add(i + step * a, sign * (depth + b));
      }
    }
  }
  return band;
}
