import { isSwan } from '../core/waterfowl.ts';
import type {Animal,Sim} from '../core/types.ts';
import {groundY} from '../core/grid.ts';
import {SPECIES,PROPS} from '../content/index.ts';
import {bodyFor,setOut} from './animal-mind.ts';
import {fits,maskFor,region,standable,straight,tileAt,walkTo,wetAt,type Body} from './animal-nav.ts';

export const free=(a:Animal)=>!a.gather&&!a.brood&&!a.displayWith&&!a.familyWith&&!a.groomWith&&!a.invitedTo&&!['feed','drink','bank','chorus','leave','toy','bolt','chase','shelter','perch','branch','family','hide','retreat'].includes(a.plan??'')&&
  !['hide','sleep','eat','enrich','drink','roar','roll','show'].includes(a.act);

/** Choose an open place to meet, with room to turn. Swans can bow
 * afloat, cranes, young mammals and groomers need solid ground. Test both
 * approaches before asking either animal to move. */
export function meet(s:Sim,a:Animal,b:Animal,others:readonly Animal[],distance:number,plan:'family'|'court'|'groom'){
  const sp=SPECIES[a.species],mask=maskFor(sp,false),w=s.state.world;
  const small=bodyFor(s,a),large=bodyFor(s,b);
  const family=plan!=='court',m=distance/2,angle=Math.atan2(b.y-a.y,b.x-a.x);
  const ta=tileAt(s,a.x,a.y),tb=tileAt(s,b.x,b.y);
  const swan=isSwan(a.species);
  let fullTurn=true;
  const margin=family?.43:.331;
  function clearBank(x:number,y:number,r:number){
    // A mother pivoting away from the bank needs room for the flank
    // and tail, not just one dry tile under her feet.
    const edge=(dx:number,dy:number)=>!wetAt(s,tileAt(s,x+dx,y+dy));
    return edge(-r,0)&&edge(r,0)&&edge(0,-r)&&edge(0,r);
  }
  function enoughSpace(x:number,y:number,h:number,o:Body){
    const reach=family?Math.max(.48,o.fore+.193,o.aft+.193):Math.max(.72,o.fore+.162,o.aft+.162);
    if(family&&!clearBank(x,y,Math.max(.33,o.fore*.48)))return false;
    const turn={fore:reach,aft:reach,half:reach*.86};
    return fits(s,x,y,h,turn)&&fits(s,x,y,h+Math.PI*.5,turn);
  }
  function facesFence(x:number,y:number,o:Body){
    // While turning towards its mate the bird sweeps a full circle.
    // Even the fallback standing place must clear a cut corner.
    const r=Math.max(o.fore,o.aft)+.19;
    for(let i=0;i<8;i++){
      const h=i*Math.PI/4;
      if(s.d.exhibitAt[tileAt(s,x+Math.cos(h)*r,y+Math.sin(h)*r)]!==a.exhibit)return true;
    }
    return false;
  }
  const clear=(x:number,y:number,h:number,t:number,o:Body)=>s.d.exhibitAt[t]===a.exhibit&&
    !s.d.buildingAt[t]&&!s.d.propsAt.get(t)?.some(p=>PROPS[p.def].kind==='rock'||PROPS[p.def].height*p.scale>.32)&&standable(s,t,mask)&&(swan||!wetAt(s,t))&&
    Math.abs(x%1-.5)<margin&&Math.abs(y%1-.5)<margin&&fits(s,x,y,h,o)&&
    (family||swan||!facesFence(x,y,o))&&(!fullTurn||enoughSpace(x,y,h,o))&&
    !others.some(q=>q!==a&&q!==b&&Math.hypot(q.x-x,q.y-y)<Math.max(.44,family?o.fore+.27:0)+bodyFor(s,q).half);
  const test=(cx:number,cy:number,h:number)=>{
      const u=m*Math.cos(h),v=m*Math.sin(h);
      const x=cx-u,y=cy-v,p=cx+u,q=cy+v,i=tileAt(s,x,y),j=tileAt(s,p,q);
      if(!clear(x,y,h,i,small)||!clear(p,q,h+Math.PI,j,large)||wetAt(s,i)!==wetAt(s,j)||
        !straight(s,x,y,p,q,mask,0)||Math.abs(groundY(w,x,y)-groundY(w,p,q))>(family?.08:.12)||
        !Number.isFinite(walkTo(s,ta,i,mask))||!Number.isFinite(walkTo(s,tb,j,mask)))return false;
      setOut(s,a,sp,plan,x,y);
      setOut(s,b,sp,plan==='groom'?'groomed':plan,p,q);
      if(plan==='groom'){a.groomWith=b.id;b.groomWith=a.id;}
      else if(family){a.familyWith=b.id;b.familyWith=a.id;}
      else {a.displayWith=b.id;b.displayWith=a.id;}
      a.actUntil=b.actUntil=Math.max(a.actUntil,b.actUntil);
      return true;
  };
  const mx=(a.x+b.x)*.5,my=(a.y+b.y)*.5;
  const r=region(s,a.exhibit);
  if(!r)return false;
  // Gather a shortlist, starting with open patches in the middle,
  // where the animals won't be squeezed against a tree or the fence.
  const sites=[];
  for(const t of swan?[...r.wet,...r.dry]:r.dry){
    const x=t%w.w+.5,y=Math.floor(t/w.w)+.5;
    if(Math.abs(x-mx)>5||Math.abs(y-my)>5)continue;
    const d=Math.hypot(x-mx,y-my)+(swan&&!wetAt(s,t)?.75:0);
    if(d<5)sites.push({x,y,d});
  }
  sites.sort((p,q)=>p.d-q.d);
  const directions=[0,.55,-.55,1.24,-1.24,Math.round(angle*2/Math.PI)*Math.PI/2-angle];
  for(const roomy of [true,false]){
    fullTurn=roomy;
    for(const {x,y} of sites.slice(0,family?35:18)){
      for(const turn of directions){
        const h=angle+turn;
        if(test(x,y,h))return true;
        if((family&&roomy||!family&&!swan)&&test(x-m*.84*Math.cos(h),y-m*.84*Math.sin(h),h))return true;
      }
    }
  }
  // In a dense exhibit a patch large enough for two may straddle
  // several tiles, with only one animal near the centre of its tile.
  if(family)for(const {x,y} of sites.slice(0,23)){
    for(const turn of [0,.75,-.75,1.51,-1.51]){
      const h=angle+turn;
      if(test(x-m*Math.cos(h),y-m*Math.sin(h),h))return true;
    }
  }
  for(const f of [.5,.3,.7,0,1])for(const turn of [0,.55,-.55,1.24,-1.24]){
    if(test(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,angle+turn))return true;
  }
  return false;
}
