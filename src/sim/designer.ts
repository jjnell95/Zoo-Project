import { mountainField, SUMMIT } from './mountains.ts';
// Custom maps use a single generator in the survey map, new game and
// replay. Painting woods, soil or a path overrides only those tiles.
import type { NewGame } from '../core/game.ts';
import type { PropId, ScenarioDef, TerrainId } from '../core/types.ts';
import { idx, clamp } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { BASE_LEVEL, tilesAt, makeLand, noise, corners, relax, terrainIndex, waterAt, type FreshLand } from './world.ts';
import { money } from '../core/money.ts';
import { customGoal, starterLines, seedFrom, isGate, validGround, readDesign, type ZooDesign } from '../content/zoo-design.ts';
import { STYLES } from '../content/architecture.ts';
import { PATH_IDS } from '../content/ids.ts';
import { EDGING_IDS } from '../content/edgings.ts';
import { SANDBOX } from '../content/scenarios.ts';
import { PROPS } from '../content/props.ts';
import { REGIONS, regionAt, type RegionId } from '../content/regions.ts';
import { plantBanks } from './shoreline.ts';

const trees:Record<ZooDesign['climate'],PropId[]>={
  temperate:['oak','maple','birch','berry_bush'],
  continental:['spruce','larch','birch','juniper'],
  arid:['saguaro','juniper','agave','boulder'],
  tropical:['kapok','banana','tree_fern','philodendron'],
  coastal:['date_palm','juniper','boulder','agave'],
};
const dry:Record<ZooDesign['climate'],TerrainId[]>={
  temperate:['lawn','meadow','woodland'],continental:['prairie','lawn','taiga'],
  tropical:['lawn','moss','jungle'],arid:['savanna','redearth','sand'],coastal:['lawn','meadow','sand'],
};

const wave=(f:number)=>Math.sin(2*Math.PI*f);
const smooth=(x:number)=>{const k=clamp(x,0,1);return k*k*(3-2*k);};
/** Negative distances are water. The band just above sea level is
 * sand, reeds or a rocky ledge, depending on the local climate. */
function relief(d:ZooDesign,u:number,v:number,seed:number) {
  const amount=d.water/100, scale=d.size/72;
  const broad=noise(3.6*u,3.6*v,seed+51);
  const rough=noise(13*u*scale,13*v*scale,seed+19)-.5;
  const fine=noise(32*u*scale,32*v*scale,seed+169)-.5;
  const curve=.46+.12*wave(u*1.08+seed%13/13)+.026*wave(u*2.5+seed%23/23)+(broad-.5)*.18;
  const channel=Math.abs(v-curve), wiggle=rough*.073+fine*.024;
  const hill=noise(5*u,5*v,seed+9);
  let height=Math.max(0,1.03*broad+.65*hill-.53+rough*.21);
  let shore=1;
  switch(d.terrain) {
    case 'river':
      shore=channel-(.017+amount*.132)+wiggle*.58;
      break;
    case 'lakes': {
      const a=.25+hash2(1,7,seed)*.23,b=.55+hash2(2,3,seed)*.22;
      shore=Math.min(Math.hypot((u-a)*.9,(v-.41)*1.04)-.064-amount*.176,
        Math.hypot(u-b,(v-.62)*1.19)-.042-amount*.14,
        Math.hypot(u-b-.084,(v-.218)*1.17)-.028-amount*.087)+wiggle+(broad-.5)*.096;
      break;
    }
    case 'islands':
      shore=(broad*.58+noise(u*6.2,v*6.2,seed+37)*.42-.282-amount*.399)*.62+wiggle*.55;
      height*=.82;
      break;
    case 'bay':
      shore=.836-u-amount*.34+.108*wave(v+seed%17/17)+wiggle+
        .123*wave(1.88*v+seed%11/11)+.28*Math.max(0,v-.61);
      break;
    case 'ridge':
      height=.33*height+.846*smooth((channel-.083)*5.28)*(.6+.61*hill);
      shore=channel-(.006+amount*.083)+wiggle*.32;
      break;
    case 'plain':
      shore=1-amount*.57-(.45*hill+.57*broad)+wiggle;
      height*=.85;
      break;
  }
  if(!amount) shore=1;
  const rim=Math.min(u,1-u,v);
  const rise=d.hills/100*6*clamp(height+.34*smooth((.09-rim)*14),0,1)*smooth((shore+.005)*9);
  return {shore,rise,broad,rough};
}

