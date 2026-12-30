// The exhibit designer and the mix brush share these keep-open tiles.
// Reserve routes on demand. Never mutate an enclosure to try out a brush.
import type {Exhibit,Sim} from '../core/types.ts';
import {edgeTiles,inside} from '../core/grid.ts';
import {BUILDINGS,PROPS,TERRAIN_IDS} from '../content/index.ts';
import {groundDancer,displayGround} from '../core/display-ground.ts';
import {birdWalkAt} from '../core/aviary.ts';
import {galleryAt} from '../core/gallery.ts';
import {wallsOf} from './animal-nav.ts';
import {tileOf} from './derive.ts';
import {reserveCourse} from './lure-lane.ts';
import {gateTiles,groundRoute} from './staff-nav.ts';
import {treetops} from './treetops.ts';
import {waterAt} from './world.ts';

export function gardenAccess(s:Sim){
  const w=s.state.world,rooms=new Map<number,Map<number,string>>();
  const pass=new Map<number,string>();
  for(const p of s.state.staff){
    if(p.task.type==='none'||p.task.type==='patrol')continue;
    for(const t of p.path)pass.set(t,'A staff member is using this route.');
    pass.set(p.task.tile,'Leave space for the staff task here.');
  }
  const gates=new Map<number,string>();
  for(const e of s.state.exhibits)if(e.gate>=0)for(const t of edgeTiles(w,e.gate))gates.set(t,'Keep the service gate clear.');
  function protect(e:Exhibit){
    const keep=new Map<number,string>(),fixtures=new Set<number>(),{in:entry}=gateTiles(s,e);
    const target=e.feedingSpot??e.foodAt;
    if(!e.tank&&entry>=0&&target>=0&&s.d.exhibitAt[target]===e.id){
      const route=groundRoute(s,entry,target,false);
      if(route)for(const t of route)keep.set(t,'Keep the feeding route clear.');
    }
    keep.set(e.foodAt,'Leave the feeding place open.');
    if(e.feedingSpot!=null)keep.set(e.feedingSpot,'Leave the feeding place open.');
    for(const id of new Set(e.tiles.map(t=>s.d.buildingAt[t]))){
      const b=id&&s.d.byId.building(id);
      if(!b)continue;
      if(b.def==='lure_reel')reserveCourse(s,b,fixtures);
      if(BUILDINGS[b.def].shelter){
        for(const edge of wallsOf(w,b).front)for(const t of edgeTiles(w,edge))fixtures.add(t);
        if(e.tank){
          const back={...b,rot:((b.rot+2)%4) as typeof b.rot};
          for(const edge of wallsOf(w,back).front)for(const t of edgeTiles(w,edge))fixtures.add(t);
        }
      }
    }
    for(const t of fixtures)keep.set(t,'Keep the entrance or chase lane clear.');
    if(s.d.animalsIn(e.id).some(a=>groundDancer(a.species))||e.intended&&groundDancer(e.intended)){
      const dry=new Set(e.tiles.filter(t=>!waterAt(w,t)&&!s.d.buildingAt[t]&&
        !s.d.propsAt.get(t)?.some(p=>PROPS[p.def].kind==='rock'||PROPS[p.def].height*p.scale>.32)));
      for(const t of displayGround(w.w,new Set(e.tiles),dry))keep.set(t,'Leave room for the courtship display.');
    }
    // A whole tile may yield four quarter-tile positions in planProps.
    // Include each tile that could reach the rope's arm/rock clearance.
    const net=treetops(s);
    for(const {a,b,len} of net.ropes){
      if(a.exhibit!==e.id)continue;
      for(let y=Math.floor(Math.min(a.y,b.y))-1;y<=Math.floor(Math.max(a.y,b.y))+1;y++){
        for(let x=Math.floor(Math.min(a.x,b.x))-1;x<=Math.floor(Math.max(a.x,b.x))+1;x++){
          if(!inside(w,x,y))continue;
          const dx=b.x-a.x,dy=b.y-a.y;
          const f=Math.min(1,Math.max(0,((x+.5-a.x)*dx+(y+.5-a.y)*dy)/(len*len)));
          if(Math.hypot(x+.5-a.x-f*dx,y+.5-a.y-f*dy)<1.24)
            keep.set(x+y*w.w,'Leave the climbing rope clear.');
        }
      }
    }
    for(const post of net.stops.values()){
      if(post.exhibit!==e.id)continue;
      const center=tileOf(w,post);
      for(const t of [center,center-1,center+1,center-w.w,center+w.w])
        if(Math.abs(t%w.w-center%w.w)<=1)keep.set(t,'Leave room to climb up.');
    }
    rooms.set(e.id,keep);return keep;
  }
  return (t:number)=>{
    const gate=gates.get(t)??pass.get(t);
    if(gate)return gate;
    const id=s.d.exhibitAt[t],e=id?s.d.byId.exhibit(id):undefined;
    if(!e)return;
    if(birdWalkAt(s,t))return 'Keep the walk-through aviary clear.';
    if(galleryAt(s,t))return 'Keep the aquarium passage clear.';
    if(!e.tank&&['game_trail','wallow','fresh_ford','salt_shelf'].includes(TERRAIN_IDS[w.terrain[t]]))
      return 'Leave this habitat feature clear.';
    return (rooms.get(id)??protect(e)).get(t);
  };
}
