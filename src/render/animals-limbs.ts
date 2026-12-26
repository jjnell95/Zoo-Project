// Ready-made legs for the common plans: hooves, paws and flat feet. All take the hip or shoulder joint and a few thicknesses.
import type { Paint, Ring, RigBuilder, Shape, V2, V3 } from './animals-rig.ts';
import { hand, type Hand } from './animals-primate.ts';

/** One pair of ungulate legs. x and y place the hip joint, k is the height of the carpus or hock, back is how far the hock sits behind the hip.
 *  A slender leg is drawn bone by bone: a joint at the knee or hock, the cannon, the fetlock, a sloping pastern and the hoof.
 *  A pillar (an elephant, a rhino, a hippo: nails, or a shank a fifth as thick as it is long) stays a column on a padded foot. */
export interface HoofLeg {
  x: number; y: number; k: number; z: number;
  top: number; wide?: number;                 // half depth and half width where the leg leaves the body
  arm: number;                                // half depth halfway down the upper leg
  bone: number; hoof: number;                 // half depth of the cannon and of the hoof
  back?: number; foot?: number;               // offsets of the middle joint (backward) and of the hoof (forward), from the hip
  bend?: 1 | -1;
  nails?: string;                             // broad keratin nails on a padded foot
  nailCount?: 3 | 4;                         // a tapir has three toes behind and four in front
  cloven?: boolean;                           // two toes with a cleft between and dewclaws behind, the default for a slender leg. A horse says false
  plain?: boolean;                            // the same outline from as few rings as a leg had before, for a drawing already near its budget
  up: Paint; low: Paint;                      // colours. low: spans knee, cannon, pastern, hoof
  mark?: (s: Shape) => void; shin?: (s: Shape) => void; seg?: number; tag?: string;
}
export function hoofLeg(b: RigBuilder, which: 'front' | 'hind', o: HoofLeg): void {
  const f = which === 'front', kx = o.x - (o.back ?? (f ? 0 : 0.18)), sx = o.x + (o.foot ?? (f ? 0.02 : -0.1)), d = o.y - o.k, w = o.wide ?? o.top * 0.6, seg = o.seg ?? 6, z = o.z;
  const B = o.bone, H = o.hoof, pillar = !!o.nails || B > o.k * 0.2, h = Math.min(o.k * 0.16, 0.11), at = (y: number) => kx + (sx - kx) * (1 - y / o.k);
  b.leg(which, {
    hip: [o.x, o.y, z], knee: [kx, o.k, z], sole: [sx, 0, z], bend: o.bend ?? (f ? -1 : 1), inset: true, tag: o.tag,
    upper: s => {
      const zz = [z * 0.3, z * 0.78, z, z, z];   // the top is buried in the body, so muscle runs into flank without a shelf
      s.limb(f
        ? [[o.x - 0.1 * d, o.y + 0.3 * d, o.top * 0.6, w * 0.7], [o.x, o.y - d * 0.12, o.top, w], [o.x + (kx - o.x) * 0.5, o.y - d * 0.6, o.arm, o.arm * 0.84], [kx, o.k, B * 1.4, B * 1.2]]
        : [[o.x - 0.04 * d, o.y + 0.28 * d, o.top * 0.62, w * 0.7], [o.x, o.y - d * 0.06, o.top, w], [o.x + 0.04 * d, o.y - d * 0.44, o.top * 0.68, w * 0.86], [o.x + (kx - o.x) * 0.55, o.y - d * 0.72, o.arm, o.arm * 0.8], [kx, o.k, B * 1.5, B * 1.2, pillar ? B * 1.5 : B * 1.8]], o.up, { z: zz, seg, caps: 'none' });
      o.mark?.(s);
    },
    lower: s => {
      if (pillar) {
        s.limb([[kx, o.k + B * 0.3, B * 1.45, B * 1.2], [at(o.k * 0.74), o.k * 0.74, B, B * 0.9], [at(h * 1.5), h * 1.5, B * 0.98, B * 0.9], [sx + H * 0.12, h * 0.8, H * 0.82, H * 0.72], [sx + H * 0.25, 0, H, H * 0.82]], o.low, { z, seg, caps: 'end', sole: true });
        if (s.fine && o.nails) for (const a of o.nailCount===3 ? [-.71,0,.71] : [-.86,-.29,.29,.86]) {
          const c = Math.cos(a), v = Math.sin(a), r = H;
          s.stud([sx+r*(.21+.86*c),h*.43,z+r*.75*v],[c,.15,v],Math.min(h*.39,r*.19),r*.075,o.nails,{sides:9,long:1.24});
        }
        return;
      }
      // Side elevation from the joint down. The fetlock sits behind the line of the leg and the pastern slopes forward from it into
      // the hoof, whose wall leans the same way. Sole, toe and heel are where they always were, which is what the stride is measured by.
      // Up close and when there are triangles to spare, the joint is a knuckle of its own and the cannon runs straight between its ends.
      const full = s.fine && !o.plain, yF = Math.min(h * 2.4, o.k * 0.4), xF = at(yF) - H * 0.42, yC = h * 0.94, xC = sx - H * 0.16, yN = o.k - B * 1.7, xN = kx + (xF - kx) * (o.k - yN) / (o.k - yF), back = f ? 1.42 : 1.8;
      s.limb([...(full ? [[kx, o.k + B * (f ? 0.6 : 0.9), B * 1.1, B * 1.02, B * (f ? 1.1 : 1.7)], [kx + (f ? B * 0.08 : 0), o.k - B * 0.15, B * 1.44, B * 1.25, B * back]] : [[kx, o.k + B * 0.3, B * 1.45, B * 1.22, B * back]]) as Ring[],
        [xN, yN, B * 1.02, B * 0.84, B * 1.12], ...(full ? [[xF + B * 0.05, yF + B * 1.6, B * 0.98, B * 0.82, B * 1.12] as Ring] : []),
        [xF, yF, B * 1.2, B * 1.14, B * 1.5], ...(full ? [[(xF + xC) / 2 + B * 0.12, (yF + yC) / 2, B * 0.98, B * 0.96, B * 1.02] as Ring] : []), [xC, yC, H * 0.6, H * 0.7, H * 0.62], [sx + H * 0.25, 0, H, H * 0.82]], spans(o.low, full ? [0, 0, 1, 1, 2, 2, 3] : [0, 1, 2, 3]), { z, seg, caps: 'end', sole: true });
      o.shin?.(s);
      if (s.fine && (o.cloven ?? true)) {
        // Horn a shade darker than the hoof, so the cleft of a pale foot is a line and not a black spike at its toe.
        const horn = typeof o.low === 'string' ? o.low : o.low(0, 3), ink = /^#[0-9a-f]{6}$/i.test(horn) ? '#' + [1, 3, 5].map(i => Math.round(parseInt(horn.slice(i, i + 2), 16) * 0.62).toString(16).padStart(2, '0')).join('') : '#1B1513';
        s.stamp([[z - H * 0.05, yC * 0.92], [z + H * 0.05, yC * 0.92], [z + H * 0.11, 0], [z - H * 0.11, 0]], ink, { from: 'front', last: true, eps: H * 0.03, min: 0.3 });
        if (full && H < B * 1.9) for (const q of [-1, 1]) s.stud([xF - B * 1.13, yF - B * 0.42, z + q * B * 0.56], [-0.75, -0.6, q * 0.3], B * 0.4, B * 0.34, ink, { sides: 6 });      // dewclaws. A camel's broad pad has none
      }
    },
  });
}
/** Colours given span by span for the four stretches of a lower leg, spread over however many rings draw them. */
const spans = (low: Paint, to: number[]): Paint => (typeof low === 'string' ? low : (a, i) => low(a, to[Math.min(i, to.length - 1)]));

