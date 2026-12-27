import { divingDuck, pondMenu } from '../core/waterfowl.ts';
import { penguin } from '../core/dive.ts';
import type { Blueprint } from '../core/blueprint.ts';
import type { ModelResident, Rot, SpeciesId } from '../core/types.ts';
import { SPECIES, TERRAIN, TERRAIN_IDS, waterDepth } from '../content/index.ts';
import { soundPrint, turnPrint } from '../sim/blueprint.ts';
import { designSpecies, pinniped } from '../sim/coastal.ts';
import { sharedTerrain } from '../sim/community.ts';
import { resizeDrawing } from '../sim/footprint.ts';
import { habitatPrint, type Enclosure } from '../sim/habitat-print.ts';
import { plannedCare } from '../sim/planned-care.ts';
import { WATER_SHAPES, POOL_BEDS, POOL_BANKS, newPool, poolStats, recommendedPool, shapePool, type Pool } from '../sim/pools.ts';
import type { App } from './app.ts';
import { fill, h } from './dom.ts';
import { exhibitMap } from './exhibit-map.ts';
import { markOf } from './exhibit-plan.ts';
import { modelTable } from './model-table.ts';
import { btn, iconBtn } from './parts.ts';
import { plural } from './text.ts';

interface Proposal {
  print:Blueprint;
  fixed?:Uint8Array;
  scores:{id:SpeciesId;score:number}[];
  hint?:string;
  reason?:string;
}
interface WaterEditor {
  frame:{x:number;y:number;w:number;h:number};
  initial:Pool;share:number;
  turn:Rot;flip:boolean;
  build:(profile:Pool,share:number)=>Proposal;
  residents:(angle:Rot)=>boolean|ModelResident[];
  cancel:()=>void;
  done:(profile:Pool,share:number)=>void;
}

const keys=<K extends string>(options:Record<K,string>)=>Object.keys(options) as K[];
function thumbnail(shape:Pool['shape']){
  const w=37,hgt=22,c=h('canvas',{width:w*4,height:hgt*4,'aria-hidden':true});
  const land=TERRAIN_IDS.indexOf('sand')+1;
  const s=shapePool({w,h:hgt,tiles:new Uint8Array(w*hgt).fill(land)},{...newPool('fresh'),shape},.406);
  const g=c.getContext('2d')!;
  for(let i=0;i<s.tiles.length;i++){
    const soil=TERRAIN_IDS[s.tiles[i]-1],depth=waterDepth(soil);
    g.fillStyle=soil==='sand'?((i*17)%31>25?'#c6cb81':'#b7c777'):
      depth<.15?'#99d9bc':depth>.5?'#196579':'#359699';
    const x=(i%w)*4,y=Math.floor(i/w)*4;
    g.fillRect(x,y,4,4);
    if(i%31===1&&soil!=='sand'){
      g.fillStyle='#bfe9da';g.fillRect(x,y+2,6,1);
    }
  }
  return c;
}

function pick<K extends string>(name:string,items:Record<K,string>,update:(v:K)=>void){
  const el=h('select',{'aria-label':name},keys(items).map(k=>h('option',{value:k},items[k])));
  el.onchange=()=>update(el.value as K);
  return {el,label:h('label',null,h('span',null,name),el)};
}

/** Describe changes a player can make with this tool. A clear run
 * measures the bed only. Keepers still check obstacles and other animals. */
function guidance({print,scores}:Proposal,stats:ReturnType<typeof poolStats>){
  const {components,wet,shoal,salt,swimRun,deep}=stats;
  const ids=scores.map(q=>q.id);
  if(ids.some(pinniped)&&!salt)return 'Give these animals salt water and a dry bank to rest on.';
  if(!wet)return 'Raise water coverage to add a pool.';
  if(components>1)return 'Water is split into '+components+' separate pools.';
  if(ids.includes('walrus')){
    const beds=print.plants.filter(p=>p.def==='clam_bed');
    if(!beds.length)return 'Plant an Arctic clam bed in open salt water for diving.';
    if(!beds.some(p=>{
      const id=print.soil[Math.floor(p.x)+Math.floor(p.y)*print.w];
      return id&&TERRAIN[id].water==='salt'&&waterDepth(id)>.26;
    }))return 'Deepen the water around a clam bed for diving.';
    return plural(beds.length,'clam bed')+' in this pool. Keep a clear approach for the tusks.';
  }
  if(ids.some(penguin))return swimRun<4?'Try a diving pool for longer penguin leaps.':
    'Penguins can leap along an open lane. Longest straight swim is '+swimRun+' tiles.';
  for(const id of ids){
    const treats=pondMenu(id);
    if(!treats)continue;
    if(!print.plants.some(p=>treats.has(p.def)))return 'Add pond plants such as water lilies for feeding.';
    if(divingDuck(id))return 'Put feeding plants in swim depth or deeper for diving.';
    return 'Birds can sift food among pond plants in the shallows.';
  }
  if(swimRun>=3&&ids.some(id=>pinniped(id)||SPECIES[id].water==='swim'))
    return 'Longest straight swim is '+swimRun+' tiles, excluding shallows.';
  return deep?'Deep water gives swimmers room to dive.':shoal?'A sloping shelf lets animals wade in.':'Click the model to move the pool.';
}

