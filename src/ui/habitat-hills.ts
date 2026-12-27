import { raiseRange, SUMMIT } from '../sim/mountains.ts';
import type { Rot } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { hillBrush, hillCorners, sculptHills, type HillTool } from '../sim/hill-shape.ts';
import { habitatPrint, type Enclosure } from '../sim/habitat-print.ts';
import { soundPrint, turnPrint } from '../sim/blueprint.ts';
import { type Drawing } from '../sim/footprint.ts';
import { plannedCare } from '../sim/planned-care.ts';
import { type Layout } from '../sim/arrange-exhibit.ts';
import { exhibitMap } from './exhibit-map.ts';
import { modelTable } from './model-table.ts';
import { markOf } from './exhibit-plan.ts';
import type { App } from './app.ts';
import { h,fill } from './dom.ts';
import { btn,iconBtn } from './parts.ts';
import { plural } from './text.ts';

const tools=[
  ['raise','Raise','raise'],['lower','Lower','lower'],
  ['smooth','Smooth','smooth'],['flatten','Flatten','flat'],
  ['ridge','Peaks','mountain'],['mesa','Mesa','flat']
] as const;
const colors=['#145c3110','#ceeb744d','#ffd34457','#ffac4b60','#ff863963','#f1633863','#f24b2768','#db5b4b78','#be536f78','#ab507378','#89437578','#754e9178','#8971a878','#b8b9cc90','#f8fbff99'];

function heightMap({frame:f,print:p}:Layout):Drawing{
  const w=f.w+1,h=f.h+1;
  const tiles=Uint8Array.from({length:w*h},(_,k)=>
    p.rise?.[(Math.floor(k/w)+f.y)*(p.w+1)+k%w+f.x]??0);
  return {w,h,tiles};
}

/** Work on a copy of the portable design. A drag lifts a whole ridge
 * in a single step, so revisiting tiles cannot make sudden spikes. */
