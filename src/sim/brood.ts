import { SPECIES } from '../content/index.ts';
import { angDiff, clamp } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import type { Animal, Sim } from '../core/types.ts';
import { arcPoint, isGoose, isSwan, onBack, paddleAt, waterfowl } from '../core/waterfowl.ts';
import { grown, yearsOld } from './animal-memory.ts';
import { bodyFor, gaitFor, HIDE_BELOW, HUNGRY, setOut } from './animal-mind.ts';
import { advance, fits, maskFor, standable, straight, tileAt, walkTo, wetAt, type Region } from './animal-nav.ts';
import { free } from './meeting.ts';

const junior=(s:Sim,m:Animal,b:Animal)=>b.dam===m.id&&m.species===b.species&&
  m.exhibit===b.exhibit&&!grown(s,b)&&!b.escaped;
export function broodMother(s:Sim,a:Animal){
  if(!waterfowl(a.species)||a.species==='nene')return;
  const dam=grown(s,a)?a:s.d.byId.animal(a.dam);
  if(!dam||dam.sex!=='f'||dam.escaped||!grown(s,dam))return;
  if(dam===a?s.d.animalsIn(a.exhibit).some(b=>junior(s,a,b)):junior(s,dam,a))return dam;
}
export const broodName=(a:Animal)=>isSwan(a.species)?'cygnets':isGoose(a.species)?'goslings':'ducklings';

function calm(s:Sim,a:Animal){
  return !a.sick&&a.sedated<=s.state.tick&&a.health>=45&&a.hunger>=HUNGRY&&a.composure>=HIDE_BELOW&&
    a.energy>=26&&!a.escaped&&!a.aloft&&!a.flight&&a.z<.05;
}

interface Arc {x:number;y:number;heading:number;curve:number;length:number;score:number}
const center=(t:number,w:number)=>({x:t%w+.5,y:Math.floor(t/w)+.5});

/** Find an open curve with room for the whole family behind the leader.
 * Two ends on different lakes must never make a route across the island. */
function course(s:Sim,m:Animal,r:Region,train:number){
  const w=s.state.world.w,mask=maskFor(SPECIES[m.species],false),body=bodyFor(s,m);
  const all=r.wet.filter(t=>!s.d.buildingAt[t]&&standable(s,t,mask));
  const count=Math.min(28,all.length),seed=hash2(m.id,s.state.tick,24);
  const sites=Array.from({length:count},(_,i)=>center(all[Math.floor((i+seed)*all.length/count)],w));
  const arcs:Arc[]=[];
  for(const p of sites)for(const q of sites){
    const dx=q.x-p.x,dy=q.y-p.y,l=Math.hypot(dx,dy);
    if(l<1.32||l>11)continue;
    const dist=Math.hypot(p.x-m.x,p.y-m.y);
    for(const angle of [1.32,-1.32,2.94,-2.94,.49,-.49,0]){
      const curve=2*Math.sin(angle*.5)/l;
      if(Math.abs(curve)>1.27)continue;
      const length=curve?angle/curve:l;
      if(length<train+1.46||length>train+9.1)continue;
      const heading=Math.atan2(dy,dx)-angle*.5;
      const score=Math.min(5.75,length-train)-.32*dist+.377*Math.abs(angle)
        +.48*hash2(m.id+Math.floor(p.x*2+p.y*w),q.x*w+q.y,s.state.tick);
      arcs.push({...p,heading,curve,length,score});
    }
  }
  arcs.sort((p,q)=>q.score-p.score);
  for(const p of arcs){
    let px=p.x,py=p.y,ok=true;
    const steps=Math.ceil(p.length/.133);
    for(let i=0;i<=steps&&ok;i++){
      const at=arcPoint(p.x,p.y,p.heading,p.curve,i*p.length/steps);
      const t=tileAt(s,at.x,at.y);
      ok=s.d.exhibitAt[t]===m.exhibit&&wetAt(s,t)&&standable(s,t,mask)&&!s.d.buildingAt[t]&&
        straight(s,px,py,at.x,at.y,mask,0);
      if(ok)for(const d of [-1,1]){
        if(!wetAt(s,tileAt(s,at.x-d*Math.sin(at.head)*body.half,at.y+d*Math.cos(at.head)*body.half)))ok=false;
      }
      if(ok&&(i===steps||i%3===0))ok=fits(s,at.x,at.y,at.head,body);
      px=at.x;py=at.y;
    }
    if(ok)return p;
  }
}

/** This is also used by command quotes. Only the returned function may
 * change a target. Leave other broods, tired birds and meals alone. */
