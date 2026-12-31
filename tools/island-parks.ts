// node tools/run.mjs tools/island-parks.ts [output directory]
// Run tools/far-rails.ts afterwards for the walks behind the deep exhibits.
// Regenerate the playable tours through ordinary construction, adoption
// and staffing commands. The drawings are also editable in Custom zoo.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import type { BuildingId, PropId, Rot, SpeciesId } from '../src/core/types.ts';
import type { IslandAnimal } from '../src/content/ids.ts';
import { isGate, newDesign, validGround, type ZooDesign } from '../src/content/zoo-design.ts';
import { SPECIES } from '../src/content/index.ts';
import { hEdge } from '../src/core/grid.ts';
import { hash2 } from '../src/core/rng.ts';
import { waterAt } from '../src/sim/world.ts';
import { openStore } from '../src/saves.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { customGame } from '../src/sim/designer.ts';
import { editOpening, playOpening, setOpeningRules } from '../src/sim/opening.ts';
import { naturePlan } from '../src/sim/nature-plans.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { suitability } from '../src/sim/suitability.ts';
import { layout } from '../src/sim/layout.ts';
import { connected, frontAccess, viewSpots } from '../src/sim/paths.ts';
import { wetAt } from '../src/sim/animal-nav.ts';
import { birdStatus, walkLines } from '../src/sim/aviary.ts';
import { galleryLines } from '../src/sim/gallery.ts';
import { nearestExhibit } from '../src/sim/feedings.ts';
import { watchViews } from '../src/sim/watch.ts';
import { composeMix } from '../src/sim/planting-layout.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { parkSite } from './park-site.ts';
import { band, loose } from './starter-kit.ts';

