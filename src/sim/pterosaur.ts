import type { Animal, Sim } from '../core/types.ts';
import { PTEROSAUR_LENGTH, PTEROSAUR_SPAN, pterosaurArc } from '../core/pterosaur.ts';
import { groundY } from '../core/grid.ts';
import { drawnSize } from '../core/bodies.ts';
import { SPECIES, PROPS } from '../content/index.ts';
import { buildStamp } from './animal-memory.ts';
import { DEN, HARD, ROCK, fits, groundOf, straight, tileAt, wetAt, type Body, type Region } from './animal-nav.ts';

const LENGTH=drawnSize(SPECIES.quetzalcoatlus.size);
const HALF=LENGTH*.5*PTEROSAUR_SPAN/PTEROSAUR_LENGTH;
const mask=HARD|ROCK|DEN;
const seen=new WeakMap<NonNullable<Animal['flight']>,number>();

// Trace the clear airspace for both wrists, along the body and out to
// both wingtips. Include the bill and the folded projection at both ends.
// The span is based on the adult drawing even for a newly fledged animal.
function openAir(s:Sim,a:Animal,x:number,y:number,fromX=a.x,fromY=a.y){
  const d=Math.hypot(x-fromX,y-fromY);
  if(d<.1||d>10)return false;
  const ux=(x-fromX)/d,uy=(y-fromY)/d;
  const h=groundY(s.state.world,fromX,fromY),end=groundY(s.state.world,x,y);
  if(Math.abs(h-end)>.52)return false;
  const {solid}=groundOf(s);
  for(let i=0,n=Math.ceil(d/.25);i<=n;i++){
    const u=i/n,cx=fromX+(x-fromX)*u,cy=fromY+(y-fromY)*u;
    const w=(i===0||i===n)?.44:Math.min(HALF,.77+Math.min(i,n-i)*.452);
    const ax=cx-uy*w,ay=cy+ux*w,bx=cx+uy*w,by=cy-ux*w;
    if(!straight(s,ax,ay,bx,by,mask,0))return false;
    for(let j=0;j<=8;j++){
      const px=ax+(bx-ax)*j/8,py=ay+(by-ay)*j/8,tile=tileAt(s,px,py);
      if(s.d.exhibitAt[tile]!==a.exhibit||solid[tile]&mask)return false;
      if(groundY(s.state.world,px,py)>h*(1-u)+end*u+.46)return false;
      for(const p of s.d.propsAt.get(tile)??[]){
        if(PROPS[p.def].height*p.scale>.48)return false;
      }
    }
  }
  return straight(s,fromX,fromY,x,y,mask,0);
}

const vacant=(a:Animal,peers:readonly Animal[],x:number,y:number)=>!peers.some(b=>b.id!==a.id&&
  (Math.hypot(b.x-x,b.y-y)<1.36||b.flight&&Math.hypot(b.tx-x,b.ty-y)<1.65));

// No random draw. Invitations and their previews can safely use the same
// search. Prefer distant contacts. Bound the candidates in very large pens.
export function crossing(s:Sim,a:Animal,r:Region,peers:readonly Animal[],body:Body){
  if(a.sick||a.composure<42||a.energy<=32||a.z>.03||a.flight||wetAt(s,tileAt(s,a.x,a.y)))return;
  const w=s.state.world.w,n=r.dry.length;
  const candidates:{x:number;y:number;d:number}[]=[];
  const start=(a.id*47+Math.floor(s.state.tick/43))%Math.max(1,n);
  for(let i=0,count=Math.min(100,n);i<count;i++){
    const tile=r.dry[(start+Math.floor(i*n/count))%n];
    const x=tile%w+.5,y=Math.floor(tile/w)+.5,d=Math.hypot(x-a.x,y-a.y);
    if(d<3.6||d>10||s.d.propsAt.get(tile)?.some(q=>PROPS[q.def].height>.29))continue;
    if(!vacant(a,peers,x,y))continue;
    candidates.push({x,y,d});
  }
  candidates.sort((a,b)=>b.d-a.d);
  for(const {x,y,d} of candidates){
    const heading=Math.atan2(y-a.y,x-a.x);
    if(!fits(s,x,y,heading,body)||!fits(s,a.x,a.y,heading,body)||!openAir(s,a,x,y))continue;
    // Avoid head-on and crossing routes with another animal in flight.
    if(peers.some(b=>b.id!==a.id&&b.flight&&conflict(a.x,a.y,x,y,b)))continue;
    return {x,y,d};
  }
}
function conflict(x0:number,y0:number,x:number,y:number,b:Animal){
  const dx=b.tx-b.x,dy=b.ty-b.y;
  for(let i=0;i<=10;i++){
    const px=x0+(x-x0)*i/10-b.x,py=y0+(y-y0)*i/10-b.y;
    const u=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy||1)));
    if((px-u*dx)**2+(py-u*dy)**2<4*HALF*HALF)return true;
  }
  return false;
}

type Air=NonNullable<Animal['flight']>;
// Check again after landscaping, a fence edit or a load. While the scene
// is unchanged, only the short step and the final landing need rechecking.
export function continueCrossing(s:Sim,a:Animal,q:Air,t:number,peers:readonly Animal[],body:Body){
  const w=s.state.world,stamp=buildStamp(s),tile=tileAt(s,a.tx,a.ty);
  if(q.tree||q.circle||q.hover||s.d.exhibitAt[tile]!==a.exhibit||wetAt(s,tile))return false;
  if(seen.get(q)!==stamp){
    if(!openAir(s,a,a.tx,a.ty,q.x,q.y))return false;
    seen.set(q,stamp);
  }
  if(t>.78&&(!vacant(a,peers,a.tx,a.ty)||!fits(s,a.tx,a.ty,a.heading,body)))return false;
  const {progress:u,height}=pterosaurArc(t),x=q.x+(a.tx-q.x)*u,y=q.y+(a.ty-q.y)*u;
  if(Math.hypot(x-a.x,y-a.y)>.51||s.d.exhibitAt[tileAt(s,x,y)]!==a.exhibit||
      !straight(s,a.x,a.y,x,y,mask,0))return false;
  const z=groundY(w,q.x,q.y)*(1-u)+groundY(w,a.tx,a.ty)*u;
  a.x=x;a.y=y;a.z=Math.max(0,z+height-groundY(w,x,y));return true;
}
