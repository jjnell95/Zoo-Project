// Pictograms on one 24-unit grid. The style sheet draws them with a fat line and round ends.
// p = stroked path, f = filled path.
type Glyph = { p?: string; f?: string };
const disc = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const oval = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;

const G = {
  pin: { p:'M14 3l7 7-3 1-4 5v3l-9-9h3l5-4zM9.5 14.5L3 21' },
  clear: { f: disc(12, 12, 5.5), p: 'M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2' },
  cloudy: { f: 'M6 20a5.5 5.5 0 0 1-.4-11A7 7 0 0 1 19 10a5 5 0 0 1-1 10z' },
  rain: { f: 'M5 14a4.5 4.5 0 0 1 .5-9A7 7 0 0 1 18 6a4 4 0 0 1 0 8z', p: 'M7 17l-1 3M13 17l-2 5M19 17l-1 3' },
  snow: { p: 'M12 1v22M2 6l20 12M2 18L22 6M9 3l3 3 3-3M9 21l3-3 3 3M2 10l4-1-1-4M19 19l-1-4 4-1M2 14l4 1-1 4M19 5l-1 4 4 1' },
  hot: { f: disc(8, 10, 4.5) + disc(17, 18, 2), p: 'M8 2v1M1 5l1 1M1 14l1-1M8 17v1M15 14V5a2 2 0 0 1 4 0v9a4.5 4.5 0 1 1-4 0M17 18v-7' },
  cutaway: { p: 'M3 9l9-5 9 5-9 5zM3 13l9 5 9-5M3 17l9 5 9-5' },
  train: { p:'M5 15V6q0-3 4-3h6q4 0 4 3v9q0 3-4 3H9q-4 0-4-3zm0-4h14M12 4v7M8 18l-3 4M16 18l3 4M7 21h10',f:disc(8.5,14.5,1.3)+disc(15.5,14.5,1.3) },
  cable: { p:'M2 6l20-4M12 4v5m-7 5q0-5 4-5h6q4 0 4 5v4q0 3-4 3H9q-4 0-4-3zm0 2h14M12 9v7' },
  // build categories
  wall: { p: 'M2 9h20M2 15h20', f: 'M4 5l2-2 2 2v16H4zM16 5l2-2 2 2v16h-4z' },
  ground: { p: 'M2 19h20', f: 'M4 17l6-10 4 6 2-3 4 7z' },
  path: { p: 'M3 22L9 2M21 22L15 2M12 3v3M12 9v4M12 16v5' },
  tree: { p: 'M12 22v-9M12 17l4-3', f: 'M12 2l7 11H5z' },
  house: { p: 'M5 11v9h14v-9M10 20v-6h4v6', f: 'M1 9l11-4 11-3v3.5L12 9 1 12.5z' },
  clock: { p: disc(12,12,9.25)+'M12 6.5V12l4 2.5' },
  paw: { f: `${oval(5, 11, 2.1, 2.8)}${oval(9.6, 6.6, 2.1, 3)}${oval(14.4, 6.6, 2.1, 3)}${oval(19, 11, 2.1, 2.8)}M12 11.5c3 0 6 4 6 6.6 0 3.4-3.6 2.4-6 2.4s-6 1-6-2.4c0-2.6 3-6.6 6-6.6z` },
  person: { f: `${disc(12, 6, 3.4)}M5 21l2.4-10h9.2L19 21z` },
  spade: { p: 'M12 3v10M8 3h8', f: 'M7 12h10v4l-5 6-5-6z' },
  // places and books
  flask: { p: 'M8.500 3h7M10 3v6.200L4.600 19a1.300 1.300 0 0 0 1.200 2h12.400a1.300 1.300 0 0 0 1.200-2L14 9.200V3', f: 'M8 14.500h8l2.300 4.500H5.700z' },
  chart: { p: 'M3 3v18h18M7 15l4-5 4 3 5-7' },
  heart: { f: 'M12 21L3 12c-2-2.6-1-8 3.6-8C9.4 4 12 7 12 7s2.6-3 5.4-3C22 4 23 9.4 21 12z' },
  eye: { p: 'M2 12l5-5h10l5 5-5 5H7z', f: disc(12, 12, 2.8) },
  leaf: { p: 'M4 20L14 10', f: 'M20 4c1 9-3 14-10 14l-3-1-1-3C6 7 11 3 20 4z' },
  wave: { p: 'M2 9l4-3 4 3 4-3 4 3 4-3M2 15l4-3 4 3 4-3 4 3 4-3M2 21l4-3 4 3 4-3 4 3 4-3' },
  bone: { p: 'M8 16l8-8', f: `${disc(4.8, 15.8, 2.5)}${disc(8.2, 19.2, 2.5)}${disc(15.8, 4.8, 2.5)}${disc(19.2, 8.2, 2.5)}` },
  book: { p: 'M12 6L4 4v14l8 2 8-2V4zM12 6v14' },
  mail: { p: 'M2 5h20v14H2zM2 6l10 8L22 6' },
  bell: { p: 'M3 18h18M12 2v3', f: 'M5 18c1.5-3 1-6 2-9s2.6-4 5-4 4 1 5 4 .5 6 2 9zM10 20h4v2h-4z' },
  gear: { p: `${disc(12, 12, 3)}M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100` },
  menu: { p: 'M3 6h18M3 12h18M3 18h18' },
  flag: { p: 'M6 21.500V3.500', f: 'M6.500 3.500H19l-3.200 4.300L19 12H6.500z' },
  coin: { p: `${disc(12, 12, 9)}M12 6v12M15 8.500h-4.500L9 10l1 2h4l1 2-1.5 1.500H9` },
  ticket: { p: 'M3 6h18v4l-2 2 2 2v4H3v-4l2-2-2-2zM14 6v2M14 11v2M14 16v2' },
  calendar: { p: 'M4 5h16v16H4zM4 10h16M8 2v5M16 2v5', f: 'M13 14h4v4h-4z' },
  crowd: { f: `${disc(7, 8, 2.7)}${disc(17, 8, 2.7)}${disc(12, 6, 3)}M1.5 20L3 12h4.500L6.5 20zM22.5 20L21 12h-4.500l1 8zM8 21l1-10.500h6L16 21z` },
  map: { p: 'M3 6l6-2 6 3 6-2v13l-6 2-6-3-6 2zM9 4v13M15 7v13' },
  crate: { p: 'M3 8h18v12H3zM3 8l3-4h12l3 4M7 8v12M17 8v12M7 20L17 8' },
  star: { f: 'M12 1.800l3 6.500 7.100.900-5.200 4.900 1.300 7-6.200-3.500-6.200 3.500 1.300-7L1.900 9.200 9 8.300z' },
  // time and camera
  binoculars: { p:disc(6,16,4)+disc(18,16,4)+'M2 15 5 6q1-2 3-2h2v12M22 15l-3-9q-1-2-3-2h-2v12M10 8h4m-4 5h4',f:disc(5,15,1)+disc(17,15,1) },
  camera: { p: 'M2 8h5l2-3h6l2 3h5v12H2zM16 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0', f: disc(19, 11, 1) },
  pause: { f: 'M5 4h5v16H5zM14 4h5v16h-5z' },
  play: { f: 'M6 3l14 9-14 9z' },
  fast: { f: 'M2 4l10 8-10 8zM12 4l10 8-10 8z' },
  faster: { f: 'M1 5l7 7-7 7zM8 5l7 7-7 7zM15 5l7 7-7 7z' },
  turnLeft: { p: 'M4.500 12a7.500 7.500 0 1 0 2.700-5.800', f: 'M3 2.500l1.300 7.600 6-4.400z' },
  turnRight: { p: 'M19.500 12a7.500 7.500 0 1 1-2.700-5.800', f: 'M21 2.500l-1.300 7.600-6-4.400z' },
  plus: { p: 'M12 4v16M4 12h16' },
  minus: { p: 'M4 12h16' },
  layers: { p: 'M12 3l9 5-9 5-9-5zM3.500 12.500L12 17l8.500-4.500M3.500 17L12 21.500l8.500-4.500' },
  grid: { p: 'M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18' },
  undo: { p: 'M9 7L4 12l5 5M4.500 12H14a5 5 0 0 1 0 10h-2' },
  // tools
  line: { p: 'M5 19V8h13', f: 'M2.5 16.500h5v5h-5zM16 5.500h5v5h-5z' },
  curve: { p: 'M5 19C5 9 9 5 19 5', f: 'M2.5 16.500h5v5h-5zM16.5 2.500h5v5h-5z' },
  round: { p: 'M12 4a8 8 0 1 0 .01 0z', f: 'M9.500 9.500h5v5h-5z' },
  yard: { p: 'M5 5h14v14H5z', f: 'M2.5 2.500h5v5h-5zM16.5 16.500h5v5h-5z' },
  brush: { p: 'M20 3l-8 9', f: 'M12.5 11l1.8 1.600c-.3 5-4.3 8.4-11.3 8.4 2-2 1.5-3.5 2.5-6s4-4 7-4z' },
  scatter: { f: `${disc(6, 6, 2.2)}${disc(17, 5, 2.2)}${disc(11, 12, 2.2)}${disc(19, 14, 2.2)}${disc(5, 17, 2.2)}${disc(14, 20, 2.2)}` },
  mountain: { p: 'M2 20L10 4l5 10 3-5 5 11zM7 10l2 1 1-2 3 2', f: 'M4 19l3-6 3 1 2-1 4 6z' },
  raise: { p: 'M2 21h20M12 17V8', f: 'M12 2l6 8H6z' },
  lower: { p: 'M2 3h20M12 7v9', f: 'M12 22l6-8H6z' },
  flat: { p: 'M2 12h20M7 4v4M17 4v4M7 16v4M17 16v4' },
  smooth: { p: 'M2 21h20M3 8l4-4 5 4 5-4 4 4', f: 'M2 18.500c5 0 6-7 10-7s5 7 10 7z' },
  move: { p: 'M12 5v14M5 12h14', f: 'M12 1l3.5 5h-7zM12 23l3.5-5h-7zM1 12l5-3.500v7zM23 12l-5-3.500v7z' },
  gate: { p: 'M3 2v20M21 2v20M3 8h18M3 17h18M9 8v9M15 8v9' },
  crosshair: { p: `${disc(12, 12, 6)}M12 1v6M12 17v6M1 12h6M17 12h6` },
  // life
  food: { p: 'M4 20h16', f: 'M2 12h20l-3 7H5zM8 10l2-6h1.800L11 10zM13 10l2-5h1.800L15 10z' },
  drop: { f: 'M12 2l5.6 9.500a6.6 6.6 0 1 1-11.2 0z' },
  moon: { f: 'M20 15A9 9 0 1 1 10 3a7.5 7.5 0 0 0 10 12z' },
  cross: { f: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z' },
  ball: { p: `${disc(12, 12, 9)}M4 8c5 1 11 1 16 0M4 16c5-1 11-1 16 0` },
  pair: { p: `${disc(8.5, 14.5, 5)}${disc(15.5, 9.5, 5)}` },
  male: { p: `${disc(10, 14, 6)}M14.5 9.500L20 4M14 4h6v6` },
  female: { p: `${disc(12, 8.5, 5.5)}M12 14v8M8 18.500h8` },
  family: { p: 'M6 8v4h12V8M12 12v4', f: `${disc(6, 5, 3)}${disc(18, 5, 3)}${disc(12, 19, 3)}` },
  // states
  lock: { p: 'M8 11V7a4 4 0 0 1 8 0v4', f: 'M5 11h14v10H5z' },
  check: { p: 'M4 12.500l5.5 5.500L20 6' },
  alert: { f: 'M12 1.500L23 21H1zM10.9 8l.4 7h1.400l.4-7zM11 16.500v2.200h2v-2.200z' },
  info: { p: disc(12, 12, 9), f: 'M11 10.500h2V17h-2zM11 7h2v2h-2z' },
  ask: { p: `${disc(12, 12, 9)}M9 9.500a3 3 0 1 1 3 3.500v1.5`, f: 'M11 16h2v2h-2z' },
  close: { p: 'M5 5l14 14M19 5L5 19' },
  signpost: { p: 'M12 3v2m0 5v3m0 5v3M4 5h13l3 2.5-3 2.5H4ZM20 13H7l-3 2.5L7 18h13Z' },
  expand: { p: 'M4 10V4h6M14 4h6v6M20 14v6h-6m-4 0H4v-6' },
  shrink: { p: 'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3' },
  search: { p: `${disc(10, 10, 6.5)}M15 15l6 6` },
  right: { p: 'M9 4l8 8-8 8' },
  left: { p: 'M15 4l-8 8 8 8' },
  down: { p: 'M4 9l8 8 8-8' },
  up: { p: 'M4 15l8-8 8 8' },
  save: { p: 'M4 4h13l3 3v13H4zM8 4v5h7V4', f: 'M8 13h8v7H8z' },
  out: { p: 'M4 14v6h16v-6M12 16V6', f: 'M12 2l5 6H7z' },
  into: { p: 'M4 14v6h16v-6M12 4v9', f: 'M12 17l5-6H7z' },
  bin: { p: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7' },
  pencil: { p: 'M4 20l1-5L16 4l4 4L9 19z' },
  note: { p: 'M9 18V5l11-2v13', f: `${oval(6.5, 18, 3, 2.5)}${oval(17.5, 16, 3, 2.5)}` },
  wrench: { p: 'M10 14l-6 6', f: 'M10 11a6 6 0 0 1 8-8l-3.5 4 2.5 2.500L21 6a6 6 0 0 1-8 8l-3 1-1-1z' },
  truck: { p: 'M2 6h12v11H2zM14 10h4l4 4v3h-8', f: `${disc(7, 18, 2.5)}${disc(17.5, 18, 2.5)}` },
  halfstar: { f: 'M12 1.800v15.800l-6.200 3.500 1.300-7L1.900 9.200 9 8.300z' },
  chat: { p: 'M4 5h16v11h-9.500L6 20v-4H4z' },
  sliders: { p: 'M4 7h9M18.500 7H20M4 17h1.500M11 17h9', f: `${disc(15.7, 7, 2.8)}${disc(8.2, 17, 2.8)}` },
  trash: { p: 'M4 6.500h16M9 6V3.500h6V6M6.300 6.500L7.300 21h9.400l1-14.500M10.300 10.500v6.500M13.700 10.500v6.500' },
  zoo: { p: 'M4 21V10a8 8 0 0 1 16 0v11M8.500 21v-9a3.500 3.500 0 0 1 7 0v9M2.500 21h19' },
  more: { f: `${disc(5, 12, 2.3)}${disc(12, 12, 2.3)}${disc(19, 12, 2.3)}` },
  hand: { p: 'M8 12V6a1.600 1.600 0 0 1 3.200 0v5M11.200 10V4.500a1.600 1.600 0 0 1 3.200 0V11M14.400 6a1.600 1.600 0 0 1 3.200 0v8.500c0 4-2.300 6.500-5.800 6.500-2.700 0-4.300-1.200-5.600-3.700L4 13.200c-.700-1.600 1.400-2.700 2.500-1.300L8 14' },
  trophy: { p: 'M7.500 5H3.500c0 4 1.500 6 4.500 6M16.500 5h4c0 4-1.500 6-4.500 6M12 14v4M8 21h8', f: 'M7 3h10v6a5 5 0 0 1-10 0zM9.500 18h5l1 3h-7z' },
  globe: { p: `${disc(12, 12, 9)}M3 12h18M12 3c3 2.500 4 5.500 4 9s-1 6.500-4 9c-3-2.500-4-5.500-4-9s1-6.500 4-9z` },
  gift: { p: 'M4 9h16v4H4zM5.500 13v8h13v-8M12 9v12M12 9C9 9 6.500 7.500 7.500 5S12 6 12 9c0-3 3.500-6.500 4.500-4S15 9 12 9z' },
  redo: { p: 'M15 7l5 5-5 5M19.500 12H10a5 5 0 0 0 0 10h2' },
  copy: { p: 'M9 8h11v13H9zM15 4.500V3H4v13h1.500', f: 'M12 11.500h5v2h-5zM12 15.500h5v2h-5z' },
  flip: { p: 'M12 2v3M12 8v3M12 13.500v3M12 19v3', f: 'M9.500 5v14H1.500zM14.500 5v14h8z' },
  share: { p: 'M8 12l8-5M8 12l8 5', f: `${disc(6, 12, 3)}${disc(18, 6, 3)}${disc(18, 18, 3)}` },
  light: { p: 'M1 17h22M6 21h12M12 2v3.500M3.500 6l2.300 2.300M20.500 6l-2.300 2.300', f: 'M6 17a6 6 0 0 1 12 0z' },
} satisfies Record<string, Glyph>;
export type IconId = keyof typeof G;
export const ICON_IDS = Object.keys(G) as IconId[];

const NS = 'http://www.w3.org/2000/svg';
/** Decorative by default: the button around it carries the label. */
export function icon(id: IconId, cls = ''): SVGSVGElement {
  const g = G[id] as Glyph, s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', `ic ${cls}`); s.setAttribute('aria-hidden', 'true');
  if (g.f) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', g.f); p.setAttribute('class', 'ic-f'); s.appendChild(p); }
  if (g.p) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', g.p); p.setAttribute('class', 'ic-p'); s.appendChild(p); }
  return s;
}
/** The round faces of the game: green and smiling, yellow and flat, red and frowning. */
export function face(tone: -1 | 0 | 1, cls = ''): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', `face face-${tone > 0 ? 'good' : tone < 0 ? 'bad' : 'fair'} ${cls}`); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<circle class="face-c" cx="12" cy="12" r="10.4"/><path class="face-s" d="M5.200 7.600a8.200 8.200 0 0 1 13.600 0c-4-2-9.600-2-13.600 0z"/><ellipse class="face-e" cx="8.500" cy="9.800" rx="1.500" ry="1.900"/><ellipse class="face-e" cx="15.500" cy="9.800" rx="1.500" ry="1.900"/><path class="face-m" d="${tone > 0 ? 'M6.800 14c2 4.200 8.400 4.200 10.400 0' : tone < 0 ? 'M7.200 17.200c1.800-3.800 7.800-3.800 9.600 0' : 'M7.500 15.600h9'}"/>`;
  return s;
}
/** Which face a reading out of 100 wears. */
export const faceFor = (n: number): -1 | 0 | 1 => (n >= 70 ? 1 : n >= 45 ? 0 : -1);
