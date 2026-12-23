// Two drawings made of cut paper: the title poster (somebody is in the grass) and a postcard for each scenario.
import { hash2 } from '../core/rng.ts';
import type { ScenarioDef } from '../core/types.ts';
const NS = 'http://www.w3.org/2000/svg';
type P = [number, number];
const n = (v: number) => v.toFixed(1), at = (p: P) => `${n(p[0])} ${n(p[1])}`;
function svg(box: string, cls: string, inner: string): SVGSVGElement { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', box); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); s.innerHTML = inner; return s; }
const bez = (a: P, b: P, c: P, d: P) => (t: number): P => { const u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [k[0] * a[0] + k[1] * b[0] + k[2] * c[0] + k[3] * d[0], k[0] * a[1] + k[1] * b[1] + k[2] * c[1] + k[3] * d[1]]; };
/** A stripe: wide where it leaves one edge, a point where it reaches for the other. */
function wedge(from: (t: number) => P, to: (t: number) => P, t0: number, t1: number, reach: number, tm: number, bow: number): string {
  const a = from(t0), b = from(t1), e = to(tm), m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], tip: P = [m[0] + (e[0] - m[0]) * reach, m[1] + (e[1] - m[1]) * reach], c: P = [(m[0] + tip[0]) / 2, (m[1] + tip[1]) / 2 + bow];
  return `<path d="M${at(a)}Q${n(c[0])} ${n(c[1] - 4)} ${at(tip)}Q${n(c[0])} ${n(c[1] + 9)} ${at(b)}Z"/>`;
}
/** A blade of grass, rooted at x on the ground line y, leaning by `lean`. */
const blade = (x: number, y: number, hgt: number, w: number, lean: number, fill: string) => `<path fill="${fill}" d="M${n(x - w / 2)} ${n(y)}C${n(x - w * 0.5 + lean * 0.2)} ${n(y - hgt * 0.55)} ${n(x + lean * 0.55)} ${n(y - hgt * 0.85)} ${n(x + lean)} ${n(y - hgt)}C${n(x + w * 0.5 + lean * 0.5)} ${n(y - hgt * 0.7)} ${n(x + w * 0.55 + lean * 0.15)} ${n(y - hgt * 0.45)} ${n(x + w / 2)} ${n(y)}Z"/>`;

