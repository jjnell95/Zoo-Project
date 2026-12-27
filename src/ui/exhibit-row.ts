import { followPaths } from './path-district.ts';
import { wallMenu } from './bank-wall.ts';
import { compactWalk } from './compact-walk.ts';
import { CORNERS, type Corner } from '../sim/walk-corners.ts';
import { walkBoard } from './walk-board.ts';
import { EDGINGS, EDGING_IDS, PATHS, PATH_IDS, SPECIES, SPECIES_IDS } from '../content/index.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { cleanText } from '../core/text.ts';
import type { Rot, Sim, SpeciesId } from '../core/types.ts';
import { printCost, turnPrint } from '../sim/blueprint.ts';
import { balanceRow, facing, layoutRow, newRow, ROW_LIMIT, rowHabitat, type ExhibitRow, type RowLayout } from '../sim/exhibit-row.ts';
import type { Enclosure } from '../sim/habitat-print.ts';
import { MOST_WORDS } from '../sim/signs.ts';
import type { App } from './app.ts';
import { keepPrint } from './blueprints.ts';
import { h, fill } from './dom.ts';
import { modelTable } from './model-table.ts';
import { btn, iconBtn } from './parts.ts';
import { animalPicker } from './samples.ts';
import { money, plural } from './text.ts';

export interface RowEdit {
  draft:Enclosure;
  flip:boolean;
  finish:(p?:Enclosure,mirror?:boolean)=>void;
}
const drafts=new WeakMap<Sim,ExhibitRow>();
let serial=0;

/** Keep the whole walk while returning to the full single-room designer.
 * Only a finished draft replaces a habitat. The original stays available. */
