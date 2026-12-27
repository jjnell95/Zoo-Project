// An editable collection of habitats for the new species and an example
// of a show the player can re-cast, rehearse or move into the home tank.
// Rebuild with node tools/run.mjs tools/tidewater.ts
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import type { BuildingId, PropId, Rot, SpeciesId } from '../src/core/types.ts';
import { LAGOON_ANIMALS } from '../src/content/ids.ts';
import { newDesign, isGate, validGround, type ZooDesign } from '../src/content/zoo-design.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { customGame } from '../src/sim/designer.ts';
import { openStore } from '../src/saves.ts';
import { debut } from '../src/core/marine.ts';
import { newEnclosure, habitatPrint, habitatSize } from '../src/sim/habitat-print.ts';
import { arrangeReef } from '../src/sim/arrange-exhibit.ts';
import type { Seascape } from '../src/sim/reef.ts';
import { plannedArrival, isCommunity } from '../src/sim/community.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { doorways } from '../src/sim/gallery.ts';
import { connected, pathDistance, viewSpots } from '../src/sim/paths.ts';
import { suitability } from '../src/sim/suitability.ts';
import { editOpening, playOpening, setOpeningRules } from '../src/sim/opening.ts';
import { inBusiness } from '../src/sim/shows.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { composeMix } from '../src/ui/planting-layout.ts';
import { visitorReport } from '../src/sim/guest-report.ts';
import { servicePlan, reviewServices } from '../src/sim/service-plan.ts';
import { nearestExhibit } from '../src/sim/feedings.ts';
import { events, calendar } from '../src/sim/visitor-events.ts';
import { parkSite } from './park-site.ts';
import { band, loose } from './starter-kit.ts';

type Patch=[name:string,ids:SpeciesId[],garden?:Seascape];
const banks:Patch[][]=[
  [
    ['Flooded forest',['arowana','motoro'],'forest'],['River giants',['arapaima'],'channel'],
    ['Red water',['piranha'],'cove'],['Insect hunters',['archerfish'],'islets'],
    ['Rio Negro',['discus','cardinal_tetra','blue_ram'],'ridges'],
  ],[
    ['Kelp sentry',['garibaldi'],'forest'],['Copper bells',['sea_nettle'],'channel'],
    ['Cape beach',['fur_seal']],['Blue warning',['blue_ring'],'islets'],['Walking sharks',['epaulette'],'cove'],
  ],[
    ['Silver pass',['barracuda'],'ridges'],['Ribbon garden',['ribbon_eel'],'forest'],
    ['Spinner sound',['spinner_dolphin'],'channel'],['Little lanterns',['pajama_cardinal'],'islets'],
    ['Deep water',['risso'],'cove'],
  ],[
    ['Parrotfish ledge',['parrotfish','royal_gramma'],'ridges'],['Turtle grotto',['hawksbill','bannerfish'],'lagoon'],
    ['Cleaning station',['yellow_tang','regal_angelfish','cleaner_wrasse'],'channel'],
    ['Mandarin court',['mandarinfish'],'islets'],['Butterfly bay',['copperband'],'forest'],
  ],
];
const n=96,mid=n/2;
const d:ZooDesign={
  ...newDesign(),name:'Tidewater Gardens',size:n,seed:'Tidal creek',climate:'tropical',
  terrain:'plain',region:'rainforest',patches:{},path:'boardwalk',border:'timber',
  hills:12,water:0,trees:31,clearing:4,wishlist:['spinner_dolphin','hawksbill','fur_seal','epaulette'],
  brief:'Walk beneath the turtles and parrotfish on the Reef Trail. Rehearse a dolphin show, explore the fur seal beach or copy a planted reef into your own zoo.',
};
const canvas=createSim(customGame(d,true));
const pier=(x:number,i:number)=>i<2?25+Math.round(2.4*Math.sin(x/12)):64+Math.round(2*Math.cos((x-mid)/9));
const beds=banks.flatMap((bank,i)=>bank.map(([name,ids,garden],j)=>{
  if(ids.length>1)assert.ok(isCommunity(ids),name);
  const [id,...peers]=ids;
  const q=newEnclosure(canvas,id);
  q.shape=(i+j)%2||id==='spinner_dolphin'?'soft':'oval';
  if(id==='fur_seal')q.shore=true;
  if(peers.length)q.neighbors=peers;
  q.name=name;
  if(id==='spinner_dolphin'||id==='risso'||id==='arapaima')q.foliage=1.28;
  Object.assign(q,habitatSize(id,q.shape,false,peers));
  q.width=Math.max(q.width,9+(i+j)%3);
  q.depth=Math.max(q.depth,7+(i+j*3)%3);
  q.variation=i*5+j;
  q.surface=d.path;q.edging=d.border;q.lamps=true;
  const l=habitatPrint(canvas,q)!;
  let print=l.print;
  if(garden){
    const bed=arrangeReef(canvas,q,l,garden);
    if(typeof bed==='string')throw Error(name+' '+bed);
    print=bed.layout.print;
  }
  const rot:Rot=i%2?2:0,p=turnPrint(print,rot);
  const cx=(i===3?[10,27,63,76,88]:[10,27,48,69,86])[j],cy=pier(cx,i);
  const x=cx-Math.floor(p.w/2),y=i%2?cy+2:cy-p.h;
  return {print,p,x,y,cx,cy,rot,name,ids};
}));

