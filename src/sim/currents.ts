import { depthOf } from '../core/tank-depth.ts';
import { walksOnBed } from '../core/marine.ts';
import { current, swimStyle, throughCurrent, type Current, type Run } from '../core/currents.ts';
import { angDiff, clamp } from '../core/grid.ts';
import { SPECIES } from '../content/index.ts';
import { type Animal, type Building, type Sim } from '../core/types.ts';
import { bodyFor, STARVED } from './animal-mind.ts';
import { advance, nudge, straight, tileAt, type Body, type Gait, type Region } from './animal-nav.ts';
import { tankBed } from './tank-bed.ts';
import { likedToys } from './suitability.ts';

export function ridesCurrent(a:Animal,b:Building){
  return current(b.def)&&b.open&&b.condition>0&&likedToys(a.species).includes(b.def)&&
    !walksOnBed(a.species)&&!['octopus','blue_ring','axolotl','epaulette','frogfish','eurypterus'].includes(a.species);
}

function course(a:Animal,b:Building,key:Current,body:Body){
  const method=swimStyle(key,a.species);
  const span=method==='filter'?body.fore+.723:method==='loop'?1.048:
    method==='skim'?.76:method==='weave'?Math.max(1.01,.837+body.fore*.526):1.08;
  const ticks=method==='loop'?124:method==='filter'?131:method==='skim'?89:method==='weave'?95:86;
  return {at:b.id,method,span,ticks,heading:0};
}

export function swimPoint(x:number,y:number,run:Run,u:number){
  const {along,side,rise,turn}=throughCurrent(run,u);
  const c=Math.cos(run.heading),h=Math.sin(run.heading);
  return {x:x+c*along-h*side,y:y+h*along+c*side,rise,heading:run.heading+turn};
}

/** Room for the tail and the widest part of a turning animal. Tank
 * furniture can be swum over and only the glass forbids a crossing. */
function fitsWater(s:Sim,x:number,y:number,heading:number,body:Body){
  const c=Math.cos(heading),h=Math.sin(heading);
  const dx=-h*body.half,dy=c*body.half;
  for(const u of [-body.aft,0,body.fore]){
    const w=u===0?1.13:.49;
    if(!straight(s,x,y,x+c*u+dx*w,y+h*u+dy*w,0,0)||
       !straight(s,x,y,x+c*u-dx*w,y+h*u-dy*w,0,0))return false;
  }
  return true;
}

function waterColumn(s:Sim,a:Animal,b:Building,run:Run,body:Body){
  const x=b.x+.5,y=b.y+.5,loop=run.method==='loop';
  let low=loop?.75:run.method==='rise'?.847:run.method==='weave'?.937:1.124;
  const high=loop?.765:run.method==='rise'?1.181:1.493;
  // A line can be clear yet leave no room to turn onto it. Include
  // the arc from the approaching animal's bearing into the run.
  const start=swimPoint(x,y,run,0),angle=Math.atan2(start.y-a.y,start.x-a.x);
  const arc=angDiff(angle,start.heading);
  const turnRoom={fore:body.fore+.104,aft:body.aft+.104,half:body.half+.094};
  const steps=Math.max(1,Math.ceil(Math.abs(arc)*3));
  for(let i=0;i<=steps;i++){
    if(!fitsWater(s,start.x,start.y,angle+i*arc/steps,turnRoom))return;
  }
  const count=loop?28:16;
  for(let i=0;i<=count;i++){
    const p=swimPoint(x,y,run,i/count);
    if(!straight(s,x,y,p.x,p.y,0,0)||!fitsWater(s,p.x,p.y,p.heading,body))return;
    const bed=tankBed(s,{...p,id:a.id,exhibit:a.exhibit,z:low+p.rise},body,0,undefined,b.id);
    low=Math.max(low,bed.floor+.177-p.rise);
    if(low>high)return;
  }
  return low;
}

/** Preview and invitation share the exact turn, height and heading.
 * In a compact tank a diagonal can succeed where an axial run cannot. */
export function swimLine(s:Sim,a:Animal,b:Building){
  if(!current(b.def)||!ridesCurrent(a,b)||s.d.exhibitAt[tileAt(s,b.x+.5,b.y+.5)]!==a.exhibit)return;
  if(a.plan==='current'&&a.current?.at===b.id)return {run:a.current,z:a.tz};
  const body=bodyFor(s,a),run=course(a,b,b.def,body);
  for(const step of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8]){
    const dir=(b.rot+1)*Math.PI/2+step*Math.PI/8;
    run.heading=Math.atan2(Math.sin(dir),Math.cos(dir));
    const start=swimPoint(b.x+.5,b.y+.5,run,0);
    if(!straight(s,a.x,a.y,start.x,start.y,0,0))continue;
    const z=waterColumn(s,a,b,run,body);
    if(z!==undefined)return {run,z};
  }
}

