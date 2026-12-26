import type {Animal,Sim,SpeciesId} from '../core/types.ts';
import {SPECIES} from '../content/index.ts';
import {packCall} from '../core/chorus.ts';
import {LEAPERS} from '../core/ledge.ts';
import {canScaleCave,hasRoof,hasSlab,seekLedge} from './ledges.ts';
import {penguin} from '../core/dive.ts';
import {findPool} from './penguins.ts';
import {BEARS,SCENT_TICKS} from '../core/wildlife.ts';
import {bankHunter} from '../core/fishing.ts';
import {bodyFor,call,calls,goFishing,hungry,setOut,settle} from './animal-mind.ts';
import {leaveAlone} from './enrichment.ts';
import {drinkingEdge,drinkingPlaces,drinks} from './waterhole.ts';
import {maskFor,region,standable,tileAt,wetAt} from './animal-nav.ts';
import {grown,kinship} from './animal-memory.ts';
import {canPair,waitingFor} from './breeding.ts';
import {familyMeeting,greets} from './animal-family.ts';
import {dance,dancers,fanTail} from './animal-display.ts';
import {dig,diggingWeight} from './digging.ts';

const voices:Partial<Record<SpeciesId,string>>={
  gaur:'Grunt',nilgai:'Snort',sloth_bear:'Growl',blackbuck:'Bleat',painted_stork:'Clatter bill',lion_tailed_macaque:'Hoot',
  hippo:'Wheeze-honk',elk:'Bugle',wild_turkey:'Gobble',bighorn:'Bleat',coyote:'Howl',gray_wolf:'Howl',elephant:'Trumpet',
  mammoth:'Trumpet',trumpeter_swan:'Trumpet',lion:'Roar',tiger:'Roar',amur_tiger:'Roar',
  leopard:'Roar',jaguar:'Roar',american_badger:'Growl',whitetail:'Snort',zebra:'Bray',wild_ass:'Bray',
  siamang:'Sing',rattlesnake:'Rattle',king_cobra:'Spread hood',crested_porcupine:'Rattle quills'
};
const wade=new Set<SpeciesId>(['painted_stork','sandhill_crane','crowned_crane','flamingo','scarlet_ibis','shoebill']);

function dependent(s:Sim,a:Animal){
  if(!greets(a.species))return;
  const child=a.dam&&!grown(s,a)?a:s.d.animalsIn(a.exhibit).find(q=>q.dam===a.id&&!grown(s,q));
  if(!child)return;
  const dam=s.d.byId.animal(child.dam);
  if(dam?.exhibit===a.exhibit&&dam.species===a.species)return child;
}

export function activitiesFor(s:Sim,a:Animal,withWater=false){
  const id=a.species,adult=grown(s,a),r=region(s,a.exhibit);
  const list:{key:string;label:string}[]=[];
  if(!r||a.escaped||SPECIES[id].water==='aquatic')return list;
  const child=dependent(s,a);
  if(child)list.push({key:'family',label:child===a?'Greet mother':'Greet young'});
  if(adult&&dancers(id)&&s.d.animalsIn(a.exhibit).some(b=>b.species===id&&b.sex!==a.sex&&grown(s,b)))
    list.push({key:'dance',label:id==='trumpeter_swan'?'Paired bows':'Pair dance'});
  if(adult&&a.sex==='m'&&fanTail(id))list.push({key:'fan',label:'Tail display'});
  if(canScaleCave(s,a)&&hasRoof(r))list.push({key:'cave',label:'Leap onto cave'});
  if(LEAPERS.has(id)&&hasSlab(s,r))list.push({key:'slab',label:'Bask on rock'});
  if(adult&&bankHunter(id)&&r.shore.length)list.push({key:'fish',label:'Go fishing'});
  if(BEARS.has(id))list.push({key:'scent',label:'Sniff the air'});
  if(diggingWeight(id))list.push({key:'dig',label:'Dig for food'});
  if(adult&&penguin(id)&&r.wet.length>=3)list.push({key:'dive',label:'Dive and leap'});
  if(SPECIES[id].water==='swim'&&r.wet.length)list.push({key:'dip',label:wade.has(id)?'Wade':'Go swimming'});
  if(adult&&calls(id))
    list.push({key:'call',label:packCall(id)&&s.d.animalsIn(a.exhibit).some(q=>q!==a&&q.species===id)?'Pack howl':(id==='elk'||id==='wild_turkey')&&a.sex==='f'?'Call':voices[id]??'Call'});
  if(withWater&&drinks(SPECIES[id])&&r.shore.some(t=>drinkingEdge(s,t,a.exhibit)))
    list.push({key:'drink',label:'Waterhole'});
  return list;
}

