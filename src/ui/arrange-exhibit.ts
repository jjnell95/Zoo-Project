import type { BuildingId, PropId, Rot } from '../core/types.ts';
import { isLedgeStone, LEAPERS } from '../core/ledge.ts';
import { ROCK_BASKERS } from '../core/wildlife.ts';
import { BUILDINGS, PROPS, SPECIES } from '../content/index.ts';
import { arrange, movable, type ArrangeTool, type Layout } from '../sim/arrange-exhibit.ts';
import type { Arrangement } from '../sim/habitats.ts';
import { habitatPrint, type Enclosure } from '../sim/habitat-print.ts';
import { plantMenu } from '../sim/exhibit-plants.ts';
import { turnPrint } from '../sim/blueprint.ts';
import { plannedCare } from '../sim/planned-care.ts';
import type { App } from './app.ts';
import { exhibitMap } from './exhibit-map.ts';
import { modelTable } from './model-table.ts';
import { markOf } from './exhibit-plan.ts';
import { h, fill } from './dom.ts';
import { icon } from './icons.ts';
import { btn, iconBtn } from './parts.ts';
import { plural } from './text.ts';

export function arrangeExhibit(app:App,source:Enclosure,turn:Rot,flip:boolean,showAnimals:boolean,done:(a?:Arrangement)=>void){
  const sim=app.sim(),p={...source};
  const start=habitatPrint(sim,p);
  if(!start)return h('div',null,'Choose an enclosure shape first.',btn('Back',()=>done()));
  let layout:Layout=start;
  const leaves=plantMenu(sim,[p.species,...p.neighbors??[]].map(id=>SPECIES[id]));
  const groups=['Move','Plants','Rocks','Clear'] as const;
  type Mode=typeof groups[number];
  const greens=[...leaves.canopy,...leaves.undergrowth];
  let fixtures=movable(layout),selected=fixtures[0];
  let mode:Mode=fixtures.length?'Move':greens.length?'Plants':leaves.stone.length?'Rocks':'Clear';
  const past:Arrangement[]=[],future:Arrangement[]=[];
  const positions=():Arrangement=>p.arrangement??{furnishings:[],plants:[]};
  const plant:Record<string,PropId>={Plants:greens[0],Rocks:leaves.stone[0]};
  const tool=():ArrangeTool=>mode==='Move'&&selected?{move:selected}:{plant:mode==='Clear'?null:plant[mode]??null};
  const note=h('div',{class:'pz-hint',role:'status'});
  const shelf=h('div',{class:'ha-shelf'}),description=h('p');
  const animalInfo=h('div',{class:'hp-brush-ratings'});
  const count=h('b'),summary=h('span');
  const map=exhibitMap({tool,place:apply});
  const image=h('img',{alt:'Arrange habitat preview',draggable:false});
  const rotate=(k:number)=>{turn=(4+turn+k)%4 as Rot;table.draw();};
  const toggle=iconBtn('grid','Show placement grid',()=>{
    const on=toggle.getAttribute('aria-pressed')!=='true';
    toggle.setAttribute('aria-pressed',String(on));map.grid(on);
  });
  toggle.setAttribute('aria-pressed','true');
  const table=modelTable(image,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Turn exhibit left',()=>rotate(-1)),toggle,h('span',null,'Tap a tile'),
    iconBtn('turnRight','Turn exhibit right',()=>rotate(1))),
    (light,large)=>app.game.view.design(turnPrint(layout.print,turn,flip),large?960:800,undefined,showAnimals,light,
      projection=>map.set({layout,projection,turn,flip})));
  table.el.classList.add('ha-table');image.after(map.canvas);
  const modes=groups.map(key=>btn(key,()=>{if(mode!==key)shelf.scrollTop=0;mode=key;showTools();}));
  const undo=iconBtn('undo','Undo placement',()=>history(past,future));
  const redo=iconBtn('redo','Redo placement',()=>history(future,past));
  const reset=btn('Automatic layout',()=>{
    past.push(positions());future.length=0;delete p.arrangement;
    layout=habitatPrint(sim,p)!;refresh();
  });
  function history(from:Arrangement[],to:Arrangement[]){
    if(!from.length)return;
    to.push(positions());p.arrangement=from.pop();
    layout=habitatPrint(sim,p)!;refresh();
  }
  function apply(tile:number){
    const action=tool();
    // Tapping a placed rock again turns just this one, even after
    // resuming the editor or viewing a mirror image of the enclosure.
    let turning=false;
    if('plant' in action&&action.plant){
      const {x,y,w,h}=layout.frame,width=layout.print.w;
      const at=positions().plants.find(spot=>spot.id===action.plant&&
        (y+Math.floor(spot.y*h))*width+x+Math.floor(spot.x*w)===tile);
      const live=at&&layout.print.plants.find(q=>q.def===action.plant&&
        Math.floor(q.y)*width+Math.floor(q.x)===tile);
      if(live){
        action.rot=(live.rot+Math.PI*(flip?.25:1.75))%(Math.PI*2);turning=true;
      }else if(isLedgeStone(action.plant))action.rot=0;
    }
    const result=arrange(sim,p,layout,action,tile);
    if(typeof result==='string'){
      note.classList.add('warn');note.textContent=result;app.sfx('deny');return;
    }
    past.push(positions());if(past.length>80)past.shift();
    future.length=0;
    p.arrangement=result.arrangement;layout=result.layout;
    app.sfx('click');refresh();
    note.textContent='move' in action?BUILDINGS[action.move.id].name+' moved.':
      action.plant?PROPS[action.plant].name+(turning?' turned.':' placed.')+' Tap the same tile to turn it again.':'Tile cleared of plants and rocks.';
  }
  const cell=(id:BuildingId|PropId,title:string,selected:boolean,pick:()=>void)=>
    h('button',{class:'sample-tile',title,'aria-label':title,'aria-pressed':String(selected),onclick:pick},
      h('span',{class:'sample-sketch'},app.portrait(mode==='Move'?'building':'prop',id)),
      h('span',{class:'sample-name'},title));
  function showTools(){
    modes.forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(groups[i]===mode));
      b.disabled=[!fixtures.length,!greens.length,!leaves.stone.length,false][i];
    });
    note.classList.remove('warn');
    const y=shelf.scrollTop;
    if(mode==='Move'){
      description.textContent='Choose a shelter or enrichment item, then tap a new location. Its current spot is outlined in gold.';
      fill(shelf,fixtures.map(f=>{
        const many=fixtures.some(b=>b!==f&&b.id===f.id);
        const label=BUILDINGS[f.id].name+(many?' '+(f.index+1):'');
        return cell(f.id,label,f===selected,()=>{selected=f;showTools();});
      }));
      note.textContent=selected?BUILDINGS[selected.id].blurb:'Add a shelter or toys under Enrichment first.';
    }else if(mode==='Clear'){
      description.textContent='Tap a tile to remove its plants or rocks. The tile stays clear when you shuffle the rest of the landscape.';
      fill(shelf);
      note.textContent='To remove a shelter or toy, return to Enrichment.';
    }else{
      const choices=mode==='Plants'?greens:leaves.stone;
      description.textContent='Choose a '+(mode==='Plants'?'plant':'rock')+' and tap inside the fence. This replaces any planting on that tile.';
      fill(shelf,choices.map(id=>cell(id,PROPS[id].name,plant[mode]===id,()=>{plant[mode]=id;showTools();})));
      const id=plant[mode];
      note.textContent=isLedgeStone(id)&&LEAPERS.has(p.species)?'Leave dry ground beside it to leap from. Tap again to turn it.':
        isLedgeStone(id)&&ROCK_BASKERS.has(p.species)?'A warm perch for basking. Tap the same tile to turn it.':
        PROPS[id].name+' selected. Tap the same tile to turn it.';
    }
    shelf.scrollTop=y;map.draw();
  }
  function refresh(){
    fixtures=movable(layout);
    selected=fixtures.find(q=>q.id===selected?.id&&q.index===selected.index)??fixtures[0];
    if(mode==='Move'&&!selected)mode=greens.length?'Plants':leaves.stone.length?'Rocks':'Clear';
    const a=positions(),n=a.furnishings.length+a.plants.length;
    count.textContent=n?plural(n,'custom spot'):'Automatic layout';
    summary.textContent='Other tiles fill in automatically.';
    undo.disabled=!past.length;redo.disabled=!future.length;reset.disabled=!n;
    fill(animalInfo,[...plannedCare(sim,layout.print)].map(([id,fit])=>h('span',{title:SPECIES[id].name+' suitability'},
      app.portrait('species',id),markOf(fit.score))));
    showTools();table.draw();
  }
  const view=h('div',{class:'pz-view'},table.el,
    h('div',{class:'ha-history'},undo,redo,reset));
  const side=h('div',{class:'pz-right'},h('h3',null,icon('move'),'Arrange exhibit'),
    h('div',{class:'pz-tabs',role:'group','aria-label':'Arrangement tools'},modes),
    description,shelf,note,animalInfo);
  const footer=h('div',{class:'pz-footer'},h('div',null,count,summary),
    btn('Cancel',()=>done()),btn('Use layout',()=>done(positions()),{kind:'main',icon:'check'}));
  refresh();
  return [h('div',{class:'pz-body ha-body'},view,side),footer];
}
