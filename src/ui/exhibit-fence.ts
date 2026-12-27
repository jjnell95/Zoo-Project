import { homeSpecies } from '../sim/coastal.ts';
import type { BarrierId, ModelResident, Rot } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { colorIndex } from '../core/animal-colors.ts';
import { BARRIERS, SPECIES } from '../content/index.ts';
import { turnPoint, turnPrint, printCost } from '../sim/blueprint.ts';
import { draftSections, liveFence, paintedFence, fenceStats, tankBackdrop, type FenceOrder, type Materials, type Section } from '../sim/exhibit-fence.ts';
import { sectionPattern, type SectionPattern } from '../sim/fence-sections.ts';
import { habitatPrint, type Enclosure } from '../sim/habitat-print.ts';
import { sharedFences } from '../sim/habitats.ts';
import type { App } from './app.ts';
import { api } from './simapi.ts';
import { fill, h } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { icon } from './icons.ts';
import { modelTable } from './model-table.ts';
import { fenceBrush } from './fence-brush.ts';
import { plural, money } from './text.ts';

interface Table {
  base:Blueprint;
  sections:Section[];
  options:readonly BarrierId[];
  start:Materials;
  residents:(rot:Rot)=>boolean|ModelResident[];
  order?:(current:Materials)=>FenceOrder;
}
const percent=(n:number)=>Math.round(n*100)+'%';

export function sketchFence(app:App,source:Enclosure,turn:Rot,flip:boolean,animals:boolean,done:(pattern?:SectionPattern)=>void){
  const s=app.sim(),auto=habitatPrint(s,{...source,sections:undefined}),plan=habitatPrint(s,source);
  if(!auto||!plan)return h('div',null,'Choose an enclosure first.',btn('Back',()=>done()));
  const options=sharedFences(s,homeSpecies(source.species,!source.shore),source.neighbors?.map(id=>homeSpecies(id,!source.shore))).map(b=>b.id);
  const base=auto.print;
  return editor(app,{base,sections:draftSections(base,options),options,start:new Map(plan.print.fence),
    residents:()=>animals},turn,flip,materials=>done(materials?sectionPattern(base,auto.frame,materials):undefined));
}

export function editFence(app:App,id:number,close:()=>void){
  const s=app.sim(),e=s.d.byId.exhibit(id);
  if(!e)return h('p',null,'This exhibit is no longer here.');
  const scene=liveFence(s,e);
  if(typeof scene==='string')return h('p',null,scene);
  const {print,area,sections,options,order}=scene,herd=s.d.animalsIn(e.id);
  const residents=(turn:Rot):ModelResident[]=>herd.map(a=>{
    const [x,z]=turnPoint(print,turn,false,a.x-area.x,a.y-area.y);
    return {id:a.species,x,z,swimHeight:a.z,male:a.sex==='m',young:!api.isAdult(s,a),color:colorIndex(a),angle:-a.heading-turn*Math.PI/2};
  });
  return editor(app,{base:print,start:new Map(print.fence),sections,options,residents,order},0,false,close);
}