/** The preview zoo can restart a short performance. In an open zoo
 * the whole group retains the right to finish its current activity. */
export function tryActivity(s:Sim,a:Animal,key:string){
  if(a.plan==='bank'&&key==='fish'||a.plan==='chorus'&&key==='call')return '';
  if(a.plan==='dive'||a.plan==='launch')return key==='dive'?'':'Let '+a.name+' finish crossing the pool.';
  if(a.familyWith&&key==='family')return '';
  if(a.displayWith&&key==='dance'||a.plan==='dig'&&key==='dig'||a.plan==='dip'&&key==='dip')return '';
  const start=planActivity(s,a.id,key,true);
  if(typeof start==='string')return start;
  start();
  return '';
}

export function planActivity(s:Sim,id:number,key:string,trial=false):string|(()=>void){
  const a=s.d.byId.animal(id);
  if(!a||!a.exhibit||a.escaped||!activitiesFor(s,a,true).some(q=>q.key===key))return 'Choose an activity for this animal.';
  if(!trial){
    const reason=leaveAlone(s,a,true);
    if(reason)return reason;
  }else if(a.aloft||a.flight||a.z>.1||a.energy<22||a.sick||a.displayWith||a.familyWith||a.invitedTo||
    hungry(s,a)||['eat','sleep','hide','drink'].includes(a.act)||['feed','shelter','perch','drink','bank'].includes(a.plan??''))
    return 'Let '+a.name+' finish first.';

  const residents=s.d.animalsIn(a.exhibit);
  // These three use the simulation RNG. Never roll durations or
  // responses to a call while quoting a command.
  if(key==='call'){
    if(packCall(a.species)&&residents.some(b=>b.plan==='chorus'&&b.species===a.species))
      return 'Listen for the rest of the pack.';
    return ()=>{a.plan=null;call(s,a,trial?residents:residents.filter(b=>b===a||!leaveAlone(s,b,true)));};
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
  const reason=route(s,subject,key,peers);
  if(reason)return reason;
  const changed=peers.filter(b=>b===subject||b.id===subject.familyWith||b.id===subject.displayWith);
  if(!trial)for(const q of changed){
    const reason=leaveAlone(s,s.d.byId.animal(q.id)!,true);
    if(reason)return reason;
  }
  return ()=>{
    for(const q of changed){
      const b=s.d.byId.animal(q.id)!;
      b.plan=q.plan;b.act=q.act;b.actUntil=q.actUntil;b.tx=q.tx;b.ty=q.ty;
      if(q.ledge)b.ledge=q.ledge;
      if(q.familyWith)b.familyWith=q.familyWith;
      if(q.displayWith)b.displayWith=q.displayWith;
    }
  };
}

function route(s:Sim,a:Animal,key:string,peers:Animal[]){
  const r=region(s,a.exhibit)!,sp=SPECIES[a.species];
  switch(key){
    case 'slab':case 'cave':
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
    case 'fish':return goFishing(s,a,r,peers)?'':'Clear some dry ground beside fresh water.';
    case 'dig':
      return dig(s,a,r,peers)?'':'Leave some grass or sand clear of trees and rocks.';
    case 'dive':return findPool(s,a,r)?'':'Leave a stretch of open water at least four tiles long.';
    case 'dip': {
      const w=s.state.world.w,mask=maskFor(sp,false),here=tileAt(s,a.x,a.y);
      const rank=(t:number)=>{
        const x=t%w+.5,y=Math.floor(t/w)+.5;
        const near=peers.some(q=>q!==a&&Math.hypot(q.x-x,q.y-y)<1);
        return (near?4:0)+Math.abs(Math.hypot(x-a.x,y-a.y)-(wetAt(s,here)?3:1.8));
      };
      const sites=r.wet.filter(t=>standable(s,t,mask)&&!s.d.buildingAt[t]).map(t=>({t,score:rank(t)}));
      if(sites.sort((p,q)=>p.score-q.score).some(({t})=>setOut(s,a,sp,'dip',t%w+.5,Math.floor(t/w)+.5)))return '';
      return 'Clear a path from the bank into the pool.';
    }
    default: return 'Choose an activity.';
  }
}
