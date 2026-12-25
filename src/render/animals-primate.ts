// Hands, feet and faces for the apes, monkeys and lemurs. Up close a hand has a palm, four jointed fingers and a thumb on its
// inner side; from further off the mitten under them is enough.
import type { Shape, V3 } from './animals-rig.ts';

/** Where a hand rests: the wrist's landing point, half the width of the palm, how far the longest finger reaches, and its colors. */
export interface Hand {
  x: number; z: number; palm: number; reach: number;
  skin: string; nail: string;
  fist?: boolean;              // walks on its knuckles, with the fingers folded back under
  thumb?: number;              // how far the thumb, or the great toe of a foot that grips, stands off to the side. 0 lays it along the others
  small?: boolean;             // a hand no larger than a leaf: fewer sides to a finger, and no nails until it fills the picture
  slim?: number;               // thickness of the fingers, 1 for a chimpanzee
}
/** Middle finger longest, little finger shortest. */
const LONG = [0.9, 1, 0.95, 0.78];
export function hand(s: Shape, o: Hand): void {
  if (!s.fine) return;
  // From across the exhibit five sides to a finger are plenty.
  const bone = (pts: V3[], radii: number[]) => (o.small ? s.jointed(pts, radii, o.skin, s.detail > 1 ? 8 : 4) : s.detail > 1 ? s.tube(pts, radii, o.skin, 6) : s.jointed(pts, radii, o.skin, 5));
  const { x, z, palm: w, reach: L } = o, r = w * 0.27 * (o.slim ?? 1), high = Math.max(r * 1.3, w * 0.62);
  LONG.forEach((long, k) => {
    const a = (k - 1.5) / 1.5, side = z + a * w * 0.8, out = side + a * w * 0.12, tip = x + L * long;
    if (o.fist) {
      // The weight is on the middle bones: knuckle forward, tip tucked back toward the heel of the hand.
      const front = x + w * (1.15 - 0.16 * a * a);
      bone([[x - w * 0.1, high * 1.5, side], [front - r * 0.5, high * 1.05, out], [front, r * 1.05, out], [front - w * 0.75, r * 0.8, out]], [r * 1.05, r * 1.12, r * 1.02, r * 0.8]);
      return;
    }
    bone([[x - w * 0.1, high, side], [x + (tip - x) * 0.45, high * 0.92, out], [x + (tip - x) * 0.8, r * 1.15, out], [tip, r * 0.72, out]], [r * 1.1, r * 1.05, r * 0.94, r * 0.66]);
    if (s.detail > 1) s.stud([tip - r * 0.35, r * 1.22, out], [0.45, 1, 0], r * 0.5, r * 0.12, o.nail, { sides: 7, long: 1.35 });
  });
  const off = o.thumb ?? 0.6, at: V3[] = o.fist ? [[x - w * 0.5, high * 1.5, z - w * 0.7], [x + w * 0.15, high * 0.95, z - w * 1.12], [x + w * 0.6, r * 1.15, z - w * 0.98]]
    : [[x - w * 0.35, high * 0.95, z - w * 0.62], [x + w * (0.35 + 0.15 * (1 - off)), high * 0.7, z - w * (0.85 + 0.42 * off)], [x + w * (0.95 + 0.4 * (1 - off)), r * 0.85, z - w * (0.92 + 0.62 * off)]];
  bone(at, [r * 1.35, r * 1.18, r * 0.8]);
}
