import { clamCorners, shapePool, recommendedPool, type Pool } from './pools.ts';
import { homeSpecies } from './coastal.ts';
// Rework one existing enclosure in a temporary drawing. It uses ordinary
// terrain commands, so applying many strokes costs and undoes as one edit.
import type { Command, Exhibit, Sim, SpeciesId, TerrainId, World } from '../core/types.ts';
import { DIRS, edgeTiles, flat, tileEdges } from '../core/grid.ts';
import { growsOn } from '../core/roots.ts';
import { PROPS, SPECIES, TERRAIN, TERRAIN_IDS, soilType, waterDepth } from '../content/index.ts';
import { hash2 } from '../core/rng.ts';
import { standable, HARD, ROCK, DEN } from './animal-nav.ts';
import { exhibitSpecies } from './adoption.ts';
import { sharedTerrain } from './community.ts';
import { tileOf } from './derive.ts';
import { mixGoals } from './ground-plan.ts';
import { assess } from './preview-care.ts';
import { terrainIndex, waterAt } from './world.ts';

const DRY=1,FRESH=2,SALT=4;
const flag=TERRAIN_IDS.map(id=>TERRAIN[id].water==='salt'?SALT:TERRAIN[id].water?FRESH:DRY);

export function exhibitDrawing(s:Sim,e:Exhibit){
  const world=s.state.world;
  let x=world.w,y=world.h,right=0,bottom=0;
  for(const t of e.tiles){
    const u=t%world.w,v=Math.floor(t/world.w);
    x=Math.min(x,u);y=Math.min(y,v);right=Math.max(right,u);bottom=Math.max(bottom,v);
  }
  const w=right-x+1,h=bottom-y+1;
  const index=(t:number)=>t%world.w-x+(Math.floor(t/world.w)-y)*w;
  const at=(i:number)=>x+i%w+(y+Math.floor(i/w))*world.w;
  const base=new Uint8Array(w*h);
  for(const t of e.tiles)base[index(t)]=world.terrain[t]+1;
  return {x,y,w,h,index,at,base};
}