function editor(app:App,t:Table,turn:Rot,flip:boolean,done:(current?:Materials)=>void){
  const s=app.sim(),{base,sections,options,residents,order}=t;
  if(!options.length||!sections.length)return h('div',null,
    h('p',null,'No new fence is available for all of these animals.'),btn('Back',()=>done()));
  if(options.length===1&&sections.every(q=>t.start.get(q.edge)===options[0]))return h('div',null,
    h('p',null,BARRIERS[options[0]].name+' is the only suitable fence available. This exhibit already uses it.'),btn('Back',()=>done()));
  const tank=!!BARRIERS[options[0]].tank,initial=new Map(base.fence);
  let current=new Map(t.start),preview=paintedFence(base,current),warning='';
  let selected:Section|undefined;
  const history:Materials[]=[],ahead:Materials[]=[];
  const modes=['Panel','Straight run','Restore'] as const;
  let mode:typeof modes[number]='Panel';
  const favorite=(options.includes('reinforced_glass')?'reinforced_glass':options.includes('glass_wall')?'glass_wall':
    options.slice().sort((a,b)=>BARRIERS[b].view-BARRIERS[a].view)[0]);
  let brush:BarrierId=sections.some(q=>current.get(q.edge)!==favorite)?favorite:
    options.slice().sort((a,b)=>BARRIERS[a].expose-BARRIERS[b].expose)[0];
  // Keep the selected tool, a solid back, and the two most common
  // materials together at the top even on a narrow screen.
  const count=(id:BarrierId)=>sections.filter(q=>current.get(q.edge)===id).length;
  const palette=new Set([brush,...(['rock_bluff','glass_wall'] as const).filter(id=>options.includes(id)),
    ...options.slice().sort((a,b)=>count(b)-count(a))]);
  const image=h('img',{alt:'Exhibit fence preview',draggable:false});
  const note=h('div',{class:'pz-hint ef-tip',role:'status'}),readout=h('span',{class:'ef-inspect','aria-live':'polite'});
  const total=h('b'),cost=h('span'),metrics=h('div',{class:'ef-metrics','aria-live':'polite'});
  const material=()=>mode==='Restore'?undefined:brush;
  const map=fenceBrush({print:base,sections,material,apply,straight:()=>mode==='Straight run',inspect});
  const rotate=(k:number)=>{turn=(4+turn+k)%4 as Rot;table.draw();};
  const dots=iconBtn('grid','Show fence markers',()=>{
    const on=dots.getAttribute('aria-pressed')!=='true';
    dots.setAttribute('aria-pressed',String(on));map.marks(on);
  });
  dots.setAttribute('aria-pressed','true');
  const table=modelTable(image,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Turn fence left',()=>rotate(-1)),dots,readout,
    iconBtn('turnRight','Turn fence right',()=>rotate(1))),
    (light,large)=>app.game.view.design(turnPrint(preview,turn,flip),large?1080:840,undefined,residents(turn),light,
      projection=>map.set(current,projection,turn,flip)));
  table.el.classList.add('ha-table');image.after(map.canvas);

  function inspect(q?:Section){
    selected=q;
    const name=q&&current.get(q.edge);
    readout.textContent=q&&name?(q.gate?'Gate · ':'')+BARRIERS[name].name+(q.shared?' · '+q.shared:''):'Tap or drag';
    readout.title=readout.textContent;
  }
  function tip(words:string,warn=false){
    note.textContent=words;note.classList.toggle('warn',warn);
  }
  const undo=iconBtn('undo','Undo fence stroke',()=>step(history,ahead));
  const redo=iconBtn('redo','Redo fence stroke',()=>step(ahead,history));
  const restore=btn(tank?(order?'Reset walls':'Automatic walls'):order?'Reset fence':'Automatic fence',()=>commit(new Map(initial)));
  function step(from:Materials[],to:Materials[]){
    if(!from.length)return;
    to.push(current);current=from.pop()!;refresh();
  }
  function commit(next:Materials){
    if(sections.every(q=>next.get(q.edge)===current.get(q.edge))){
      tip('These sections already have that fence.');return;
    }
    history.push(current);ahead.length=0;
    current=next;refresh();app.sfx('fence');
  }
  function apply(list:Section[]){
    const id=material(),blocked=id&&list.find(q=>!q.allowed.includes(id));
    if(blocked?.bank){tip('Water meets land here. Use a solid retaining wall.',true);return;}
    if(blocked&&blocked.shared){
      tip(blocked.shared+' shares this wall. Choose a fence suitable for both sides.',true);return;
    }
    if(blocked){tip('That panel needs a different barrier.',true);return;}
    const next=new Map(current);
    for(const q of list)next.set(q.edge,id??initial.get(q.edge)!);
    commit(next);
  }
  const bank=sections.filter(q=>q.bank);
  const bankMenu=h('select',{'aria-label':'Retaining wall'},
    h('option',{value:''},'Choose a material'),
    bank[0]?.allowed.filter(id=>bank.every(q=>q.allowed.includes(id))).map(id=>h('option',{value:id},BARRIERS[id].name)));
  bankMenu.onchange=()=>{
    const id=bankMenu.value as BarrierId;
    if(!id)return;
    const next=new Map(current);
    for(const q of bank)next.set(q.edge,id);
    commit(next);bankMenu.value='';
  };
  const sides=[sections.filter(q=>q.path),sections.filter(q=>!q.path&&!q.shared),sections.filter(q=>!q.bank)];
  const fills=['By paths','Backs',bank.length?'Except banks':'All panels'].map((label,i)=>{
    const group=sides[i],b=btn(label,()=>apply(group),{title:[
      'Apply to every panel beside a path','Apply away from paths, leaving shared walls alone','Apply to the whole perimeter'][i]});
    b.disabled=!group.length;
    return b;
  });
  const colors=tank?[...options]:[...palette];
  const cards=colors.map(id=>{
    const b=BARRIERS[id],label=b.name;
    return h('button',{class:'sample-tile','aria-label':label,
      title:label+' · '+money(b.cost)+' per panel · '+b.blurb,onclick:()=>{
        brush=id;if(mode==='Restore')mode='Panel';updateTools();
      }},h('span',{class:'sample-sketch'},app.portrait('barrier',id)),h('span',{class:'sample-name'},label));
  });
  const tools=modes.map(v=>btn(v,()=>{mode=v;updateTools();}));
  const shelf=h('div',{class:'ha-shelf ef-shelf'+(tank&&colors.length===7?' ef-pair':'')},cards);
  const applyButton=btn(tank?(order?'Apply walls':'Use walls'):order?'Apply fence':'Use fence',()=>{
    if(order){
      const cmd=order(current);
      const result=app.run(cmd,'fence');
      if(!result.ok){tip(result.reason??'Check this fence.',true);return;}
      app.toast('Updated '+plural(cmd.edges.length,tank?'wall panel':'fence panel')+'.','good');
    }
    done(current);
  },{kind:'main',icon:'check'});

  function updateTools(){
    cards.forEach((v,i)=>v.setAttribute('aria-pressed',String(colors[i]===material())));
    tools.forEach((v,i)=>v.setAttribute('aria-pressed',String(modes[i]===mode)));
    const def=BARRIERS[brush];
    tip(mode==='Restore'?(order?'Tap a panel to restore the current fence.':'Tap a panel to follow the automatic fence again.'):
      def.name+' · '+money(def.cost)+' per panel · '+def.height+' m · '+percent(def.view)+' view · '+percent(1-def.expose)+' privacy');
    if(warning)tip(warning,true);
    map.draw();
  }
  function refresh(){
    undo.disabled=!history.length;redo.disabled=!ahead.length;
    const saved=sections.filter(q=>current.get(q.edge)!==initial.get(q.edge)).length;
    restore.disabled=!saved;
    total.textContent=saved?(order?plural(saved,'panel')+' changed':plural(saved,'custom panel')):order?'No changes':tank?'Automatic walls':'Automatic fence';
    warning='';
    preview=paintedFence(base,current);
    if(order){
      const check=saved?s.preview(order(current)):null;
      applyButton.disabled=!check?.ok;
      cost.textContent=s.state.freeBuild?'Unlimited funds':money(check?.cost??0)+' / '+money(s.state.money);
      if(check&&!check.ok)warning=check.reason??'Check your fence.';
    }else cost.textContent=s.state.freeBuild?'Unlimited funds':'Habitat up to '+money(printCost(preview));
    const stats=fenceStats(sections,current);
    const stat=(name:string,value:string,help:string)=>h('div',{title:help},h('span',null,name),h('b',null,value));
    fill(metrics,stat('Path view',stats.paths?stats.view+'%':'—','Average visibility through panels beside paths'),
      stat('Viewing panels',stats.paths?stats.open+' / '+stats.paths:'No path','Panels beside paths with at least 55% visibility'),
      stat('Privacy',stats.privacy+'%','Average screening from crowds across the whole fence'));
    if(tank&&!warning&&stats.paths&&!stats.open)warning='All path windows are blocked. Choose glass and By paths to open the view.';
    metrics.classList.toggle('ef-blocked',!!stats.paths&&!stats.open);
    for(const {button,pattern} of presets){
      button.setAttribute('aria-pressed',String(sections.every(q=>q.shared||pattern.get(q.edge)===current.get(q.edge))));
    }
    inspect(selected);updateTools();table.draw();
  }
  const key=(name:string,color:string)=>h('span',null,h('i',{style:'background:'+color}),name);
  const styles=[['reef_wall','Reef'],['basalt_wall','Kelp'],['root_wall','Mangroves'],['glacier_wall','Ice']] as const;
  const presets=styles.filter(([id])=>tank&&options.includes(id)).flatMap(([id,name])=>{
    const pattern=tankBackdrop(base,sections,initial,id);
    if(!sections.some(q=>!q.shared&&pattern.get(q.edge)===id))return [];
    const windows=sides[0].length?'along the paths':'on the available front or side walls';
    const button=btn(name,()=>commit(tankBackdrop(base,sections,current,id)),
      {title:'Use '+BARRIERS[id].name+' with clear windows '+windows+'. Keep shared walls.'});
    return [{pattern,button}];
  });
  const backdrop=presets.length>0&&h('div',{class:'ef-presets',role:'group','aria-label':'Window and backdrop presets'},
    h('b',null,sides[0].length?'Path windows':'Front windows'),presets.map(q=>q.button));
  const view=h('div',{class:'pz-view'},table.el,
    h('div',{class:'ef-key'},key(tank?'Window':'Path side','#65e9f5'),tank&&key('Blocked path view','#ff8158'),key('Other','#fff9d9'),
      sections.some(q=>q.gate)&&key('Gate','#ffbf39'),sections.some(q=>q.shared)&&key('Shared','#e2c5f1')),
    backdrop,bank.length>0&&h('label',{class:'rw-bank'},plural(bank.length,'retaining panel'),bankMenu),
    h('div',{class:'ha-history'},undo,redo,restore));
  const side=h('div',{class:'pz-right'},h('h3',null,icon('wall'),tank?'Aquarium panels':'Fence sections'),
    h('div',{class:'pz-tabs',role:'group','aria-label':'Fence brushes'},tools),
    shelf,note,h('div',{class:'ef-fill',role:'group','aria-label':'Paint a group of panels'},fills),
    metrics);
  const footer=h('div',{class:'pz-footer'},h('div',null,total,cost),btn('Cancel',()=>done()),applyButton);
  refresh();
  return [h('div',{class:'pz-body ha-body ef-body'+(tank?' ef-tank':'')},view,side),footer];
}
