import type { Kit } from './kit.ts';
import { fan, rock } from './models-bank.ts';
import type { Build } from './models-parts.ts';
import { lathe, orb, seeded, type V3 } from './models-util.ts';

const algae=['#17463E','#3F7842','#759638','#97AF4F'];
const weed=['#39562B','#77782C','#A19933','#B4B350'];
/** A low, uneven hollow in the substrate, covered in algae and gravel.
 * The open centre is the source of the current and has room for a swimmer. */
function spring(b:Kit,sea:boolean){
  const r=seeded(sea?719:730);
  const pale=sea?'#B3AA87':'#768276',dark=sea?'#716556':'#434E4E';
  b.add(lathe([[.335,0],[.286,.045],[.097,.043],[.075,.023],[0,.023]],15,{wob:.13}),dark);
  for(let i=0;i<18;i++){
    const d=.167+.214*r(),a=i*2.4,x=d*Math.cos(a),z=d*Math.sin(a);
    const w=Math.min(.489-d,.067+.111*r());
    rock(b,x,0,z,w,(.066+.083*r())*(sea?.68:1),w*(1+.27*r()),dark,i+108,i%3?pale:algae[1]);
    if(i%4===1)fan(b,[x,.031,z],(sea?.133:.256)*(.8+.23*r()),.084,9,algae,46+i,.013);
  }
}

const plankton:Build=({b})=>{
  spring(b,true);
  const r=seeded(613);
  for(const [x,z,size] of [[.228,-.18,.166],[-.268,-.131,.195],[.145,.264,.122]]){
    for(let i=0;i<6;i++){
      const h=size*(1-.073*i),w=h*(.262+.083*r());
      const a=i*2.392,d=i===0?0:.096;
      const p:V3=[x+d*Math.cos(a),.047,z+d*Math.sin(a)];
      b.add(lathe([[.61,0],[.73,.36],[.965,.81],[1,1],[.713,1],[.634,.77],[0,.55]],8,
        {seed:11+i,wob:.12}),i%2?'#BE6529':'#DF913E',{p,s:[w,h,w],top:'#F0B665',r:[.285*Math.sin(a),0,-.251*Math.cos(a)]});
    }
  }
};

const bubbles:Build=({b})=>{
  spring(b,false);
  for(const [x,z,h,w] of [[-.23,-.169,.29,.179],[.246,-.204,.211,.153],[.184,.207,.12,.153]]){
    rock(b,x,0,z,w,h,w*.813,'#364B52',71,'#5E6864');
    rock(b,x+.019,h*.76,z,w*.813,h*.46,w*.876,'#4B6256',32,'#667545');
    fan(b,[x,.022,z],h*1.31,w*.91,11,algae,148,.015);
  }
};

// Ruffled blades grow alternately from the stipe. Each blade rises
// from a small bronze float. The swimmers and water move this mesh
// through the same bend shader as individually planted fronds.
function kelp(k:Kit,x:number,z:number,h:number,side:number,seed:number){
  const r=seeded(seed);
  const at=(t:number):V3=>[x+side*.057*Math.sin(t*5.676+seed),
    .043+h*t,z+.067*t+.031*Math.cos(6.28*t)];
  const stem=Array.from({length:10},(_,j)=>at(j/9));
  k.tube(stem,stem.map((_,i)=>.014-.00082*i),'#87722A',{seg:5});
  for(let n=0;n<12;n++){
    const t=.139+.067*n;
    const [u,v,w]=at(t),a=n*2.55+seed;
    const c=Math.cos(a),s=Math.sin(a),d=.17+.072*r();
    const reach=.171+.151*r(),wide=.026+.025*r();
    const p=(q:number,i:number):V3=>{
      const out=d*(1-(1-q)**2);
      const l=wide*(.122+.86*Math.sin(q*Math.PI))*(1+.17*Math.cos(22*q))*i;
      return [u+out*c+l*s+.021*q*Math.sin(8*q),v+q*reach*(.68+q*.32)+l*.27,w+out*s-l*c];
    };
    if(n%2===1)k.add(orb(.018,5,3),'#BA973C',{p:[u,v,w],s:[.83,1.59,.87]});
    for(const i of [-1,1]){
      const folds:V3[][]=[];
      for(let j=0;j<6;j++)folds.push([p(j/6,0),p(j/6,i),p((j+1)/6,i),p((j+1)/6,0)]);
      k.sheet(folds,weed[(n%2===0?0:1)+(i<0?1:2)]);
    }
  }
}
const thicket:Build=({b})=>{
  for(const d of [-1,1]){
    rock(b,d*.311,0,-.033*d,.164,.127,.316,'#605E48',d+21,'#7C7649');
    fan(b,[.314*d,.057,.064*d],.423,.16,13,algae,144+d,.022);
    kelp(b,.328*d,-.173*d,d===1?1.353:1.236,d,65+d);
    kelp(b,.266*d,.127*d,d===1?.784:1.056,d,82+d);
  }
};
export const CURRENT_MODELS={plankton_spring:plankton,bubble_rock:bubbles,kelp_thicket:thicket};

