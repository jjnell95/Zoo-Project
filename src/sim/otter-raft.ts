import { depthOf } from '../core/tank-depth.ts';
import { SPECIES } from '../content/index.ts';
import { drawnSize } from '../core/bodies.ts';
import { angDiff, clamp } from '../core/grid.ts';
import { OTTER_SIZE, PAW_REACH, raftAt, RAFT_TICKS, type RaftRole } from '../core/otter.ts';
import { hash2 } from '../core/rng.ts';
import { type Animal, type Sim } from '../core/types.ts';
import { grown, yearsOld } from './animal-memory.ts';
import { bodyFor, HIDE_BELOW, hungry, served } from './animal-mind.ts';
import { advance, keepIn, nudge, straight, type Gait } from './animal-nav.ts';
import { leaveAlone } from './enrichment.ts';
import { tankBed } from './tank-bed.ts';


const otter=(a:Animal)=>a.species==='sea_otter';
const small=(s:Sim,a:Animal)=>yearsOld(s,a)<SPECIES.sea_otter.maturity*.32;
const measure=(a:Animal)=>drawnSize(SPECIES.sea_otter.size)/OTTER_SIZE.len*
  (a.sex==='f'?OTTER_SIZE.female:1)*(.96+.08*hash2(a.id,3));

function roleOf(s:Sim,a:Animal,b:Animal):RaftRole|undefined{
  if(a===b||!otter(b)||a.exhibit!==b.exhibit||b.escaped)return;
  if(b.dam===a.id&&small(s,b)&&a.sex==='f')return 'mother';
  if(a.dam===b.id&&small(s,a)&&b.sex==='f')return 'pup';
  if(grown(s,a)&&grown(s,b))return 'companion';
}

export function raftOffer(s:Sim,a:Animal){
  if(!otter(a))return;
  let peer=false;
  for(const b of s.d.animalsIn(a.exhibit)){
    const role=roleOf(s,a,b);
    if(role==='pup')return 'Float on mother';
    if(role==='mother')return 'Carry pup';
    if(role==='companion')peer=true;
  }
  if(peer)return 'Hold paws';
}

const opposite=(role:RaftRole)=>role==='pup'?'mother':role==='mother'?'pup':'companion';

interface Spot {x:number;y:number;heading:number}

function clear(s:Sim,a:Animal,p:Spot){
  const surface=depthOf(s,a.exhibit)-.1;
  const body=bodyFor(s,a),c=Math.cos(p.heading),h=Math.sin(p.heading);
  if(!straight(s,a.x,a.y,p.x,p.y,0,0))return false;
  // All four corners have to fit through the turn, including on the
  // diagonal walls in a rounded tank. Swimmers may float over a bed.
  for(const x of [body.fore+.088,-body.aft-.088])for(const y of [body.half,-body.half])
    if(!straight(s,p.x,p.y,p.x+x*c-y*h,p.y+x*h+y*c,0,0))return false;
  return tankBed(s,{...p,id:a.id,exhibit:a.exhibit,z:surface},body,0).floor<surface-.216;
}

/** Choose a shared, accessible patch of water, favouring the edge of a kelp
 * forest. Align shoulders even when a large male meets a smaller female. */
function meeting(s:Sim,a:Animal,b:Animal,mother:boolean){
  const e=s.d.byId.exhibit(a.exhibit);
  if(!e?.tank)return;
  const w=s.state.world.w,angle=Math.atan2(b.y-a.y,b.x-a.x)-Math.PI*.5;
  const sa=measure(a),sb=measure(b);
  const midX=(a.x+b.x)*.5,midY=(a.y+b.y)*.5;
  const edge=new Set<number>(),rings:{x:number;y:number}[]=[];
  for(const t of e.tiles){
    const id=s.d.buildingAt[t],toy=id&&s.d.byId.building(id);
    if(toy&&(toy.def==='float_toy'||toy.def==='current_jet'))rings.push({x:t%w+.5,y:Math.floor(t/w)+.5});
    if(s.d.propsAt.get(t)?.some(p=>p.def==='kelp'||p.def==='bull_kelp'||p.def==='ribbon_kelp')){
      for(const i of [t-1,t+1,t-w,t+w])edge.add(i);
    }
  }
  const open=e.tiles.map(t=>{
    const x=t%w+.5,y=Math.floor(t/w)+.5;
    const d=Math.hypot(x-midX,y-midY);
    // Rest in still water, away from the jet and the floating ring.
    let cost=d-(edge.has(t)?1.03:0);
    for(const r of rings)cost+=Math.max(0,2.08-Math.hypot(x-r.x,y-r.y))*1.51;
    return {x,y,cost};
  }).sort((a,b)=>a.cost-b.cost);
  for(const {x,y} of open.slice(0,30)){
    for(const n of [0,1,-1,2,-2,3,-3,4]){
      const heading=angDiff(0,angle+Math.PI*n/4),c=Math.cos(heading),h=Math.sin(heading);
      const seat=(f:number,d:number):Spot=>({x:x+c*f-h*d,y:y+h*f+c*d,heading});
      const one=mother?seat(0,-.102):seat((.7-sa)*.192,-PAW_REACH*sa);
      const two=mother?seat(-.09*sa,.215):seat((.7-sb)*.192,PAW_REACH*sb);
      if(clear(s,a,one)&&clear(s,b,two))return {one,two};
    }
  }
}