export function linkToGate(n:number,tile:number) {
  const out:number[]=[], x0=Math.floor(n/2), y0=n-3, x1=tile%n,y1=Math.floor(tile/n);
  let x=x0,y=y0;
  const step=()=>{if(validGround(n,y*n+x))out.push(y*n+x);};
  step();
  // A straight avenue from the gate, then one turn to the platform.
  // Make a turn before the entrance building if the stop is on the fence.
  if(y1>y0) while(x!==x1){x+=Math.sign(x1-x);step();}
  while(y!==y1){y+=Math.sign(y1-y);step();}
  while(x!==x1){x+=Math.sign(x1-x);step();}
  return out;
}

/** Connect the first platform of each new line to the closest part of
 * the existing network. The first line retains its original gate avenue.
 * A hand-drawn park may opt out and supply all of its own footpaths. */
function stationPaths(d:ZooDesign){
  const n=d.size, paths=new Set<number>(), network=new Set<number>();
  if(d.manualPaths)return paths;
  for(const line of starterLines(d)){
    if(!line.stops.length)continue;
    const first=line.stops[0].tile;
    if(!network.size) {
      for(const i of linkToGate(n,first)){paths.add(i);network.add(i);}
    } else {
      const parent=new Int32Array(n*n).fill(-1),queue=[first];
      parent[first]=first;
      for(let head=0;head<queue.length;head++){
        const t=queue[head];
        if(network.has(t)){
          for(let i=t;i!==first;i=parent[i]){paths.add(i);network.add(i);}
          paths.add(first);
          break;
        }
        for(const j of [t-n,t-1,t+1,t+n]){
          if(parent[j]!==-1||!validGround(n,j))continue;
          parent[j]=t;queue.push(j);
        }
      }
    }
    for(const p of line.stops)network.add(p.tile);
  }
  return paths;
}

/** Shade and exposure vary over several tiles. The ground keeps its
 * character when a player clears the trees or redraws the local paths. */
function forestFloor(id:RegionId,shade:number,patch:number,height:number,shore:number):TerrainId {
  const [base,second,third]=REGIONS[id].landscape.banks;
  const exposed=patch+.04*height;
  switch(id){
    case 'blossom':
      return shore<.056||shade>.71?second:patch<.39?'blue_flower_field':shade>.54?third:exposed>.77?'maple_drift':base;
    case 'andes':
      return exposed>.685?second:shade<.474||shore<.028?third:base;
    case 'patagonia':
      return exposed>.668?second:shore<.039||shade>.64?third:base;
    case 'headland':
      return exposed>.613?third:shore<.039||shade<.418?second:base;
    case 'floodplain':
      return shore<.045||patch<.376?second:shade>.58?third:base;
    case 'redwoods':
      return shore<.036||patch>.619?second:shade<.422?third:base;
    case 'sierra':
      return exposed>.673?second:shade>.557?third:base;
    case 'taiga':
      return height>4.25?'moraine':shade>.65?third:exposed>.58?second:base;
    case 'rainforest':
      return shore<.018||exposed>.71?third:shade>.51?base:second;
    case 'deciduous':
      return shade>.55?second:patch>.56?third:base;
    case 'desert':
      return exposed>.64?second:shade<.37?third:base;
  }
}

// At the edge of a dry district, grasses and stony fans give way to
// loose sand. Keep single-tile brush strokes visibly desert as well.
function desertEdge(d:ZooDesign,tile:number,patch:number){
  if(!d.patches)return false;
  const n=d.size,reach=patch>.61?2:1;
  for(let distance=1;distance<=reach;distance++){
    for(const step of [-n,n,-1,1]){
      const t=tile+distance*step;
      if(Math.abs(t%n-tile%n)>reach||!validGround(n,t))continue;
      const other=regionAt(d,t);
      if(other&&other!=='desert')return true;
    }
  }
  return false;
}

/** Seeded groves with a lower layer extending past the tree line.
 * A dry landscape has fewer tall trees, even on a wooded map. */
