// node tools/run.mjs tools/wild-encounters.ts [directory]
// Run tools/far-rails.ts afterwards for the walks behind the deep exhibits.
// Editable Freeform tour for all six residents and the two visitor programmes.
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import type {SpeciesId,PropId} from '../src/core/types.ts';
import {newDesign,isGate,validGround,type ZooDesign} from '../src/content/zoo-design.ts';
import {REGIONS} from '../src/content/regions.ts';
import {SPECIES} from '../src/content/index.ts';
import {idx,hEdge} from '../src/core/grid.ts';
import {createSim,loadSim,saveSim} from '../src/sim/sim.ts';
import {customGame} from '../src/sim/designer.ts';
import {editOpening,playOpening,setOpeningRules} from '../src/sim/opening.ts';
import {newEnclosure,habitatPrint} from '../src/sim/habitat-print.ts';
import {suitability} from '../src/sim/suitability.ts';
import {plannedArrival} from '../src/sim/community.ts';
import {birdStatus,walkLines} from '../src/sim/aviary.ts';
import {deckSite} from '../src/sim/browse-deck.ts';
import {connected,frontAccess,viewSpots} from '../src/sim/paths.ts';
import {frontOpen} from '../src/ui/parts.ts';
import {openStore} from '../src/saves.ts';
import {composeMix} from '../src/ui/planting-layout.ts';
import {parkSite} from './park-site.ts';
import {band,loose} from './starter-kit.ts';

const nursery=process.argv.includes('--nursery');
const out=process.argv[2]??'src/content',n=64;
const d:ZooDesign={
  ...newDesign(),name:'Wild Encounters',size:n,seed:'Amber River',month:4,climate:'temperate',
  region:'rainforest',terrain:'plain',hills:9,water:0,trees:23,clearing:6,
  path:'flagstones',border:'stone',manualPaths:true,
  brief:'Watch a lorikeet at eye level and offer a branch to a giraffe. Cross the river to a separate Cretaceous reconstruction.',
};
const design=createSim(customGame(d,true));
const outlines:[SpeciesId,string,number,number,number,number][]=[
  ['quetzalcoatlus','Cretaceous Rise',5,8,21,13],
  ['black_howler','Chorus Hill',30,10,12,11],
  ['lowland_tapir','Tapir Backwaters',46,10,13,11],
  ['tufted_capuchin','Nutcracker Grove',6,31,12,10],
  ['giraffe','Acacia Overlook',24,31,15,9],
  ['lorikeet','Orchid Walk',46,32,11,9],
  ['atlantic_horseshoe_crab','Moon Tide',11,46,11,7],
  ['humboldt_penguin','Burrow Beach',40,46,13,8],
];
const sites=outlines.map(([id,name,x,y,width,depth])=>{
  const pen=newEnclosure(design,id);
  Object.assign(pen,{width,depth,name,surface:d.path,edging:d.border,walk:'front'});
  if(id==='quetzalcoatlus')Object.assign(pen,{shape:'soft',hills:false,clearing:.46});
  if(id==='giraffe'||id==='lorikeet')Object.assign(pen,{walk:'none',shape:'box',hills:false,fence:'glass_wall',pool:'left'});
  const {print}=habitatPrint(design,pen)!;
  return {id,x,y,width,depth,print};
});
const channel=band([[2,27],[10,25],[19,26],[26,27],[34,26],[42,25],[56,28],[63,27]],1.82);
const pool=loose(17,26,5.2,2.2,5);
for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
  const t=x+y*n;if(!validGround(n,t)||isGate(n,t))continue;
  const wet=channel(x,y)||pool(x,y);
  const path=x>=4&&x<=59&&(y===21||y===22||y===41||y===42)
    ||y>22&&y<41&&[4,28,29,43,59].includes(x)&&y<=30
    ||y===30&&x>=4&&x<=59
    ||y>30&&y<41&&[4,19,22,40,45,57,59].includes(x)
    ||y===40&&x>=22&&x<=40
    ||y>42&&y<=55&&[7,8,25,31,32,33,38,55,56].includes(x)
    ||x>=7&&x<=56&&(y===54||y===55)
    ||y>55&&x>=30&&x<=34;
  if(path)d.marks[t]=wet?'bridge':'path';
  else if(wet)d.marks[t]='fresh';
  else if(y>=20&&y<=57)d.marks[t]='land';
}
for(const {x,y,print:p} of sites)for(let i=0;i<p.w*p.h;i++)
  d.marks[x+i%p.w+n*(y+Math.floor(i/p.w))]=p.path[i]?'path':'land';
