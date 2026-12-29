// Expeditions are still possible at an unstaffed lab. A paleontologist
// prepares one set of samples per trip, then makes observations on site.
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { dist, frontTile, inside, tx, ty } from '../core/grid.ts';
import { TICKS_PER_MONTH, type Building, type Exhibit, type Sim, type Staff } from '../core/types.ts';
import { exhibitSpecies } from './adoption.ts';
import { doorTile, sightThrough, viewSpotInfo, worth } from './paths.ts';
import { standable } from './staff-nav.ts';

export function prehistoricSite(s:Sim,e:Exhibit){
  return exhibitSpecies(e,s.d.animalsIn(e.id)).some(id=>SPECIES[id].group==='prehistoric');
}

export function labBench(s:Sim,b:Building){
  if(!b.open||b.def!=='paleo_lab')return -1;
  const door=doorTile(s,b);
  if(door>=0)return door;
  const f=frontTile(BUILDINGS[b.def],b.x,b.y,b.rot),w=s.state.world;
  if(!inside(w,f.x,f.y))return -1;
  const t=f.x+f.y*w.w;
  return !s.d.exhibitAt[t]&&standable(s,t,0)===t?t:-1;
}

export function fieldSubject(s:Sim,e:Exhibit,tile:number) {
  const w=s.state.world,x=tx(w,tile)+.5,y=ty(w,tile)+.5;
  // Use a real line of sight, even when a dinosaur is taller than
  // a guest. A blind or a raised deck may lend a better vantage.
  const place=viewSpotInfo(s,e.id).find(v=>v.tile===tile);
  if(!place||worth(s,place)<=0)return;
  let best=-Infinity,subject;
  for(const a of s.d.animalsIn(e.id)){
    if(SPECIES[a.species].group!=='prehistoric'||a.act==='hide')continue;
    const d=dist(x,y,a.x,a.y);
    if(d>13)continue;
    const view=sightThrough(s,x,y,a.x,a.y,place.via?.74:.24);
    if(view<.04)continue;
    const value=view*3-d*.48+(a.id!==e.fieldNote?.animal?1.4:0)+(!['walk','idle','sleep'].includes(a.act)?2:0);
    if(value>best){best=value;subject=a;}
  }
  return subject;
}

export function fieldSpot(s:Sim,e:Exhibit){
  if(e.fieldNote&&s.state.tick<e.fieldNote.tick+TICKS_PER_MONTH*.7)return;
  return viewSpotInfo(s,e.id).find(v=>fieldSubject(s,e,v.tile));
}

export function study(s:Sim,p:Staff){
  const {tile,type,id}=p.task;
  if(p.role!=='paleontologist')return false;
  if(type==='prepare'){
    const expedition=s.state.expeditions.find(x=>x.id===id);
    if(!expedition||expedition.preparedBy||!s.state.buildings.some(b=>labBench(s,b)===tile))return false;
    expedition.preparedBy=p.name;
    return true;
  }
  const e=s.d.byId.exhibit(id);
  const kept=p.assigned.some(k=>{const q=s.d.byId.exhibit(k);return !!q&&prehistoricSite(s,q);});
  if(!e||kept&&!p.assigned.includes(id))return false;
  const a=fieldSubject(s,e,tile);
  if(!a)return false;
  e.fieldNote={tick:s.state.tick,author:p.name,animal:a.id,species:a.species,name:a.name,act:a.act};
  return true;
}

export function published(s:Sim,e:Exhibit){
  return !!e.fieldNote&&e.fieldNote.tick<=s.state.tick&&s.state.tick-e.fieldNote.tick<TICKS_PER_MONTH;
}