function plantDistrict(land:FreshLand,id:RegionId,x:number,y:number,seed:number,shade:number,woods:boolean){
  const {canopy,ground}=REGIONS[id], tile=y*land.world.w+x;
  const roll=(k:number)=>hash2(x,y,seed+k);
  const trees=woods||roll(911)<(id==='desert'?.18:id==='patagonia'?.21:id==='redwoods'?.62:id==='sierra'?.43:id==='floodplain'?.31:id==='headland'?.19:.53)+(shade-.5)*.72;
  const cohort=(bed:PropId[],k:number)=>{
    const variety=noise(x/3.8,y/3.8,seed+k);
    return bed[Math.floor(clamp(.5+1.31*(variety-.5)+.48*(roll(k+1)-.5),0,.999)*bed.length)];
  };
  const def=trees?cohort(canopy,912):cohort(ground,916);
  if(PROPS[def].size===2){land.plants.push({def,tile});return;}
  const quarter=Math.floor(roll(920)*4);
  land.plants.push({def,tile,quarter});
  if(PROPS[def].kind==='rock'||roll(921)>(trees?.33:.59))return;
  const understory=trees?cohort(ground,916):def;
  if(PROPS[understory].size===1)land.plants.push({def:understory,tile,quarter:3-quarter});
}

