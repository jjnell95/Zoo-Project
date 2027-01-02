// Regenerate the playable zoo with node tools/run.mjs tools/blossom-valley.ts
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { isGate, newDesign, validGround, type ZooDesign } from '../src/content/zoo-design.ts';
import type { BlossomAnimal } from '../src/content/ids.ts';
import type { Exhibit, PropId, TerrainId } from '../src/core/types.ts';
import { inheritColor } from '../src/core/animal-colors.ts';
import { hash2 } from '../src/core/rng.ts';
import { openStore } from '../src/saves.ts';
import { createSim, saveSim } from '../src/sim/sim.ts';
import { customGame } from '../src/sim/designer.ts';
import { playOpening, setOpeningRules } from '../src/sim/opening.ts';
import { naturePlan } from '../src/sim/nature-plans.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { galleryLines } from '../src/sim/gallery.ts';
import { walkLines, birdStatus } from '../src/sim/aviary.ts';
import { suitability } from '../src/sim/suitability.ts';
import { waterAt } from '../src/sim/world.ts';
import { pathGarden, gardenPaths, firstGarden } from '../src/sim/path-gardens.ts';
import { parkSite } from './park-site.ts';
import { band, loose } from './starter-kit.ts';

const n=64,d:ZooDesign={
  ...newDesign(),name:'Blossom Valley',size:n,seed:'Plum rain',month:4,climate:'temperate',region:'blossom',colors:'blossom',
  hills:26,terrain:'plain',water:0,trees:17,clearing:4,path:'limestone',border:'lanterns',manualPaths:true,
  brief:'Follow the pink paw prints to the dancing cranes. Look up for golden monkeys and down for koi in the glass gallery.',
};
const draft=createSim(customGame(d,true));
const plots=([
  ['koi',23,41],['tanuki',8,40],['sika_deer',8,26],['golden_takin',5,7],
  ['golden_pheasant',24,11],['golden_snub_nosed_monkey',40,7],
  ['giant_salamander',45,25],['red_crowned_crane',42,41],
] as const).map(([id,x,y])=>{
  const plan=naturePlan(draft,id);
  if(id==='giant_salamander'||id==='koi'){
    plan.walk='ring';
    plan.surface='hardwood';
    plan.edging='rope';
    if(id==='giant_salamander')plan.tankDepth=3;
  }else{
    plan.wide=false;
    plan.walk=id==='tanuki'||id==='golden_pheasant'?'front':'ring';
    if(id==='sika_deer'||id==='golden_snub_nosed_monkey')plan.surface='hardwood';
    if(id==='tanuki'||id==='golden_pheasant')plan.surface='paw_stones';
    if(id==='golden_takin')plan.edging='timber';
  }
  const {print}=habitatPrint(draft,plan)!;
  return {id,x,y,print};
});

