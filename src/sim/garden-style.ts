import { PROPS } from '../content/index.ts';
import type { Animal, Command, Prop, Sim } from '../core/types.ts';
import { plantForm, plantedForm } from '../core/plant-forms.ts';
import { inside } from '../core/grid.ts';
import { tileOf } from './derive.ts';
import type { Plan } from './commands.ts';

type Order=Extract<Command,{type:'stylePlants'}>;
export type Pose=Partial<Pick<Prop,'form'|'rot'|'scale'>>;
export type Reach='one'|'tile'|'patch'|'all';

/** A patch is the same plant in touching squares, including diagonals.
 * Never cross a shared fence into the next exhibit. */
export function matchingPlants(s:Sim,one:Prop,reach:Reach){
  if(reach==='one')return [one];
  const w=s.state.world,first=tileOf(w,one),id=s.d.exhibitAt[first];
  const same=(t:number)=>s.d.propsAt.get(t)?.filter(q=>q.def===one.def)??[];
  if(reach==='tile')return same(first);
  if(reach==='all')return s.d.byId.exhibit(id)?.tiles.flatMap(same)??[];
  const out:Prop[]=[],seen=new Set([first]);
  for(const t of seen){
    const here=same(t);if(!here.length)continue;
    out.push(...here);
    const x=t%w.w,y=Math.floor(t/w.w);
    for(let v=y-1;v<=y+1;v++)for(let u=x-1;u<=x+1;u++){
      const q=v*w.w+u;
      if(inside(w,u,v)&&s.d.exhibitAt[q]===id)seen.add(q);
    }
  }
  return out;
}

export function changesPlant(p:Prop,q:Pose){
  return (q.scale!==undefined&&q.scale!==p.scale)||(q.rot!==undefined&&q.rot!==p.rot)||
    (q.form!==undefined&&q.form!==plantedForm(p,PROPS[p.def].kind));
}

/** Keep the perch under a bird or cat and leave the animal's current
 * feeding target in place until it lets go. This applies to late undo too. */
function using(a:Animal,p:Prop){
  const id=p.id;
  if(a.aloft?.at===id||a.aloft?.to===id||a.ledge?.stone===id||a.flight?.tree===id||
    a.pond?.plant===id||a.fruit?.plant===id||a.gather?.tree===id)return true;
  return (a.act==='perch'||a.plan==='branch'||a.plan==='perch'||a.plan==='climb'||a.plan==='down'||a.plan==='browse')&&
    (Math.hypot(a.x-p.x,a.y-p.y)<.64||Math.hypot(a.tx-p.x,a.ty-p.y)<.64);
}
export function inUse(herd:readonly Animal[],p:Prop):string{
  const busy=herd.find(a=>using(a,p));
  return busy?'Let '+busy.name+' finish using the '+PROPS[p.def].name.toLowerCase()+' first.':'';
}

/** Address plants by their original position and kind, so a fresh ID
 * after undoing and redoing a planting stroke is safe. No move or sale. */
export function stylePlants(s:Sim,cmd:Order):Plan{
  const no=(reason:string)=>({ok:false,cost:0,reason});
  const w=s.state.world,e=s.d.byId.exhibit(cmd.exhibit);
  if(!e||!cmd.items.length||cmd.items.length>e.tiles.length*4)return no('Choose plants in one exhibit.');
  const seen=new Set<number>(),put=new Map<number,Prop>(),back=new Map<number,Prop>();
  const herd=s.d.animalsIn(e.id);
  for(const {def,x,y,scale,rot,form} of cmd.items){
    const t=tileOf(w,{x,y});
    if(s.d.exhibitAt[t]!==e.id)return no('Choose plants in one exhibit.');
    const p=s.d.propsAt.get(t)?.find(q=>q.def===def&&q.x===x&&q.y===y);
    if(!p||PROPS[p.def].relic||seen.has(p.id))return no('Select each plant once in the current exhibit.');
    seen.add(p.id);
    if(form!==undefined&&!plantForm(form))return no('Choose one of the three forms.');
    if(scale!==undefined&&(!Number.isFinite(scale)||scale<.85||scale>1.15))return no('Choose a size from 85% to 115%.');
    if(rot!==undefined&&(!Number.isFinite(rot)||rot<0||rot>2*Math.PI))return no('Choose a rotation within one turn.');
    const next={...p};
    if(form!==undefined)next.form=form;
    if(scale!==undefined)next.scale=Math.round(scale*100)/100;
    if(rot!==undefined)next.rot=Math.round(rot*100)/100;
    if(!changesPlant(p,next))continue;
    const reason=inUse(herd,p);
    if(reason)return no(reason);
    put.set(p.id,next);back.set(p.id,p);
  }
  if(!put.size)return no('Change a form, angle or size first.');
  // Replace objects, keeping order, identity and all other persistent
  // properties. The old objects still belong to earlier undo entries.
  const replace=(changes:Map<number,Prop>)=>{
    const list=s.state.props;
    for(let i=0;i<list.length;i++){
      const next=changes.get(list[i].id);
      if(next)list[i]=next;
    }
  };
  return {ok:true,cost:0,build(ed){
    replace(put);
    ed.log.push(()=>replace(back));
    for(const p of back.values())ed.touched.propsOut.push(p);
    for(const q of put.values())ed.touched.propsIn.push(q);
  }};
}
