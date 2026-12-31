// node tools/run.mjs tools/coast-redwood.ts [directory]
// Run tools/far-rails.ts afterwards for the walks behind the deep exhibits.
// A Freeform park assembled with the map editor and ordinary player commands.
// Nothing here runs on a visit or over an existing game.
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import type {BarrierId,BuildingId,PropId,Rot,TerrainId} from '../src/core/types.ts';
import {newDesign,isGate,validGround,type ZooDesign} from '../src/content/zoo-design.ts';
import {REGIONS} from '../src/content/regions.ts';
import {REDWOOD_STYLE} from '../src/content/architecture.ts';
import {paintable} from '../src/content/paints.ts';
import {SPECIES} from '../src/content/index.ts';
import {edgeTiles,hEdge,vEdge,tileEdges} from '../src/core/grid.ts';
import {hash2} from '../src/core/rng.ts';
import {createSim,loadSim,saveSim} from '../src/sim/sim.ts';
import {waterAt} from '../src/sim/world.ts';
import {customGame} from '../src/sim/designer.ts';
import {editOpening,playOpening,setOpeningRules} from '../src/sim/opening.ts';
import {suitability} from '../src/sim/suitability.ts';
import {plannedArrival} from '../src/sim/community.ts';
import {connected,frontAccess,viewSpots} from '../src/sim/paths.ts';
import {frontOpen} from '../src/ui/parts.ts';
import {openStore} from '../src/saves.ts';
import {composeMix} from '../src/sim/planting-layout.ts';
import {landscapeMix} from '../src/ui/planting.ts';
import {newWaterside,plazaPrint} from '../src/sim/plaza.ts';
import {printCode,readPrintCode} from '../src/sim/blueprint-code.ts';
import {parkSite} from './park-site.ts';
import {band,any,loose} from './starter-kit.ts';

const out=process.argv[2]??'src/content',n=56;
const d:ZooDesign={
  ...newDesign(),name:'Coast Redwood Lodge',size:n,seed:'Sword Fern',month:5,climate:'temperate',
  region:'redwoods',terrain:'plain',hills:52,water:0,trees:46,clearing:4,
  path:'limestone',border:'stone',manualPaths:true,
  brief:'Cross Fern Creek to the dining terrace at Elk Meadow. Follow the bridge into a grove of old redwoods to watch American black bears.',
};
type Shape=(x:number,y:number)=>boolean;
const box=(a:number,b:number,c:number,h:number):Shape=>(x,y)=>x>=a&&x<=c&&y>=b&&y<=h;
const all=Array.from({length:n*n},(_,i)=>i).filter(t=>validGround(n,t));
const cells=(f:Shape)=>all.filter(t=>f(t%n,(t/n)|0));
const patch=(x:number,y:number,w:number,h:number,k=1)=>loose(x,y,w,h,k);
const elk=any(box(9,18,23,27),box(12,16,20,19),patch(12,21,5.9,5.5),patch(18,18,5.6,4.8));
const bear=any(box(34,20,46,29),box(36,17,44,21),patch(37,20,5,4.6,4),patch(45,23,4.1,5.8,3));
const lawn=any(elk,bear,box(6,28,23,35),box(24,29,34,33),box(32,30,48,35),box(22,42,36,52));
// Single river from the hills, widening beside the garden into a shallow,
// offset pool. Only two short double-width bridge crossings.
const creek=any(
  band([[23,1],[26,5],[24,10],[26,14],[29,18],[27,23],[28,27],[27,31],[24,36],[20,38],[15,38],[8,42],[2,40]],3.2),
  patch(28,19,2.58,3.5,3),patch(15,38,7.7,3.45,7),patch(24,35,2.35,2.1,6),
  patch(23,4,4.3,2.9,7));
const plot=box(13,28,23,34);
const walks=any(
  box(27,47,29,53),box(24,46,32,47),box(23,41,24,47),box(23,41,33,42),
  box(32,38,33,47),box(18,35,19,42),box(19,41,23,42),
  box(8,31,12,32),box(8,29,9,31),box(10,28,11,31),box(8,29,11,29),
  box(24,31,44,32),box(33,30,36,30),box(42,30,45,31),box(44,30,45,37),
  box(40,36,44,37),box(39,36,40,39),box(32,38,39,39),box(37,34,38,39),box(37,32,38,34));
