// A scale model of the habitat. Use the same irregular waterline and
// bank vegetation as the park, even before the exhibit has a site.
import type { Blueprint } from '../core/blueprint.ts';
import type { Sim } from '../core/types.ts';
import { groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { PROPS } from '../content/index.ts';
import { drawnGround } from './view-blueprint.ts';
import type { Flow } from './view-flow.ts';
import { fringes, MODE, nearWater, RUSH_SEED, Tris, WATER_DROP, waterness, type Relief } from './view-relief.ts';

type RGB=[number,number,number];
const sand=[.36,.273,.153], green=[.153,.265,.037], rock=[.46,.357,.264];
const meadow=new Set(['lawn','meadow','prairie','moss','taiga','woodland','jungle','marsh']);
const dry=new Set(['savanna','straw','redearth','dunes','dry_grass']);

/** The fourth component of a ground sample is the position on the bank,
 * from 0 on dry soil to 1 under water. -1 marks a cut face or decoration. */
export function modelGround(p:Blueprint,sim:Sim,flow:Flow|null,pos:number[],col:number[],moisture:number[]) {
  const {world}=sim.state, field:Relief={world,built:sim.d.buildingAt,exhibitAt:sim.d.exhibitAt,tank:new Uint8Array(p.w*p.h)};
  const grass=new Tris(),width=p.w*2+1;
  const shade=new Float32Array(width*(p.h*2+1)).fill(1);
  const penumbra=(x:number,z:number,size:number,depth:number)=>{
    const radius=2*size;
    for(let j=Math.max(0,Math.floor(z*2-radius));j<=Math.min(p.h*2,z*2+radius);j++)
      for(let i=Math.max(0,Math.floor(x*2-radius));i<=Math.min(p.w*2,x*2+radius);i++){
        const q=((i-x*2)**2+(j-z*2)**2)/(radius*radius);
        if(q<1)shade[j*width+i]*=1-depth*(1-q)**2;
      }
  };
  for(const q of p.plants){
    const plant=PROPS[q.def];
    penumbra(q.x,q.y,(plant.kind==='tree'?1.54:plant.size*.31+.36)*q.scale,.47);
  }
  field.built.forEach((id,i)=>{if(id&&!p.path[i])penumbra(i%p.w+.5,Math.floor(i/p.w)+.5,.98,.61);});
  function top(i:number,ink:RGB){
    const x=i%p.w,z=Math.floor(i/p.w),bank=nearWater(field,x,z);
    const n=bank?6:2,vertices:number[][]=[],swatch:RGB[]=[];
    for(let b=0;b<=2;b++)for(let a=0;a<=2;a++){
      const v=drawnGround(p,i,a,b,.62*hash2(2*x+a,2*z+b,5),ink);
      const shadow=shade[(2*z+b)*width+2*x+a];
      const grove=(1-shadow)*(meadow.has(p.soil[i]??'')?.53:0);
      swatch.push([v[0]*shadow*(1-grove),v[1]*shadow*(1-.54*grove),v[2]*shadow]);
    }
    for(let j=0;j<=n;j++)for(let k=0;k<=n;k++){
      const u=k/n,v=j/n,px=x+u,pz=z+v;
      const wet=bank?waterness(field,px,pz):0;
      const d=Math.max(0,Math.min(1,(wet-.17)/.33));
      const y=groundY(world,px,pz)-WATER_DROP*d*d*(3-2*d);
      const a=Math.min(1,Math.floor(u*2)),b=Math.min(1,Math.floor(v*2)),start=b*3+a,tx=u*2-a,ty=v*2-b;
      const c=(q:number)=>(swatch[start][q]*(1-tx)+swatch[start+1][q]*tx)*(1-ty)+
        (swatch[start+3][q]*(1-tx)+swatch[start+4][q]*tx)*ty;
      vertices.push([px,y,pz,wet,c(0),c(1),c(2)]);
    }
    const emit=(k:number)=>{
      const [px,y,pz,d,r,g,b]=vertices[k];
      pos.push(px,y,pz);col.push(r,g,b);moisture.push(d);
    };
    for(let j=0;j<n;j++)for(let k=0;k<n;k++){
      const start=j*(n+1)+k;
      emit(start);emit(start+n+1);emit(start+n+2);
      emit(start);emit(start+n+2);emit(start+1);
    }
    if(field.built[i]||p.path[i]||!p.soil[i])return;
    if(bank)fringes(field,flow,x,z,grass,false);
    const gold=dry.has(p.soil[i]!);
    if(!gold&&!meadow.has(p.soil[i]!))return;
    for(let k=0;k<3;k++){
      const px=x+.09+hash2(x,z,k+499)*.82,pz=z+.08+hash2(x,z,k+505)*.84;
      if(bank&&waterness(field,px,pz)>.2)continue;
      const y=groundY(world,px,pz),size=.07+hash2(x,z,k+510)*.162;
      if(size<.118)continue;
      const base=gold?sand:green;
      for(let h=0;h<6;h++){
        const a=h*2.4+k,c=Math.cos(a)*size,s=Math.sin(a)*size;
        pos.push(px-s*.12,y-.008,pz+c*.12,px+s*.12,y-.008,pz-c*.12,px+c*.61,y+size*(.52+.43*Math.cos(5*a)),pz+s*.61);
        for(const l of [.52,.53,1.66]){
          col.push(base[0]*l,base[1]*l,base[2]*l);
          moisture.push(-1);
        }
      }
    }
  }
  function finish(){
    for(let i=0;i<grass.n;i++){
      const q=i*4,posIndex=i*3;
      const color=grass.mat[q]===MODE.chip?rock:grass.mat[q+3]>=RUSH_SEED?sand:green;
      const light=grass.mat[q+2]/106;
      pos.push(grass.pos[posIndex],grass.pos[posIndex+1],grass.pos[posIndex+2]);
      col.push(color[0]*light,color[1]*light,color[2]*light);
      moisture.push(-1);
    }
  }
  return {top,finish,field};
}

export const TABLE_SOIL=/* glsl */`
  if(vBank < -1.5 && vRoad < -1.5) {
    vec2 p=warp(vPoint);
    vec4 mat=MAT[int(-vRoad-1.5)];
    vec3 base=diffuseColor.rgb;
    if(uNatural>.5){
      vec3 ink=texture(uSurface,vec3(p/mat.y,mat.x)).rgb;
      base*=max(.36,1.+reliefOf(ink,int(mat.x))*mat.z*.82);
    }
    float net=caustic(vPoint);
    diffuseColor.rgb=seabed(base,p,nz(p*6.27).rgb)*(vec3(.66,.75,.81)+.53*net);
  } else if(vBank>=0.) {
    vec2 g=warp(vPoint);
    float grain=nz(g*17.6).r*.52 + nz(g*6.7).b*.32 + nz(g*2.3).g*.16 - .5;
    diffuseColor.rgb*=1.+grain*.48;
    // Negative road values below -1 carry the terrain layer. The
    // miniature shares the park's texture array and physical scale.
    if (uNatural>.5 && vRoad< -1.5 && vBank<.5) {
      vec4 mat=MAT[int(-vRoad-1.5)];
      vec3 ink=texture(uSurface,vec3(g/mat.y,mat.x)).rgb;
      float relief=reliefOf(ink,int(mat.x));
      diffuseColor.rgb*=max(.32,1.+relief*mat.z*.71);
    }
    float wet=vBank+(nzs(vPoint*7.7).b-.5)*.06;
    if(wet>.14) {
      float rim=smoothstep(.13,.36,wet)*(1.-smoothstep(.41,.49,wet));
      vec3 bank=mix(vec3(.327,.245,.146),vec3(.141,.105,.068),smoothstep(.25,.46,wet));
      diffuseColor.rgb=mix(diffuseColor.rgb,bank*(1.+grain*.81),rim*.72);
      float depth=smoothstep(.45,.98,wet);
      vec3 pool=mix(vec3(.188,.239,.149),vec3(.051,.221,.187),smoothstep(.43,.7,wet));
      pool=mix(pool,vec3(.026,.146,.17),depth);
      float sheen=nzs(g*vec2(3.,16.)).x;
      float ripple=sin(38.*wet+3.7*nzs(g*4.).y);
      pool+=vec3(.038,.051,.057)*(2.*sheen-1.);
      pool+=vec3(.081,.101,.097)*smoothstep(.73,.94,ripple)*smoothstep(.48,.77,sheen);
      diffuseColor.rgb=mix(diffuseColor.rgb,pool,smoothstep(.395,.54,wet));
    }
  }
`;
