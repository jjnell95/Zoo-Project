import { working, WAIT_FOR_DECK } from '../core/browse-deck.ts';
import { inUse } from './garden-style.ts';
import { vacateGlass } from './gallery-safety.ts';
import { busy } from './furnish.ts';
import { carryBack, roomBack } from './carry.ts';
import { animalTiles } from './resize-exhibit.ts';
// Changing the built zoo: every construction goes through here, so derived data stays right and undo can take it back exactly.
import type { Building, Exhibit, Outcome, Prop } from '../core/types.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';
import { PROPS } from '../content/index.ts';
import { edgeTiles } from '../core/grid.ts';
import { addPropAt, buildingTiles, dropPropAt, propTile, retile, smoothScenery, tileOf } from './derive.ts';
import { placeFood, reconcile, scanRegions, settleGates } from './exhibits.ts';
import { ask, ground, react, sites, spend } from './reactions.ts';
import { setPlan } from './adoption.ts';
import { clearFallen } from './ruins.ts';
import { restore as restoreObject, snapshot } from './redo.ts';
import { UNDO_CAP, cents, dollars, nothingTouched, type Edit, type SimCore, type Touched } from './sim-core.ts';

export function begin(c: SimCore): Edit {
  const s = c.state;
  return {
    key: 'construction', booked: 0, moved: 0, tick: s.tick, revBefore: c.rev, revAfter: c.rev, nextId: s.nextId, messages: s.messages.length, escapes: s.counters.escapes,
    bytes: [], log: [], exhibits: s.exhibits.map(e => ({ ...e })), ruins: s.ruins, fallen: s.fallen, animals: new Map(), assigned: new Map(), closed: [], charged: [], touched: nothingTouched(),
  };
}
export function setByte(ed: Edit, a: Uint8Array, i: number, v: number): void {
  if (a[i] === v) return;
  ed.bytes.push({ a, i, was: a[i] });
  a[i] = v;
}

/** Take items out of an array in place, and remember how to put them back where they were. */
function take<T extends { id: number }>(ed: Edit, list: T[], ids: Set<number>): T[] {
  const out: { i: number; v: T }[] = [];
  let k = 0;
  for (let i = 0; i < list.length; i++) { if (ids.has(list[i].id)) out.push({ i, v: list[i] }); else list[k++] = list[i]; }
  list.length = k;
  ed.log.push(() => {
    const old = list.splice(0), last = old.length + out.length;
    for (let i = 0, a = 0, b = 0; i < last; i++) list.push(b < out.length && out[b].i === i ? out[b++].v : old[a++]);
  });
  return out.map(o => o.v);
}
function put<T extends { id: number }>(ed: Edit, list: T[], items: T[]): void {
  for (const v of items) list.push(v);
  const ids = new Set(items.map(v => v.id));
  ed.log.push(() => { let k = 0; for (const v of list) if (!ids.has(v.id)) list[k++] = v; list.length = k; });
}
export function takeProps(c: SimCore, ed: Edit, props: Iterable<Prop>): void { const ids = new Set([...props].map(p => p.id)); if (ids.size) ed.touched.propsOut.push(...take(ed, c.state.props, ids)); }
export function putProps(c: SimCore, ed: Edit, props: Prop[]): void { put(ed, c.state.props, props); ed.touched.propsIn.push(...props); }
export function takeBuildings(c: SimCore, ed: Edit, all: Iterable<Building>): void { const ids = new Set([...all].map(b => b.id)); if (ids.size) ed.touched.buildingsOut.push(...take(ed, c.state.buildings, ids)); }
/** A building that only moved keeps its number, and with it its place in the list: loading sorts by number, and the order decides who is served first. */
export function putBuilding(c: SimCore, ed: Edit, b: Building): void {
  const list = c.state.buildings; put(ed, list, [b]); ed.touched.buildingsIn.push(b);
  for (let i = list.length - 1; i > 0 && list[i - 1].id > b.id; i--) { list[i] = list[i - 1]; list[i - 1] = b; }
}

function syncProps(c: SimCore, t: Touched, out: Prop[], added: Prop[]): void {
  const w = c.state.world;
  for (const p of out) { const i = propTile(w, p); dropPropAt(c.d, i, p.id); t.tiles.add(i); }
  for (const p of added) { const i = propTile(w, p); addPropAt(c.d, i, p); t.tiles.add(i); }
}

