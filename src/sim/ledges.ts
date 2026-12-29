import type {Animal,Sim} from '../core/types.ts';
import {LEVEL_H} from '../core/types.ts';
import {CAVE_TOP,LEAPERS,leapsCaves,ledgeAt,offAt,onTopAt,type Ledge} from '../core/ledge.ts';
import {angDiff,clamp,groundY,vertexLevel} from '../core/grid.ts';
import {hash2} from '../core/rng.ts';
import {SPECIES} from '../content/index.ts';
import {grown} from './animal-memory.ts';
import {bodyFor,HIDE_BELOW,hungry,setOut} from './animal-mind.ts';
import {DEN,HARD,ROCK,WATER,maskFor,standable,straight,tileAt,walkTo,wetAt,type Region} from './animal-nav.ts';

export const canScaleCave=(s:Sim,a:Animal)=>leapsCaves(a.species)&&grown(s,a);
export const hasRoof=(r:Region)=>r.dens.some(b=>b.def==='rock_den'&&b.open&&b.condition>0);
export const hasSlab=(s:Sim,r:Region)=>r.crags.some(c=>!wetAt(s,c.tile));

function occupied(s:Sim,a:Animal,l:Ledge,peers:readonly Animal[]){
  return peers.some(b=>b.id!==a.id&&(b.ledge?.stone===l.stone||
    (b.plan==='perch'&&Math.hypot(b.tx-l.x,b.ty-l.y)<.26)||
    (!l.cave&&b.z<.7&&Math.hypot(b.x-l.x,b.y-l.y)<bodyFor(s,b).half+.31)));
}

const CLEAR=HARD|DEN|ROCK|WATER;
function approach(s:Sim,a:Animal,l:Ledge,x:number,y:number){
  const w=s.state.world;
  if(x<0||y<0||x>=w.w||y>=w.h)return false;
  const here=tileAt(s,x,y),home=tileAt(s,l.x,l.y);
  if(s.d.exhibitAt[here]!==a.exhibit||s.d.exhibitAt[home]!==a.exhibit||
    !standable(s,here,CLEAR)||s.d.buildingAt[here]||wetAt(s,home))return false;
  const rise=groundY(s.state.world,l.x,l.y)+l.top-groundY(s.state.world,x,y);
  if(rise<.14||rise>1.67)return false;
  return straight(s,x,y,l.x,l.y,l.cave?CLEAR:CLEAR&~ROCK,l.cave?l.stone:0,l.cave);
}

/** Shortlist dry landings, preferring a clear run parallel to the
 * longest edge of the stone. Going down needs no walk to the foot. */
function findFoot(s:Sim,a:Animal,l:Ledge,peers:readonly Animal[],returning=false){
  const w=s.state.world,gap=bodyFor(s,a).half+.41;
  const sites=[];
  for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
    const x=Math.floor(l.x)+i+.5,y=Math.floor(l.y)+j+.5,d=Math.hypot(x-l.x,y-l.y);
    if(x<0||y<0||x>w.w||y>w.h||d<(l.cave?1.48:.81)||d>(l.cave?2.47:1.89)||!approach(s,a,l,x,y))continue;
    const heading=Math.atan2(y-l.y,x-l.x);
    const near=peers.some(q=>q.id!==a.id&&Math.hypot(q.x-x,q.y-y)<gap);
    if(near&&!returning)continue;
    const score=(near?14:0)+Math.abs(d-(l.cave?1.91:1.36))+
      Math.abs(Math.sin(l.along-heading))*.56+Math.hypot(x-a.x,y-a.y)*.6;
    sites.push({x,y,score});
  }
  for(const {x,y} of sites.sort((p,q)=>p.score-q.score)){
    if(!returning&&!Number.isFinite(walkTo(s,tileAt(s,a.x,a.y),tileAt(s,x,y),maskFor(SPECIES[a.species],false))))continue;
    l.fromX=x;l.fromY=y;return true;
  }
  return false;
}

function roofHeight(s:Sim,x:number,y:number){
  const w=s.state.world;
  let hi=0;
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)hi=Math.max(hi,vertexLevel(w,i,j));
  return CAVE_TOP+hi*LEVEL_H-groundY(w,x,y);
}

