import { shareWalk } from '../sim/shared-walk.ts';
import { fitPrint } from '../sim/close-fit.ts';
// Copying and stamping with the pointer: what a box on the ground would take, and how what is in hand would lie. Shared by the copy tool and the move tool.
import type { Command, Ghost, Pick, Rot, Sim } from '../core/types.ts';
import { PRINT_SIDE, type Area, type Blueprint, type PrintPart } from '../core/blueprint.ts';
import type { App } from './app.ts';
import { BUILDINGS } from '../content/index.ts';
import { footprint, idx } from '../core/grid.ts';
import { coverOf, takeArea, turnPrint } from '../sim/blueprint.ts';
import { contents, savedPrints, starters } from './blueprints.ts';
import { rectOf, type Pt } from './geom.ts';

/** What the pointer carries. `called` is the name of the one exhibit in it. `box` and `part` are how a copy was taken, for taking it again another way and for a move, and `lies` is where its paper lay. */
export interface Hand { palette?:import('../core/district.ts').Finish; id: string; print: Blueprint; box?: Area; part?: PrintPart; lies?: Area; edits: number; called?: string; adopt?: boolean }
export const PARTS: { v: PrintPart; name: string; title: string }[] = [
  { v: 'all', name: 'Everything', title: 'Ground, plants, paths, fences and buildings' }, { v: 'garden', name: 'Garden', title: 'Plants, ponds and painted ground' },
  { v: 'built', name: 'Paths and buildings', title: 'Paths, benches, stands and shops' }, { v: 'exhibit', name: 'Exhibit', title: 'Whole exhibits, with their fences. Click inside one, or drag around several' },
];
const CHOSEN = '#4DB8FF';

