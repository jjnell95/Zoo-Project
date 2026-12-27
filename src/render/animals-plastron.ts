import { blot, type Shape, type V2 } from './animals-rig.ts';

/** The scutes of the plastron are paired down the midline. Their seams
 * are fine enough to see only from the passage, or during a steep bank.
 * Project onto the actual underside so the marks follow its curvature. */
export function plastron(s:Shape,hawksbill=false){
  if(!s.fine)return;
  const outline=[
    [-.456,-.399,.124],[-.303,-.298,.217],[-.096,-.129,.303],
    [.033,.046,.32],[.19,.201,.296],[.31,.306,.218],[.411,.374,.118]
  ];
  const ink=hawksbill?['#F5DF9D','#F4D997','#F8E6AC']:['#F5E7B5','#F2E3AB','#F1E2AE'];
  const width=hawksbill?.962:1.045;
  const paint={from:'bottom',eps:.0026,min:.22,exact:true} as const;
  for(const d of [-1,1]){
    const edge=(j:number,i:number):V2[]=>{
      const [x,a,r]=outline[j],v=width*r*d;
      return [[x+i,.004*d],[.55*x+.45*a+i+.009,v*.52],[a+i,v]];
    };
    for(let i=0;i<6;i++){
      const p=edge(i,.005),q=edge(i+1,-.005);
      const point:V2=[(p[2][0]+q[2][0])/2,(p[2][1]+q[2][1])*.53];
      s.stamp([...p,point,...q.reverse()],ink[(i+(d>0?0:1))%3],paint);
    }
    // Narrow lateral plates bridge the plastron and the shell rim.
    for(let i=0;i<4;i++){
      const x=-.253+i*.147,r=[.304,.36,.374,.358][i]*d*width;
      const tilt=[.045,.012,-.006,-.033][i]*d;
      s.stamp([[x-.059,r-tilt],[x+.067,r+tilt],[x+.059,r+tilt-.036*d],
        [x-.061,r-tilt-.034*d]],hawksbill?'#D69244':'#BB9F5D',paint);
    }
  }
}

/** The inner flipper is pale, with large scales along its leading edge. */
export function flipperScales(s:Shape,hawksbill=false){
  if(!s.fine)return;
  const path=hawksbill?
    [[.429,.404],[.391,.49],[.35,.566],[.305,.628],[.238,.701],[.161,.774],[.084,.834],[.004,.88]]:
    [[.4,.448],[.397,.54],[.362,.626],[.303,.72],[.25,.794],[.186,.864],[.106,.918],[.035,.961]];
  const color=hawksbill?['#99643E','#C18A4A','#915739']:['#B8AA70','#AEA268','#B6A45F'];
  for(const [i,[x,z]] of path.entries()){
    const r=.047-i*.00265;
    s.stamp(blot(x,z,r,6,.1,1,.93),color[i%3],{from:'bottom',eps:.0023,exact:true});
    if(i<5)s.stamp(blot(x-.077,z-.025,r*.81,5,.08),hawksbill?'#CCA25B':'#CEB879',
      {from:'bottom',eps:.0022,exact:true});
  }
}

/** Leatherbacks have a soft, mottled belly instead of paired shields.
 * Five pale tracks follow its shallower ventral ridges. */
export function leatherBelly(s:Shape){
  if(!s.fine)return;
  const paint={from:'bottom',eps:.0045,min:.29,exact:true} as const;
  for(let i=-2;i<=2;i++){
    const v=i*.194;
    const track:V2[]=[[-.88,v*.51],[-.59,v*.856],[-.06,v*1.19],[.411,v*1.09],[.637,v*.856]];
    s.stamp([...track.map(([x,z]):V2=>[x,z-.013]),...track.reverse().map(([x,z]):V2=>[x,z+.013])],'#E9E6D3',paint);
    for(let k=0;k<12;k++){
      const x=-.799+.122*k+.049*Math.sin(k*931.73+1.68*i),u=1.164-.662*(x+.113)**2;
      const z=(v+.11+.031*Math.cos(k*2.754+i))*u;
      const r=.027+.028*Math.cos(i*301.37+k*2.971)**2;
      s.stamp(blot(x,z,r,6,.143,1.34,1),k%3?'#738385':'#41545D',paint);
    }
  }
}