/** Design a pool directly on the 3D model. Views and temporary history
 * belong to this editor. Only the accepted proposal reaches its parent. */
export function waterEditor(app:App,options:WaterEditor){
  const {frame:f,flip}=options;
  let turn=options.turn,depths=false;
  type Edit={pool:Pool;share:number};
  const initial:Edit={pool:{...options.initial},share:options.share};
  const past:Edit[]=[],future:Edit[]=[];
  let edit=initial,drag:Edit|undefined;
  let proposal:Proposal;
  const local=(i:number)=>i%proposal.print.w-f.x+(Math.floor(i/proposal.print.w)-f.y)*f.w;
  const tile=(i:number)=>i%f.w+f.x+(Math.floor(i/f.w)+f.y)*proposal.print.w;
  const map=exhibitMap({
    accepts(t){
      const x=t%proposal.print.w-f.x,y=Math.floor(t/proposal.print.w)-f.y;
      return x>=0&&x<f.w&&y>=0&&y<f.h;
    },
    selected(){
      if(!depths)return [];
      const {x,y}=edit.pool;
      return [tile(Math.floor(x*f.w)+Math.floor(y*f.h)*f.w)];
    },
    hover:t=>({tiles:[t]}),
    place(t){
      const i=local(t);
      change({x:(i%f.w+.5)/f.w,y:(Math.floor(i/f.w)+.5)/f.h});
    },
    tint(t){
      if(proposal.fixed?.[local(t)])return '#ffbd5154';
      const id=proposal.print.soil[t];
      if(!id||!TERRAIN[id].water)return '#bcdf8215';
      const d=waterDepth(id);
      return d>.5?'#0a43856b':d<.2?'#bffffd99':'#33bad466';
    }
  });
  map.canvas.setAttribute('aria-label','Position water on the model');
  map.grid(false);
  const image=h('img',{alt:'Water and shoreline preview',draggable:false});
  const rotate=(step:number)=>{turn=(turn+step+4)%4 as Rot;table.draw();};
  const toggle=iconBtn('grid','Show water depth',()=>{
    depths=!depths;
    toggle.setAttribute('aria-pressed',String(depths));map.grid(depths);
  });
  toggle.setAttribute('aria-pressed','false');
  const table=modelTable(image,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Turn exhibit left',()=>rotate(-1)),toggle,h('span',null,'Click to move the water'),
    iconBtn('turnRight','Turn exhibit right',()=>rotate(1))),
    (light,large)=>app.game.view.design(turnPrint(proposal.print,turn,flip),large?960:800,undefined,
      options.residents(turn),light,projection=>map.set({layout:proposal,projection,turn,flip})));
  table.el.classList.add('ha-table');
  image.after(map.canvas);

  const profiles=keys(WATER_SHAPES).map(k=>h('button',{'aria-label':WATER_SHAPES[k],
    onclick:()=>change({shape:k})},thumbnail(k),h('span',null,WATER_SHAPES[k])));
  const body=pick('Water',{fresh:'Fresh water',salt:'Salt water'},water=>change({water}));
  const bottom=pick('Depth profile',POOL_BEDS,bed=>change({bed}));
  const bank=pick('Bank material',POOL_BANKS,bank=>change({bank}));
  const amount=h('b'),headline=h('b'),status=h('span');
  const range=h('input',{type:'range',min:0,max:90,step:1,'aria-label':'Water coverage'});
  const layers=h('div',{class:'pool-layers','aria-label':'Water depth in tiles'});
  const badges=h('div',{class:'hp-brush-ratings','aria-label':'Habitat suitability'});
  const note=h('div',{class:'pz-hint',role:'status'});
  const undo=iconBtn('undo','Undo water edit',()=>history(past,future));
  const redo=iconBtn('redo','Redo water edit',()=>history(future,past));
  const reset=btn('Reset water',()=>set(initial));
  const use=btn('Use shoreline',()=>options.done(edit.pool,edit.share),{kind:'main',icon:'check'});
  const spin=btn('Rotate water',()=>change({turn:(edit.pool.turn+1)%4 as Rot}),{icon:'turnRight'});
  const center=btn('Center',()=>change({x:.5,y:.5}));
  function history(from:Edit[],to:Edit[]){
    const previous=from.pop();
    if(!previous)return;
    drag=undefined;to.push(edit);edit=previous;refresh();
  }
  function set(next:Edit){
    past.push(drag??edit);future.length=0;
    drag=undefined;edit=next;refresh();
  }
  function change(patch:Partial<Pool>){
    set({...edit,pool:{...edit.pool,...patch}});
  }
  range.oninput=()=>{
    drag??=edit;
    edit={pool:edit.pool,share:+range.value/100};refresh();
  };
  range.onchange=()=>{if(drag)set(edit);};
  function refresh(){
    const {pool,share}=edit;
    proposal=options.build(pool,share);
    const t=proposal.print.soil;
    const tiles=Uint8Array.from({length:f.w*f.h},(_,i)=>{
      const id=t[tile(i)];
      return id?TERRAIN_IDS.indexOf(id)+1:0;
    });
    const stats=poolStats({w:f.w,h:f.h,tiles});
    const {wet,dry,area,components,shoal,deep,edges}=stats;
    const aimed=Math.round(share*area),n=proposal.fixed?.reduce((n,k)=>n+Number(!!k),0)??0;
    range.value=String(Math.round(share*100));amount.textContent=range.value+'%';
    body.el.value=pool.water;bottom.el.value=pool.bed;bank.el.value=pool.bank;
    profiles.forEach((b,i)=>b.setAttribute('aria-pressed',String(keys(WATER_SHAPES)[i]===pool.shape)));
    undo.disabled=!past.length;redo.disabled=!future.length;reset.disabled=edit===initial;
    center.disabled=pool.x===.5&&pool.y===.5;
    fill(layers,['Land','Shallows','Swim','Deep'].map((name,i)=>h('span',null,
      h('i',{'aria-hidden':true}),name,h('b',null,[dry,shoal,wet-deep-shoal,deep][i]))));
    const made=Math.round(100*wet/Math.max(1,area));
    headline.textContent=plural(wet,'water tile')+' · '+made+'% of exhibit';
    status.textContent=proposal.hint??plural(edges,'shore edge')+' · '+plural(components,'pool');
    fill(badges,proposal.scores.map(({id,score})=>h('span',{title:SPECIES[id].name+' suitability'},
      app.portrait('species',id),markOf(score))));
    const reason=proposal.reason||(!dry?'Leave room for a dry bank.':'');
    const text=guidance(proposal,stats);
    const locked=n?' '+plural(n,'protected tile')+'.':'';
    note.textContent=reason||(wet!==aimed?'This layout fits '+made+'% water with the current protected ground.':text)+locked;
    note.classList.toggle('warn',!!reason);
    use.disabled=!!reason;
    table.draw();
  }
  const view=h('div',{class:'pz-view'},table.el,layers,
    h('div',{class:'ha-history'},undo,redo,reset,btn('Vary shore',()=>change({seed:edit.pool.seed+1}))));
  const side=h('div',{class:'pz-right'},h('h3',null,'Shape water'),
    h('div',{class:'pool-shapes',role:'group','aria-label':'Pool shape'},profiles),
    h('label',{class:'pool-range'},h('span',null,'Water coverage',amount),range),
    h('div',{class:'pool-push'},spin,center,body.label),
    h('div',{class:'pool-surface'},bottom.label,bank.label),
    note,badges);
  const foot=h('div',{class:'pz-footer'},h('div',null,headline,status),btn('Cancel',options.cancel),use);
  refresh();
  return [h('div',{class:'pz-body ha-body pool-editor'},view,side),foot];
}

