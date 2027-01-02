import { depthOf } from '../core/tank-depth.ts';
import { hippoKind } from '../core/hippos.ts';
import { seekRiver } from './hippos.ts';
import { current, swimName } from '../core/currents.ts';
import { inviteCurrent, ridesCurrent } from './currents.ts';
import { raft, raftOffer } from './otter-raft.ts';
import { hasBranches, hasLodge, gather } from './lodge.ts';
import { broodMother, broodName, familySwim } from './brood.ts';
import { pondFood, seekBed } from './dabbling.ts';
import { divingDuck } from '../core/waterfowl.ts';
import { isSwan } from '../core/waterfowl.ts';
import { fruitHere, pickFruit } from './orchard.ts';
import { refuge } from './refuges.ts';
import { shelterFor } from '../core/shelter.ts';
import { cleaning, stationOffer } from './cleaning-station.ts';
import { reefMenu, reefVisit } from './reef-life.ts';
import { schools, inviteSchool } from './school.ts';
import { lagoonActions, lagoonRoute } from './lagoon-activities.ts';
import { homeSpecies, pinniped } from './coastal.ts';
import { fishTogether, fledged, haulOut, shoreLife } from './animal-shore.ts';
import type {Animal,Sim,SpeciesId} from '../core/types.ts';
import {BUILDINGS,SPECIES} from '../content/index.ts';
import {packCall} from '../core/chorus.ts';
import {LEAPERS} from '../core/ledge.ts';
import {canScaleCave,hasRoof,hasSlab,seekLedge} from './ledges.ts';
import {WADERS, BATHERS, ROLLERS, grazingPlaces, swimmingPlaces, dustRoom, footingRoom} from './animal-ground.ts';
import {followTrail} from './animal-trails.ts';
import {penguin} from '../core/dive.ts';
import {findPool} from './penguins.ts';
import {BRANCH_CLIMBERS,BEARS,FIELD_ACTIONS,watchUnderwater,ROCK_BASKERS,SCENT_TICKS,WATCH_TICKS} from '../core/wildlife.ts';
import {bankHunter,plunger} from '../core/fishing.ts';
import {CANOPY_BIRDS,hovers,soars} from '../core/canopy.ts';
import {isTreetop} from '../core/treetops.ts';
import {treetops} from './treetops.ts';
import {takeWing} from './animal-flight.ts';
import {toTreetops} from './animal-treetop.ts';
import {baskOn,bodyFor,call,calls,canCall,goFishing,growth,hungry,setOut,settle,seekShelter} from './animal-mind.ts';
import {leaveAlone} from './enrichment.ts';
import {drinkingEdge,drinkingPlaces,drinks} from './waterhole.ts';
import {maskFor,region,standable,tileAt,wetAt} from './animal-nav.ts';
import {grown,kinship} from './animal-memory.ts';
import {canPair,waitingFor} from './breeding.ts';
import {familyMeeting,greets} from './animal-family.ts';
import {groomsOthers,groomTogether} from './animal-grooming.ts';
import {dance,dancers,fanTail} from './animal-display.ts';
import {browse,larder,shareOf} from './animal-browse.ts';
import {dig,diggingWeight} from './digging.ts';

