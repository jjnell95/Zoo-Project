import type { Animal, Prop, PropId, Sim } from '../core/types.ts';
import { PROPS, SPECIES } from '../content/index.ts';
import { angDiff, clamp } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { ambushAt, isSalamander } from '../core/bottom-hunt.ts';
import { dietFor, foragesOn } from '../core/reef-life.ts';
import { bodyFor } from './animal-mind.ts';
import { advance, keepIn, nudge, straight, type Gait } from './animal-nav.ts';
import { bedRadius } from './tank-bed.ts';
import { reefLevel } from './reef-contact.ts';

// The swimmable profile near the top of a coral narrows considerably.
// Prey on the sand must clear the whole skirt, even on a soft colony.
// Values cover all three model variants below one tenth of a tile.
const skirts:Partial<Record<PropId,number>>={
  button_polyps:.34,star_polyps:.32,tree_worms:.32,tube_worms:.32,organ_pipe:.28,
  sea_stars:.35,urchin_pool:.35,mussel_bed:.35,shoal_grass:.29,turtle_grass:.21,
  sea_lettuce:.3,hairgrass:.31,willow_moss:.31,java_fern:.18,vallisneria:.21,
  amazon_sword:.18,fanwort:.17,hornwort:.2,red_rotala:.19,water_wisteria:.252,
};
const skirt=(p:Prop)=>skirts[p.def]??(bedRadius(PROPS[p.def])?.36:.153);
export const hidingEdge=(p:Prop)=>skirt(p)*p.scale+.079;

function cover(s:Sim,p:Prop,x:number,y:number,bodyX:number,bodyY:number){
  const {d,state:{world:w}}=s;
  let overlap=0;
  for(let j=Math.max(0,Math.floor(y-.81));j<=Math.min(w.h-1,Math.floor(y+.81));j++){
    for(let i=Math.max(0,Math.floor(x-.81));i<=Math.min(w.w-1,Math.floor(x+.81));i++){
      const list=d.propsAt.get(j*w.w+i);
      if(!list)continue;
      for(const q of list){
        if(q===p)continue;
        const r=skirt(q)*q.scale,soft=PROPS[q.def].flexible&&q.def!=='star_polyps';
        const gap=Math.hypot(x-q.x,y-q.y)-r;
        if(gap<.092)overlap+=(.092-gap)*(soft?.74:4.5);
        if(!soft)overlap+=Math.max(0,r+.082-Math.hypot(bodyX-q.x,bodyY-q.y))*1.27;
      }
    }
  }
  return overlap;
}
const reach=(a:Animal,fore:number,lunge=0)=>fore*(isSalamander(a.species)?1.34-.303*lunge:.857-.177*lunge);

/** Choose an open patch next to the precise clump, with space for
 * both the approach and the animal's tail or trailing arms. */
export function huntOnBed(s:Sim,a:Animal,peers:readonly Animal[],plants:readonly Prop[]){
  const diet=dietFor(a);
  if(!diet)return;
  const body=bodyFor(s,a);
  let best=-Infinity,heading=0,plant:Prop|undefined;
  for(const p of plants){
    if(!foragesOn(diet,p.def)||peers.some(b=>b!==a&&b.plan==='forage'&&b.tx===p.x&&b.ty===p.y))continue;
    const dx=p.x-a.x,dy=p.y-a.y,bearing=Math.atan2(dy,dx);
    const score=hash2(p.id,a.id,Math.floor(s.state.tick/127))-.139*Math.hypot(dx,dy)-.107*Math.abs(angDiff(a.heading,bearing));
    if(score<=best||!straight(s,a.x,a.y,p.x,p.y,0,0))continue;
    const edge=hidingEdge(p),d=edge+reach(a,body.fore);
    for(let i=0;i<16;i++){
      const delta=Math.ceil(i/2)*Math.PI/8,rank=score-delta*.143;
      if(rank<=best)break;
      const h=bearing+(i%2?-1:1)*delta,c=Math.cos(h),f=Math.sin(h);
      const x=p.x-c*d,y=p.y-f*d;
      if(!straight(s,a.x,a.y,x,y,0,0)||!straight(s,p.x,p.y,x-c*body.aft,y-f*body.aft,0,0))continue;
      const side=body.half*1.06;
      if(!straight(s,x,y,x+f*side,y-c*side,0,0)||!straight(s,x,y,x-f*side,y+c*side,0,0))continue;
      if(reefLevel(s,a.exhibit,x,y)>.026||reefLevel(s,a.exhibit,p.x-c*edge,p.y-f*edge)>.024||
        reefLevel(s,a.exhibit,x+c*body.fore*.44,y+f*body.fore*.44)>.049)continue;
      const shade=cover(s,p,p.x-c*edge,p.y-f*edge,x,y);
      if(rank-shade<=best)continue;
      plant=p;heading=h;best=rank-shade;
      if(!shade)break;
    }
  }
  if(!plant)return;
  const p=plant;
  return ()=>{
    a.tx=p.x;a.ty=p.y;a.tz=.002;a.biteHeading=heading;
    a.plan='forage';a.act='walk';
    a.actUntil=s.state.tick+95+Math.ceil(Math.hypot(a.x-p.x,a.y-p.y)*25/SPECIES[a.species].speed);
  };
}

export function followPrey(s:Sim,a:Animal,peers:readonly Animal[],was:number,p:Prop){
  const angle=a.biteHeading,diet=dietFor(a);
  if(angle===undefined||!Number.isFinite(angle)||!diet||(a.act!=='walk'&&a.act!=='enrich'))return false;
  const tick=s.state.tick,pose=ambushAt(a,tick),body=bodyFor(s,a),c=Math.cos(angle),f=Math.sin(angle);
  const edge=hidingEdge(p),dist=edge+reach(a,body.fore,pose?.lunge);
  const x=p.x-dist*c,y=p.y-dist*f,d=Math.hypot(x-a.x,y-a.y);
  if(!straight(s,a.x,a.y,x,y,0,0)||!straight(s,x,y,p.x,p.y,0,0)||
    reefLevel(s,a.exhibit,x,y)>.09||reefLevel(s,a.exhibit,p.x-edge*c,p.y-edge*f)>.1)return false;
  const speed=clamp(SPECIES[a.species].speed*.081,.023,.069);
  const g:Gait={mask:0,body,speed,stop:.112,turn:.143,glide:.137,direct:true,clear:.082,girth:body.half};
  // Start turning before the nose meets the glass. A long-bodied
  // animal can otherwise stall just short of a tangential approach.
  if(d>Math.max(.247,body.fore+.064)){
    if(pose||advance(s,a,x,y,g,was,peers,b=>bodyFor(s,b))==='lost')return false;
  }else{
    a.heading+=clamp(angDiff(a.heading,angle),-.138,.138);
    const stride=Math.min(1,(pose?.056:.025)/Math.max(.001,d));
    nudge(s,a,(x-a.x)*stride,(y-a.y)*stride,g,0);
    keepIn(s,a,g);
  }
  a.pz=a.z;
  const ground=reefLevel(s,a.exhibit,a.x,a.y);
  a.z+=clamp((ground+.002-a.z)*.54,-.071,.092);
  if(!pose&&Math.hypot(x-a.x,y-a.y)<.02&&Math.abs(angDiff(a.heading,angle))<.118&&a.z<.041){
    a.act='enrich';a.actUntil=tick+diet.ticks;
  }
  return true;
}
