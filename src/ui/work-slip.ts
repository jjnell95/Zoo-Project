import type {Command,Outcome,SiteIssue,World} from '../core/types.ts';
import { price } from '../core/money.ts';
import { edgeMid,tx,ty } from '../core/grid.ts';
import { BASE_LEVEL, MAX_LEVEL, MAX_STEP } from '../sim/world.ts';
import { h } from './dom.ts';
import { plural } from './text.ts';

export type Job = {
  name:string; unit:string; edge:boolean; count:number; skipped:number; rejected:SiteIssue[];
  out:Outcome; levels:string; warning?:string; free:boolean; done:boolean
};

const kinds=new Set(['barrier','path','terrain','sculpt','prop','building','place','moveGate','habitat','stamp','shift','bulldoze']);
const cent=(n:number)=>Math.round(n*100)/100;

/** All prices come from the command which owns its accepted work, stock
 * allowances, grading and salvage. Nothing is quoted at catalog price here. */
export function estimate(out:Outcome){
  const parts=out.parts,grading=cent(parts?.grading??0),move=cent(parts?.relocation??0);
  const refund=cent(parts?.credit??Math.max(0,-out.cost));
  const net=cent(out.cost),build=cent(net+refund-move-grading);
  return {build,grading,move,refund,net,cleared:parts?.cleared??0};
}

export function reviewOrder(cmd:Command,out:Outcome,name:string,free:boolean,done=false,warning?:string):Job|undefined{
  if(!kinds.has(cmd.type))return;
  const edge=cmd.type==='barrier'||cmd.type==='moveGate',plants=cmd.type==='prop';
  const rejected=out.declined??out.bad?.map(at=>({at,reason:out.reason??'Unavailable here.'}))??[];
  const count=out.ok?out.accepted?.length??out.planting?.length??1:0;
  const unit=edge?'section':plants?'plant':out.accepted?'tile':'order';
  const requested=cmd.type==='barrier'?cmd.edges:'tiles' in cmd?cmd.tiles:undefined;
  const skipped=out.ok&&requested&&out.accepted?Math.max(0,new Set(requested).size-count-rejected.length):0;
  let levels='';
  if(out.earth?.length){
    let lo=MAX_LEVEL,hi=0;
    for(const [,z] of out.earth){lo=Math.min(lo,z);hi=Math.max(hi,z);}
    const signed=(n:number)=>(n>BASE_LEVEL?'+':'')+(n-BASE_LEVEL);
    levels=plural(out.earth.length,'corner')+' · Level '+signed(lo)+(hi===lo?'':' to '+signed(hi));
  }
  if(cmd.type==='sculpt')levels+=(levels?' · ':'')+'Slope limit '+MAX_STEP+' levels per tile';
  return {name,unit,edge,count,skipped,rejected,out,levels,warning,free,done};
}

export function countOrder(j:Job){
  const good=plural(j.count,j.unit);
  return good+(j.rejected.length?' · '+j.rejected.length+' blocked':'')+(j.skipped?' · '+j.skipped+' unchanged':'');
}

export function issuePoint(w:World,edge:boolean,at:number){
  if(!Number.isInteger(at)||at<0||at>=(edge?w.barrier.length:w.path.length))return;
  return edge?edgeMid(w,at):{x:tx(w,at)+.5,y:ty(w,at)+.5};
}

/** The compact control remains reachable when a hover tag disappears.
 * A fresh drag replaces the last result. Expanding it never commits. */