export function inviteCurrent(s:Sim,a:Animal,r:Region,key:Current,site?:number){
  const peers=s.d.animalsIn(a.exhibit);
  const available=r.toys.filter(b=>b.def===key&&(site===undefined||site===b.id)&&
    !peers.some(o=>o!==a&&o.current?.at===b.id&&o.plan==='current'));
  const dist=(b:Building)=>Math.hypot(a.x-b.x-.5,a.y-b.y-.5);
  available.sort((b,c)=>dist(b)-dist(c));
  for(const b of available){
    const line=swimLine(s,a,b);
    if(!line)continue;
    const {run,z}=line;
    return ()=>{
      a.plan='current';a.current=run;a.act='swim';
      a.tx=b.x+.5;a.ty=b.y+.5;a.tz=z;
      a.actUntil=s.state.tick+(run.method==='filter'?216:132)+Math.ceil(31*(dist(b)+run.span)/Math.max(.26,SPECIES[a.species].speed));
    };
  }
}

/** A large filter feeder holds its line until both shoulders and
 * the next stroke are clear. The other swimmer keeps steering while
 * the first waits, including at the very end of a narrow tank. */
function clearEntry(s:Sim,a:Animal,body:Body,peers:readonly Animal[]){
  const c=Math.cos(a.heading),h=Math.sin(a.heading);
  for(const b of peers){
    if(a===b)continue;
    const other=bodyFor(s,b),space=body.half+other.half,dz=a.z-b.z;
    const margin=space*1.17;
    if(Math.abs(dz)>margin||Math.hypot(b.x-a.x,b.y-a.y)>body.fore+other.fore+margin+.57)continue;
    const ac=Math.cos(b.heading),ah=Math.sin(b.heading);
    for(const d of [-.66*other.aft,-.3*other.aft,0,.3*other.fore,.66*other.fore]){
      const x=b.x-a.x+d*ac+(b.x-b.px)*6,y=b.y-a.y+d*ah+(b.y-b.py)*6;
      const f=x*c+y*h;
      const past=f-clamp(f,-.54*body.aft,.72*body.fore+.39);
      if(Math.hypot(past,y*c-x*h,dz)<margin)return false;
    }
  }
  return true;
}

/** An animal approaches under its usual steering, then takes one
 * uninterrupted pass. Check the tank again on every step so a change
 * to the glass, seabed or the spring itself can stop the visit. */
export function rideCurrent(s:Sim,a:Animal,peers:readonly Animal[],was:number){
  const run=a.current,tick=s.state.tick;
  if(!run||tick>a.actUntil)return false;
  const b=s.d.byId.building(run.at);
  if(!b||!current(b.def)||!ridesCurrent(a,b)||swimStyle(b.def,a.species)!==run.method||
     a.tx!==b.x+.5||a.ty!==b.y+.5||s.d.exhibitAt[tileAt(s,a.tx,a.ty)]!==a.exhibit)return false;
  const body=bodyFor(s,a),playing=a.act==='enrich';
  const u=playing?1-(a.actUntil-tick)/run.ticks:0;
  if(u<0||(!playing&&a.act!=='swim'))return false;
  const p=swimPoint(a.tx,a.ty,run,u),x=p.x,y=p.y;
  const dx=x-a.x,dy=y-a.y,d=Math.hypot(dx,dy),z=a.tz+p.rise;
  if(!straight(s,a.x,a.y,x,y,0,0)||z<.235||z>depthOf(s,a.exhibit)-.178)return false;
  const turn=angDiff(a.heading,p.heading);
  a.pz=a.z;
  if(playing){
    if(d>.168||Math.abs(z-a.z)>.118||!fitsWater(s,x,y,p.heading,body)||
      tankBed(s,{...p,id:a.id,exhibit:a.exhibit,z},body,0,undefined,b.id).floor>z-.108)return false;
    nudge(s,a,dx,dy,{mask:0},0);
    a.heading+=turn;a.z=z;
    if(u===1){
      // Finish the last stroke before choosing another activity. A
      // leaper must not begin a breach halfway through the dismount.
      const outX=x+.66*Math.cos(p.heading),outY=y+.66*Math.sin(p.heading);
      const clear=straight(s,x,y,outX,outY,0,0);
      a.tx=clear?outX:x;a.ty=clear?outY:y;a.tz=z;
      a.act='swim';a.plan='swim';a.actUntil=tick+27;
      a.current = undefined;
    }
    return true;
  }
  const speed=clamp(SPECIES[a.species].speed*.096,.028,.092);
  const g:Gait={mask:0,body,speed,stop:.136,turn:.152,glide:.118,direct:true,clear:.084,girth:body.half};
  const bed=tankBed(s,a,body,d>.29?speed:0,undefined,b.id);
  let glide=z;
  // Step over a lower neighbour on approach. Ease back to the depth
  // of the food before starting the pass.
  if(!playing&&run.method==='filter'&&d>.38&&peers.some(p=>p!==a&&p.z<1.36&&
      Math.hypot(a.x-p.x,a.y-p.y)<body.fore+bodyFor(s,p).fore+.2)){
    glide+=Math.min(1,d-.38)*(1.86-z);
  }
  a.z+=clamp(Math.max(glide,bed.ahead+.15)-a.z,-.057,.064);
  if(d>Math.max(.34,body.fore*.38))return advance(s,a,x,y,g,was,peers,p=>bodyFor(s,p))!=='lost';
  const step=Math.min(1,.043/(d||.001));
  nudge(s,a,dx*step,dy*step,g,0);
  a.heading+=clamp(turn,-.157,.157);
  if(d<.028&&Math.abs(turn)<.09&&Math.abs(z-a.z)<.044){
    if(run.method==='filter'&&!clearEntry(s,a,body,peers))return true;
    a.act='enrich';a.actUntil=tick+run.ticks;
  }
  return true;
}


