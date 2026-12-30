import { shelf } from './planting.ts';
import { PROPS, SPECIES } from '../content/index.ts';
import type { ModelResident, PropId, Rot } from '../core/types.ts';
import { colorIndex } from '../core/animal-colors.ts';
import { takeArea, turnPoint, turnPrint } from '../sim/blueprint.ts';
import { exhibitGarden, KEEP_OPEN, PLANT_HERE, type Garden } from '../sim/exhibit-garden.ts';
import { OPENINGS } from '../sim/plant-beds.ts';
import { tileOf } from '../sim/derive.ts';
import type { App } from './app.ts';
import { fill, h } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { markOf } from './exhibit-plan.ts';
import { terrainBoard } from './terrain-board.ts';
import { drawingTools } from './drawing-tools.ts';
import { modelTable } from './model-table.ts';
import { api } from './simapi.ts';
import { money, plural } from './text.ts';

export function plantExhibit(app:App,id:number,close:()=>void){
  const s=app.sim(),e=s.d.byId.exhibit(id);
  if(!e||!e.tiles.length)return h('p',null,'This exhibit is no longer here.');
  const bed=exhibitGarden(s,e);
  const {x,y,w,h:depth,drawing:d,base,herd,index,free,food}=bed;
  const taken=takeArea(s,{x,y,w,h:depth,exhibit:id},'exhibit');
  const print=typeof taken==='string'?null:taken.print;
  const options:Garden={seed:0};
  let plan=bed.design(),model=!!print,before=false,turn:Rot=0,ink=KEEP_OPEN,radius=0;
  const count=h('b'),charge=h('span'),note=h('small',{class:'hp-brush-note',role:'status'});
  const changes=h('div',{class:'eg-changes'}),mix=h('div',{class:'eg-goals garden-mix'});
  const image=h('img',{alt:'Proposed planting',draggable:false});
  const stage=h('div',{class:'eg-stage'});
  const rotate=(dir:number)=>{turn=(turn+dir+4)%4 as Rot;table.draw();};
  const compare=btn('Before',()=>{before=!before;update();},{title:'Compare with the existing exhibit'});
  const table=modelTable(image,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Turn exhibit left',()=>rotate(-1)),compare,
    btn('Paint beds',()=>toggle(false),{icon:'brush'}),
    iconBtn('turnRight','Turn exhibit right',()=>rotate(1))),(light,large)=>{
    if(!print||!model)return '';
    const plants=before?print.plants:print.plants.concat(plan.plants.map(p=>({...p,x:p.x-x,y:p.y-y})));
    const preview=turnPrint({...print,plants},turn);
    const poses:ModelResident[]=herd.map(a=>{
      const [u,v]=turnPoint(print,turn,false,a.x-x,a.y-y);
      return {x:u,z:v,id:a.species,swimHeight:a.z,male:a.sex==='m',young:!api.isAdult(s,a),color:colorIndex(a),
        angle:-a.heading-turn*Math.PI/2};
    });
    return app.game.view.design(preview,large?960:640,undefined,poses,light);
  });

  const pixels=Math.min(72,Math.max(1,Math.floor(1800/Math.max(w,depth))));
  const canvas=h('canvas',{width:w*pixels,height:depth*pixels,tabindex:0,'aria-label':'Exhibit planting grid',
    'aria-description':'Drag to mark an area. Use arrow keys and Space to mark a tile.'});
  const original={plants:e.tiles.flatMap(t=>s.d.propsAt.get(t)??[]),
    stands:s.state.buildings.filter(b=>s.d.exhibitAt[tileOf(s.state.world,b)]===id)};
  const ground={...d,tiles:new Uint8Array(base.length)};
  const markers={animals:herd,food:e.foodAt>=0&&s.d.exhibitAt[e.foodAt]===id?index(e.foodAt):undefined,
    protected:(i:number)=>!free[i]};
  const tools=drawingTools(canvas,d,()=>({radius,value:ink}),refresh,draw,free);
  const undo=iconBtn('undo','Undo planting stroke',tools.undo);
  const redo=iconBtn('redo','Redo planting stroke',tools.redo);
  const pens=['Automatic','Keep open','Plant here'].map((label,i)=>btn(label,()=>{ink=i;draw();}));
  const sizes=[1,3,5].map((n,i)=>btn(n+' × '+n,()=>{radius=i;draw();}));
  const blank=btn('Clear beds',()=>{
    ink=PLANT_HERE;tools.commit(()=>{d.tiles=free.map(q=>q?KEEP_OPEN:0);});
  },{title:'Leave the whole exhibit open, then paint where to add plants'});
  const reset=btn('Reset map',()=>tools.commit(()=>d.tiles.fill(0)));
  const map=h('div',{class:'pz-view'},
    h('div',{class:'sk-buttons'},pens,undo,redo),h('div',{class:'sk-board'},canvas),
    h('div',{class:'sk-buttons'},sizes,blank,reset),
    h('small',{class:'garden-key'},h('span',null,'New plants'),h('span',null,'Plant first'),h('span',null,'Keep open'),'Stripes mark protected tiles.'));
  function draw(){
    if(model)return;
    pens.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===ink)));
    sizes.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===radius)));
    undo.disabled=!tools.canUndo;redo.disabled=!tools.canRedo;reset.disabled=!d.tiles.some(Boolean);
    terrainBoard(canvas,ground,base,original,{x,y},tools.tip,radius,markers);
    const c=canvas.getContext('2d')!;
    c.setTransform(pixels,0,0,pixels,0,0);
    for(let i=0;i<d.tiles.length;i++){
      if(!d.tiles[i])continue;
      const keep=d.tiles[i]===KEEP_OPEN;
      c.fillStyle=keep?'#386ba167':'#a2ed7444';c.strokeStyle=keep?'#b4e6ff':'#b5ff8b';
      c.fillRect(i%w,Math.floor(i/w),1,1);
      c.lineWidth=.052;c.strokeRect(i%w+.038,Math.floor(i/w)+.038,.924,.924);
    }
    for(const p of plan.plants){
      if(d.tiles[index(tileOf(s.state.world,p))]===KEEP_OPEN)continue;
      const r=PROPS[p.def].size===2?.28:.168;
      c.beginPath();c.arc(p.x-x,p.y-y,r,0,Math.PI*2);
      c.lineWidth=.074;c.strokeStyle='#124b34';c.stroke();c.fillStyle='#ffdf65';c.fill();
      c.fillStyle='#2a6243';c.beginPath();c.ellipse(p.x-x,p.y-y,r*.36,r*.71,.71,0,Math.PI*2);c.fill();
    }
  }

  const style=h('select',{'aria-label':'Planting pattern'},
    h('option',{value:'drifts'},'Natural drifts'),h('option',{value:'islands'},'Islands'),
    h('option',{value:'backdrop'},'Backdrop'),h('option',{value:'low'},'Low cover'),
    h('option',{value:'shore'},e.tank?'Tank edges':'Pond margins'),
    food.length>0&&h('option',{value:'forage'},'Foraging beds'));
  const saved=shelf();
  const plant=h('select',{'aria-label':'Plant selection'},h('option',{value:''},'Regional mix'),
    saved.length>0&&h('optgroup',{label:'Saved mixes'},saved.map((m,i)=>h('option',{value:'mix'+i},'Mix · '+m.name))),
    [...bed.choices].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>
      h('option',{value:p.id},p.name+(food.includes(p)?' · Foraging':''))));
  const lane=h('select',{'aria-label':'Open space'},['Narrow','Balanced','Wide'].map((name,i)=>
    h('option',{value:i,selected:i===1},name)));
  const reroll=btn('New layout',()=>{options.seed=1+(options.seed??0);refresh();},{icon:'redo'});
  const preview=btn('3D preview',()=>toggle(true),{icon:'eye'});
  const amount=h('input',{type:'range',min:1,max:Math.max(1,bed.capacity),'aria-label':'Number of new plants'});
  const value=h('b'),auto=btn('Auto',()=>{options.count=undefined;refresh();},{title:'Keep cover within the limits for every species'});
  const afford=btn('Fit budget',()=>{
    const fits=bed.affordable(options,plan.cmd.items.length);
    if(!fits){
      note.textContent='There is not enough money for the first plant in this mix. Try another plant.';
      return;
    }
    options.count=fits;refresh();
  });
  const use=btn('Add plants',()=>{
    if(!plan.ok)return;
    const result=app.run(plan.cmd,'place');
    if(result.ok){
      close();app.toast('Added '+plural(plan.plants.length,'plant')+' to '+e.name+'.','good');
    }else{note.textContent=result.reason??'Check the planting.';note.classList.add('warn');}
  },{icon:'tree',kind:'main'});
  function update(){
    if(model){
      compare.querySelector('span')!.textContent=before?'After':'Before';
      image.alt=before?'Existing planting':'Proposed planting';
      table.draw();
    }else draw();
  }
  function toggle(next:boolean){
    model=next;before=false;preview.hidden=next;
    fill(stage,model?table.el:map);update();
  }
  function refresh(live=false){
    if(live){use.disabled=true;draw();return;}
    before=false;
    plan=bed.design(options);
    const n=plan.cmd.items.length;
    auto.setAttribute('aria-pressed',String(options.count===undefined));
    value.textContent=options.count===undefined?plural(n,'plant'):'Up to '+options.count;
    amount.value=String(options.count??Math.max(1,n));
    count.textContent=plural(n,'new plant')+' · '+plural(plan.added.size,'kind');
    charge.textContent=s.state.freeBuild?'Unlimited funds':money(plan.cost)+' · '+money(s.state.money)+' available';
    const short=!plan.ok&&plan.cost>0&&plan.cost>s.state.money&&!s.state.freeBuild;
    afford.hidden=!short||!n;use.disabled=!plan.ok;
    const loss=plan.changes.some(c=>c.after<c.before-.004);
    const hint=loss?'Extra cover lowers suitability. Use Auto to limit planting.':
      options.style==='forage'?'The animals can visit these plants between meals.':
      'Existing plants stay. Paint beds to keep a clearing or choose where to plant first.';
    note.textContent=short?'Preview over budget. '+plan.reason:plan.reason||[plan.warning,loss||!options.mix?hint:'Follows the saved mix within the selected beds and clearings.'].filter(Boolean).join(' ');
    note.classList.toggle('warn',!!plan.warning||!!plan.reason||loss);
    fill(changes,plan.changes.map(({species:id,before,after,reason})=>h('div',{class:'eg-change',title:reason||SPECIES[id].name},
      app.portrait('species',id),h('b',null,SPECIES[id].name),
      h('span',{class:after<before-.004?'eg-down':after>before+.004?'eg-up':''},Math.round(before)+'% →'),markOf(after))));
    fill(mix,[...plan.added].sort((a,b)=>b[1]-a[1]).map(([id,n])=>h('button',{class:'eg-goal',
      title:'Plant only '+PROPS[id].name,onclick:()=>choose(id)},app.portrait('prop',id),
      h('span',null,PROPS[id].name),h('b',null,'×'+n))));
    update();
  }
  function choose(id?:PropId){
    plant.value=id??'';options.plant=id;options.mix=undefined;style.disabled=false;refresh();
  }
  style.onchange=()=>{
    options.style=style.value as Garden['style'];
    lane.disabled=style.value==='shore';
    for(const o of plant.options)o.disabled=!!o.value&&options.style==='forage'&&!food.some(p=>p.id===o.value);
    choose();
  };
  plant.onchange=()=>{
    if(!/^mix[0-9]+$/.test(plant.value)){choose(plant.value as PropId||undefined);return;}
    options.mix=saved[Number(plant.value.slice(3))];
    options.plant=undefined;
    style.value=options.style='drifts';style.disabled=true;lane.disabled=false;
    refresh();
  };
  lane.onchange=()=>{options.clearing=OPENINGS[lane.selectedIndex];refresh();};
  amount.oninput=()=>{options.count=amount.valueAsNumber;refresh();};
  const side=h('div',{class:'pz-right'},h('div',{class:'hp-brush-top'},h('b',null,e.name),print&&preview,reroll),
    h('div',{class:'garden-fields'},h('label',null,'Pattern',style),h('label',null,'Open space',lane)),
    h('label',{class:'garden-plant'},'Planting',plant),
    h('div',{class:'garden-amount'},value,amount,auto),note,
    plan.changes.length>0&&h('div',{class:'eg-sub'},h('b',null,herd.length?'Resident suitability':'Planned suitability'),'Now → After'),
    changes,mix);
  const footer=h('div',{class:'pz-footer sk-footer'},h('div',null,count,charge),
    original.plants.some(p=>!PROPS[p.def].relic)&&btn('Edit existing',()=>app.editPlants(id,undefined,close),
      {title:'Change the form, size and angle of planted scenery',icon:'tree'}),
    afford,btn('Cancel',close),use);
  toggle(model);refresh();
  return [h('div',{class:'pz-body sk-body hp-brush eg-body garden-body'},stage,side),footer];
}