// Two arms of the stream rise behind the ridge,
// pass the garden island and feed a broad pool on the eastern side.
const inlet=band([[34,0],[36,9],[36.6,18],[32.5,25],[26.6,28],[25.5,35],[31.5,38.3],[42,37.3],[49,39.5],[63,40]],3.2);
const east=band([[32,24.5],[39.3,27],[41.2,31.5],[39.8,37.5],[40.8,46],[38.3,55],[44.7,63]],2.8);
const pond=loose(33.4,31.5,9.78,1.278,3,.129),island=loose(33.4,31.4,4.29,1.16,9,.155);
const ford=band([[.5,24.5],[7.3,22.4],[17.2,23.7],[27,26.8]],2.73);
const brook=band([[2,53],[6.7,50.6],[16.5,52.1],[20.3,46.5],[19.6,40.6],[24.4,34.2]],1.69);
const wet=(x:number,y:number)=>!island(x,y)&&(inlet(x,y)||east(x,y)||pond(x,y)||ford(x,y)||brook(x,y));
const lanes=[
  // West bank, lower gate to the uplands.
  band([[32.5,62],[31.7,56.5],[28,54.4],[18,53.4],[14,49],[7.4,47.4],[5.6,43.2],[7.5,38],[7.2,31],[9,25],[12,20]],2.22),
  band([[18,50],[23.6,50]],1.92),
  band([[16.5,39],[18.8,39.6],[20.4,43.5],[23.6,45.5]],1.91),
  band([[21.5,38.5],[22.3,34],[23.5,29],[21.3,25],[20.5,20]],2.04),
  // Ridge walk and a shorter way back through the island.
  band([[6.5,20.5],[20,20.6],[27.1,19.5],[32.8,20.4],[40.6,19.6],[55.8,19.5]],2.12),
  band([[31.4,19],[30.6,24],[29.3,28.6],[30.4,34.6],[33.5,35.7],[36.6,35.1],[38,31.5],[37.1,27.5],[39.5,20]],1.85),
  band([[21,32],[26,31.5],[30,32.5]],1.89),
  band([[32,35],[33.4,38.4],[32.4,42]],1.86),
  band([[37,32],[41,32.7],[45.5,32.1]],1.91),
  // Eastern bank and the turning plaza in front of the cranes.
  band([[55,19.6],[57.2,22.5],[56.4,26.7]],2),
  band([[40.5,19.5],[41.6,23.1],[46,26.6]],1.84),
  band([[46.3,36.5],[43.4,39.5],[42.5,42.3]],2.12),
  band([[56.1,36.5],[55.1,39],[56.5,41.5]],1.74),
  band([[42.5,44.5],[37.5,45]],1.9),
  band([[56.5,52.5],[47.4,53.1],[41.7,52.7],[36,54.9],[31.8,56.5]],2.23),
];
const foundation=new Set<number>();
for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
  const t=x+y*n,u=x+.5,v=y+.5;
  if(!validGround(n,t)||isGate(n,t))continue;
  const water=wet(u,v),paved=lanes.some(f=>f(u,v))||y>=56&&Math.abs(x-32)<=(y===56?3:1);
  if(paved)d.marks[t]=water?'bridge':'path';
  else if(water)d.marks[t]='fresh';
  else if(y<6&&Math.abs(x-35)>5&&hash2(x,y,153)>.82)d.marks[t]='summit';
  else if(island(u,v)||x>=4&&x<60&&y>=19&&y<60)d.marks[t]='land';
}
for(const {x,y,print:p} of plots)for(let i=0;i<p.w*p.h;i++){
  const t=x+i%p.w+n*(y+Math.floor(i/p.w));
  d.marks[t]=p.path[i]?'path':'land';
  foundation.add(t);
}
// Tie the curves into the rounded corners after stamping the footprints.
for(const [y,start,end] of [[21,20,23],[25,7,12],[25,18,22],[38,43,46],[40,41,46],[39,18,21],[41,41,41],[42,40,41],[53,55,57]]){
  for(let x=start;x<=end;x++)if(!foundation.has(y*n+x))d.marks[y*n+x]=wet(x+.5,y+.5)?'bridge':'path';
}
const s=createSim(customGame(d,true)),st=s.state,w=st.world;
const site=parkSite({sim:s,staff:(role,x,y)=>{site.run({type:'hire',role,x,y});}});
const {run,near,hire,at}=site;
if(process.env.PREVIEW_MAP)console.log(Array.from({length:n},(_,y)=>String(y).padStart(2,'0')+' '+Array.from({length:n},(_,x)=>{
  const t=at(x,y);
  return w.path[t]?connected(s,t)?'#':'?':foundation.has(t)?'.':waterAt(w,t)?'~':' ';
}).join('')).join('\n'));
const homes=new Map<BlossomAnimal,Exhibit>();
for(const {id,x,y,print} of plots){
  run({type:'stamp',x,y,rot:0,print});
  const e=st.exhibits.at(-1)!;
  homes.set(id,e);
  if(e.tank){
    const routes=galleryLines(s,e,id==='koi'?'pearl':'aurora');
    // A north-south gallery carries visitors from the crane marsh
    // straight on to Lantern Heights instead of back to the same shore.
    const axis=id==='giant_salamander'?'along':'across';
    const line=routes.filter(q=>q.axis===axis&&q.doors.every(d=>d.linked)&&!q.obstacle)
      .sort((a,b)=>a.lost-b.lost||a.move-b.move||b.span.length-a.span.length)[0];
    assert(line,'Gallery at '+e.name);
    run({type:'gallery',exhibit:e.id,gallery:line.gallery,clear:true});
  }else if(['sika_deer','red_crowned_crane','golden_snub_nosed_monkey'].includes(id)){
    const crossing=walkLines(s,e,true).find(a=>!a.block&&a.linked===2);
    assert(crossing,'Canopy crossing at '+e.name);
    run({type:'aviary',exhibit:e.id,route:{...crossing.r,raised:true,closed:false,style:id==='sika_deer'?'brass':'pearl'}});
  }
  if(e.gallery)run({type:'viewPlan',exhibit:e.id,plan:{pace:'regular',inside:true}});
  const views=viewSpots(s,e.id).filter(t=>connected(s,t));
  assert(views.length,e.name);
  const t=views[views.length>>1];
  hire(e.tank?'aquarist':'keeper',[t%n,Math.floor(t/n)],[e.id]);
  const arrival=plannedArrival(s,e,id);
  assert(arrival.cmd,id+' '+arrival.reason);
  run(arrival.cmd);
  const group=s.d.animalsIn(e.id);
  // The settled crane pair can perform together as soon as the park opens.
  if(id==='red_crowned_crane')for(const a of group)a.happiness=80;
  if(id==='koi')group.forEach((a,i)=>inheritColor(a,st.seed,undefined,undefined,[0,1,2,3,0,1][i%6]));
  run({type:'standingPlan',herds:[{exhibit:e.id,species:id,plan:{keep:group.length,extra:'ask'}}]});
  console.log(e.name,group.length,suitability(s,group[0]).score,e.aviary?birdStatus(s,e):'');
}
const missing=Array.from(w.path,(_,t)=>t).filter(t=>w.path[t]&&!connected(s,t));
assert(!missing.length,'Check path at '+missing[0]);