const voices:Partial<Record<SpeciesId,string>>={
  javan_rhino:'Snort',sumatran_rhino:'Snort',amur_leopard:'Growl',crab_raccoon:'Chirp',raccoon:'Chirp',mole_rat:'Squeak',
  moose:'Bellow',scottish_wildcat:'Growl',canada_lynx:'Yowl',sand_cat:'Yowl',great_grey_owl:'Hoot',
  roadrunner:'Coo',binturong:'Huff',fallow_deer:'Groan',addax:'Snort',bairds_tapir:'Whistle',
  sable:'Squeak',european_badger:'Growl',
  gaur:'Grunt',nilgai:'Snort',sloth_bear:'Growl',blackbuck:'Bleat',painted_stork:'Clatter bill',lion_tailed_macaque:'Hoot',
  hippo:'Wheeze-honk',elk:'Bugle',wild_turkey:'Gobble',bighorn:'Bleat',coyote:'Howl',gray_wolf:'Howl',elephant:'Trumpet',
  elasmotherium:'Snort',irish_elk:'Bugle',bowhead_whale:'Sing',
  mammoth:'Trumpet',trumpeter_swan:'Trumpet',black_swan:'Call',black_necked_swan:'Call',canada_goose:'Honk',bar_headed_goose:'Honk',
  nene:'Call',mallard:'Call',wood_duck:'Whistle',mandarin_duck:'Call',pintail:'Call',lion:'Roar',tiger:'Roar',amur_tiger:'Roar',
  leopard:'Roar',jaguar:'Roar',american_badger:'Growl',whitetail:'Snort',zebra:'Bray',wild_ass:'Bray',
  red_crowned_crane:'Trumpet',sika_deer:'Whistle',golden_pheasant:'Cluck',tanuki:'Mew',golden_takin:'Snort',golden_snub_nosed_monkey:'Call the troop',
  bobcat:'Yowl', jackrabbit:'Squeak', ringtail:'Squeak', gambels_quail:'Whistle',
  quokka:'Cluck', numbat:'Squeak', tree_kangaroo:'Cluck', proboscis_monkey:'Honk', crowned_pigeon:'Coo', bali_myna:'Whistle',
  sumatran_tiger:'Roar', harpy_eagle:'Call', fossa:'Growl',
  black_howler:'Howl', tufted_capuchin:'Chatter', humboldt_penguin:'Bray', lowland_tapir:'Whistle', quetzalcoatlus:'Rasp',
  siamang:'Sing',rattlesnake:'Rattle',king_cobra:'Spread hood',crested_porcupine:'Rattle quills',
  elephant_seal:'Rear and bellow',hamadryas_baboon:'Bark',cape_porcupine:'Rattle quills',brush_tailed_porcupine:'Rattle tail'
};

function dependent(s:Sim,a:Animal){
  if(!greets(a.species))return;
  const child=a.dam&&!grown(s,a)?a:s.d.animalsIn(a.exhibit).find(q=>q.dam===a.id&&!grown(s,q));
  if(!child)return;
  const dam=s.d.byId.animal(child.dam);
  if(dam?.exhibit===a.exhibit&&dam.species===a.species)return child;
}

function hosts(s:Sim,a:Animal){
  return (s.d.byId.exhibit(a.exhibit)?.tiles??[]).flatMap(t=>s.d.propsAt.get(t)??[])
    .filter(p=>p.def==='rose_anemone'||p.def==='anemone');
}

