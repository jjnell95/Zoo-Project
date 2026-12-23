// Small sound workshop: everything heard in the game is worked out here as plain numbers, once, and then played back from memory.
/** Numbers a second. Enough for the brightest shaker, and a third less work than the sound card asks for. The browser fills in the rest. */
export const RATE = 32000;
/** Random numbers of its own, so that a sound comes out the same each time and the sim's are never touched. */
export function dice(seed: number): () => number { let x = (seed * 2654435761) >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
const TAU = Math.PI * 2;
/** Straight lines through points [time 0..1, value]. */
export function curve(points: readonly (readonly [number, number])[]): (t: number) => number {
  return t => { let i = 1; while (i < points.length - 1 && points[i][0] < t) i++; const [a, x] = points[i - 1], [b, y] = points[i], u = Math.min(1, Math.max(0, (t - a) / (b - a || 1))); return x + (y - x) * u; };
}
/** A resonance whose pitch may move while it sounds. */
export class Peak {
  private lo = 0; private band = 0; private f = -1; private k = 0;
  constructor(private sr: number, private q: number) {}
  step(x: number, f: number): number { if (f !== this.f) { this.f = f; this.k = 2 * Math.sin(Math.PI * Math.min(0.22, f / this.sr)); } const k = this.k; this.lo += k * this.band; const hi = x - this.lo - this.band / this.q; this.band += k * hi; return this.band / this.q; }
}
/** Lift what is above the lowest octaves, so that a deep voice is still heard on small speakers. */
export function lift(d: Float32Array, amount: number, sr: number): Float32Array { let last = 0, lp = 0; const k = 1 - Math.exp((-2 * Math.PI * 260) / sr); for (let i = 0; i < d.length; i++) { last = d[i]; lp += (last - lp) * k; d[i] = last * (1 - amount) + (last - lp) * amount * 2.2; } return d; }
/** Bring to a loudness, soften the ends, and keep under the ceiling. */
export function level(d: Float32Array, rms: number, peak = 0.95): Float32Array {
  let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); let sum = 0, n = 0; for (const v of d) if (Math.abs(v) > top * 0.06) { sum += v * v; n++; }
  const k = Math.min(rms / Math.sqrt(sum / Math.max(1, n) || 1), peak / (top || 1)); for (let i = 0; i < d.length; i++) d[i] *= k; const e = Math.min(300, d.length >> 2); for (let i = 0; i < e; i++) d[d.length - 1 - i] *= i / e; return d;
}