export function customLand(d:ZooDesign):FreshLand {
  const n=d.size,seed=seedFrom(d.seed),fresh=makeLand(n,n,seed,d.climate);
  const w=fresh.world, cx=Math.floor(n/2), street=n-3, at=(x:number,y:number)=>idx(w,x,y);
  const center=(x:number,y:number)=>Math.hypot(x-cx-.5,(street-y)*.894);
  const coast=d.terrain==='bay'||d.terrain==='islands';
  const bare=d.terrain==='plain' && !d.trees && !d.water && !d.hills;
  const lake=d.climate==='continental'?'meltwater':'fresh';
  const plain=dry[d.climate], plants=trees[d.climate];
  const stops=new Set(starterLines(d).flatMap(l=>l.stops.map(p=>p.tile)));
  const row=stationPaths(d);
  fresh.plants.length=0;w.heights.fill(BASE_LEVEL);
  for(let y=0;y<=n;y++) for(let x=0;x<=n;x++){
    const {shore,rise,broad,rough}=relief(d,x/n,y/n,seed);
    const c=center(x+.5,y+.5), away=smooth((c-d.clearing)*.31);
    const offStreet=smooth((n-y-2)*.18);
    const home=away===0 || y>=n-2 && Math.abs(x-cx)<=4;
    const height=rise*away*offStreet;
    w.heights[y*(n+1)+x]=BASE_LEVEL+Math.round(height);
    if(x===n||y===n) continue;
    const i=at(x,y), gate=isGate(n,i), mark=gate?'path':d.marks[i];
    const build=validGround(n,i);
    const patch=noise(x/6,y/6,seed+11),group=noise(x/8,y/8,seed+83);
    const region=regionAt(d,i);
    let t:TerrainId=home?plain[0]:patch>.7?plain[1]:plain[0];
    if(bare) t='lawn';
    else if(!home) {
      if(shore<0 && !(y>n-4 && Math.abs(x-cx)<7)) t=coast?'salt':lake;
      else if(shore<.025) t=coast||d.climate==='arid'?'sand':d.climate==='continental'?'scree':'meadow';
      else if(height>4.24) t=d.climate==='continental'?'snow':'scree';
      else if(broad>.71 && patch>.29) t=plain[2];
    }
    if(mark==='forest'||mark==='land'||mark==='rise'||mark==='summit'||mark==='mesa'||mark==='foothills') t=plain[0];
    if(region&&t!=='salt'&&t!=='fresh'&&t!=='meltwater'&&mark!=='land'){
      t=region==='desert'&&desertEdge(d,i,patch)
        ?patch+group>.98?'desert_pavement':'straw'
        :forestFloor(region,group,patch,height,shore);
    }
    if(mark==='sand'||mark==='salt'||mark==='fresh')t=mark;
    if(mark==='bridge')t=coast?'salt':lake;
    if(region==='headland'&&t==='salt')t='eelgrass_bay';
    if(region==='floodplain'&&(t==='fresh'||t==='meltwater'))t='oxbow';
    if(region==='blossom'&&(t==='fresh'||t==='meltwater'))t='jade_stream';
    w.terrain[i]=terrainIndex(t);
    const water=waterAt(w,i);
    if(gate || mark==='path' || mark==='bridge'||row.has(i)||stops.has(i)){
      w.path[i]=PATH_IDS.indexOf(water?'boardwalk':d.path)+1;
      if(d.border){
        w.edging??=new Uint8Array(n*n);
        w.edging[i]=EDGING_IDS.indexOf(d.border)+1;
      }
    }
    const chance=build?(d.trees/100)*(.022+.34*smooth((group-.312)*2.8))*away:.21+d.trees*.002;
    const abundance=region==='rainforest'||region==='redwoods'?1.7:region==='desert'?.76:region?1.38:1;
    const foliage=mark==='forest'?(.52+rough*.28):mark?0:chance*abundance;
    if(!w.path[i] && !water && y<n-2 && hash2(x,y,seed+923)<foliage){
      if(region){plantDistrict(fresh,region,x,y,seed,group,mark==='forest');continue;}
      const tree=plants[Math.floor(hash2(x,y,seed+911)*plants.length)];
      fresh.plants.push({def:tree,tile:i});
    }
  }
  // A painted hill has a small shoulder, while every body of water,
  // clearing, surveyed path and foundation has level corners.
  for(const k of Object.keys(d.marks)){
    const i=Number(k);if(d.marks[i]!=='rise') continue;
    const x=i%n,y=Math.floor(i/n);
    for(let j=-2;j<=2;j++)for(let b=-2;b<=2;b++){
      const px=x+b,py=y+j;
      if(px<1||px>=n-1||py<1||py>=n-2) continue;
      const lift=BASE_LEVEL+Math.max(0,3-Math.round(Math.hypot(b,j)));
      for(const v of corners(w,at(px,py)))w.heights[v]=Math.max(w.heights[v],lift);
    }
  }
  for(let i=0;i<n*n;i++) {
    const mark=d.marks[i];
    if(waterAt(w,i)||w.path[i]||mark==='land'||mark==='sand'||i>=n*(n-2)) {
      for(const v of corners(w,i))w.heights[v]=BASE_LEVEL;
    }
  }
  relax(w);
  // Contour a complete stroke at once. Keep the player's clearings,
  // shorelines and surveyed paths intact even at a mountain's foot.
  const marks=Object.keys(d.marks).map(Number);
  for(const style of ['foothills','mesa','summit'] as const){
    const stroke=marks.filter(t=>d.marks[t]===style);
    if(!stroke.length)continue;
    const spec={...SUMMIT};
    if(style==='foothills'){spec.profile='rolling';spec.rise=5;spec.finish='granite';}
    if(style==='mesa'){spec.profile='mesa';spec.rise=9;spec.finish='canyon';}
    if(style==='summit')spec.rise=14;
    const mountain=mountainField(w,stroke,spec,seed,v=>tilesAt(w,v).some(t=>
      !validGround(n,t)||!!w.path[t]||!!waterAt(w,t)||d.marks[t]==='land'||d.marks[t]==='sand'));
    w.heights.set(mountain.heights);
    const exposed=new Set<number>();
    for(const [t,id] of mountain.soils){
      w.terrain[t]=terrainIndex(id);
      if(id!=='needlebed'&&id!=='alpine_meadow'&&id!=='lichen_rock'&&d.marks[t]!=='forest')exposed.add(t);
    }
    // Above the tree line: scattered granite outcrops and cushions
    // anchored between the stones. Deliberately painted woods stay.
    fresh.plants=fresh.plants.filter(p=>!exposed.has(p.tile));
    if(d.trees>0&&style!=='mesa')for(const [tile,id] of mountain.soils){
      if(!exposed.has(tile)||id==='snow'||id==='glacier')continue;
      const x=tile%n,y=(tile/n)|0;
      // Rockfalls lie in small fans below a cliff. The flowers sit
      // only on gentler ledges, always below the permanent snow.
      const fan=noise(x/3.2,y/3.2,seed+955);
      if(fan<.442||hash2(x,y,seed+936)>.0041*d.trees*(fan-.297))continue;
      const z=corners(w,tile).map(v=>w.heights[v]);
      const shelf=Math.max(...z)-Math.min(...z)<2;
      if(fan>.65&&!shelf&&hash2(x,y,seed+937)<.524)fresh.plants.push({def:'granite_stack',tile});
      else fresh.plants.push({def:shelf&&hash2(x,y,seed+938)<.67?'moss_campion':'granite_boulder',
        tile,quarter:Math.floor(hash2(x,y,seed+939)*4)});
    }
  }
  if(d.banks)plantBanks(fresh,d,seed);
  return fresh;
}