/** Legs that walk on toes (cats, dogs) or on the whole sole (bears, apes, rodents). */
export interface PawLeg {
  x: number; y: number; z: number; k: number;  // shoulder or hip joint, height of the middle joint
  top: number; wide?: number; arm: number;     // half depth and width of shoulder or thigh, half depth above the middle joint
  bone: number; paw: number;                   // half depth of the shin at its thinnest, half width of the paw
  toes?: string;                              // rounded digital pads for cats, dogs and bears
  five?: boolean;                             // the inner toe also meets the ground on a bear
  claw?: string;                              // blunt claws that always show, on those that cannot draw them in
  hand?: Partial<Hand> & Pick<Hand, 'skin' | 'nail'>;   // fingers and a thumb instead, for an ape or a monkey
  toe?: number;                                // how far the paw reaches forward, default 1.6 paws
  back?: number; foot?: number;                // offsets from the hip: middle joint (backward), sole (forward)
  flat?: boolean;                              // hind leg with the knee in front and the heel on the ground
  up: Paint; low: Paint;                       // low: forearm, wrist, paw
  mark?: (s: Shape) => void; markLow?: (s: Shape) => void; seg?: number; tag?: string;
}
export function pawLeg(b: RigBuilder, which: 'front' | 'hind', o: PawLeg): void {
  const f = which === 'front', kx = o.x - (o.back ?? (f ? 0.06 : o.flat ? -0.05 : 0.2) * o.y), sx = o.x + (o.foot ?? (f ? 0.02 : o.flat ? -0.04 : -0.1) * o.y), d = o.y - o.k, w = o.wide ?? o.top * 0.6, z = o.z, seg = o.seg ?? 6, toe = o.toe ?? 1.6;
  const h = Math.min(o.paw * 0.95, o.k * 0.4);
  b.leg(which, {
    pad:h,hip: [o.x, o.y, z], knee: [kx, o.k, z], sole: [sx, 0, z], bend: f || !o.flat ? 1 : -1, inset: true, chiral: !!o.hand, tag: o.tag,
    upper: s => {
      // A deep fold exposes the back of the hock. Round off the end of
      // the haunch past the pivot so there is no open ring above the paw.
      const hock = !f && !o.flat;
      const zz = [z * 0.3, z * 0.8, z, z, z, z];
      s.limb(f
        ? [[o.x - 0.12 * d, o.y + 0.36 * d, o.top * 0.6, w * 0.6], [o.x, o.y - 0.06 * d, o.top, w], [o.x + (kx - o.x) * 0.6, o.y - 0.62 * d, o.arm * 1.12, o.arm * 0.94], [kx, o.k - o.arm * 0.3, o.arm * 0.92, o.arm * 0.8]]
        : o.flat
          ? [[o.x - 0.05 * d, o.y + 0.36 * d, o.top * 0.62, w * 0.6], [o.x, o.y - 0.06 * d, o.top, w], [o.x + (kx - o.x) * 0.7, o.y - 0.68 * d, o.arm * 1.12, o.arm], [kx, o.k - o.arm * 0.3, o.arm * 0.94, o.arm * 0.84]]
          : [[o.x - 0.04 * d, o.y + 0.28 * d, o.top * 0.62, w * 0.6], [o.x, o.y - 0.06 * d, o.top, w], [o.x + 0.06 * d, o.y - 0.44 * d, o.top * 0.72, w * 0.86], [o.x + (kx - o.x) * 0.6, o.y - 0.74 * d, o.arm, o.arm * 0.8], [kx, o.k, o.bone * 1.25, o.bone],
            [kx - .34 * o.bone, o.k - .77 * o.bone, .69 * o.bone, .56 * o.bone]], o.up, { z: zz, seg, caps: hock ? 'end' : 'none' });
      o.mark?.(s);
    },
    lower: s => {
      const thick = f || o.flat ? o.arm : o.bone * 1.2, at = (y: number) => kx + (sx - kx) * (1 - y / o.k);
      s.limb([[kx, o.k + thick * 0.2, thick, thick * 0.86], [at(h * 1.9), h * 1.9, o.bone, o.bone * 0.92], [sx + o.paw * 0.3, h, o.paw * 0.95, o.paw * 0.9, o.paw * 0.75], [sx + o.paw * 0.3, 0, o.paw * (s.fine && o.toes ? .66 : s.fine && o.hand ? 0.9 : toe), o.paw * .94, o.paw * .95]], o.low, { z, seg, caps: 'end', sole: true });
      if (o.hand) hand(s, { x: sx + o.paw * 0.3, z, palm: o.paw, reach: o.paw * (toe - 0.1), ...o.hand });
      if (s.fine && o.toes) {
        // The outer toes are set back at the edges of
        // the central pad and rest above the sole used for foot planting.
        for (const a of o.five?[-.76,-.39,0,.39,.76]:[-.74, -.255, .255, .74]) {
          const r = o.paw, t = Math.abs(a), pad = Math.min(.34*h, r*((o.five?.309:.338)-.057*t));
          s.tube([[sx+.45*r, .61*h, z+a*r*.88], [sx+(toe+.27-.51*t)*r, pad+.026*h, z+a*r]],
            [Math.min(.48*h,r*(.424-.074*t)),pad],o.toes,6);
          // Claws end in a single bend. Five sides here keep the outline
          // at close range without subdividing each toe into ten rings.
          if (o.claw && s.detail > 1) s.jointed([[sx+(toe+.3-.51*t)*r, pad*1.25, z+a*r], [sx+(toe+.55-.5*t)*r, pad*.95, z+a*r*1.03], [sx+(toe+(o.five&&f?.933:.72)-.48*t)*r, pad*.2, z+a*r*1.04]], [r*(o.five?.131:.085),r*(o.five?.096:.07),.002], o.claw, 5);
        }
      }
      o.markLow?.(s);
    },
  });
}