/** Bring derived data and exhibits into line with a change, then tell everyone. `known` is given when undo has already put the exhibits back. */
export function settle(c: SimCore, t: Touched, ed: Edit | null, known?: Set<number>): void {
  const { state, d } = c, v = d.versions, built = t.buildingsIn.length + t.buildingsOut.length > 0;
  for (const b of t.buildingsOut) for (const i of buildingTiles(state.world, b)) { if (d.buildingAt[i] === b.id) d.buildingAt[i] = 0; t.tiles.add(i); }
  for (const b of t.buildingsIn) for (const i of buildingTiles(state.world, b)) { d.buildingAt[i] = b.id; t.tiles.add(i); }
  syncProps(c, t, t.propsOut, t.propsIn);
  for (const i of t.paths) t.tiles.add(i);
  const changed = known ?? (t.edges.size || t.paths.size ? reconcile(c, ed,t.preserve) : new Set<number>());
  if (!known && (t.edges.size || t.paths.size || built)) for (const id of settleGates(c)) changed.add(id);
  for (const id of t.gates) changed.add(id);
  if (ed && !known && t.edges.size) {
    // Closing a loop of tank wall floods it. Dry-land plants do not survive that.
    const drowned: Prop[] = [];
    for (const id of changed) { const e = d.byId.exhibit(id); if (e?.tank) for (const i of e.tiles) for (const p of d.propsAt.get(i) ?? []) if ((PROPS[p.def].needs ?? 'land') === 'land') drowned.push(p); }
    if (drowned.length) { const from = t.propsOut.length; takeProps(c, ed, drowned); syncProps(c, t, t.propsOut.slice(from), []); }
  }
  /** Where the work was, before everything planted anywhere joins in below. */
  const near = known ? null : new Set(changed);
  if (near) { for (const i of [...t.tiles, ...t.ground]) near.add(d.exhibitAt[i]); for (const e of t.edges) for (const i of edgeTiles(state.world, e)) if (i >= 0) near.add(d.exhibitAt[i]); }
  // Planting is worth more as scenery outside a fence than inside one, until the immersion research makes them equal.
  if (!d.immersion && changed.size) for (const i of d.propsAt.keys()) t.tiles.add(i);
  if (t.tiles.size) {
    const changes = new Set<number>();
    for (const i of t.tiles) {
      const old = d.appeal[i]; retile(state, d, i);
      if (old !== d.appeal[i]) changes.add(i);
    }
    smoothScenery(state, d, changes);
  }
  if (t.ground.size) v.terrain++;
  if (t.paths.size) v.paths++;
  if (t.edges.size) v.barriers++;
  if (t.propsIn.length || t.propsOut.length) v.props++;
  if (built) v.buildings++;
  // A pond or a rock may have covered a chosen feeding spot, or been
  // removed again. Routing must read the new terrain/building versions.
  // The answer also hangs on where the residents stand just now, so ask
  // only where the work was. An exact undo has the old answer already.
  if(near){
    for(const e of state.exhibits)if(e.feedingSpot!==undefined&&near.has(e.id)){
      if(d.exhibitAt[e.feedingSpot]!==e.id)e.feedingSpot = undefined;
      const old=e.foodAt;placeFood(c,e);
      if(old!==e.foodAt)changed.add(e.id);
    }
  }
  if (changed.size) v.exhibits++;
  // An exact undo or redo has already put every party back where it was.
  if(!known&&state.guests.length&&(
      ((t.paths.size||t.edges.size||t.ground.size||built)&&(state.exhibits.some(e=>e.tank)||state.guests.some(g=>g.visit?.passage)))||
      ((t.propsIn.length||t.propsOut.length)&&state.exhibits.some(e=>e.aviary))))vacateGlass(c,ed);
  if (t.ground.size || t.paths.size) c.emit('terrain', { tiles: [...new Set([...t.ground, ...t.paths])] });
  if (t.edges.size) c.emit('barriers', { edges: [...t.edges] });
  if (t.propsIn.length || t.propsOut.length) c.emit('props', { added: t.propsIn, removed: t.propsOut });
  if (built) c.emit('buildings', { added: t.buildingsIn, removed: t.buildingsOut });
  if (changed.size) c.emit('exhibits', { ids: [...changed] });
}
/** File a finished edit on the undo stack. */
export function commit(c: SimCore, ed: Edit): void {
  if (c.free) return;
  ed.revAfter = ++c.rev;
  c.redos.length = 0;
  c.undos.push(ed);
  if (c.undos.length > UNDO_CAP) c.undos.shift();
}

/** Put the last construction back. With nothing else done since, the game returns to exactly the state it was in. Otherwise the
 *  ground, plants, buildings and money go back, and exhibits are matched afresh against the animals and fences as they are now. */