export function exhibitRow(app:App,first:Enclosure,back:()=>void,close:()=>void,edit:(q:RowEdit)=>HTMLElement){
  const s=app.sim(),prior=drafts.get(s);
  let row=prior??newRow(first);
  drafts.set(s,row);
  const history:{row:ExhibitRow;index:number;turn:Rot}[]=[];
  const goals=s.state.design?.wishlist??[];
  const available=SPECIES_IDS.filter(id=>s.canBuy(id).ok).sort((a,b)=>SPECIES[a].name.localeCompare(SPECIES[b].name));
  const next=goals.find(id=>available.includes(id)&&!row.plots.some(q=>q.design.species===id))??
    available.find(id=>id!==first.species&&SPECIES[id].biome===SPECIES[first.species].biome)??available[0];
  let index=0,turn:Rot=0,draft:Blueprint|undefined,layout:RowLayout|undefined;
  const title=h('input',{type:'text','aria-label':'Walk name',value:row.name,maxlength:MOST_WORDS,autocomplete:'off'});
  title.oninput=()=>{row.name=cleanText(title.value,MOST_WORDS);receipt.textContent='';save.disabled=!draft;};
  title.onblur=()=>{title.value=row.name||'Exhibit walk';};
  const selector=h('select',{'aria-label':'Species to add'},available.map(id=>
    h('option',{value:id,selected:id===next},SPECIES[id].name)));
  const browse=animalPicker(app,selector,available);
  const list=h('div',{class:'rw-list',role:'group','aria-label':'Habitats along the walk'});
  const size=h('b'),price=h('small'),stats=h('div',{class:'rw-stats'});
  const receipt=h('span',{class:'pz-notice',role:'status'});
  const note=h('div',{class:'pz-hint rw-note',role:'status'});
  const image=h('img',{alt:'Model of all exhibits on the walk',draggable:'false'});
  const animals=h('input',{type:'checkbox',checked:true,onchange:()=>table.draw()});
  const adopt=h('input',{type:'checkbox',checked:true});
  const rotate=(d:number)=>{turn=(4+turn+d)%4 as Rot;orient();select(index);};
  let mapping=false;
  const survey=walkBoard(select,(i,j)=>change(()=>{
    const a=row.plots[i],b=row.plots[j];
    [a.side,b.side]=[b.side,a.side];
    row.plots[i]=b;row.plots[j]=a;index=j;
  }),open);
  const map=btn('Plan view',()=>{
    mapping=!mapping;
    map.setAttribute('aria-pressed',String(mapping));
    map.querySelector('span')!.textContent=mapping?'3D view':'Plan view';
    table.el.classList.toggle('rw-mapping',mapping);
    render();
  },{icon:'map',cls:'rw-switch',title:'Switch between the model and an editable overhead plan'});
  const table=modelTable(image,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Rotate walk left',()=>rotate(-1)),
    h('label',null,animals,'Show animals'),iconBtn('turnRight','Rotate walk right',()=>rotate(1))),
    (light,big)=>draft?app.game.view.design(draft,big?1080:680,undefined,animals.checked,light):'');
  table.el.append(map,survey.canvas);
  let start=0;
  image.onpointerdown=e=>{image.setPointerCapture(e.pointerId);start=e.clientX;};
  image.onpointermove=e=>{
    if(image.hasPointerCapture(e.pointerId)&&Math.abs(e.clientX-start)>48){
      rotate(e.clientX>start?1:-1);start=e.clientX;
    }
  };
  function change(move:()=>void){
    history.push({row:structuredClone(row),index,turn});
    if(history.length>16)history.shift();
    move();
    drafts.set(s,row);render();
  }
  const undo=iconBtn('undo','Undo walk edit',()=>{
    const before=history.pop();
    if(!before)return;
    row=before.row;index=before.index;turn=before.turn;drafts.set(s,row);render();
  });
  function append(design:Enclosure){
    if(row.plots.length>=ROW_LIMIT)return;
    const width=[0,0];
    for(const p of row.plots)width[p.side]+=p.design.width;
    row.plots.push({design,side:width[0]<=width[1]?0:1});
    index=row.plots.length-1;
  }
  const add=btn('Add exhibit',()=>change(()=>{
    const id=selector.value as SpeciesId;
    const q=rowHabitat(s,id);q.variation=row.plots.filter(p=>p.design.species===id).length;
    append(q);
    const next=goals.find(id=>available.includes(id)&&!row.plots.some(q=>q.design.species===id));
    if(next){selector.value=next;selector.dispatchEvent(new Event('change'));}
  }),{icon:'plus',kind:'main'});
  const use=btn('Add my design',()=>change(()=>append(structuredClone(first))),
    {title:'Add the current habitat from the designer to this walk.'});
  const fit=btn('Fit to space',()=>{
    const editor=compactWalk(app,row,draft,turn,index,adopt.checked,close,(proposal,selected,direction)=>{
      fill(shell,main,foot);
      if(proposal)change(()=>{row=proposal;index=selected??index;turn=direction??turn;});
      else render();
      scroll();
    });
    fill(shell,editor);scroll();
  },{icon:'expand',title:'Resize exhibits to save space while keeping the full groups and their furnishings.'});
  const reset=btn('Start over',()=>change(()=>{row=newRow(first);index=0;}),{kind:'quiet',title:'Start a new walk with the current habitat. You can undo this.'});
  const balance=btn('Balance sides',()=>change(()=>balanceRow(row)),{icon:'grid',title:'Find the most compact split between the two sides.'});
  const line=btn('One side',()=>change(()=>{for(const q of row.plots)q.side=0;}),{title:'Move all exhibits to the same side.'});
  const wide=h('input',{type:'checkbox',onchange:()=>change(()=>row.wide=wide.checked)});
  const straight=h('input',{type:'checkbox',onchange:()=>change(()=>row.straight=straight.checked)});
  const path=h('select',{'aria-label':'Walk paving',onchange:()=>change(()=>row.surface=path.value as ExhibitRow['surface'])},
    PATH_IDS.filter(k=>s.unlocked(PATHS[k])).map(k=>h('option',{value:k},PATHS[k].name)));
  const edge=h('select',{'aria-label':'Walk border',onchange:()=>change(()=>row.edging=(edge.value||null) as ExhibitRow['edging'])},
    h('option',{value:''},'No border'),EDGING_IDS.map(k=>h('option',{value:k},EDGINGS[k].name)));
  const bank=wallMenu(s,id=>change(()=>row.bank=id));
  const corner=h('select',{'aria-label':'Walk corners',title:'Fill corners beside the path without taking space from the animals',
    onchange:()=>change(()=>row.corners=corner.value as Corner)},
    Object.entries(CORNERS).map(([value,label])=>h('option',{value},label)));
  const align=h('select',{'aria-label':'Align shorter side',onchange:()=>change(()=>row.align=+align.value as ExhibitRow['align'])},
    ['Align left','Center','Align right'].map((label,i)=>h('option',{value:i},label)));
  const save=btn('Save blueprint',()=>{
    if(!draft)return;
    const r=keepPrint(draft,row.name||'Exhibit walk');
    if(typeof r==='string'){receipt.textContent=r;app.sfx('deny');return;}
    save.disabled=true;receipt.textContent='Saved in Blueprints';app.sfx('good');
  },{icon:'save'});
  const place=btn('Place walk',()=>{
    if(!draft)return;
    close();app.dock('blueprints');
    app.tools.take({id:'rw'+(++serial),print:{...draft,name:row.name||'Exhibit walk'},edits:s.edits,adopt:adopt.checked});
    app.toast('Connect the shared walk to a path. R rotates the whole design, F mirrors it.');
  },{icon:'check',kind:'main'});
  const left=h('div',{class:'pz-view'},h('div',{class:'hp-title'},title,undo,reset),table.el,stats,
    h('div',{class:'rw-details'},path,edge,align,corner),bank.field,
    h('div',{class:'rw-ticks'},h('label',null,wide,'Double width'),
      h('label',{title:'Straighten preset shapes. Custom outlines, paint and arrangements stay as drawn.'},straight,'Straight sides'),
      h('label',null,adopt,'Review groups after building')));
  const right=h('div',{class:'pz-right'},h('div',{class:'rw-add'},browse,selector,add),
    h('div',{class:'rw-balance'},balance,line,use),list,note);
  const main=h('div',{class:'pz-body rw-main'},left,right);
  const follow=btn('Follow paths',()=>{
    fill(shell,followPaths(app,row,adopt.checked,()=>{fill(shell,main,foot);render();scroll();},close));scroll();
  },{icon:'map',title:'Fit the exhibits beside paths you have already built.'});
  const foot=h('div',{class:'pz-footer'},h('div',null,size,price),receipt,btn('Back to habitat',back,{icon:'left'}),fit,follow,save,place);
  const shell=h('div',{class:'rw-sheet'},main,foot);
  function open(i:number){
    const q=row.plots[i],draft=structuredClone(facing(row,q.design));
    const editor=edit({draft,flip:!!q.mirror,finish:(design,mirror)=>{
      fill(shell,main,foot);
      if(design)change(()=>{
        if(design.shape!=='box'&&row.straight){
          for(const plot of row.plots)plot.design=facing(row,plot.design);
          row.straight=false;
        }
        q.design=design;q.mirror=mirror;
      });
      else render();
      scroll();
    }});
    fill(shell,editor);scroll();
  }
  function scroll(){const modal=shell.closest('.modal-body');if(modal)modal.scrollTop=0;}
  function orient(){
    draft=layout?turnPrint(layout.print,turn):undefined;
    receipt.textContent='';
    place.disabled=save.disabled=!draft;
    size.textContent=draft?draft.w+' × '+draft.h+' tiles · '+plural(row.plots.length,'exhibit'):'Check the layout';
    price.textContent=!draft?'':s.state.freeBuild?'Unlimited funds':'Estimated cost '+money(printCost(draft));
    if(draft&&!mapping)table.draw();else table.clear();
  }
  function shifts(i:number,step:number){
    const side=row.plots[i].side;
    let k=i+step;while(row.plots[k]&&row.plots[k].side!==side)k+=step;
    return k;
  }
  function select(i:number){
    index=i;
    survey.show(draft,i,mapping);
    const dir=['North','East','South','West'];
    const before=list.scrollTop;
    const split=[0,1].map(side=>row.plots.map((q,k)=>q.side===side?k:-1).filter(k=>k>=0));
    function card(k:number){
      const q=row.plots[k],p=q.design,tag=SPECIES[p.species].name,home=layout?.homes[k];
      const shortage=home?home.need-home.area:0;
      const label=(home?home.print.w+' × '+(home.print.h-1-Number(!!home.print.rooms[0].salinity&&p.filter)):'')+
        (shortage>0?' · Needs '+plural(shortage,'tile'):p.neighbors?.length?' · Mixed group':'');
      const choice=h('button',{class:'rw-item','aria-label':'Select '+tag,'aria-pressed':String(i===k),onclick:()=>select(k)},
        mapping&&h('b',{class:'rw-num'},String(k+1)),app.portrait('species',p.species),h('span',null,h('b',null,p.name||tag),h('small',{class:shortage>0?'warn':''},label)));
      const other=(turn+(q.side?0:2))%4,opposite=dir[other].toLowerCase();
      const swap=iconBtn((['up','right','down','left'] as const)[other],'Move '+tag+' to the '+opposite+' side',()=>change(()=>{
        q.side=q.side?0:1;index=k;
      }));
      const edit=iconBtn('pencil','Edit '+tag+' habitat',()=>{index=k;open(k);});
      const buttons=h('div',{class:'rw-card'},choice,swap,edit);
      if(i!==k)return buttons;
      const move=(step:number)=>{
        const to=shifts(i,step);
        const icon=(['up','right','down','left'] as const)[(turn+(step<0?3:1))%4];
        const b=iconBtn(icon,'Move '+tag+' '+icon,()=>change(()=>{
          [row.plots[i],row.plots[to]]=[row.plots[to],row.plots[i]];index=to;
        }),'sm');
        b.disabled=!row.plots[to];return b;
      };
      const copy=iconBtn('copy','Duplicate '+tag,()=>change(()=>{
        row.plots.splice(k+1,0,structuredClone(q));index=k+1;
      }),'sm');
      copy.disabled=row.plots.length>=ROW_LIMIT;
      const flip=iconBtn('flip','Mirror '+tag,()=>change(()=>q.mirror=!q.mirror),'sm');
      flip.setAttribute('aria-pressed',String(!!q.mirror));
      const remove=iconBtn('trash','Remove '+tag+' from walk',()=>change(()=>{
        row.plots.splice(k,1);index=Math.min(row.plots.length-1,k);
      }),'sm');
      remove.disabled=row.plots.length===1;
      buttons.append(h('div',{class:'rw-actions'},move(-1),move(1),flip,copy,remove));
      return buttons;
    }
    const heading=(d:number)=>h('div',{class:'rw-side'},dir[(d*2+turn)%4]+' side',h('small',null,
      split[d].length?plural(split[d].length,'exhibit'):'Move an exhibit here with an arrow'));
    fill(list,heading(0),split[0].map(card),heading(1),split[1].map(card));
    list.scrollTop=before;
    const el=list.querySelector<HTMLElement>('.rw-actions')?.parentElement;
    if(el){
      const y=el.getBoundingClientRect(),box=list.getBoundingClientRect();
      if(y.bottom>box.bottom)list.scrollTop+=y.bottom-box.bottom+3;
      else if(y.top<box.top)list.scrollTop-=box.top-y.top+3;
    }
  }
  function render(){
    title.value=row.name;undo.disabled=!history.length;
    corner.value=row.corners??'open';bank.menu.value=row.bank??'';
    bank.show(new Set(row.plots.map(({design:p})=>!p.shore&&SPECIES[p.species].water==='aquatic')).size===2);
    wide.checked=row.wide;straight.checked=row.straight;
    path.value=row.surface;edge.value=row.edging??'';align.value=String(row.align);
    use.disabled=add.disabled=row.plots.length>=ROW_LIMIT;
    line.disabled=!row.plots.some(q=>q.side);
    balance.disabled=row.plots.length<2;
    const result=layoutRow(s,row);
    layout=typeof result==='string'?undefined:result;
    orient();select(index);
    const missing=layout?.homes.filter(q=>q.need>q.area);
    note.classList.toggle('warn',!layout||!!missing?.length||!!layout.omitted);
    if(!layout){
      fill(stats);note.textContent=String(result);return;
    }
    const stat=(n:number,label:string)=>h('span',null,h('b',null,n),label);
    fill(stats,stat(layout.homes.reduce((n,q)=>n+q.area,0),'Habitat tiles'),
      stat(layout.panels.length,'Shared panels'),stat(layout.sharedWalk,'Shared path tiles'));
    const lines:string[]=[];
    if(missing?.length)lines.push('Allow more space for '+missing.map(q=>q.print.name).join(', ')+'.');
    if(layout.omitted)lines.push('No space for '+plural(layout.omitted,'piece')+' of path furniture. Try double width.');
    if(layout.retaining)lines.push(plural(layout.retaining,'retaining panel')+' between land and water.');
    if(layout.joins)lines.push('A short path separates each tank from its land neighbor.');
    if(row.corners&&row.corners!=='open'){
      lines.push(layout.corners?CORNERS[row.corners]+' · '+plural(layout.corners,'corner tile')+'.':
        'No open corners. Try rounded exhibits with Straight sides off.');
    }
    if(mapping)lines.push('Drag one exhibit onto another to swap them. Turquoise lines mark shared walls.');
    if(!lines.length)lines.push(row.plots.length===1?'Add an animal to start a second exhibit on the same path.':'Select an exhibit to change its order. The pencil opens its habitat designer.');
    note.textContent=lines.join(' ');
  }
  render();
  return shell;
}
