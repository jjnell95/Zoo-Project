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
const INK = '#2B1B33', RUST = '#9C4A36', STONE = '#8B8178', PALE = '#B9B0A4';
const box = (x: number, y: number, w: number, h: number, fill: string) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"/>`, poly = (d: string, fill: string) => `<path fill="${fill}" d="${d}"/>`, many = (k: number, f: (i: number) => string) => Array.from({ length: k }, (_, i) => f(i)).join('');
const boxcar = (x: number, y: number) => box(x, y - 24, 58, 21, RUST) + poly(`M${x - 2} ${y - 24}l5 -5h52l5 5z`, '#6F3227') + box(x + 22, y - 21, 14, 18, '#B9614A') + many(4, i => `<circle cx="${x + 8 + i * 14}" cy="${y - 1}" r="3.4" fill="${INK}"/>`), rails = (y: number) => box(0, y + 2, 320, 2, INK) + many(32, i => box(i * 10 + 2, y + 4, 6, 2, '#6E4A33'));
/** What stands on each piece of ground, so that no two cards are of the same place. Kept to the middle, where every size of card shows it. */
const LANDMARK: Record<string, () => string> = {
  first_yard: () => many(8, i => box(84 + i * 22, 112, 4, 24, '#6E4A33')) + box(80, 116, 166, 4, '#8A6144') + box(80, 126, 166, 4, '#8A6144') + [[112, 138], [134, 141], [122, 127]].map(([x, y]) => poly(`M${x} ${y}l16 -5l7 4v11l-16 5l-7 -4z`, '#D9B24C') + poly(`M${x} ${y}l7 4v11l-7 -4z`, '#B78E35')).join(''),
  the_pit: () => box(92, 86, 136, 58, STONE) + poly('M130 138c1-14 12-22 28-21c9-2 18 0 22 4c5-6 15-5 19 1l6 7l-9 3c-2 4-4 6-7 7v5h-8l-2-6h-22l-2 6h-8l-1-7l-5 7h-8z', '#6B452E') + many(18, i => box(92 + i * 8, 82, 2, 62, INK)) + box(90, 82, 140, 3, INK) + box(90, 141, 140, 4, INK),
  no_fences: () => [[118, 46, PALE], [112, 42, '#6F9450'], [96, 35, STONE], [90, 31, '#7FA653'], [74, 24, PALE], [68, 20, '#8DB55F']].map(([rx, ry, c]) => `<ellipse cx="160" cy="132" rx="${rx}" ry="${ry}" fill="${c}"/>`).join('') + poly('M0 150C80 138 110 160 170 148S270 146 320 138V152C260 156 230 160 170 160S70 152 0 162z', '#4F9FB2'),
  long_winter: () => rails(142) + boxcar(166, 142) + boxcar(230, 142) + poly('M112 144l7 -38h4l-4 38zM146 144l-7 -38h-4l4 38z', INK) + box(116, 122, 26, 2, INK) + box(110, 78, 38, 28, RUST) + poly('M107 78l22 -16l22 16z', '#6F3227'),
  red_ink: () => box(158, 60, 4, 20, INK) + many(8, i => poly(`M160 74L${112 + i * 12} 98h12z`, i % 2 ? '#FFFFFF' : '#C4314F')) + many(8, i => poly(`M${112 + i * 12} 98h12a6 6 0 0 1 -12 0z`, i % 2 ? '#C4314F' : '#FFFFFF')) + many(5, i => box(120 + i * 19, 102, 3, 34, INK)) + box(110, 136, 100, 7, '#C9764A') + box(104, 143, 112, 5, INK),
  low_tide: () => poly('M52 146C80 122 120 112 164 112s92 12 116 34l-8 34H56z', '#E6CF9C') + [[110, 132, '#57AFB4'], [162, 132, '#E59A86'], [214, 132, '#57AFB4'], [136, 146, '#E59A86'], [188, 146, '#57AFB4']].map(([x, y, c]) => poly(`M${x} ${Number(y) - 11}l24 11l-24 11l-24 -11z`, '#7A5A41') + poly(`M${x} ${Number(y) - 8}l18 8l-18 8l-18 -8z`, String(c))).join('') + poly('M154 128l6 -46h3l6 46h-3l-4 -40l-5 40z', INK) + many(8, i => `<path transform="rotate(${i * 45} 161 78)" fill="${i % 2 ? '#FFFFFF' : '#C9764A'}" d="M160 78l-4 -18h11z"/>`),
  pedigree: () => many(2, i => box(110 + i * 74, 78, 26, 66, '#A8513C') + many(5, k => box(110 + i * 74, 88 + k * 11, 26, 1.6, '#D9A38F')) + box(106 + i * 74, 72, 34, 7, PALE) + `<circle cx="${123 + i * 74}" cy="66" r="7" fill="${PALE}"/>`) + many(2, i => box(58 + i * 154, 112, 50, 32, '#3D6B3C') + box(58 + i * 154, 112, 50, 5, '#5E8C4A')) + poly('M136 144h48l12 14h-72z', '#C98A74'),
  tar_and_ice: () => poly('M84 138c10 -14 48 -18 82 -15s74 2 70 14s-44 15 -82 14s-80 0 -70 -13z', INK) + [[128, 136, 8], [168, 142, 11], [204, 133, 6]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.55}" fill="#5A4763"/>`).join('') + poly('M150 132c-4 -22 6 -42 24 -48c-10 14 -14 30 -12 49z', '#F4ECDC') + box(196, 96, 3, 30, '#6E4A33') + box(230, 96, 3, 30, '#6E4A33') + poly('M190 98l24 -14l26 14z', '#FFFFFF') + poly('M214 84l26 14h-14z', '#E9A93A'),
  short_visit: () => rails(112) + many(4, i => boxcar(66 + i * 63, 112)) + poly('M92 124h136l26 30H66z', '#6D6A70') + many(3, i => box(118 + i * 40, 124, 4, 16, '#6E4A33') + `<circle cx="${120 + i * 40}" cy="120" r="11" fill="#7FA653"/>`),
  deep_time: () => [[112, 1], [158, 1.3], [206, 0.9]].map(([x, k]) => many(5, i => poly(`M${n(x - (13 - i * 1.6) * k)} ${n(148 - i * 13 * k)}h${n((26 - i * 3.2) * k)}l${n(-2.4 * k)} ${n(-13 * k)}h${n((-21 + i * 3.2) * k)}z`, ['#C9764A', '#E2C894', '#8B8178', '#C9764A', '#E2C894'][i])) + poly(`M${n(x - 13 * k)} ${n(83 - (k - 1) * 65)}l${n(5 * k)} ${n(-9 * k)}h${n(15 * k)}l${n(6 * k)} ${n(9 * k)}z`, '#6E4A33')).join(''),
};
/** `wide`: cut down to a banner round the landmark. */
export function postcard(s: Pick<ScenarioDef, 'seed' | 'climate' | 'startMonth' | 'id'>, wide = false): SVGSVGElement {
  const c = LAND[s.climate], r = (k: number) => hash2(k, 3, s.seed), W = 320, H = 180, cold = s.startMonth <= 1 || s.startMonth >= 10 || (s.climate === 'continental' && s.startMonth >= 8); let o = `<rect width="${W}" height="${H}" fill="${c.sky}"/><circle cx="${60 + r(1) * 200}" cy="${46 + r(2) * 26}" r="${22 + r(3) * 12}" fill="${c.sun}"/>`;
  if (s.climate === 'arid') { for (let i = 0; i < 3; i++) { const x = -20 + i * 120 + r(4 + i) * 40, w = 90 + r(8 + i) * 60, h = 34 + r(12 + i) * 34; o += `<path fill="${i % 2 ? c.mid : c.far}" d="M${x} 130L${x + 14} ${130 - h}H${x + w - 16}L${x + w} 130Z"/>`; } o += `<path fill="${c.near}" d="M0 124L110 116L230 128L320 118V180H0Z"/>`; for (let i = 0; i < 3; i++) { const x = 40 + r(20 + i) * 240, y = 166 - i * 9, k = 26 + r(24 + i) * 16; o += `<path stroke="${c.tree}" stroke-width="7" fill="none" d="M${x} ${y}v${-k}M${x} ${y - k * 0.42}h-11v${-k * 0.34}M${x} ${y - k * 0.3}h11v${-k * 0.4}"/>`; } }
  else if (s.climate === 'coastal') { o += `<rect y="92" width="${W}" height="90" fill="${c.far}"/><rect y="116" width="${W}" height="70" fill="${c.mid}"/>`; for (let i = 0; i < 2; i++) { const x = 70 + r(4 + i) * 180, y = 108 + i * 14; o += `<path fill="#FFFFFF" d="M${x} ${y}V${y - 34}L${x + 22} ${y}Z"/><path fill="#2B1B33" d="M${x - 12} ${y + 3}h40l-7 8h-26z"/>`; } o += `<path fill="${c.near}" d="M0 160C80 138 180 172 320 146V180H0Z"/>`; }
  else { o += `<path fill="${c.far}" d="M0 118L${50 + r(4) * 30} ${76 + r(5) * 12}L${130 + r(6) * 20} 112L${210 + r(7) * 30} ${66 + r(8) * 16}L320 108V180H0Z"/>`; if (cold) o += `<path fill="#FFFFFF" d="M${210 + r(7) * 30} ${66 + r(8) * 16}l-20 17l12-3l9 7l8-6l12 5z"/>`; o += `<path fill="${c.mid}" d="M0 134C70 104 150 142 320 116V180H0Z"/><path fill="${cold ? '#F3F7F8' : c.near}" d="M0 156C110 134 200 166 320 142V180H0Z"/>`;
    for (let i = 0; i < 9; i++) { const x = 12 + r(20 + i) * 296, y = 142 + r(40 + i) * 22, k = 20 + r(60 + i) * 18; o += s.climate === 'continental' ? `<path fill="${c.tree}" d="M${x} ${y - k * 1.5}l${k * 0.42} ${k * 1.5}h${-k * 0.84}z"/>` : `<path fill="#6E4A33" d="M${x - 1.5} ${y - k * 0.5}h3v${k * 0.6}h-3z"/><circle cx="${x}" cy="${y - k * 0.8}" r="${k * 0.42}" fill="${c.tree}"/>`; } }
  const g = svg(wide ? `0 54 ${W} 100` : `0 0 ${W} ${H}`, 'postcard', o + (LANDMARK[s.id]?.() ?? '')); g.setAttribute('preserveAspectRatio', 'xMidYMid slice'); return g;
}
