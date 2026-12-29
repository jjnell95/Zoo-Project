// A read-only snapshot for the live map. This lets a desk follow the zoo
// without issuing orders or changing the simulation's random sequence.
import type { Ref, Sim } from '../core/types.ts';
import { edgeMid } from '../core/grid.ts';
import { BUILDINGS } from '../content/index.ts';
import { gaps } from './ruins.ts';
import { dueRepairs } from './staff-jobs.ts';
import { parkCheck } from './park-office.ts';

export interface AlertSite {
  key: string;
  text: string;
  x: number; y: number;
  ref?: Ref;
}

/** Follow each incident, not just the total. If a second animal needs
 * help as the first recovers, the new call still deserves a pause. */
export function emergencies(s: Sim): AlertSite[] {
  const sites: AlertSite[] = [];
  for (const a of s.state.animals) {
    const reason = !a.exhibit && a.escaped ? 'loose' : a.sick && a.health < 35 ? 'very ill'
      : a.hunger < 10 && a.exhibit ? 'extremely hungry' : '';
    if (reason) sites.push({ key: reason + a.id, x: a.x, y: a.y, text: a.name + ' is ' + reason + '.',
      ref: { type: 'animal', id: a.id } });
  }
  for (const f of gaps(s)) sites.push({ key: 'gap' + f.edge, text: 'A fence has fallen.',
    ...edgeMid(s.state.world, f.edge) });
  return sites;
}

/** Existing calls are acknowledged when the player enters or resumes.
 * Clear them individually so a later recurrence is treated as new. */
export function watchEmergencies(s: Sim) {
  let previous = new Set(emergencies(s).map(q => q.key));
  return () => {
    const active = emergencies(s), fresh = active.find(q => !previous.has(q.key));
    previous = new Set(active.map(q => q.key));
    return { active, fresh };
  };
}

export function mapWork(s: Sim) {
  const st = s.state, w = st.world, check = parkCheck(s);
  const spills: number[] = [], full: number[] = [];
  for (let i = 0; i < w.litter.length; i++) if (w.litter[i] && w.path[i]) spills.push(i);
  for (const b of st.buildings) if (BUILDINGS[b.def].role === 'bin' && b.litterLoad >= 100)
    full.push(b.y * w.w + b.x);
  const crew = st.staff.filter(p => p.role === 'keeper' || p.role === 'aquarist' || p.role === 'vet');
  const maintenance = st.staff.filter(p => p.role === 'groundskeeper');
  const sick = st.animals.filter(a => a.sick);
  const dirty = st.exhibits.filter(e => e.dirt >= 45 && s.d.animalsIn(e.id).length);
  return { check, spills, full, repairs: dueRepairs(s), gaps: gaps(s).map(f => edgeMid(w, f.edge)), crew,
    maintenance, sick, dirty };
}
