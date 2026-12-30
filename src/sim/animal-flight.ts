// A short crossing within one habitat. The takeoff and destination both
// survive a save. Scenery may change before the next tick, so check the
// remaining corridor and the destination again as the bird approaches.
import { crossing, continueCrossing } from './pterosaur.ts';
import { hovers, soars } from '../core/canopy.ts';
import { angDiff, clamp, groundY } from '../core/grid.ts';
import { chance, randInt } from '../core/rng.ts';
import type { Animal, Sim } from '../core/types.ts';
import { PROPS, SPECIES } from '../content/index.ts';
import { DEN, HARD, ROCK, fits, straight, tileAt, type Body, type Bough, type Region } from './animal-nav.ts';

const MASK = HARD | DEN | ROCK;
const feet = (s: Sim, x: number, y: number) => groundY(s.state.world, x, y);
const dxy = (a: Animal, x: number, y: number) => Math.hypot(a.x - x, a.y - y);
const close = (a: Animal, x: number, y: number) => Math.hypot(a.tx - x, a.ty - y) < 0.00001;
const turn = (a: Animal, heading: number) => {
  a.heading = angDiff(0, a.heading + clamp(angDiff(a.heading, heading), -0.5, 0.5));
};
const along = (dir: number, p: Bough) => (Math.cos(dir - p.facing) >= 0 ? p.facing : p.facing + Math.PI);
const inside = (s: Sim, a: Animal, x: number, y: number) => s.d.exhibitAt[tileAt(s, x, y)] === a.exhibit;

// Keep a bird clear of trunks along the way, with room for its wings
// to fold as it approaches the branch. No pathfinding outside the pen.
function clear(s: Sim, a: Animal, x: number, y: number, from=a.x, start=a.y) {
  const d = Math.hypot(x-from,y-start);
  if (d > 7.5 || !inside(s,a,x,y)||!straight(s,from,start,x,y,MASK,0)) return false;
  for (let i = 1, n = Math.ceil(d / 0.115); i <= n; i++) {
    const u = i / n,
      fx = from + (x - from) * u,
      fy = start + (y - start) * u;
    const tile = tileAt(s, fx, fy);
    if (s.d.exhibitAt[tile] !== a.exhibit) return false;
    for (const prop of s.d.propsAt.get(tile) ?? []) {
      const q = PROPS[prop.def];
      if (q.kind === 'tree' && Math.hypot(prop.x - fx, prop.y - fy) < (q.size === 2 ? 0.216 : 0.113) * prop.scale) return false;
    }
  }
  return true;
}

const tau=Math.PI*2;
const ease=(t:number)=>t*t*(3-2*t);
const hover=(t:number)=>t<.29?.5*ease(t/.29):t>.71?.5+.5*ease((t-.71)/.29):.5;

// A circle tangent to the crossing at its midpoint. Its signed radius
// chooses which side of the flight line has enough room for the turn.
function turnPoint(x:number,y:number,heading:number,r:number,theta:number){
  const f=Math.abs(r)*Math.sin(theta), side=r*(1-Math.cos(theta));
  return {x:x+Math.cos(heading)*f-Math.sin(heading)*side,
    y:y+Math.sin(heading)*f+Math.cos(heading)*side};
}
function circleRoom(s:Sim,a:Animal,p:Bough){
  const x=(p.x+a.x)/2,y=(p.y+a.y)/2, heading=Math.atan2(p.y-a.y,p.x-a.x);
  for(const r of [1.48,-1.48,1.12,-1.12,.83,-.83]){
    let last={x,y};
    for(let i=1;i<=32;i++){
      const pt=turnPoint(x,y,heading,r,tau*i/32);
      if(!clear(s,a,pt.x,pt.y,last.x,last.y))break;
      if(i===32)return r;
      last=pt;
    }
  }
  return 0;
}

