import { homeSpecies } from './coastal.ts';
import type { Animal, Building, BuildingId, Sim } from '../core/types.ts';
import { footprint } from '../core/grid.ts';
import { isPost } from '../core/treetops.ts';
import { SPECIES, BUILDINGS } from '../content/index.ts';
import { approaches, bodyFor, HIDE_BELOW, hungry, setOut } from './animal-mind.ts';
import { fits, maskFor, standable, straight, tileAt, walkTo } from './animal-nav.ts';
import { prepareRun, reserveReel } from './lure-run.ts';
import { likedToys } from './suitability.ts';

/** An invitation is for a single item on land. The aerial routes, spring
 * and tank have their own group activities and rules about free seats. */
export const canInvite = (id: BuildingId) => !!BUILDINGS[id].enrich && !isPost(id)
  && BUILDINGS[id].place!=='tank' && id!=='hot_spring';

export function enjoys(a: Animal, b: Building) {
  return canInvite(b.def) && homeSpecies(a.species,false).water!=='aquatic' && likedToys(a.species).includes(b.def);
}

/** Leave animals free to finish important activities. This is an offer,
 * never a command to wake a sleeper or an alternative to a proper meal. */
export function leaveAlone(s:Sim,a:Animal,swim=false) {
  if(a.sick || a.sedated>s.state.tick || a.health<45)return `${a.name} needs care first.`;
  if(a.act==='sleep' || a.energy<26 || a.plan==='shelter')return `Let ${a.name} rest first.`;
  if(a.act==='eat' || a.plan==='feed' || hungry(s,a))return `Let ${a.name} eat first.`;
  if(a.composure<HIDE_BELOW || a.act==='hide' || a.plan==='leave' || a.plan==='retreat')
    return `Give ${a.name} time to settle.`;
  if(a.plan==='toy'||a.plan==='current'||a.invitedTo||a.gather||a.brood||a.raft||a.station)return `${a.name} already has an activity.`;
  if(a.act==='roar'&&a.species==='sumatran_tiger')return `Let ${a.name} finish roaring.`;
  if(a.aloft || a.flight || (a.z>.1&&!(swim&&s.d.byId.exhibit(a.exhibit)?.tank)) || !(swim&&a.act==='swim')&&!['idle','walk','groom','play','sit','run'].includes(a.act) ||
    a.familyWith||a.displayWith||a.groomWith||a.plan==='chorus'||a.plan==='dig'||a.plan==='launch'||a.plan==='dive'||
    a.plan==='drink' || a.plan==='bank' || a.plan==='chase' || a.plan==='court' || a.plan==='bolt' || a.plan==='perch' || a.plan==='branch')
    return `${a.name} is busy. Try again in a moment.`;
}

export function invitation(s: Sim, id: number, building: number) {
  const a=s.d.byId.animal(id),b=s.d.byId.building(building);
  if(!a || !b || !canInvite(b.def))return 'Choose an animal and an enrichment item.';
  const w=s.state.world, home=s.d.byId.exhibit(a.exhibit);
  if(!home || home.tank || a.escaped || s.d.exhibitAt[b.y*w.w+b.x]!==a.exhibit)
    return 'Choose an enrichment item in the same exhibit.';
  if(!b.open || b.condition<=0)return 'This item needs attention before the animals can use it.';
  if(!enjoys(a,b))return `${a.name} prefers other kinds of enrichment.`;
  const reason=leaveAlone(s,a);
  if(reason)return reason;
  const peers=s.d.animalsIn(a.exhibit);
  if(peers.some(q=>q!==a && q.plan==='toy' && (q.invitedTo===b.id ||
    (q.act==='enrich' && s.d.buildingAt[tileAt(s,q.tx,q.ty)]===b.id))))return 'Another animal is using this. Wait for a turn.';

  if(b.def==='lure_reel'){
    const start=prepareRun(s,a,b);
    if(typeof start==='string')return start;
    return ()=>{
      if(setOut(s,a,SPECIES[a.species],'toy',start.x,start.y))reserveReel(a,b,start.course);
    };
  }

  // Walk up to a clear side. Compare actual route lengths so a feeder
  // behind a rail can be reached from the other side, never through it.
  const sp=homeSpecies(a.species,false),body=bodyFor(s,a),mask=maskFor(sp,false);
  const from=tileAt(s,a.x,a.y),[width,depth]=footprint(BUILDINGS[b.def],b.rot);
  const x=b.x+width/2,y=b.y+depth/2;
  const enter=b.def==='hide_box'||b.def==='mud_wallow'||b.def==='climbing_frame';
  const options=enter ? [{x,y}] : approaches(s,a,sp,b);
  let best=Infinity, spot:{x:number;y:number}|undefined;
  for(const p of options){
    const t=tileAt(s,p.x,p.y);
    if((!enter && !standable(s,t,mask)) || !straight(s,p.x,p.y,x,y,0,0))continue;
    const steps=walkTo(s,from,t,mask);
    if(!Number.isFinite(steps))continue;
    const space=fits(s,p.x,p.y,Math.atan2(y-p.y,x-p.x),body);
    const crowded=peers.some(q=>q!==a && Math.hypot(p.x-q.x,p.y-q.y)<body.half+.5);
    const cost=steps+.5*Math.hypot(a.x-p.x,a.y-p.y)+(space?0:6)+(crowded?5:0);
    if(cost<best){spot=p;best=cost;}
  }
  if(!spot)return `Leave a clear route to this item for ${a.name}.`;
  const {x:tx,y:ty}=spot;
  return ()=>{
    if(setOut(s,a,sp,'toy',tx,ty))a.invitedTo=b.id;
  };
}
