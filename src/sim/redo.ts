// Doing again what undo took back. While nothing has happened since, the zoo is put back exactly as it was in the moment before the undo, down to
// the takings of a kiosk and the shape of a tree. Once time has passed, or somebody has moved in, that moment is gone: then the same order is given
// again, at today's price and by today's rules, and it can be refused like any other.
import type { Building, Command, Outcome, Prop } from '../core/types.ts';
import { apply } from './commands.ts';
import { ask, ground, react, sites } from './reactions.ts';
import { setPlan } from './adoption.ts';
import { settle } from './sim-edit.ts';
import type { Edit, SimCore, Touched } from './sim-core.ts';

/** Make an object what it was, in place: others may be holding on to it. */
export function restore<T extends object>(now: T, was: T): T { for (const k of Object.keys(now)) if (!(k in was)) delete (now as Record<string, unknown>)[k]; return Object.assign(now, was); }

/** Remember everything undo is about to touch, and hand back the way to put it there again. */
export function snapshot(c: SimCore, ed: Edit): () => void {
  const s = c.state, props = s.props.slice(), buildings = s.buildings.slice(), messages = s.messages.slice(), { ruins, fallen, money, nextId } = s, { escapes } = s.counters, { rev } = c;
  const exhibits = s.exhibits.map(e => [e, { ...e }] as const), animals = s.animals.map(a => [a, { ...a }] as const), staff = s.staff.map(p => [p, p.assigned] as const), ledger = { ...s.ledger }, shed = s.post && { ...s.post.shed };
  const displaced=ed.displaced&&[...ed.displaced.keys()].map(g=>[g,{...g}] as const);
  const trails=s.trails;
  const marks=ed.cmd?.type==='shift'?
    [...trails??[],...s.guests.flatMap(g=>g.trail?[g.trail]:[])].map(t=>[t,t.stops] as const):[];
  // Paint and words change on a building that stays where it is.
  const seats=ed.cmd?.type==='transport' || ed.cmd?.type==='removeLine' ? s.guests.map(g=>[g,{x:g.x,y:g.y,px:g.px,py:g.py},g.journey] as const) : [];
  const { colors, transport,districts } = s, looks = s.buildings.map(b => [b, b.paint, b.words, b.award, b.facade, b.course, b.program, b.inGuide, b.rot] as const);
  return () => {
    const was = new Map(s.exhibits.map(e => [e.id, { ...e }])), t = ed.touched, known = new Set<number>(), fill = <T>(list: T[], to: T[]) => { list.length = 0; for (const v of to) list.push(v); };
    for (const b of ed.bytes) { const now = b.a[b.i]; b.a[b.i] = b.was; b.was = now; }
    fill<Prop>(s.props, props); fill<Building>(s.buildings, buildings); fill(s.messages, messages);
    for (const [e, copy] of exhibits) {
      const now = was.get(e.id);
      restore(e, copy); if (now) setPlan(e, now);
      if (!now || now.tiles !== e.tiles || now.gate !== e.gate || now.tank !== e.tank) known.add(e.id);
    }
    const here = new Set(exhibits.map(([e]) => e.id)); for (const id of was.keys()) if (!here.has(id)) known.add(id);
    fill(s.exhibits, exhibits.map(([e]) => e));
    if (known.size) { c.d.exhibitAt.fill(0); for (const e of s.exhibits) for (const i of e.tiles) c.d.exhibitAt[i] = e.id; }
    if(displaced)for(const [g,copy] of displaced)restore(g,copy);
    for (const [a, copy] of animals) restore(a, copy);
    for (const [p, list] of staff) p.assigned = list;
    for (const [b, paint, words, award, facade, course, program, inGuide, rot] of looks) {
      b.rot=rot;
      if (inGuide) b.inGuide=true; else delete b.inGuide;
      if (program) b.program=program; else delete b.program;
      if (course) b.course=course; else delete b.course;
      if (facade) b.facade = facade; else delete b.facade; if (paint) b.paint = paint; else delete b.paint; if (words) b.words = words; else delete b.words; if (award) b.award = award; else delete b.award; }
    if(ed.cmd?.type==='trail'){if(trails)s.trails=trails;else delete s.trails;}
    for(const [t,stops] of marks)t.stops=stops;
    if (transport) s.transport=transport; else delete s.transport;
    for(const [g,coords,j] of seats) { Object.assign(g,coords); if(j) g.journey=j; else g.journey = undefined; }
    if(districts)s.districts=districts;else delete s.districts;
    if (colors) s.colors = colors; else delete s.colors;
    if (ruins) s.ruins = ruins; else delete s.ruins;
    if (fallen) s.fallen = fallen; else delete s.fallen;
    s.ledger = ledger;
    // Earlier fence and planting edits still hold the live inventory for their next undo.
    if (shed) restore(s.post!.shed, shed);
    s.counters.escapes = escapes; s.nextId = nextId; s.money = money; c.rev = rev;
    const again: Touched = { ...t, tiles: new Set(ed.cmd?.type === 'showAward' ? t.tiles : []) }; settle(c, again, null, known);
  };
}