export class WorkSlip{
  private readonly toggle=h('button',{class:'ws-toggle','aria-expanded':'false','aria-label':'Construction details',title:'Construction details'});
  private readonly body=h('div',{class:'ws-body',hidden:true});
  readonly root=h('aside',{class:'work-slip',hidden:true,'aria-label':'Construction'},this.toggle,this.body);
  private expanded=false;
  private key='';
  private job?:Job;
  private head='';
  private showing=false;
  constructor(private world:()=>World,private focus:(edge:boolean,at:number)=>void,private back:()=>void){
    this.toggle.addEventListener('click',()=>this.open(!this.expanded));
    this.root.addEventListener('keydown',e=>{if(e.key==='Escape'&&this.expanded){e.stopPropagation();this.open(false);this.toggle.focus();}});
  }
  private open(expand:boolean){
    this.expanded=expand;this.body.hidden=!expand;
    this.root.classList.toggle('is-open',expand);
    this.toggle.setAttribute('aria-expanded',String(expand));
    if(expand&&this.job)this.draw(this.job);
    if(!expand&&this.showing){this.showing=false;this.back();}
  }
  clear(){
    if(this.showing){this.showing=false;this.back();}
    this.job=undefined;this.key='';this.root.hidden=true;
  }
  reset(){this.clear();this.open(false);}
  begin(){this.showing=false;this.job=undefined;this.key='';this.root.hidden=true;}
  update(job:Job|undefined,active=false){
    if(!job||this.showing||this.job?.done&&!active&&!job.done)return;
    this.job=job;
    const {out,done}=job;
    const a=out.ok?(done?'Last':'Estimate'):(done?'No charge':'Blocked');
    const head=a+(out.ok?' · '+price(Math.abs(out.cost))+(out.cost<0?' back':''):'');
    if(this.head!==head){this.head=head;this.toggle.textContent=head;}
    this.root.hidden=false;
    this.root.classList.toggle('has-issues',!out.ok||!!job.rejected.length);
    if(this.expanded)this.draw(job);
  }
  private draw(j:Job){
    const o=j.out,q=estimate(o),w=this.world();
    const key=[this.head,j.name,j.levels,j.count,j.skipped,o.reason,j.warning,...Object.values(q),
      ...j.rejected.map(d=>d.at+' '+d.reason)].join('|');
    if(key===this.key)return;
    this.key=key;
    const line=(label:string,n:number,cls='')=>h('div',{class:'ws-row '+cls},h('span',null,label),h('b',null,price(n)));
    const groups=new Map<string,number[]>();
    for(const {reason,at} of j.rejected){
      const values=groups.get(reason);
      if(values)values.push(at);else groups.set(reason,[at]);
    }
    const issues=[...groups].map(([reason,ids])=>{
      const spots=[...new Set(ids)].filter(id=>issuePoint(w,j.edge,id));
      if(!spots.length)return h('p',null,reason);
      let i=0;
      const tip=h('small',null,'Show '+plural(spots.length,j.edge?'edge':'location'));
      const button=h('button',{class:'ws-locate',onClick:()=>{
        const at=spots[i],p=issuePoint(w,j.edge,at)!;
        this.showing=true;this.focus(j.edge,at);
        tip.textContent='X '+(Math.floor(p.x)+1)+' · Y '+(Math.floor(p.y)+1)+(spots.length>1?' · '+(i+1)+' / '+spots.length+' · Next':'');
        i=(i+1)%spots.length;
      }},h('span',null,reason),tip);
      return button;
    });
    const amounts=o.ok?[
      !!q.cleared&&line('Clearing · '+q.cleared,0),
      !!q.grading&&line('Grading',q.grading),!!q.build&&line('Construction',q.build),
      !!q.move&&line('Relocation',q.move),!!q.refund&&line('Refund',-q.refund),
      line('Net cost',q.net,'ws-net'),j.free&&q.net>0&&h('small',null,'Unlimited funds · No cash deducted')
    ]:[line('Net cost',0,'ws-net')];
    const warning=j.warning||o.reason||'';
    const caution=o.reason&&warning.startsWith(o.reason)&&groups.has(o.reason)?warning.slice(o.reason.length).trim():warning;
    const title=j.name===countOrder(j)?(j.edge?'Fence sections':'Site work'):j.name;
    const rows=h('div',{class:'ws-inner'},h('b',null,title||'Construction'),
      o.ok&&(o.accepted||o.planting)?h('small',null,countOrder(j)):null,
      j.levels&&h('small',null,j.levels),...amounts,
      caution&&!groups.has(caution)&&h('p',null,caution),issues);
    this.body.replaceChildren(rows);
  }
}
