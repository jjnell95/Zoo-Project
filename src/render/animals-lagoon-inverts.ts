import type { RigSpec } from './animals-motion.ts';
import { afloat } from './animals-marine.ts';
import { bands, type V3 } from './animals-rig.ts';
import { octopusBody, octopusPose } from './animals-octopus.ts';

const TAU=2*Math.PI;

const blue_ring:RigSpec={
  size:.16,len:1.63,young:.31,
  sitter:c=>{c.mv=.23;c.phase=.31;},
  plan:afloat({axis:'none',amp:0,stride:.369,idle:.153,limber:0},{pose:octopusPose}),
  build:b=>octopusBody(b,true),
};

// The contraction of the bell leads the stroke. A second wave passes
// down the four feeding arms before the threadlike tentacles catch up.
const sea_nettle:RigSpec={
  size:.319,len:1.14,young:.24,
  plan:afloat({axis:'none',stride:.57,idle:.375,limber:.114},{
    pose(j,c){
      const a=c.phase*TAU,press=((1+Math.cos(a))/2)**3;
      j.sx[0]=j.sz[0]=1-.171*press+.021*Math.sin(a);
      const wet=1-c.dry;
      j.sy[0]=.46*c.dry+wet*(1+.28*press);
      j.rz[0]=wet*(-.11-.236*c.mv+.09*c.climb);
      j.oy[0]+=.061*Math.sin(a-.63)*wet+.221*c.dry;
      for(let i=0;i<4;i++){
        const arm=j.at('veil'+i),tip=j.at('hem'+i),line=j.at('sting'+i);
        const u=c.t*1.33+i*1.462+c.seed*3,d=i%2?1:-1;
        j.rz[arm]=-.221*c.mv+.13*Math.cos(a-1.7+i*.35);
        j.rx[arm]=.153*Math.sin(u)*wet+1.506*d*c.dry;
        j.sy[arm]=1-.57*c.dry;
        j.rz[tip]=.259*Math.sin(a-1.35+i*1.719)-.147*c.mv;
        j.rx[tip]=.254*Math.sin(u-.884)*wet+.21*d*c.dry;
        j.rz[line]=-.292*c.mv+.213*Math.cos(a-2+i*.133);
        j.rx[line]=.14*Math.sin(u+.622)*wet+1.37*d*c.dry;
        j.sy[line]=1-.735*c.dry;
      }
    }
  }),
  build(b){
    b.part('torso',null,[0,0,0],s=>{
      s.limb([[0,-.041,.432],[0,-.018,.54],[0,.033,.55],[0,.13,.509],
        [0,.242,.397],[0,.324,.244],[0,.359,.123],[0,.366,.032]],
        bands('#8D302B','#F77B3A','#E88641','#FEBC6B','#FFDB91'),{seg:20});
      for(let i=0;i<(s.fine?16:8);i++){
        const a=i*TAU/(s.fine?16:8),x=Math.cos(a),z=Math.sin(a);
        const channels=[[.057,.369,.003],[.161,.359,.008],[.244,.33,.012],[.327,.294,.016],
          [.399,.247,.019],[.464,.19,.017],[.515,.131,.012],[.552,.051,.008],[.551,.013,.006]];
        const edge=(k:number,d:number):V3=>{
          const [r,y,w]=channels[k];
          return [r*x-d*w*z,y,r*z+d*w*x];
        };
        s.sheet(channels.slice(1).map((_,h)=>[edge(h,-1),edge(h,1),edge(h+1,1),edge(h+1,-1)]),i%2?'#D27132':'#D38B39');
      }
    });
    for(let i=0;i<4;i++){
      const a=TAU*i/4,x=Math.cos(a),z=Math.sin(a);
      const p=(r:number,y:number,l:number):V3=>[r*x-l*z,y,r*z+l*x];
      const wave=(k:number)=>p(.132+.086*Math.sin(k*.642),-.142*k,.072*Math.cos(k*1.327));
      function veil(k:number):[V3,V3,number]{
        const [x,y,z]=wave(k);
        const wide=.129-.006*k;
        const u=wide*Math.cos(a+k*.568),v=wide*Math.sin(a+k*.568);
        return [[x-u,y-.037*Math.sin(3.7*k),z-v],[x+u,y+.041*Math.cos(3*k),z+v],.018];
      }
      b.part('veil'+i,'torso',wave(0),s=>{
        s.foil([veil(-.6),veil(0),veil(1),veil(2),veil(3),veil(4),veil(5)],[x,0,z],
          ['#EC914D','#F5B576','#FFE2C3','#FFF5CC','#FFC493','#FFE6BE','#FFE5AC']);
      });
      b.part('hem'+i,'veil'+i,wave(5),s=>{
        s.foil([veil(5),veil(6),veil(7),veil(8),veil(9),veil(10),veil(10.63+i*.37)],[x,0,z],
          ['#FFE5AC','#F4BC8F','#FFF1D2','#FFDEB4','#FFF5E0','#FFF3D7','#FFE8BD']);
      });
      b.part('sting'+i,'torso',p(.513,0,0),s=>{
        for(let k=0;k<(s.fine?6:3);k++){
          const angle=a-.638+k*(s.fine?.252:.507);
          const cx=Math.cos(angle),cz=Math.sin(angle),q=(i*6+k)*2.374;
          const pts:V3[]=[],widths:number[]=[];
          const n=s.fine?11:7;
          for(let h=0;h<n;h++){
            const u=h/(n-1),l=.527+.175*u*Math.cos(9*u+q)-.143*u;
            pts.push([l*cx-u*(.133+.105*Math.cos(u*8+q)),-u*(1.687+.37*Math.sin(q))+.01,
              l*cz+.129*u*Math.sin(8*u+q)]);
            widths.push(.012-.009*u);
          }
          // Crossed ribbons keep these hairs visible from every heading
          // without a full loft on each of the twenty-four strands.
          const faces:V3[][]=[];
          for(const axis of [0,2]){
            const edge=(h:number,d:number):V3=>{
              const v:V3=[...pts[h]];
              v[axis]+=widths[h]*d;
              return v;
            };
            for(let h=1;h<n;h++)faces.push([edge(h-1,-1),edge(h-1,1),edge(h,1),edge(h,-1)]);
          }
          s.sheet(faces,k%2?'#962D19':'#BB4226');
        }
      });
    }
    b.muzzle=[.026,-.093];
  },
};

export const LAGOON_INVERTS={blue_ring,sea_nettle};
