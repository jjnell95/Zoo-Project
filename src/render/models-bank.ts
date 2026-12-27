import type { Kit } from './kit.ts';
import { lathe, seeded, type V3 } from './models-util.ts';

const SIDES=[-1,1];
export function rock(k:Kit,x:number,y:number,z:number,w:number,h:number,d:number,tone:string,seed:number,top?:string){
  k.add(lathe([[.82,0],[.99,.24],[.94,.61],[.72,.9],[.39,.99],[0,1]],9,
    {wob:.154,seed,stagger:true}),tone,{p:[x,y,z],s:[w,h,d],r:[0,Math.abs(w-d)>.14?.041*Math.sin(seed):seed*.4,0],top});
}

/** Folded blades in uneven fans, short fescues on scree or broad ribbons under water. */
export function fan(k:Kit,p:V3,h:number,spread:number,n:number,palette:string[],seed:number,blade=.043){
  const r=seeded(seed),bands:V3[][][]=palette.map(()=>[]);
  for(let i=0;i<n;i++){
    const a=2.4*i+seed+.32*r(),x=Math.cos(a),z=Math.sin(a),size=h*(.56+.44*r()),lean=spread*(.29+.71*r());
    const w=blade*(.68+.32*r()),sway=lean*(r()-.5)*.53;
    const v=(u:number,e:number):V3=>{
      const reach=lean*(.2+.8*u*u),l=e*w*(.3+.69*Math.sin(u*2.75))+sway*Math.sin(3*u);
      return [p[0]+reach*x-z*l,p[1]+size*u*(1.16-.16*u)+Math.abs(e)*.007,p[2]+reach*z+x*l];
    };
    const j=Math.floor(r()*(palette.length-1));
    for(const s of SIDES)bands[j+(s===1?1:0)].push([v(0,0),v(0,s),v(.52,s),v(.52,0)],[v(.52,0),v(.52,s),v(1,0)]);
  }
  bands.forEach((b,i)=>{if(b.length)k.sheet(b,palette[i]);});
}