const out=process.argv[2]??'src/content';
type Plot=[animal:IslandAnimal,x:number,lastRow:number,passage?:'aviary'|'brass'|'lagoon'];
type Pin=[x:number,y:number];
const coast:Plot[]=[
  ['right_whale',24,62],['sumatran_tiger',5,62],['harpy_eagle',52,62],
  ['pilot_whale',4,42],['mako',27,42,'brass'],['great_hammerhead',48,42,'lagoon'],
  ['fin_whale',4,21],['fossa',29,21],['gray_whale',43,21],
];
const isles:Plot[]=[
  ['irrawaddy',4,52],['bowmouth',22,52,'lagoon'],['spiny_lobster',39,52],['spotted_jelly',50,52],
  ['quokka',5,33],['numbat',18,33],['cowfish',34,33,'brass'],['porcupinefish',47,33,'lagoon'],
  ['tree_kangaroo',4,15],['proboscis_monkey',18,15],['crowned_pigeon',34,15,'aviary'],['bali_myna',47,15,'aviary'],
];
async function build(ocean:boolean){
  const n=ocean?72:64,name=ocean?'Whale Coast':'Emerald Isles';
  const d:ZooDesign={
    ...newDesign(),name,size:n,seed:ocean?'South Passage':'Myna River',month:4,
    climate:ocean?'coastal':'tropical',region:ocean?'headland':'rainforest',
    hills:12,terrain:'plain',water:0,trees:36,clearing:5,
    path:ocean?'boardwalk':'flagstones',border:ocean?'rope':'stone',manualPaths:true,
    brief:ocean?'Watch a southern right whale and her calf from the pier. Follow the sharks underwater or look for a tiger cub in the shade.':
      'Follow the treetop trail through two walk-in aviaries. Explore the reef tunnels, ride a manta glider and see the dolphins at Pearl Inlet.',
  };
  const draft=createSim(customGame(d,true));
  const plots=(ocean?coast:isles).map(([id,x,last,passage])=>{
    const pen=naturePlan(draft,id);
    if(passage==='aviary')Object.assign(pen,{shape:'box',hills:false,fence:'glass_wall',pool:'left'});
    const {print}=habitatPrint(draft,pen)!;
    return {id,x,y:last-print.h+1,passage,print};
  });

  // The creek crosses each guest circuit several times. Mark the dry
  // sites for facilities in advance and leave the ridges wooded.
  const water=ocean?[
    band([[1,24],[13,25],[20,24],[28,26],[45,24],[63,25],[70,27]],2.1),
    loose(32,6,4.8,1.43),loose(66,10,4.3,.49),
    loose(11,46,6.9,2.4),loose(60,47,5,2.5),loose(61,67,7,2.6),
  ]:[
    band([[1,20],[12,19],[25,20],[33,18],[40,19],[55,20],[63,17]],2.3),
    band([[1,37],[11,37],[23,36],[31,37],[41,39],[54,38],[64,40]],1.65),
    loose(51,38,5.4,1.6),loose(11,57,7,2.5),loose(54,57,6.5,1.92),
  ];
  const walks=ocean?[
    band([[5,41],[3,49],[4,55],[4,61]],2.2),
    band([[56,43],[52,46],[50,51],[50,56],[51,61]],2.2),
    band([[66,41],[68,47],[67,57],[66,61]],2.2),
  ]:[
    band([[4,15],[4,19],[3,27],[4,34],[3,42],[3,52]],2.1),
    band([[16,15],[15,20],[16,26],[16,33],[18,39],[20,46],[20,52]],2.25),
    band([[58,15],[56,20],[58,25],[57,33],[60,41],[60,51]],2.15),
    band([[36,52],[36,55],[32,58],[32,61]],2.6),
  ];
  for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
    const t=y*n+x;
    if(!validGround(n,t)||isGate(n,t))continue;
    const wet=water.some(p=>p(x+.5,y+.5));
    const path=walks.some(p=>p(x+.5,y+.5))||(ocean?
      x>=4&&x<=66&&[20,21,41,42,61,62].includes(y)||
      y>=21&&y<=42&&[3,25,26,45,46,47,66,67].includes(x)||
      y>=24&&y<=25&&x>=18&&x<=46||y===45&&x>=47&&x<=58||
      y>42&&y<62&&[21,22,46,47].includes(x)||
      y>=62&&y<=66&&[21,22,30,31,37,38,46,47].includes(x)||
      y>=65&&y<=66&&x>=16&&x<=51||y>=66&&x>=33&&x<=39:
      x>=3&&x<=59&&[14,15,32,33,51,52].includes(y)||
      y>=6&&y<15&&[33,45,46,58].includes(x)||
      y>=15&&y<=33&&[31,32,33,43,44,46,56].includes(x)||
      y>=33&&y<=52&&[19,20,21,36,37,48,49].includes(x)||
      y>=52&&y<=56&&[18,19,28,29,37,38,46].includes(x)||
      y>=55&&y<=56&&x>=18&&x<=46||y>=56&&x>=30&&x<=34);
    if(path)d.marks[t]=wet?'bridge':'path';
    else if(wet)d.marks[t]=ocean?'salt':'fresh';
    else if(y>=(ocean?20:14)&&y<n-3)d.marks[t]='land';
  }
  if(ocean){
    for(const [x,y,w,h] of [[17,43,4,4],[19,22,3,2],[20,54,2,3],[55,43,3,2]]){
      for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++)d.marks[i+j*n]='land';
    }
  }
  for(const {x,y,print:p} of plots)for(let i=0;i<p.w*p.h;i++){
    const t=x+i%p.w+n*(y+Math.floor(i/p.w));
    assert(validGround(n,t),p.name);
    d.marks[t]=p.path[i]?'path':'land';
  }
  const s=createSim(customGame(d,true)),st=s.state,w=st.world;
  const site=parkSite({sim:s,staff:(role,x,y)=>{site.run({type:'hire',role,x,y});}});
  const {run,near,hire,at}=site;
  const homes=new Map<SpeciesId,number>();
  for(const {id,x,y,passage,print} of plots){
    console.log('Opening',id,x,y,print.w,print.h);
    run({type:'stamp',x,y,rot:0,print});
    const e=st.exhibits.at(-1)!;
    homes.set(id,e.id);
    if(passage==='aviary'){
      const gate=Array.from({length:print.w},(_,i)=>hEdge(w,x+i,y))
        .find(edge=>s.preview({type:'moveGate',exhibit:e.id,edge}).ok);
      assert(gate);
      run({type:'moveGate',exhibit:e.id,edge:gate});
      const row=walkLines(s,e).find(q=>q.linked===2&&q.r.to-q.r.from===print.w-1&&
        e.tiles.filter(t=>Math.floor(t/n)===Math.floor(q.r.from/n)).every(t=>!s.d.buildingAt[t]&&!wetAt(s,t))&&q.offset<4);
      assert(row);
      const tiles=Array.from({length:print.w},(_,i)=>row.r.from+i);
      if(tiles.some(t=>s.d.propsAt.get(t)?.length))run({type:'bulldoze',tiles,what:'props'});
      run({type:'aviary',exhibit:e.id,route:{...row.r,closed:false}});
    }else if(passage){
      const routes=galleryLines(s,e,passage);
      const through=routes.find(q=>q.axis==='across'&&q.linked&&q.open===2&&!q.obstacle);
      assert(through,id+' needs a through gallery');
      run({type:'gallery',exhibit:e.id,gallery:through.gallery,clear:true});
      run({type:'viewPlan',exhibit:e.id,plan:{pace:'regular',inside:true}});
    }
    const views=viewSpots(s,e.id).filter(t=>connected(s,t));
    assert(views.length,e.name);
    const t=views[views.length>>1];
    hire(e.tank?'aquarist':'keeper',[t%n,Math.floor(t/n)],[e.id]);
    const arrival=plannedArrival(s,e,id);
    assert(arrival.cmd,id+' '+arrival.reason);
    run(arrival.cmd);
    const count=s.d.animalsIn(e.id).length;
    run({type:'standingPlan',herds:[{exhibit:e.id,species:id,plan:{keep:count,extra:'ask'}}]});
  }
  const trail=(name:string,color:'lagoon'|'ochre'|'fern',markers:'paw'|'leaf'|'fin',...ids:SpeciesId[])=>
    run({type:'trail',plan:{name,color,offer:'featured',markers,stops:ids.map(id=>homes.get(id)!)}});
  const stand=(def:BuildingId,x:number,y:number,rot:Rot=0)=>{
    assert(site.pick(def,x,y,rot),[def,x,y,rot].join(' '));
    return st.buildings.at(-1)!;
  };
  if(ocean){
    trail('Song of the Giants','lagoon','fin','right_whale','pilot_whale','fin_whale','gray_whale');
    trail('Eyes in the Green','fern','paw','sumatran_tiger','fossa','harpy_eagle');
    trail('Shark Passage','ochre','fin','mako','great_hammerhead');
    stand('whale_watch',33,63);
    stand('whale_watch',19,22);
    stand('predator_hide',20,54,3);
    stand('predator_hide',55,43);
  }else{
    trail('Through the Canopy','fern','leaf','tree_kangaroo','proboscis_monkey','crowned_pigeon','bali_myna');
    trail('Reef Windows','lagoon','fin','spiny_lobster','spotted_jelly','porcupinefish','cowfish','bowmouth');
    trail('Island Families','ochre','paw','irrawaddy','quokka','numbat');
  }
  run({type:'growth',target:ocean?430:370});
  const pin=(def:BuildingId,x:number,y:number,rot:Rot=0)=>near(def,x,y,10,rot);
  if(ocean){
    stand('manta_gliders',17,43,2);pin('coconut_cafe',40,63,2);
    stand('ranger_club',29,22,2);pin('coral_nursery',46,23);pin('firefly_glade',50,51);
    pin('wildlife_studio',32,22,2);pin('rainforest_cafe',15,44,2);
    pin('vet_hospital',25,22,2);pin('first_aid',31,67);
  }else{
    pin('manta_gliders',22,57,2);pin('coconut_cafe',32,53,2);
    pin('ranger_club',34,57);pin('coral_nursery',42,34,2);pin('firefly_glade',26,16,2);
    pin('wildlife_studio',24,34,2);pin('rainforest_cafe',36,16,2);
    pin('vet_hospital',30,24);pin('first_aid',28,57);
  }
  pin('info_booth',n/2-3,n-5);pin('gift_shop',n/2+3,n-5);
  const talks:Pin[]=ocean?[[10,63],[34,43],[56,22]]:[[10,53],[19,34],[38,16]];
  for(const [i,[x,y]] of talks.entries()){
    const b=near('encounter',x,y,7,2),exhibit=nearestExhibit(s,b);
    assert(exhibit,'no nearby stage for '+x+' '+y);
    hire('educator',site.outside(b.def,b.x,b.y,b.rot),[exhibit]);
    run({type:'eventDates',dates:[{building:b.id,next:180+i*190}]});
  }
  const squares:Pin[]=ocean?
    [[8,21],[36,20],[59,21],[17,42],[45,41],[65,42],[11,61],[36,65],[55,62]]:
    [[7,15],[27,15],[49,15],[16,32],[33,33],[53,33],[18,51],[32,56],[47,52]];
  for(const [i,[x,y]] of squares.entries()){
    if(i%2===1||!i)pin('keeper_station',x+1,y);
    for(const service of ['restroom','refill_station','bench','lamp','bin','picnic_table'] as const)pin(service,x,y);
    pin((['lemonade','orchard_cart','snack_kiosk'] as const)[i%3],x,y);
    hire('groundskeeper',[x,y]);
    if(i===1||i===7)hire('vet',[x,y]);
  }
  // A beacon at the junction of the two underwater crossings, cascades
  // on the river bends and matching archways at the head of each trail.
  if(ocean){
    pin('whale_fountain',27,63);pin('lighthouse',45,38);pin('rock_falls',8,44,2);
    pin('flower_arch',21,58);pin('mist_arch',47,44);pin('gazebo',16,22,2);
  }else{
    pin('whale_fountain',16,53);pin('rock_falls',22,16,2);pin('rock_falls',10,35,2);
    pin('flower_arch',46,15);pin('flower_arch',16,27);pin('mist_arch',36,43);
  }
  for(const [x,y] of squares){
    pin('lamp',x+3,y);pin('lamp',x-3,y);
  }

  // Lay the tall trees first. Combine groups of related trees with
  // occasional specimen palms, and keep the plaza and rails open.
  const canopy:PropId[]=ocean?
    ['moreton_fig','norfolk_pine','royal_palm','silk_tree','rainbow_gum','frangipani','golden_shower']:
    ['moreton_fig','lychee','orchid_tree','rainbow_gum','golden_shower','silk_tree','royal_palm'];
  const fringe:PropId[]=['fan_palm','frangipani','lipstick_palm','tree_fern','bottlebrush','royal_palm'];
  const trees:{def:PropId;x:number;y:number;scale:number}[]=[];
  const shore=(x:number,y:number)=>waterAt(w,at(x,y));
  for(let y=3;y<n-3;y++)for(let x=3;x<n-3;x++){
    if(!site.free(x,y)||shore(x,y))continue;
    const roll=(k:number)=>hash2(x,y,st.seed+k),patch=hash2(x>>2,y>>2,st.seed+807);
    const rail=!!s.d.exhibitAt[at(x,y-1)]||!!s.d.exhibitAt[at(x-1,y)];
    const waterside=shore(x-1,y)||shore(x,y-1)||shore(x+1,y)||shore(x,y+1);
    const lane=w.path[at(x-1,y)]||w.path[at(x+1,y)]||w.path[at(x,y-1)]||w.path[at(x,y+1)];
    const parkway=y>=(ocean?61:51);
    if(roll(908)>(rail?.18:parkway?.48:waterside?.46:lane?.26:.31)+.13*patch)continue;
    const small=rail||(lane||waterside)&&roll(989)<.35;
    const mix=small?fringe:canopy;
    const family=Math.floor((roll(179)>.65?roll(951):patch)*mix.length);
    const def=parkway&&roll(327)<.55?'royal_palm':mix[family];
    trees.push({def,x:x+.5,y:y+.5,scale:.94+roll(322)*.21});
  }
  if(trees.length){
    const can=run({type:'prop',items:trees,garden:true});
    console.log('Canopy',can.created?.length,'trees');
  }
  // Tall canopies away from the rail, varied low plantings at the
  // viewing edge. A separate margin pass settles reeds into the water.
  function garden(low:number,high:number,plants:PropId[],margin=false){
    const tiles:number[]=[];
    for(let y=low;y<=high;y++)for(let x=2;x<n-2;x++)if(site.free(x,y))tiles.push(at(x,y));
    const items=composeMix(s,tiles,plants,margin?'margin':'layered','lush')
      .filter(p=>s.preview({type:'prop',items:[p]}).ok);
    if(items.length)run({type:'prop',items});
  }
  garden(3,n-4,ocean?['surfgrass','granite_boulder','basalt_columns','turtle_grass','oarweed']:
    ['sedge','iris','papyrus','water_lily','royal_fern','soft_rush','granite_boulder'],true);
  garden(3,ocean?25:22,ocean?['norfolk_pine','bottlebrush','frangipani','blue_puya','kangaroo_paw','granite_boulder','tiare']:
    ['silk_tree','lychee','frangipani','moreton_fig','torch_ginger','rex_begonia','tiare','philodendron']);
  garden(ocean?26:23,ocean?48:39,['rainbow_gum','frangipani','bottlebrush','golden_shower','croton','canna','kangaroo_paw','blue_puya']);
  garden(ocean?49:40,n-4,['lipstick_palm','silk_tree','frangipani','tree_fern','tiare','torch_ginger','croton','granite_boulder','canna']);

  const openingView=ocean?{x:35,y:56,span:20,rot:0 as const}:{x:11,y:49,span:18,rot:0 as const};
  setOpeningRules(s,{...d,openingView});
  const store=openStore(),code=await store.pack(saveSim(playOpening(s)));
  const live=loadSim(await store.unpack(code));
  assert.equal(saveSim(editOpening(live)),saveSim(s));
  for(const b of live.state.buildings){
    assert(frontOpen(live,b),b.def+' '+b.x+' '+b.y+' '+frontAccess(live,b).reason);
    if(b.def==='predator_hide'||b.def==='whale_watch')console.log(b.def,b.x,b.y,watchViews(live,b).map(a=>a.species));
  }
  for(const e of live.state.exhibits){
    const family=live.d.animalsIn(e.id),sp=SPECIES[family[0].species];
    const score=suitability(live,family[0]);
    console.log(e.name,family.length,sp.name,score.score.toFixed(1),score.parts.filter(p=>p.advice).map(p=>p.key).join(' '));
    assert(family.length>=sp.groupMin&&family.every(a=>suitability(live,a).score>=90));
    assert(e.tiles.length>=sp.space+(family.length-1)*sp.spaceEach);
    assert.deepEqual(layout(live,e.id).filter(f=>f.key==='door'||f.key==='spring'),[]);
    if(e.aviary)assert.equal(birdStatus(live,e),'');
  }
  mkdirSync(out,{recursive:true});
  writeFileSync(join(out,ocean?'whale-coast.zoo.txt':'emerald-isles.zoo.txt'),code+'\n');
  console.log(name,st.animals.length,st.exhibits.length,st.props.length,code.length);
}
if(process.argv[3]!=='isles')await build(true);
if(process.argv[3]!=='coast')await build(false);
