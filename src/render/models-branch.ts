import * as THREE from 'three';
import { BARK_RADIUS, GRIP } from '../core/canopy.ts';
import { Kit, soften } from './kit.ts';
import { pipe, type V3 } from './models-util.ts';

// Choose an attachment inside the bole, including on trees that lean.
// The landing strip stays level while the two ends taper and fork.
export function bough(wood: THREE.BufferGeometry, top: number) {
  const y = top - BARK_RADIUS,
    k = new Kit();
  let start: V3 = [0, y - 0.18, 0],
    best = Infinity,
    from = -1;
  const p = wood.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      h = p.getY(i);
    if (h > y - 0.062 || h < 0.044) continue;
    const score = Math.hypot(x - 0.028, z, h - y + 0.18);
    if (score < best) {
      start = [x * 0.75, h, z * 0.77];
      best = score;
      from = i;
    }
  }
  // The bough is the tree's own wood, a shade darker than the bole it leaves.
  const c = wood.attributes.color,
    tone = (k: number) => (from < 0 || !c ? (k < 1 ? '#65412D' : '#785038') : new THREE.Color().setRGB(c.getX(from) * k, c.getY(from) * k, c.getZ(from) * k).getHex());
  const hip: V3 = [0.154, y - 0.049, -0.025],
    fork: V3 = [0.497, y - 0.003, 0.003];
  const dense = wood.attributes.position.count / 3 > 550;
  k.add(
    pipe(
      [start, hip, [GRIP - 0.096, y, 0], [GRIP + 0.092, y, 0], fork, [0.606, y + 0.05, -0.047]],
      [0.052, 0.038, 0.025, BARK_RADIUS, 0.017, 0.004],
      dense ? 4 : 6,
    ),
    tone(0.92),
  );
  k.add(pipe([fork, [0.526, y + 0.049, 0.056], [0.574, y + 0.102, 0.079]], [0.014, 0.01, 0.003], dense ? 3 : 4), tone(0.78));
  // Round to the eye however few sides it has, like the limbs above it.
  return soften(k.build(), 100);
}
