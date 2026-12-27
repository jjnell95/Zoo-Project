import { clamp } from '../core/grid.ts';
import type { Leg } from './animals-rig.ts';
import type { Cue, Joints } from './animals-motion.ts';

const tau=Math.PI*2;
const blend=(a:number,b:number,t:number)=>a+(b-a)*t;
const float=(c:Cue)=>c.shore?.stroke??(c.act==='swim'?c.p.limp:0);

/** The wave travels towards the tip. Joint angles are differences
 * between successive tangents, so the tip can pass through a straight
 * line while the root is still pushing the other way. */
export function floatCrocodile(j:Joints,c:Cue){
  const r=j.rig,neck=r.neck[0],head=r.head,b=c.p;
  const wet=float(c),turn=clamp(c.turn*.524,-1,1),stroke=tau*(c.sweep??c.phase);
  const travel=tau*c.phase,effort=c.mv*(1-.65*b.still);
  const roll=.014*Math.sin(stroke+.8)*effort;
  const free=wet*(1-b.still);
  const yaw=.056*Math.sin(stroke)*effort-.065*turn;
  j.ry[0]=blend(j.ry[0],yaw,free);
  j.rz[0]=blend(j.rz[0],-.032*(c.plunge??0),free);
  j.rx[0]=blend(j.rx[0],roll+.026*turn,free);
  j.oy[0]=blend(j.oy[0],.005*Math.sin(c.t*1.68+c.seed*7),free);
  let last=j.ry[0];
  const settle=.025*Math.sin(c.t*1.79+c.seed*8)*(1-b.still);
  const coil=(c.style-.5)*.51*(1-c.mv)*(1-free);
  for(let i=0;i<r.tail.length;i++){
    const id=r.tail[i],u=(i+1)/r.tail.length;
    const swing=effort*(.097+.49*u);
    const swim=swing*Math.sin(stroke-.93-i*.967)+turn*(.072+.53*u)+settle*(1+u);
    const walk=(.12+.26*u)*effort*Math.sin(travel-.81-i*.63)+coil*u+turn*.223*u;
    const tangent=blend(walk,swim,wet);
    j.ry[id]=tangent-last;
    last=tangent;
    j.rx[id]=wet*roll*(1-u);
    j.rz[id]=blend(i===0?.031-.76*j.rz[0]-.076*b.dh:.004,
      (i===0?.055:.006)+.018*Math.sin(stroke-.79*i)*c.mv,wet);
  }
  // Balance the neck under the skull. The longer a snout projects
  // beyond the hinge the less pitch it needs to expose the nostrils.
  if(free>0){
    const up=.107+.009*Math.cos(stroke*.5+c.seed);
    const lift=r.float+.027-.401-(r.parts[head].at[0]-r.parts[neck].at[0])*Math.sin(up);
    const pitch=Math.asin(clamp(lift/(r.muzzle[0]-.894),-.13,.14));
    j.rz[neck]=blend(j.rz[neck],up,free);
    j.rz[head]=blend(j.rz[head],pitch-up,free);
    j.ry[neck]=blend(j.ry[neck],-.76*yaw-.14*turn,free);
    j.ry[head]=blend(j.ry[head],-.21*yaw-.097*turn+.018*Math.sin(c.t*.92+c.seed*17),free);
    j.rx[head]*=1-.85*free;
    j.rz[r.jaw]*=1-free;
  }
  if(c.act==='sit'&&c.style>.35){
    // Sun basking, with a gradual gape and a stationary lower jaw.
    const gape=.31*b.df*(1-wet);
    j.rz[r.jaw]=-gape;
    j.rz[head]+=gape;
  }
}

/** Hold the feet below the body on land and draw the elbows back when
 * the chest floats. The hind legs release later on the way into water
 * and reach down last on the way out. */
export function riverLeg(j:Joints,c:Cue,l:Leg,i:number,ph:number,duty:number,fx:number,fy:number){
  const r=j.rig,s=l.side,u=l.upper,d=l.lower,front=l.front;
  const hip=l.hip,sole=l.sole,span=Math.abs(sole[2]-hip[2]);
  const wet=c.shore?(front?c.shore.fore:c.shore.hind):float(c);
  const drop=(front?c.p.df:c.p.dh)*r.belly*.74;
  let rise=0;
  if(c.footing){
    const base=sole[0]+fx;
    c.footing.place(i,ph,duty,base,sole[2],r.legH,(1-wet)*(1-c.p.still));
    fx=c.footing.x-sole[0];
    rise=c.footing.rise;
  }
  // The planted ankle is a little further out than the knee. Swing
  // around the shoulder, cancelling the turn of the ribcage.
  const swing=Math.asin(clamp((fx-hip[2]*Math.sin(j.ry[0]))/span,-.82,.82))-s*j.ry[0];
  const lift=Math.asin(clamp((rise+fy+drop)/l.upLen,-.73,.81));
  // Arms lie along the flanks, with a little sculling on the outside
  // of the bend as the tail swings the body around.
  const blade=Math.sin((c.sweep??c.phase)*tau+s*1.57);
  const fan=clamp(s*c.turn*.46,0,1)*(front?.191:.217);
  const bank=front?.612:1.651,move=.046*blade*(.3+c.mv*.7);
  j.ry[u]=s*blend(swing,-bank+fan+move,wet);
  j.rx[u]=-s*blend(lift,(front?.332:.215)+move*.51,wet);
  j.ry[d]=s*blend(-.39*swing,front?-2.331:-1.278,wet);
  j.rx[d]=s*blend(lift,(front?-.241:.321)+move,wet);
  j.rz[d]=wet*((front?.152:.407)-.23*fan+move);
}