let serial = 0;
export function zebra(): SVGSVGElement {
  const clip = `zebra-${++serial}`;                         // ids are page-wide, and a hidden twin would swallow the clip
  const PLUM = '#2B1B33', brow = bez([330, 146], [262, 190], [178, 284], [92, 372]), jaw = bez([300, 428], [240, 436], [190, 452], [140, 470]);
  const crest = bez([386, 134], [540, 250], [640, 470], [660, 800]), throat = bez([300, 428], [330, 520], [300, 660], [232, 800]);
  const skin = `M330 146C262 190 178 284 92 372C62 402 60 436 80 458C98 476 122 476 140 470C190 452 240 436 300 428C330 520 300 660 232 800L70 1540L772 1540L660 800C640 470 540 250 386 134C368 122 348 132 330 146Z`;
  let s = '', mane = '';
  for (let i = 0; i < 9; i++) { const t = 0.02 + i * 0.108; s += wedge(crest, throat, t, t + 0.062, 0.93 - (i % 2) * 0.18, Math.max(0, t - 0.06), 26); s += wedge(throat, crest, t + 0.05, t + 0.088, 0.36, t + 0.12, 10); }
  for (let i = 0; i < 6; i++) { const t = 0.08 + i * 0.115; s += wedge(brow, jaw, t, t + 0.058, 0.72 - i * 0.03, Math.min(1, t + 0.02), -6); }
  for (let i = 0; i < 4; i++) { const t = 0.05 + i * 0.19; s += wedge(jaw, brow, t, t + 0.09, 0.42, t + 0.1, 8); }
  // The neck runs on below the frame, so the head can be hung as high as a tall screen needs.
  for (let i = 0; i < 8; i++) { const y = 806 + i * 92, l = 224 - i * 20, r = 664 + i * 14; s += `<path d="M${r} ${y}C${r - 170} ${y + 26} ${l + 190} ${y + 70} ${l + 46} ${y + 84}C${l + 190} ${y + 96} ${r - 150} ${y + 78} ${r} ${y + 50}Z"/><path d="M${l - 20} ${y + 34}Q${l + 90} ${y + 48} ${l + 170} ${y + 34}Q${l + 90} ${y + 68} ${l - 24} ${y + 66}Z"/>`; }
  const out = (t: number, k: number): P => { const p = crest(t), q = crest(Math.min(1, t + 0.01)), dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return [p[0] + (dy / l) * k, p[1] - (dx / l) * k]; };
  for (let i = 0; i < 17; i++) { const t = -0.0 + i * 0.054, k = 46 + Math.sin(i * 0.5) * 6; mane += `<path fill="${i % 2 ? '#FFFFFF' : PLUM}" d="M${at(out(t, -3))}L${at(out(t + 0.006, k))}L${at(out(Math.min(0.99, t + 0.052), k + 3))}L${at(out(Math.min(0.99, t + 0.056), -3))}Z"/>`; }
  return svg('40 0 720 800', 'zebra', `<defs><clipPath id="${clip}"><path d="${skin}"/></clipPath></defs>
    <path fill="${PLUM}" d="M396 150C404 96 420 58 452 26C470 70 462 122 430 168Z"/><path fill="#FFFFFF" d="M412 140C418 102 430 76 449 54C456 86 448 118 428 148Z"/>
    ${mane}<path d="${skin}" fill="#FFFFFF"/><g clip-path="url(#${clip})" fill="${PLUM}">${s}<path d="M40 330L150 372L176 470L60 520Z"/><path fill="#FFFFFF" opacity=".9" d="M84 404a7 11 24 1 0 14 6a7 11 24 1 0-14-6z"/></g>
    <path fill="${PLUM}" d="M330 158C338 104 350 66 376 30C400 72 396 122 372 170Z"/><path fill="#C9764A" d="M346 152C352 112 360 86 375 62C386 90 382 122 366 156Z"/>
    <path fill="${PLUM}" d="M226 268C240 240 276 232 300 250C290 278 254 290 226 268Z"/><circle cx="264" cy="258" r="13" fill="#FFFFFF"/><circle cx="262" cy="259" r="8.5" fill="${PLUM}"/><path d="M220 262C240 234 276 224 304 242" fill="none" stroke="#FFFFFF" stroke-width="5"/>`);
}
/** Grass in front. Denser towards one side so there is always a face to find. */
export function grass(seed: number, count: number, tall: number, colors: string[], gap: [number, number] = [0, 0]): SVGSVGElement {
  let s = ''; for (let i = 0; i < count; i++) { const r = (k: number) => hash2(i, k, seed), x = (i / (count - 1)) * 1240 - 20 + (r(1) - 0.5) * 26, near = x > gap[0] && x < gap[1] ? 0.5 : 1; s += blade(x, 420, (tall * (0.62 + r(2) * 0.55)) * near, 17 + r(3) * 15, (r(4) - 0.42) * 90, colors[Math.floor(r(5) * colors.length)]); }
  const g = svg('0 0 1200 400', 'grass', s); g.setAttribute('preserveAspectRatio', 'none'); return g;
}
/** The family at the rail, for scale. The balloon is the only thing in the picture that wants to be looked at. */
export function family(): SVGSVGElement {
  const P = '#2B1B33', body = (x: number, h: number, w: number) => `<circle cx="${x}" cy="${200 - h}" r="${(h * 0.11).toFixed(1)}"/><path d="M${x - w * 0.32} ${200 - h * 0.86}h${w * 0.64}L${x + w * 0.62} 200H${x - w * 0.62}Z"/>`;
  return svg('0 0 240 210', 'family', `<g fill="${P}">${body(60, 128, 34)}<path d="M46 74h28l5-7H41z"/>${body(108, 112, 40)}${body(154, 70, 26)}</g><path d="M164 142C176 110 182 86 184 62" fill="none" stroke="${P}" stroke-width="2"/><path d="M184 8c17 0 27 12 27 27c0 16-14 27-24 29l3 5h-12l3-5c-10-2-24-13-24-29c0-15 10-27 27-27z" fill="#F2476A"/><g fill="${P}"><path d="M0 156h240v6H0zM20 150h6v60h-6zM214 150h6v60h-6z"/></g>`);
}