export function undo(c: SimCore): Outcome {
  const ed = c.undos[c.undos.length - 1], { state, d } = c, no = (reason: string): Outcome => ({ ok: false, cost: 0, reason });
  if (!ed) return no('Nothing to undo.');
  if(ed.touched.buildingsIn.some(b=>working(c.d.byId.building(b.id)??b)))return no(WAIT_FOR_DECK);
  if (ed.moved > 0 && !state.freeBuild && state.money < ed.moved) return no(`That would mean returning a refund. You need ${dollars(Math.ceil(ed.moved - state.money))} more.`);
  const photo = snapshot(c, ed), clean = c.rev === ed.revAfter, before = ask(c, sites(c, ground(c, ed.touched), ed.touched.edges));
  if(!clean&&(ed.cmd?.type==='stylePlants'||ed.cmd?.type==='aviary')){
    for(const p of ed.touched.propsIn){
      const issue=inUse(c.d.animalsIn(d.exhibitAt[tileOf(state.world,p)]),p);
      if(issue)return no(issue);
    }
  }
  if(!clean&&ed.cmd?.type==='furnish'){
    const occupied=animalTiles(c);
    for(const b of ed.touched.buildingsIn){
      const issue=busy(c,b);
      if(issue)return no(issue);
    }
    for(const b of ed.touched.buildingsOut)for(const t of buildingTiles(c.state.world,b)){
      if(occupied.has(t))return no('Let '+occupied.get(t)+' move away before restoring this item.');
      if(c.state.staff.some(p=>tileOf(c.state.world,p)===t))return no('Let the staff member move away before restoring this item.');
    }
    // Reversing a move shouldn't undo wear, repairs, closing a shelter
    // or the work a beaver has done since the move.
    for(const b of ed.touched.buildingsOut){
      const live=d.byId.building(b.id);
      if(!live)continue;
      b.condition=live.condition;b.open=live.open;
      if(live.sticks!==undefined)b.sticks=live.sticks;
    }
  }
  if(!clean&&ed.cmd?.type==='divideExhibit'){
    const extra=d.exhibitAt[ed.cmd.spare[0]];
    if(extra&&extra!==ed.cmd.exhibit&&d.animalsIn(extra).length)
      return no('Move the animals out of the new exhibit before removing this divider.');
  }
  if(!clean&&ed.cmd?.type==='resizeExhibit'){
    // A resident may now occupy the traded strip. Undoing an ordinary
    // fence would silently hand that animal to the exhibit next door.
    const used=animalTiles(c);
    for(const t of [...ed.cmd.take,...ed.cmd.give])
      if(used.has(t))return no('Let '+used.get(t)+' move away from the boundary before undoing.');
  }
  const restore = () => { for (let k = ed.bytes.length - 1; k >= 0; k--) { const b = ed.bytes[k], now = b.a[b.i]; b.a[b.i] = b.was; b.was = now; } };
  restore();
  if (!clean && (ed.touched.edges.size || ed.touched.paths.size) && opens(c)) { ed.bytes.reverse(); restore(); ed.bytes.reverse(); return no(ed.touched.edges.size ? 'Animals live behind that fence now. Move them first.' : 'Animals live where that path ran. Move them first.'); }
  // A moved building or exhibit has lived on under its new number. Its price, its takings and its name since then go back with it.
  const rooms: [number, (old: Exhibit) => void][] = [], crews = new Map<number, number[]>();
  if (!clean) {
    for (const b of ed.touched.buildingsOut) {
      const live = d.byId.building(ed.movedLinks?.get(b.id) ?? 0);
      if (live?.def === b.def) carryBack(c, b, live);
    }
    if (ed.cmd?.type === 'shift') for (const [now, was] of ed.movedRooms ?? []) { const live = d.byId.exhibit(now); if (live) rooms.push([was, roomBack(live, ed.cmd)]); }
    // So do its keepers, as they are now. Two exhibits that moved onto each other may have swapped numbers.
    if (rooms.length) for (const p of state.staff) crews.set(p.id, p.assigned.map(id => ed.movedRooms!.get(id) ?? id));
  }
  for (let k = ed.log.length - 1; k >= 0; k--) ed.log[k]();
  const t = ed.touched, back: Touched = { preserve:t.preserve, ground: t.ground, paths: t.paths, edges: t.edges, tiles: new Set(ed.cmd?.type === 'showAward' ? t.tiles : []), gates: t.gates, propsIn: t.propsOut, propsOut: t.propsIn, buildingsIn: t.buildingsOut, buildingsOut: t.buildingsIn };
  let known: Set<number> | undefined;
  if (clean) {
    known = new Set();
    const live = new Map(state.exhibits.map(e => [e.id, e])), before = new Set(ed.exhibits.map(e => e.id));
    for (const e of state.exhibits) if (!before.has(e.id)) known.add(e.id);
    const next = ed.exhibits.map((was): Exhibit => {
      const now = live.get(was.id);
      if (!now || now.tiles !== was.tiles || now.gate !== was.gate || now.tank !== was.tank) known!.add(was.id);
      if (!now) return was;
      // Whom it is for was never part of the building work, so it stays as the player last said.
      const { intended, community, groups, family } = now;
      restoreObject(now, was); setPlan(now, { intended, community, groups, family });
      return now;
    });
    state.exhibits.splice(0, state.exhibits.length, ...next);
    if (known.size) { d.exhibitAt.fill(0); for (const e of next) for (const i of e.tiles) d.exhibitAt[i] = e.id; }
    if(ed.displaced)for(const [g,was] of ed.displaced)Object.assign(g,was);
    for (const [id, was] of ed.animals) { const a = d.byId.animal(id); if (a) Object.assign(a, was); }
    for (const [id, was] of ed.assigned) { const s = d.byId.staff(id); if (s) s.assigned = was; }
    state.messages.length = ed.messages; state.counters.escapes = ed.escapes; state.nextId = ed.nextId;
    if (ed.ruins) state.ruins = ed.ruins; else delete state.ruins;
    if (ed.fallen) state.fallen = ed.fallen; else delete state.fallen;
  } else {
    // Time has passed: anyone queueing at a demolished kiosk has long gone.
    for (const b of back.buildingsIn) b.queue = 0;
    const shut = ed.closed.filter(e => !d.byId.exhibit(e.id));
    if (shut.length) { state.exhibits.push(...shut.map(e => ({ ...e }))); state.exhibits.sort((a, b) => a.id - b.id); }
    if (state.ruins) state.ruins = state.ruins.filter(r => !shut.some(e => e.id === r.exhibit.id));
    clearFallen(c, ed.touched.edges);
  }
  // Company of another kind moved in when the fence came down, and the plan for whoever was to live here went with it (keepPlan). It comes back with the empty exhibit.
  const lost = clean ? [] : ed.exhibits.filter(was => { const e = d.byId.exhibit(was.id); return was.intended && e && !e.intended && d.animalsIn(e.id).length > 0; });
  settle(c, back, null, known);
  for (const [id, give] of rooms) { const e = d.byId.exhibit(id); if (e) give(e); }
  // It is back where it was, and no longer a closed exhibit over there.
  if (rooms.length && state.ruins) state.ruins = state.ruins.filter(r => !ed.movedRooms!.has(r.exhibit.id));
  for (const was of lost) { const e = d.byId.exhibit(was.id); if (e && !d.animalsIn(e.id).length) setPlan(e, was); }
  if (!clean) for (const [id, n] of ed.charged) spend(c, ed.movedRooms?.get(id) ?? id, -n);
  const settled = new Set(crews.size ? ed.movedRooms!.values() : []);
  for (const [id, now] of crews) { const s = d.byId.staff(id); if (s) s.assigned = now.filter(e => d.byId.exhibit(e)); }
  if (!clean) for (const [id, was] of ed.assigned) { const s = d.byId.staff(id); if (s) s.assigned = [...new Set([...s.assigned, ...was.filter(e => !settled.has(e) && d.byId.exhibit(e))])]; }
  // Reverse the entry rather than book a new one, so the ledger reads as if it never happened.
  // Once the accounts for that month are closed, it is this month's refund, or this month's building work.
  const key = Math.floor(ed.tick / TICKS_PER_MONTH) === Math.floor(state.tick / TICKS_PER_MONTH) ? ed.key : ed.booked < 0 ? 'refunds' : 'construction', total = cents((state.ledger[key] ?? 0) - ed.booked);
  if (total) state.ledger[key] = total; else delete state.ledger[key];
  state.money = cents(state.money - ed.moved);
  if (ed.booked) c.emit('money', { delta: -ed.booked, key });
  c.undos.pop();
  c.rev = clean ? ed.revBefore : c.rev + 1;
  c.redos.push({ ed, rev: c.rev, photo });
  react(c, before, null);
  return { ok: true, cost: ed.booked };
}
/** Would the fences as they now stand let any resident out? */
function opens(c: SimCore): boolean {
  const w = c.state.world, { label } = scanRegions(w);
  return c.state.animals.some(a => { const t = tileOf(w, a); return a.exhibit !== 0 && t >= 0 && c.d.exhibitAt[t] === a.exhibit && label[t] < 0; });
}