const bridges=Array.from(w.path,(_,i)=>i).filter(i=>w.path[i]&&waterAt(w,i));
run({type:'path',tiles:bridges,path:'boardwalk',borderOnly:true,edging:'lacquer'});
const ids=(...list:BlossomAnimal[])=>list.map(k=>homes.get(k)!.id);
run({type:'trail',plan:{name:'Cherry and Crane',color:'rose',offer:'featured',markers:'paw',
  stops:ids('koi','red_crowned_crane','giant_salamander','golden_snub_nosed_monkey')}});
run({type:'trail',plan:{name:'Golden Ridge',color:'ochre',offer:'featured',markers:'leaf',
  stops:ids('tanuki','sika_deer','golden_takin','golden_pheasant')}});
run({type:'trail',plan:{name:'Garden Crossing',color:'fern',offer:'regular',markers:'leaf',
  stops:ids('sika_deer','giant_salamander','red_crowned_crane')}});
run({type:'growth',target:240});

// Choose a reachable teaching position for four different groups.
for(const [i,owner] of (['red_crowned_crane','golden_takin','golden_snub_nosed_monkey','sika_deer'] as const).entries()){
  site.talk(homes.get(owner)!,160+i*160);
}
near('welcome_arch',31,58);
near('info_booth',29,57);
near('gift_shop',35,57);
near('ranger_club',38,56);
near('trail_lodge',22,55,9,2);
near('noodle_house',24,22,9,2);
near('tea_garden',32,33,4);
near('rock_falls',42,27,5);
near('rock_falls',24,23,12);
near('quiet_garden',11,51,8,2);
near('wildlife_studio',39,56,8,2);
near('keeper_station',10,22,8,2);
near('keeper_station',44,23,8,2);
near('keeper_station',5,45);
near('vet_hospital',20,55,9,2);
near('panda_buns',19,38);
near('lemonade',18,49);
near('snack_kiosk',24,55,8,2);
near('ice_cream_cart',38,40);
near('soda_fountain',49,53,9,2);
near('picnic_pavilion',44,54,9,2);
near('flower_arch',27,55);
near('flower_arch',46,54);
for(const [x,y] of [[13,49],[30,55],[43,51],[21,32],[45,31],[48,20],[20,20]]){
  for(const def of ['restroom','refill_station','picnic_table','bin','bench'] as const)near(def,x,y,13);
  const post=near('lamp',x,y);
  hire('groundskeeper',[post.x,post.y]);
}
hire('vet',[31,56]);
hire('vet',[32,20]);
for(const e of st.exhibits)console.log(e.name,'score',suitability(s,s.d.animalsIn(e.id)[0]).score,e.aviary?birdStatus(s,e):'');

