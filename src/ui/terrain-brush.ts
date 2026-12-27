import type { SpeciesDef, TerrainId } from '../core/types.ts';
import { TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import type { Drawing } from '../sim/footprint.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { landscapes, landscapeStroke, type Landscape } from '../sim/landscape-paint.ts';
import { drawingTools } from './drawing-tools.ts';
import { btn, iconBtn } from './parts.ts';

/** One set of controls for painting proposed and occupied enclosures. */
export function terrainBrush(app:App,d:Drawing,ground:Uint8Array,recommended:SpeciesDef['terrain'],water:false|'fresh'|'salt',
  render:(canvas:HTMLCanvasElement,tip:number,radius:number,patch?:Map<number,number>)=>void,
  refresh:(live?:boolean)=>void,measure:()=>void,allow?:(i:number,value:number)=>boolean){
  const {w,h:depth}=d;
  const pixels=Math.min(66,Math.max(1,Math.floor(1800/Math.max(w,depth))));
  const order=Object.keys(recommended) as TerrainId[];
  order.sort((x,y)=>recommended[y]!-recommended[x]!);
  const tank=!!water;
  const available=TERRAIN_IDS.filter(id=>!tank||!TERRAIN[id].water);
  const paletteOrder:TerrainId[]=water==='salt'
    ?['reef','lagoon','shell_bed','oyster_sand','sand','tidal_rock','black_sand','basalt_shore']
    :water==='fresh'?['sand','silt','shale','limestone','mud','scree','peat','alder_litter']:['fresh'];
  const types=[...new Set([...order,...paletteOrder,...available])].filter(id=>available.includes(id));
  const pick=types.slice(0,tank?5:Math.min(5,Math.max(3,order.length+1)));
  if(!tank&&!pick.some(k=>TERRAIN[k].water))pick[pick.length-1]='fresh';
  const canvas=h('canvas',{width:w*pixels,height:depth*pixels,tabindex:0,'aria-label':'Exhibit terrain grid',
    'aria-description':'Drag to paint. With the keyboard, use the arrow keys to move and Space to paint.'});

  let radius=0,value=TERRAIN_IDS.indexOf(pick[0])+1;
  const styles=landscapes(tank,water||undefined);
  let active:Landscape|undefined,was:Uint8Array|undefined,paint:ReturnType<typeof landscapeStroke>|undefined;
  function layered(from:number,to:number,start:Uint8Array){
    if(!active)return;
    if(was!==start||!paint){
      was=start;
      paint=landscapeStroke(d,ground,start,active,radius,allow);
    }
    paint(from,to,(i,v)=>{d.tiles[i]=v;});
  }
  const tools=drawingTools(canvas,d,()=>({radius,value,paint:active?layered:undefined}),refresh,draw,ground,allow);
  const undo=iconBtn('undo','Undo terrain stroke',tools.undo),redo=iconBtn('redo','Redo terrain stroke',tools.redo);
  const restore=btn('Reset terrain',()=>tools.commit(()=>d.tiles.fill(0)));
  const erase=btn('Erase',()=>choose(undefined));
  const cover=btn('Fill',()=>tools.commit(()=>{for(let k=0;k<ground.length;k++)if(ground[k]&&(!allow||allow(k,value)))d.tiles[k]=value;}));
  const sizes=[1,3,5].map((n,i)=>btn(n+' × '+n,()=>{radius=i;select();}));
  const list=h('select',{'aria-label':'Terrain brush'},h('option',{value:''},allow?'Current terrain':'Automatic terrain'),
    types.map(id=>h('option',{value:id},TERRAIN[id].name)));
  list.onchange=()=>choose(list.value?list.value as TerrainId:undefined);
  const bands=h('div',{class:'hp-bands','aria-label':'Centre to edge'});
  const mixes=h('select',{'aria-label':'Landscape brush'},styles.map((q,i)=>h('option',{value:i},q.name)));
  const mode=btn('Landscapes',()=>{
    if(active)choose(TERRAIN_IDS[value-1]);else mix();
  },{icon:'tree',title:'Paint several layers of terrain with one stroke'});
  function mix(){
    active=styles[mixes.selectedIndex];
    value=TERRAIN_IDS.indexOf(active.layers[0])+1;
    select();
  }
  mixes.onchange=mix;
  const palette=pick.map(id=>{
    const t=TERRAIN[id];
    return h('button',{onclick:()=>choose(id),title:t.name,'aria-label':'Paint '+t.name},
      app.portrait('terrain',id),h('span',null,t.name));
  });

  function draw(){
    undo.disabled=!tools.canUndo;redo.disabled=!tools.canRedo;
    let patch:Map<number,number>|undefined;
    if(active&&tools.tip>=0){
      const edits=new Map<number,number>();
      landscapeStroke(d,ground,d.tiles,active,radius,allow)(tools.tip,tools.tip,(i,v)=>{
        if(v)edits.set(i,v);
      });
      patch=edits;
    }
    render(canvas,tools.tip,radius,patch);
  }
  function choose(id?:TerrainId){
    active=undefined;
    value=id?TERRAIN_IDS.indexOf(id)+1:0;
    select();
  }
  function select(){
    const id=TERRAIN_IDS[value-1];
    mode.setAttribute('aria-pressed',String(!!active));
    list.hidden=!!active;
    mixes.hidden=bands.hidden=!active;
    if(active)fill(bands,active.layers.map((layer,i)=>{
      const terrain=TERRAIN[typeof layer==='string'?layer:layer[0]];
      const swatch=h('i');
      swatch.style.background='linear-gradient(140deg,'+terrain.color+','+terrain.colorB+')';
      return [i>0&&h('b',{'aria-hidden':'true'},'›'),h('span',null,swatch,terrain.name)];
    }));
    palette.forEach((b,i)=>b.setAttribute('aria-pressed',String(!active&&id===pick[i])));
    sizes.forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(i===radius));
      b.querySelector('span')!.textContent=active?['Narrow','Medium','Wide'][i]:(1+i*2)+' × '+(1+i*2);
    });
    list.value=id??'';
    cover.disabled=!id||!!active;
    erase.setAttribute('aria-pressed',String(!id));
    measure();draw();
  }
  const head=h('div',{class:'sk-buttons hp-paints'},mode,list,mixes,undo,redo);
  const view=h('div',{class:'pz-view'},head,bands,h('div',{class:'sk-board'},canvas),
    h('div',{class:'sk-buttons',role:'group','aria-label':'Terrain brush size'},sizes,erase,cover));

  return {canvas,draw,select,choose,tools,view,restore,
    palette:h('div',{class:'hp-brush-palette'},palette),
    get landscape(){return active;},
    get id(){return TERRAIN_IDS[value-1] as TerrainId|undefined;}};
}
