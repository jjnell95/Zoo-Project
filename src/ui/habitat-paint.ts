import { designSpecies } from '../sim/coastal.ts';
import type { TerrainId } from '../core/types.ts';
import { SPECIES, TERRAIN, TERRAIN_IDS, soilType } from '../content/index.ts';
import { soundPrint } from '../sim/blueprint.ts';
import { sharedTerrain } from '../sim/community.ts';
import { resizeDrawing, type Drawing } from '../sim/footprint.ts';
import { habitatPrint, type Enclosure } from '../sim/habitat-print.ts';
import { plannedCare } from '../sim/planned-care.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { terrainBrush } from './terrain-brush.ts';
import { markOf } from './exhibit-plan.ts';
import { btn } from './parts.ts';
import { terrainBoard } from './terrain-board.ts';

/** Erasing lets the automatic terrain show through again, including
 * changes to pool size and location made after the drawing was saved. */
export function paintHabitat(app:App,p:Enclosure,animals:boolean,done:(painting?:Drawing)=>void){
  const sim=app.sim(),design={...p,paint:undefined},base=habitatPrint(sim,design);
  if(!base)return h('div',null,'Choose an enclosure shape first.',btn('Back',()=>done()));
  const {frame,area,print}=base,{w,h:depth}=frame;
  const d=p.paint?resizeDrawing(p.paint,w,depth):{w,h:depth,tiles:new Uint8Array(w*depth)};
  const ground=new Uint8Array(w*depth);
  function underlay(model:typeof print){
    for(let t=0;t<ground.length;t++){
      const k=model.soil[frame.x+t%w+(frame.y+Math.floor(t/w))*model.w];
      if(k)ground[t]=TERRAIN_IDS.indexOf(k)+1;
      else d.tiles[t]=0;
    }
  }
  underlay(print);
  const residents=designSpecies(p);
  const tank=residents[0].water==='aquatic';
  const recommended=sharedTerrain(residents,area);
  const count=h('b'),hint=h('span'),info=h('div',{class:'hp-brush-stats'});
  const model=h('img',{alt:'Painted habitat preview',draggable:false});
  const badges=h('div',{class:'hp-brush-ratings',role:'status'});
  const message=h('small',{class:'hp-brush-note',role:'status'});

  let draft=print,request=0;
  const brush=terrainBrush(app,d,ground,recommended,tank?(residents[0].salinity??'salt'):false,(canvas,tip,radius,patch)=>
    terrainBoard(canvas,d,ground,draft,frame,tip,radius,undefined,patch),refresh,measure);
  const {draw,view,palette,restore}=brush;
  const pool=h('input',{type:'checkbox',checked:design.water!==0});
  pool.onchange=()=>{
    const was=design.water;
    design.water=pool.checked?(p.water===0?undefined:p.water):0;
    const restored=habitatPrint(sim,design);
    if(!restored){design.water=was;pool.checked=!pool.checked;return;}
    underlay(restored.print);refresh();
  };
  const edges=h('input',{type:'checkbox',checked:design.margins==='all'});
  edges.onchange=()=>{
    design.margins=edges.checked?'all':p.margins==='bare'?'bare':'auto';
    refresh();
  };
  const automatic=Object.entries(recommended).some(([id,n])=>n&&TERRAIN[id as TerrainId].water);
  const banks=!!design.foliage&&design.garden!=='classic'&&design.undergrowth!==null;
  const options=!tank&&(automatic||banks)&&h('div',{class:'hp-shoreline'},
    automatic&&h('label',{title:'Turn off to keep just the water you paint'},pool,'Automatic pool'),
    banks&&h('label',{title:'Let the planting plan reach hand-painted water as well'},edges,'Plant painted banks'));
  const use=btn('Use terrain',()=>{
    // The parent draft is untouched until the player accepts the preview.
    p.water=design.water;p.margins=design.margins;
    done(d);
  },{icon:'check',kind:'main'});
  function measure(){
    const id=brush.id,type=id&&soilType(id);
    const n=d.tiles.reduce((sum,t)=>sum+Number(!!t),0);
    const shares=new Map<TerrainId,number>();
    ground.forEach((v,k)=>{
      if(!v)return;
      const soil=soilType(TERRAIN_IDS[(d.tiles[k]||v)-1]);
      shares.set(soil,(shares.get(soil)??0)+1);
    });
    count.textContent=n+' of '+area+' tiles painted';
    hint.textContent=brush.landscape?.name??(id?TERRAIN[id].name:'Erasing reveals automatic terrain');
    const actual=type?Math.round(100*(shares.get(type)??0)/area):0;
    const goal=type?Math.round(100*(recommended[type]??0)):0;
    fill(info,type?[h('b',null,TERRAIN[type].name+' · '+actual+'%'),
      h('span',null,goal?'Aim for '+goal+'%':'Outside the suggested mix')]:
      'Erase a stroke to restore the suggested mix.');
    restore.disabled=!n;
    const dry=area-(shares.get('fresh')??0)-(shares.get('salt')??0);
    const blocked=!tank&&dry<1;
    message.textContent=blocked?'Leave some dry ground for the animals.':
      tank?(brush.landscape?'Drag to paint layered terrain across the bed.':
        'Drag to paint the bed or choose Landscapes for layered strokes.'):
      'Drag to paint. Shelters and trees adjust to the shoreline.';
    message.classList.toggle('warn',blocked);
    return blocked;
  }
  function refresh(live=false){
    const blocked=measure();
    draw();
    if(live){use.disabled=true;return;}
    const plan=habitatPrint(sim,{...design,paint:d});
    const valid=plan&&soundPrint(plan.print);
    use.disabled=blocked||!valid;
    if(!valid||!plan){
      message.textContent='Leave space for the furnishings or erase a stroke.';
      message.classList.add('warn');model.removeAttribute('src');badges.replaceChildren();return;
    }
    draft=plan.print;
    if(design.poolPlan){
      // Water can move round a fresh stroke. Reflect the actual new
      // bank and plant positions on the painting grid too.
      underlay(plan.print);measure();
    }
    draw();
    const care=plannedCare(sim,draft);
    fill(badges,[...care].map(([id,fit])=>h('span',{title:SPECIES[id].name+' suitability'},
      app.portrait('species',id),markOf(fit.score))));
    cancelAnimationFrame(request);
    request=requestAnimationFrame(()=>{
      if(!model.isConnected)return;
      const src=app.game.view.design(draft,518,undefined,animals);
      if(src)model.src=src;
    });
  }
  const side=h('div',{class:'pz-right'},h('div',{class:'hp-brush-top'},h('b',null,'Paint terrain'),restore),
    palette,options,info,message,
    h('div',{class:'sk-model'},model),badges);
  const footer=h('div',{class:'pz-footer sk-footer'},h('div',null,count,hint),btn('Cancel',()=>done()),use);
  brush.select();refresh();
  return [h('div',{class:'pz-body sk-body hp-brush'},view,side),footer];
}