// Seasonal groves. Keep the pale stone garden on the island open
// behind the front loop and group the darker foliage along the shore.
const ground:number[]=[],paints:TerrainId[]=[];
const onBank=(t:number)=>[-n,n,-1,1].some(k=>waterAt(w,t+k));
const outside=(t:number)=>!foundation.has(t)&&!s.d.exhibitAt[t]&&w.owned[t]===1;
for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++){
  const t=at(x,y);
  if(!outside(t)||w.path[t]||waterAt(w,t)||s.d.buildingAt[t])continue;
  const fold=Math.sin(.378*x+.18*y)+.76*Math.sin(.47*y-.09*x)+hash2(x,y,854)*.39;
  const soil:TerrainId=island(x+.5,y+.5)?'raked_gravel':
    onBank(t)?fold>-.49?'fern_bank':'mossy_stone':
    y<24?fold>1.17?'maple_drift':fold>.013?'ginkgo_leaves':'mossy_stone':
    x>42&&y<54?fold>.46?'blue_flower_field':'fern_bank':
    fold<-.43?'blue_flower_field':fold>1.326?'ginkgo_leaves':'petal_lawn';
  ground.push(t);paints.push(soil);
}
run({type:'terrain',tiles:ground,terrain:'petal_lawn',soils:paints});
const plant=(def:PropId,x:number,y:number,scale=1,rot=0,form:0|1|2=0)=>{
  assert(site.free(x,y)&&!waterAt(w,at(x,y)),def+' at '+x+','+y);
  run({type:'prop',garden:true,items:[{def,x:x+.5,y:y+.5,scale,rot,form}]});
};
plant('garden_pagoda',34,30,1.15,.294);
plant('cloud_pine',33,29,1.06,1.82);
plant('weeping_cherry',32,30,1.13,.41);
plant('flowering_plum',35,29,1,.7);
plant('stone_lantern',33,31,1.15,.4);
plant('stone_lantern',35,31,1.15,.4);
plant('japanese_maple',32,31,.93,.46);
plant('boulder',35,30,.9,2.18);

// Dress both approaches to the gate with a cherry avenue.
for(let y=57;y<=60;y++)for(const x of [30,34])
  if(site.free(x,y)&&!waterAt(w,at(x,y)))plant(y%2?'weeping_cherry':'flowering_plum',x,y,1.1,hash2(x,y,7)*6);

const paths=gardenPaths(s);
for(const style of ['sakura','brook','gold','pine'] as const){
  const stretch=paths.filter(t=>{
    const x=t%n,y=Math.floor(t/n);
    return (y<=24?x>36?'pine':'gold':x>=39?'brook':'sakura')===style;
  });
  // Frame the island but leave the outer walks and entrance open for
  // the player to add their own beds, even in a full-grown zoo.
  for(const density of ['lush','natural','light'] as const){
    const area=stretch.filter(t=>{
      const x=t%n,y=Math.floor(t/n);
      return (x>=24&&x<=44&&y>=23&&y<=40?'lush':y>=52?'light':'natural')===density;
    });
    const plan=pathGarden(s,area,{...firstGarden,style,density});
    if(plan.cmd.items.length)run(plan.cmd);
  }
}

const items:{def:PropId;x:number;y:number;scale:number}[]=[];
for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++){
  const t=at(x,y);
  if(!site.free(x,y)||!outside(t)||island(x+.5,y+.5))continue;
  const roll=(k:number)=>hash2(x,y,st.seed+k);
  const shore=!!waterAt(w,t),edge=onBank(t);
  const sides=[t-1,t+1,t-n,t+n];
  if(sides.some(i=>w.path[i]||s.d.buildingAt[i]))continue;
  if(roll(55)>(shore?.29:edge?.78:y>54?.457:.602))continue;
  const forest:PropId[]=y<20?['cloud_pine','katsura','boulder','japanese_maple','cloud_pine','bamboo','ginkgo']:
    x>37?['fringe_tree','cloud_pine','katsura','weeping_cherry','hosta','bamboo','toad_lily']:
    ['weeping_cherry','cloud_pine','flowering_plum','japanese_maple','fringe_tree','kerria','camellia'];
  const pool:PropId[]=shore?['lotus','floating_heart','water_lily','floating_heart']:
    edge?['forest_grass','red_spider_lily','granite_boulder','anemone_bed','weeping_cherry','sedge']:forest;
  const def=pool[Math.floor(roll(17)*pool.length)];
  items.push({def,x:x+.5,y:y+.5,scale:.851+.297*roll(87)});
}
if(items.length)run({type:'prop',garden:true,items});
for(const e of st.exhibits){
  if(e.aviary)assert.equal(birdStatus(s,e),'');
  for(const a of s.d.animalsIn(e.id))assert(suitability(s,a).score>=90,a.species);
}
setOpeningRules(s,{...d,openingView:{x:33,y:32,span:19,rot:0}});
const code=await openStore().pack(saveSim(playOpening(s)));
writeFileSync('src/content/blossom-valley.zoo.txt',code+'\n');
console.log(st.zooName,st.animals.length,st.props.length,st.staff.length,paths.length,code.length);
