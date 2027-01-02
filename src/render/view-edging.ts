// Stone, logs, flowers, hedges and rope along the sides of paths. Each open side of a tile is measured along the line the
// kerb is drawn on and filled with pieces half a tile long, stretched a little so that they fit, and turned to follow it.
import * as THREE from 'three';
import type { EdgingId, Sim, World } from '../core/types.ts';
import { PATH_IDS } from '../content/ids.ts';
import { EDGING_IDS } from '../content/edgings.ts';
import { groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { PIER_RAIL, ASIDE, GROWS, KINDS, LAP, PIECE } from './models-edging.ts';
import { Pool, type Culler, type Slot } from './view-batch.ts';
import type { Flow } from './view-flow.ts';
import type { Ground } from './view-ground.ts';
import { edgingShape, type Stuff } from './view-objects.ts';
import { PATH_RISE, WATER_ID } from './view-relief.ts';
import { monthFloat, packState, plantSeason, type Season } from './view-shade.ts';

export interface Run { x: number; y: number; z: number; dx: number; dy: number; dz: number; nx: number; nz: number }
/** Where the pieces along one side of a tile go: the middle of each, half its length along it, and the way to the path. */
export function pieces(flow: Flow, x: number, y: number, side: number, aside: number, height: (x: number, y: number) => number): Run[] {
  const line = flow.kerb(x, y, side).map(([px, py, nx, ny]): [number, number] => [px - nx * aside, py - ny * aside]); if (line.length < 2) return [];
  const far = [0]; for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const all = far[far.length - 1]; if (all < 0.06) return []; const n = Math.max(1, Math.round(all / PIECE)), out: Run[] = [];
  const at = (d: number): [number, number] => { let i = 1; while (i < line.length - 1 && far[i] < d) i++; const f = Math.min(1, (d - far[i - 1]) / (far[i] - far[i - 1] || 1)); return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * f, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * f]; };
  for (let k = 0; k < n; k++) {
    // Laid from the far end back, which puts the path on the side a model has it on.
    const b = at((all * k) / n), a = at((all * (k + 1)) / n), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 1e-4) continue;
    const ya = height(a[0], a[1]), yb = height(b[0], b[1]); out.push({ x: (a[0] + b[0]) / 2, y: (ya + yb) / 2, z: (a[1] + b[1]) / 2, dx: dx / 2, dy: (yb - ya) / 2, dz: dz / 2, nx: -dz / l, nz: dx / l });
  }
  return out;
}

const M = new THREE.Matrix4();
/** Every piece of the border of one tile: which of its kinds, where it goes, and how light it is. The matrix is used again for the next one. */
export function eachPiece(w: World, flow: Flow, t: number, id: EdgingId, put: (kind: number, m: THREE.Matrix4, light: number) => void, on: (t: number) => EdgingId | undefined = (i) => EDGING_IDS[(w.edging?.[i] ?? 0) - 1]): void {
  const x = t % w.w, y = (t / w.w) | 0, linked = id === 'rope' || id === 'flags' || id==='lacquer';
  const raised = linked || id === 'lanterns', up = raised ? PATH_RISE : 0;
  for (let side = 0; side < 4; side++) {
    // Nothing grows in the water beside a boardwalk, and logs and stones would sink.
    const bx = x + [-1, 0, 1, 0][side], by = y + [0, 1, 0, -1][side]; if (!raised && (WATER_ID[w.terrain[t]] || (bx >= 0 && by >= 0 && bx < w.w && by < w.h && WATER_ID[w.terrain[by * w.w + bx]]))) continue;
    // Every length of rope brings the post at its far end. The first one of a run needs one at the near end too.
    const was = linked ? flow.before(x, y, side) : 0, first = linked && (on(was >> 2) !== id || !flow.kerb((was >> 2) % w.w, ((was >> 2) / w.w) | 0, was & 3).length);
    pieces(flow, x, y, side, ASIDE[id], (px, py) => groundY(w, px, py) + up).forEach((r, k) => {
      const s = (2 / PIECE) * LAP[id]; M.set(r.dx * s, 0, r.nx, r.x, r.dy * s, 1, 0, r.y, r.dz * s, 0, r.nz, r.z, 0, 0, 0, 1); const light = 0.93 + hash2(t, side * 8 + k, 91) * 0.14;
      put(linked ? 0 : id === 'lanterns' ? Math.min(1,k) : Math.floor(hash2(t, side * 8 + k, 92) * KINDS[id]), M, light); if (first && !k) put(1, M, light);
    });
  }
}

const boardwalk=PATH_IDS.indexOf('boardwalk')+1;
export function pierRail(w:World,t:number){
  return w.path[t]===boardwalk&&!!WATER_ID[w.terrain[t]]&&!w.edging?.[t];
}
export class Edgings {
  readonly lights: {x:number; y:number; z:number}[] = [];
  private readonly pools = new Map<string, Pool>();
  private drawn: { flow: Flow | undefined; laid: Uint8Array|undefined; terrain:number; edit: number; season: Season } | null = null;
  constructor(private scene: THREE.Object3D, private stuff: Stuff, private ground: Ground) {}
  private pool(id: EdgingId, kind: number, season: Season): Pool {
    const grows = GROWS.has(id), key = `${id}:${kind}:${grows ? season : ''}`; let p = this.pools.get(key);
    if (!p) this.pools.set(key, p = new Pool(this.scene, edgingShape(id, kind, season), { material: grows ? this.stuff.plant : this.stuff.solid, depth: grows ? this.stuff.plantDepth : this.stuff.solidDepth, castTo: id === 'hedge' || id === 'rope' || id === 'lanterns' || id === 'flags' ? 1 : 0 }));
    return p;
  }
  /** Lay everything afresh when a line, a border or the season is not what it was. */
  sync(sim: Sim): void {
    const w = sim.state.world, flow = this.ground.relief.flow, had = this.drawn, now = w.edging, edit = sim.d.versions.paths,terrain=sim.d.versions.terrain;
    const season = plantSeason(monthFloat(sim.state), sim.state.climate, 0); if (had && had.flow === flow && had.terrain===terrain && had.season === season && had.laid === now && had.edit === edit) return;
    for (const p of this.pools.values()) while (p.slots.length) p.remove(p.slots[p.slots.length - 1]);
    this.lights.length = 0;
    this.drawn={flow,laid:now,edit,season,terrain};
    if(!flow)return;
    const border=(i:number)=>pierRail(w,i)?'rope':EDGING_IDS[(now?.[i]??0)-1];
    for(let t=0;t<w.path.length;t++)if(w.path[t]){
      const id=border(t);
      if(!id)continue;
      const pier=pierRail(w,t);
      eachPiece(w,flow,t,id,(kind,m,v)=>{
        if(id==='lacquer'&&!kind){
          const e=m.elements;
          this.lights.push({x:e[12]+.25*e[0],y:e[13]+.263+.25*e[1],z:e[14]+.25*e[2]});
        }
        if((id==='lanterns'||pier&&t%3===0)&&!kind){
          const e=m.elements;
          this.lights.push({x:e[12],y:e[13]+(pier?.246:.206),z:e[14]});
        }
        const slot: Slot = { pool: null, i: -1 };
        this.pool(id,pier?kind+PIER_RAIL:kind,season).add(slot, m, v, v, v, packState(100, 1));
      },border);
    }
  }
  commit(c: Culler): void { for (const p of this.pools.values()) p.commit(c); }
  dispose(): void { for (const p of this.pools.values()) p.dispose(); this.pools.clear(); }
}
