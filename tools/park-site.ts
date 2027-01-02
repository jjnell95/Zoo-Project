// Build the tour parks with the same validation as the live construction tools.
import assert from 'node:assert/strict';
import { nearestExhibit } from '../src/sim/feedings.ts';
import { BUILDINGS } from '../src/content/index.ts';
import { footprint, frontTile, idx } from '../src/core/grid.ts';
import type { BuildingId, Command, Exhibit, Rot, SetupKit, StaffRole } from '../src/core/types.ts';

type Point = [x: number, y: number];

export function parkSite(z: Pick<SetupKit,'sim'|'staff'>) {
  const s = z.sim,
    st = s.state,
    w = st.world;
  const at = (x: number, y: number) => idx(w, x, y);
  const run = (cmd: Command) => {
    const outcome = s.apply(cmd);
    if (!outcome.ok) throw Error(JSON.stringify(cmd).slice(0, 144) + ' ' + outcome.reason);
    return outcome;
  };
  const free = (x: number, y: number) => {
    const t = at(x, y);
    return !!w.owned[t] && !w.path[t] && !s.d.exhibitAt[t] && !s.d.buildingAt[t] && !s.d.propsAt.get(t)?.length;
  };
  const pick = (id: BuildingId, x: number, y: number, rot: Rot) => {
    const d = BUILDINGS[id],
      [width, depth] = footprint(d, rot);
    if (x < 2 || x + width > w.w - 2 || y < 2 || y + depth > w.h - 3) return false;
    for (let i = x; i < x + width; i++)
      for (let j = y; j < y + depth; j++) {
        if (d.onPath ? !w.path[at(i, j)] || s.d.buildingAt[at(i, j)] : !free(i, j)) return false;
      }
    const f = frontTile(d, x, y, rot);
    if (d.needsPath && !w.path[at(f.x, f.y)]) return false;
    const cmd = { type: 'building' as const, def: id, x, y, rot };
    const check = s.preview(cmd);
    if (!check.ok || (d.needsPath && check.reason)) return false;
    run(cmd);
    return true;
  };
  const near = (id: BuildingId, x: number, y: number, radius = 16, first: Rot = 0) => {
    const order = ([first, 0, 1, 2, 3] as Rot[]).filter((v, i, l) => l.indexOf(v) === i);
    for (let gap = 0; gap <= radius; gap++) {
      for (let j = -gap; j <= gap; j++)
        for (const i of gap === Math.abs(j) ? [0] : [gap - Math.abs(j), Math.abs(j) - gap]) {
          for (const rot of order) if (pick(id, x + i, y + j, rot)) return st.buildings.at(-1)!;
        }
    }
    throw Error('No site for ' + [id, x, y].join(' '));
  };
  const outside = (def: BuildingId, x: number, y: number, rot: Rot) => {
    const f = frontTile(BUILDINGS[def], x, y, rot);
    return [f.x, f.y] as Point;
  };
  const hire = (role: StaffRole, [x, y]: Point, exhibits: number[] = []) => {
    z.staff(role, x, y);
    if (exhibits.length) run({ type: 'assign', staff: st.staff.at(-1)!.id, exhibits });
  };
  // Find the nearest pitch with a clear path where the talk will
  // actually be assigned to the requested habitat.
  function talk(e:Exhibit,next:number){
    const id=e.id,n=w.w;
    const rank=(p:number)=>Math.min(...e.tiles.map(t=>Math.abs(p%n-t%n)+Math.abs(Math.floor(p/n)-Math.floor(t/n))));
    const plots=Array.from(w.path,(_,t)=>t).filter(t=>free(t%n,Math.floor(t/n))&&rank(t)<7);
    const ranks=new Map(plots.map(p=>[p,rank(p)]));
    let found=false;
    for(const p of plots.sort((a,b)=>ranks.get(a)!-ranks.get(b)!||b-a)){
      for(const rot of [2,0,1,3] as const){
        const x=p%n,y=Math.floor(p/n);
        if(nearestExhibit(s,{def:'encounter',x,y,rot})===id&&pick('encounter',x,y,rot)){
          found=true;break;
        }
      }
      if(found)break;
    }
    assert(found,e.name+' needs a teaching site');
    const stage=st.buildings.at(-1)!;
    hire('educator',outside(stage.def,stage.x,stage.y,stage.rot),[id]);
    run({type:'eventDates',dates:[{building:stage.id,next}]});
  }
  return { at, run, free, pick, near, outside, hire, talk };
}