function launch(s: Sim, a: Animal, x: number, y: number, z: number, tree: number, circle=0) {
  const distance = Math.hypot(x - a.x, y - a.y, z - a.z);
  a.flight = { x: a.x, y: a.y, z: a.z, start: s.state.tick, tree };
  a.tx = x;
  a.ty = y;
  a.tz = z;
  a.act = 'fly';
  a.plan = null;
  // Face the crossing before pushing off. The camera interpolates the
  // turn while the first few motion steps are still close to the launch.
  if (x !== a.x || y !== a.y) a.heading = Math.atan2(y - a.y, x - a.x);
  const pace = 4.25 * Math.sqrt(0.51 / SPECIES[a.species].speed);
  a.actUntil = s.state.tick + Math.max(7, Math.ceil(3 + distance * pace));
  if(a.species==='quetzalcoatlus'&&a.z===0){
    a.actUntil=s.state.tick+Math.ceil(23+3.4*distance);
    return true;
  }
  if(circle){
    a.flight.circle=circle;
    a.actUntil+=Math.round(7.45*tau*Math.abs(circle));
  }else if(tree&&hovers(a.species)){
    a.flight.hover=true;
    a.actUntil+=26;
  }
  return true;
}

// An invitation checks the same clearances in preview and at takeoff.
// Pass a starting branch for that check to leave the simulation RNG alone.
export function takeWing(s: Sim, a: Animal, r: Region, peers: readonly Animal[], body: Body, first?: number) {
  if(a.species==='quetzalcoatlus'){
    const goal=crossing(s,a,r,peers,body);
    return !!goal&&launch(s,a,goal.x,goal.y,0,0);
  }
  // Upright on a branch, a bird has its tail hanging down, with a
  // smaller footprint than the same bird striding across the ground.
  const folded = { fore: body.fore * 0.75, aft: body.aft * 0.34, half: body.half };
  const n = r.boughs.length;
  if (!n) return false;
  let spare:Bough|undefined;
  const start = first ?? randInt(s.state, 0, n - 1);
  for (let i = 0; i < Math.min(n, 22); i++) {
    const p = r.boughs[(start + i) % n];
    if (
      dxy(a, p.x, p.y) < 0.72 ||
      peers.some((b) => b !== a && (b.act === 'perch' || b.act === 'fly') && Math.hypot(b.tx - p.x, b.ty - p.y) < 0.58)
    )
      continue;
    const face = along(Math.atan2(p.y - a.y, p.x - a.x), p);
    if (!fits(s, p.x, p.y, face, folded) || !clear(s, a, p.x, p.y)) continue;
    const circle=soars(a.species)?circleRoom(s,a,p):0;
    if(soars(a.species)&&!circle){spare??=p;continue;}
    return launch(s, a, p.x, p.y, p.top, p.id,circle);
  }
  return spare?launch(s,a,spare.x,spare.y,spare.top,spare.id):false;
}

function down(s: Sim, a: Animal, r: Region, peers: readonly Animal[], body: Body) {
  const n = r.dry.length,
    start = n ? randInt(s.state, 0, n - 1) : 0;
  const width = s.state.world.w;
  for (let i = 0; i < Math.min(40, n); i++) {
    const tile = r.dry[(start + i) % n];
    const x = (tile % width) + 0.5,
      y = Math.floor(tile / width) + 0.5;
    if (dxy(a, x, y) < 0.81 || s.d.propsAt.get(tile)?.some((p) => PROPS[p.def].height > 0.35)) continue;
    if (peers.some((b) => b !== a && (dxy(b, x, y) < 0.65 || (b.act === 'fly' && close(b, x, y))))) continue;
    if (!fits(s, x, y, Math.atan2(y - a.y, x - a.x), body) || !clear(s, a, x, y)) continue;
    launch(s, a, x, y, 0, 0);
    return;
  }
  // Tight or newly divided yard. Flutter straight down rather than
  // crossing a barrier or landing on the wrong side of a new wall.
  if (a.z > 0.015) launch(s, a, a.x, a.y, 0, 0);
  else landed(s, a);
}

function landed(s: Sim, a: Animal) {
  a.act = 'idle';
  a.actUntil = s.state.tick + 2;
  a.plan = null;
  a.z = a.tz = 0;
  a.tx = a.x;
  a.ty = a.y;
  a.flight = undefined;
}

