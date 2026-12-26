import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lerp } from '../core/grid.ts';
import { along } from '../core/track.ts';
import { Kit } from './kit.ts';
import { circle, decal, rect, rod, type V3 } from './models-util.ts';
import { LANE, ROPE, station } from './models-transit.ts';
import { deck, type Layout, type Leg } from './transit-layout.ts';

const alloy='#8ea3ae', pale='#dfd9cb', dark='#354953', trim='#e8aa49', snow='#fff4df', lamp='#ffffbb', slate='#516472';

/** Straight hard-edged beams don't need smoothing. Keep all of the static
 * pieces of a line, including platforms, in a single draw. */
class Structure extends Kit {
  fit(part:THREE.BufferGeometry,x:number,y:number,z:number,angle:number) {
    this.parts.push(part.clone().rotateY(-angle).translate(x,y,z));
  }
  bake(){ return mergeGeometries(this.parts)!; }
}

/** The way to the platform has to read from either side of the path.
 * Recessed glazing, enamel bands and a lit up arrow repeat the line
 * colour all the way down to the walking surface. */
function entrance(k:Structure,side:number,coat:string,y:number){
  k.box(.069,.203,.555,dark,{p:[side*.131,y,0]});
  k.box(.021,.151,.508,coat,{p:[side*.173,y,0]});
  const at=(d:number)=>({p:[side*d,y,0] as V3,r:[0,side*Math.PI/2,0] as V3});
  decal(k,circle(.113,0,0,12),trim,at(.188));
  decal(k,circle(.095,0,0,12),'#153942',at(.191));
  decal(k,[[-.066,-.005],[0,.065],[.066,-.005],[.022,-.005],[.022,-.064],[-.022,-.064],[-.022,-.005]],lamp,at(.195));
  for(const d of [-1,1]){
    decal(k,rect(.107,.018,d*.181,.02),snow,at(.187));
    decal(k,rect(.065,.012,d*.166,-.015),trim,at(.187));
  }
}

export function lift(height:number,coat:string) {
  const k=new Structure(), h=height-.12, foot=-height;
  for(const s of [-1,1]){
    // An enclosed lift and an open lattice support. Leave a clear walk
    // between them on the real, usable path beneath each station.
    const z=.362*s;
    k.box(.367,.094,.24,slate,{p:[0,foot+.03,z]});
    k.box(.332,.039,.212,snow,{p:[0,foot+.097,z]});
    k.box(.34,.056,.192,trim,{p:[0,foot+.153,z]});
    if(s===1){
      k.box(.312,h,.178,'#29516a',{p:[0,foot+h/2,z]});
      k.box(.227,.462,.204,dark,{p:[0,foot+.269,z]});
      k.box(.197,.417,.218,alloy,{p:[0,foot+.252,z]});
      k.box(.01,.417,.222,dark,{p:[0,foot+.252,z]});
      for(const face of [-1,1]){
        const front={p:[0,foot+.285,z+face*.115] as V3,r:[0,face<0?Math.PI:0,0] as V3};
        for(const d of [-1,1]){
          decal(k,rect(.071,.174,d*.049,.039),'#153a48',front);
          decal(k,rect(.063,.055,d*.049,.091),'#6eb1be',{...front,p:[0,foot+.285,z+face*.118]});
        }
      }
      for(let i=0;i<Math.floor(h*3)-1;i++) k.box(.245,.02,.198,alloy,{p:[0,foot+.5+i/3,z]});
    } else {
      const n=Math.ceil(h/.46);
      for(let i=0;i<n;i++) k.add(rod([-.127*(i%2?1:-1),foot+h*i/n,z],[.127*(i%2?1:-1),foot+h*(i+1)/n,z],.024,4),slate);
    }
    for(const d of [-1,1]){
      k.box(.054,h,.197,pale,{p:[d*.139,foot+h/2,z]});
      k.box(.018,h,.208,coat,{p:[d*.14,foot+h/2,z]});
      // Thin face plates cost two triangles each and batch into the line mesh.
      const face=(depth:number)=>({p:[depth*d,foot,z] as V3,r:[0,d*Math.PI/2,0] as V3});
      decal(k,rect(.154,h-.115,0,h/2+.023),dark,face(.169));
      decal(k,rect(.113,h-.39,0,h/2+.135),coat,face(.172));
      decal(k,rect(.119,.286,0,.284),'#c78b45',face(.174));
      decal(k,rect(.095,.249,0,.284),'#1d4855',face(.177));
      decal(k,rect(.068,.067,0,.356),lamp,face(.18));
      const beams=Math.max(1,Math.floor((h-.65)/.46));
      for(let n=0;n<beams;n++){
        const size=(h-.7)/beams,level=.62+(n+.5)*size;
        decal(k,rect(.085,size-.066,0,level),'#246078',face(.175));
        decal(k,rect(.07,(size-.066)*.4,0,level+size*.19),'#6da1af',face(.178));
      }
      k.add(rod([d*.139,-.531,z],[d*.606,-.172,z*1.54],.046,5,.063),alloy);
    }
    k.box(.392,.116,.252,coat,{p:[0,foot+.546,z]});
    k.box(.396,.019,.258,trim,{p:[0,foot+.604,z]});
    k.box(.399,.021,.256,lamp,{p:[0,foot+.539,z]});
    k.box(.385,.039,.236,dark,{p:[0,foot+.477,z]});
    k.box(.438,.098,.292,slate,{p:[0,-.205,z]});
  }
  for(const side of [-1,1])entrance(k,side,coat,foot+.832);
  k.box(.44,.082,.717,coat,{p:[0,-.271,0]});
  k.box(.312,.024,.63,lamp,{p:[0,-.32,0]});
  return k.bake();
}