export function activitiesFor(s:Sim,a:Animal,withWater=false){
  const id=a.species,adult=grown(s,a),r=region(s,a.exhibit);
  const list:{key:string;label:string}[]=[];
  if(!r||a.escaped)return list;
  const sp=homeSpecies(id,!!s.d.byId.exhibit(a.exhibit)?.tank);
  const cover=r.dens.some(b=>b.open&&b.condition>0&&shelterFor(sp,BUILDINGS[b.def]));
  if(sp.water!=='aquatic'&&cover)list.push({key:'shelter',label:'Use shelter'});
  if(sp.water==='aquatic'){
    if(cover)list.push({key:'shelter',label:'Take cover'});
    if(FIELD_ACTIONS[id])list.push({key:'observe',label:FIELD_ACTIONS[id]![0]});
    if(id==='nessie')list.push({key:'surface',label:'Rise above the lake'});
    if(id==='anglerfish'&&a.sex==='f'||id==='frogfish')list.push({key:'lure',label:id==='anglerfish'?'Glow and hover':'Wiggle lure'});
    if(schools.has(id)&&s.d.animalsIn(a.exhibit).filter(b=>b.species===id).length>=3)list.push({key:'shoal',label:'Swim in a school'});
    const group=raftOffer(s,a);
    if(group)list.push({key:'raft',label:group});
    const client=stationOffer(s,a);
    if(client)list.push({key:'clean',label:client});
    const food=reefMenu(s,a);
    if(food)list.push({key:id==='archerfish'?'spit':'forage',label:food});
    for(const b of r.toys)if(current(b.def)&&ridesCurrent(a,b)&&!list.some(q=>q.key===b.def)){
      list.push({key:b.def,label:swimName(b.def,id)});
    }
    lagoonActions(a,list);
    if(id==='clownfish'&&hosts(s,a).length)list.push({key:'host',label:'Visit anemone'});
    return list;
  }
  if(id==='walrus'){
    const food=reefMenu(s,a);
    if(food)list.push({key:'forage',label:food});
  }
  if(pinniped(id)&&r.shore.length)list.push({key:'haul',label:'Haul out'});
  if(r.wet.length>=3&&broodMother(s,a))list.push({key:'brood',label:adult?'Lead '+broodName(a):'Swim with mother'});
  const child=dependent(s,a);
  if(child)list.push({key:'family',label:child===a?'Greet mother':'Greet young'});
  if(adult&&dancers(id)&&s.d.animalsIn(a.exhibit).some(b=>b.species===id&&b.sex!==a.sex&&grown(s,b)))
    list.push({key:'dance',label:isSwan(id)?'Paired bows':'Pair dance'});
  if(groomsOthers(id)&&adult&&s.d.animalsIn(a.exhibit).some(b=>b!==a&&b.species===id))list.push({key:'groom',label:'Groom a companion'});
  if(adult&&a.sex==='m'&&fanTail(id))list.push({key:'fan',label:'Tail display'});
  if(canScaleCave(s,a)&&hasRoof(r))list.push({key:'cave',label:'Leap onto cave'});
  if(FIELD_ACTIONS[id])list.push({key:'observe',label:FIELD_ACTIONS[id]![0]});
  if(BRANCH_CLIMBERS.has(id)&&r.limbs.length)list.push({key:'branch',label:id==='emerald_boa'?'Coil on branch':'Climb onto branch'});
  if((LEAPERS.has(id)||ROCK_BASKERS.has(id))&&hasSlab(s,r))list.push({key:'slab',label:'Bask on rock'});
  if(adult&&bankHunter(id)&&r.shore.length)list.push({key:'fish',label:id==='raccoon'||id==='crab_raccoon'?'Feel for a catch':'Go fishing'});
  if(BEARS.has(id))list.push({key:'scent',label:'Sniff the air'});
  if(diggingWeight(id))list.push({key:'dig',label:id==='kiwi'?'Probe for worms':'Dig for food'});
  if(id==='beaver'&&hasBranches(s,r))list.push({key:'sticks',label:hasLodge(r)?'Gather a branch':'Gnaw a branch'});
  if(pondFood(s,r,id))list.push({key:'dabble',label:divingDuck(id)?'Dive for food':id==='shoveler'?'Sift the water':'Dabble by the plants'});
  if(fruitHere(s,r,id))list.push({key:'fruit',label:'Forage for fruit'});
  if(r.sites.trails.length>=2&&!shoreLife(id)?.idle)list.push({key:'trail',label:'Follow animal trail'});
  if(r.sites.dust.length&&ROLLERS[id])list.push({key:'dust',label:'Take a dust bath'});
  if(r.sites.bath.length&&BATHERS.has(id))list.push({key:'wallow',label:'Take a mud bath'});
  if(sp.water==='swim'&&r.sites.shallow.length&&r.sites.open.length&&!WADERS.has(id))
    list.push({key:'ford',label:pinniped(id)?'Cross the tidal shelf':'Wade in shallows'});
  if(adult&&hippoKind(id))list.push({key:'riverbed',label:'Walk on the riverbed'});
  if(adult&&penguin(id)&&r.sites.open.length>=3)list.push({key:'dive',label:'Dive and leap'});
  if(sp.water==='swim'&&r.wet.length&&fledged(s,a))list.push({key:'dip',label:id==='mata_mata'?'Hunt underwater':
    id==='saltwater_crocodile'||id==='spectacled_caiman'?'Submerge and glide':WADERS.has(id)?'Wade':r.sites.deep.length?'Visit deep pool':
    !r.sites.open.length?'Cross the shallows':'Go swimming'});
  if(shoreLife(id)?.party&&fledged(s,a)&&r.wet.length>=6&&s.d.animalsIn(a.exhibit).some(b=>b!==a&&b.species===id&&fledged(s,b)))
    list.push({key:'drive',label:plunger(id)?'Plunge for fish':'Fish together'});
  if(id==='quetzalcoatlus'&&adult)list.push({key:'flight',label:'Fly across the clearing'});
  if(CANOPY_BIRDS.has(id)&&r.boughs.length&&growth(s,a)>.58)
    list.push({key:'flight',label:hovers(id)?'Hover and perch':soars(id)?'Soar to a branch':'Fly to a branch'});
  if(isTreetop(id)&&[...treetops(s).stops.values()].some(p=>p.exhibit===a.exhibit&&(!p.tree||p.to.length)))
    list.push({key:'climb',label:'Climb into the canopy'});
  if(SPECIES[id].diet==='grazer'&&r.grass.length)list.push({key:'graze',label:'Graze'});
  if(adult&&calls(id))
    list.push({key:'call',label:packCall(id)&&s.d.animalsIn(a.exhibit).some(q=>q!==a&&q.species===id)?'Pack howl':(id==='elk'||id==='wild_turkey'||id==='elephant_seal'||id==='hamadryas_baboon')&&a.sex==='f'?'Call':voices[id]??'Call'});
  if(SPECIES[id].diet==='browser'){
    const food=larder(s,r,id,shareOf(s,a));
    if(food.some(p=>!wetAt(s,tileAt(s,p.x,p.y))))list.push({key:'browse',label:'Browse leaves'});
    if(food.some(p=>wetAt(s,tileAt(s,p.x,p.y))))list.push({key:'pondLeaves',label:'Nibble pond plants'});
  }
  if(withWater&&drinks(SPECIES[id])&&r.shore.some(t=>drinkingEdge(s,t,a.exhibit)))
    list.push({key:'drink',label:'Waterhole'});
  return list;
}

