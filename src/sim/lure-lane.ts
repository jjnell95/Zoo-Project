import { PROPS, TERRAIN } from '../content/index.ts';
import { type CourseSurface, clearLane, lanes, isCourse, MIN_COURSE, MAX_COURSE, type Course } from '../core/lure.ts';
import type { Blueprint, PrintStand } from '../core/blueprint.ts';
import type { Building, Prop, Sim } from '../core/types.ts';
import { buildStamp } from './animal-memory.ts';
import { roomTiles, standTiles, tileAt } from './blueprint.ts';
import { waterAt } from './world.ts';

type Reel=Pick<Building,'x'|'y'|'course'>;
export const BLOCKED='Leave at least four clear, dry tiles in a straight line from the reel.';

const obstacle=(p:Pick<Prop,'def'>)=>{
  const q=PROPS[p.def];
  return q.kind==='tree'||q.kind==='rock'||q.kind==='shrub'&&q.size===2;
};

/** Use the identical rules in the habitat sketch, including transparent
 * buildings that occupy more than one tile. */
export function sketchLanes(p:Blueprint,b:PrintStand){
  const home=p.rooms.map(r=>roomTiles(p,r)).find(tiles=>tiles.includes(tileAt(p,b)))??[];
  const dry=new Set(home.filter(t=>!p.soil[t]||!TERRAIN[p.soil[t]!].water));
  for(const q of p.stands)for(const t of standTiles(p,q))dry.delete(t);
  for(const q of p.plants)if(obstacle(q))dry.delete(tileAt(p,q));
  const wall=new Set(p.fence.map(([edge])=>edge));
  return lanes({w:p.w,h:p.h,rise:p.rise,dry:t=>dry.has(t),wall:e=>wall.has(e)},b);
}

function land(s:Sim,b:Reel):CourseSurface{
  const w=s.state.world,d=s.d,id=d.exhibitAt[tileAt(w,b)];
  return {w:w.w,h:w.h,rise:w.heights,wall:e=>!!w.barrier[e],
    dry:t=>!!id&&d.exhibitAt[t]===id&&!waterAt(w,t)&&!d.buildingAt[t]&&!d.propsAt.get(t)?.some(obstacle)};
}
export const liveLanes=(s:Sim,b:Building)=>lanes(land(s,b),b);

const routes=new WeakMap<Building,{stamp:number;plan:Course|undefined;from:Course|undefined}>();
/** A closed or removed reel cannot be used. Check these separately from
 * the terrain cache, as a player can close a building without rebuilding. */
export function courseFor(s:Sim,b:Building){
  if(b.def!=='lure_reel')return;
  const stamp=buildStamp(s),was=routes.get(b);
  if(was&&was.stamp===stamp&&was.plan===b.course)return was.from;
  const m=land(s,b);
  const from=b.course?(clearLane(m,b,b.course)?b.course:undefined):lanes(m,b).automatic();
  routes.set(b,{stamp,plan:b.course,from});
  return from;
}

/** Both the chosen direction and the animal's width matter when filling
 * the rest of an enclosure with trees. Include corner cut-throughs. */
export function reserveCourse(s:Sim,b:Building,tiles:Set<number>){
  const d=courseFor(s,b);
  if(d)clearLane(land(s,b),b,d,tiles);
}

export function courseProblem(d:Course){
  if(!Array.isArray(d)||d.length!==2||!d.every(Number.isInteger))return 'Choose a starting tile.';
  if(!isCourse(d))return 'Choose a start between '+MIN_COURSE+' and '+MAX_COURSE+' tiles from the reel.';
  return 'The lane is blocked. Avoid fences, water, steep hills, rocks and trees.';
}
