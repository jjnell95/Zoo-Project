import type { WaterCue } from '../core/game.ts';
import { dice, level, Peak } from './dsp.ts';

/** Three short mono samples. The mixer places the sound at the source
 * and shifts it down for a longer animal. The hiss of a breath rises
 * quickly, the sheet leaving the water swells, and a landing has a low
 * slap followed by a long, uneven shower of drops. */
export function waterSamples(cue:WaterCue,sr:number):Float32Array{
  const breath=cue==='spout',impact=cue==='splash';
  const seconds=breath?.7:impact?1.34:.63;
  const data=new Float32Array(Math.ceil(sr*seconds));
  const random=dice(breath?67:impact?49:82);
  const body=new Peak(sr,1.33),wash=new Peak(sr,.91),air=new Peak(sr,1.16);
  let grain=1,gain=0;
  for(let i=0;i<data.length;i++){
    const t=i/sr,u=t/seconds,noise=random()*2-1;
    if(!(i%192))grain=.52+random()*.84;
    gain+=(grain-gain)*.025;
    // One broad weighty stroke, then energy moves to the fine spray.
    const bulk=body.step(noise,breath?435:impact?156:268);
    const wave=wash.step(noise,breath?1190:impact?459:827);
    const mist=air.step(noise,breath?3100:2280);
    if(breath){
      const puff=Math.min(1,t*27)*(1-u)**2;
      data[i]=puff*(bulk+1.1*wave+.36*mist)*(.5+.5*gain);
    }else{
      const attack=Math.min(1,t*(impact?82:8.3));
      const tail=(1-u)*(1-u);
      const push=impact?5*bulk*tail:2*bulk;
      data[i]=attack*tail*(push+gain*(wave+.44*mist));
    }
  }
  if(!breath){
    // Entrained bubbles chirp upward in pitch. Small bubbles have the
    // highest resonance and shortest decay.
    for(let n=0;n<(impact?76:20);n++){
      const u=random()**1.4,offset=Math.floor((.04+u*seconds*.8)*sr);
      const pitch=280+random()**2*1890,count=Math.min(data.length-offset,Math.ceil(sr*1.65/Math.sqrt(pitch)));
      const mass=(1-u)*(.022+.097*random());
      for(let i=0;i<count;i++){
        const p=i/count;
        data[offset+i]+=mass*Math.sin(2*Math.PI*pitch*i/sr*(1+.185*p))*Math.min(1,p*38)*(1-p)**3;
      }
    }
  }
  return level(data,breath?.089:impact?.128:.107,.81);
}
