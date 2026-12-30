import { clamp } from './grid.ts';

// One reconstruction of Q. lawsoni. See docs/Reserve-wildlife.md.
// All distances other than the drawing measurements are in game tiles.
export const PTEROSAUR_LENGTH=2.66;
export const PTEROSAUR_SPAN=5.64;
export const LAUNCH_END=.22, FLARE=.77;
export const flightWord=(t:number)=>t<LAUNCH_END?'Pushing off into flight':t<FLARE?'Gliding over the clearing':'Braking to land';
const smooth=(t:number)=>{const u=clamp(t,0,1);return u*u*(3-2*u);};
// Launch predominantly upwards to clear the ground before the downstroke.
// Blend into a fast crossing and brake before the feet return to the ground.
export function pterosaurArc(t:number){
  const at=clamp(t,0,1);
  const u=at<.2?2.5*at*at:at>.8?.8-2.5*(1-at)**2:at-.1;
  const lift=1-(1-clamp((at-.04)/.24,0,1))**2;
  const brake=smooth((1-at)/.32);
  return {progress:u/.8,height:lift*brake*(1.12+.62*Math.sin(Math.PI*at))};
}

export function membranePose(t:number,seconds:number){
  const open=smooth((t-.047)/.142)*smooth((1-t)/.137);
  const start=1-smooth((t-.25)/.13),stop=smooth((t-.68)/.16);
  // Two brief bursts frame the glide. Lead with the elbow and let the long
  // fourth finger follow. Slow down during the flare.
  const phase=seconds*6.4;
  const power=(start+stop)*smooth((t-.136)/.087)*smooth((1-t)/.095);
  return {open,bank:.107+.45*power*Math.sin(phase)+.178*stop,
    tip:.055+.196*power*Math.sin(phase-.77),sweep:.052+.16*stop};
}