const creek=band([[1,43],[23,41],[43,47],[59,44],[76,40],[94,45]],3.7);
const island=loose(57,44,11,1.53,4),lake=loose(22,45,14,2.07,9);
const entry=band([[48,94],[48,86],[43,80],[40,75],[40,65]],3.12);
const back=band([[48,91],[54,82],[55,75],[54,65]],2.24);
for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
  if(!validGround(n,x+n*y)||isGate(n,x+n*y))continue;
  const water=creek(x,y)||lake(x,y)||island(x,y)||y<7+Math.round(2*Math.cos(x/8));
  const across=[0,2].some(i=>Math.abs(y-pier(x,i))<=1)&&x>=4&&x<n-4;
  const along=(Math.abs(x-37)<1.4||Math.abs(x-58)<1.4||x===4||x===n-5)&&y>=pier(x,0)&&y<=pier(x,2);
  if(across||along||entry(x,y)||back(x,y))d.marks[x+n*y]=water?'bridge':'path';
  else if(water)d.marks[x+n*y]='fresh';
  else if(Math.abs(x-47)<9&&y>65&&y<74)d.marks[x+n*y]='land';
}
const built=new Set<number>();
for(const {p,x,y,name} of beds)for(let i=0;i<p.h*p.w;i++){
  const t=x+i%p.w+(y+Math.floor(i/p.w))*n;
  assert.ok(!built.has(t),name+' overlaps '+t%n+','+Math.floor(t/n));
  built.add(t);
  d.marks[t]=p.path[i]?'path':'land';
}

const sim=createSim(customGame(d,true)),s=sim.state;
const site=parkSite({sim,staff:(role,x,y)=>{site.run({type:'hire',role,x,y});}});
const {run,near}=site;
for(const {print,x,y,rot,name,ids} of beds){
  try{run({type:'stamp',x,y,rot,print});}catch(e){throw Error(name+' '+x+','+y+' '+e);}
  const ex=s.exhibits.at(-1)!;
  const spots=viewSpots(sim,ex.id).filter(t=>connected(sim,t));
  assert.ok(spots.length,name+' has no path');
  const t=spots[spots.length>>1];
  site.hire(ex.tank?'aquarist':'keeper',[t%n,Math.floor(t/n)],[ex.id]);
  for(const id of ids){
    const arrival=plannedArrival(sim,ex,id);
    assert.ok(arrival.cmd,id+' '+arrival.reason);
    run(arrival.cmd);
  }
}
const stadium=near('show_stadium',46,68,5,2);
const tank=s.exhibits.find(e=>e.name==='Spinner sound')!;
run({type:'marineProgram',building:stadium.id,program:{...debut(),title:'Spirals in the sound',tank:tank.id,days:'monthly',
  acts:['parade','look','wave','twist','bow']}});
