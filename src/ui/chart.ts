// Two small charts drawn as SVG: a sparkline, and a line chart with a crosshair you can drive by pointer or arrow keys.
import { h } from './dom.ts';
const NS = 'http://www.w3.org/2000/svg';
export const s = (tag: string, a: Record<string, string | number>, ...kids: (Node | string)[]) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); e.append(...kids); return e; };

/** A rough shape of the last months. Values run 0 to 100. */
export function spark(vals: readonly number[]): Element {
  const w = 150, hh = 30, n = vals.length, x = (i: number) => 3 + (i / Math.max(1, n - 1)) * (w - 8), y = (v: number) => hh - 4 - (Math.max(0, Math.min(100, v)) / 100) * (hh - 8);
  const g = s('svg', { viewBox: `0 0 ${w} ${hh}`, class: 'spark', role: 'img', 'aria-label': `From ${Math.round(vals[0])} to ${Math.round(vals[n - 1])} over ${n} months` });
  g.append(s('line', { x1: 0, x2: w, y1: hh - 4, y2: hh - 4, class: 'axis' }), s('path', { d: vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(''), class: 'line' }), s('circle', { cx: x(n - 1), cy: y(vals[n - 1]), r: 3.5, class: 'end' }));
  return g;
}
/** Round numbers that cover the range, about four of them. */
export function ticks(lo: number, hi: number, want = 4): number[] {
  if (hi <= lo) hi = lo + 1; const raw = (hi - lo) / want, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(k => k >= raw)!;
  const out: number[] = []; for (let v = Math.floor(lo / step) * step; v < hi + step * 0.999; v += step) out.push(Math.abs(v) < step / 1e6 ? 0 : +v.toPrecision(10)); return out;
}
export interface Series { title: string; values: number[]; labels: string[]; fmt: (n: number) => string; zero?: boolean; wide?: number }
export function lineChart(o: Series): HTMLElement {
  const W = o.wide ?? 720, H = W < 500 ? 190 : 230, L = 62, R = 64, T = 14, B = 26, n = o.values.length;
  if (n < 2) return h('p', { class: 'empty chart-empty' }, 'The line starts after two month-ends.');
  const lo = Math.min(...o.values, o.zero === false ? Infinity : 0), hi = Math.max(...o.values, o.zero === false ? -Infinity : 0), tk = ticks(lo, hi), y0 = tk[0], y1 = tk[tk.length - 1];
  const x = (i: number) => L + (i / (n - 1)) * (W - L - R), y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const g = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'plot', role: 'img', 'aria-label': `${o.title}. ${o.labels[0]}: ${o.fmt(o.values[0])}. ${o.labels[n - 1]}: ${o.fmt(o.values[n - 1])}.` });
  for (const t of tk) g.append(s('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), class: t === 0 ? 'axis' : 'grid' }), s('text', { x: L - 8, y: y(t) + 4, 'text-anchor': 'end' }, o.fmt(t)));
  const every = Math.max(1, Math.ceil(n / ((W - L - R) / 92))); for (let i = 0; i < n; i++) if ((n - 1 - i) % every === 0) g.append(s('text', { x: x(i), y: H - 7, 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }, o.labels[i].replace(/^(\w{3})\w* (\d{4})$/, '$1 $2')));
  const d = o.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  g.append(s('path', { d: `${d}L${x(n - 1)} ${y(Math.max(0, y0))}L${x(0)} ${y(Math.max(0, y0))}Z`, class: 'wash' }), s('path', { d, class: 'line' }), s('circle', { cx: x(n - 1), cy: y(o.values[n - 1]), r: 4.5, class: 'end' }), s('text', { x: x(n - 1) + 9, y: y(o.values[n - 1]) + 4, class: 'last' }, o.fmt(o.values[n - 1])));
  const hair = s('line', { y1: T, y2: H - B, class: 'hair', visibility: 'hidden' }), knob = s('circle', { r: 5, class: 'end', visibility: 'hidden' }); g.append(hair, knob);
  const tip = h('div', { class: 'chart-tip', hidden: true }), box = h('div', { class: 'chart', tabindex: '0', 'aria-label': `${o.title}, chart. Left and right arrows read the months.` }, g, tip); let at = n - 1;
  const show = (i: number) => { at = Math.max(0, Math.min(n - 1, i)); for (const e of [hair, knob]) e.setAttribute('visibility', 'visible'); hair.setAttribute('x1', String(x(at))); hair.setAttribute('x2', String(x(at))); knob.setAttribute('cx', String(x(at))); knob.setAttribute('cy', String(y(o.values[at]))); tip.hidden = false; tip.replaceChildren(h('b', null, o.fmt(o.values[at])), h('span', null, o.labels[at])); tip.style.left = `${(x(at) / W) * 100}%`; tip.classList.toggle('flip', at > n * 0.7); };
  const hide = () => { tip.hidden = true; for (const e of [hair, knob]) e.setAttribute('visibility', 'hidden'); };
  box.addEventListener('pointermove', e => { const r = g.getBoundingClientRect(); show(Math.round((((e.clientX - r.left) / r.width) * W - L) / ((W - L - R) / (n - 1)))); }); box.addEventListener('pointerleave', hide); box.addEventListener('blur', hide);
  box.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); else if (e.key === 'ArrowRight') show(at + 1); else return; e.preventDefault(); e.stopPropagation(); });
  return box;
}