export function exhibitGround(s:Sim,e:Exhibit){
  const world=s.state.world;
  const {x,y,w,h,index,at,base}=exhibitDrawing(s,e);
  const permitted=new Uint8Array(w*h),walkable=new Uint8Array(w*h);
  const d={w,h,tiles:new Uint8Array(w*h)};
  const occupied=new Set<number>();
  for(const list of [s.state.staff,s.state.guests,s.state.animals])
    for(const a of list)occupied.add(tileOf(world,a));
  const gates=new Set(e.gate<0?[]:edgeTiles(world,e.gate));
  const anchors:number[]=[],clams:{i:number;x:number;y:number}[]=[];
  const herd=s.d.animalsIn(e.id),species=exhibitSpecies(e,herd);
  const needsLand=!e.tank&&(!species.length||species.some(id=>SPECIES[id].water!=='swim'));
  for(const t of e.tiles){
    const i=index(t),old=world.terrain[t],type=flag[old];
    walkable[i]=+standable(s,t,HARD|ROCK|DEN);
    if((gates.has(t)||e.foodAt===t||occupied.has(t))&&type===DRY&&walkable[i])anchors.push(i);
    if(!world.owned[t]||world.path[t])continue;
    let allowed=DRY;
    if(!e.tank&&!s.d.buildingAt[t]&&!gates.has(t)&&e.foodAt!==t&&flat(world,t%world.w,Math.floor(t/world.w)))
      allowed|=FRESH|SALT;
    // The floor of a tank is always submerged, irrespective of soil.
    if(!e.tank){
      if(occupied.has(t))allowed&=type;
      for(const p of s.d.propsAt.get(t)??[]){
        const def=PROPS[p.def];
        if(p.def==='clam_bed')clams.push({i,x:p.x%1,y:p.y%1});
        if(!growsOn(def,null))allowed&=~DRY;
        if(!growsOn(def,'fresh'))allowed&=~FRESH;
        if(!growsOn(def,'salt'))allowed&=~SALT;
      }
    }
    permitted[i]=allowed;
  }
  const allow=(i:number,value:number)=>!!base[i]&&(!value||value===base[i]||!!(permitted[i]&flag[value-1]));
  const ideal=species.length?sharedTerrain(species.map(id=>homeSpecies(id,e.tank)),e.tiles.length):{};
  const goals=(w:World)=>species.length?mixGoals(w,e,ideal,species):[];
  function worldFor(tiles:Uint8Array){
    const terrain=world.terrain.slice();
    for(const t of e.tiles)if(tiles[index(t)])terrain[t]=tiles[index(t)]-1;
    return {...world,terrain};
  }
  // Only a lost route matters. A pre-existing island shouldn't prevent a
  // keeper from improving the rest of the exhibit, even one stroke at a time.
  function components(map:World,previous?:Int32Array){
    const groups=new Int32Array(w*h);
    for(const start of anchors){
      if(groups[start])continue;
      const q=[start];groups[start]=start+1;
      for(let step=0;step<q.length;step++){
        const i=q[step],t=at(i),edges=tileEdges(map,t%map.w,Math.floor(t/map.w));
        for(let k=0;k<4;k++){
          const [dx,dy]=DIRS[k],nx=i%w+dx,next=i+dx+dy*w;
          if(nx<0||nx>=w||!walkable[next]||groups[next]||map.barrier[edges[k]]||waterAt(map,at(next)))continue;
          if(previous)previous[next]=i;
          groups[next]=start+1;q.push(next);
        }
      }
    }
    return groups;
  }
  const start=needsLand&&anchors.length>1?components(world):undefined;
  function blocked(map:World){
    if(!e.tank&&!e.tiles.some(t=>!waterAt(map,t)&&walkable[index(t)]))return 'Leave a clear, dry bank for the animals.';
    if(start){
      const end=components(map);
      if(anchors.some(i=>end[i]!==end[start[i]-1]))
        return 'The new pond cuts off a land route. Leave a dry crossing.';
    }
    return '';
  }
  /** Every proposal starts from the same pre-edit map. If a new
   * waterway cuts off an occupied bank, reserve the shortest existing
   * walks between the gate, the feeding spot and the residents. */
  function pool(profile:Pool,share:number,source:Uint8Array=d.tiles){
    const pref=recommendedPool(ideal);
    const tiles=base.map((v,i)=>source[i]||v);
    const locked=source.slice();
    // Save an existing dive lane with the clam bed. A prior brush
    // stroke still takes precedence over the automatic shoreline.
    for(const {i,x,y} of clams){
      const swim=(j:number)=>!!tiles[j]&&flag[tiles[j]-1]===SALT&&waterDepth(TERRAIN_IDS[tiles[j]-1])>.26;
      const corners=clamCorners(i,w,x,y),square=corners.find(q=>q.every(swim));
      const keep=square??corners.flatMap(q=>q.slice(0,3)).filter(swim);
      for(const j of keep)locked[j]=1;
    }
    const trial=()=>{
      const shape=shapePool({w,h,tiles},profile,share,{allow,dry:pref.dry,locked});
      const strokes=shape.tiles.map((v,i)=>v===base[i]?source[i]:v);
      return {...shape,strokes};
    };
    let proposal=trial();
    if(start&&blocked(worldFor(proposal.strokes))){
      const previous=new Int32Array(base.length).fill(-1);
      components(world,previous);
      for(const from of anchors){
        let i=from;
        while(i>=0){locked[i]=1;i=previous[i];}
      }
      proposal=trial();
    }
    return proposal;
  }
  const before=assess(s,e);
  function review(tiles=d.tiles){
    const world=worldFor(tiles);
    const preview:Sim=Object.assign(Object.create(s),{state:{...s.state,world},d:{...s.d}});
    const after=assess(preview,e);
    const changes=Array.from(before,([id,fit])=>({id,before:fit,after:after.get(id)!}));
    const cmd:Extract<Command,{type:'terrain'}>&{soils:TerrainId[]}={type:'terrain',terrain:'lawn',tiles:[],soils:[]};
    let reason='';
    for(const t of e.tiles){
      const i=index(t);
      if(!tiles[i]||base[i]===tiles[i])continue;
      if(!allow(i,tiles[i]))reason='Erase the stroke on protected ground.';
      cmd.tiles.push(t);cmd.soils.push(TERRAIN_IDS[tiles[i]-1]);
    }
    if(cmd.tiles.length)cmd.terrain=cmd.soils[0];
    const quote=cmd.tiles.length?s.preview(cmd):undefined;
    if(!reason&&cmd.tiles.length)reason=blocked(world);
    if(!reason&&quote&&!quote.ok)reason=quote.reason??'This terrain change is unavailable.';
    return {cmd,changes,goals:goals(world),reason,cost:quote?.cost??0,ok:!!quote?.ok&&!reason};
  }

  /** Patch only surplus soils. Extend a patch that already exists or
   * seed a new one away from the gate, then work outwards from its rim. */
  function suggest(source=d.tiles){
    const tiles=source.slice(),plan=goals(worldFor(source));
    const surplus=new Map(plan.map(g=>[g.id,g.have-g.want]));
    const use=(i:number)=>soilType(TERRAIN_IDS[(tiles[i]||base[i])-1]);
    const missing=plan.filter(g=>g.want>g.have).sort((a,b)=>
      Number(!!TERRAIN[b.id].water)-Number(!!TERRAIN[a.id].water)||(a.want-a.have)-(b.want-b.have));
    for(const {id,want,have} of missing){
      const value=terrainIndex(id)+1,seen=new Uint8Array(tiles.length);
      const q:number[]=[],candidates:number[]=[];
      for(const t of e.tiles){
        const i=index(t),old=use(i);
        if(old===id){seen[i]=1;q.push(i);}
        else if(allow(i,value)&&surplus.get(old)!>0)candidates.push(i);
      }
      const x0=w*(TERRAIN[id].water?.54:.2+.6*hash2(e.id,value,47));
      const y0=h*(TERRAIN[id].water?.48:.2+.6*hash2(e.id,value,49));
      const rank=(i:number)=>(i%w-x0)**2+(Math.floor(i/w)-y0)**2;
      candidates.sort((a,b)=>rank(a)-rank(b)||a-b);
      let left=want-have,seed=0;
      for(let step=0;left>0;step++){
        if(step===q.length){
          while(seed<candidates.length&&seen[candidates[seed]])seed++;
          if(seed===candidates.length)break;
          const first=candidates[seed++];q.push(first);seen[first]=1;
        }
        const i=q[step],old=use(i);
        if(old!==id){
          const extra=surplus.get(old)??0;
          if(!extra||extra<0||!allow(i,value))continue;
          surplus.set(old,extra-1);
          tiles[i]=base[i]===value?0:value;left--;
        }
        for(const [dx,dy] of DIRS){
          const j=i+dx+dy*w;
          if(i%w+dx<0||i%w+dx>=w||!base[j]||seen[j])continue;
          seen[j]=1;q.push(j);
        }
      }
    }
    if(blocked(worldFor(tiles))){
      for(let i=0;i<tiles.length;i++)if(tiles[i]&&flag[tiles[i]-1]!==DRY)tiles[i]=source[i];
    }
    return tiles;
  }
  return {x,y,w,h,at,index,d,base,species,herd,allow,review,suggest,pool,worldFor,goals,ideal};
}
