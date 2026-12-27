import type { Animal, Prop, Sim } from '../core/types.ts';
import { SPECIES, TERRAIN, TERRAIN_IDS, waterDepth } from '../content/index.ts';
import { CLAM_FEED, CLAM_TICKS, clamFood } from '../core/clams.ts';
import { angDiff, clamp } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { advance, keepIn, maskFor, nudge, straight, tileAt, wetAt, type Body, type Gait } from './animal-nav.ts';
import { bodyFor } from './animal-mind.ts';
import { tankBed } from './tank-bed.ts';

function water(s:Sim,a:Animal,tank:boolean,x:number,y:number){
  const t=tileAt(s,x,y);
  if(s.d.exhibitAt[t]!==a.exhibit)return false;
  if(tank)return true;
  const id=TERRAIN_IDS[s.state.world.terrain[t]];
  return TERRAIN[id].water==='salt'&&waterDepth(id)>.26;
}

// In this stance the neck bends towards the sand and the tusks lie back
// along it. Leave a channel for the trailing flippers and both shoulders.
function position(s:Sim,a:Animal,tank:boolean,body:Body,p:Prop,angle:number){
  const mask=maskFor(SPECIES.walrus,tank),c=Math.cos(angle),f=Math.sin(angle);
  const scale=body.fore/(.49*2.05)*(a.sex==='f'?.84:1);
  const d=.598*scale,x=p.x-d*c,y=p.y-d*f;
  const backX=x-body.aft*c,backY=y-body.aft*f;
  const side=body.half*1.11;
  if(!water(s,a,tank,x,y)||!water(s,a,tank,backX,backY)||
    !water(s,a,tank,x+side*f,y-side*c)||!water(s,a,tank,x-side*f,y+side*c)||
    !straight(s,p.x,p.y,backX,backY,mask,0)||!straight(s,x-side*f,y+side*c,x+side*f,y-side*c,mask,0))return;
  const z=tank?.47*scale+.033:0;
  if(tank&&tankBed(s,{x,y,z,exhibit:a.exhibit,id:a.id,heading:angle},body,0,p).floor>z-.1)return;
  return {x,y,z,mask};
}

export function seekClams(s:Sim,a:Animal,peers:readonly Animal[],garden:readonly Prop[]){
  const tank=!!s.d.byId.exhibit(a.exhibit)?.tank,body=bodyFor(s,a);
  let best=-Infinity,bed:Prop|undefined,heading=0;
  for(const p of garden){
    if(p.def!=='clam_bed'||!water(s,a,tank,p.x,p.y)||
      peers.some(b=>b!==a&&clamFood(b)&&b.tx===p.x&&b.ty===p.y))continue;
    const dx=p.x-a.x,dy=p.y-a.y,bearing=Math.atan2(dy,dx);
    const score=hash2(p.id,a.id,Math.floor(s.state.tick/103))-.27*Math.hypot(dx,dy)-.16*Math.abs(angDiff(a.heading,bearing));
    for(let i=0;i<24;i++){
      const delta=Math.ceil(i/2)*Math.PI/12,angle=bearing+(i%2?1:-1)*delta,rank=score-delta*.19;
      if(rank<=best)break;
      const spot=position(s,a,tank,body,p,angle);
      if(!spot)continue;
      // Test the final pose with the same wall and boulder clearance
      // the swimmer will use. An angled flipper may clip a corner even
      // when the straight centreline and both shoulders fit.
      const model={...a,x:spot.x,y:spot.y,heading:angle};
      if(keepIn(s,model,{body,mask:spot.mask})>.007)continue;
      const clear=straight(s,a.x,a.y,spot.x,spot.y,spot.mask,0);
      const value=rank-(clear?0:.379);
      if(value<=best)continue;
      best=value;bed=p;heading=angle;
      if(clear)break;
    }
  }
  if(!bed)return;
  const p=bed;
  return ()=>{
    a.tx=p.x;a.ty=p.y;a.tz=0;a.biteHeading=heading;
    a.plan='forage';a.act=tank||wetAt(s,tileAt(s,a.x,a.y))?'swim':'walk';
    // A walrus may have to shuffle past a whole resting group on
    // land before it can swim, especially on a thin island shore.
    a.actUntil=s.state.tick+(tank?120:223)+Math.ceil(Math.hypot(a.x-p.x,a.y-p.y)*(tank?35:49));
  };
}

export function followClams(s:Sim,a:Animal,peers:readonly Animal[],was:number,p:Prop){
  const tank=!!s.d.byId.exhibit(a.exhibit)?.tank,angle=a.biteHeading,feeding=a.act==='enrich';
  if(angle===undefined||!Number.isFinite(angle)||!water(s,a,tank,p.x,p.y)||(!feeding&&a.act!=='walk'&&a.act!=='swim'))return false;
  const body=bodyFor(s,a),spot=position(s,a,tank,body,p,angle);
  if(!spot)return false;
  const {x,y,z,mask}=spot,dx=x-a.x,dy=y-a.y,d=Math.hypot(dx,dy);
  if(feeding){
    if(d>.089||Math.abs(angDiff(a.heading,angle))>.19)return false;
    if(s.state.tick===a.actUntil-CLAM_TICKS+CLAM_FEED){
      a.hunger=Math.min(100,a.hunger+3);
      a.stimulation=Math.min(100,a.stimulation+6);
    }
    return true;
  }
  const swim=tank||wetAt(s,tileAt(s,a.x,a.y));
  const near=d<Math.max(.31,body.fore*.79)&&straight(s,a.x,a.y,x,y,mask,0);
  const speed=swim?.061:.032;
  a.act=swim?'swim':'walk';
  const g:Gait={mask,body,speed,stop:.097,turn:.138,glide:.157,direct:false,clear:.106,girth:body.half};
  if(tank){
    const bed=tankBed(s,a,body,near?0:speed,p);
    a.pz=a.z;
    a.z+=clamp((Math.max(z,bed.ahead+.12)-a.z)*.27,-.051,.066);
    g.bend=bed.bend;
  }
  if(!near)return advance(s,a,x,y,g,was,peers,b=>bodyFor(s,b))!=='lost';
  a.heading+=clamp(angDiff(a.heading,angle),-.118,.118);
  const stride=Math.min(1,.032/Math.max(.001,d));
  nudge(s,a,dx*stride,dy*stride,g,0);
  keepIn(s,a,g);
  if(Math.hypot(x-a.x,y-a.y)<.019&&Math.abs(angDiff(a.heading,angle))<.079&&Math.abs(a.z-z)<.064){
    a.act='enrich';a.actUntil=s.state.tick+CLAM_TICKS;
  }
  return true;
}
