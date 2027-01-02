import { plantedForm, type PlantForm } from '../core/plant-forms.ts';
import { fitHabitat } from '../sim/close-fit.ts';
import { pathGarden, type PathGarden } from '../sim/path-gardens.ts';
// Everything the player does to the ground: pointer handling, tool strokes, ghosts and the running cost beside the cursor.
import { SUMMIT, RIDGES } from '../sim/mountains.ts';
import { BASE_LEVEL, tilesAt } from '../sim/world.ts';
import type { MountainSpec, AnimalGroup, EdgingId, Coat, Exhibit, HabitatCommand, HabitatStyle, BarrierId, BuildingId, Command, Ghost, Outcome, PathId, Pick, PlaceCommand, PlaceId, PropId, Ref, Rot, SpeciesId, StaffRole, TerrainId } from '../core/types.ts';
import type { Sfx } from '../core/game.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS, EDGINGS, EDGING_IDS, PATHS, PATH_IDS, PLACES, PROP_IDS, PROPS, SPECIES, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { clamp, edgeTiles, footprint, frontTile, hEdge, idx, inside, tileEdges } from '../core/grid.ts';
import { crossedTiles, edgeRun, edgesIn, outline, perimeter, rectOf, rectTiles, scatterAt, snapProp, strokeTiles, type Pt } from './geom.ts';
import { hash2 } from '../core/rng.ts';
import { frontAccess } from '../sim/paths.ts';
import { deckSite } from '../sim/browse-deck.ts';
import { isWatch } from '../core/watch.ts';
import { watchViews } from '../sim/watch.ts';
import { nearestExhibit } from '../sim/feedings.ts';
import { previewCare, type CarePreview } from '../sim/preview-care.ts';
import { careCard } from './care-preview.ts';
import { scatterMix, type GardenMix } from './planting.ts';
import type { Landscape } from '../content/wilds.ts';
import { landscapeStroke } from './landscape-brush.ts';
import { PaintPlan } from './paint-plan.ts';
import { connectPath } from '../sim/path-link.ts';
import { drawPath, pathGap, type PathMode } from './path-draw.ts';
import { BENDS, curveEdges, follow, ovalTiles, type Bend } from './curve.ts';
import { areaTiles, brushShapeOf, shapeTiles, type BrushShape } from './brush-shape.ts';
import { savePrefs } from './prefs.ts';
import { turnPrint } from '../sim/blueprint.ts';
import { ALREADY } from '../sim/stamp.ts';
import type { PrintPart } from '../core/blueprint.ts';
import { areaFrom, around, below, lodged, savedHand, showBox, showStamp, takeHand, type Hand } from './print-tool.ts';
import { paintPatch, type PaintTarget } from '../sim/ground-plan.ts';
import { itemOfTool } from './catalogue.ts';
import { coatOf, paintable, stainable } from '../content/paints.ts';
import { holdItem } from './print-items.ts';
import { canAdoptFamily, dependents, familySize, groupSize } from '../sim/adoption.ts';
import { habitatFor, starterGroup } from '../sim/habitats.ts';
import { placeFor, placeSize, reach } from '../sim/places.ts';
import { api } from './simapi.ts';
import { catOf, frontOpen, guestFace, planOf, readyFor, speciesName, topComplaint } from './parts.ts';
import { stillToDo } from '../sim/readiness.ts';
import { exhibitBeside, isSign } from '../sim/signs.ts';
import { awardIssue, isTrophy, nextOnShow } from '../sim/trophies.ts';
import { AWARDS } from '../content/awards.ts';
import { strung } from '../sim/treetops.ts';
import { springWarning } from '../sim/spring-access.ts';
import { isPost } from '../core/treetops.ts';
import { ROLE, inline, join, lower, money, plural } from './text.ts';
import { h } from './dom.ts';
import { price } from '../core/money.ts';
import { WorkSlip,reviewOrder,issuePoint,countOrder } from './work-slip.ts';
import { face, faceFor } from './icons.ts';
import type { App } from './app.ts';
import type { Facade } from '../core/types.ts';

export type ClearWhat = 'all' | 'props' | 'buildings' | 'paths' | 'barriers';
export type Tool =
  | { kind: 'barrier'; id: BarrierId } | { kind: 'terrain'; id: TerrainId } | { kind: 'sculpt'; op: 'raise' | 'lower' | 'level' | 'smooth' | 'mountain' }
  | { kind: 'path'; id: PathId } | { kind: 'prop'; id: PropId } | { kind: 'building'; id: BuildingId; move?: number } | { kind: 'place'; id: PlaceId }
  | { kind: 'animal'; id: SpeciesId } | { kind: 'moveAnimal'; animal: number } | { kind: 'staff'; id: StaffRole } | { kind: 'moveStaff'; staff: number } | { kind: 'moveGuest'; guest: number }
  | { kind: 'gate'; exhibit: number } | { kind: 'clear' } | { kind: 'paint' }
  | { kind: 'copy'; move?: boolean } | { kind: 'stamp'; id: string; move?: boolean };   // draw a box around part of the zoo, and what came of it or out of the library
export type Sex = 'm' | 'f';
/** 'yard' covers the whole exhibit under the pointer, and paints like a broad brush outside one. */
export type Brush = 1 | 2 | 3 | 4 | 5 | 'rect' | 'yard';
/** `award` is for the next trophy: null leaves its plaque blank, and without a choice the newest award not on show goes on it. `coat` is on the paint brush. `finish` is the paint copied with a building, for the next ones like it. */
export interface ToolOpts { pathGarden?:PathGarden; shareWalk?:boolean; join?:boolean; mountain:MountainSpec; composition?:AnimalGroup; family?:boolean; animalColor?:number; coat: Coat; finish?: Coat; facade?: Facade; award?: string | null; landscape?: Landscape; nameOnAdoption?: boolean; target?: PaintTarget; group: boolean; habitat: boolean; filter: boolean; style: HabitatStyle; boxWidth?: number; turn: Rot; variation: number; mix: boolean; garden?: GardenMix; plantRot?: number; plantScale?: number; plantForm?:PlantForm; barrier: 'run' | 'yard' | 'round' | 'curve'; brush: Brush; brushSet: boolean; dig: Exclude<Brush, 'yard'>; pathWidth: 1 | 2 | 3; pathMode: PathMode|'link'; bend: Bend; edging?: EdgingId | null; borderOnly?: boolean; shape: BrushShape; scatter: boolean; scatterBrush: 3 | 5 | 7; rot: Rot; rotSet: boolean; sex: Sex; sexSet: boolean; clear: ClearWhat; part: PrintPart; flip: boolean }

interface Plan { cmds: Command[]; ghost: Ghost | null; note: string; free?: string; warn?: string; forecast?: Forecast | null; front?: { x: number; y: number; open: boolean; word?: string } }
/** `risk` is empty when the fence will hold. `first` is what the animal would complain about first. */
export interface Forecast { exhibit: string; species: SpeciesId; score: number; first: { label: string; advice: string } | null; risk: string; total: number; tank: boolean }
/** What the cost tag and the tool strip both show. */
export interface Readout { care?:CarePreview[]; cost: string; note: string; bad: string; warn: string; forecast: Forecast | null; ready: boolean }
interface Stroke { a: Pick; seen: Set<number>; trail: Pt[]; last: Pt; items: { x: number; y: number }[]; xFirst: boolean | null }
interface Ptr { x: number; y: number; sx: number; sy: number; type: string; mode: 'none' | 'tool' | 'pan' | 'pinch'; button: number; moved: boolean; held: boolean }

const SOUND: Record<Tool['kind'], Sfx> = { barrier: 'fence', terrain: 'path', sculpt: 'path', path: 'path', prop: 'plant', building: 'place', place: 'place', animal: 'animal', moveAnimal: 'animal', staff: 'good', moveStaff: 'place', moveGuest: 'place', gate: 'fence', clear: 'demolish', paint: 'path', copy: 'click', stamp: 'place' };
/** Placed with one press: on a touch screen these wait for a confirming tap so the forecast can be read first. */
const single = (t: Tool) => t.kind === 'stamp' || t.kind === 'building' || t.kind === 'place' || t.kind === 'animal' || t.kind === 'moveAnimal' || t.kind === 'staff' || t.kind === 'moveStaff' || t.kind === 'moveGuest' || t.kind === 'gate';
/** One plant or rock is turned an eighth at a time. A hedge is a square block that has to meet its neighbors, so it is neither turned nor sized. */
const EIGHTH = Math.PI / 4;
export { PLANT_SIZES } from '../core/roots.ts';
export const poseable = (t: Tool | null, o: ToolOpts): t is Extract<Tool, { kind: 'prop' }> => t?.kind === 'prop' && !o.scatter && t.id !== 'clipped_hedge';
/** Put away after one use. What comes out of the catalog stays in hand until the player puts it away. */
const once = (t: Tool) => t.kind === 'moveAnimal' || t.kind === 'moveStaff' || t.kind === 'moveGuest' || t.kind === 'gate' || ((t.kind === 'building' || t.kind === 'stamp') && !!t.move);
/** What was last done, for the player who wants it back. Building can be taken back. What `stays` says why it cannot. */
type Deed = { undo: string } | { stays: string };
const DEEDS = 60;                                            // as many as the zoo itself remembers
/** Which way on the ground an arrow key goes: the tile side whose direction on the screen is nearest to this one. */
export type Arrow = 'l' | 'r' | 'u' | 'd';
const ARROW: Record<Arrow, [number, number]> = { r: [2, 1], d: [-2, 1], l: [-2, -1], u: [2, -1] };
const NOTHING: Readout = { cost: '', note: '', bad: '', warn: '', forecast: null, ready: false };

export class Tools {
  tool: Tool | null = null;
  opts: ToolOpts = { shareWalk:true, join:true, mountain:{...SUMMIT}, coat: [null, null], group: false, habitat: false, filter: true, style: 'natural', turn: 0, variation: 0, mix: false, barrier: 'yard', brush: 'yard', brushSet: false, dig: 2, pathWidth: 1, pathMode: 'line', bend: 'free', shape: 'square', scatter: false, scatterBrush: 3, rot: 0, rotSet: false, sex: 'm', sexSet: false, clear: 'all', part: 'all', flip: false };
  /** The blueprint in hand: a fresh copy, or one from the library. */
  hand: Hand | null = null; private copies = 0; private looked: { hand: Hand | null; key: string; out: Outcome } | null = null; private last: Hand | null = null;
  readout: Readout = NOTHING;
  private paint = new PaintPlan();
  /** Ground the player has asked to be shown, until Escape, a tool or another choice puts it away. */
  marked: number[] = [];
  planning = false;
  invoice = '';
  /** Set when the last pointer was a finger. */
  touch = false;
  /** The exhibit the pointer was last over, and what the mouse rests on while there is nothing in hand. */
  over = 0; private rests: { at: { x: number; y: number }; for: number; ref: Ref | null } = { at: { x: 0, y: 0 }, for: 0, ref: null }; private feel = 0; private tapped = { t: 0, x: 0, y: 0 };
  private hold = false; private used = false;              // Space is down, and whether the view has been taken hold of since
  private ptrs = new Map<number, Ptr>();
  private at: { x: number; y: number } | null = null;     // latest pointer spot
  private dirty = false; private stale = 0; private shift = false;
  private rest: { x: number; y: number } | null = null;    // where the last thing was put down: no second one until the pointer leaves
  private pick: Pick | null = null; private stroke: Stroke | null = null;
  private pinned: Pick | null = null;                      // a touch placement waiting to be confirmed
  private salt = 1; private pinch: { d: number; x: number; y: number } | null = null;
  private shownRot = 0;                                     // how the last single plant stood in the preview
  private plan: Plan | null = null; private keyFore = ''; private fore: Forecast | null = null;
  private tag: HTMLElement; private tagKey = ''; private listeners = new Set<() => void>();
  private slip:WorkSlip;
  private locating=false;
  private beforeIssue?:{x:number;y:number;zoom:number};
  private front: HTMLElement; private deeds: Deed[] = []; private undone: { deed?: Deed }[] = [];
  private cursor: Pt | null = null; private home: Pt | null = null;   // the tile the arrow keys are on, and where they were last
  private aloud = h('div', { class: 'sr', role: 'status' }); private hover = h('div', { class: 'hover', hidden: true, 'aria-hidden': 'true' }); private carried = h('div', { class: 'carried', hidden: true, 'aria-hidden': 'true' });