/** A pool remains editable as the exhibit changes shape. The final
 * portable print is independent of the editor and its controls. */
export function habitatPool(app:App,p:Enclosure,turn:Rot,flip:boolean,animals:boolean,done:()=>void){
  const s=app.sim(),base=habitatPrint(s,p);
  if(!base)return h('div',null,'Choose an enclosure first.',btn('Back',done));
  const pref=recommendedPool(sharedTerrain(designSpecies(p),base.area));
  const initial=p.poolPlan??{...newPool(pref.water),x:p.pool==='center'?.5:p.pool==='left'?.35:.65};
  const fixed=p.paint?resizeDrawing(p.paint,base.frame.w,base.frame.h).tiles:undefined;
  return waterEditor(app,{
    turn,flip,initial,frame:base.frame,share:p.water??(pref.share||.22),
    build(poolPlan,water){
      const plan=habitatPrint(s,{...p,poolPlan,water});
      if(!plan||!soundPrint(plan.print))return {print:plan?.print??base.print,scores:[],
        reason:'Leave some dry ground for the animals and their furnishings.'};
      return {print:plan.print,fixed,scores:[...plannedCare(s,plan.print)].map(([id,fit])=>({id,score:fit.score}))};
    },
    residents:()=>animals,cancel:done,
    done(pool,share){p.poolPlan=pool;p.water=share;done();}
  });
}