export function habitatHills(app:App,p:Enclosure,turn:Rot,flip:boolean,animals:boolean,
  done:(drawing?:Drawing|null)=>void){
  const s=app.sim(),first=habitatPrint(s,p);
  if(!first?.ceiling)return h('div',null,'Choose a land exhibit first.',btn('Back',()=>done()));
  const {ceiling,frame:f}=first;
  let layout:Layout=first;
  type Edit={d:Drawing;automatic:boolean};
  const auto=habitatPrint(s,{...p,hills:true,elevations:undefined})!;
  let edit:Edit={d:heightMap(first),automatic:p.hills&&!p.elevations};
  const past:Edit[]=[],future:Edit[]=[];
  let radius=0,tool:HillTool|'ridge'|'mesa'='raise';
  const count=h('b'),hint=h('span'),badges=h('div',{class:'hp-brush-ratings'});
  const note=h('div',{class:'pz-hint',role:'status'});
  const local=(t:number)=>t%layout.print.w-f.x+(Math.floor(t/layout.print.w)-f.y)*f.w;
  const patch=(stroke:readonly number[])=>hillBrush(f.w,f.h,stroke.map(local),radius);
  const map=exhibitMap({
    tint(t){
      const corners=[...hillCorners(f.w,[local(t)])];
      if(corners.every(i=>!ceiling.tiles[i]))return '#12363433';
      return colors[Math.max(...corners.map(i=>edit.d.tiles[i]))];
    },
    brush(stroke){
      const cells=patch(stroke);
      const tiles=[...cells].map(k=>f.x+k%f.w+(f.y+Math.floor(k/f.w))*layout.print.w);
      const open=[...hillCorners(f.w,cells)].some(i=>ceiling.tiles[i]);
      return {tiles,reason:open?undefined:'Keep flat'};
    },
    grade(stroke){
      const corners=hillCorners(f.w,patch(stroke));
      const next=tool==='ridge'||tool==='mesa'?
        raiseRange(edit.d,corners,0,{...SUMMIT,profile:tool,rise:Math.min(7+radius*3,
          Math.max(2,...[...corners].map(k=>ceiling.tiles[k])))},p.variation,k=>ceiling.tiles[k]):
        sculptHills(edit.d,ceiling,tool,corners);
      if(next.tiles.every((v,k)=>edit.d.tiles[k]===v)){
        note.textContent=[...corners].every(i=>!ceiling.tiles[i])?'This spot stays level. Choose open ground inside the fence.':
          tool==='raise'||tool==='ridge'||tool==='mesa'?'At the height limit here. Try farther from the edge.':'No change here. Try another slope.';
        return;
      }
      change({d:next,automatic:false});
    }
  });
  const image=h('img',{alt:'Exhibit hills preview',draggable:false});
  const rotate=(step:number)=>{turn=(turn+step+4)%4 as Rot;table.draw();};
  const toggle=iconBtn('grid','Show height colors',()=>{
    const on=toggle.getAttribute('aria-pressed')!=='true';
    toggle.setAttribute('aria-pressed',String(on));map.grid(on);
  });
  toggle.setAttribute('aria-pressed','true');
  const table=modelTable(image,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Turn exhibit left',()=>rotate(-1)),toggle,h('span',null,'Drag to shape'),
    iconBtn('turnRight','Turn exhibit right',()=>rotate(1))),
    (light,large)=>app.game.view.design(turnPrint(layout.print,turn,flip),large?960:800,undefined,animals,light,
      projection=>map.set({layout,projection,turn,flip})));
  table.el.classList.add('ha-table');image.after(map.canvas);
  const choices=tools.map(([k,title,icon])=>btn(title,()=>{tool=k;select();},{icon}));
  const sizes=[0,1,2].map(n=>btn((1+n*2)+' × '+(1+2*n),()=>{radius=n;select();}));
  const undo=iconBtn('undo','Undo shaping',()=>history(past,future));
  const redo=iconBtn('redo','Redo shaping',()=>history(future,past));
  const reset=btn('Automatic hills',()=>change({d:heightMap(auto),automatic:true}));
  const flat=btn('Level all',()=>change({automatic:false,
    d:{...edit.d,tiles:new Uint8Array(edit.d.tiles.length)}}));
  const use=btn('Use terrain',()=>done(edit.automatic?null:edit.d),{kind:'main',icon:'check'});

  function select(){
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(tool===tools[i][0])));
    sizes.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===radius)));
    map.draw();
  }
  function change(next:Edit){
    past.push(edit);if(past.length>80)past.shift();
    future.length=0;edit=next;refresh();
  }
  function history(from:Edit[],to:Edit[]){
    if(!from.length)return;
    to.push(edit);edit=from.pop()!;refresh();
  }
  function refresh(){
    layout=edit.automatic?auto:habitatPrint(s,{...p,hills:true,elevations:edit.d})!;
    const high=Math.max(...edit.d.tiles);
    count.textContent=high?'Peak · '+plural(high,'level'):'Flat terrain';
    hint.textContent=edit.automatic?'Automatic hills':'Custom terrain';
    const need=Math.max(...[p.species,...p.neighbors??[]].map(id=>SPECIES[id].relief));
    note.textContent=need?'Aim for '+plural(need,'level')+' of height for the animals.':'The animals here are happy on level ground.';
    fill(badges,[...plannedCare(s,layout.print)].map(([id,fit])=>h('span',{title:SPECIES[id].name+' suitability'},
      app.portrait('species',id),markOf(fit.score))));
    use.disabled=!soundPrint(layout.print);
    if(use.disabled)note.textContent='Undo the last change to restore a buildable slope.';
    undo.disabled=!past.length;redo.disabled=!future.length;reset.disabled=edit.automatic;flat.disabled=!high;
    select();table.draw();
  }
  const view=h('div',{class:'pz-view'},table.el,h('div',{class:'ha-history'},undo,redo,reset));
  const side=h('div',{class:'pz-right'},h('h3',null,'Shape hills'),
    h('div',{class:'hh-tools',role:'group','aria-label':'Ground shape'},choices),
    h('div',{class:'pz-tabs',role:'group','aria-label':'Brush size'},sizes),
    h('p',null,'Tap or drag on the model. Water, fences and buildings stay level.'),
    h('div',{class:'hh-key'},'Low',h('i'),'High'),note,badges,flat);
  const footer=h('div',{class:'pz-footer'},h('div',null,count,hint),btn('Cancel',()=>done()),use);
  refresh();
  return [h('div',{class:'pz-body ha-body hh-body'},view,side),footer];
}