function tower(height:number,coat:string,cable:boolean,path:boolean) {
  const k=new Structure(), h=height+(cable?ROPE-.118:-.167);
  const sides=path?[-.458,.458]:[0];
  for(const side of sides){
    const r=path?.047:cable?.067:.102;
    const pillar=cable?slate:pale;
    k.cyl(r*1.57,r*1.92,.203,slate,{p:[0,-.052,side],seg:6});
    k.cyl(r*1.41,r*1.41,.048,coat,{p:[0,.15,side],seg:6});
    k.cyl(r*.69,r,h-.183,pillar,{p:[0,.183,side],seg:6});
    for(const f of [-1,1]) {
      k.add(rod([0,h-.483,side],[0,h-.041,side*.4+f*.348],r*.414,5,r*.687),pillar);
    }
    k.cyl(r,r,.066,trim,{p:[0,h-.501,side],seg:6});
  }
  k.box(cable?.216:.344,.093,1.028,cable?alloy:pale,{p:[0,h,0]});
  k.box(.211,.031,1.043,coat,{p:[0,h-.051,0]});
  for(const f of [-1,1]){
    k.box(.198,.076,.165,dark,{p:[0,h+.079,f*LANE]});
    if(cable) {
      for(const a of [-1,1]) k.cyl(.066,.066,.077,slate,{p:[a*.092,h+.072,f*LANE-.038],seg:7,r:[Math.PI/2,0,0]});
      k.box(.082,.081,.076,trim,{p:[0,h+.082,f*.473]});
    }
  }
  return k.bake();
}

function rail(k:Structure,l:Leg,color:string) {
  // Sweep the beam section along both rails. Matching rings give the
  // inside and outside rail their own lengths without seams on bends.
  const steps=l.track.sweep ? Math.ceil(Math.sqrt(l.length*Math.abs(l.track.sweep)*20)) : 1;
  const frames=Array.from({length:steps+1},(_,i)=>{
    const t=i/steps,{x,y:z,angle}=along(l.track,t);
    return {x,z,up:deck(l,t),dx:-Math.sin(angle),dz:Math.cos(angle)};
  });
  for(const d of [-1,1]){
    const segment=(dy:number,h:number,width:number,c:string)=>{
      const pos:number[]=[];
      let previous:V3[]=[];
      for(const {x,z,up,dx,dz} of frames){
        const corner=(sign:number,top:number):V3=>{
          const off=LANE*d+width*.5*sign;
          return [x+dx*off,up+dy+h*.5*top,z+dz*off];
        };
        const next=[corner(-1,-1),corner(-1,1),corner(1,1),corner(1,-1)];
        if(previous.length)for(let i=0;i<4;i++){
          const j=(i+1)%4;
          pos.push(...previous[i],...previous[j],...next[j],...previous[i],...next[j],...next[i]);
        }
        previous=next;
      }
      const shape=new THREE.BufferGeometry();
      shape.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      k.add(shape,c);
    };
    segment(-.083,.116,.119,pale);
    segment(-.087,.03,.126,color);
    segment(-.142,.031,.163,slate);
    segment(-.02,.025,.157,dark);
    segment(-.004,.014,.088,alloy);
  }
}

function wires(k:Structure,l:Leg) {
  const {a,b,track:{angle}}=l, stops=[0,...l.towers.map(v=>v.t),1];
  for(const d of [-1,1]){
    const pts:V3[]=[];
    for(let j=1;j<stops.length;j++) for(let i=j===1?0:1;i<=8;i++){
      const t=lerp(stops[j-1],stops[j],i/8);
      pts.push([lerp(a.x,b.x,t)-Math.sin(angle)*LANE*d,deck(l,t)+ROPE,lerp(a.z,b.z,t)+Math.cos(angle)*LANE*d]);
    }
    k.tube(pts,pts.map(()=>.017),dark,{seg:4});
  }
}

export function guideway(scene:Layout,coat:string) {
  const k=new Structure(),{line,legs,stations}=scene;
  const cable=line.kind==='gondola', house=station(line.kind,coat,line.open,line.roof);
  for(const p of stations) {
    k.fit(house,p.x,p.up,p.z,p.angle);
    const shaft=p.lift??p;
    k.fit(lift(p.up-shaft.ground,coat),shaft.x,p.up,shaft.z,shaft.angle);
  }
  for(const l of legs){
    if(cable) wires(k,l); else rail(k,l,coat);
    for(const {t,x,z,ground,onPath} of l.towers){
      k.fit(tower(deck(l,t)-ground,coat,cable,onPath),x,ground,z,l.track.angle-l.track.sweep*t);
    }
  }
  return k.bake();
}
