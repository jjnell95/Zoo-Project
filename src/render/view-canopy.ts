// Static light on the ground. Red holds the diffuse contact shade of
// nearby objects. Green is a projection along the key light used only
// when real-time shadows are off. Both follow the ground mesh, fitting
// the same texture to grass, paving, hills, banks and garden beds.
import * as THREE from 'three';
import { BARRIERS, BUILDINGS, PROPS } from '../content/index.ts';
import { BARRIER_IDS } from '../content/ids.ts';
import { clamp, edgeInfo, footprint, groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { along } from '../core/track.ts';
import type { GameState, Prop, World } from '../core/types.ts';
import { barrierHeight } from './models-barriers.ts';
import { deck, type Layout } from './transit-layout.ts';

const MARGIN=4;
const PALMS=new Set(['date_palm','royal_palm','coconut','traveller_palm','fan_palm','banana','tree_fern']);
const NARROW=new Set(['spruce','larch','fir','cypress','bamboo','saguaro','euphorbia']);

/** Coverage of the forest floor, independent of the direction of the sun.
 * A high canopy can shade a group of neighboring tiles. A thicket can
 * close the gaps between trees. Pack four densities into the two spare
 * bits in the terrain texture and interpolate them with the soil. */
export function woodland(w:World,plants:readonly Prop[]){
  const cover=new Uint8Array(w.w*w.h);
  for(const p of plants){
    const d=PROPS[p.def];
    const tree=d.kind==='tree';
    if ((!tree && d.kind !== 'shrub') || d.height < .37 || d.needs === 'tank') continue;
    const radius=Math.min(2.65,(tree?1.13+Math.min(d.height,3)*.29:.95)*(p.scale||1));
    const inv=1/(radius*radius),weight=tree?3.25:1.26;
    const left=Math.max(0,Math.ceil(p.x-radius-.5)),right=Math.min(w.w-1,p.x+radius-.5);
    for(let z=Math.max(0,Math.ceil(p.y-radius-.5));z<=Math.min(w.h-1,p.y+radius-.5);z++){
      const dz=z+.5-p.y;
      for(let x=left;x<=right;x++){
        const i=z*w.w+x,dx=x+.5-p.x;
        if(cover[i]===3)continue;
        const add=Math.round(weight*(1-(dx*dx+dz*dz)*inv));
        if(add>0)cover[i]=Math.min(3,cover[i]+add);
      }
    }
  }
  return cover;
}

export class Canopy {
  readonly texture:THREE.DataTexture;
  readonly uv=new THREE.Vector4();
  private data:Uint8Array;
  private width:number;
  private height:number;
  private scale:number;
  private stateKey='';
  private dx=0;
  private dz=0;
  private bare=false;

  constructor(private world:World,small=false){
    const width=world.w+MARGIN*2,height=world.h+MARGIN*2;
    const s=this.scale=small?1:Math.min(16,Math.max(1,Math.floor(1440/Math.max(width,height))));
    this.width=s*width;this.height=s*height;
    const data=this.data=new Uint8Array(this.width*this.height*2);
    const tex=this.texture=new THREE.DataTexture(data,this.width,this.height,THREE.RGFormat);
    tex.minFilter=tex.magFilter=THREE.LinearFilter;
    tex.needsUpdate=true;
    this.uv.set(1/width,1/height,MARGIN/width,MARGIN/height);
  }

  // A soft ellipse or a rectangle swept along a segment. Matching the
  // penumbra at either end lets adjoining segments share the darker
  // sample instead of leaving dark knots where two pieces meet.
  private stroke(x:number,z:number,rx:number,rz:number,value:number,channel:0|1,
                 x2=x,z2=z,box=false,inner=.36){
    const s=this.scale;
    x=(MARGIN+x)*s-.5;z=(MARGIN+z)*s-.5;
    x2=(MARGIN+x2)*s-.5;z2=(MARGIN+z2)*s-.5;
    rx=Math.max(1.06,rx*s);rz=Math.max(1.06,rz*s);
    const minX=Math.max(0,Math.ceil(Math.min(x,x2)-rx)),minZ=Math.max(0,Math.ceil(Math.min(z,z2)-rz));
    const maxX=Math.min(this.width-1,Math.max(x,x2)+rx),maxZ=Math.min(this.height-1,Math.max(z,z2)+rz);
    const u=(x2-x)/rx,v=(z2-z)/rz,inv=u||v?1/(u*u+v*v):0;
    const data=this.data,fall=1/(1-inner);
    for(let j=minZ;j<=maxZ;j++){
      const b=(j-z)/rz;
      for(let i=minX,k=(j*this.width+minX)*2+channel;i<=maxX;i++,k+=2){
        const a=(i-x)/rx,t=Math.max(0,Math.min(1,(a*u+b*v)*inv));
        const dx=a-u*t,dz=b-v*t;
        const q=box?Math.max(Math.abs(dx),Math.abs(dz)):dx*dx+dz*dz;
        if(q>=1)continue;
        const blend=Math.min(1,(1-q)*fall);
        const tone=value*blend*blend*(3-2*blend);
        if(tone>data[k])data[k]=tone;
      }
    }
  }

  // On a slope the tip can land higher or lower than the root.
  private projected(x:number,z:number,h:number){
    const w=this.world;
    const dz=groundY(w,x,z)-groundY(w,x+this.dx*h,z+this.dz*h);
    return Math.max(h*.5,h+clamp(dz,-.5,.5));
  }

  private plant(p:Prop){
    const d=PROPS[p.def];
    if(d.height<.13||d.needs==='water'||d.needs==='tank')return;
    const x=p.x,z=p.y,k=p.scale||1,tree=d.kind==='tree';
    const r=k*(d.size===2?.56:.34),h=d.height*k;
    this.stroke(x,z,r*1.44,r*1.44,tree?137:109,0,x,z,false,.012);
    if(!this.bare)return;
    if(!tree){
      const spread=r*(d.kind==='grass'?.77:1.03);
      this.stroke(x,z,spread,spread,d.kind==='grass'?93:160,1,x+this.dx*h*.52,z+this.dz*h*.52);
      return;
    }
    const height=this.projected(x,z,h),u=x+height*this.dx*.8,v=z+height*this.dz*.8;
    const narrow=NARROW.has(d.id);
    this.stroke(x,z,.096*k,.096*k,158,1,u,v);
    if(narrow){
      this.stroke(u,v,r*.88,r*.88,177,1,x+(u-x)*.32,z+(v-z)*.32);
      this.stroke(u,v,r*.42,r*.42,169,1,x+height*this.dx,z+height*this.dz);
    }else if(PALMS.has(d.id)){
      // Fronds open out around a slim trunk.
      const angle=hash2(p.id,6)*6;
      for(let i=0;i<7;i++){
        const a=angle+i*.898,dx=Math.cos(a)*k,dz=Math.sin(a)*k;
        this.stroke(u+dx*.1,v+dz*.1,.119*k,.119*k,171,1,u+dx*.57,v+dz*.57,false,.09);
      }
    }else{
      const span=r*(.93+.33*d.shade),lobe=span*.7;
      this.stroke(u,v,span*.88,span*.88,225,1);
      for(let j=0;j<6;j++){
        const a=j*1.047+p.rot,move=span*(.31+.29*hash2(j,5,p.id));
        this.stroke(u+Math.sin(a)*move,v+Math.cos(a)*move,lobe,lobe,172+42*hash2(j,4,p.id),1);
      }
    }
  }
  private lines(layout:Layout){
    const rail=layout.line.kind==='monorail';
    for(const stop of layout.stations){
      const x=stop.x,z=stop.z,h=stop.up-stop.ground;
      this.stroke(x,z,.72,.72,140,0,x,z,true,.17);
      if(!this.bare)continue;
      this.stroke(x,z,.13,.13,193,1,x+this.dx*h,z+this.dz*h);
      const u=x+this.dx*(h+.48),v=z+this.dz*(h+.48);
      this.stroke(u,v,1.12,.88,185,1,u,v,true,.58);
    }
    if(!this.bare)return;
    for(const leg of layout.legs){
      const n=Math.max(1,Math.ceil(leg.length/(leg.track.sweep?.68:1.5)));
      let x=0,z=0;
      for(let j=0;j<=n;j++){
        const q=j/n,p=along(leg.track,q);
        const h=deck(leg,q)-groundY(this.world,p.x,p.y);
        const u=p.x+this.dx*h,v=p.y+this.dz*h;
        if(j)this.stroke(x,z,rail?.36:.099,rail?.36:.099,rail?147:80,1,u,v);
        x=u;z=v;
      }
      for(const p of leg.towers){
        const h=deck(leg,p.t)-p.ground;
        this.stroke(p.x,p.z,.11,.11,149,1,p.x+this.dx*h,p.z+this.dz*h);
      }
    }
  }
  update(state:GameState,key:string,sun:THREE.Vector3,bare:boolean,lines:()=>Iterable<Layout>){
    const dx=bare?-sun.x/sun.y:0,dz=bare?-sun.z/sun.y:0;
    if(key===this.stateKey && bare===this.bare && Math.abs(dx-this.dx)+Math.abs(dz-this.dz)<.06)return;
    this.stateKey=key;this.dx=dx;this.dz=dz;this.bare=bare;
    this.data.fill(0);
    const w=this.world;
    for(const p of state.props)this.plant(p);
    for(const b of state.buildings){
      const d=BUILDINGS[b.def];
      if(d.place==='tank')continue;
      const [a,c]=footprint(d,b.rot),x=b.x+a/2,z=b.y+c/2;
      if(d.onPath||d.role==='enrich'||d.role==='light'||d.role==='rest'){
        if(bare){
          const r=d.role==='light'?.097:.24;
          this.stroke(x,z,r,r,142,1,x+dx*d.height*.71,z+dz*d.height*.71);
        }
        continue;
      }
      this.stroke(x,z,a*.5+.36,c*.5+.36,140,0,x,z,true,.47);
      if(bare){
        const rise=this.projected(x,z,d.height*.73);
        this.stroke(x,z,a*.52+.06,c*.52+.06,211,1,x+dx*rise,z+dz*rise,true,.8);
      }
    }
    for(let e=0;e<w.barrier.length;e++)if(w.barrier[e]){
      const d=BARRIERS[BARRIER_IDS[w.barrier[e]-1]];
      if(d.sunken)continue;
      const {x,y:z,horizontal}=edgeInfo(w,e),u=x+(horizontal?1:0),v=z+(horizontal?0:1);
      this.stroke(x,z,.22,.22,116,0,u,v,false,.018);
      if(!bare)continue;
      const h=barrierHeight(d.id);
      this.stroke(x,z,.071,.071,145,1,x+dx*h,z+dz*h);
      const span=Math.max(1,Math.ceil(h*5));
      for(let j=1;j<=span;j++){
        const ox=dx*h*j/span,oz=dz*h*j/span;
        const depth=j===span?135:158*(1-d.view*.91);
        this.stroke(x+ox,z+oz,.118,.118,depth,1,u+ox,v+oz);
      }
    }
    for(const l of lines())this.lines(l);
    this.texture.needsUpdate=true;
  }
  dispose(){this.texture.dispose();}
}