// The public path passes the bottom of the steps, never through them.
for(let x=24;x<39;x++)d.marks[x+40*n]='land';
const s=createSim(customGame(d,true)),st=s.state,w=st.world;
const site=parkSite({sim:s,staff:(role,x,y)=>site.run({type:'hire',role,x,y})});
const {run,near,at}=site;
for(const {id,print,x,y,width,depth} of sites){
  console.log('Opening',id);
  run({type:'stamp',x,y,rot:0,print});
  const e=st.exhibits.at(-1)!;
  const aviary=id==='lorikeet',deck=id==='giraffe';
  const clear:number[]=[];
  if(aviary||deck){
    const gate=Array.from({length:width},(_,i)=>hEdge(w,x+i,y))
      .find(edge=>s.preview({type:'moveGate',exhibit:e.id,edge}).ok);
    assert(gate);
    run({type:'moveGate',exhibit:e.id,edge:gate});
    if(aviary){
      const row=walkLines(s,e).find(q=>q.linked===2&&q.r.to-q.r.from===width-1&&
        e.tiles.filter(t=>Math.floor(t/n)===Math.floor(q.r.from/n)).every(t=>!s.d.buildingAt[t])&&
        Math.abs(Math.floor(q.r.from/n)-36)<3);
      assert(row);
      for(let t=row.r.from;t<=row.r.to;t++)clear.push(t);
    }else{
      for(let j=0;j<2;j++)for(let i=0;i<2;i++)clear.push(at(31+i,39-j));
    }
    if(clear.some(t=>s.d.propsAt.get(t)?.length))run({type:'bulldoze',tiles:clear,what:'props'});
    if(aviary){
      const row=walkLines(s,e).find(q=>q.r.from===clear[0])!;
      assert.equal(row.block,'');
      run({type:'aviary',exhibit:e.id,route:{...row.r,closed:false}});
    }
  }
  const views=viewSpots(s,e.id).filter(t=>connected(s,t));
  assert(views.length,e.name);
  const t=views[views.length>>1];
  site.hire(e.tank?'aquarist':'keeper',[t%n,Math.floor(t/n)],[e.id]);
  if(nursery&&!aviary&&!deck)continue;
  const arrival=plannedArrival(s,e,id);assert(arrival.cmd,id+' '+arrival.reason);
  run(arrival.cmd);
  const count=s.d.animalsIn(e.id).length;
  run({type:'standingPlan',herds:[{exhibit:e.id,species:id,plan:{keep:count,extra:'ask'}}]});
  if(deck){
    const b=run({type:'building',x:31,y:40,rot:0,def:'encounter'}).created![0];
    assert.equal(deckSite(s,s.d.byId.building(b)!).issue,'');
    run({type:'browseDeck',building:b,mode:'open'});
    site.hire('educator',[32,41],[e.id]);
  }
  console.log(t,count,e.name,e.foodAt,views.length);
}
const stops=(...indices:number[])=>indices.map(i=>st.exhibits[i].id);
run({type:'trail',plan:{name:'Across the Ages',color:'ochre',offer:'featured',stops:stops(6,3,0),markers:'paw'}});
run({type:'trail',plan:{name:'Voices of the Forest',color:'fern',offer:'featured',stops:stops(5,2,1),markers:'leaf'}});
run({type:'growth',target:500});
near('filtration_plant',10,50,7);
near('rainforest_cafe',21,44,8,2);near('quiet_garden',42,44,8,2);
near('ranger_club',34,51,6);near('wildlife_studio',29,53,6);
near('gift_shop',35,55,6,2);near('info_booth',29,56,6);
near('first_aid',28,54,6);near('vet_hospital',38,23,6,2);
for(const [x,y] of [[10,22],[35,21],[54,22],[17,41],[41,41],[20,54],[49,54]]){
  near('restroom',x,y,7);
  for(const amenity of ['bin','bench','lamp','refill_station','picnic_table'] as const)near(amenity,x,y,7);
  near('orchard_cart',x,y,8);
  site.hire('groundskeeper',[x,y]);
}
for(const [x,y] of [[20,22],[43,22],[19,42],[57,42],[35,54]])near('keeper_station',x,y,7);
site.hire('keeper',[28,22]);site.hire('keeper',[31,42]);
site.hire('vet',[43,22]);site.hire('vet',[25,54]);
const fern=REGIONS.rainforest;
function plant(low:number,high:number,mix:PropId[],shore=false){
  const tiles:number[]=[];
  for(let y=low;y<=high;y++)for(let x=3;x<n-3;x++)if(site.free(x,y))tiles.push(idx(w,x,y));
  const items=composeMix(s,tiles,mix,shore?'margin':'layered',shore?'natural':'light')
    .filter(p=>s.preview({type:'prop',items:[p]}).ok);
  if(items.length)run({type:'prop',items});
}
plant(23,29,['sedge','soft_rush','iris','water_lily','granite_boulder','bracken'],true);
for(const [a,b] of [[3,20],[30,56]])plant(a,b,[...fern.canopy.slice(0,2),...fern.ground.slice(0,3),'granite_boulder']);
setOpeningRules(s,{...d,openingView:{x:36,y:41,span:25,rot:1}});
const store=openStore(),code=await store.pack(saveSim(playOpening(s)));
const live=loadSim(await store.unpack(code));
assert.equal(saveSim(editOpening(live)),saveSim(s));
for(const b of live.state.buildings)assert(frontOpen(live,b),b.def+' '+b.x+' '+b.y+' '+frontAccess(live,b).reason);
for(const e of live.state.exhibits){
  const herd=live.d.animalsIn(e.id);
  if(nursery&&!herd.length)continue;
  const sp=SPECIES[herd[0].species];
  const score=suitability(live,herd[0]);
  console.log(e.name,herd.length,sp.name,score.score.toFixed(1),score.parts.filter(p=>p.advice).map(p=>p.key).join(' '));
  assert(herd.length>=sp.groupMin&&herd.every(a=>suitability(live,a).score>=90));
  if(e.aviary)assert.equal(birdStatus(live,e),'');
}
mkdirSync(out,{recursive:true});
writeFileSync(join(out,nursery?'nursery.zoo.txt':'wild-encounters.zoo.txt'),code+'\n');
console.log(d.name,st.animals.length,st.exhibits.length,st.props.length,code.length);