/** The tile box of an exhibit. */
export function around(sim: Sim, id: number): Area { const w = sim.state.world.w, e = sim.d.byId.exhibit(id)!, xs = e.tiles.map(t => t % w), ys = e.tiles.map(t => Math.floor(t / w)), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1, exhibit: id }; }
/** Where a drag from one tile to another would take from. No drag at all means the thing under the pointer: a building, or the whole exhibit. */
export function areaFrom(sim: Sim, a: Pt, b: Pt, part: PrintPart): { area: Area; part: PrintPart; full: boolean } {
  const w = sim.state.world, near = (p: number, q: number) => (Math.abs(q - p) < PRINT_SIDE ? q : p + Math.sign(q - p) * (PRINT_SIDE - 1)), end = { x: near(a.x, b.x), y: near(a.y, b.y) }, full = end.x !== b.x || end.y !== b.y;
  if (a.x !== b.x || a.y !== b.y) return { area: rectOf(w, a, end), part, full };
  const t = idx(w, a.x, a.y), stand = sim.d.byId.building(sim.d.buildingAt[t]), room = sim.d.exhibitAt[t];
  if (stand && part !== 'exhibit' && part !== 'garden') { const [fw, fd] = footprint(BUILDINGS[stand.def], stand.rot); return { area: { x: stand.x, y: stand.y, w: fw, h: fd }, part: 'built', full }; }
  if (room) return { area: around(sim, room), part: part === 'garden' ? part : 'exhibit', full };
  return { area: { x: a.x, y: a.y, w: 1, h: 1 }, part, full };
}
/** Somebody lives in an exhibit that would come along. */
export function lodged(sim: Sim, area: Area, part: PrintPart) { const t = takeArea(sim, area, part); return typeof t === 'string' ? undefined : t.rooms.find(e => sim.d.animalsIn(e.id).length); }
export interface Proposal { cmds: Command[]; ghost: Ghost | null; note: string; warn?: string }
/** The box while it is drawn, with what it would take lit up. */
export function showBox(sim: Sim, a: Pt, b: Pt, part: PrintPart, move: boolean): Proposal {
  const w = sim.state.world, at = areaFrom(sim, a, b, part), t = takeArea(sim, at.area, at.part), tiles: number[] = [];
  if (typeof t !== 'string') coverOf(t.print).forEach((v, i) => { if (v) tiles.push((t.area.y + Math.floor(i / t.print.w)) * w.w + t.area.x + i % t.print.w); });
  const dragged = a.x !== b.x || a.y !== b.y, home = move && lodged(sim, at.area, at.part);
  return { cmds: [], ghost: { kind: 'tiles', tiles, color: CHOSEN, bad: [], ...(at.area.exhibit ? {} : { frame: at.area }) }, note: typeof t === 'string' && (dragged || part === 'exhibit') ? t : typeof t === 'string' || (!dragged && at.area.w === 1 && at.area.h === 1 && !t.stands.length) ? 'Drag a box around what you want' : `${t.print.w}\u00a0×\u00a0${t.print.h} · ${contents(t.print)}`,
    warn: home ? `Animals live in ${home.name}. It cannot move until they do.` : at.full ? `${PRINT_SIDE} by ${PRINT_SIDE} tiles is the most a blueprint holds.` : undefined };
}
/** How it lies with the pointer in the middle of it. */
export function layHand(hand: Hand, p: Pick, rot: Rot, flip: boolean): { print: Blueprint; x: number; y: number } { const print = turnPrint(hand.print, rot, flip); return { print, x: Math.round(p.fx - print.w / 2), y: Math.round(p.fy - print.h / 2) }; }
const sources = new WeakMap<Hand, number[]>();
function source(w: number, hand: Hand): number[] {
  const { lies, print } = hand; let s = sources.get(hand); if (s) return s; sources.set(hand, s = []);
  coverOf(print).forEach((v, i) => { if (v) s.push((lies!.y + Math.floor(i / print.w)) * w + lies!.x + i % print.w); }); return s;
}
/** What letting go would do. `move` picks the source up as well. */
export function showStamp(sim: Sim, hand: Hand, p: Pick, rot: Rot, flip: boolean, move: boolean, join=false, share=false): Proposal {
  const raw=layHand(hand,p,rot,flip);
  const base={x:raw.x,y:raw.y,rot,flip,...(join&&raw.print.rooms.length?{join:true}:{})};
  const initial:Command=move&&hand.box?{type:'shift',from:hand.box,part:hand.part!,...base}:{type:'stamp',print:hand.print,...base};
  const fit=fitPrint(sim,initial,raw.print,share),cmd=fit?.cmd??initial;
  const {x,y}=cmd,print=fit?.print??raw.print,walk=fit?.walk;
  if(!fit&&share&&!move&&print.rooms.length&&shareWalk(sim,print,x,y).blocked)
    return {cmds:[],ghost:{kind:'stamp',print,x,y,ok:false},note:'No free spot for the new path furniture.'};
  const shared=walk?.paths?' · Share '+walk.paths+' path '+(walk.paths===1?'tile':'tiles')+
    (walk.moved?' · Shift '+walk.moved+(walk.moved===1?' new item':' new items'):''):'';
  return { cmds: [cmd], ghost: { kind: 'stamp', print, x, y, ok: true,reuse:fit?.reuse,change:fit?.change, ...(move && hand.lies ? { from: source(sim.state.world.w, hand) } : {}) }, note: `${move ? 'Move' : hand.print.name || 'Your copy'} · ${print.w}\u00a0×\u00a0${print.h}${shared}` };
}
/** Take a box of the ground in hand. Asked again for another choice, or because the zoo has changed. A string says why it cannot be done. */
export function takeHand(sim: Sim, id: string, box: Area, part: PrintPart): Hand | string { const t = takeArea(sim, box, part); return typeof t === 'string' ? t : { id, print: t.print, box, part, lies: t.area, edits: sim.edits, ...(t.rooms.length === 1 && part === 'exhibit' ? { called: t.rooms[0].name } : {}) }; }
export const savedHand = (id: string): Hand | null => { const e = id[0] === 'e' ? starters().find(s => `e${s.id}` === id) : savedPrints().find(s => `s${s.id}` === id); return e ? { id, print: e.print, edits: 0, ...((e.print.rooms.length === 1 && e.print.rooms[0].groups || e.print.rooms.filter(r=>r.species).length>1) ? { adopt: true } : {}) } : null; };
/** The lowest point of a design on the screen, for the tag that goes with it. */
export function below(app: App, g: Extract<Ghost, { kind: 'stamp' }>): Pt { const v = app.game.view, all = [[0, 0], [g.print.w, 0], [0, g.print.h], [g.print.w, g.print.h]].map(([x, y]) => v.project(g.x + x, g.y + y)); return { x: all.reduce((n, q) => n + q.x, 0) / 4, y: Math.max(...all.map(q => q.y)) }; }