export function seekLedge(s:Sim,a:Animal,r:Region,peers:readonly Animal[],kind?:'slab'|'cave'){
  if(!LEAPERS.has(a.species))return false;
  const sites:Ledge[]=[];
  const rest={start:0,down:0,fromX:0,fromY:0};
  if(kind!=='slab'&&canScaleCave(s,a)){
    for(const b of r.dens)if(b.def==='rock_den'&&b.open&&b.condition>0){
      const x=b.x+1,y=b.y+1;
      sites.push({...rest,stone:b.id,cave:true,x,y,top:roofHeight(s,x,y),along:b.rot*Math.PI/2});
    }
  }
  if(kind!=='cave')for(const c of r.crags)if(!wetAt(s,c.tile)){
    sites.push({...rest,stone:c.id,cave:false,x:c.x,y:c.y,top:c.top,along:c.along});
  }
  const rank=(l:Ledge)=>Math.hypot(l.x-a.x,l.y-a.y)+(l.cave?0:1.4);
  for(const l of sites.sort((p,q)=>rank(p)-rank(q))){
    if(occupied(s,a,l,peers)||!findFoot(s,a,l,peers))continue;
    if(!setOut(s,a,SPECIES[a.species],'perch',l.fromX,l.fromY))continue;
    a.ledge=l;return true;
  }
  return false;
}

function stillHere(s:Sim,r:Region,l:Ledge){
  if(!l.cave){
    const c=r.crags.find(c=>c.id===l.stone&&c.x===l.x&&c.y===l.y);
    if(!c||wetAt(s,c.tile))return false;
    l.top=c.top;l.along=c.along;return true;
  }
  const b=r.dens.find(q=>q.id===l.stone&&q.def==='rock_den'&&q.x+1===l.x&&q.y+1===l.y);
  if(!b)return false;
  l.top=roofHeight(s,l.x,l.y);l.along=b.rot*Math.PI/2;return true;
}
function release(a:Animal,now:number){
  a.ledge = undefined;
  a.plan=null;a.act='idle';a.actUntil=now+6;a.z=0;a.tx=a.x;a.ty=a.y;
}
export function startLeap(s:Sim,a:Animal,r:Region,peers:readonly Animal[]){
  const l=a.ledge!;
  if(!stillHere(s,r,l)||Math.hypot(l.fromX-a.x,l.fromY-a.y)>.34||
    occupied(s,a,l,peers)){release(a,s.state.tick);return;}
  // A walker stops a fraction short. At a diagonal corner, the last
  // step to the planned launch point can matter for clearance.
  if(approach(s,a,l,a.x,a.y)){l.fromX=a.x;l.fromY=a.y;}
  else if(tileAt(s,l.fromX,l.fromY)!==tileAt(s,a.x,a.y)||
    !approach(s,a,l,l.fromX,l.fromY)){release(a,s.state.tick);return;}
  a.x=l.fromX;a.y=l.fromY;l.start=Math.max(1,s.state.tick);
  l.down=onTopAt(l)+92+Math.floor(121*hash2(a.id,l.stone,l.start));
  a.tx=l.x;a.ty=l.y;a.act='sit';a.actUntil=offAt(l)+1;
}

/** A meal or fright can curtail a rest. Validate the actual path again
 * in case a builder changed the terrain or split the exhibit in two. */
export function keepLedge(s:Sim,a:Animal,r:Region,peers:readonly Animal[]){
  const l=a.ledge!,now=s.state.tick;
  if(a.plan!=='perch'||a.act!=='sit'||!LEAPERS.has(a.species)||Math.hypot(l.x-l.fromX,l.y-l.fromY)>2.97||
    l.start>now||now>=offAt(l)){release(a,now);return;}
  const prev=ledgeAt(l,now-1);
  if(l.down<onTopAt(l)||l.down>onTopAt(l)+212||
    Math.hypot(prev.x-a.x,prev.y-a.y)>.01||!stillHere(s,r,l)){
    release(a,now);return;
  }
  if(now>=onTopAt(l)&&(a.sick||a.composure<HIDE_BELOW||hungry(s,a))){
    l.down=Math.min(l.down,now);a.actUntil=offAt(l)+1;
  }
  const clear=approach(s,a,l,l.fromX,l.fromY);
  if(!clear||now===l.down&&peers.some(b=>b.id!==a.id&&Math.hypot(b.x-l.fromX,b.y-l.fromY)<.67)){
    // Only redirect while on top. Moving a launch point during the
    // crossing would also move the animal through a newly built wall.
    if((prev.across!==1||!findFoot(s,a,l,peers,true))&&!clear){release(a,now);return;}
  }
  const f=ledgeAt(l,now),world=s.state.world;
  a.x=f.x;a.y=f.y;
  const bottom=groundY(world,l.fromX,l.fromY),top=groundY(world,l.x,l.y)+l.top;
  a.z=Math.max(0,bottom+(top-bottom)*f.across+f.arc-groundY(world,a.x,a.y));
  const face=Math.atan2(l.y-l.fromY,l.x-l.fromX);
  const rest=Math.cos(a.heading-l.along)>=0?l.along:l.along+Math.PI;
  const want=f.descending?face+Math.PI:f.rest>0?rest:face;
  a.heading+=clamp(angDiff(a.heading,want),-.295,.295);
}