export function raft(s:Sim,subject:Animal,invited=false){
  const offer=raftOffer(s,subject);
  if(!offer||subject.raft||subject.sick||subject.health<45||subject.energy<28||subject.escaped)return;
  const peers=s.d.animalsIn(subject.exhibit).filter(b=>b!==subject&&otter(b)&&!b.raft&&
    (invited||s.state.tick-(b.raftedAt??-1000)>590)&&
    b.plan!=='forage'&&b.energy>=28&&b.health>=45&&!leaveAlone(s,b,true));
  const distance=(b:Animal)=>Math.hypot(b.x-subject.x,b.y-subject.y);
  for(const other of peers.sort((a,b)=>distance(a)-distance(b))){
    const role=roleOf(s,subject,other);
    if(!role||role==='companion'&&offer!=='Hold paws')continue;
    const [a,b]=role==='pup'?[other,subject]:[subject,other];
    const group=role==='companion'?'companion':'mother';
    const places=meeting(s,a,b,group==='mother');
    if(!places)continue;
    const {one,two}=places;
    const far=Math.max(Math.hypot(one.x-a.x,one.y-a.y),Math.hypot(two.x-b.x,two.y-b.y));
    const until=s.state.tick+128+Math.ceil(far*34);
    return ()=>{
      const invite=(q:Animal,peer:number,p:Spot,role:RaftRole,side:-1|1)=>{
        q.raft={peer,role,side,heading:p.heading};
        q.plan='raft';q.act='swim';q.actUntil=until;q.tx=p.x;q.ty=p.y;q.tz=depthOf(s,q.exhibit)-.1;
      };
      invite(a,b.id,one,group,-1);
      invite(b,a.id,two,opposite(group),1);
    };
  }
}

export function releaseRaft(s:Sim,a:Animal){
  const b=a.raft&&s.d.byId.animal(a.raft.peer);
  const release=(q:Animal)=>{
    q.raft = undefined;
    q.raftedAt=s.state.tick;
    if(q.plan==='raft'){q.plan=null;q.act='swim';q.actUntil=s.state.tick;}
  };
  if(b?.raft?.peer===a.id)release(b);
  if(a.raft)release(a);
}

const able=(s:Sim,a:Animal)=>a.plan==='raft'&&a.actUntil>s.state.tick&&
  !a.escaped&&!a.sick&&a.health>=45&&a.sedated<=s.state.tick&&a.energy>=24&&a.composure>=HIDE_BELOW&&
  !(hungry(s,a)&&served(s,a));
const settled=(a:Animal,surface:number)=>Math.hypot(a.x-a.tx,a.y-a.ty,surface-a.z)<.013&&
  Math.abs(angDiff(a.heading,a.raft!.heading))<.05;

export function floatTogether(s:Sim,a:Animal,peers:readonly Animal[],was:number){
  const surface=depthOf(s,a.exhibit)-.1;
  const link=a.raft,b=link&&s.d.byId.animal(link.peer);
  if(!link||!b||b.raft?.peer!==a.id||!otter(a)||!able(s,a)||!able(s,b)||
    roleOf(s,a,b)!==link.role||b.raft.role!==opposite(link.role))return false;
  const body=bodyFor(s,a),pose=raftAt(a,s.state.tick);
  let x=a.tx,y=a.ty;
  if(pose){
    const d=.042*Math.sin(pose.t*.064)*pose.roll;
    const c=Math.cos(link.heading),h=Math.sin(link.heading);
    x+=d*c;y+=d*h;
    if(link.role==='pup'){
      x+=h*.317*pose.close;
      y-=c*.317*pose.close;
    }
  }
  if(!straight(s,a.x,a.y,x,y,0,0))return false;
  const d=Math.hypot(a.x-x,a.y-y);
  const g:Gait={body,mask:0,speed:.061,turn:.182,glide:.125,clear:.071,girth:body.half,stop:.1,direct:true};
  const bed=tankBed(s,a,body,d>.23?g.speed:0);
  if(bed.floor>surface-.103)return false;
  a.pz=a.z;
  a.z+=clamp((surface-a.z)*.24,-.047,.051);
  // Turn broadside before the two noses meet. If they approach head
  // first, ordinary body clearance can hold them just outside the turn.
  if(!pose&&d>body.fore+.036)return advance(s,a,x,y,g,was,peers,b=>bodyFor(s,b))!=='lost';
  if(pose&&d>.161)return false;
  a.heading+=clamp(angDiff(a.heading,link.heading),-.167,.167);
  const facing=.5+.5*Math.cos(angDiff(a.heading,link.heading));
  const pace=pose?.034:clamp(d*.51,.009,.017+.029*facing);
  nudge(s,a,clamp(x-a.x,-pace,pace),clamp(y-a.y,-pace,pace),g,0);
  keepIn(s,a,g,0,0);
  if(!pose&&settled(a,surface)&&settled(b,surface)){
    a.act=b.act='social';
    a.actUntil=b.actUntil=s.state.tick+RAFT_TICKS;
  }
  return true;
}
