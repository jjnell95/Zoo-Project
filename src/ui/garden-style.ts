import { PROPS } from '../content/index.ts';
import { colorIndex } from '../core/animal-colors.ts';
import { mixedForm, plantedForm } from '../core/plant-forms.ts';
import { hash2 } from '../core/rng.ts';
import { LEVEL_H, type Command, type ModelResident, type Prop, type PropId, type Rot } from '../core/types.ts';
import { exhibitScene, printPlant, tileAt, turnPoint, turnPrint } from '../sim/blueprint.ts';
import { changesPlant, inUse, matchingPlants, type Pose, type Reach } from '../sim/garden-style.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { exhibitMap } from './exhibit-map.ts';
import { modelTable } from './model-table.ts';
import { btn, iconBtn } from './parts.ts';
import { letterCode } from './shortcuts.ts';
import { plantForms } from './plant-forms.ts';
import { api } from './simapi.ts';
import { plural } from './text.ts';

const spread:Record<Reach,string>={one:'One',tile:'Tile',patch:'Patch',all:'All'};
const tau=2*Math.PI;
type Stroke={id:number;prior:Prop;after:Prop}[];

/** Stage edits on copies. A marker follows the exact quarter tile, even
 * when the view is turned. Each stroke affects just one plant variety. */