/** Yield to a feeding pass. A second swimmer heads for the nearer
 * shoulder of the lane, then resumes its previous destination. */
export function passCurrent(s:Sim,a:Animal,g:Gait,peers:readonly Animal[],surface:boolean,target?:{x:number;y:number}){
  if(a.plan!=='swim'||(a.act!=='swim'&&a.act!=='play')||peers.length<2)return;
  for(const b of peers){
    const run=b.current;
    if(!run||b===a||b.plan!=='current')continue;
    // A distant swimmer can spend hundreds of ticks approaching a jet,
    // and a whale lines up for one filtering pass after another. Let the
    // starving reach the feeding spot until the pass actually starts. A
    // large feeder holds its line for them until its entry is clear.
    if(b.act!=='enrich'&&a.hunger<STARVED&&
      tileAt(s,a.tx,a.ty)===s.d.byId.exhibit(a.exhibit)?.foodAt)continue;
    const c=Math.cos(run.heading),h=Math.sin(run.heading),x=a.x-b.tx,y=a.y-b.ty;
    const dx=(target?.x??a.tx)-a.x,dy=(target?.y??a.ty)-a.y;
    // Anticipate crossings in the feeding swimmer's frame.
    const fore=x*c+y*h,side=y*c-x*h,wide=bodyFor(s,b).half+g.body.half;
    const guard=run.method==='loop'?.813:run.method==='weave'?.478:.37;
    const room=wide+guard;
    if(run.method==='filter'&&b.act!=='enrich'&&Math.hypot(a.x-b.x,a.y-b.y)<g.body.fore+bodyFor(s,b).fore+.52){
      a.tz=surface&&b.z<1.3?depthOf(s,a.exhibit):.18;
    }
    if(Math.abs(side)>room+1.13||Math.abs(fore)>run.span+g.body.fore+1.214)continue;
    const heading=dx*c+dy*h,across=dy*c-dx*h;
    const t=clamp(-side/(across||.001),0,1);
    const big=run.method==='filter'&&g.body.fore>.65;
    const margin=big?.67*g.body.fore:0;
    if(big&&Math.abs(side)<room+margin&&Math.abs(fore)<run.span+g.body.fore+1.18){
      // Slightly stagger the depths while the pair pass. Air breathers
      // can surface over a feeding whale, fish dip under the line.
      a.tz=surface?depthOf(s,a.exhibit):.18;
    }
    if(Math.abs(side+t*across)>room+margin+.112||
       Math.abs(fore+t*heading)>run.span+g.body.fore+.977||side*across>0&&Math.abs(side)>.832*room+margin)continue;
    const direction=Math.sign(side)||1;
    const outward=direction*(room+margin+.435),progress=fore+Math.sign(heading||1)*.875;
    const px=b.tx+progress*c-outward*h,py=b.ty+progress*h+outward*c;
    if(!straight(s,a.x,a.y,px,py,0,0))continue;
    g.direct=true;g.stop=.155;g.turn=Math.max(g.turn,.087);
    return {x:px,y:py};
  }
}