assert.ok(inBusiness(sim,stadium));
run({type:'guestLimit',limit:800});
const dates=[{building:stadium.id,next:200}];
for(const [x,y,next] of [[14,26,430],[46,22,510],[73,61,590]]){
  const stage=near('encounter',x,y,9);
  const exhibit=nearestExhibit(sim,stage);
  assert.ok(exhibit);
  site.hire('educator',site.outside(stage.def,stage.x,stage.y,stage.rot),[exhibit]);
  run({type:'talkInterval',building:stage.id,days:30});
  dates.push({building:stage.id,next});
  console.log('Talk',sim.d.byId.exhibit(exhibit)!.name);
}
run({type:'eventDates',dates});
for(const {building} of dates)run({type:'featureEvent',building,on:true});
for(const [x,y] of [[37,25],[58,26],[37,63],[58,65],[48,88]] as const){
  const stalls:BuildingId[]=['refill_station','bin','lamp','forest_table',x<48?'snack_kiosk':'lemonade'];
  for(const id of stalls)near(id,x,y);
  const t=s.world.path.findIndex((p,t)=>p&&Math.hypot(x-t%n,y-Math.floor(t/n))<3);
  for(const role of ['vet','educator','groundskeeper'] as const)site.hire(role,[t%n,Math.floor(t/n)]);
}
for(const id of ['coral_nursery','quiet_garden','fish_chips'] as const)near(id,50,83);
// Lead guests from the stadium through two planted tanks and back to the coastal path.
const row=69*n,walk:number[]=[];
for(let x=5;x<=39;x++)if(x>14&&x<22||x>32&&x<39)walk.push(x+row);
run({type:'path',path:'boardwalk',edging:'timber',tiles:walk});
const stops:number[]=[];
for(const [name,a,b,style] of [['Turtle grotto',23,32,'lagoon'],['Parrotfish ledge',6,14,'brass']] as const){
  const exhibit=s.exhibits.find(e=>e.name===name)!.id;
  run({type:'gallery',exhibit,gallery:{from:row+a,to:row+b,style}});
  run({type:'viewPlan',exhibit,plan:{pace:'regular',inside:true}});
  stops.push(exhibit);
}
run({type:'trail',plan:{name:'Reef Trail',color:'lagoon',offer:'featured',stops,markers:'fin'}});
// Follow the boardwalk with a small understory, then taller groves
// behind each curve. Leave the beach, stadium doors and paths clear.
function garden(where:(x:number,y:number)=>boolean, mix:PropId[],margin=false){
  const tiles:number[]=[];
  for(let y=3;y<n-4;y++)for(let x=3;x<n-3;x++){
    if(where(x+.5,y+.5)&&site.free(x,y))tiles.push(y*n+x);
  }
  const items=composeMix(sim,tiles,mix,margin?'margin':'layered','lush')
    .filter(p=>sim.preview({type:'prop',items:[p]}).ok);
  if(items.length)run({type:'prop',items});
}
garden((x,y)=>x>14&&x<39&&y>=67&&y<73,
  ['royal_palm','banana','monstera','elephant_ear','maidenhair','bromeliad']);
const grove=loose(48,75,8,1.31,49);
garden((x,y)=>grove(x,y)||x>=39&&x<=56&&y>=67&&y<71||Math.abs(x-48)<5&&y>75&&y<84,
  ['coconut','royal_palm','banana','monstera','elephant_ear','philodendron','hibiscus','bromeliad','maidenhair']);
garden((x,y)=>[0,2].some(i=>Math.abs(pier(x,i)-y)<4.6)||Math.abs(x-37)<2.6||Math.abs(x-58)<2.6,
  ['fan_palm','tree_fern','banana','saw_palmetto','maidenhair','cycad','elephant_ear','bromeliad']);
garden((_x,y)=>y>35&&y<53,['tree_fern','banana','monstera','papyrus','reeds','cattail','water_lily'],true);
// Survey after planting so a new counter can only occupy clear ground.
for(const [need,def,count] of [
  ['bladder','family_room',3],['bladder','restroom',9],
  ['hunger','rainforest_cafe',2],['hunger','orchard_cart',6],
  ['thirst','drinking_fountain',6],['energy','bench',6]
] as const){
  const r=visitorReport(sim),sites=servicePlan(sim,r,need,def,{count});
  if(!sites.length)continue;
  const review=reviewServices(sim,r,need,def,sites);
  assert.equal(review.props,0);
  run(review.cmd);
  console.log(def,sites.length,Math.round(100*review.covered/r.paths.length)+'%');
}
const openingView={x:48,y:65,span:22,rot:0 as Rot};
setOpeningRules(sim,{...d,openingView});
const store=openStore(),code=await store.pack(saveSim(playOpening(sim)));
const live=loadSim(await store.unpack(code));
assert.equal(saveSim(editOpening(live)),saveSim(sim));
assert.equal(pathDistance(live,row+5,row+39),34);
for(const id of stops){
  const e=live.d.byId.exhibit(id)!;
  assert.ok(e.viewPlan?.inside&&e.gallery&&doorways(live,e.gallery).every(q=>q.open&&q.linked));
}
assert.deepEqual(live.state.trails?.[0].stops,stops);
const bill=events(live);
assert.ok(bill.every(p=>!p.issue));
assert.equal(new Set(bill.map(q=>q.home?.id)).size,4);
assert.equal(calendar(bill,0).conflicts,0);
const report=visitorReport(live);
for(const item of Object.values(report.service))assert.ok(item.covered/report.paths.length>.87,item.need);
for(const b of s.buildings)assert.ok(frontOpen(live,b),b.def);
for(const e of s.exhibits){
  const fit=Math.min(...live.d.animalsIn(e.id).map(a=>suitability(live,a).score));
  assert.ok(fit>=94,e.name+' '+fit);
}
assert.deepEqual(new Set(s.animals.map(a=>a.species)),new Set(LAGOON_ANIMALS));
writeFileSync('src/content/tidewater.zoo.txt',code+'\n');
console.log(d.name,s.animals.length,s.exhibits.length,s.props.length,code.length);