export function designScenario(d:ZooDesign):ScenarioDef {
  const style=STYLES.find(s=>s.name===d.gate);
  return {
    ...SANDBOX,id:'custom',name:d.name,place:'Custom zoo',seed:seedFrom(d.seed),size:[d.size,d.size],climate:d.climate,
    startMonth:d.month,goals:d.tasks.map((t,i)=>{
      const g=customGoal(t);
      if(d.staged)g.label='Stage '+(i+1)+'. '+g.label;
      if(t.grant)g.label+=' · '+money(t.grant)+' grant';
      return g;
    }),deadlineMonths:d.tasks.length && d.months?d.months:null,
    brief:d.brief || (d.staged?'Complete each stage in order. Finished stages stay complete.':d.tasks.length?'Meet your goals together to finish the scenario. You can keep building afterwards.':'Develop the grounds at your own pace.'),
    lesson:'Build paths from the entrance. Connect distant areas with a monorail or gondola.',
    money:d.budget||50000,design:d,
    setup(z) {
      const s=z.sim, gate=s.state.buildings.find(b=>b.def==='entrance')!;
      s.state.admission=d.admission;
      if(d.colors)s.state.colors=d.colors;
      if(style){gate.facade={...style.facade};gate.paint=[...style.paint];}
      for(const line of starterLines(d)){
        const result=s.apply({type:'transport',plan:line});
        if(!result.ok)throw new Error(result.reason??'Check the starter line.');
      }
    },
  };
}

export function customGame(d:ZooDesign,planning=false):NewGame {
  const copy=readDesign(d);
  if(!copy)throw new Error('Check your custom map and goals before starting.');
  return {scenario:designScenario(copy),zooName:copy.name,freeBuild:planning||!copy.budget,
    allResearch:planning||copy.research,...(planning?{planning:true}:{})};
}

/** Sketch continuous districts over the current landform. The
 * result uses the same brush marks as Draw, so it stays editable and
 * the user can replace the base biome without disturbing the others. */
export function mixBiomes(d:ZooDesign) {
  const n=d.size,seed=seedFrom(d.seed);
  const patches:Record<number,RegionId>={};
  // Give each row the same fraction of land as its share of the
  // districts. Wavy boundaries break up the rows between them.
  const districts:readonly RegionId[][]=[
    ['rainforest','sierra','headland','blossom'],
    ['deciduous','andes','patagonia','desert'],
    ['redwoods','taiga','floodplain'],
  ];
  d.region??='taiga';
  const land:{tile:number;across:number;down:number}[]=[];
  for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
    const tile=y*n+x;
    if(!validGround(n,tile)||isGate(n,tile))continue;
    const u=(x+.5)/n,v=(y+.5)/n;
    const across=(u-2/n)/(1-4/n)+.022*wave(1.47*v)+.075*(noise(9*u,6*v,seed+301)-.5);
    const down=(v-2/n)/(1-4/n)+.024*wave(1.92*u)+.068*(noise(6*u,8*v,seed+302)-.5);
    land.push({tile,across,down});
  }
  // Split by rank in the warped coordinates. A big meander on a
  // pocket map should never squeeze an entire district out of the mix.
  land.sort((a,b)=>a.down-b.down);
  const count=districts.flat().length;
  let start=0;
  for(const row of districts){
    const a=Math.round(start*land.length/count);
    start+=row.length;
    const belt=land.slice(a,Math.round(start*land.length/count)).sort((a,b)=>a.across-b.across);
    for(let i=0;i<belt.length;i++){
      const id=row[Math.floor(i*row.length/belt.length)];
      if(id!==d.region)patches[belt[i].tile]=id;
    }
  }
  d.patches=patches;
}

/** Keep the player's drawing in the same part of the map on a resize.
 * Supersample every covered tile on enlargement to keep paths unbroken. */
export function resizeDrawing(d:ZooDesign,n:number) {
  const old=d.size;
  if(n===old)return;
  const remap=(t:number)=>{
    const x=clamp(Math.floor((t%old+.5)*n/old),2,n-3);
    const y=clamp(Math.floor((Math.floor(t/old)+.5)*n/old),2,n-3);
    return y*n+x;
  };
  const marks:ZooDesign['marks']={}, patches:Record<number,RegionId>={};
  if(n<old){
    for(const [k,v] of Object.entries(d.marks))marks[remap(+k)]=v;
    for(const [k,v] of Object.entries(d.patches??{})){
      const i=remap(+k);
      if(!isGate(n,i))patches[i]=v;
    }
  }else{
    for(let i=0;i<n*n;i++){
      const a=Math.floor((i%n+.5)*old/n), b=Math.floor((Math.floor(i/n)+.5)*old/n);
      const mark=d.marks[b*old+a];
      if(mark && validGround(n,i))marks[i]=mark;
      const region=d.patches?.[b*old+a];
      if(region&&validGround(n,i)&&!isGate(n,i))patches[i]=region;
    }
  }
  for(const line of starterLines(d))for(const stop of line.stops) stop.tile=remap(stop.tile);
  if(Object.keys(patches).length)d.patches=patches;else delete d.patches;
  d.marks=marks;d.size=n;
}