for(const t of all){
  const x=t%n,y=(t/n)|0;
  if(isGate(n,t))continue;
  const wet=creek(x,y)&&!plot(x,y)&&!elk(x,y)&&!bear(x,y);
  if(walks(x,y)&&!plot(x,y))d.marks[t]=wet?'bridge':'path';
  else if(wet)d.marks[t]='fresh';
  else if(lawn(x,y))d.marks[t]='land';
}
const s=createSim(customGame(d,true)),st=s.state,w=st.world;
const site=parkSite({sim:s,staff:(role,x,y)=>site.run({type:'hire',role,x,y})});
const {run,near,at,hire}=site;
const rows=(a:number,b:number)=>Array.from({length:b-a+1},(_,i)=>a+i);
function pen(id:'elk'|'black_bear',name:string,shape:Shape,gx:number,gy:number,fx:number,fy:number){
  const own=new Set(cells(shape)),edge=new Set<number>();
  const gate=hEdge(w,gx,gy);
  for(const t of own)for(const side of tileEdges(w,t%n,(t/n)|0))if(edgeTiles(w,side).some(p=>!own.has(p)))edge.add(side);
  assert(edge.has(gate));
  const window=new Set((id==='elk'?rows(9,23):rows(34,46)).map(x=>hEdge(w,x,gy)));
  // The treehouse looks east from the inner bend of the walk.
  if(id==='elk')for(const y of rows(25,27))window.add(vEdge(w,9,y));
  const by=new Map<BarrierId,number[]>();
  for(const side of edge){
    const q=edgeTiles(w,side).find(t=>own.has(t))!,y=(q/n)|0;
    const material=window.has(side)?'glass_wall':y<(gy-4)?'rock_bluff':'stone_wall';
    if(!by.has(material))by.set(material,[]);
    by.get(material)!.push(side);
  }
  for(const [barrier,edges] of by)run({type:'barrier',barrier,edges});
  const e=st.exhibits.at(-1)!;
  assert.equal(e.tiles.length,own.size);
  run({type:'planFor',exhibit:e.id,species:id});
  run({type:'rename',ref:{type:'exhibit',id:e.id},name});
  if(e.gate!==gate)run({type:'moveGate',exhibit:e.id,edge:gate});
  run({type:'stain',exhibit:e.id,stain:'fir'});
  run({type:'feedingSpot',exhibit:e.id,tile:at(fx,fy)});
  hire('keeper',[gx,gy],[e.id]);
  return e;
}
const paint=(id:TerrainId,test:Shape)=>{
  const tiles=cells(test).filter(t=>!w.path[t]&&!waterAt(w,t));
  if(tiles.length)run({type:'terrain',tiles,terrain:id});
};
const inside=(hab:Shape,shape:Shape):Shape=>(x,y)=>hab(x,y)&&shape(x,y);
const prairie=any(patch(14.8,25,5.2,2.45,8),patch(19.2,23,3.8,2.65,2));
const pool=any(patch(22.4,21.9,1.5,2.65,3),patch(21.5,22.8,1.45,1.7,4));
const cove=any(patch(35,24.8,1.98,3.35,7),patch(37,26,2.6,1.92,5));
for(const [shape,ground] of [[elk,'meadow'],[bear,'redwood_duff']] as const)paint(ground,shape);
paint('sorrel_bed',inside(elk,(x,y)=>y<19+1.5*Math.cos(x/3)||x<10));
paint('redwood_duff',inside(elk,patch(16,16,7,2,6)));
paint('taiga',inside(elk,patch(11,18,4.6,3.35,3)));
paint('prairie',inside(elk,prairie));
paint('mud',inside(elk,patch(21,23.6,2.7,1.4,4)));
paint('fresh',inside(elk,pool));
paint('sorrel_bed',inside(bear,patch(39,23,7.6,5.1,2)));
paint('meadow',inside(bear,patch(40,26.5,5.85,3,5)));
paint('fresh',inside(bear,cove));
for(const [x,y,a,b] of [[12,19,2.8,2.3],[12,19,1.1,.9],[39,19,2.5,2.5],[44,23,1.7,2.6],[10,17,1.8,1.3]]){
  run({type:'sculpt',tiles:cells(patch(x,y,a,b,3)),op:'raise'});
}
const meadow=pen('elk','Elk Meadow',elk,11,28,17,24);
const hollow=pen('black_bear','Berry Hollow',bear,45,30,41,27);
const place=(def:BuildingId,x:number,y:number,rot:Rot=0)=>run({type:'building',def,x,y,rot});
place('cedar_break',16,17);
place('cedar_break',18,16,1);
place('browse_rack',11,22);
place('mud_wallow',19,22);
place('rock_den',42,19);
place('scent_post',44,25);
place('puzzle_feeder',38,24);
const terrace=plazaPrint(newWaterside(s));
const code=printCode(terrace);
assert.notEqual(typeof readPrintCode(code),'string');
run({type:'stamp',x:13,y:28,rot:0,print:terrace});
place('cedar_hide',37,30);
place('tree_house',7,27);
console.log('Placed',st.buildings.length,'buildings',meadow.tiles.length,hollow.tiles.length);