export function fly(s: Sim, a: Animal, r: Region, peers: readonly Animal[], body: Body) {
  const now = s.state.tick;
  a.z = a.pz;
  if (a.act === 'perch') {
    const perch = r.boughs.find((p) => close(a, p.x, p.y));
    if (perch && dxy(a, perch.x, perch.y) < 0.001) {
      a.z = a.tz = perch.top;
      turn(a, along(a.heading, perch));
      if (a.hunger >= 48 && !a.sick && a.composure > 45) {
        if (now < a.actUntil) return;
        if (chance(s.state, 0.52) && takeWing(s, a, r, peers, body)) return;
      }
    }
    down(s, a, r, peers, body);
    return;
  }
  const q = a.flight;
  if (!q || q.start >= a.actUntil || now < q.start) {
    landed(s, a);
    return;
  }
  if(a.species==='quetzalcoatlus'&&q.z===0){
    const t=clamp((now-q.start)/(a.actUntil-q.start),0,1);
    if(!continueCrossing(s,a,q,t,peers,body)){
      // A route edited during launch can be abandoned before takeoff.
      // Once aloft, use the existing checked return to open dry ground.
      if(a.z<=.015)landed(s,a);else down(s,a,r,peers,body);
    }else if(t>=1)landed(s,a);
    return;
  }
  const p = q.tree ? r.boughs.find((b) => b.id === q.tree && close(a, b.x, b.y)) : null;
  if ((q.tree && !p) || (!q.circle&&!clear(s, a, a.tx, a.ty)) || (!p && (q.x !== a.tx || q.y !== a.ty) && !r.dry.includes(tileAt(s, a.tx, a.ty)))) {
    down(s, a, r, peers, body);
    return;
  }
  if (p) a.tz = p.top;
  const t = clamp((now - q.start) / (a.actUntil - q.start), 0, 1);
  // Push off, cruise, then flare. The arc is relative to world height,
  // so the bird does not trace every bump in the ground underneath it.
  const dx=a.tx-q.x,dy=a.ty-q.y,d=Math.hypot(dx,dy);
  let u=q.hover?hover(t):ease(t), direction=Math.atan2(dy,dx);
  let x=q.x+dx*u,y=q.y+dy*u;
  if(q.circle&&d>.1){
    // Ease only on takeoff and landing. Keep speed across the tangent
    // continuous while entering and leaving the thermal.
    const r=Math.abs(q.circle), speed=(d+tau*r)/.9;
    const travelled=speed*(t<.1?5*t*t:t>.9?.9-5*(1-t)**2:t-.05);
    const arc=clamp((travelled-d/2)/r,0,tau);
    u=clamp((travelled-r*arc)/d,0,1);
    const pt=turnPoint(q.x+dx*u,q.y+dy*u,direction,q.circle,arc);
    x=pt.x;y=pt.y;
    direction+=Math.sign(q.circle)*arc;
  }
  if (q.circle?!clear(s,a,x,y):!inside(s, a, x, y) || !straight(s, a.x, a.y, x, y, MASK, 0)) {
    down(s, a, r, peers, body);
    return;
  }
  const height = (feet(s, q.x, q.y) + q.z) * (1 - u) + (feet(s, a.tx, a.ty) + a.tz) * u;
  const arc = q.hover?Math.sin(u*Math.PI)*1.37:q.circle?Math.sin(t*Math.PI)*2.12:
    d > 0.1 ? Math.sin(t * Math.PI) * Math.min(0.94, 0.205 + 0.111 * d) : 0;
  a.x = x;
  a.y = y;
  a.z = clamp(Math.max(height + arc - feet(s, x, y), arc * 0.75), 0, 4);
  if (d > 0.1) {
    turn(a, p && (q.circle?u:t) > 0.76 ? along(direction, p) : direction);
  }
  if (t < 1) return;
  if (p) {
    a.x = p.x;
    a.y = p.y;
    a.z = p.top;
    a.act = 'perch';
    a.actUntil = now + randInt(s.state, 48, 137);
    a.flight = undefined;
  } else landed(s, a);
}
