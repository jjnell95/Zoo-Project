// Handed to a scenario to lay out its opening zoo. Everything goes through ordinary commands on a sim that charges nothing.
import { LEVEL_H, type Command, type SetupKit, type TerrainId } from '../core/types.ts';
import { clamp, edgeTiles, groundY, hEdge, idx, inside, vEdge } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { BUILDINGS, SPECIES, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { off } from '../content/grounds.ts';
import { spawnAnimal } from './animals.ts';
import { hireStaff } from './staff.ts';
import { judge, nameAfterResidents } from './exhibits.ts';
import { heldInPlace } from './commands.ts';
import { settle } from './sim-edit.ts';
import { nothingTouched, type SimCore } from './sim-core.ts';
import { corners, MAX_LEVEL, relax, shapeHill, tilesAt, waterAt } from './world.ts';

const issues = new WeakMap<object, string[]>();
/** What a scenario's layout asked for and did not get. Empty for a sound scenario; tests hold every one to that. */
export const setupIssues = (sim: object): string[] => issues.get(sim) ?? [];

export function setupKit(c: SimCore): SetupKit {
  const w = c.state.world, log: string[] = [];
  issues.set(c, log);
  const tell = (what: string, reason?: string) => { log.push(`${what}: ${reason ?? 'refused'}`); };
  /** Bring everything that depends on the ground into line after its corners were moved by hand. */
  const moved = (tiles: Iterable<number>, what: string) => {
    const touched = nothingTouched();
    for (const t of tiles) touched.ground.add(t);
    if (!touched.ground.size) { tell(what, 'nothing moved'); return; }
    relax(w);
    settle(c, touched, null);
  };
  /** Issue a command. Ground already as asked is not a failure. */
  const run = (cmd: Command, what: string) => { const o = c.apply(cmd); if (!o.ok || o.bad) { if (!/^That is .* already\.$/.test(o.reason ?? '')) tell(what, o.reason); } return o; };
  const box = (x: number, y: number, bw: number, bh: number) => { const out: number[] = []; for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) if (inside(w, i, j)) out.push(idx(w, i, j)); return out; };
  const lay = (tiles: number[], t: TerrainId, what: string) => {
    if (!tiles.length) return;
    // Water lies level. Dig a pond into rolling ground rather than leave dry patches in it.
    if (TERRAIN[t].water) c.apply({ type: 'sculpt', tiles, op: 'level', level: Math.min(...tiles.flatMap(i => corners(w, i)).map(v => w.heights[v])) });
    run({ type: 'terrain', tiles, terrain: t }, what);
  };

  const kit: SetupKit = {
    sim: c, w: w.w, h: w.h, entrance: { ...c.state.entrance },
    terrain: (x, y, bw, bh, t) => lay(box(x, y, bw, bh), t, `terrain ${t} at ${x},${y}`),
    blob: (cx, cy, r, t) => {
      const seed = Math.round(cx * 31 + cy * 17 + r), tiles: number[] = [];
      for (const i of box(Math.floor(cx - r - 1), Math.floor(cy - r - 1), Math.ceil(2 * r) + 3, Math.ceil(2 * r) + 3)) {
        const dx = (i % w.w) - cx, dy = Math.floor(i / w.w) - cy, a = Math.atan2(dy, dx);
        const edge = r * (0.88 + 0.12 * Math.sin(a * 3 + hash2(seed, 1) * 6.28) + 0.09 * Math.sin(a * 5 + hash2(seed, 2) * 6.28));
        if (Math.hypot(dx, dy) <= edge) tiles.push(i);
      }
      lay(tiles, t, `blob ${t} at ${cx},${cy}`);
    },
    /** `level` is how far the top stands above (or, when negative, the bottom lies below) the ground around it. */
    hill: (cx, cy, r, level) => moved(shapeHill(w, cx, cy, r, level, heldInPlace(c)), `hill at ${cx},${cy}`),
    mold: (x, y, bw, bh, level) => {
      const held = heldInPlace(c), tiles = new Set<number>();
      for (let j = Math.max(0, y); j <= Math.min(w.h, y + bh); j++) for (let i = Math.max(0, x); i <= Math.min(w.w, x + bw); i++) {
        const v = j * (w.w + 1) + i, next = clamp(Math.round(level(i, j, w.heights[v])), 0, MAX_LEVEL);
        if (next === w.heights[v] || held(v)) continue;
        w.heights[v] = next;
        for (const t of tilesAt(w, v)) tiles.add(t);
      }
      moved(tiles, `ground at ${x},${y}`);
    },
    paint: (x, y, bw, bh, t) => {
      const by = new Map<TerrainId, number[]>();
      for (const i of box(x, y, bw, bh)) {
        const tx = i % w.w, ty = Math.floor(i / w.w), id = t(tx, ty, groundY(w, tx + 0.5, ty + 0.5) / LEVEL_H);
        if (id && id !== TERRAIN_IDS[w.terrain[i]]) { const l = by.get(id); if (l) l.push(i); else by.set(id, [i]); }
      }
      for (const [id, tiles] of by) lay(tiles, id, `paint ${id} at ${x},${y}`);
    },
    line: (points, width, t) => {
      const tiles: number[] = [];
      for (let i = 0; i < w.terrain.length; i++) if (off(points, i % w.w + 0.5, Math.floor(i / w.w) + 0.5).d <= width / 2) tiles.push(i);
      lay(tiles, t, `line of ${t} from ${points[0]}`);
    },
    clear: (x, y, bw, bh) => { c.apply({ type: 'bulldoze', tiles: box(x, y, bw, bh), what: 'props' }); },
    next: (x, y, bw, bh) => { for (const t of box(x, y, bw, bh)) w.owned[t] = 0; },
    wear: (x, y, bw, bh, fences, litter) => {
      const here = new Set(box(x, y, bw, bh));
      // Not all of it at once: some lengths were mended last, and paper blows into corners.
      for (let e = 0; e < w.barrier.length; e++) if (w.barrier[e] && edgeTiles(w, e).some(t => here.has(t))) w.barrierCond[e] = Math.round(clamp(fences * (0.92 + 0.16 * hash2(e, 3, c.state.seed)), 1, 100));
      for (const t of here) if (w.path[t]) w.litter[t] = Math.round(clamp(litter * 2 * hash2(t, 5, c.state.seed) ** 2, 0, 255));
    },
    path: (x0, y0, x1, y1, p = 'asphalt', width = 1) => {
      const tiles: number[] = [], off = Math.floor((width - 1) / 2), leg = (ax: number, ay: number, bx: number, by: number) => {
        const across = ay === by && ax !== bx, dx = Math.sign(bx - ax), dy = Math.sign(by - ay);
        for (let x = ax, y = ay; ; x += dx, y += dy) {
          for (let k = -off; k < width - off; k++) { const i = across ? x : x + k, j = across ? y + k : y; if (inside(w, i, j)) tiles.push(idx(w, i, j)); }
          if (x === bx && y === by) break;
        }
      };
      // Not on one line: go along first, then up or down.
      if (x0 !== x1 && y0 !== y1) { leg(x0, y0, x1, y0); leg(x1, y0, x1, y1); } else leg(x0, y0, x1, y1);
      run({ type: 'path', tiles, path: p }, `path ${x0},${y0} to ${x1},${y1}`);
    },
    fence: (x, y, bw, bh, b) => {
      const edges: number[] = [];
      for (let i = x; i < x + bw; i++) edges.push(hEdge(w, i, y), hEdge(w, i, y + bh));
      for (let j = y; j < y + bh; j++) edges.push(vEdge(w, x, j), vEdge(w, x + bw, j));
      run({ type: 'barrier', edges, barrier: b }, `fence ${b} at ${x},${y}`);
    },
    prop: (p, x, y, rot) => {
      const o = run({ type: 'prop', items: [{ def: p, x, y }] }, `${p} at ${x},${y}`), made = c.state.props[c.state.props.length - 1];
      if (rot !== undefined && o.ok && made) { made.rot = -rot * Math.PI / 2; made.scale = 1; }
    },
    row: (p, x0, y0, x1, y1, keep = 1) => {
      const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0), n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let k = 0; k <= n; k++) { const x = x0 + dx * k, y = y0 + dy * k; if (hash2(x, y, c.state.seed + 431) < keep) kit.prop(p, x + 0.5, y + 0.5, dy ? 1 : 0); }
    },
    /** Sows what fits. Tiles that are taken, paved or under water are left alone, which is the point of scattering. */
    scatter: (x, y, bw, bh, p, perTile, where) => {
      if (!p.length) return;
      const items: { def: typeof p[number]; x: number; y: number }[] = [];
      for (const t of box(x, y, bw, bh)) {
        const i = t % w.w, j = Math.floor(t / w.w), whole = Math.floor(perTile), n = whole + (hash2(i, j, c.state.seed + 401) < perTile - whole ? 1 : 0);
        if (where && !where(i, j)) continue;
        for (let k = 0; k < n; k++) items.push({ def: p[Math.floor(hash2(i * 7 + k, j, c.state.seed + 409) * p.length)], x: i + hash2(i, j * 5 + k, c.state.seed + 419), y: j + hash2(i, j * 5 + k, c.state.seed + 421) });
      }
      if (items.length) c.apply({ type: 'prop', items });
    },
    building: (b, x, y, rot = 0) => { const o = run({ type: 'building', def: b, x, y, rot }, `${b} at ${x},${y}`); if (o.ok && o.reason && BUILDINGS[b].needsPath) tell(`${b} at ${x},${y}`, o.reason); },
    animals: (species, x, y, males, females) => {
      const ex = c.d.byId.exhibit(c.d.exhibitAt[idx(w, clamp(Math.floor(x), 0, w.w - 1), clamp(Math.floor(y), 0, w.h - 1))]), def = SPECIES[species];
      if (!ex || !def) { tell(`${species} at ${x},${y}`, 'no closed exhibit there'); return; }
      // Nearest free tiles first, one animal to a tile while there is room.
      const free = ex.tiles.filter(t => { const b = c.d.byId.building(c.d.buildingAt[t]); return !b || BUILDINGS[b.def].role === 'enrich'; });
      const spots = (free.length ? free : ex.tiles).map(t => ({ x: (t % w.w) + 0.5, y: Math.floor(t / w.w) + 0.5 })).sort((a, b) => (a.x - x) ** 2 + (a.y - y) ** 2 - (b.x - x) ** 2 - (b.y - y) ** 2 || a.y - b.y || a.x - b.x);
      for (let i = 0; i < males + females; i++) {
        const p = spots[(i * 2) % spots.length], a = spawnAnimal(c, species, i < males ? 'm' : 'f', p.x, p.y, { ageYears: def.maturity * (1.3 + 0.35 * (i % 4)) });
        a.exhibit = ex.id; a.escaped = false;
      }
      if (ex.tank && def.salinity) ex.salinity = def.salinity;
      judge(c, ex); nameAfterResidents(c, ex);
    },
    staff: (role, x, y) => { hireStaff(c, role, x + 0.5, y + 0.5); },
  };
  return kit;
}