/** The preview zoo can restart a short performance. In an open zoo
 * the whole group retains the right to finish its current activity. */
export function tryActivity(s:Sim,a:Animal,key:string){
  if(a.plan==='raft')return key==='raft'?'':'Let the otters finish floating together.';
  if(a.station&&a.plan==='clean'&&key==='clean')return '';
  if(a.plan==='fish'&&key==='drive'||a.plan==='bank'&&key==='fish'||a.plan==='chorus'&&key==='call')return '';
  if(a.plan==='riverbed'||a.plan==='submerge')return key==='riverbed'?'':'Let '+a.name+' come up for air first.';
  if(a.plan==='dive'||a.plan==='launch')return key==='dive'?'':'Let '+a.name+' finish crossing the pool.';
  if(a.plan==='brood')return key==='brood'?'':'Let the family finish swimming first.';
  if(a.plan==='sticks')return key==='sticks'?'':'Wait until the branch is down.';
  if(a.plan==='dabble'&&key==='dabble')return '';
  if(a.plan==='fruit'&&key==='fruit')return '';
  if(a.familyWith&&key==='family'||a.groomWith&&key==='groom')return '';
  if(a.displayWith&&key==='dance'||a.plan==='dig'&&key==='dig'||a.plan==='trail'&&key==='trail'||a.plan==='wallow'&&key==='wallow'||a.plan==='dust'&&key==='dust')return '';
  const start=planActivity(s,a.id,key,true);
  if(typeof start==='string')return start;
  start();
  return '';
}

