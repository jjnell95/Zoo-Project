// How a person holds themselves, as a few dozen numbers, and the jointed frame that follows from them.
import { BODY } from './people-parts.ts';
import { JOINT, type Outfit } from './people-looks.ts';

/* ------------------------------------------------------------------ frames: 3x4 matrices, column by column, in one scratch array */
const JOINTS = 14; export const F = new Float32Array((JOINTS + 2) * 12); const ROOT = JOINTS, HIPS = JOINTS + 1;
/** Frame `to` = frame `from` moved by (x,y,z) and turned about y, then z, then x, then scaled. */
function hang(to: number, from: number, x: number, y: number, z: number, ry = 0, rz = 0, rx = 0, sx = 1, sy = sx, sz = sx): void {
  const o = to * 12, p = from * 12;
  let cy = 1, ny = 0, cz = 1, nz = 0, cx = 1, nx = 0;
  if (ry) { cy = Math.cos(ry); ny = Math.sin(ry); } if (rz) { cz = Math.cos(rz); nz = Math.sin(rz); } if (rx) { cx = Math.cos(rx); nx = Math.sin(rx); }
  const b0 = -nz * cx, c0 = nz * nx, X0 = cy * cz * sx, X1 = nz * sx, X2 = -ny * cz * sx, Y0 = (cy * b0 + ny * nx) * sy, Y1 = cz * cx * sy, Y2 = (cy * nx - ny * b0) * sy, Z0 = (cy * c0 + ny * cx) * sz, Z1 = -cz * nx * sz, Z2 = (cy * cx - ny * c0) * sz;
  const u0 = F[p], u1 = F[p + 1], u2 = F[p + 2], v0 = F[p + 3], v1 = F[p + 4], v2 = F[p + 5], w0 = F[p + 6], w1 = F[p + 7], w2 = F[p + 8];
  F[o] = u0 * X0 + v0 * X1 + w0 * X2; F[o + 1] = u1 * X0 + v1 * X1 + w1 * X2; F[o + 2] = u2 * X0 + v2 * X1 + w2 * X2;
  F[o + 3] = u0 * Y0 + v0 * Y1 + w0 * Y2; F[o + 4] = u1 * Y0 + v1 * Y1 + w1 * Y2; F[o + 5] = u2 * Y0 + v2 * Y1 + w2 * Y2;
  F[o + 6] = u0 * Z0 + v0 * Z1 + w0 * Z2; F[o + 7] = u1 * Z0 + v1 * Z1 + w1 * Z2; F[o + 8] = u2 * Z0 + v2 * Z1 + w2 * Z2;
  F[o + 9] = F[p + 9] + u0 * x + v0 * y + w0 * z; F[o + 10] = F[p + 10] + u1 * x + v1 * y + w1 * z; F[o + 11] = F[p + 11] + u2 * x + v2 * y + w2 * z;
}

/** How far in front of whoever pushes it a stroller rolls, on the ground. */
export const AHEAD = 0.262;
/* ------------------------------------------------------------------ poses */
export interface Arm { swing: number; out: number; turn: number; bent: boolean }
export interface Pose { lean: number; twist: number; drop: number; legL: number; kneeL: number; legR: number; kneeR: number; spread: number; L: Arm; R: Arm; look: number; nod: number; skirt: number; tipL: number; tipR: number; itemSpin: number }
const arm = (): Arm => ({ swing: 0, out: 0.12, turn: 0, bent: false });
export const P: Pose = { lean: 0, twist: 0, drop: 0, legL: 0, kneeL: 0, legR: 0, kneeR: 0, spread: 0, L: arm(), R: arm(), look: 0, nod: 0, skirt: 0, tipL: 0, tipR: 0, itemSpin: 0 };
export function rest(): void {
  P.lean = P.twist = P.drop = P.legL = P.kneeL = P.legR = P.kneeR = P.spread = P.look = P.nod = P.skirt = P.tipL = P.tipR = P.itemSpin = 0;
  for (const a of [P.L, P.R]) { a.swing = 0.04; a.out = 0.13; a.turn = 0; a.bent = false; }
}
/** Least share of a stride a foot is drawn on the ground. When the clock runs so fast that it should be less, the runner clears the ground instead: a foot that never comes down cannot be seen to slide. */
const TOUCH = 0.22;
/** Angle of a leg and bend of its knee at `u`, the share of the stride since its foot came down. On the ground the foot goes back at an even pace. In the air the thigh comes up past where the foot will land, or it would scrape. */
function leg(u: number, down: number, amp: number, out: { swing: number; knee: number }): void {
  if (u < down) { out.swing = Math.asin((1 - (2 * u) / down) * Math.sin(amp)); out.knee = amp * 0.08; return; }
  const w = (u - down) / (1 - down), up = Math.sin(Math.PI * w); out.swing = amp * (2 * w * w * (3 - 2 * w) - 1 + 0.55 * up); out.knee = amp * 0.08 + (amp * 1.7 + Math.max(0, 0.5 - down) * 3) * up;
}
const one = { swing: 0, knee: 0 }, two = { swing: 0, knee: 0 };
/** `phase` runs once round a circle for two steps, `duty` is the share of it each foot spends on the ground: half at a walk, less at a run. */
export function walk(phase: number, amp: number, duty = 0.5): void {
  const down = Math.max(duty, TOUCH), run = Math.min(1, (0.5 - down) * 6), fly = Math.min(1, Math.max(0, (TOUCH - duty) * 9)), s = Math.sin(phase), turn = phase / (Math.PI * 2) - 0.25, u = turn - Math.floor(turn), v = (u + 0.5) % 1; leg(u, down, amp, one); leg(v, down, amp, two);
  P.legR = one.swing; P.kneeR = one.knee; P.legL = two.swing; P.kneeL = two.knee; P.L.swing += s * amp * 0.75; P.R.swing -= s * amp * 0.75; if (run > 0.4) { P.L.bent = P.R.bent = true; P.L.swing += 0.25; P.R.swing += 0.25; }
  // Whichever foot is down carries the hips. Between two steps they go up and over.
  const at = Math.min(u, v), low = 1 - Math.cos(amp), held = u < down ? one.swing : v < down ? two.swing : NaN, w = (at - down) / (0.5 - down); P.drop = BODY.hip * (held === held ? 1 - Math.cos(held) : low) - (held === held ? 0 : 0.026 * run * 4 * w * (1 - w)) - fly * 0.024;
  P.twist = s * amp * 0.12; P.lean += amp * 0.07 + run * 0.09; P.skirt = 0;
}
/** Ease an arm toward a gesture by weight w. */
export function reach(a: Arm, w: number, swing: number, out: number, turn: number, bent: boolean): void { a.swing += (swing - a.swing) * w; a.out += (out - a.out) * w; a.turn += (turn - a.turn) * w; if (w > 0.2) a.bent = bent; }
export function sit(): void { P.legL = P.legR = 1.5; P.kneeL = P.kneeR = 1.42; P.spread = 0.05; P.skirt = 1.15; P.L.swing = P.R.swing = 0.45; P.L.bent = P.R.bent = true; P.L.turn = -0.3; P.R.turn = 0.3; }