/* ------------------------------------------------------------------ instruments */
/** Something struck: bars, tines, bells. Partials are [times the pitch, strength, seconds until it has died away]. */
function struck(sr: number, f: number, partials: readonly (readonly [number, number, number])[], knock: number, dull: number, seed: number): Float32Array {
  const long = Math.max(...partials.map(p => p[2])), d = new Float32Array(Math.ceil(sr * long)), r = dice(seed); let hiss = 0;
  for (const [m, a, s] of partials) { const w = TAU * f * m / sr; if (f * m > sr * 0.45) continue; const c = 2 * Math.cos(w), decay = Math.exp(-6.2 / (s * sr)); let y1 = 0, y2 = -Math.sin(w), e = a; for (let i = 0; i < s * sr; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; d[i] += y * e; e *= decay; } }
  for (let i = 0; i < sr * 0.02; i++) { hiss += (r() * 2 - 1 - hiss) * dull; d[i] += hiss * knock * Math.exp(-i / (sr * 0.004)); } for (let i = 0; i < sr * 0.0015; i++) d[i] *= i / (sr * 0.0015); return d;
}
/** A plucked string: a burst of noise going round and round a loop that wears it smooth. */
function plucked(sr: number, f: number, long: number, bright: number, hold: number, seed: number): Float32Array {
  const d = new Float32Array(Math.ceil(sr * long)), period = sr / f - 0.5, n = Math.max(2, Math.ceil(period)), frac = n - period, r = dice(seed), ring = new Float32Array(n + 2); let lp = 0, mean = 0;
  for (let i = 0; i < n; i++) { lp += (r() * 2 - 1 - lp) * bright; ring[i] = lp; mean += lp / n; } for (let i = 0; i < n; i++) ring[i] -= mean; const pick = Math.floor(n * 0.17); const raw = ring.slice(); for (let i = 0; i < n; i++) ring[i] = raw[i] - raw[(i + n - pick) % n] * 0.8;
  let last = 0; for (let i = 0; i < d.length; i++) { const p = i % n, a = ring[p], b = ring[(p + 1) % n], y = a + (b - a) * frac; ring[p] = ((y + last) / 2) * hold; last = y; d[i] = y; } return d;
}
/** A wooden flute: a pure tone, a little breath, and a wobble that comes in late. */
function blown(sr: number, f: number, long: number, seed: number): Float32Array {
  const d = new Float32Array(Math.ceil(sr * (long + 0.12))), r = dice(seed), air = new Peak(sr, 6); let ph = 0;
  for (let i = 0; i < d.length; i++) { const t = i / sr, wob = Math.min(1, Math.max(0, (t - 0.22) * 3)), on = Math.min(1, t / 0.045) * Math.min(1, Math.max(0, (long + 0.1 - t) / 0.11)); ph += (f * (1 + 0.006 * wob * Math.sin(TAU * 5.1 * t) - 0.02 * Math.exp(-t * 40))) / sr; const a = TAU * ph; d[i] = on * (Math.sin(a) + 0.2 * Math.sin(2 * a) + 0.09 * Math.sin(3 * a) + (0.12 + 0.5 * Math.exp(-t * 30)) * air.step(r() * 2 - 1, f * 2)); } return d;
}
const slow = (f: number, s: number) => s * Math.min(1.5, (262 / f) ** 0.45);
export type Tone = 'marimba' | 'kalimba' | 'guitar' | 'bass' | 'pan' | 'bell' | 'flute' | 'pizz' | 'wash';
/** One note, at a pitch in hertz. */
export function note(tone: Tone, sr: number, f: number, long = 0.6): Float32Array {
  const s = Math.round(f);
  switch (tone) {
    case 'marimba': return level(struck(sr, f, [[1, 1, slow(f, 1.1)], [3.94, 0.24, slow(f, 0.3)], [9.6, 0.07, 0.07]], 0.5, 0.22, s), 0.16);
    case 'kalimba': return level(struck(sr, f, [[1, 1, slow(f, 1.7)], [2.01, 0.07, slow(f, 0.9)], [5.6, 0.16, slow(f, 0.32)], [8.9, 0.05, 0.12]], 0.35, 0.4, s), 0.15);
    case 'guitar': return level(plucked(sr, f, 1.5, 0.34, 0.994, s), 0.15);
    case 'pizz': return level(plucked(sr, f, 0.5, 0.3, 0.972, s), 0.15);
    case 'bass': return level(struck(sr, f, [[1, 1, 0.95], [2, 0.75, 0.62], [3, 0.34, 0.36], [4, 0.14, 0.22], [5, 0.06, 0.14]], 0.5, 0.16, s), 0.18);
    case 'pan': { const d = struck(sr, f, [[1, 1, slow(f, 1.3)], [2.003, 0.55, slow(f, 0.8)], [3.01, 0.2, slow(f, 0.45)], [4.1, 0.1, 0.25]], 0.25, 0.3, s); for (let i = 0; i < d.length; i++) d[i] *= 1 - 0.18 * Math.sin(TAU * 6.3 * i / sr) * Math.min(1, i / sr * 5); return level(d, 0.15); }
    case 'bell': return level(struck(sr, f, [[1, 1, slow(f, 2.6)], [2.76, 0.3, slow(f, 1.4)], [5.4, 0.13, slow(f, 0.6)], [8.93, 0.05, 0.25]], 0.2, 0.7, s), 0.13);
    case 'flute': return level(blown(sr, f, long, s), 0.14);
    case 'wash': { const d = new Float32Array(Math.ceil(sr * long)); for (let i = 0; i < d.length; i++) { const t = i / sr, u = i / d.length, a = TAU * f * t; d[i] = Math.sin(Math.PI * u) ** 1.5 * (Math.sin(a) + 0.35 * Math.sin(a * 2.004) + 0.5 * Math.sin(a * 1.003) + 0.12 * Math.sin(a * 3)); } return level(d, 0.1); }
  }
}
export type Drum = 'shaker' | 'conga' | 'tumba' | 'slap' | 'block' | 'log' | 'logLow' | 'tom' | 'tomLow' | 'sleigh' | 'thump' | 'click';
export function drum(kind: Drum, sr: number): Float32Array {
  const r = dice(kind.length * 31 + 7), make = (s: number, f: (t: number, i: number) => number) => { const d = new Float32Array(Math.ceil(sr * s)); for (let i = 0; i < d.length; i++) d[i] = f(i / sr, i); return d; };
  /** A skin: the pitch drops as it settles. */
  const skin = (f0: number, f1: number, s: number, slapped: number) => { let ph = 0; const p = new Peak(sr, 1.2); return make(s * 1.6, t => { ph += (f1 + (f0 - f1) * Math.exp(-t * 38)) / sr; return Math.sin(TAU * ph) * Math.exp(-t * 5 / s) + slapped * p.step(r() * 2 - 1, 1500) * Math.exp(-t * 90); }); };
  switch (kind) {
    case 'shaker': { const p = new Peak(sr, 1.4); return level(make(0.11, t => p.step(r() * 2 - 1, 6900) * Math.min(1, t / 0.018) * Math.exp(-Math.max(0, t - 0.018) * 48)), 0.12); }
    case 'sleigh': { const d = new Float32Array(Math.ceil(sr * 0.3)); for (let k = 0; k < 6; k++) { const a = struck(sr, 4200 + r() * 3400, [[1, 0.5, 0.16 + r() * 0.12], [1.51, 0.3, 0.12]], 0, 0.5, k), at = Math.floor(r() * 0.03 * sr); for (let i = 0; i < a.length && i + at < d.length; i++) d[i + at] += a[i]; } return level(d, 0.08); }
    case 'conga': return level(skin(330, 262, 0.2, 0.5), 0.2); case 'tumba': return level(skin(225, 172, 0.28, 0.35), 0.21); case 'slap': return level(skin(430, 380, 0.06, 2.4), 0.16);
    case 'tom': return level(skin(190, 128, 0.42, 0.25), 0.22); case 'tomLow': return level(skin(128, 78, 0.6, 0.2), 0.24); case 'thump': { const d = skin(210, 98, 0.16, 0.9); let last = 0; for (let i = 0; i < d.length; i++) { const x = Math.tanh(d[i] * 2.4); d[i] = x * 0.5 + (x - last) * 3; last = x; } return level(d, 0.22); }
    case 'block': return level(struck(sr, 920, [[1, 1, 0.09], [1.62, 0.6, 0.06], [2.9, 0.2, 0.03]], 0.6, 0.4, 5), 0.16);
    case 'log': return level(struck(sr, 392, [[1, 1, 0.24], [2.42, 0.4, 0.1], [4.6, 0.12, 0.04]], 0.6, 0.25, 6), 0.18); case 'logLow': return level(struck(sr, 262, [[1, 1, 0.3], [2.3, 0.4, 0.13], [4.4, 0.12, 0.05]], 0.6, 0.2, 8), 0.19);
    case 'click': return level(struck(sr, 1250, [[1, 1, 0.045], [2.6, 0.35, 0.02]], 0.5, 0.5, 9), 0.14);
  }
}
