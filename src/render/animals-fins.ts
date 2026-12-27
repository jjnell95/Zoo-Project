// Make a single fluted membrane. Each fin ray lives in the surface
// between two folds. For a tail the rays spread aft from the peduncle,
// crossing the stations on the way to the trailing edge.
import type { Blade, RGB, V3 } from './animals-rig.ts';

type Track=(s:number[],v:number[],free?:boolean)=>(i:number,u:number)=>number;
type Point={x:number;y:number;z:number;rgb:RGB};

export function finMembrane(st:Blade[],axis:V3,inks:RGB[],close:boolean,fan:number,track:Track){
  const tail=fan<0;
  const last=st.length-1,span=[0];
  for(let i=0;i<last;i++){
    const [a,b]=st[i],[c,d]=st[i+1];
    span.push(span[i]+Math.max(.0001,Math.hypot(...a.map((v,k)=>v+b[k]-c[k]-d[k]))*.5));
  }
  const edge=(n:0|1)=>[0,1,2].map(k=>track(span,st.map(row=>row[n][k]),true));
  const A=edge(0),B=edge(1),T=track(span,st.map(b=>b[2]));
  const across=tail?close?10:6:2*(close?fan:Math.min(4,fan));
  const sub=tail?close?4:2:close?3:2;
  const height=last*sub;
  const positions:number[]=[],colours:number[]=[];
  function face(a:Point,b:Point,c:Point,side:number){
    const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,u=c.x-a.x,v=c.y-a.y,w=c.z-a.z;
    const d=(y*w-z*v)*axis[0]+(z*u-x*w)*axis[1]+(x*v-y*u)*axis[2];
    if(Math.abs(d)<1e-9)return;
    if(d*side<0){const q=b;b=c;c=q;}
    positions.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
    colours.push(...a.rgb,...b.rgb,...c.rgb);
  }
  for(const side of [1,-1]){
    let previous:Point[]=[];
    for(let j=0;j<=height;j++){
      const i=Math.min(last-1,Math.floor(j/sub)),t=j/sub-i;
      const a=A.map(f=>f(i,t)),b=B.map(f=>f(i,t));
      const thickness=T(i,t),row:Point[]=[];
      const ink=inks[Math.min(i,inks.length-1)],tip=inks[Math.min(i+1,inks.length-1)];
      for(let k=0;k<=across;k++){
        const f=k/across,along=tail?f:j/height;
        const ray=tail?j:k,ridge=ray%2===0;
        const grain=1+.091*Math.sin(2.73*ray);
        const u=tail?f-(ridge?0:.022)*f**3:f+.034*Math.sin(Math.PI*f)*Math.sin(Math.PI*along);
        const camber=4*u*(1-u)*thickness*(ridge?1.086:.717)*side;
        const mix=tail?Math.max(0,(f-.882)/.118):t*t;
        const base=tail?inks[0]:ink,rim=tail?inks[inks.length-1]:tip;
        const shade=ridge?(close?1.097:1.04)*grain:close?.746:.842;
        const glint=(ridge?.044:.009)*(.23+along*.77);
        const hue=(c:number)=>Math.min(1,glint+(base[c]+(rim[c]-base[c])*mix)*shade);
        const value=(c:number)=>a[c]+(b[c]-a[c])*u+axis[c]*camber;
        row.push({x:value(0),y:value(1),z:value(2),rgb:[hue(0),hue(1),hue(2)]});
        if(j&&k){
          face(previous[k-1],previous[k],row[k],side);
          face(previous[k-1],row[k],row[k-1],side);
        }
      }
      previous=row;
    }
  }
  return {positions,colours};
}