/** Turn the pose into joint frames for a body standing at (x,y,z). */
export function build(o: Outfit, x: number, y: number, z: number, heading: number): void {
  const s = o.size, c = Math.cos(heading) * s, n = Math.sin(heading) * s, r = ROOT * 12, g = o.girth, hip = BODY.hip - P.drop;
  F[r] = c; F[r + 1] = 0; F[r + 2] = n; F[r + 3] = 0; F[r + 4] = s; F[r + 5] = 0; F[r + 6] = -n; F[r + 7] = 0; F[r + 8] = c; F[r + 9] = x; F[r + 10] = y; F[r + 11] = z;
  hang(HIPS, ROOT, 0, hip, 0, P.twist, -(P.lean + o.stoop));
  hang(JOINT.thighL, ROOT, 0, hip, -0.0195 * g, 0, P.legL, P.spread, g, 1, g); hang(JOINT.thighR, ROOT, 0, hip, 0.0195 * g, 0, P.legR, -P.spread, g, 1, g);
  hang(JOINT.shinL, JOINT.thighL, 0, -BODY.thigh, 0, 0, -P.kneeL); hang(JOINT.shinR, JOINT.thighR, 0, -BODY.thigh, 0, 0, -P.kneeR);
  hang(JOINT.torso, HIPS, 0, 0, 0, 0, 0, 0, g, 1, g); hang(JOINT.skirt, HIPS, 0, 0.012, 0, -P.twist, P.skirt, 0, g, P.skirt ? 0.8 : 1, g);
  hang(JOINT.armL, HIPS, 0, BODY.shoulder - 0.006, -(BODY.half - 0.002) * g, P.L.turn, P.L.swing, P.L.out); hang(JOINT.armR, HIPS, 0, BODY.shoulder - 0.006, (BODY.half - 0.002) * g, P.R.turn, P.R.swing, -P.R.out);
  hang(JOINT.head, HIPS, 0, BODY.neck - 0.004, 0, P.look, P.nod + P.lean * 0.6 + o.stoop * 0.7, 0, o.head); hang(JOINT.hair, JOINT.head, 0, o.hatted ? 0.013 : 0, 0, 0, 0, 0, o.hatted ? 0.89 : 1, o.hatted ? 0.7 : 1, o.hatted ? 0.89 : 1);
  hang(JOINT.back, HIPS, -0.052, 0.078, 0); hang(JOINT.ground, ROOT, AHEAD, 0, 0); grip(JOINT.handL, JOINT.armL, P.L.bent, P.tipL); grip(JOINT.handR, JOINT.armR, P.R.bent, P.tipR);
}
/** Whatever is held stays upright however the arm is turned: the hand's place, the body's axes. */
function grip(hand: number, joint: number, bent: boolean, tip: number): void {
  const a = joint * 12, h = hand * 12, u = bent ? 0.06 : 0, v = bent ? -0.059 : -0.121;
  hang(hand, ROOT, 0, 0, 0, P.itemSpin, tip);
  for (let i = 0; i < 3; i++) F[h + 9 + i] = F[a + 9 + i] + F[a + i] * u + F[a + 3 + i] * v;
}
