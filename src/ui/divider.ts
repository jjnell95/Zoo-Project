import { BARRIERS, SPECIES } from '../content/index.ts';
import { idx } from '../core/grid.ts';
import type { BarrierId, Exhibit, SpeciesId } from '../core/types.ts';
import { divider,type DivideReview } from '../sim/divider.ts';
import { roomReview,type RoomReview,type Trade } from '../sim/boundary-plan.ts';
import { hasFilter } from '../sim/exhibits.ts';
import type { App } from './app.ts';
import { areaMap } from './area-map.ts';
import { cells,frameRooms,showBoundary,type BoundarySketch } from './boundary-map.ts';
import { fill,h } from './dom.ts';
import { btn,iconBtn } from './parts.ts';
import { money,plural } from './text.ts';

export function dividePanel(app:App,home:Exhibit,back:()=>void,close:()=>void){
  const s=app.sim(),w=s.state.world,plan=divider(s,home),initial=roomReview(s,home);
  const proposals=plan.suggestions(true,true),undo:Trade[]=[],redo:Trade[]=[];
  const ideas=proposals.filter((v,i)=>i===proposals.findIndex(q=>q.side===v.side));
  let line:typeof proposals[number]|undefined;
  let species:SpeciesId|undefined,adults=0,seen:Trade|undefined;
  let choices:ReturnType<typeof plan.candidates>=[];
  const draftOf=(tiles:readonly number[])=>new Map(tiles.map(t=>[t,-1] as const));
  let marks:Trade=draftOf(ideas[0]?.spare??[]),adding=true,hover:number|undefined;
  let check:DivideReview|undefined,views:number[]=[];
  const sketch:BoundarySketch={
    home,other:{...home,id:-1,tiles:[],gate:-1},locks:plan.locks,dividing:true,
    block:t=>plan.inside.has(t)?plan.locks.get(t):'Choose a tile inside '+home.name+'.',
    paint(before,tiles,to){
      const next=new Map(before);
      for(const t of tiles){
        if(!plan.inside.has(t))continue;
        if(to===null)next.delete(t);else next.set(t,-1);
      }
      return next;
    },
    tiles:(e,q)=>e.id===home.id?home.tiles.filter(t=>!q.has(t)):[...q.keys()],
  };
  const tip=h('div',{class:'rw-note'}),note=h('div',{class:'sz-hint',role:'status'});
  const price=h('b'),area=h('span'),meters=h('div',{class:'sz-meters'});
  const map=areaMap(s,frameRooms(w,[home]),{
    label:'Draw a divider',cell:true,
    paint(g,box,k,dragging){
      showBoundary(s,g,k,sketch,marks,views,dragging?box:undefined,adding?-1:null,hover);
    },
    choose(a){replace(sketch.paint(marks,cells(w,a),adding?-1:null));},
    hover(p){
      hover=idx(w,p.x,p.y);
      tip.textContent=sketch.block(hover)??'Drag to mark the new side. Use Restore to return tiles to '+home.name+'.';
      map.draw();
    },
  });
  const width=h('output'),narrow=iconBtn('minus','Narrow new side',()=>shift(-1));
  const widen=iconBtn('plus','Widen new side',()=>shift(1));
  const advances=h('div',{class:'dv-line'},narrow,width,widen);
  function shift(by:number){
    const q=possibilities(),chosen=q[q.indexOf(line!)+by];
    if(chosen)replace(draftOf(chosen.spare));
  }
  function possibilities(){
    const list=proposals.filter(q=>q.side===line?.side);
    return line?.corner?list:list.sort((a,b)=>a.depth-b.depth);
  }
  const panel=h('select',{'aria-label':'Divider material'});
  const group=h('select',{'aria-label':'Plan new residents'});
  const number=h('select',{'aria-label':'Planned adults'});
  group.onchange=()=>{
    species=(group.value||undefined) as SpeciesId|undefined;
    adults=choices.find(q=>q.id===species)?.count??0;
    update();
  };
  number.onchange=()=>{adults=Number(number.value);update();};
  function residents(spare:Set<number>){
    if(marks!==seen){
      seen=marks;
      choices=plan.candidates(spare).sort((a,b)=>Number(b.wanted)-Number(a.wanted)||
        SPECIES[a.id].name.localeCompare(SPECIES[b.id].name));
      fill(group,h('option',{value:''},'Choose later'),
        species&&!choices.some(q=>q.id===species)&&h('option',{value:species},SPECIES[species].name+' · check fit'),
        choices.map(q=>h('option',{value:q.id},(q.wanted?'★ ':'')+SPECIES[q.id].name+' · up to '+q.max)));
      group.value=species??'';
    }
    const q=choices.find(v=>v.id===species);
    number.hidden=!q;
    if(q){
      fill(number,Array.from({length:q.max-q.min+1},(_,i)=>h('option',{value:q.min+i},plural(q.min+i,'adult'))),
        adults>q.max&&h('option',{value:adults},plural(adults,'adult')));
      number.value=String(adults);
    }
    const last=panel.value as BarrierId,options=q?.panels??plan.options;
    fill(panel,options.map(id=>h('option',{value:id},BARRIERS[id].name+' · '+money(BARRIERS[id].cost)+' each')));
    if(options.includes(last))panel.value=last;
    return q;
  }
  panel.onchange=()=>update();
  const brush=btn('New side',()=>paint(true),{icon:'plus'}),erase=btn('Restore',()=>paint(false),{icon:'minus'});
  const previous=iconBtn('undo','Undo divider stroke',()=>step(undo,redo));
  const next=iconBtn('redo','Redo divider stroke',()=>step(redo,undo));
  const clear=btn('Clear',()=>replace(new Map()),{title:'Start a custom split'});
  const cuts=ideas.map(q=>btn(q.side,()=>{replace(draftOf(q.spare));paint(true);},
    {title:plural(q.spare.length,'tile')+' on the '+q.side.toLowerCase()+' side'}));
  const apply=btn('Build divider',()=>{
    if(!check)return;
    const result=app.run(check.command,'fence');
    if(!result.ok){note.textContent=result.reason??'Check your divider.';note.classList.add('warn');return;}
    const id=s.d.exhibitAt[check.parts.spare[0]];
    close();
    app.select({type:'exhibit',id});
    app.toast('New '+(home.tank?'tank':'exhibit')+' ready. '+(check.extra.groups?'Review the Group plan before adoption.':'Use Adopt animals to choose residents.'),'good');
  },{kind:'main',icon:'check'});
  function paint(value:boolean){
    adding=value;brush.setAttribute('aria-pressed',String(value));erase.setAttribute('aria-pressed',String(!value));map.draw();
  }
  function step(from:Trade[],to:Trade[]){
    const m=from.pop();if(!m)return;
    to.push(marks);marks=m;update();
  }
  function replace(m:Trade){
    if(m.size===marks.size&&[...marks.keys()].every(t=>m.has(t)))return;
    undo.push(marks);if(undo.length>60)undo.shift();
    marks=m;redo.length=0;update();
  }
  function meter(name:string,count:number,room?:RoomReview,existing=false){
    const short=existing&&count<plan.need;
    const label=existing?plural(plan.need,'tile')+' needed':species?plural(adults,'adult')+' planned':room?.care.size?'Plan recovered':'Empty';
    const care=room?.lowest!==undefined?'Care '+(existing&&initial.lowest!==undefined?initial.lowest+'% → ':'')+room.lowest+'%':'';
    const details=room?[...room.care].map(([id,q])=>SPECIES[id].name+' '+Math.round(q.score)+'%').join('\n'):'';
    return h('div',{class:'sz-meter dv-meter'+(short?' low':'')},
      h('div',null,h('b',{title:name},name),h('strong',null,plural(count,'tile'))),
      h('div',null,h('small',null,label),h('small',{title:details},care)),
      room&&h('div',null,h('small',null,plural(room.views.length,'guest view')),
        existing&&h('small',null,short?plural(plan.need-count,'tile')+' short':plural(count-plan.need,'tile')+' spare')));
  }
  function update(){
    previous.disabled=!undo.length;next.disabled=!redo.length;clear.disabled=!marks.size;
    line=proposals.find(q=>q.spare.length===marks.size&&q.spare.every(t=>marks.has(t)));
    cuts.forEach((b,i)=>b.setAttribute('aria-pressed',String(ideas[i].side===line?.side)));
    const lines=possibilities(),where=lines.indexOf(line!);
    advances.hidden=!line;width.textContent=line?.corner?line.corner+' · '+plural(line.depth,'tile'):
      line?line.side+' · '+plural(line.depth,'tile')+' deep':'';
    narrow.title=line?.corner?'Previous corner':'Narrow new side';
    widen.title=line?.corner?'Next corner':'Widen new side';
    narrow.setAttribute('aria-label',narrow.title);widen.setAttribute('aria-label',widen.title);
    narrow.disabled=where<=0;widen.disabled=where>=lines.length-1;
    const spare=new Set(marks.keys()),q=residents(spare);
    const found=panel.value?plan.review(spare,panel.value as BarrierId,species?{id:species,count:adults}:undefined):
      'No suitable fence is available for the current residents.';
    check=typeof found==='string'?undefined:found;
    sketch.home=check?.kept??home;
    sketch.other!.gate=check?.extra.gate??-1;
    views=(check?[...check.oldRoom.views,...check.newRoom.views]:initial.views).map(q=>q.tile);
    const keep=home.tiles.length-marks.size;
    fill(meters,meter(home.name,keep,check?.oldRoom,true),meter(check?.extra.name??'New exhibit',marks.size,check?.newRoom));
    const issues:string[]=[];
    if(check){
      if(!choices.length&&!check.extra.intended)issues.push('No available group fits this space with the current walls and water.');
      if(q){
        const advice=check.newRoom.care.get(q.id)?.parts.filter(p=>p.advice).sort((a,b)=>a.score-b.score)[0];
        if(advice?.advice)issues.push(advice.advice);
      }
      if(keep<plan.need)issues.push('The adult group needs more room.');
      if(!check.oldRoom.views.length||!check.newRoom.views.length)issues.push('Give both sides a view from a connected path.');
      if(home.tank&&(!hasFilter(s,check.kept)||!hasFilter(s,check.extra)))issues.push('Check the filter range for both tanks.');
      if(check.oldRoom.lowest!==undefined&&initial.lowest!==undefined&&check.oldRoom.lowest<initial.lowest){
        const advice=[...check.oldRoom.care.values()].flatMap(f=>f.parts).filter(p=>p.advice).sort((a,b)=>a.score-b.score)[0];
        issues.push(advice?.advice??'Care would decline.');
      }
    }
    note.textContent=typeof found==='string'?found:issues.join(' ')||
      (q?'Your group plan will be saved. Adopt when the new home is ready.':
      'Animals stay together on the green side. The amber side keeps its terrain, plants and furnishings.');
    note.classList.toggle('warn',!!issues.length||!check);
    price.textContent=check?plural(check.parts.fence.length,'new panel')+' · '+(s.state.freeBuild?'Unlimited funds':money(check.cost)):'Divide '+home.name;
    area.textContent=plural(home.tiles.length,'tile')+' in total';
    tip.textContent=ideas.length?'Choose a side or draw your own outline. Scroll to zoom.':'Draw on spare land. Keep the occupied tiles together.';
    apply.disabled=!check;map.draw();
  }
  const container=h('div',{class:'pz-body ws-main dv-main'},
    h('div',{class:'pz-view'},map.buttons,map.canvas,
      h('div',{class:'sz-legend'},h('span',null,'Divider'),h('span',null,'Gate'),h('span',null,'Protected'),
        h('span',{class:'dv-new'},'New side'),h('span',null,'Guest view')),tip),
    h('div',{class:'pz-right'},h('b',null,'Divide exhibit'),
      cuts.length>0&&h('div',{class:'pz-tabs sz-tools dv-cuts'},cuts),
      advances,h('div',{class:'pz-tabs sz-tools'},brush,erase,previous,next,clear),
      h('div',{class:'sz-pick'},'Plan new residents',h('div',{class:'dv-group'},group,number)),
      h('label',{class:'sz-pick'},'Divider material',panel),meters,note));
  paint(true);update();
  return [container,h('div',{class:'pz-footer'},h('div',null,price,area),
    btn('Back to resize',back),btn('Cancel',close),apply)];
}