export function gardenEditor(app:App,id:number,close:()=>void,kind?:PropId,saved?:()=>void){
  const s=app.sim(),e=s.d.byId.exhibit(id);
  if(!e?.tiles.length)return h('p',null,'This exhibit is no longer here.');
  const scene=exhibitScene(s,e);
  if(typeof scene==='string')return h('p',null,scene);
  const {area,print,plants}=scene,w=s.state.world,herd=s.d.animalsIn(id);
  const here=plants.filter(p=>s.d.exhibitAt[tileAt(w,p)]===id);
  if(!here.length)return h('p',null,'Plant some scenery in the exhibit first.');
  const originals=new Map(here.map(p=>[p.id,p]));
  const byKind=new Map<PropId,Prop[]>(),bySite=new Map<number,Prop[]>();
  const local=(p:Prop)=>tileAt(print,{x:p.x-area.x,y:p.y-area.y});
  for(const p of here){
    if(!byKind.has(p.def))byKind.set(p.def,[]);
    byKind.get(p.def)!.push(p);
    const t=local(p);
    if(!bySite.has(t))bySite.set(t,[]);
    bySite.get(t)!.push(p);
  }
  const edits=new Map<number,Prop>(),past:Stroke[]=[],future:Stroke[]=[];
  const current=(p:Prop)=>edits.get(p.id)??p;
  let chosen=kind&&byKind.has(kind)?byKind.get(kind)![0]:here[0];
  let turn:Rot=0,scope:Reach='one',before=false,lines=false,closeUp=false,seed=0;
  let group:Prop[]=[],usable:Prop[]=[],lit=new Set<number>(),forms:ReturnType<typeof plantForms>|undefined;
  const marker=exhibitMap({
    accepts:t=>bySite.has(t),selected:()=>[...lit],
    place(t){
      const list=bySite.get(t);
      if(list)pick(list[(list.indexOf(chosen)+1)%list.length]);
    },
    pointer:()=>{
      const x=chosen.x-area.x,y=chosen.y-area.y;
      const ground=(print.rise?.[Math.floor(x)+Math.floor(y)*(print.w+1)]??0)*LEVEL_H;
      return {x,y,height:ground+(closeUp?PROPS[chosen.def].height*current(chosen).scale:Math.min(.26,PROPS[chosen.def].height*.44))};
    },hover:t=>({tiles:[t]}),
    tint:t=>bySite.get(t)?.some(p=>p.def===chosen.def)?'#faff9694':'#25816021'
  });
  marker.canvas.setAttribute('aria-label','Choose a planted tile');
  marker.grid(lines);
  const image=h('img',{alt:'Exhibit with the proposed planting changes',draggable:false});
  const spin=(n:number)=>{turn=(turn+4+n)%4 as Rot;table.draw();};
  const compare=btn('Before',()=>{before=!before;draw();});
  const grid=btn('Grid',()=>{lines=!lines;marker.grid(lines);grid.setAttribute('aria-pressed',String(lines));});
  const detail=btn('Close-up',()=>{
    closeUp=!closeUp;detail.setAttribute('aria-pressed',String(closeUp));draw();
  },{title:'Follow this plant up close'});
  detail.setAttribute('aria-pressed','false');grid.setAttribute('aria-pressed','false');
  const table=modelTable(image,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Turn exhibit left',()=>spin(-1)),compare,detail,grid,
    iconBtn('turnRight','Turn exhibit right',()=>spin(1))),(light,large)=>{
    const model=before?print:{...print,plants:print.plants.map((q,i)=>{
      const changed=edits.get(plants[i].id);
      return changed?printPlant(changed,area):q;
    })};
    const poses:ModelResident[]=herd.map(a=>{
      const [x,z]=turnPoint(print,turn,false,a.x-area.x,a.y-area.y);
      return {x,z,id:a.species,swimHeight:a.z,male:a.sex==='m',young:!api.isAdult(s,a),
        color:colorIndex(a),angle:-a.heading-turn*Math.PI/2};
    });
    return app.game.view.design(turnPrint(model,turn),large?1080:800,undefined,poses,light,
      projection=>marker.set({layout:{print},turn,flip:false,projection}),{index:plants.indexOf(chosen),close:closeUp});
  });
  table.el.classList.add('ha-table');image.after(marker.canvas);
  function draw(){
    compare.disabled=!edits.size;
    compare.setAttribute('aria-pressed',String(before));
    compare.querySelector('span')!.textContent=before?'After':'Before';
    image.alt=before?'Current exhibit':'Exhibit with the proposed planting changes';
    marker.draw();table.draw();
  }
  const order=():Command=>({type:'stylePlants',exhibit:id,items:[...edits.values()].map(p=>{
    const q=originals.get(p.id)!;
    return {def:p.def,x:p.x,y:p.y,...(q.rot===p.rot?{}:{rot:p.rot}),
      ...(q.scale===p.scale?{}:{scale:p.scale}),...(q.form===p.form?{}:{form:p.form})};
  })});
  function apply(stroke:Stroke,forward:boolean){
    for(const {id,prior,after} of stroke){
      const p=forward?after:prior;
      if(changesPlant(originals.get(id)!,p))edits.set(id,p);else edits.delete(id);
    }
    before=false;show();
  }
  function change(make:(p:Prop)=>Pose){
    const stroke:Stroke=[];
    for(const item of usable){
      const prior=current(item),after={...prior,...make(prior)};
      if(changesPlant(prior,after))stroke.push({id:item.id,prior,after});
    }
    if(!stroke.length){before=false;show();return;}
    past.push(stroke);future.length=0;apply(stroke,true);
  }
  const undo=iconBtn('undo','Undo change',()=>{
    const last=past.pop();if(last){future.push(last);apply(last,false);}
  });
  const redo=iconBtn('redo','Redo change',()=>{
    const next=future.pop();if(next){past.push(next);apply(next,true);}
  });
  const reset=btn('Restore selected',()=>change(p=>{
    const q=originals.get(p.id)!;
    return {rot:q.rot,scale:q.scale,form:plantedForm(q,PROPS[q.def].kind)};
  }));
  const kinds=[...byKind.keys()].sort((a,b)=>PROPS[a].name.localeCompare(PROPS[b].name));
  const menu=h('select',{'aria-label':'Planted scenery'},kinds.map(id=>
    h('option',{value:id},PROPS[id].name+' × '+byKind.get(id)!.length)));
  menu.onchange=()=>pick(byKind.get(menu.value as PropId)![0]);
  function pick(p:Prop){
    if(chosen.def!==p.def)scope='one';
    chosen=p;before=false;show();
  }
  function step(n:number){
    const list=byKind.get(chosen.def)!;
    pick(list[(list.indexOf(chosen)+n+list.length)%list.length]);
  }
  const previous=btn('Previous',()=>step(-1)),next=btn('Next',()=>step(1)),where=h('b');
  const counts=h('span'),summary=h('b'),number=h('b'),tip=h('small',{role:'status'}),formPanel=h('div');
  const radios=(Object.keys(spread) as Reach[]).map(reach=>btn(spread[reach],()=>{
    scope=reach;before=false;show();
  },{title:reach==='all'?'All of this kind in this exhibit':reach==='patch'?
    'Match this kind on touching tiles':reach==='tile'?'Match this kind on this tile':'Only the marked plant'}));
  const size=h('input',{type:'range',min:85,max:115,step:1,'aria-label':'Plant size'});
  const angle=h('input',{type:'range',min:0,max:359,step:1,'aria-label':'Plant angle'});
  const sizeText=h('b'),angleText=h('b'),turnBy=(sign:number)=>{
    change(p=>({rot:Math.round(((p.rot+sign*Math.PI/4+tau)%tau)*100)/100}));
  };
  size.oninput=()=>{sizeText.textContent=size.value+'%';};
  size.onchange=()=>change(()=>({scale:size.valueAsNumber/100}));
  angle.oninput=()=>{angleText.textContent=angle.value+'°';};
  angle.onchange=()=>change(()=>({rot:Math.round(angle.valueAsNumber*tau/3.6)/100}));
  const vary=(prop:'rot'|'scale')=>{
    seed++;
    change(p=>{
      const n=hash2(p.id,prop==='rot'?8:7,s.state.seed+seed);
      return prop==='rot'?{rot:Math.floor(n*629)/100}:{scale:(85+Math.floor(n*31))/100};
    });
  };
  const pose=h('div',{class:'gs-pose'},
    h('label',null,'Size',size,sizeText),btn('Vary size',()=>vary('scale')),
    h('label',null,'Angle',angle,angleText),btn('Vary angle',()=>vary('rot')),
    h('div',{class:'gs-actions'},
      btn('Turn left',()=>turnBy(1),{icon:'turnLeft',title:'Turn 45° left'}),
      btn('Turn right',()=>turnBy(-1),{icon:'turnRight',title:'Turn 45° right'})));
  const box=h('fieldset',{class:'gs-options'},formPanel,pose);
  const save=btn('Apply changes',()=>{
    if(!edits.size)return;
    const out=app.run(order(),'place');
    if(out.ok){
      close();saved?.();app.toast('Updated '+plural(edits.size,'plant')+' in '+e!.name+'.','good');
    }else tip.textContent=out.reason??'Check the planting.';
  },{icon:'tree',kind:'main'});
  function show(){
    const def=chosen.def,list=byKind.get(def)!;
    menu.value=def;
    where.textContent=(list.indexOf(chosen)+1)+' / '+list.length;
    previous.disabled=next.disabled=list.length<2;
    const targets=(reach:Reach)=>matchingPlants(s,chosen,reach).filter(p=>originals.has(p.id));
    group=targets(scope);
    usable=group.filter(p=>!inUse(herd,p));
    box.disabled=!usable.length;
    lit=new Set(group.map(local));
    radios.forEach((b,i)=>{
      const reach=(Object.keys(spread) as Reach[])[i];
      b.setAttribute('aria-pressed',String(reach===scope));
      const n=reach===scope?group.length:targets(reach).length;
      b.querySelector('span')!.textContent=spread[reach]+(reach==='one'?'':' · '+n);
    });
    if(forms?.id!==def){
      forms=plantForms(app,def,form=>{
        if(form===undefined)seed++;
        change(p=>({form:form??mixedForm(p.id,s.state.seed+seed)}));
      });
      fill(formPanel,forms.el);
    }
    const poses=(usable.length?usable:group).map(current);
    const match=<K,>(value:(p:Prop)=>K)=>{
      const first=value(poses[0]);
      return poses.every(p=>value(p)===first)?first:undefined;
    };
    const growth=(p:Prop)=>plantedForm(p,PROPS[def].kind);
    forms.select(match(growth));pose.hidden=def==='clipped_hedge';
    const degrees=(p:Prop)=>Math.round(p.rot*360/tau)%360,percent=(p:Prop)=>Math.round(p.scale*100);
    size.value=String(percent(poses[0]));angle.value=String(degrees(poses[0]));
    sizeText.textContent=match(percent)===undefined?'Mixed':size.value+'%';
    angleText.textContent=match(degrees)===undefined?'Mixed':angle.value+'°';
    summary.textContent=PROPS[def].name+' · '+plural(usable.length,'selected plant');
    const busy=group.length-usable.length;
    tip.textContent=!usable.length?inUse(herd,chosen):busy?plural(busy,'plant')+' in use by animals will stay as planted.':
      scope==='one'?'Click a planted tile. Click again to select a different plant on it.':
      scope==='tile'?'Only matching plants on this tile will change.':
      scope==='patch'?'The patch follows this plant across touching tiles.':
      'Change every '+PROPS[def].name.toLowerCase()+' in this exhibit.';
    const proposal=edits.size?s.preview(order()):undefined;
    if(proposal&&!proposal.ok)tip.textContent=proposal.reason??'Check the planting.';
    tip.classList.toggle('warn',!!busy||!!proposal&&!proposal.ok);
    save.disabled=!proposal?.ok;
    number.textContent=plural(edits.size,'change')+' · Free';
    counts.textContent='All plants stay in place.';
    reset.disabled=!usable.some(p=>edits.has(p.id));
    undo.disabled=!past.length;redo.disabled=!future.length;
    draw();
  }
  const actions=h('div',{class:'ha-history'},undo,redo,reset);
  const side=h('div',{class:'pz-right gs-right'},
    h('h3',null,e.name),menu,h('div',{class:'gs-step'},previous,where,next),
    h('div',{class:'gs-reach',role:'group','aria-label':'Which plants to edit'},radios),
    h('div',{class:'gs-summary'},summary,tip),box);
  const body=h('div',{class:'pz-body ha-body gs-body'},h('div',{class:'pz-view'},table.el,actions),side);
  const footer=h('div',{class:'pz-footer sk-footer'},h('div',null,number,counts),btn('Cancel',close),save);
  body.addEventListener('keydown',ev=>{
    if(!ev.altKey&&(ev.ctrlKey||ev.metaKey)){
      const code=letterCode(ev);
      if(code==='KeyZ'&&!ev.shiftKey)undo.click();
      else if(code==='KeyY'||code==='KeyZ'&&ev.shiftKey)redo.click();
      else return;
      ev.preventDefault();ev.stopPropagation();
    }
  });
  show();
  return [body,footer];
}