export function planActivity(s:Sim,id:number,key:string,trial=false,site?:number):string|(()=>void){
  const a=s.d.byId.animal(id);
  if(key==='sticks'&&a?.species==='beaver'&&a.exhibit&&!a.escaped){
    const r=region(s,a.exhibit);
    if(!r||!hasBranches(s,r))return 'Plant a willow on dry ground inside this exhibit first.';
    if(site!==undefined&&!r.dens.some(q=>q.id===site&&q.def==='beaver_lodge'))return 'Choose a lodge in this exhibit.';
    if(site!==undefined&&s.d.animalsIn(a.exhibit).some(q=>q.gather?.lodge===site))
      return 'A branch is already on the way to this lodge.';
  }
  if(!a||!a.exhibit||a.escaped||!activitiesFor(s,a,true).some(q=>q.key===key))return 'Choose an activity for this animal.';
  const aquarium=!!s.d.byId.exhibit(a.exhibit)?.tank;
  if(!trial){
    const reason=leaveAlone(s,a,true);
    if(reason)return reason;
  }else if(a.aloft||a.flight||!aquarium&&a.z>.1||a.energy<22||a.sick||a.displayWith||a.familyWith||a.groomWith||a.invitedTo||
    hungry(s,a)||['eat','sleep','hide','drink'].includes(a.act)||['feed','shelter','perch','branch','drink','bank'].includes(a.plan??''))
    return 'Let '+a.name+' finish first.';

  if(key==='forage'&&a.species==='walrus')
    return reefVisit(s,a,s.d.animalsIn(a.exhibit))??'Leave open salt water around an unoccupied Arctic clam bed for the dive.';
  if(aquarium){
    const e=s.d.byId.exhibit(a.exhibit)!;
    if(key==='shelter')return refuge(s,a,region(s,a.exhibit)!,site)??'Choose a shelter with space inside and open water at the entrance.';
    if(key==='raft')return raft(s,a,true)??'Wait for a rested partner and open water near the surface.';
    if(key==='clean')return cleaning(s,a)??'Wait for a compatible reef fish with open water beside it.';
    if(key==='forage'||key==='spit')return reefVisit(s,a,s.d.animalsIn(e.id))??'Leave room for another animal to approach the plants.';
    if(current(key))return inviteCurrent(s,a,region(s,a.exhibit)!,key,site)??
      'Wait for a free turn or leave clear water on both sides of the '+BUILDINGS[key].name.toLowerCase()+'.';
    if(key==='shoal')return inviteSchool(s,a);
    if(key==='walkBed'||key==='fins'||key==='breach')return lagoonRoute(s,e,a,key);
    if(key==='observe')return ()=>watchUnderwater(a,s.state.tick,depthOf(s,a.exhibit));
    if(key==='surface')return ()=>{
      a.tx=a.x;a.ty=a.y;a.tz=depthOf(s,a.exhibit)-.1;
      a.plan='swim';a.act='sit';a.actUntil=s.state.tick+169;
    };
    if(key==='lure')return ()=>{
      a.tx=a.x;a.ty=a.y;a.tz=a.species==='anglerfish'?.9:a.z;
      a.plan=a.species==='anglerfish'?'swim':null;a.act='sit';a.actUntil=s.state.tick+146;
    };
    const w=s.state.world.w;
    const choices=key==='host'?hosts(s,a):e.tiles.map(t=>({x:t%w+.5,y:Math.floor(t/w)+.5}));
    const far=choices.reduce((p,q)=>Math.hypot(p.x-a.x,p.y-a.y)<Math.hypot(q.x-a.x,q.y-a.y)?q:p);
    return ()=>{
      a.tx=far.x;a.ty=far.y;a.tz=.64;
      a.plan='roam';a.act='swim';a.actUntil=s.state.tick+218;
    };
  }
  const residents=s.d.animalsIn(a.exhibit);
  if(key==='brood'){
    const group=trial?residents:residents.filter(b=>!leaveAlone(s,b,true));
    return familySwim(s,a,region(s,a.exhibit)!,group)??'Wait for the family to be ready together and leave a clear stretch of pond.';
  }
  // These three use the simulation RNG. Never roll durations or
  // responses to a call while quoting a command.
  if(key==='call'){
    if(packCall(a.species)&&residents.some(b=>b.plan==='chorus'&&b.species===a.species))
      return 'Listen for the rest of the pack.';
    if(!canCall(s,a))return 'Wait until '+a.name+' comes ashore.';
    return ()=>{a.plan=null;call(s,a,trial?residents:residents.filter(b=>b===a||!leaveAlone(s,b,true)));};
  }
  if(key==='observe'){
    if(wetAt(s,tileAt(s,a.x,a.y)))return 'Wait until '+a.name+' comes ashore.';
    return ()=>{a.plan='observe';settle(s,a,'enrich',WATCH_TICKS,WATCH_TICKS);};
  }
  if(key==='scent'){
    if(wetAt(s,tileAt(s,a.x,a.y)))return 'Wait until '+a.name+' comes ashore.';
    return ()=>{a.plan=null;settle(s,a,'rear',SCENT_TICKS,SCENT_TICKS);};
  }
  if(key==='fan')return ()=>{a.plan=null;settle(s,a,'court',87,110);};

  // Route planning can change the destination of two animals at once.
  // Solve against a private copy so both trips start together or neither
  // starts. Only the flat motion fields below belong to this command.
  const peers=residents.map(b=>({...b})),subject=peers.find(b=>b.id===id);
  if(!subject)return 'Choose an animal in this exhibit.';
  const reason=route(s,subject,key,peers,site);
  if(reason)return reason;
  const changed=peers.filter((b,i)=>b===subject||(key==='drive'&&b.plan==='fish'&&(residents[i].plan!=='fish'||residents[i].tx!==b.tx||residents[i].ty!==b.ty))||b.id===subject.familyWith||b.id===subject.displayWith||b.id===subject.groomWith);
  if(!trial)for(const q of changed){
    const reason=leaveAlone(s,s.d.byId.animal(q.id)!,true);
    if(reason)return reason;
  }
  return ()=>{
    for(const q of changed){
      const b=s.d.byId.animal(q.id)!;
      if(q.gather&&q.plan==='sticks')b.gather=q.gather;else if(b.gather)b.gather = undefined;
      if(q.pond&&q.plan==='dabble')b.pond=q.pond;else if(b.pond)b.pond = undefined;
      if(q.fruit&&q.plan==='fruit')b.fruit=q.fruit;else if(b.fruit)b.fruit = undefined;
      if(q.trail)b.trail=q.trail;else if(b.trail)b.trail = undefined;
      b.plan=q.plan;b.act=q.act;b.actUntil=q.actUntil;b.tx=q.tx;b.ty=q.ty;
      if(q.flight){b.flight=q.flight;b.tz=q.tz;b.heading=q.heading;}
      if(q.ledge)b.ledge=q.ledge;
      if(q.familyWith)b.familyWith=q.familyWith;
      if(q.displayWith)b.displayWith=q.displayWith;
      if(q.groomWith)b.groomWith=q.groomWith;
    }
  };
}