// A small forecourt and two quieter service areas behind the boardwalk.
place('keeper_station',10,33,2);
place('keeper_station',42,33,2);
place('gift_shop',25,48,2);
place('info_booth',30,48,2);
place('restroom',31,48,2);
place('restroom',34,33,2);
place('first_aid',25,45);
place('trail_sign',29,46,0);
near('orchard_cart',41,36,5);
near('vet_hospital',35,41,6,2);
for(const [x,y] of [[10,31],[33,31],[44,32],[37,38],[26,42],[29,47]]){
  near('bin',x,y,3,1);
  near('bench',x+1,y,3,2);
  near('lamp',x,y+1,4);
}
for(const [x,y] of [[34,32],[29,47]])near('drinking_fountain',x-1,y,4);
for(const [x,y] of [[25,31],[37,33],[18,36],[18,41],[24,44],[32,44],[29,51]])near('lamp',x,y,2);
for(const [x,y] of [[18,31],[42,31],[29,46]])hire('groundskeeper',[x,y]);
hire('vet',[33,38]);
hire('keeper',[26,32]);
run({type:'growth',target:500});
const garden=landscapeMix(REGIONS.redwoods.landscape);
garden.blend={v:1,breadth:150,weights:{coast_redwood:6,vine_maple:2,sword_fern:7,nurse_log:1}};
run({type:'district',id:0,plan:{name:'Fern Creek',style:REDWOOD_STYLE,held:[],
  buildings:st.buildings.filter(b=>paintable(b.def)).map(b=>b.id),
  paths:cells((x,y)=>!!w.path[at(x,y)]&&!waterAt(w,at(x,y))),paving:'mixed',garden}});
// Lay out the far edges and feeding routes first. Both groups use
// their usual sex-specific models and the normal adoption checks.
for(const [e,id,females,males] of [[meadow,'elk',5,2],[hollow,'black_bear',1,1]] as const){
  const plan=plannedArrival(s,e,id,false,{females,males,youngFemales:0,youngMales:0});
  assert(plan.cmd,plan.reason);
  run(plan.cmd);
  run({type:'standingPlan',herds:[{exhibit:e.id,species:id,plan:{keep:females+males,extra:'ask'}}]});
  console.log(e.name,'views',viewSpots(s,e.id).filter(t=>connected(s,t)).length,'food',e.foodAt,'herd',s.d.animalsIn(e.id).length);
}
for(const b of st.buildings)assert(frontOpen(s,b),b.def+' '+b.x+' '+b.y+' '+frontAccess(s,b).reason);
console.log('Access verified');


// Camera control from the real construction sequence, before the final
// fit-out. Use the same doors, staff, residents, time, ground and sunlight.
setOpeningRules(s,{...d,openingView:{x:19,y:28.4,span:22,rot:1}});
const bare=loadSim(saveSim(s));
bare.apply({type:'district',id:1,plan:null});
for(const b of bare.state.buildings)if(paintable(b.def)){
  const change=b.facade?bare.apply({type:'renovate',building:b.id,facade:null,coat:null}):bare.apply({type:'paint',building:b.id,coat:null});
  assert(change.ok||(!b.facade&&!b.paint),b.def+' '+change.reason);
}
const before=playOpening(bare);
// The animal side uses two different planting densities. Leave the
// actual feed route and the ground by the front windows open.
function one(def:PropId,x:number,y:number,scale=1,rot?:number){
  const r=s.apply({type:'prop',items:[{def,x:x+.5,y:y+.5,scale,rot:rot??hash2(x,y,6)*6.28}],garden:true});
  assert(r.ok,[def,x,y,r.reason].join(' '));
}
function plant(shape:Shape,ids:PropId[]=garden.ids,layout=garden.layout!,density=garden.density){
  const items=composeMix(s,cells(shape),ids,layout,density,ids===garden.ids?garden.blend:undefined);
  if(items.length)run({type:'prop',items,garden:true});
}
for(const [x,y,k] of [[10,18,.87],[13,17,1.07],[20,16,1.14],[23,19,.94],[9,24,1.02],[34,20,1.14],[40,17,1.09],[46,20,1.16],[46,27,.92],[37,18,1.07]])
  one('coast_redwood',x,y,k);