export function familySwim(s:Sim,a:Animal,r:Region,peers:readonly Animal[]){
  const m=broodMother(s,a);
  if(!m||!peers.includes(m)||!free(m)||!calm(s,m))return;
  const kids=peers.filter(b=>junior(s,m,b)&&free(b)&&calm(s,b))
    .sort((p,q)=>q.born-p.born||p.id-q.id);
  if(!kids.length||a!==m&&!kids.includes(a))return;
  if(kids.indexOf(a)>=8)kids[7]=a;
  if(kids.length>8)kids.length=8;
  const family=[m,...kids],sp=SPECIES[m.species],mask=maskFor(sp,false);
  const gap=[0];
  for(let i=1;i<family.length;i++){
    gap.push(gap[i-1]+bodyFor(s,family[i-1]).aft+bodyFor(s,family[i]).fore+.104);
  }
  const train=gap[gap.length-1],path=course(s,m,r,train);
  if(!path)return;
  const legs=gap.map(d=>arcPoint(path.x,path.y,path.heading,path.curve,train-d));
  const length=path.length-train,curve=path.curve;
  const carry=isSwan(m.species)&&yearsOld(s,kids[0])/sp.maturity<.26&&length>2.27;
  const ticks=Math.max(carry?112:63,Math.ceil(length/(sp.speed*.091)));
  let wait=0;
  for(let i=0;i<family.length;i++){
    const b=family[i],p=legs[i];
    const steps=walkTo(s,tileAt(s,b.x,b.y),tileAt(s,p.x,p.y),mask);
    if(!Number.isFinite(steps))return;
    wait=Math.max(wait,steps);
  }
  return ()=>{
    for(let i=0;i<family.length;i++){
      const b=family[i],p=legs[i];
      setOut(s,b,sp,'brood',p.x,p.y);
      b.actUntil=s.state.tick+171+Math.ceil(wait/(sp.speed*.067));
      b.brood={mother:m.id,size:family.length,heading:p.head,curve,length,behind:gap[i],
        ready:false,start:0,ticks,rider:carry&&i===1};
    }
  };
}

function release(s:Sim,a:Animal,finished=false){
  a.brood = undefined;
  if(a.plan!=='brood')return;
  a.plan=null;
  a.act=wetAt(s,tileAt(s,a.x,a.y))?'swim':'idle';
  a.tx=a.x;a.ty=a.y;a.actUntil=s.state.tick+12+a.id%19;
  if(finished){
    a.stimulation=Math.min(100,a.stimulation+6);
    a.paddledAt=s.state.tick;
  }
}

/** A paused move or transfer must also let the other birds go. */
export function releaseBrood(s:Sim,a:Animal){
  const mother=a.brood?.mother;
  if(!mother)return;
  for(const q of s.d.animalsIn(a.exhibit))if(q.brood?.mother===mother)release(s,q);
}

/** Keep departures together. A missing family member, transfer or
 * repainted bank invalidates the outing, even during the approach. */
export function paddleTogether(s:Sim,a:Animal,peers:readonly Animal[],was:number){
  const b=a.brood,tick=s.state.tick;
  if(!b||!waterfowl(a.species)){release(s,a);return;}
  const family=peers.filter(q=>q.brood?.mother===b.mother&&q.plan==='brood');
  const done=()=>{for(const q of family)release(s,q);};
  const mother=family.find(q=>q.id===b.mother);
  const ref=mother?.brood;
  if(family.length!==b.size||!mother||!ref||!grown(s,mother)||mother.sex!=='f'||
      family.some(q=>!calm(s,q)||q.exhibit!==a.exhibit||q!==mother&&!junior(s,mother,q)))return done();

  const sp=SPECIES[a.species],mask=maskFor(sp,false),place=tileAt(s,a.tx,a.ty);
  if(s.d.exhibitAt[place]!==a.exhibit||!wetAt(s,place)||!standable(s,place,mask)||s.d.buildingAt[place])return done();
  if(!b.start){
    if(tick>a.actUntil)return done();
    if(!b.ready){
      const g=gaitFor(s,a,sp,mask);
      g.stop=.046;g.direct=true;g.glide=.04;g.speed*=1.15;
      const got=advance(s,a,a.tx,a.ty,g,was,peers,q=>bodyFor(s,q));
      if(got==='lost')return done();
      a.act=wetAt(s,tileAt(s,a.x,a.y))?'swim':'walk';
      if(got==='going')return;
      if(!straight(s,a.x,a.y,a.tx,a.ty,mask,0))return done();
      a.x=a.tx;a.y=a.ty;
      const turn=angDiff(a.heading,b.heading);
      a.heading+=clamp(turn,-.27,.27);
      if(Math.abs(turn)>.27)return;
      b.ready=true;
    }
    if(a===mother&&family.every(q=>q.brood!.ready)){
      for(const q of family){
        q.brood!.start=tick+2;q.actUntil=tick+3+b.ticks;
      }
    }
    return;
  }
  if(tick<b.start)return;
  if(tick>b.start+b.ticks){
    for(const q of family)release(s,q,true);
    return;
  }
  const p=paddleAt(b,a.tx,a.ty,tick);
  const at=tileAt(s,p.x,p.y);
  if(Math.hypot(p.x-a.x,p.y-a.y)>.19||!wetAt(s,at)||s.d.exhibitAt[at]!==a.exhibit||s.d.buildingAt[at]||
    !standable(s,at,mask)||!straight(s,a.x,a.y,p.x,p.y,mask,0))return done();
  a.heading=p.head;a.x=p.x;a.y=p.y;a.act='swim';
}

export function familyCaption(s:Sim,a:Animal){
  const b=a.brood;
  if(!b)return;
  const name=broodName(a),mother=b.mother===a.id;
  if(!b.start)return mother?'Gathering her '+name:'Joining the family at the pond';
  if(mother)return 'Leading her '+name+' across the pond';
  if(b.rider&&onBack(b,s.state.tick)>.6)return 'Riding on mother’s back';
  return 'Following mother’s wake';
}