/** Hind legs that stand on their toes with a long foot bone between: theropods and hadrosaurs. Knee forward, ankle back. */
export interface ToeLeg {
  hip: V3; knee: V2; ankle: V2; ball: V2;      // joints in the side view, ball = where the toes begin
  thigh: number; wide: number; calf: number; shin: number; bone: number;   // half depth and width of the thigh, half depth below the knee, above the ankle, of the foot bone
  toe: number; tw: number;                     // toe length and half thickness
  up: Paint; low: Paint; foot: Paint; claw: string;
  sickle?: number;                             // length of a claw carried clear of the ground on the inner toe
  mark?: (s: Shape) => void; seg?: number; tag?: string;
  kneePad?: string;  // exposed, fleshy knee on a long-legged runner
}
export function toeLeg(b: RigBuilder, o: ToeLeg): void {
  const [hx, hy, z] = o.hip, [kx, ky] = o.knee, [ax, ay] = o.ankle, [bx, by] = o.ball, d = hy - ky, seg = o.seg ?? 6;
  b.leg('hind', {
    hip: o.hip, knee: [kx, ky, z], ankle: [ax, ay, z], sole: [bx, 0, z], bend: -1, inset: true, tag: o.tag,
    upper: s => { s.limb([[hx - 0.18 * d, hy + 0.34 * d, o.thigh * 0.62, o.wide * 0.6], [hx, hy - 0.04 * d, o.thigh, o.wide], [hx + (kx - hx) * 0.6, hy - 0.6 * d, o.thigh * 0.8, o.wide * 0.86], [kx, ky - 0.04 * d, o.calf * 0.95, o.calf * 0.8]], o.up, { z: [z * 0.3, z * 0.82, z, z], seg, caps: 'none' });
      if (o.kneePad) {
        const r = o.calf;
        s.limb([[kx,ky+r*.85,r*.61,r*.56],[kx,ky,r*1.045,r*.84],[kx,ky-r*.8,r*.54,r*.49]], o.kneePad, { z, seg: 5 });
      }
      o.mark?.(s);
    },
    lower: s => s.limb([[kx + 0.02 * d, ky + 0.12 * d, o.calf * 0.8, o.calf * 0.74], [kx + (ax - kx) * 0.3, ky + (ay - ky) * 0.3, o.calf, o.calf * 0.8], [kx + (ax - kx) * 0.72, ky + (ay - ky) * 0.72, o.shin, o.shin * 0.85], [ax, ay, o.shin * 0.92, o.shin * 0.86]], o.low, { z, seg, caps: 'none' }),
    foot: s => {
      s.limb([[ax, ay + o.shin * 0.5, o.shin * 0.85, o.shin * 0.8], [ax + (bx - ax) * 0.35, ay + (by - ay) * 0.35, o.bone, o.bone * 0.95], [bx, by, o.bone * 1.1, o.bone * 1.25], [bx + o.tw * 0.8, by * 0.3, o.bone * 0.7, o.bone * 1.2]], o.foot, { z, seg: 5, caps: 'end' });
      for (const [k, l] of [[-0.42, 0.86], [0, 1], [0.42, 0.86]]) {
        const lift = o.sickle && k < 0, x1 = bx + o.toe * l * (lift ? 0.34 : 0.72), z1 = z + k * o.toe * 0.72, y1 = lift ? o.tw * 3 : o.tw * 0.8;
        s.limb([[bx, by * 0.6, o.tw, o.tw * 0.9], [x1, y1, o.tw * 0.8, o.tw * 0.75]], o.foot, { z: [z + k * o.bone * 1.6, z1], seg: 4, caps: 'none' });
        if (lift) s.tube([[x1, y1, z1], [x1 + o.sickle! * 0.6, y1 + o.sickle! * 0.3, z1], [x1 + o.sickle!, y1 - o.sickle! * 0.15, z1]], [o.tw * 0.8, o.tw * 0.6, 0.0005], o.claw, 4);
        else s.limb([[x1 - o.tw * 0.3, o.tw * 0.85, o.tw * 0.9, o.tw * 0.8], [bx + o.toe * l, o.tw * 0.12, o.tw * 0.12, o.tw * 0.1]], o.claw, { z: [z1, z1 + k * o.toe * 0.2], seg: 4, caps: 'none' });
      }
    },
  });
}