for(const [x,y] of [[13,21],[18,18],[35,22],[44,26],[42,23]])one('nurse_log',x,y,.97,.85);
for(const [x,y] of [[21,21],[10,20],[13,20],[35,20],[33,23],[43,23],[36,21],[42,24],[44,28],[42,22],[45,20],[40,18],[40,25],[37,22]])one('granite_boulder',x,y,1.08);
one('redwood_snag',19,19);one('redwood_snag',39,21,1.1);
one('berry_bush',41,24,1.13);one('berry_bush',38,23);
plant(inside(elk,(x,y)=>y<=20||x<=10));
plant(inside(bear,(x,y)=>y<23||x>=44&&y<28));
plant(inside(elk,(x,y)=>y>=21&&y<=26&&(x<13||x>=20)),['wood_sorrel','sword_fern','trillium'],'open','natural');
plant(inside(bear,(x,y)=>y>=22&&y<29&&(x<39||x>42||y<25)),['wood_sorrel','sword_fern','berry_bush','salmonberry'],'layered','natural');
// Clusters of specimens frame clear cuts through the woods. The near
// bank stays low enough to see over to the creek and the opposite ridge.
const outside=(f:Shape):Shape=>(x,y)=>!plot(x,y)&&!elk(x,y)&&!bear(x,y)&&f(x,y);
for(const [x,y,k] of [[12,28,1.11],[12,33,1.04],[8,35,1.19],[23,29,1.07],[31,29,1.03],[32,27,1.16],[33,35,.95],[46,32,1.04],[47,35,1.1],[21,45,.95],[35,45,1.09],[22,49,1.1],[34,51,1.04]])one('coast_redwood',x,y,k);
for(const [x,y,k] of [[26,44,1.15],[30,44,1],[17,35,.95],[20,35,.91],[33,29,.99],[35,36,1.07],[43,35,.98],[11,34,.95],[22,47,.93]])one('vine_maple',x,y,k);
const grove=outside((x,y)=>y<28||y<39&&(x<=11||x>=46)||y>40&&(x<=21||x>=35)||x>30&&x<=34&&y>33&&y<38);
plant(grove);
plant(outside((x,y)=>!grove(x,y)&&y<=52),['sword_fern','trillium','wood_sorrel','maidenhair','monkeyflower','salmonberry'],'layered','lush');
plant(outside((x,y)=>x<=32&&y<=46),['sedge','soft_rush','monkeyflower','water_lily','granite_boulder','maidenhair'],'margin','natural');

import {dinnerViews} from '../src/sim/terrace.ts';
import {viewLine} from '../src/sim/views.ts';
import {habitatMeasures} from '../src/sim/suitability.ts';
const store=openStore(),text=await store.pack(saveSim(playOpening(s)));
const live=loadSim(await store.unpack(text));
assert.equal(saveSim(editOpening(live)),saveSim(s));
assert.deepEqual(live.state.animals.map(a=>[a.id,a.x,a.y]),before.state.animals.map(a=>[a.id,a.x,a.y]));
for(const e of live.state.exhibits){
  const herd=live.d.animalsIn(e.id),a=herd[0],sp=SPECIES[a.species];
  const score=suitability(live,a);
  console.log(e.name,herd.length,sp.name,score.score.toFixed(1),viewLine(live,e.id));
  console.log(score.parts.filter(p=>p.advice).map(p=>[p.key,p.score.toFixed(1),p.advice]));
  console.log('Metrics',JSON.stringify(habitatMeasures(live,a)).slice(0,480));
  assert(herd.length>=sp.groupMin&&herd.every(a=>suitability(live,a).score>=90));
}
const report=dinnerViews(live,live.state.buildings.find(b=>b.def==='cedar_terrace')!);
console.log('Sighting',report.outlook,report.present,report.tables);
assert.equal(report.outlook[0]?.count,4);
for(const b of live.state.buildings)assert(frontOpen(live,b),b.def+' '+frontAccess(live,b).reason);
mkdirSync(out,{recursive:true});
writeFileSync(join(out,'coast-redwood.zoo.txt'),text+'\n');
if(out!=='src/content'){
  writeFileSync(join(out,'waterside-terrace.blueprint.txt'),code+'\n');
  writeFileSync(join(out,'before.zoo.txt'),await store.pack(saveSim(before))+'\n');
}
console.log(d.name,st.animals.length,st.exhibits.length,st.props.length,st.buildings.length,st.staff.length,text.length);