const LAND: Record<ScenarioDef['climate'], { sky: string; sun: string; far: string; mid: string; near: string; tree: string }> = {
  temperate: { sky: '#BFE3EA', sun: '#E9D43A', far: '#8FB9A8', mid: '#7FA653', near: '#5E8C4A', tree: '#3D6B3C' }, continental: { sky: '#DCECEF', sun: '#F2C94A', far: '#A9BCC4', mid: '#8B9E72', near: '#5C7350', tree: '#2F5140' },
  arid: { sky: '#F6DFB4', sun: '#F2476A', far: '#D9936A', mid: '#C9764A', near: '#E2C894', tree: '#5E8C4A' }, tropical: { sky: '#BFE3EA', sun: '#F2A03A', far: '#4F9A8A', mid: '#3D7D4E', near: '#2F6440', tree: '#1F4C36' }, coastal: { sky: '#CFE9EC', sun: '#FFFFFF', far: '#57AFB4', mid: '#2F8FA8', near: '#E6CF9C', tree: '#5E8C4A' },
};
export function postcard(s: Pick<ScenarioDef, 'seed' | 'climate' | 'startMonth' | 'id'>): SVGSVGElement {
  const c = LAND[s.climate], r = (k: number) => hash2(k, 3, s.seed), W = 320, H = 180, cold = s.startMonth <= 1 || s.startMonth >= 10 || (s.climate === 'continental' && s.startMonth >= 8); let o = `<rect width="${W}" height="${H}" fill="${c.sky}"/><circle cx="${60 + r(1) * 200}" cy="${46 + r(2) * 26}" r="${22 + r(3) * 12}" fill="${c.sun}"/>`;
  if (s.climate === 'arid') { for (let i = 0; i < 3; i++) { const x = -20 + i * 120 + r(4 + i) * 40, w = 90 + r(8 + i) * 60, h = 34 + r(12 + i) * 34; o += `<path fill="${i % 2 ? c.mid : c.far}" d="M${x} 130L${x + 14} ${130 - h}H${x + w - 16}L${x + w} 130Z"/>`; } o += `<path fill="${c.near}" d="M0 124L110 116L230 128L320 118V180H0Z"/>`; for (let i = 0; i < 3; i++) { const x = 40 + r(20 + i) * 240, y = 166 - i * 9, k = 26 + r(24 + i) * 16; o += `<path stroke="${c.tree}" stroke-width="7" fill="none" d="M${x} ${y}v${-k}M${x} ${y - k * 0.42}h-11v${-k * 0.34}M${x} ${y - k * 0.3}h11v${-k * 0.4}"/>`; } }
  else if (s.climate === 'coastal') { o += `<rect y="92" width="${W}" height="90" fill="${c.far}"/><rect y="116" width="${W}" height="70" fill="${c.mid}"/>`; for (let i = 0; i < 2; i++) { const x = 70 + r(4 + i) * 180, y = 108 + i * 14; o += `<path fill="#FFFFFF" d="M${x} ${y}V${y - 34}L${x + 22} ${y}Z"/><path fill="#2B1B33" d="M${x - 12} ${y + 3}h40l-7 8h-26z"/>`; } o += `<path fill="${c.near}" d="M0 160C80 138 180 172 320 146V180H0Z"/>`; }
  else { o += `<path fill="${c.far}" d="M0 118L${50 + r(4) * 30} ${76 + r(5) * 12}L${130 + r(6) * 20} 112L${210 + r(7) * 30} ${66 + r(8) * 16}L320 108V180H0Z"/>`; if (cold) o += `<path fill="#FFFFFF" d="M${210 + r(7) * 30} ${66 + r(8) * 16}l-20 17l12-3l9 7l8-6l12 5z"/>`; o += `<path fill="${c.mid}" d="M0 134C70 104 150 142 320 116V180H0Z"/><path fill="${cold ? '#F3F7F8' : c.near}" d="M0 156C110 134 200 166 320 142V180H0Z"/>`;
    for (let i = 0; i < 9; i++) { const x = 12 + r(20 + i) * 296, y = 142 + r(40 + i) * 22, k = 20 + r(60 + i) * 18; o += s.climate === 'continental' ? `<path fill="${c.tree}" d="M${x} ${y - k * 1.5}l${k * 0.42} ${k * 1.5}h${-k * 0.84}z"/>` : `<path fill="#6E4A33" d="M${x - 1.5} ${y - k * 0.5}h3v${k * 0.6}h-3z"/><circle cx="${x}" cy="${y - k * 0.8}" r="${k * 0.42}" fill="${c.tree}"/>`; } }
  const g = svg(`0 0 ${W} ${H}`, 'postcard', o); g.setAttribute('preserveAspectRatio', 'xMidYMid slice'); return g;
}
