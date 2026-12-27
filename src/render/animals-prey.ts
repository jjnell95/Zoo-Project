import { Kit } from './kit.ts';
import type { Ambush } from '../core/bottom-hunt.ts';

// Tiny prey emerging from the player's plants. The animals in the
// collection are never prey. Both models are built lazily and instanced.
export function smallPrey(kind:Ambush['kind']){
  const k=new Kit();
  if(kind==='crab'){
    k.ball(.029,'#BB4C1E',{p:[0,.019,0],s:[.85,.45,1.16]});
    k.ball(.022,'#EC8643',{p:[.002,.026,0],s:[.89,.37,1.16]});
    for(const d of [-1,1]){
      for(let i=0;i<4;i++){
        const x=.012-i*.01;
        k.tube([[x,.018,.015*d],[x*1.55,.019+.002*i,.041*d],[x*2.12,.002,(.059-.004*i)*d]],
          [.005,.004,.001],'#BF5A31',{seg:5});
      }
      k.tube([[.014,.016,.019*d],[.025,.011,.044*d],[.041,.024,.034*d]],
        [.005,.007,.008],'#D66829',{seg:5});
      k.ball(.011,'#E78435',{p:[.044,.026,.032*d],s:[1,.82,1.31]});
      for(const a of [-1,1])k.tube([[.047,.026,(.033+a*.006)*d],[.059,.034,(.029+a*.005)*d]],
        [.006,.001],'#F6CB96',{seg:5});
      k.ball(.0043,'#291831',{p:[.02,.03,.014*d]});
    }
  }else{
    k.tube([[.037,.013,0],[.014,.018,0],[-.008,.022,0],[-.029,.015,0],[-.033,.006,0]],
      [.006,.012,.009,.006,.004],'#E99868',{seg:7});
    for(const d of [-1,1]){
      k.ball(.004,'#391F1B',{p:[.029,.02,.005*d]});
      k.tube([[.028,.017,.005*d],[.058,.03,.018*d],[.083,.034,.04*d]],
        [.0017,.001,.00025],'#FBC98B',{seg:4});
      k.ball(.009,'#C86349',{p:[-.042,.006,.005*d],s:[1.62,.33,.54],r:[0,.43*d,0]});
      for(let i=0;i<5;i++){
        const x=.021-.009*i;
        k.tube([[x,.016,.006*d],[x+.006,.009,.013*d],[x+.004,.002,.017*d]],
          [.0019,.0014,.0003],'#E5B083',{seg:3});
      }
    }
    for(let i=0;i<3;i++)k.ball(.009-i*.001,'#FFE7B3',{p:[.012-.011*i,.022,0],s:[.24,.91,1.23]});
  }
  const shape=k.build();
  // Shrimp are carried through the centre of the open mouth. Crabs
  // are placed at the feet and pulled along the bottom.
  if(kind==='shrimp')shape.translate(0,-.018,0);
  return shape;
}