function route(s:Sim,a:Animal,key:string,peers:Animal[],site?:number){
  const r=region(s,a.exhibit)!,sp=homeSpecies(a.species,false);
  switch(key){
    case 'shelter':return seekShelter(s,a,sp,r,site)?'':'Leave room inside and a clear way to the shelter door.';
    case 'haul':return haulOut(s,a,sp,peers)?'':'Clear a dry, open edge beside the saltwater pool.';
    case 'branch':
      return r.limbs.some(c=>!wetAt(s,c.tile)&&!peers.some(b=>b!==a&&b.plan==='branch'&&Math.hypot(b.tx-c.x,b.ty-c.y)<1.1)
        &&baskOn(s,a,sp,c,'branch'))?'':'Leave a clear approach to a free climbing branch.';
    case 'slab':case 'cave':
      if(key==='slab'&&ROCK_BASKERS.has(sp.id))
        return r.crags.some(c=>!wetAt(s,c.tile)&&!peers.some(b=>b!==a&&b.plan==='perch'&&Math.hypot(b.tx-c.x,b.ty-c.y)<1.1)
          &&baskOn(s,a,sp,c))?'':'Leave a dry approach to a free sunning rock.';
      return seekLedge(s,a,r,peers,key)?'':'Leave space to land and wait for a free ledge.';
    case 'drink': {
      const sites=drinkingPlaces(s,a,sp,r,peers,bodyFor(s,a),(x,y)=>-Math.hypot(x-a.x,y-a.y));
      if(sites.some(q=>setOut(s,a,sp,'drink',q.x,q.y)))return '';
      return 'No open bank for '+a.name+'. Leave clear ground beside fresh water.';
    }
    case 'family': {
      // Prefer a nearby youngster, but never make siblings wait
      // behind the first one in the list if it is asleep or feeding.
      const distance=(q:Animal)=>Math.hypot(a.x-q.x,a.y-q.y);
      const children=grown(s,a)?peers.filter(q=>q.dam===a.id&&!grown(s,q)).sort((q,r)=>distance(q)-distance(r)):[a];
      if(children.some(q=>familyMeeting(s,q,peers)))return '';
      return 'Give them time to finish or leave a level clearing to meet.';
    }
    case 'dance': {
      const waiting=waitingFor(s,a);
      if(waiting)return a.name+' · '+waiting;
      const mates=peers.filter(q=>q.species===a.species&&q.sex!==a.sex&&grown(s,q)&&canPair(a,q)&&!kinship(s,a.id,q.id));
      if(!mates.length)return 'This display needs an unrelated breeding pair.';
      if(mates.every(b=>waitingFor(s,b)))return mates[0].name+' · '+waitingFor(s,mates[0]);
      return dance(s,a,peers)?'':'Give the pair time to settle and leave open space to meet.';
    }
    case 'groom':return groomTogether(s,a,peers,9,4)?'':'Wait for a companion with nothing to do and leave some level ground to sit on.';
    case 'drive':return fishTogether(s,a,sp,r,peers,true)?'':'Leave a clear stretch of water and wait for a second swimmer.';
    case 'flight':
      if(a.energy<=32)return 'Let '+a.name+' rest before flying.';
      if(a.species==='quetzalcoatlus')
        return takeWing(s,a,r,peers,bodyFor(s,a))?'':'Leave a clear lane at least four tiles long and four wide, with a free, dry landing.';
      return takeWing(s,a,r,peers,bodyFor(s,a),(a.id+s.state.tick)%r.boughs.length)?'':
        'Leave a clear flight path to a tree with an open branch.';
    case 'climb':
      return toTreetops(s,a,sp,r,peers)?'':'Leave a clear approach to the climbing poles and a free place up top.';
    case 'fish':return goFishing(s,a,r,peers)?'':'Clear some dry ground beside fresh water.';
    case 'browse':case 'pondLeaves': {
      const reached=browse(s,a,sp,r,peers,(x,y)=>-.21*Math.hypot(a.x-x,a.y-y),
        (x,y)=>setOut(s,a,sp,'browse',x,y),key);
      return reached?'':key==='pondLeaves'?'Plant near the edge of the pond and leave room on the bank.':
        'Leave some clear ground beside a tree or shrub with leaves in reach.';
    }
    case 'dig':
      return dig(s,a,r,peers)?'':'Leave some grass or sand clear of trees and rocks.';
    case 'riverbed':return seekRiver(s,a,r)?'':'Paint a clear stretch of Deep freshwater at least three tiles long.';
    case 'dive':return findPool(s,a,r)?'':'Leave a stretch of open water at least four tiles long.';
    case 'dabble':return seekBed(s,a,r,peers,site)?'':'Leave open water beside a pond plant for the bird to feed.';
    case 'sticks':return gather(s,a,r,peers,site)?'':'Leave room by a free tree and a clear approach to the lodge.';
    case 'fruit':return pickFruit(s,a,r,peers,site)?'':'Leave an open approach to a fruiting plant on dry ground.';
    case 'trail':return followTrail(s,a,sp,r,true)?'':'Join at least two clear animal trail tiles.';
    case 'dust':case 'wallow':case 'graze':case 'dip':case 'ford': {
      const w=s.state.world.w,mask=maskFor(sp,false),here=tileAt(s,a.x,a.y);
      const rank=(t:number)=>{
        const x=t%w+.5,y=Math.floor(t/w)+.5;
        const near=peers.some(q=>q!==a&&Math.hypot(q.x-x,q.y-y)<1);
        const room=key==='dust'?dustRoom(s.state.world,t,a,peers):
          key==='wallow'||key==='dip'&&r.sites.deep.length?footingRoom(s.state.world,t):0;
        return (near?5:0)+Math.abs(Math.hypot(x-a.x,y-a.y)-(wetAt(s,here)?3:1.8))-room*.94;
      };
      const ground=key==='graze'?grazingPlaces(r,sp):key==='wallow'?r.sites.bath:key==='dust'?r.sites.dust:
        key==='ford'?r.sites.shallow:swimmingPlaces(r,a.species);
      const sites=ground.filter(t=>standable(s,t,mask)&&!s.d.buildingAt[t]).map(t=>({t,score:rank(t)}));
      if(sites.sort((p,q)=>p.score-q.score).some(({t})=>setOut(s,a,sp,key==='ford'?'dip':key,t%w+.5,Math.floor(t/w)+.5)))return '';
      if(key==='dust')return 'Leave an open patch of sand, clay or red earth.';
      if(key==='wallow')return 'Leave a clear patch of mud wallow away from buildings.';
      if(key==='graze')return 'Leave some grass or forest floor clear for grazing.';
      return 'Clear a path from the bank into the pool.';
    }
    default: return 'Choose an activity.';
  }
}