/** Locate a named target before a construction order changes it. */
export function spotOf(c: SimCore, cmd: Command): number | undefined {
  if (cmd.type === 'furnish') {
    const b = cmd.from === undefined ? undefined : c.d.byId.building(cmd.from);
    return b ? b.x + b.y * c.state.world.w : cmd.x + cmd.y * c.state.world.w;
  }
  if (cmd.type === 'building') { const b = cmd.from === undefined ? undefined : c.d.byId.building(cmd.from); return b && b.y * c.state.world.w + b.x; }
  if (cmd.type === 'removeLine' || (cmd.type === 'transport' && cmd.id !== undefined)) return c.state.transport?.find(l => l.id === cmd.id)?.stops[0].tile;
  if (cmd.type === 'removeBuilding' || 'building' in cmd) {
    const b = c.d.byId.building(cmd.type === 'removeBuilding' ? cmd.id : cmd.building);
    return b && b.y * c.state.world.w + b.x;
  }
  return undefined;
}

/** The same order for whatever stands there now. What was undone and built again has a new number, and its old one may be somebody else's. */
function readdress(c: SimCore, ed:Edit): Command {
  const {cmd,spot,exhibits,trailName}=ed;
  const o = cmd!;
  // The exhibit snapshots from before construction also identify every stop of a trail and a stadium's chosen tank.
  const home = (id: number) => {
    const room = exhibits.find(e => e.id === id);
    return room ? c.d.exhibitAt[room.tiles[0]] : id;
  };
  if(o.type==='district'&&o.plan&&ed.districtSites){
    const ids=new Map(ed.districtSites.map(({id,tile,def})=>{
      const now=c.d.byId.building(c.d.buildingAt[tile]);
      return [id,now?.def===def?now.id:id];
    }));
    const update=(i:number)=>ids.get(i)??i;
    return {...o,plan:{...o.plan,buildings:o.plan.buildings.map(update),held:o.plan.held.map(update)}};
  }
  if (o.type === 'trail') {
    const id = trailName === undefined ? undefined : c.state.trails?.find(t => t.name === trailName)?.id ?? 0;
    return { ...o, id, plan: o.plan && { ...o.plan, stops: o.plan.stops.map(home) } };
  }
  if (o.type === 'shift' && o.from.exhibit !== undefined) return { ...o, from: { ...o.from, exhibit: home(o.from.exhibit) } };
  if (o.type === 'standingPlan') return { ...o, herds: o.herds.map(q => ({ ...q, exhibit: home(q.exhibit) })) };
  if ('exhibit' in o && o.type !== 'furnish') return { ...o, exhibit: home(o.exhibit) };
  if (spot === undefined) return o;
  const building = c.d.buildingAt[spot];
  if (o.type === 'removeLine' || (o.type === 'transport' && o.id !== undefined)) {
    const line = c.state.transport?.find(l => l.stops[0].tile === spot);
    return line ? { ...o, id: line.id } : o;
  }
  if (o.type === 'furnish') return { ...o, exhibit: c.d.exhibitAt[spot], from: o.from === undefined ? undefined : building };
  if (o.type === 'building') return { ...o, from: building };
  if (o.type === 'removeBuilding') return { ...o, id: building };
  if (o.type === 'marineProgram' && o.program?.tank) return { ...o, building, program: { ...o.program, tank: home(o.program.tank) || -1 } };
  return 'building' in o ? { ...o, building } : o;
}

export function redo(c: SimCore): Outcome {
  const top = c.redos[c.redos.length - 1];
  if (!top) return { ok: false, cost: 0, reason: 'Nothing to redo.' };
  const { ed } = top;
  if (c.rev === top.rev) {
    const before = ask(c, sites(c, ground(c, ed.touched), ed.touched.edges));
    top.photo(); c.redos.pop(); c.undos.push(ed);
    if (ed.booked) c.emit('money', { delta: ed.booked, key: ed.key });
    react(c, before, null);
    return { ok: true, cost: -ed.booked || 0, ...(ed.made ? { created: ed.made } : {}) };
  }
  const rest = c.redos.slice(0, -1), o = apply(c, readdress(c, ed));
  if (!o.ok) return o;
  c.redos = rest.map(r => ({ ...r, rev: -1 }));       // their moments went with this one
  return o;
}