  constructor(private app: App, private world: HTMLElement) {
    this.opts.shape = brushShapeOf(app.prefs.brush);
    this.slip=new WorkSlip(()=>app.sim().state.world,(edge,at)=>{
      const p=issuePoint(app.sim().state.world,edge,at);
      if(!p||this.stroke||this.ptrs.size)return;
      if(!this.locating)this.beforeIssue=app.game.view.center();
      this.locating=true;this.tag.hidden=this.carried.hidden=true;
      const view=app.game.view;
      view.focus?.(p.x,p.y,Math.min(view.center().zoom,17));
      view.setGhost(edge?{kind:'edges',edges:[at],bad:[at],barrier:null}:{kind:'tiles',tiles:[at],bad:[at]});
    },()=>{
      const prev=this.beforeIssue;
      if(this.locating&&prev&&this.app.playing())app.game.view.focus?.(prev.x,prev.y,prev.zoom);
      this.beforeIssue=undefined;this.locating=false;this.clearGhost();this.dirty=true;
    });
    app.root.append(this.slip.root);
    this.tag = h('div', { class: 'tag', hidden: true, 'aria-hidden': 'true' }); this.front = h('div', { class: 'front-mark', hidden: true, 'aria-hidden': 'true' }, h('span')); app.root.append(this.front, this.hover, this.carried, this.tag, this.aloud);
    world.addEventListener('pointerdown', e => this.down(e)); world.addEventListener('pointermove', e => this.move(e));
    world.addEventListener('pointerup', e => this.up(e, true)); world.addEventListener('pointercancel', e => this.up(e, false));
    world.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !this.ptrs.size && !this.cursor) { this.at = null; this.clearGhost(); this.unhover(); } });
    world.addEventListener('contextmenu', e => e.preventDefault()); world.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });   // the middle button moves the view, and must not start the browser scrolling
    world.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // or the click that follows a tap lands on the panel the tap has just opened
    world.addEventListener('wheel', e => { e.preventDefault(); if (!app.playing()) return; const px = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY; app.game.view.zoomBy(Math.exp(-px * 0.0016), e.clientX, e.clientY); this.dirty = true; }, { passive: false });
  }
  /** At work on the ground with a tool in hand: on a short screen the catalog folds away until it is asked for. */
  private work() { if (this.tool) this.app.root.classList.add('fold'); }
  /** While a stroke is drawn the panels over the ground fade, so the far end can be seen. */
  private drawing(on: boolean) { this.app.root.classList.toggle('drawing', on); }
  onChange(cb: () => void) { this.listeners.add(cb); }
  private changed() { for (const cb of this.listeners) cb(); }

  mark(tiles: number[]) { if (tiles === this.marked || (!tiles.length && !this.marked.length)) return; this.marked = tiles; this.clearGhost(); }
  set(t: Tool | null) {
    this.slip.reset();this.locating=false;
    this.marked = [];
    if (t?.kind !== 'terrain') this.exitPaint();
    if (this.opts.pathGarden && (t?.kind!=='prop'||t.id!==this.opts.garden?.ids[0])) {
      this.opts.pathGarden=undefined;
      this.opts.garden=undefined;
      this.opts.mix=this.opts.scatter=false;
    }
    if (t?.kind === 'prop' && this.opts.garden && t.id !== this.opts.garden.ids[0]) {
      this.opts.garden = undefined;
      this.opts.scatter = this.opts.mix = false;
    }
    this.opts.target = undefined;
    this.opts.landscape = undefined;
    if (t?.kind === 'stamp') { if (this.hand?.id !== t.id) { this.hand = savedHand(t.id); this.opts.rot = 0; this.opts.flip = false; } if (!this.hand) t = null; }
    const same = JSON.stringify(t) === JSON.stringify(this.tool);
    if (!same) { this.opts.borderOnly = false; this.opts.animalColor=undefined; this.opts.family=false; this.opts.composition=undefined; }
    if (!same) { this.opts.plantForm=undefined; this.opts.plantRot = this.opts.plantScale = undefined; this.shownRot = 0; this.opts.boxWidth = undefined; this.opts.finish = this.opts.facade = this.opts.award = undefined; this.opts.group = false; this.opts.habitat = false; this.opts.rotSet = false; if (t?.kind === 'building' && t.move) { const b = this.app.sim().d.byId.building(t.move); if (b) { this.opts.rot = b.rot; this.opts.rotSet = true; } } this.unhover(); }
    if (t?.kind === 'terrain' && !this.opts.brushSet) this.opts.brush = TERRAIN[t.id].water ? 2 : 'yard';   // a pond is dug to measure
    if (t && !this.app.prefs.handTip && !single(t)) { this.app.prefs.handTip = true; this.app.prefsChanged(); this.app.toast(this.touch ? 'One finger draws now. Use two fingers to move around.' : 'Dragging draws now. To move around, hold Space or the right button and drag. Right-click when you are done.', 'info', undefined, 12000); }   // said once, ever
    for (const p of this.ptrs.values()) if (p.mode === 'tool') p.mode = 'none';   // letting go of a drag begun with one tool puts nothing down with the next
    this.tool = t; this.stroke = null; this.pinned = null; this.rest = null; if ((!t && this.cursor) || (this.touch && !this.ptrs.size)) { this.cursor = null; this.at = null; } this.clearGhost(); this.dirty = !!this.at; this.app.root.classList.toggle('has-tool', !!t); if (!t) this.app.root.classList.remove('fold'); this.changed();
  }
  /** Step back once: drop the stroke, then the tool. True if something was cancelled. */
  cancel(): boolean {
    if(this.locating){this.slip.reset();return true;}
    if (this.stroke) { this.slip.clear();this.stroke = null; this.clearGhost();this.dirty = true; for (const p of this.ptrs.values()) if (p.mode === 'tool') p.mode = 'none'; return true; }
    if (this.pinned) { this.pinned = null; this.clearGhost(); this.changed(); return true; }
    if (this.paint.size) { this.discardPaint(); return true; }
    if (this.tool || this.marked.length) { this.set(null); this.app.sfx('close'); return true; }
    return false;
  }
  rotate(d: 1 | -1 = 1) {
    const o = this.opts;
    if (this.bends()) this.setOpts({ bend: BENDS[(BENDS.findIndex(b => b.v === o.bend) + d + BENDS.length) % BENDS.length].v });
    else if (o.habitat) this.setOpts({ turn: ((o.turn + d + 4) % 4) as Rot });
    // The first turn starts from the way nature had it in the preview, so it does not jump.
    else if (poseable(this.tool, o)) this.setOpts({ plantRot: (o.plantRot ?? this.shownRot) - d * EIGHTH });
    else this.setOpts({ rot: ((o.rot + d + 4) % 4) as Rot, rotSet: true });
    this.app.sfx('click');
  }
  /** Is there a curve in hand, with a bend to choose? */
  bends() { return (this.tool?.kind === 'path' && this.opts.pathMode === 'curve') || (this.tool?.kind === 'barrier' && this.opts.barrier === 'curve'); }
  /** What the next trophy will show. Once that stands, the next one not on show takes its turn. */
  award(): string | undefined { const s = this.app.sim().state, { award } = this.opts; return award === null ? undefined : award && !awardIssue(s, award) ? award : nextOnShow(s); }
  /** Mirror the blueprint in hand. */
  flip() { this.setOpts({ flip: !this.opts.flip }); this.app.sfx('click'); }
  /** Take up the last copy again. False when there has been none. */
  again(): boolean { const h = this.last; if (!h) return false; this.app.dock('blueprints'); this.take(h); this.app.sfx('open'); return true; }
  setOpts(o: Partial<ToolOpts>) {
    if('garden' in o&&!o.pathGarden)this.opts.pathGarden=undefined;
    if(o.group!==undefined&&!o.composition)this.opts.composition=undefined;
    if(o.group===false)this.opts.family=false;
    if (o.pathMode === 'link') o = { ...o, borderOnly: false };
    else if (o.borderOnly && this.opts.pathMode === 'link') o = { ...o, pathMode: 'line' };
    if (o.shape) { this.app.prefs.brush = o.shape; savePrefs(this.app.prefs); } if (o.target) { this.opts.landscape = undefined; this.exitPaint(); } this.rest = null; Object.assign(this.opts, o); this.dirty = true; this.changed(); }
  /** What undo would take back, for the button's label. */
  undoing(): string { if (this.paint.size) return 'the last brushstroke'; const d = this.deeds[this.deeds.length - 1]; return !d || !this.app.sim().canUndo() ? '' : 'undo' in d ? d.undo : ''; }
  /** Carry out a command from a panel or a sheet, and keep a note of it for undo. */
  order(cmd: Command): Outcome {
    const sim = this.app.sim(), name = cmd.type === 'transferAnimal' ? sim.d.byId.animal(cmd.id)?.name : '', was = sim.lastEdit(), o = sim.apply(cmd);
    if (o.ok) this.note(cmd, name, sim.lastEdit() !== was); return o;
  }
  /** Keep a note of something done, wherever it was ordered from. `built` says it can be undone, so it needs a note even without a name of its own. */
  note(cmd: Command, name = '', built = false) { const d: Deed | null = cmd.type==='prop'&&cmd.garden ? {undo:'the planting'} : cmd.type === 'removeBuilding' ? { undo: 'that sale' } : cmd.type==='district'?{undo:'the district palette'}:cmd.type==='tankDepth'?{undo:'the aquarium depth'}:cmd.type==='tankLight'?{undo:'the aquarium lighting'}:cmd.type === 'paint' || cmd.type === 'stain' ? { undo: 'the paint' } : cmd.type === 'zooColors' ? { undo: 'the zoo colors' } : cmd.type==='turnCurrent'?{undo:'the swim direction'}:cmd.type==='lureCourse'?{undo:'the chase course'}:cmd.type==='gardenWalk'?{undo:'the garden walk'}:cmd.type==='guestFacilities'?{undo:'the new guest facilities'}:cmd.type==='standingPlan'?{undo:'the herd sizes'}:cmd.type==='divideExhibit'?{undo:'the new divider'}:cmd.type==='resizeExhibit'?{undo:'the new boundary'}:cmd.type==='exhibitFence'?{undo:'the fence changes'}:cmd.type === 'feedingSpot' ? { undo:'the feeding spot' } : cmd.type === 'terrain' ? { undo:'the terrain' } : cmd.type === 'path' ? { undo:'the path' } : cmd.type === 'stamp' ? { undo:cmd.print.rooms.length?'the habitat':'the plaza' } : cmd.type === 'transport' || cmd.type === 'removeLine' ? { undo: 'the transport change' } : cmd.type === 'renovate' ? { undo: 'the remodel' } : cmd.type === 'showAward' ? { undo: 'the award on the trophy' } : cmd.type === 'signWords' ? { undo: 'the words on the sign' } : cmd.type === 'furnish' ? { undo: 'the furnishing' } : cmd.type === 'aviary' ? { undo: 'the aviary walk' } : cmd.type === 'gallery' ? { undo: 'the aquarium passage' } : cmd.type === 'stylePlants' ? { undo: 'the plant changes' } : cmd.type === 'marineProgram' ? { undo: 'the show program' } : cmd.type === 'transferAnimal' ? { stays: `${name || 'That animal'} has moved to another zoo.` } : null; if (d) this.done(d); else if (built) this.done({ undo: 'the last change' }); }
  /** Something done elsewhere that undo cannot take back. It says so once before it goes on to older work. */
  stays(text: string) { this.done({ stays: text }); }
  private done(d: Deed) { if ('undo' in d) this.undone = []; this.deeds.push(d); if (this.deeds.length > DEEDS) this.deeds.shift(); }
  /** Take back the last piece of building. A moved building goes back in one step, though the zoo counts it as two.
   *  Animals and staff are nobody's to take back, so the first press says so, and only another one goes on to what was built before them. */
  undo(): boolean {
    if (this.paint.size) { this.paint.undo(); this.pricePaint(); this.app.sfx('click'); return true; }
    const top = this.deeds[this.deeds.length - 1];
    if (top && 'stays' in top) { while (this.deeds.length && 'stays' in this.deeds[this.deeds.length - 1]) this.deeds.pop(); const next = this.undoing(); this.app.sfx('deny'); this.app.toast(`${top.stays} ${next ? `Press undo again to undo ${next}.` : 'There is nothing else to undo.'}`); return false; }
    const sim = this.app.sim(), o = sim.undo();
    if (!o.ok) { if (!sim.canUndo()) this.deeds = []; this.app.sfx('deny'); this.app.toast(o.reason ?? 'There is nothing to undo.'); return false; }
    this.slip.clear();this.undone.push({ deed: top }); this.deeds.pop(); this.app.sfx('demolish'); if (top) this.app.toast(`Undid ${(top as { undo: string }).undo}.${!sim.state.freeBuild && o.cost < 0 ? ` You got ${money(-o.cost)} back.` : ''}`, 'info', undefined, 2600); this.nudge(); return true;
  }
  /** What redo would do again, for the button's label. */
  redoing(): string { if (this.paint.undone) return 'the brushstroke'; const d = this.undone[this.undone.length - 1]?.deed; return d && 'undo' in d && this.app.sim().canRedo() ? d.undo : ''; }
  canRedo(): boolean { return this.paint.undone > 0 || this.app.sim().canRedo(); }
  /** Put back what undo has just taken away. */
  redo(): boolean {
    if (this.paint.undone) { this.paint.redo(); this.pricePaint(); this.app.sfx('click'); return true; }
    const sim = this.app.sim(), next = this.undone[this.undone.length - 1], o = sim.redo(), { cost } = o;
    if (!o.ok) { if (!sim.canRedo()) this.undone = []; this.app.sfx('deny'); this.app.toast(next?.deed && o.reason ? `That cannot be put back now. ${o.reason}` : o.reason ?? 'There is nothing to redo.', next ? 'bad' : 'info'); return false; }
    this.slip.clear();this.undone.pop(); const { deed } = next ?? {}, paid = cost; if (deed) this.deeds.push(deed); this.app.sfx('place'); this.app.toast(`Put back ${deed && 'undo' in deed ? deed.undo : 'the last step'}.${!sim.state.freeBuild && paid > 0 ? ` That cost ${money(paid)}.` : ''}`, 'info', undefined, 2600); this.nudge(); return true;
  }
  /** Space goes down or comes up. While it is down a drag moves the view, whatever is in hand. Coming up, true if there was such a drag. */
  grip(on: boolean): boolean {
    if (on === this.hold) return false; if (on && [...this.ptrs.values()].some(p => p.mode === 'tool')) return false;
    this.hold = on; this.app.root.classList.toggle('grip', on); if (on) { this.used = false; if (this.tool && !this.pinned) this.clearGhost(); } else this.dirty = true; return !on && this.used;
  }
  /** Something else moved the world: look again. */
  nudge() { this.dirty = true; }

  /* ---- keys ---- */
  /** Move the tile cursor. The first press puts it on the ground: where it was last, or in the middle of the picture. False with empty hands. */
  step(dir: Arrow | null, by = 1): boolean {
    if (!this.tool || this.ptrs.size) return false; const w = this.app.sim().state.world, v = this.app.game.view;
    if(this.locating)this.slip.clear();
    this.touch = false; this.app.root.classList.remove('is-touch'); this.pinned = null; this.rest = null; this.work();
    if (!this.cursor) { const c = v.center(), from = this.home ?? (this.at && this.safePick(this.at.x, this.at.y)?.tile) ?? { x: Math.floor(c.x), y: Math.floor(c.y) }; this.cursor = { x: clamp(from.x, 0, w.w - 1), y: clamp(from.y, 0, w.h - 1) }; }
    else if (dir) {
      const { x, y } = this.cursor, o = v.project(x, y), [ax, ay] = ARROW[dir], way = ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const).map(([dx, dy]) => { const p = v.project(x + dx, y + dy); return { dx, dy, fit: (p.x - o.x) * ax + (p.y - o.y) * ay }; }).sort((p, q) => q.fit - p.fit)[0];
      this.cursor = { x: clamp(x + way.dx * by, 0, w.w - 1), y: clamp(y + way.dy * by, 0, w.h - 1) };
    }
    this.home = this.cursor; this.inView(); this.refresh(); return true;
  }
  /** Enter: put it down, or begin a stroke and then end it. False with empty hands. */
  press(): boolean {
    const t = this.tool; if (!t) return false; if (!this.cursor) return this.step(null);
    this.rest = null; this.look();
    if (single(t) || this.stroke) { this.refresh(); this.finishStroke(); this.stroke = null; } else this.begin();
    if (this.tool) this.refresh(); return true;
  }
  byKey() { return !!this.cursor; }
  /** Bring the picture along when the cursor nears its edge. */
  private inView() {
    const c = this.cursor!, v = this.app.game.view, p = v.project(c.x + 0.5, c.y + 0.5), all = this.world.getBoundingClientRect(), box = (q: string) => { const r = this.app.root.querySelector(q)?.getBoundingClientRect(); return r?.width ? r : null; };
    const side = box('.inspect'), beside = box('.panel:not([hidden])') ?? box('.side'), left = (beside && beside.right < all.right - 40 ? beside.right : all.left) + 60, right = (side && side.left > all.left + 40 ? side.left : all.right) - 90, top = all.top + 80, foot = (box('.toolcard') ?? box('.bar'))?.top ?? all.bottom, low = Math.max(top + 40, foot - 90);
    const dx = p.x < left ? left - p.x : p.x > right ? right - p.x : 0, dy = p.y < top ? top - p.y : p.y > low ? low - p.y : 0; if (dx || dy) { this.app.follow(null); v.pan(dx, dy); }
  }
  /** What the pointer would report from the middle of the cursor's tile. Lines of fence run along its north side. */
  private under(c: Pt): Pick {
    const w = this.app.sim().state.world, t = this.tool, line = t?.kind === 'barrier' && (this.opts.barrier === 'run' || this.opts.barrier === 'curve'), own = t?.kind === 'gate' ? t.exhibit : 0, d = this.app.sim().d;
    const fenced = t?.kind === 'gate' || t?.kind === 'paint' || (t?.kind === 'clear' && this.opts.clear === 'barriers') ? tileEdges(w, c.x, c.y).find(e => w.barrier[e] && (!own || edgeTiles(w, e).some(q => q >= 0 && d.exhibitAt[q] === own))) : undefined;
    return { tile: { ...c }, fx: c.x + (line ? 0 : 0.5), fy: c.y + (line ? 0 : 0.5), edge: fenced ?? hEdge(w, c.x, c.y), ref: null };
  }

  /** Sample an existing tile without moving anything. Ordinary catalog rules,
   * including locked research and allowed species, still apply. */
  private sample(x: number, y: number) {
    const hit = this.safePick(x, y); if (!hit?.tile) return;
    const s = this.app.sim(), w = s.state.world, t = idx(w, hit.tile.x, hit.tile.y);
    const a = hit.ref?.type === 'animal' ? s.d.byId.animal(hit.ref.id) : null;
    const b = s.d.byId.building(hit.ref?.type === 'building' ? hit.ref.id : s.d.buildingAt[t]);
    const plant = s.d.propsAt.get(t)?.filter(p => !PROPS[p.def].relic).sort((a, b) =>
      Math.hypot(a.x - hit.fx, a.y - hit.fy) - Math.hypot(b.x - hit.fx, b.y - hit.fy))[0];
    if (this.tool?.kind === 'paint') {                        // the brush takes up the colors that are to be seen there
      const ex = b ? undefined : this.fenced(hit), c = b && paintable(b.def) ? coatOf(s.state, b) : ex ? [ex.stain ?? null, null] as const : null;
      this.app.sfx(c ? 'click' : 'deny'); if (!c) { this.app.toast('Nothing there is painted.'); return; }
      this.setOpts({ coat: [c[0] ?? 'own', c[1] ?? 'own'] }); this.app.toast('Colors copied. Click what should wear them too.'); return;
    }
    const edge = hit.edge, close = Math.min(Math.abs(hit.fx - Math.round(hit.fx)), Math.abs(hit.fy - Math.round(hit.fy))) < .15;
    const tool: Tool = a ? { kind: 'animal', id: a.species } : b ? { kind: 'building', id: b.def }
      : close && w.barrier[edge] ? { kind: 'barrier', id: BARRIER_IDS[w.barrier[edge] - 1] }
      : plant ? { kind: 'prop', id: plant.def } : w.path[t] ? { kind: 'path', id: PATH_IDS[w.path[t] - 1] }
      : { kind: 'terrain', id: TERRAIN_IDS[w.terrain[t]] };
    const it = itemOfTool(tool);
    if (!it || (a && s.scenario.only && !s.scenario.only.includes(a.species))) { this.app.toast('That item is unavailable here.'); return; }
    this.app.dock(it.cat, it.key);
    if (b) this.setOpts({ rot: b.rot, rotSet: true, finish: b.paint && [...b.paint], facade: b.facade && {...b.facade} });
    if (tool.kind === 'prop') this.setOpts({ scatter: false, mix: false, garden: undefined, plantForm:plantedForm(plant!,PROPS[plant!.def].kind), plantRot: plant!.rot, plantScale: plant!.scale });   // one plant like that one, whatever was being planted before
    if (tool.kind === 'path') this.setOpts({ borderOnly:false, edging:EDGING_IDS[(w.edging?.[t] ?? 0)-1] ?? null });
    if (tool.kind === 'terrain') this.setOpts({ brush: 1, brushSet: true });
  }

  /** The exhibit whose fence the pointer is on, if that fence takes paint. */
  private fenced(p: Pick): Exhibit | undefined {
    const sim = this.app.sim(), w = sim.state.world, type = p.edge >= 0 ? w.barrier[p.edge] : 0, off = Math.min(Math.abs(p.fx - Math.round(p.fx)), Math.abs(p.fy - Math.round(p.fy)));
    if (!type || !stainable(BARRIER_IDS[type - 1]) || (off > 0.4 && !this.cursor)) return undefined;
    const ids = edgeTiles(w, p.edge).map(t => (t < 0 ? 0 : sim.d.exhibitAt[t])), on = p.tile ? sim.d.exhibitAt[idx(w, p.tile.x, p.tile.y)] : 0; return sim.d.byId.exhibit(ids.includes(on) && on ? on : ids.find(id => id) ?? 0);
  }
  /** A building under the brush, or else the fence it is held to. */
  private planPaint(p: Pick): Plan {
    const sim = this.app.sim(), w = sim.state.world, at = p.tile ? sim.d.buildingAt[idx(w, p.tile.x, p.tile.y)] : 0, b = sim.d.byId.building(p.ref?.type === 'building' ? p.ref.id : at), coat = this.opts.coat, free = 'Free';
    if (b) return paintable(b.def) ? { cmds: [{ type: 'paint', building: b.id, coat }], ghost: { kind: 'paint', building: b.id, coat, ok: true }, note: `Paint the ${lower(BUILDINGS[b.def].name)}`, free } : { cmds: [], ghost: null, note: 'Nothing to paint here' };
    const e = this.fenced(p); if (!e) return { cmds: [], ghost: null, note: 'Point at a building or a fence' };
    const stain = coat[0] === 'own' ? null : coat[0]; return { cmds: [{ type: 'stain', exhibit: e.id, stain }], ghost: { kind: 'paint', exhibit: e.id, stain, ok: true }, note: `Paint the fence of ${e.name}`, free };
  }

  /* ---- pointers ---- */
  private down(e: PointerEvent) {
    if (!this.app.playing()) return; this.cursor = null;
    if (e.altKey && e.button === 0 && !this.ptrs.size) { e.preventDefault(); this.sample(e.clientX, e.clientY); return; }
    (document.activeElement as HTMLElement | null)?.blur?.();
    try { this.world.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    this.shift = e.shiftKey; this.touch = e.pointerType === 'touch'; this.app.root.classList.toggle('is-touch', this.touch);
    const p: Ptr = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, type: e.pointerType, mode: 'none', button: e.button, moved: false, held: this.hold };
    this.ptrs.set(e.pointerId, p); this.at = { x: e.clientX, y: e.clientY };
    if (this.ptrs.size >= 2 && this.touch) {                  // a second finger, or a stray third: whatever the first was doing, it is a camera move now
      this.stroke = null; for (const q of this.ptrs.values()) q.mode = 'pinch'; this.pinch = null; this.clearGhost(); return;
    }
    if (e.button !== 0 || !this.tool || this.hold) { p.mode = 'pan'; this.used ||= this.hold; this.app.follow(null); return; }
    this.locating=false;this.slip.begin();p.mode = 'tool'; this.work(); if (!single(this.tool)) this.rest = null; this.look();
    if (!single(this.tool)) { this.begin(); this.drawing(!!this.stroke); }
    this.dirty = true;
  }
  private move(e: PointerEvent) {
    if (!this.app.playing()) return;
    const p = this.ptrs.get(e.pointerId);
    if (!p) { this.stir(e); if (this.cursor && !e.movementX && !e.movementY) return; if (this.cursor) { this.cursor = null; this.stroke = null; } if (e.pointerType !== 'touch') { this.at = { x: e.clientX, y: e.clientY }; this.dirty = !!this.tool && !this.hold; if (!this.hold) this.work(); } return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (!p.moved && Math.hypot(p.x - p.sx, p.y - p.sy) > (p.type === 'touch' ? 9 : 4)) { p.moved = true; if (p.mode === 'pan') { this.clearHeld(); this.app.game.view.pan(p.x - p.sx - dx, p.y - p.sy - dy); this.app.root.classList.add('panning'); } }
    if (p.mode === 'pan' && p.moved) { this.app.game.view.pan(dx, dy); return; }
    if (p.mode === 'pinch') { this.pinchMove(); return; }
    if (p.mode === 'tool' && e.buttons & 2) { this.cancel(); p.mode = 'none'; return; }   // the other button, pressed halfway through a drag
    if (p.mode === 'tool') { this.at = { x: e.clientX, y: e.clientY }; this.dirty = true; }
  }
  /** The view is on the move: what the tool would do is of no interest until it stops. */
  private clearHeld() { if (!this.tool) return; if (!this.pinned) this.clearGhost(); }
  private pinchMove() {
    const [a, b] = [...this.ptrs.values()]; if (!a || !b) return;
    const d = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, v = this.app.game.view;
    if (this.pinch) { v.pan(x - this.pinch.x, y - this.pinch.y); v.zoomBy(d / this.pinch.d, x, y); }
    this.pinch = { d, x, y };
  }
  private up(e: PointerEvent, ok: boolean) {
    const p = this.ptrs.get(e.pointerId); if (!p) return; this.ptrs.delete(e.pointerId); this.app.root.classList.remove('panning'); this.drawing(false);
    if (p.type === 'touch' && p.mode !== 'tool') this.at = null;   // a finger that has been lifted points at nothing
    if (p.mode === 'pinch') { this.pinch = null; for (const q of this.ptrs.values()) q.mode = 'none'; return; }
    if (!ok) { this.stroke = null; this.at=null;this.pinned=null;this.slip.clear();this.clearGhost(); this.changed();return; }
    if (p.mode === 'pan') {
      if (p.moved || this.app.root.classList.contains('scenic')) return;
      if (p.button === 2) { if (!this.cancel()) this.app.select(null); return; }
      if (p.button === 0 && !p.held) {
        const now = e.timeStamp, twice = p.type !== 'touch' && now - this.tapped.t < 400 && Math.hypot(p.x - this.tapped.x, p.y - this.tapped.y) < 10; this.tapped = { t: twice ? 0 : now, x: p.x, y: p.y };
        const on = this.app.selected(); if (twice && on && this.lift(on)) { this.app.sfx('click'); return; }
        const hit = this.safePick(p.x, p.y); if (hit?.tile) this.heed(hit.tile); this.app.sfx('click'); this.unhover();
        if(hit?.line && !this.tool) this.app.transport(hit.line);
        else this.app.select(hit?.ref ?? null);
      }
      return;
    }
    if (p.mode !== 'tool' || !this.tool) return;
    this.at = { x: p.x, y: p.y }; this.refresh();
    if (single(this.tool)) {
      if (p.type === 'touch') { this.pinned = this.pick; this.changed(); this.refresh(); }
      else this.commit();
    } else if (this.stroke) { this.finishStroke(); this.stroke = null; }
    if (p.type === 'touch' && !this.pinned) { this.at = null; this.clearGhost(); } else this.dirty = true;
  }
  private safePick(x: number, y: number): Pick | null { try { return this.app.game.view.pick(x, y); } catch { return null; } }
  private look() { if (this.cursor) { this.pick = this.under(this.cursor); this.at = this.app.game.view.project(this.cursor.x + 0.5, this.cursor.y + 0.5); } else if (this.at) this.pick = this.safePick(this.at.x, this.at.y); if (this.pick?.tile) this.heed(this.pick.tile); }
  /** Remember whose exhibit the pointer is in: the catalog says what they like. */
  private heed(t: Pt) { const { state, d } = this.app.sim(), w = state.world, id = inside(w, t.x, t.y) ? d.exhibitAt[idx(w, t.x, t.y)] : 0; if (id && (d.animalsIn(id).length || planOf(this.app.sim(), id))) this.over = id; }
  /** Take an animal, a guest or somebody of the staff onto the cursor. False for anything that stays where it is. */
  lift(r: Ref): boolean {
    const d = this.app.sim().d.byId, loose = r.type === 'animal' ? d.animal(r.id) : undefined;
    // Nobody carries a loose animal by hand. Saying so here beats handing over a crate that can never be put down.
    if (loose?.escaped) { this.app.toast(`${loose.name} is loose. Your staff have to catch ${loose.sex === 'm' ? 'him' : 'her'} first.`, 'bad'); return true; }
    if (r.type === 'animal' && d.animal(r.id)) this.set({ kind: 'moveAnimal', animal: r.id }); else if (r.type === 'staff' && d.staff(r.id)) this.set({ kind: 'moveStaff', staff: r.id }); else if (r.type === 'guest' && d.group(r.id)) this.set({ kind: 'moveGuest', guest: r.id }); else return false;
    this.app.follow(null); return true;
  }

  /* ---- what the mouse rests on ---- */
  private stir(e: PointerEvent) { if (e.pointerType !== 'mouse') return; if (Math.hypot(e.clientX - this.rests.at.x, e.clientY - this.rests.at.y) > 5) { this.rests = { at: { x: e.clientX, y: e.clientY }, for: 0, ref: null }; this.hover.hidden = true; } this.feel = 1; }
  private unhover() { this.hover.hidden = true; this.feel = 0; }
  /** With nothing in hand: a name for whatever the mouse stops at. */
  private linger(dt: number) {
    if (!this.feel || this.tool || this.ptrs.size || !this.app.playing()) return; const { rests } = this; rests.for += dt; if (rests.for < 0.16) return;
    if (this.feel === 1) { this.feel = 2; const hit = this.safePick(rests.at.x, rests.at.y); if (hit?.tile) this.heed(hit.tile); rests.ref = hit?.ref ?? null; const name = rests.ref ? nameOf(this.app, rests.ref) : null; if (name) this.hover.replaceChildren(h('b', null, name[0]), name[1] ? h('span', null, name[1]) : ''); else rests.ref = null; }
    if (rests.ref && this.hover.hidden && rests.for > 0.3) { this.hover.hidden = false; const all = this.app.root.getBoundingClientRect(), w = this.hover.offsetWidth; this.hover.style.transform = `translate(${Math.round(Math.max(6, Math.min(rests.at.x - w / 2, all.right - w - 6)))}px,${Math.round(Math.max(6, rests.at.y - this.hover.offsetHeight - 16))}px)`; }
  }

  /* ---- strokes ---- */
  private begin() {
    const p = this.pick; if (!p?.tile) return;
    this.stroke = { a: p, seen: new Set(), trail: [], last: p.tile, items: [], xFirst: null }; this.extend();
  }
  private extend() {
    const s = this.stroke, p = this.pick, t = this.tool; if (!s || !p?.tile || !t) return;
    const w = this.app.sim().state.world;
    if (s.xFirst == null || (p.tile.x === s.a.tile!.x && p.tile.y === s.a.tile!.y)) { const dx = Math.abs(p.fx - s.a.fx), dy = Math.abs(p.fy - s.a.fy); s.xFirst = Math.max(dx, dy) < 0.4 ? null : dx >= dy; }
    if (t.kind === 'barrier') {
      if (this.opts.barrier === 'curve') follow(s.trail, { x: p.fx, y: p.fy });
      return;
    }
    const size = t.kind === 'prop' ? (this.opts.scatter ? this.opts.scatterBrush : 1) : this.width(t);
    if (t.kind === 'path') { const at = this.cursor ? { x: p.tile.x + 0.5, y: p.tile.y + 0.5 } : { x: p.fx, y: p.fy }, end = s.trail.at(-1); if (this.opts.pathMode === 'curve') follow(s.trail, at); else if (!end || Math.hypot(end.x - at.x, end.y - at.y) > 0.3) s.trail.push(at); }
    const shape = t.kind === 'path' ? 'square' : this.opts.shape;
    for (const q of (t.kind === 'path' ? crossedTiles : strokeTiles)(s.last, p.tile)) for (const i of shapeTiles(w, q, size, shape)) {
      if (t.kind === 'prop') {
        if (s.seen.has(i)) continue; s.seen.add(i);
        if (this.opts.scatter && !this.opts.garden) { const at = scatterAt({ x: i % w.w, y: (i / w.w) | 0 }, PROPS[t.id].size, this.salt); if (at) s.items.push(at); }
      } else s.seen.add(i);
    }
    if (t.kind === 'prop' && !this.opts.scatter) { const at = snapProp(p.fx, p.fy, PROPS[t.id].size); if (!s.items.some(i => i.x === at.x && i.y === at.y) && (!s.items.length || Math.hypot(at.x - s.items[s.items.length - 1].x, at.y - s.items[s.items.length - 1].y) >= (PROPS[t.id].size === 2 ? 1 : 0.5))) s.items.push(at); }
    s.last = p.tile;
  }

  private width(t: Tool): number { if(t.kind==='sculpt'&&t.op==='mountain')return 1; if (t.kind === 'path') return this.opts.pathWidth; const b = t.kind === 'sculpt' ? this.opts.dig : this.opts.brush; return b === 'yard' ? 3 : b === 'rect' ? 1 : b; }

  /** What would happen if the player let go now. */
  private planFor(p: Pick): Plan | null {
    const t = this.tool; if (!t) return null;
    const sim = this.app.sim(), w = sim.state.world, s = this.stroke, tile = p.tile, o = this.opts;
    if (!tile && t.kind !== 'barrier') return null;
    switch (t.kind) {
      case 'barrier': {
        let edges: number[], note = '';
        if (o.barrier === 'yard' || o.barrier === 'round') {
          if (!tile) return null;
          const from = s?.a.tile ?? tile, r = rectOf(w, from, tile);
          if (o.barrier === 'round') {
            const tiles = ovalTiles(w, from, tile);
            edges = outline(w, tiles);
            note = r.w === 1 && r.h === 1 ? '1 tile' : `${r.w === r.h ? 'Circle' : 'Oval'} ${r.w} × ${r.h} · ${plural(tiles.length, 'tile')}`;
          } else { edges = perimeter(w, r); note = `${r.w} by ${r.h} tiles`; }
        } else if (s) {
          if (!tile && p.edge < 0) return null;
          const a = { x: Math.round(s.a.fx), y: Math.round(s.a.fy) }, b = { x: Math.round(p.fx), y: Math.round(p.fy) };
          edges = o.barrier === 'curve' ? curveEdges(w, a, b, o.bend, s.trail) : edgeRun(w, a, b, s.xFirst ?? true);
          if (!edges.length) edges = [s.a.edge];
          note = plural(edges.length, 'piece');
        } else { edges = [p.edge]; note = BARRIERS[t.id].name; }
        edges = edges.filter(e => e >= 0);
        return edges.length ? { cmds: [{ type: 'barrier', edges, barrier: t.id }], ghost: { kind: 'edges', edges, barrier: t.id }, note } : null;
      }
      case 'terrain': case 'sculpt': {
        if (t.kind === 'terrain' && o.target) {
          const { tiles, note } = paintPatch(sim, o.target, t.id, idx(w, tile!.x, tile!.y));
          return { cmds: tiles.length ? [{ type: 'terrain', terrain: t.id, tiles }] : [],
            ghost: { kind: 'tiles', tiles, color: TERRAIN[t.id].color }, note };
        }
        const from = s?.a.tile ?? tile!, brush = t.kind === 'sculpt' ? t.op==='mountain'?1:o.dig : o.brush, yard = brush === 'yard' ? sim.d.byId.exhibit(sim.d.exhibitAt[idx(w, from.x, from.y)]) : undefined;
        const tiles = yard ? yard.tiles : brush === 'rect' ? areaTiles(w, from, tile!, o.shape) : s ? [...s.seen] : shapeTiles(w, tile!, this.width(t), o.shape);
        const flow = !yard && o.shape !== 'square' ? 'patch' as const : undefined;
        if (t.kind === 'terrain' && o.landscape) {
          const stroke = landscapeStroke(sim, o.landscape, tiles);
          if (!stroke.tiles.length) return { cmds: [], ghost: null, note: 'Choose open ground' };
          return { cmds: [stroke], ghost: PaintPlan.ghost(stroke),
            note: o.landscape.name + ' · ' + plural(stroke.tiles.length, 'tile') };
        }
        const cmd: Command = t.kind === 'terrain' ? { type: 'terrain', tiles, terrain: t.id } :
          t.op==='mountain'?{type:'sculpt',op:'mountain',tiles,shape:{...o.mountain}}:
          { type: 'sculpt', tiles, op: t.op, ...(t.op === 'level' ? { level: w.heights[from.y * (w.w + 1) + from.x] } : {}) };
        return { cmds: [cmd], ghost: { kind: 'tiles', tiles, color: t.kind === 'terrain' ? TERRAIN[t.id].color : undefined, flow }, note: t.kind==='sculpt'&&t.op==='mountain'?RIDGES[o.mountain.profile]:yard ? `All of ${yard.name}, ${plural(tiles.length, 'tile')}` : plural(tiles.length, 'tile') };
      }
      case 'path': {
        if(o.pathMode==='link'){
          const at=idx(w,tile!.x,tile!.y),from=s?.a.tile;
          const link=connectPath(sim,at,t.id,from?idx(w,from.x,from.y):undefined);
          if(!link || !link.tiles.length){
            const note=link?'Already connected':t.id==='boardwalk'?'Choose a clear path through the park':'No clear route. Try Boardwalk over water.';
            return {cmds:[],ghost:{kind:'tiles',tiles:[at],bad:link?[]:[at],color:'#fff0b5'},note};
          }
          const {tiles}=link;
          return {cmds:[{type:'path',tiles,path:t.id,...(o.edging===undefined?{}:{edging:o.edging})}],
            ghost:{kind:'tiles',tiles,color:PATHS[t.id].color,flow:t.id},
            note:'Connect · '+plural(tiles.length,'new tile')};
        }
        const { tiles, note } = drawPath(w, o.pathMode, o.pathWidth, tile!, s && { from: s.a.tile!, seen: s.seen, xFirst: s.xFirst ?? true, trail: s.trail }, o.bend);
        if (o.borderOnly) {
          const border = o.edging ?? null, trim = border ? EDGING_IDS.indexOf(border)+1 : 0;
          const at = tiles.filter(t=>w.path[t] && (w.edging?.[t] ?? 0)!==trim);
          const label = border ? EDGINGS[border].name : 'Clear border';
          return { cmds: [{ type:'path', tiles, path:t.id, edging:border, borderOnly:true }],
            ghost:{kind:'tiles', tiles:at.length ? at : tiles, color:border?'#E4B03D':'#F3D39E'},
            note: label+' · '+plural(at.length,'tile') };
        }
        return { cmds: [{ type: 'path', tiles, path: t.id, ...(o.edging === undefined ? {} : { edging: o.edging }) }], ghost: { kind: 'tiles', tiles, color: PATHS[t.id].color, flow: t.id }, note };
      }
      case 'prop': {
        const d = PROPS[t.id];
        if (o.scatter && o.mix && o.garden) {
          const tiles = s?.seen ?? shapeTiles(w, tile!, o.scatterBrush, o.shape);
          if(o.pathGarden){
            const {cmd}=pathGarden(sim,tiles,o.pathGarden);
            if(!cmd.items.length)return {cmds:[],ghost:{kind:'tiles',tiles:[...tiles]},note:'Drag along a connected path with empty banks.'};
            return {cmds:[cmd],ghost:{kind:'prop',def:t.id,items:cmd.items,ok:true},note:o.garden.name};
          }
          const mix = scatterMix(sim, tiles, o.garden, this.salt);
          if (!mix.length) return { cmds: [], ghost: { kind: 'tiles', tiles: [...tiles] }, note: o.garden.layout ? 'This spot stays open. Drag farther.' : 'Drag to scatter' };
          return { cmds: [{ type: 'prop', garden:true, items: mix }], ghost: { kind: 'prop', def: t.id, items: mix, ok: true }, note: o.garden.name };
        }
        const items = s ? s.items : o.scatter ? shapeTiles(w, tile!, o.scatterBrush, o.shape).map(i => scatterAt({ x: i % w.w, y: (i / w.w) | 0 }, d.size, this.salt)).filter((i): i is Pt => !!i) : [snapProp(p.fx, p.fy, d.size)];
        if (!items.length) return { cmds: [], ghost: { kind: 'tiles', tiles: shapeTiles(w, tile!, o.scatterBrush, o.shape) }, note: 'Drag to scatter' };
        if (o.scatter && o.mix) {
          const pool = PROP_IDS.filter(id => {
            const q = PROPS[id];
            return (q.needs ?? 'land') === (d.needs ?? 'land') && (q.kind === 'rock') === (d.kind === 'rock') &&
              (q.kind === 'garden') === (d.kind === 'garden') && q.biomes.includes(d.biomes[0]) && sim.unlocked(q);
          });
          const mix = items.map(i => {
            const h = hash2(i.x, i.y, this.salt);
            const def = h < 0.4 || !pool.length ? d.id : pool[Math.floor((h - 0.4) * pool.length / 0.6)];
            return { def, ...snapProp(i.x, i.y, PROPS[def].size) };
          });
          return { cmds: [{ type: 'prop', garden:true, items: mix }], ghost: { kind: 'prop', def: t.id, items: mix, ok: true }, note: 'Mixed planting · ' + mix.length };
        }
        const pose = poseable(t, o) ? { ...(o.plantRot == null ? {} : { rot: o.plantRot }), ...(o.plantScale == null ? {} : { scale: o.plantScale }) } : {}, posed = items.map(i => ({ def: t.id, x: i.x, y: i.y, ...(o.plantForm===undefined?{}:{form:o.plantForm}), ...pose }));
        return { cmds: [{ type: 'prop', ...(o.scatter?{garden:true as const}:{}), items: posed }], ghost: { kind: 'prop', def: t.id, items: posed, ok: true }, note: items.length > 1 ? `${items.length} of them` : d.name };
      }
      case 'building': return this.planBuilding(t.id, t.move, p);
      case 'place': return this.planPlace(t.id, p);
      case 'paint': return this.planPaint(p);
      case 'copy': return showBox(sim, s?.a.tile ?? tile!, tile!, o.part, !!t.move);
      case 'stamp': {
        // What is to be moved may have changed since it was picked up.
        if (t.move && this.hand && this.hand.edits !== sim.edits) { const now = takeHand(sim, this.hand.id, this.hand.box!, this.hand.part!); if (typeof now !== 'string') this.hand = now; }
        return this.hand && showStamp(sim, this.hand, p, o.rot, o.flip, !!t.move, o.join,o.shareWalk);
      }
      case 'animal': case 'moveAnimal': {
        const a = t.kind === 'moveAnimal' ? sim.d.byId.animal(t.animal) : null, species = t.kind === 'animal' ? t.id : a?.species; if (!species) return null;
        if (t.kind === 'animal' && o.habitat) {
          let cmd: HabitatCommand = { type: 'habitat', join:o.join, x: tile!.x, y: tile!.y, species, style: o.style, variation: o.variation, rot: o.turn, filter: o.filter, boxWidth: o.style === 'box' ? o.boxWidth : undefined };
          let draft=habitatFor(sim,cmd);
          const join=draft.fence&&fitHabitat(sim,cmd,draft.ground,draft.fence);
          if(join&&(cmd.x!==join.cmd.x||cmd.y!==join.cmd.y)){
            cmd=join.cmd;
            draft=habitatFor(sim,cmd);
          }
          const {width,depth,ground,hill,plants,structures,fence,filter}=draft;
          if (typeof filter === 'object') structures.push(filter);
          const heights = hill.length ? w.heights.slice() : undefined;
          if (heights) for (const v of hill) heights[v.y * (w.w + 1) + v.x] = v.level;
          const shown = ground.filter(t => inside(w, t.x, t.y));
          const ghost: Ghost = { kind: 'habitat', ok: true, tiles: shown.map(t => idx(w, t.x, t.y)), colors: shown.map(t => TERRAIN[t.soil].color), fence, heights, plants, structures, reuse:join?.reuse,change:join?.change };
          const note = width + ' × ' + depth + (fence ? ' · ' + BARRIERS[fence].name : '') +
            (filter === 'shared' ? ' · Filter nearby' : typeof filter === 'object' ? ' + water filter' : '');
          return { cmds: [cmd], ghost, note };
        }
        const x=p.fx, y=p.fy, ex=sim.d.exhibitAt[idx(w,tile!.x,tile!.y)];
        const composition=a?undefined:o.composition;
        const n=composition?groupSize(composition):!a&&o.group?starterGroup(SPECIES[species]):1;
        const family=!a&&n>1&&!!o.family;
        const cmds:Command[]=a?[{type:'moveAnimal',id:a.id,x,y}]:[{type:'buyAnimal',species,sex:o.sex,color:o.animalColor,x,y,
          ...(composition?{composition}:{group:n>1,family})}];
        const sex=a?.sex??(composition?(composition.females?'f':'m'):o.sex);
        const note=a?a.name:family&&!composition?familySize(species,n):
          n>1?n+' '+inline(SPECIES[species].plural):(sex==='m'?'Male ':'Female ')+inline(speciesName(species));
        return {cmds,ghost:{kind:'animal',species,sex,family,composition,x,y,ok:true},note,free:a?'Put down':undefined,
          forecast:ex?this.forecastFor(ex,species,a&&a.exhibit===ex?0:n,composition?dependents(composition):family):null};
      }
      case 'staff': return { cmds: [{ type: 'hire', role: t.id, x: p.fx, y: p.fy }], ghost: { kind: 'staff', role: t.id, x: p.fx, y: p.fy, ok: true }, note: ROLE[t.id].name, free: `${money(api.WAGES[t.id])} a month` };
      case 'moveStaff': { const m = sim.d.byId.staff(t.staff); return m ? { cmds: [{ type: 'moveStaff', id: m.id, x: p.fx, y: p.fy }], ghost: { kind: 'staff', role: m.role, x: p.fx, y: p.fy, ok: true }, note: m.name, free: 'Put down' } : null; }
      case 'moveGuest': { const g = sim.d.byId.group(t.guest); return g ? { cmds: [{ type: 'moveGuest', id: g.id, x: p.fx, y: p.fy }], ghost: { kind: 'tiles', tiles: [idx(w, tile!.x, tile!.y)], color: '#FFD02E' }, note: g.name, free: 'Put down' } : null; }
      case 'gate': return p.edge < 0 ? null : { cmds: [{ type: 'moveGate', exhibit: t.exhibit, edge: p.edge }], ghost: { kind: 'edges', edges: [p.edge], barrier: null }, note: 'Put the gate here', free: 'Free' };
      case 'clear': {
        if (o.clear === 'barriers') {
          const edges = (s?.a.tile && (s.a.tile.x !== tile!.x || s.a.tile.y !== tile!.y) ? edgesIn(w, rectOf(w, s.a.tile, tile!)) : [p.edge]).filter(e => e >= 0 && w.barrier[e]);
          return edges.length ? { cmds: [{ type: 'barrier', edges, barrier: null }], ghost: { kind: 'edges', edges, barrier: null }, note: `Remove ${plural(edges.length, 'piece')} of fence`, warn: this.lettingOut(edges) } : { cmds: [], ghost: { kind: 'tiles', tiles: rectTiles(w, s?.a.tile ?? tile!, tile!) }, note: 'No fence here' };
        }
        const tiles = rectTiles(w, s?.a.tile ?? tile!, tile!);
        return { cmds: [{ type: 'bulldoze', tiles, what: o.clear }], ghost: { kind: 'tiles', tiles, bad: tiles }, note: `Clear ${plural(tiles.length, 'tile')}` };
      }
    }
  }
  /** Who could walk out if these lengths of fence went. */
  private lettingOut(edges: number[]): string {
    const sim = this.app.sim(), w = sim.state.world, yards = new Set(edges.flatMap(e => { const [a, b] = edgeTiles(w, e).map(t => t < 0 ? 0 : sim.d.exhibitAt[t]); return a === b ? [] : [a, b]; }).filter(id => id && sim.d.animalsIn(id).length));
    return yards.size ? `Careful! The animals in ${join([...yards].map(id => sim.d.byId.exhibit(id)!.name))} will get out.` : '';
  }
  private planBuilding(id: BuildingId, move: number | undefined, p: Pick): Plan {
    const sim = this.app.sim(), w = sim.state.world, d = BUILDINGS[id];
    const spot = (rot: Rot) => { const [fw, fd] = footprint(d, rot); return { x: Math.round(p.fx - fw / 2), y: Math.round(p.fy - fd / 2) }; };
    const door=(rot:Rot)=>frontAccess(sim,{def:id,...spot(rot),rot});
    if((d.needsPath||isTrophy(id))&&!this.opts.rotSet&&!door(this.opts.rot).open){
      const turns=([0,1,2,3] as Rot[]).map(r=>({r,access:door(r)}));
      const best=turns.find(q=>q.access.open)??(door(this.opts.rot).tile<0?turns.find(q=>q.access.tile>=0):null);
      if(best)this.opts.rot=best.r;
    }
    if (isSign(id) && !this.opts.rotSet) {                    // its back to an exhibit, or its face to the people coming along the path
      const on = (r: number) => { const s = spot(0), t = frontTile(d, s.x, s.y, ((r + 4) % 4) as Rot); return inside(w, t.x, t.y) ? idx(w, t.x, t.y) : -1; }, way = (r: number) => on(r) >= 0 && w.path[on(r)] > 0;
      const good = (r: number) => id === 'exhibit_sign' ? sim.d.exhibitAt[on(r + 2)] > 0 : way(r) && way(r + 2); if (!good(this.opts.rot)) this.opts.rot = ([0, 1, 2, 3] as Rot[]).find(good) ?? this.opts.rot;
    }
    const rot = this.opts.rot, at = spot(rot);
    const old = move ? sim.d.byId.building(move) : undefined, paint = old ? old.paint : this.opts.finish, facade = old ? old.facade : this.opts.facade, words = old?.words, award = isTrophy(id) ? old ? old.award : this.award() : undefined;   // a building takes its looks along
    const cmds: Command[] = [{ type: 'building', ...(move && { from: move }), def: id, x: at.x, y: at.y, rot, ...(paint && { paint }), ...(facade && { facade }), ...(words && { words }), ...(award && !awardIssue(sim.state, award, move) && { award }) }];
    const deck=id==='encounter'&&inside(w,at.x,at.y)?deckSite(sim,{...at,rot,def:id}):null;
    const talk = id === 'encounter' ? sim.d.byId.exhibit(nearestExhibit(sim, { ...at, rot, def: id })) : undefined;
    const says = id === 'exhibit_sign' ? exhibitBeside(sim, { ...at, rot, def: id }) : undefined;
    return { cmds, ghost: { kind: 'building', def: id, x: at.x, y: at.y, rot, ok: true, paint, facade, award, ...(isPost(id) && inside(w, at.x, at.y) ? { ropes: strung(sim, id, at.x, at.y, rot, move).ropes.map(({ x0, y0, h0, x1, y1, h1 }) => ({ x0, y0, h0, x1, y1, h1 })) } : {}) }, note: deck&&!deck.issue?'Giraffe browse deck available · '+deck.room!.name:says ? 'Sign for ' + says.name : talk ? 'Feeding talk at ' + talk.name : move ? `Move the ${d.name.toLowerCase()}` : isTrophy(id) ? AWARDS.find(a => a.id === award)?.name ?? 'Trophy with a blank plaque' : d.name, front: d.needsPath ? door(rot) : undefined, warn: id === 'encounter' && !talk&&deck?.issue ? 'Place within five path tiles of a view of the animals.' : '' };
  }
  private planPlace(id: PlaceId, p: Pick): Plan {
    const sim = this.app.sim(), w = sim.state.world, def = PLACES[id];
    const lay = (rot: Rot): PlaceCommand => { const [fw, fd] = placeSize(id, rot); return { type: 'place', place: id, x: Math.round(p.fx - fw / 2), y: Math.round(p.fy - fd / 2), rot }; };
    const overlook = def.view && !def.pond;                   // without water of its own there is only an exhibit to look at
    if (!this.opts.rotSet) {                                  // turned so that guests can walk in, and a view has an exhibit in it, until the player says otherwise
      const worth = (rot: Rot) => {
        const cmd = lay(rot), o = sim.preview(cmd), r = reach(sim, placeFor(cmd), def.view ? rot : null);
        // Every plan has its tall trees along the north. Between equals they go north or east, which is away from the camera as a zoo opens.
        const behind = rot < 2 ? 0.5 : 0;
        // Facing the animals with nothing but a path in the way: say so, and do not turn the benches to the fence instead.
        if (!o.ok) return overlook && r.seen && o.bad?.length && o.bad.every(t => w.path[t]) ? 5 + behind : 0;
        return 1 + (r.joined ? 2 : 0) + (r.joins[0].open ? 1 : 0) + (r.seen ? 8 : 0) + behind;
      };
      let best = worth(this.opts.rot); for (const rot of [0, 1, 2, 3] as Rot[]) { const v = worth(rot); if (v > best) { best = v; this.opts.rot = rot; } }
    }
    const cmd = lay(this.opts.rot), plan = placeFor(cmd), { joined, joins, seen } = reach(sim, plan, def.view ? this.opts.rot : null), shown = plan.tiles.filter(t => inside(w, t.x, t.y)), door = joins.find(j => j.open) ?? joins[0];
    const color = (t: typeof shown[number]) => { const i = idx(w, t.x, t.y); return t.path ? PATHS[w.path[i] ? PATH_IDS[w.path[i] - 1] : plan.path].color : TERRAIN[t.soil ?? TERRAIN_IDS[w.terrain[i]]].color; };
    const ghost: Ghost = { kind: 'habitat', ok: true, tiles: shown.map(t => idx(w, t.x, t.y)), colors: shown.map(color), plants: plan.tiles.flatMap(t => t.plants), structures: plan.stands, joins };
    return { cmds: [cmd], ghost, note: `${def.name} · ${plan.width}\u00a0×\u00a0${plan.depth}`, front: joined && !door.open ? undefined : { x: door.x, y: door.y, open: door.open, word: 'Way in' }, warn: overlook && !seen ? 'There is no exhibit in view. Turn the open side to one.' : '' };
  }
  private forecastFor(ex: number, species: SpeciesId, add: number, family:boolean|number=false): Forecast | null {
    const sim = this.app.sim(), e = sim.d.byId.exhibit(ex), sp = SPECIES[species]; if (!e || !sp) return null;
    const count = sim.d.animalsIn(ex).filter(a => a.species === species).length + add, v = sim.d.versions, key = [sim.edits, ex, species, count, add, family, v.terrain, v.props, v.buildings, v.exhibits, v.barriers].join();
    if (key !== this.keyFore) { this.keyFore = key; const f = api.forecast(sim, ex, species, add, family, 'arrivals'), c = topComplaint(f); this.fore = { exhibit: e.name, species, score: Math.round(f.score), first: c, risk: api.holds(sim, ex, species).reason, total: count, tank: e.tank }; }
    return this.fore;
  }

  /** Preview every command. A moved building is judged as if the old one were already gone. */
  private judge(plan: Plan): Outcome {
    const sim = this.app.sim(); let cost = 0, ok = plan.cmds.length > 0, reason: string | undefined, caution: string | undefined, bad: number[] = [];
    const first=plan.cmds[0];
    if(plan.cmds.length===1&&first.type!=='stamp'&&first.type!=='shift'){
      const r=sim.preview(first);
      if(r.ok&&first.type==='barrier'&&this.tool?.kind==='barrier'&&this.opts.barrier==='round'&&
         r.bad?.some(e=>!sim.state.world.barrier[e])){
        return {...r,ok:false,cost:0,accepted:undefined,reason:(r.reason??'This would leave a gap.')+' Move or resize the oval to close the fence.'};
      }
      return r;
    }
    // A design of hundreds of parts is looked over once for every tile it is held over, not once for every wiggle of the mouse.
    if (plan.cmds[0]?.type === 'stamp' || plan.cmds[0]?.type === 'shift') { const { x, y, rot, flip } = plan.cmds[0], s = sim.state, key = [x, y, rot, flip, plan.cmds[0].join, sim.edits, s.money, s.research.done.length].join(); if (this.looked?.hand !== this.hand || this.looked?.key !== key) this.looked = { hand: this.hand, key, out: sim.preview(plan.cmds[0]) }; return this.looked!.out; }
    for (const c of plan.cmds) { const r = sim.preview(c); cost += r.cost; if (!r.ok) { ok = false; reason ??= r.reason; } if (r.bad) bad = bad.concat(r.bad); if (r.ok) caution ??= r.reason; }
    if (ok && cost > 0 && plan.cmds.length > 1 && !sim.state.freeBuild && cost > sim.state.money) { ok = false; reason = `That costs ${money(cost)}. You have ${money(sim.state.money)}.`; }
    return { ok, cost, reason: ok ? caution : reason, bad };
  }
  /** Refused only because the ground is as the player wants it already. */
  private settled(out: Outcome): boolean {
    const t = this.tool, cmd = this.plan?.cmds[0], w = this.app.sim().state.world; if (out.bad?.length) return false;
    if (t?.kind === 'clear' || t?.kind === 'paint') return true; if (t?.kind === 'stamp') return out.reason === ALREADY;
    if (cmd?.type === 'sculpt') return cmd.op === 'smooth' && !out.cost;
    return cmd?.type === 'terrain' ? cmd.tiles.every(i => w.terrain[i] === TERRAIN_IDS.indexOf(cmd.terrain)) : cmd?.type === 'path' ? cmd.tiles.every(i => w.path[i] === PATH_IDS.indexOf(cmd.path!) + 1) : false;
  }

  private exitPaint() { this.planning = false; this.paint.clear(); this.invoice = ''; }
  startPaint(plan: boolean) {
    if (!plan) this.exitPaint();
    else this.planning = true;
    this.pricePaint();
  }
  discardPaint() { this.paint.clear(); this.pricePaint(); this.app.sfx('close'); }
  private proposal(stroke?: Extract<Command, { type: 'terrain' }>): Plan {
    const cmd = this.paint.command(this.app.sim(), stroke);
    if (!cmd) return { cmds: [], note: 'No change', ghost: null };
    return { cmds: [cmd], ghost: PaintPlan.ghost(cmd), note: 'Plan · ' + plural(cmd.tiles.length, 'tile') };
  }
  private pricePaint() {
    const order = this.paint.command(this.app.sim());
    this.invoice = order ? plural(order.tiles.length, 'tile') + ' · ' + money(this.app.sim().preview(order).cost) : '';
    this.clearGhost(); this.dirty = true; this.changed();
  }
  private finishStroke() {
    if (this.tool?.kind === 'copy') { this.grab(); return; }
    if (!this.planning) { this.commit(); return; }
    const stroke = this.plan?.cmds[0];
    if (stroke?.type !== 'terrain') return;
    // A blocked stroke leaves earlier work in place. Painting back the
    // original material may remove the entire pending order.
    if (this.readout.bad) { this.app.sfx('deny'); this.app.toast(this.readout.bad, 'bad'); return; }
    this.paint.add(this.app.sim(), stroke);
    this.pricePaint(); this.app.sfx('click');
  }
  /** The box is drawn: what is in it goes into the hand, as a copy or to be moved. */
  private grab() {
    const a = this.stroke?.a.tile, b = this.pick?.tile; if (!a || !b) return;
    const sim = this.app.sim(), { area, part } = areaFrom(sim, a, b, this.opts.part), hand = takeHand(sim, `h${++this.copies}`, area, part), move = this.tool?.kind === 'copy' && !!this.tool.move, home = move && lodged(sim, area, part), no = typeof hand === 'string' ? hand : area.w * area.h === 1 && !hand.print.stands.length && !hand.print.plants.length ? 'Drag a box around what you want.' : home ? `Animals live in ${home.name}. Move them out first, and then the exhibit can go.` : '';
    if (typeof hand === 'string' || no) { this.app.sfx('deny'); this.app.toast(no, 'info'); return; }
    this.stroke = null; this.take(hand, move); this.rest = this.at; this.app.sfx('open');   // nothing is shown until the pointer leaves the spot it was taken from
  }
  /** The copy key of an exhibit's own panel. */
  copyExhibit(id: number) { const sim = this.app.sim(), hand = takeHand(sim, `h${++this.copies}`, around(sim, id), 'exhibit'); if (typeof hand === 'string') { this.app.sfx('deny'); this.app.toast(hand, 'info'); return; } this.app.dock('blueprints'); this.take(hand); }
  /** Take a blueprint in hand, facing the way it was drawn. */
  take(hand: Hand, move = false) { this.hand = hand; if (!move) this.last = hand; holdItem(hand.id, hand.print, move); this.opts.rot = 0; this.opts.flip = false; this.set({ kind: 'stamp', id: hand.id, ...(move ? { move: true } : {}) }); }
  /** Have a blueprint of the library or an example at hand for its sheets, without building with it: it is locked here. */
  see(id: string) { this.hand = savedHand(id) ?? this.hand; this.opts.rot = 0; this.opts.flip = false; }
  /** Another choice of what comes along, while it is in hand. */
  include(part: PrintPart) { const h = this.hand; if (!h?.box) return; const next = takeHand(this.app.sim(), h.id, h.box, part); if (typeof next === 'string') { this.app.sfx('deny'); this.app.toast(next, 'info'); return; } this.hand = next; const move = this.tool?.kind === 'stamp' && !!this.tool.move; if (!move) this.last = next; holdItem(next.id, next.print, move); this.setOpts({}); }
  applyPaint() {
    if (!this.planning || !this.paint.size || this.tool?.kind !== 'terrain') return;
    this.plan = this.proposal();
    if (this.commit()) { this.paint.clear(); this.pricePaint(); }
  }

  private refresh() {
    this.dirty = false; this.stale = 0;
    if (!this.tool || !this.app.playing()) return;
    if (this.rest) { if (this.at && Math.hypot(this.at.x - this.rest.x, this.at.y - this.rest.y) < 14) return this.clearGhost(); this.rest = null; }
    if (!this.pinned) this.look();
    const p = this.pinned ?? this.pick; if (!p) return this.clearGhost();
    if (this.stroke && !this.pinned) this.extend();
    const raw = this.plan = this.planFor(p); if (!raw) return this.clearGhost();
    const next = raw.cmds[0], plan = this.planning && next?.type === 'terrain' ? this.proposal(next) : raw;
    const out = plan.cmds.length ? this.judge(plan) : { ok: false, cost: 0 } as Outcome;
    let g = plan.ghost;
    if(next?.type==='sculpt'&&out.ok&&out.earth){
      const w=this.app.sim().state.world,heights=w.heights.slice(),changed=new Set<number>();
      const layers=new Map(out.soils);
      let peak=0;
      for(const [v,z] of out.earth){
        heights[v]=z;peak=Math.max(peak,z);
        for(const t of tilesAt(w,v))changed.add(t);
      }
      const tiles=[...changed],colors=tiles.map(t=>{
        const def=TERRAIN[layers.get(t)??TERRAIN_IDS[w.terrain[t]]],v=t+Math.floor(t/w.w);
        return heights[v]>heights[v+w.w+2]?def.colorB:def.color;
      });
      if(out.bad)for(const t of out.bad)if(t>=0&&t<w.path.length&&!changed.has(t)){
        tiles.push(t);colors.push('#EE3B28');
      }
      g={kind:'habitat',tiles,heights,colors,ok:true,structures:[],plants:[]};
      const field=next.op==='mountain'?'Peak +'+(peak-BASE_LEVEL):'Shape ground';
      plan.note=field+' · '+plural(changed.size,'tile')+' · '+plural(out.earth.length,'corner')+(out.bad?.length?' · '+out.bad.length+' blocked':'');
    }
    if (!out.ok && !this.planning && this.settled(out)) {                      // nothing to do here, which is no mistake of the player's
      if (g?.kind === 'tiles' || g?.kind === 'edges') g.bad = []; if (g?.kind === 'tiles') g.color = '#FFFFFF';
      this.app.game.view.setGhost(g); this.readout = { ...NOTHING, note: out.reason ?? plan.note }; return this.drawTag();
    }
    if (g?.kind === 'animal' && out.spots) g.spots = out.spots;
    if(g?.kind==='building'&&out.ok&&isWatch(g.def)){
      const animals=watchViews(this.app.sim(),g),best=animals[0];
      if(best){
        g.sight=best.id;
        plan.note='In view · '+SPECIES[best.species].name+(animals.length>1?' + '+(animals.length-1):'');
      }else{
        plan.note=g.def==='whale_watch'?'No whales in view now':'No predators in view now';
        if(!out.reason)plan.warn='Turn the rail toward the animals or try a closer spot.';
      }
    }
    if (g?.kind === 'tiles' && this.tool.kind === 'path' && !this.opts.borderOnly && this.stroke && out.ok) { const { cut, warn } = pathGap(this.app.sim(), g.tiles, out.bad); g.cut = cut; if (warn) plan.warn = out.reason ? `${out.reason} ${warn}` : warn; }
    if (this.tool.kind === 'place' && plan.warn && out.ok && out.reason) plan.warn = `${out.reason} ${plan.warn}`;
    if (g?.kind === 'prop' && out.planting) {
      const skipped = g.items.length - out.planting.length;
      g.items = out.planting;
      if (this.opts.scatter || skipped) {
        const title = this.opts.garden?.name || (this.opts.mix ? 'Mixed planting' : 'Scatter');
        plan.note = title + ' · ' + g.items.length + (skipped ? ' placed, ' + skipped + ' skipped' : '');
      }
    }
    if(g?.kind==='prop'&&out.bad?.length)g.bad=out.bad;
    if(g?.kind==='prop'&&!out.ok&&out.bad?.length)g.items=[];
    const order=plan.cmds[0],job=order&&reviewOrder(order,out,plan.note,this.app.sim().state.freeBuild,false,plan.warn);
    this.slip.update(job,!!(this.stroke||this.pinned||this.cursor));
    if(job&&out.accepted&&out.ok&&order.type!=='sculpt'){
      if(job.rejected.length||job.skipped)plan.note=countOrder(job);
      if(job.skipped){
        const paint=new Set([...out.accepted,...(out.bad??[])]);
        if(g?.kind==='tiles'){
          const keep=new Set(g.tiles.flatMap((t,k)=>paint.has(t)?[k]:[]));
          if(g.colors)g.colors=g.colors.filter((_,k)=>keep.has(k));
          g.tiles=g.tiles.filter((_,k)=>keep.has(k));
        }
        if(g?.kind==='edges')g.kept=g.edges.filter(e=>!paint.has(e));
      }
    }
    if (g?.kind === 'prop' && !this.opts.scatter) this.shownRot = g.items.at(-1)?.rot ?? 0;
    if (g) { if (g.kind === 'tiles' || g.kind === 'edges') g.bad = g.bad ?? (out.ok ? out.bad : out.bad?.length ? out.bad : g.kind === 'tiles' ? g.tiles : g.edges); else g.ok = out.ok; if (g.kind === 'habitat' || g.kind === 'stamp') g.bad = out.bad; if (g.kind === 'stamp') g.earth = out.earth; }
    this.app.game.view.setGhost(g);
    const care=out.ok && plan.cmds.length===1 ? previewCare(this.app.sim(),plan.cmds[0],out) : [];
    this.readout = { care:care.length?care:undefined,cost: plan.free ?? (out.cost > 0 ? price(out.cost) : out.cost < 0 ? `${price(-out.cost)} back` : out.ok && plan.cmds.length ? 'Free' : ''), note: plan.note, bad: out.ok || !plan.cmds.length ? '' : out.reason ?? plan.warn ?? 'That does not fit there.', warn: out.ok || !plan.cmds.length ? plan.warn || (plan.cmds.length ? out.reason ?? '' : '') : '', forecast: plan.forecast ?? null, ready: out.ok };
    this.drawTag();
  }
  private clearGhost() { this.plan = null; this.readout = NOTHING; this.tag.hidden = this.carried.hidden = true; this.tagKey = ''; if (this.app.game.sim) this.app.game.view.setGhost(this.paint.size ? this.proposal().ghost : this.marked.length ? { kind: 'tiles', tiles: this.marked, color: '#FFD02E' } : null); }

  commit(): boolean {
    const plan = this.plan, t = this.tool; if (!plan || !t || !plan.cmds.length) return false;
    const sim = this.app.sim(), verdict = this.judge(plan), yards = new Set(sim.state.exhibits.map(e => e.id));
    const job=plan.cmds.length===1?reviewOrder(plan.cmds[0],verdict,plan.note,sim.state.freeBuild,true,plan.warn):undefined;
    this.slip.update(job,true);
    if (!verdict.ok) { this.app.sfx('deny'); if (verdict.reason) this.app.toast(verdict.reason, this.settled(verdict) ? 'info' : 'bad'); return false; }
    // Only announce newly blocked pools. A player may be drawing the rest of a
    // pond in several strokes, and the inspector keeps the warning until fixed.
    const springs = () => sim.state.buildings.filter(b => b.def === 'hot_spring' && springWarning(sim, b));
    const blocked = new Set(springs().map(b => b.id));
    let done = 0, last: Outcome = verdict;
    for (const c of plan.cmds) { last = sim.apply(c); if (!last.ok) break; done++; }
    if (!last.ok) { this.app.sfx('deny'); this.app.toast(last.reason ?? 'You cannot do that here.', 'bad'); if (!done) return false; }
    else if (plan.cmds[0].type === 'habitat') this.app.sfx('place');
    else this.app.sfx(SOUND[t.kind], 'id' in t && t.kind === 'animal' ? { species: t.id } : undefined);
    const built = plan.cmds[0].type === 'habitat';
    if (done) this.done(built ? { undo: 'the habitat' } : this.planning ? { undo: 'the terrain plan' } : this.deedOf(t, t.kind === 'animal' ? last.created?.length ?? done : done));
    if (last.ok && built && t.kind === 'animal') {
      this.opts.habitat = false;
      const sp = SPECIES[t.id], group = sp.groupMin === 1 ? 'one' : 'at least ' + sp.groupMin;
      const exhibit = sim.state.exhibits.find(e => !yards.has(e.id));
      // Say what the list of things an exhibit needs still has on it. The list itself opens beside the catalog, except in the middle of the tour.
      const r = exhibit ? readyFor(sim, exhibit.id) : null, tap = this.app.touch() ? 'Tap' : 'Click', open = exhibit ? () => this.app.select({ type: 'exhibit', id: exhibit.id }, 'good') : undefined;
      this.app.toast(r?.left ? `Habitat built. Still to do: ${stillToDo(r)}. ${tap} inside to adopt ${group}.` : `Habitat ready! ${tap} inside to adopt ${group}.`, 'good', open);
      if (open && !this.app.root.classList.contains('touring')) open();
    } else if (last.ok) {
      this.report(t, last, yards);
      if(job?.rejected.length)this.app.toast(countOrder(job)+' · '+(last.cost<0?price(-last.cost)+' back':price(last.cost))+' · See construction details.','info');
      const spring = springs().find(b => !blocked.has(b.id));
      if (spring) this.app.toast(springWarning(sim, spring), 'info', () => this.app.show({ type: 'building', id: spring.id }));
    }
    if (last.ok && !built && t.kind === 'animal') {
      this.opts.group = false; this.opts.family=false; this.opts.composition=undefined;
      const ids = last.created ?? [];
      const first = ids.length && sim.d.byId.animal(ids[0]);
      if (first) {
        const name = () => { if (this.app.sim() === sim) this.app.nameAnimals(ids); };
        if (this.opts.nameOnAdoption) name();
        else this.app.toast(ids.length === 1 ? first.name + ' has arrived. Name animal' : ids.length + ' animals adopted. Name the group', 'good', name, 6400);
      }
    }
    this.salt++; this.keyFore = ''; this.pinned = null; this.stroke = null; this.dirty = true;
    if (last.ok && !built && t.kind === 'animal' && !this.opts.sexSet) this.opts.sex = this.opts.sex === 'm' ? 'f' : 'm';   // one of each, unless the player has said which
    if (last.ok && once(t)) { this.set(null); if (t.kind === 'building' && last.created?.[0]) this.app.select({ type: 'building', id: last.created[0] }); }
    else { if (last.ok) this.rest = built ? null : this.at; this.changed(); }
    if (this.touch) { this.at = null; this.clearGhost(); }
    const placed=plan.cmds[0];
    if(last.ok&&placed?.type==='stamp'&&t.kind==='stamp'&&this.hand?.palette){
      const p=turnPrint(placed.print,placed.rot,placed.flip),w=sim.state.world.w;
      const buildings=p.stands.map(b=>sim.d.buildingAt[(placed.y+b.y)*w+placed.x+b.x]).filter(Boolean);
      const paths=p.path.flatMap((d,t)=>d?[(placed.y+Math.floor(t/p.w))*w+placed.x+t%p.w]:[]);
      const style=this.hand.palette;
      this.set(null);this.app.dock(null);
      this.app.districts({style,name:p.name,buildings,paths});
    }
    if (last.ok && t.kind==='stamp' && !t.move && this.hand?.adopt) {
      const made=sim.state.exhibits.filter(v=>!yards.has(v.id)&&v.intended&&!sim.d.animalsIn(v.id).length),e=made[0];
      if(made.length>1||e?.community||e?.groups){this.app.dock(null);this.app.arrivals(e.id,made.map(v=>v.id));}
      else if(e?.intended)this.adoptGroup(e.intended,e.family);
    }
    return last.ok;
  }
  adoptGroup(id:SpeciesId,includeYoung=false) {
    const sp=SPECIES[id], n=starterGroup(sp);
    this.app.dock(catOf(sp),'a:'+id);
    const family=includeYoung&&canAdoptFamily(id);
    this.setOpts({group:n>1,family,habitat:false});
    this.app.toast('Habitat ready. '+(this.app.touch()?'Tap':'Click')+' inside to adopt '+(family?familySize(id,n).toLowerCase():n+' '+speciesName(id,n))+'.','good');
  }
  private deedOf(t: Tool, n: number): Deed {
    const { animals, staff } = this.app.sim().state;
    switch (t.kind) {
      case 'animal': return { stays: `${join(animals.slice(-n).map(a => a.name))} ${n === 1 ? 'lives' : 'live'} here now. You can still send an animal to another zoo.` };
      case 'moveAnimal': return { stays: 'To undo that move, pick the animal up again.' };
      case 'staff': return { stays: `${staff.at(-1)!.name} works here now. Click them if you want to let them go.` };
      case 'moveStaff': case 'moveGuest': return { stays: 'People walk back by themselves.' };
      case 'paint': return { undo: 'the paint' }; case 'clear': return { undo: 'the clearing' }; case 'gate': return { undo: 'the move of the gate' }; case 'sculpt': return { undo: t.op === 'mountain'?'the mountain':t.op === 'smooth' ? 'the smoothing' : 'the digging' };
      case 'place': return { undo: `the ${lower(PLACES[t.id].name)}` };
      case 'stamp': return { undo: t.move ? 'the move' : this.hand?.print.name ? `“${this.hand.print.name}”` : 'the copy' }; case 'copy': return { undo: 'the copy' };
      case 'building': return { undo: `${t.move ? 'the move of ' : ''}the ${lower(BUILDINGS[t.id].name)}` };
      case 'path': return {undo:this.opts.borderOnly ? 'the border change' : `the ${lower(PATHS[t.id].name)}`};
      default: return { undo: `the ${lower((t.kind === 'barrier' ? BARRIERS[t.id] : t.kind === 'terrain' ? TERRAIN[t.id] : PROPS[t.id]).name)}` };
    }
  }
  /** Say what the ground cannot show: that an exhibit has closed, or that a building is up and nobody can get in. */
  private report(t: Tool, o: Outcome, before: Set<number>) {
    const sim = this.app.sim(), id = o.created?.[0];
    if (t.kind === 'barrier') { const e = sim.state.exhibits.find(x => !before.has(x.id)); if (e) this.app.closed(e.id); }
    else if (t.kind === 'place') { const plan = placeFor(this.plan!.cmds[0] as PlaceCommand); if (!reach(sim, plan).open) this.app.toast(`Guests cannot reach the ${lower(PLACES[t.id].name)} yet. Build a path to it.`, 'info', () => this.app.go(plan.joins[0].x, plan.joins[0].y)); }
    else if (t.kind === 'stamp') { const e = sim.state.exhibits.find(x => !before.has(x.id) && x.intended && !sim.d.animalsIn(x.id).length); if (e && !t.move) this.app.toast(`${e.name} is ready for ${inline(SPECIES[e.intended!].plural)}.`, 'good', () => this.app.select({ type: 'exhibit', id: e.id })); }
    else if (t.kind === 'building' && id) { const b = sim.d.byId.building(id); if (b && !frontOpen(sim, b)) this.app.toast(`Nobody can reach the ${lower(BUILDINGS[b.def].name)} yet. Build a path to its front.`, 'info', () => this.app.show({ type: 'building', id })); }
  }
  /** A touch placement is on the ground, waiting for a yes. */
  waiting() { return !!this.pinned; }
  waitsForTap() { return !!this.tool && single(this.tool); }

  private drawTag() {
    const r = this.readout, at = this.at; if (!at || this.pinned) { this.tag.hidden = this.carried.hidden = true; return; }
    const key = `${JSON.stringify(r)}${this.cursor ? this.stroke ? 'k' : 'K' : ''}`;
    if (key !== this.tagKey) {
      this.tagKey = key; const f = r.forecast;
      this.tag.replaceChildren(h('div', { class: 'tag-top' }, r.cost && h('b', null, r.cost), h('span', null, r.note)));
      if (r.bad) this.tag.append(h('div', { class: 'tag-bad' }, r.bad));
      if (r.warn) this.tag.append(h('div', { class: 'tag-warn' }, r.warn));
      if (f) this.tag.append(foreCard(f, !!r.warn));
      if (r.care) { const effect=careCard(this.app,r.care); if(effect)this.tag.append(effect); }
      if (this.cursor) { if (!(r.bad && this.tool && single(this.tool))) this.tag.append(h('div', { class: 'tag-key' }, this.tool && single(this.tool) ? 'Press Enter to put it here' : this.stroke ? 'Press Enter to finish' : 'Press Enter to start here')); this.aloud.textContent = [r.note, r.cost, r.bad || r.warn, f && `${f.score} out of 100 in ${f.exhibit}`].filter(Boolean).join('. '); }
      this.tag.classList.toggle('no', !!r.bad);
    }
    this.tag.hidden = false; this.carry(at);
    // A turn can move the entrance to the other side of the pointer.
    if (this.plan?.front) this.markFront();
    const box = this.app.root.getBoundingClientRect(), { ceiling, floor, wall } = this.clear(box), tw = this.tag.offsetWidth, th = this.tag.offsetHeight, up = this.touch;
    const high = !up && (this.tool?.kind === 'building' || this.tool?.kind === 'place' || this.tool?.kind === 'stamp');      // clear of the ground the front opens on
    let x = up ? at.x - tw / 2 : at.x + (high ? 44 : 20), y = up ? at.y - th - 46 : high ? at.y - th - 18 : at.y + 22;
    const lies = this.plan?.ghost?.kind === 'stamp' && !up ? below(this.app, this.plan.ghost) : null; if (lies) { x = lies.x - tw / 2; y = Math.min(lies.y + 14, floor - th - 6); }   // a whole design is not to be written over, or only its near corner
    if (!up && x + tw > box.right - 8) x = at.x - tw - 16; if (!up && y + th > floor) y = Math.min(at.y - th - 14, floor - th);
    x = Math.max(wall, Math.min(x, box.right - tw - 8));
    y = Math.max(ceiling, y);
    if (this.plan?.front) {
      // Leave the path marker and its small arrow readable next to a long price or sighting.
      const door = this.front.firstElementChild!.getBoundingClientRect();
      if (x < door.right + 6 && x + tw > door.left - 6 && y < door.bottom + 6 && y + th > door.top - 14) {
        if (door.top - 14 - th >= ceiling) y = door.top - 14 - th;
        else if (door.bottom + 8 + th <= floor) y = door.bottom + 8;
        else if (door.left - 8 - tw >= wall) x = door.left - 8 - tw;
        else if (door.right + 8 + tw <= box.right - 8) x = door.right + 8;
      }
    }
    this.tag.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  }
  /** How far up and down a tag may lie: between the bar, which is at the top of a phone, and whatever stands along the bottom. `wall` is the side of an open catalog. */
  private clear(box: DOMRect): { ceiling: number; floor: number; wall: number } {
    const { root } = this.app, bar = root.querySelector('.bar')?.getBoundingClientRect(), card = root.querySelector('.toolcard')?.getBoundingClientRect(), high = !!bar && bar.top < box.top + box.height / 3, side = root.querySelector('.panel:not(.list)')?.getBoundingClientRect();
    return { ceiling: high ? bar.bottom + 6 : 8, floor: Math.min(!bar || high ? box.bottom : bar.top, card?.height ? card.top : Infinity) - 8, wall: side?.width && side.width < box.width / 2 ? side.right + 6 : 8 };
  }
  /** Guests are carried by the picture: the ground only shows where they would land. */
  private carry(at: Pt) {
    const t = this.tool; if (t?.kind !== 'moveGuest') { this.carried.hidden = true; return; }
    if (this.carried.hidden) { this.carried.replaceChildren(this.app.portrait('staff', guestFace(this.app.sim().d.byId.group(t.guest)))); this.carried.hidden = false; }
    this.carried.style.transform = `translate(${Math.round(at.x)}px,${Math.round(at.y)}px)`;
  }

  /** Once a frame: catch up with the pointer, and look again now and then because the zoo moves under it. */
  frame(dt: number) {
    if(this.locating)return;
    this.markFront(); this.linger(dt); if (!this.tool || this.hold) return; this.stale += dt;
    const gone = this.gone(); if (gone) { this.set(null); this.app.toast(gone, 'info'); return; }
    if ((this.dirty || this.stale > 0.5) && (this.at || this.pinned) && ![...this.ptrs.values()].some(p => p.mode === 'pinch' || p.mode === 'pan')) this.refresh();
  }
  /** Why whoever is being carried can no longer be put down: guests go home, and animals may leave meanwhile. */
  private gone(): string {
    const t = this.tool!, d = this.app.sim().d.byId;
    return t.kind === 'moveGuest' && !d.group(t.guest) ? 'They have already gone home.' : t.kind === 'moveAnimal' && !d.animal(t.animal) ? 'That animal is no longer in the zoo.' : t.kind === 'moveStaff' && !d.staff(t.staff) ? 'They no longer work here.' : '';
  }
  /** A pointer to the tile people come in from: of the building in hand, or of the chosen one while no path reaches it. */
  private markFront() {
    const sim = this.app.sim(), r = this.tool ? null : this.app.selected(), b = r?.type === 'building' ? sim.d.byId.building(r.id) : undefined;
    const f: Plan['front'] | null = this.plan?.front ?? (b && !frontOpen(sim, b) ? frontAccess(sim,b) : null);
    this.front.hidden = !f; if (!f) return;
    const p = this.app.game.view.project(f.x + 0.5, f.y + 0.5), word = f.word ?? (f.open ? 'Front' : 'Needs a path here'), t = this.front.firstElementChild!; if (t.textContent !== word) t.textContent = word;
    this.front.classList.toggle('open', f.open); this.front.style.transform = `translate(${Math.round(p.x)}px,${Math.round(p.y)}px)`;
  }
  reset() { this.beforeIssue=undefined;this.locating=false;if (this.opts.garden) { this.opts.garden = undefined; this.opts.mix = this.opts.scatter = false; } this.grip(false); this.over = 0; this.unhover(); this.opts.sexSet = false; this.deeds = []; this.undone = []; this.hand = this.last = this.looked = null; this.home = null; this.aloud.textContent = ''; this.ptrs.clear(); this.at = null; this.pick = null; this.set(null); }
}
/** How a newcomer would like it there: a face, whether the fence holds, and the first thing it would ask for. */
export const foreCard = (f: Forecast, danger = false) => { const who = f.total === 1 ? 'it' : 'them'; return h('div', { class: 'fore' }, face(f.risk || danger ? -1 : faceFor(f.score)), h('div', null, h('b', null, danger ? 'Check the exhibit first.' : f.score >= 85 ? f.first ? 'A great home.' : 'A perfect home.' : f.score >= 70 ? 'A good home.' : f.score >= 45 ? 'An okay home.' : 'Not a good home yet.'),
  f.risk ? h('p', { class: 'fore-bad' }, f.risk) : null, h('p', null, f.first ? f.first.advice : `Nothing to add for ${who}.`))); };
/** What to call a thing when the mouse rests on it. */
function nameOf(app: App, r: Ref): [string, string] | null {
  const d = app.sim().d.byId;
  if (r.type === 'animal') { const a = d.animal(r.id); return a ? [a.name, speciesName(a.species)] : null; } if (r.type === 'staff') { const p = d.staff(r.id); return p ? [p.name, ROLE[p.role].name] : null; }
  if (r.type === 'guest') { const g = d.group(r.id); return g ? [g.name, ''] : null; } if (r.type === 'building') { const b = d.building(r.id); return b ? [BUILDINGS[b.def].name, ''] : null; }
  const e = d.exhibit(r.id); return e ? [e.name, ''] : null;
}
