import type { Animal } from '../core/types.ts';
import { bodyLength, type Body } from '../core/bodies.ts';
import { galleryStride, GALLERY_HEIGHT, GALLERY_RADIUS, type Gallery } from '../core/gallery.ts';
import { clamp } from '../core/grid.ts';

/** Horizontal distance to the axis of the planted gallery. Clip at
 * the two ends too, for tanks that turn back around a narrow cove. */
function distance(w:number,g:Gallery,x:number,y:number,dx:number,dy:number,front:number,back:number){
  const across=galleryStride(w,g)===1;
  const u=across?x:y,v=across?y:x,a=across?dx:dy,b=across?dy:dx;
  const l=across?g.from%w:Math.floor(g.from/w);
  const r=across?g.to%w+1:Math.floor(g.to/w)+1;
  const mid=(across?Math.floor(g.from/w):g.from%w)+.5;
  let start=-back,end=front;
  if(Math.abs(a)>.00001){
    const first=(l-u)/a,last=(r-u)/a;
    start=Math.max(start,Math.min(first,last));
    end=Math.min(end,Math.max(first,last));
    if(end<start)return Infinity;
  }else if(u<l||u>r)return Infinity;
  const p=v+start*b-mid,q=v+end*b-mid;
  return p*q<=0?0:Math.min(Math.abs(p),Math.abs(q));
}

function profile(d:number,ramp:number){
  if(d>GALLERY_RADIUS+ramp)return 0;
  if(d>GALLERY_RADIUS){
    const f=(GALLERY_RADIUS+ramp-d)/ramp;
    return (GALLERY_HEIGHT-GALLERY_RADIUS)*f*f*(3-2*f);
  }
  return GALLERY_HEIGHT-GALLERY_RADIUS+Math.sqrt(GALLERY_RADIUS**2-Math.max(0,d)**2);
}

/** Sky above the arch is still part of the aquarium. A bottom dweller
 * follows the glass, a fish sees it ahead and begins to rise early. */
export function glassRoof(w:number,g:Gallery,x:number,y:number,ramp=.081){
  return profile(distance(w,g,x,y,0,0,0,0),ramp);
}

type Place=Pick<Animal,'x'|'y'|'heading'>&Partial<Pick<Animal,'species'>>;

/** The downstroke sweeps a much wider arc than the shell. Allow for
 * the wrist, the steering stroke and banking, all scaled for young.
 * Begin lifting in the approach, before the first flipper arrives. */
function strokeHeight(w:number,g:Gallery,p:Place,body:Body,lead=0){
  const id=p.species;
  if(id!=='hawksbill'&&id!=='sea_turtle'&&id!=='leatherback')return 0;
  const length=bodyLength(id,body);
  const d=distance(w,g,p.x,p.y,Math.cos(p.heading),Math.sin(p.heading),
    length*.334+lead,length*.15);
  const out=Math.max(0,d-.273*length);
  const reach=GALLERY_RADIUS+.627*length;
  if(out<reach*.862)return GALLERY_HEIGHT-GALLERY_RADIUS+Math.sqrt(reach*reach-out*out);
  const last=GALLERY_HEIGHT-GALLERY_RADIUS+Math.sqrt(1-.862**2)*reach;
  const f=clamp(1-(out-reach*.862)/(.538+.317*length+(lead?.228:0)),0,1);
  return last*f*f*(3-2*f);
}
function bodyFloor(w:number,g:Gallery,p:Place,body:Body,lead=0){
  const dx=Math.cos(p.heading),dy=Math.sin(p.heading);
  const d=distance(w,g,p.x,p.y,dx,dy,body.fore*.86+lead,body.aft*.81);
  return profile(d-body.half*.82,lead>0?.557:.42);
}

export function galleryFloor(w:number,g:Gallery,p:Place,body:Body,lead=0){
  // The cruise controller adds clearance of its own above this bed.
  return Math.max(bodyFloor(w,g,p,body,lead),strokeHeight(w,g,p,body,lead)-.113);
}

/** The arms can grip the sides of a steep arch. Lift the mantle
 * before it reaches the glass, letting the trailing arms stay on sand. */
export function mantleOver(w:number,g:Gallery,a:Animal){
  const high=glassRoof(w,g,a.x,a.y,.413);
  if(!high)return;
  const edge=glassRoof(w,g,a.x,a.y);
  const low=Math.max(edge+.002,high*.96);
  if(a.z>=low)return;
  a.pz=Math.max(a.pz,low-.093);
  a.z=low;
}

/** Enforce the floor even during a special activity. Side fins can
 * clear the glass when the body center is still over open sand. */
export function clearGallery(w:number,g:Gallery,a:Animal,body:Body,place=false){
  const z=bodyFloor(w,g,a,body);
  const low=Math.max(z*(1+clamp(body.half*1.16+.024,.039,.529)),strokeHeight(w,g,a,body));
  if(a.z<low){
    // Do not turn the displacement from a build into vertical velocity.
    a.pz=place?low:Math.max(a.pz,low-.096);
    a.z=low;
  }
}
