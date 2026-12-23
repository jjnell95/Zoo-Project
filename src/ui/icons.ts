// Pictograms. One 24-unit grid, one 2-unit line with square ends and mitred corners, solid only where a sign painter would fill.
// p = stroked path, f = filled path.
type Glyph = { p?: string; f?: string };
const disc = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const oval = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;

const G = {
  // build categories
  wall: { p: 'M2 9h20M2 15h20', f: 'M4 5l2-2 2 2v16H4zM16 5l2-2 2 2v16h-4z' },
  ground: { p: 'M2 19h20', f: 'M4 17l6-10 4 6 2-3 4 7z' },
  path: { p: 'M3 22L9 2M21 22L15 2M12 3v3M12 9v4M12 16v5' },
  tree: { p: 'M12 22v-9M12 17l4-3', f: 'M12 2l7 11H5z' },
  house: { p: 'M5 11v9h14v-9M10 20v-6h4v6', f: 'M1 9l11-4 11-3v3.5L12 9 1 12.5z' },
  paw: { f: `${oval(5, 11, 2.1, 2.8)}${oval(9.6, 6.6, 2.1, 3)}${oval(14.4, 6.6, 2.1, 3)}${oval(19, 11, 2.1, 2.8)}M12 11.5c3 0 6 4 6 6.6 0 3.4-3.6 2.4-6 2.4s-6 1-6-2.4c0-2.6 3-6.6 6-6.6z` },
  person: { f: `${disc(12, 6, 3.4)}M5 21l2.4-10h9.2L19 21z` },
  spade: { p: 'M12 3v10M8 3h8', f: 'M7 12h10v4l-5 6-5-6z' },
  // places and books
  flask: { p: 'M8 3h8M10 3v6L4.6 20h14.8L14 9V3', f: 'M8 15h8l2 4.4H6z' },
  chart: { p: 'M3 3v18h18M7 15l4-5 4 3 5-7' },
  heart: { f: 'M12 21L3 12c-2-2.6-1-8 3.6-8C9.4 4 12 7 12 7s2.6-3 5.4-3C22 4 23 9.4 21 12z' },
  eye: { p: 'M2 12l5-5h10l5 5-5 5H7z', f: disc(12, 12, 2.8) },
  leaf: { p: 'M4 20L14 10', f: 'M20 4c1 9-3 14-10 14l-3-1-1-3C6 7 11 3 20 4z' },
  wave: { p: 'M2 9l4-3 4 3 4-3 4 3 4-3M2 15l4-3 4 3 4-3 4 3 4-3M2 21l4-3 4 3 4-3 4 3 4-3' },
  bone: { p: 'M8 16l8-8', f: `${disc(4.8, 15.8, 2.5)}${disc(8.2, 19.2, 2.5)}${disc(15.8, 4.8, 2.5)}${disc(19.2, 8.2, 2.5)}` },
  book: { p: 'M12 6L4 4v14l8 2 8-2V4zM12 6v14' },
  mail: { p: 'M2 5h20v14H2zM2 6l10 8L22 6' },
  bell: { p: 'M3 18h18M12 2v3', f: 'M5 18c1.5-3 1-6 2-9s2.6-4 5-4 4 1 5 4 .5 6 2 9zM10 20h4v2h-4z' },
  gear: { p: 'M2 7h20M2 17h20', f: 'M13 3h5v8h-5zM6 13h5v8H6z' },
  menu: { p: 'M3 6h18M3 12h18M3 18h18' },
  flag: { p: 'M5 2v20', f: 'M6 3h14l-4 5 4 5H6z' },
  coin: { p: `${disc(12, 12, 9)}M12 6v12M15 8.500h-4.500L9 10l1 2h4l1 2-1.5 1.500H9` },
  ticket: { p: 'M3 6h18v4l-2 2 2 2v4H3v-4l2-2-2-2zM14 6v2M14 11v2M14 16v2' },
  calendar: { p: 'M4 5h16v16H4zM4 10h16M8 2v5M16 2v5', f: 'M13 14h4v4h-4z' },
  crowd: { f: `${disc(7, 8, 2.7)}${disc(17, 8, 2.7)}${disc(12, 6, 3)}M1.5 20L3 12h4.500L6.5 20zM22.5 20L21 12h-4.500l1 8zM8 21l1-10.500h6L16 21z` },
  map: { p: 'M3 6l6-2 6 3 6-2v13l-6 2-6-3-6 2zM9 4v13M15 7v13' },
  crate: { p: 'M3 8h18v12H3zM3 8l3-4h12l3 4M7 8v12M17 8v12M7 20L17 8' },
  star: { f: 'M12 1l1.8 7.200L20 4l-4.2 6.200L23 12l-7.2 1.800L20 20l-6.2-4.200L12 23l-1.8-7.200L4 20l4.2-6.200L1 12l7.2-1.800L4 4l6.2 4.200z' },
  // time and camera
  pause: { f: 'M5 4h5v16H5zM14 4h5v16h-5z' },
  play: { f: 'M6 3l14 9-14 9z' },
  fast: { f: 'M2 4l10 8-10 8zM12 4l10 8-10 8z' },
  faster: { f: 'M1 5l7 7-7 7zM8 5l7 7-7 7zM15 5l7 7-7 7z' },
  turnLeft: { p: 'M6 8a8 8 0 1 1-1.5 7', f: 'M3 2l1 9 8-3z' },
  turnRight: { p: 'M18 8a8 8 0 1 0 1.5 7', f: 'M21 2l-1 9-8-3z' },
  plus: { p: 'M12 4v16M4 12h16' },
  minus: { p: 'M4 12h16' },
  layers: { p: 'M3 12l9 5 9-5M3 16.500l9 5 9-5', f: 'M12 2l10 5.5-10 5.500L2 7.500z' },
  grid: { p: 'M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18' },
  undo: { p: 'M8 7h7a5 5 0 0 1 0 11H6', f: 'M9 1.500v11L2 7z' },
  // tools
  line: { p: 'M5 19V8h13', f: 'M2.5 16.500h5v5h-5zM16 5.500h5v5h-5z' },
  yard: { p: 'M5 5h14v14H5z', f: 'M2.5 2.500h5v5h-5zM16.5 16.500h5v5h-5z' },
  brush: { p: 'M20 3l-8 9', f: 'M12.5 11l1.8 1.600c-.3 5-4.3 8.4-11.3 8.4 2-2 1.5-3.5 2.5-6s4-4 7-4z' },
  scatter: { f: `${disc(6, 6, 2.2)}${disc(17, 5, 2.2)}${disc(11, 12, 2.2)}${disc(19, 14, 2.2)}${disc(5, 17, 2.2)}${disc(14, 20, 2.2)}` },
  raise: { p: 'M2 21h20M12 17V8', f: 'M12 2l6 8H6z' },
  lower: { p: 'M2 3h20M12 7v9', f: 'M12 22l6-8H6z' },
  flat: { p: 'M2 12h20M7 4v4M17 4v4M7 16v4M17 16v4' },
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
