import type { SpeciesDef, TerrainId } from '../core/types.ts';
import { TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import type { Drawing } from '../sim/footprint.ts';
import type { App } from './app.ts';
import { h } from './dom.ts';
import { drawingTools } from './drawing-tools.ts';
import { btn, iconBtn } from './parts.ts';

/** One set of controls for painting proposed and occupied enclosures. */
export function terrainBrush(app:App,d:Drawing,ground:Uint8Array,recommended:SpeciesDef['terrain'],tank:boolean,
  render:(canvas:HTMLCanvasElement,tip:number,radius:number)=>void,
  refresh:(live?:boolean)=>void,measure:()=>void,allow?:(i:number,value:number)=>boolean){
  const {w,h:depth}=d;
  const pixels=Math.min(66,Math.max(1,Math.floor(1800/Math.max(w,depth))));
  const order=Object.keys(recommended) as TerrainId[];
  order.sort((x,y)=>recommended[y]!-recommended[x]!);
  const available=TERRAIN_IDS.filter(id=>!tank||!TERRAIN[id].water);
  const types=[...new Set([...order,...(tank?[]:['fresh' as const]),...available])].filter(id=>available.includes(id));
  const pick=types.slice(0,Math.min(5,Math.max(3,order.length+1)));
  if(!tank&&!pick.some(k=>TERRAIN[k].water))pick[pick.length-1]='fresh';
  const canvas=h('canvas',{width:w*pixels,height:depth*pixels,tabindex:0,'aria-label':'Exhibit terrain grid',
    'aria-description':'Drag to paint. With the keyboard, use the arrow keys to move and Space to paint.'});

  let radius=0,value=TERRAIN_IDS.indexOf(pick[0])+1;
  const tools=drawingTools(canvas,d,()=>({radius,value}),refresh,draw,ground,allow);
  const undo=iconBtn('undo','Undo terrain stroke',tools.undo),redo=iconBtn('redo','Redo terrain stroke',tools.redo);
  const restore=btn('Reset terrain',()=>tools.commit(()=>d.tiles.fill(0)));
  const erase=btn('Erase',()=>choose(undefined));
  const cover=btn('Fill',()=>tools.commit(()=>{for(let k=0;k<ground.length;k++)if(ground[k]&&(!allow||allow(k,value)))d.tiles[k]=value;}));
  const sizes=[1,3,5].map((n,i)=>btn(n+' × '+n,()=>{radius=i;select();}));
  const list=h('select',{'aria-label':'Terrain brush'},h('option',{value:''},allow?'Current terrain':'Automatic terrain'),
    types.map(id=>h('option',{value:id},TERRAIN[id].name)));
  list.onchange=()=>choose(list.value?list.value as TerrainId:undefined);
  const palette=pick.map(id=>{
    const t=TERRAIN[id];
    return h('button',{onclick:()=>choose(id),title:t.name,'aria-label':'Paint '+t.name},
      app.portrait('terrain',id),h('span',null,t.name));
  });

  function draw(){
    undo.disabled=!tools.canUndo;redo.disabled=!tools.canRedo;
    render(canvas,tools.tip,radius);
  }
  function choose(id?:TerrainId){
    value=id?TERRAIN_IDS.indexOf(id)+1:0;
    select();
  }
  function select(){
    const id=TERRAIN_IDS[value-1];
    palette.forEach((b,i)=>b.setAttribute('aria-pressed',String(id===pick[i])));
    sizes.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===radius)));
    list.value=id??'';
    cover.disabled=!id;
    erase.setAttribute('aria-pressed',String(!id));
    measure();draw();
  }
  const head=h('div',{class:'sk-buttons'},list,undo,redo);
  const view=h('div',{class:'pz-view'},head,h('div',{class:'sk-board'},canvas),
    h('div',{class:'sk-buttons',role:'group','aria-label':'Terrain brush size'},sizes,erase,cover));

  return {canvas,draw,select,choose,tools,view,restore,
    palette:h('div',{class:'hp-brush-palette'},palette),
    get id(){return TERRAIN_IDS[value-1] as TerrainId|undefined;}};
}
