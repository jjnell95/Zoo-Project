import { chooseWalkSite } from './walk-sites.ts';
import { SPECIES } from '../content/index.ts';
import { PRINT_SIDE, type Blueprint } from '../core/blueprint.ts';
import type { Rot } from '../core/types.ts';
import { printCost, turnPrint } from '../sim/blueprint.ts';
import { fillWalk, fitWalk, walkWishes, type WalkFit } from '../sim/compact-walk.ts';
import { positioned, type ExhibitRow } from '../sim/exhibit-row.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { btn } from './parts.ts';
import { money, plural } from './text.ts';
import { walkBoard } from './walk-board.ts';

const dimensions=(w:number,h:number)=>w+' × '+h;

/** A proposal stays separate from the editable walk, including the
 * selection and rotation. Applying it makes one undoable edit. */
export function compactWalk(app:App,row:ExhibitRow,original:Blueprint|undefined,turn:Rot,index:number,adopt:boolean,close:()=>void,
  finish:(row?:ExhibitRow,index?:number,turn?:Rot)=>void){
  const s=app.sim(),wishes=walkWishes(s,row);
  const sizes=(w:number,h:number)=>turn%2?dimensions(h,w):dimensions(w,h);
  const fixed=new Set<number>();
  let proposal:WalkFit|undefined,print:Blueprint|undefined,before=false;
  const board=walkBoard(select);
  const old=btn('Current',()=>{before=true;show();});
  const revised=btn('Proposed',()=>{before=false;show();});
  old.disabled=!original;
  const box=(label:string)=>h('input',{type:'number','aria-label':label,min:1,max:PRINT_SIDE,value:PRINT_SIDE,onchange:solve});
  const width=box('Available width'),depth=box('Available depth');
  const extra=h('select',{'aria-label':'Extra habitat space',onchange:solve},
    h('option',{value:0},'Closest fit'),...[10,20,35,50].map(n=>h('option',{value:n},n+'% extra room')));
  const sides=h('input',{type:'checkbox',onchange:solve});
  const wide=h('input',{type:'checkbox',checked:row.wide,onchange:solve});
  const wish=h('input',{type:'checkbox',onchange:solve});
  const list=h('div',{class:'rw-list cw-list',role:'group','aria-label':'Compare exhibit sizes'});
  const summary=h('b'),cost=h('span');
  const caption=h('b'),stats=h('div',{class:'rw-stats'});
  const note=h('div',{class:'pz-hint rw-note',role:'status'});
  const apply=btn('Apply layout',()=>{
    if(proposal?.fits)finish(proposal.row,index);
  },{kind:'main',icon:'check'});
  const enlarge=btn('',()=>{
    if(!print)return;
    width.value=String(Math.max(print.w,+width.value));depth.value=String(Math.max(print.h,+depth.value));solve();
  });
  const panel=h('div',{class:'pz-body rw-main cw-main'},
    h('div',{class:'pz-view'},
      h('div',{class:'cw-controls'},
        h('label',null,'Width',width),h('label',null,'Depth',depth),
        h('label',null,'Room at maturity',extra)),
      h('div',{class:'cw-board'},h('div',{class:'pz-tabs'},old,revised),board.canvas,caption),
      stats,
      h('div',{class:'rw-ticks'},h('label',null,sides,'Keep sides'),h('label',null,wide,'Double width'),
        !!wishes.length&&h('label',{title:wishes.map(id=>SPECIES[id].name).join(', ')},wish,'Fill from wishlist'))),
    h('div',{class:'pz-right'},
      h('div',{class:'cw-heading'},h('b',null,'Fit to space'),h('b',null,'Keep size')),
      list,note));
  const map=btn('Choose site',()=>{
    if(!proposal)return;
    const fresh={...row,wide:wide.checked,plots:row.plots.concat(proposal.row.plots.slice(row.plots.length))};
    const options={width:+width.value,depth:+depth.value,extra:+extra.value,fixed:[...fixed],keepSides:sides.checked};
    const page=chooseWalkSite(app,fresh,proposal,options,turn,adopt,q=>{
      if(q)finish(q.fit.row,index,q.turn);
      else {fill(root,panel,foot);show();}
    },close);
    fill(root,page);
  },{icon:'map',title:'Draw an area in the zoo and compare locations before building'});
  const foot=h('div',{class:'pz-footer'},h('div',{role:'status'},summary,cost),enlarge,
    btn('Cancel',()=>finish(),{icon:'left'}),map,apply);
  const root=h('div',{class:'cw-sheet'},panel,foot);

  function show(){
    const plan=before?original:print;
    board.show(plan,index,!!plan);
    caption.textContent=plan?dimensions(plan.w,plan.h)+' tiles · '+plural(plan.rooms.length,'exhibit'):'';
    old.setAttribute('aria-pressed',String(before));
    revised.setAttribute('aria-pressed',String(!before));
    revised.disabled=!print;
  }
  function select(i:number){
    index=i;
    if(index>=row.plots.length)before=false;
    show();
    for(const [k,b] of list.querySelectorAll('.rw-item').entries())b.setAttribute('aria-pressed',String(i===k));
    const el=list.children[i] as HTMLElement|undefined;
    if(!el)return;
    const a=el.getBoundingClientRect(),b=list.getBoundingClientRect();
    if(a.top<b.top)list.scrollTop+=a.top-b.top-3;
    else if(a.bottom>b.bottom)list.scrollTop+=a.bottom-b.bottom+3;
  }
  const side=(d:number)=>['N','E','S','W'][(d*2+turn)%4];
  function card({design:p,side:d}:ExhibitRow['plots'][number],i:number){
    const from=row.plots[i],name=SPECIES[p.species].name;
    const start=from?sizes(from.design.width,from.design.depth)+' '+side(from.side):'New';
    const end=sizes(p.width,p.depth)+' '+side(d);
    const pinned=positioned(p),keep=h('input',{type:'checkbox','aria-label':'Keep '+name+' size',
      checked:pinned||fixed.has(i),disabled:pinned,
      title:pinned?'Hand-placed details keep this size':'Keep this exhibit at its current size'});
    keep.onchange=()=>{if(keep.checked)fixed.add(i);else fixed.delete(i);index=i;solve();};
    const choice=h('button',{class:'rw-item','aria-label':'Show '+name,onclick:()=>select(i)},
      h('b',{class:'rw-num'},String(i+1)),app.portrait('species',p.species),
      h('span',null,h('b',null,p.name||name),
        h('small',null,start===end?end+(pinned?' · Hand drawn':' · Unchanged'):start+' → '+end)));
    return h('div',{class:'rw-card'},choice,from?keep:h('b',null,'New'));
  }
  function solve(){
    const box={width:+width.value,depth:+depth.value,extra:+extra.value,fixed:[...fixed],keepSides:sides.checked};
    const q=(wish.checked?fillWalk:fitWalk)(s,{...row,wide:wide.checked},turn%2?{...box,width:box.depth,depth:box.width}:box);
    proposal=typeof q==='string'?undefined:q;
    print=proposal?turnPrint(proposal.layout.print,turn):undefined;
    before=!print&&!!original;
    const plots=proposal?.row.plots??row.plots;
    index=Math.min(index,plots.length-1);
    const scroll=list.scrollTop;
    fill(list,plots.map(card));
    list.scrollTop=scroll;
    select(index);
    note.classList.toggle('warn',!proposal?.fits);
    apply.disabled=!proposal?.fits;map.disabled=!proposal;
    enlarge.hidden=!proposal||proposal.fits;
    if(!print||!proposal){
      note.textContent=String(q);summary.textContent='Check the available space';cost.textContent='';fill(stats);return;
    }
    const {layout,before:prior,fits}=proposal;
    const area=print.w*print.h;
    const saved=(original?original.w*original.h:prior.w*prior.h)-area;
    const stat=(n:number,label:string)=>h('span',null,h('b',null,n),label);
    fill(stats,stat(Math.abs(saved),saved>=0?'Tiles saved':'More tiles'),
      stat(layout.panels.length,'Shared panels'),stat(area,'Total tiles'));
    const lines:string[]=[];
    if(!fits){
      lines.push('The closest layout needs '+dimensions(print.w,print.h)+' tiles. Increase the limits or free a size.');
      fill(enlarge,'Allow '+dimensions(Math.max(box.width,print.w),Math.max(box.depth,print.h)));
    }
    if(wish.checked&&fits){
      const count=plots.length-row.plots.length;
      lines.push('Added '+count+' of '+wishes.length+' wishlist species to the proposal.');
    }
    if(plots.some(q=>positioned(q.design)))lines.push('Hand-placed details keep their original size.');
    if(fits)lines.push('Each group keeps its space at maturity. Turquoise lines mark shared walls.');
    note.textContent=lines.join(' ');
    summary.textContent=(fits?'Proposed ':'Needs ')+dimensions(print.w,print.h)+' tiles';
    cost.textContent=s.state.freeBuild?'Unlimited funds':'Estimated cost '+money(printCost(print));
  }
  solve();
  return root;
}
