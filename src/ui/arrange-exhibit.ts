import { plantForms } from './plant-forms.ts';
import type { PlantForm } from '../core/plant-forms.ts';
import { reefPalette, type ReefPatch, type Seascape } from '../sim/reef.ts';
import { designSpecies } from '../sim/coastal.ts';
import type { BuildingId, PropId, Rot } from '../core/types.ts';
import { canClump, growsOn, PLANT_SIZES } from '../core/roots.ts';
import { isLedgeStone, LEAPERS } from '../core/ledge.ts';
import { ROCK_BASKERS } from '../core/wildlife.ts';
import { BUILDINGS, PROPS, SPECIES } from '../content/index.ts';
import { arrange, arrangeReef, footprint, movable, type ArrangeTool, type Layout } from '../sim/arrange-exhibit.ts';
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
import { letterCode } from './shortcuts.ts';
import { plural } from './text.ts';

export function arrangeExhibit(app:App,source:Enclosure,turn:Rot,flip:boolean,showAnimals:boolean,done:(a?:Arrangement)=>void,openReef=false){
  const sim=app.sim(),p={...source};
  const start=habitatPrint(sim,p);
  if(!start)return h('div',null,'Choose an enclosure shape first.',btn('Back',()=>done()));
  let layout:Layout=start;
  const leaves=plantMenu(sim,designSpecies(p),start.print.soil);
  const beds=reefPalette(sim,p,layout), fresh=start.print.rooms[0].salinity==='fresh';
  const patch:ReefPatch={kind:beds[0]?.key??'clear',wide:false};
  const groups=['Move','Plants','Rocks',...(beds.length?['Reef' as const]:[]),'Clear'] as const;
  type Mode=typeof groups[number];
  const greens=[...leaves.canopy,...leaves.undergrowth];
  const tank=!!start.print.rooms[0].salinity;
  // Put pond specialists within reach, without duplicating plants that
  // suit either surface. A dry habitat or a tank needs no extra headings.
  const ponds=tank?[]:greens.filter(id=>!growsOn(PROPS[id],null));
  const shore=(id:PropId)=>PROPS[id].needs==='any'||PROPS[id].needs==='bank';
  const sections=ponds.length?[
    {name:'Pond plants',mark:'wave',ids:ponds},
    {name:'Land or pond',mark:'leaf',ids:greens.filter(shore)},
    {name:'Dry ground',mark:'tree',ids:greens.filter(id=>!shore(id)&&growsOn(PROPS[id],null))},
  ] as const:[];
  let fixtures=movable(layout),selected=fixtures[0];
  let mode:Mode=openReef&&beds.length?'Reef':fixtures.length?'Move':greens.length?'Plants':leaves.stone.length?'Rocks':'Clear';
  const past:Arrangement[]=[],future:Arrangement[]=[];
  const positions=():Arrangement=>p.arrangement??{furnishings:[],plants:[]};
  const plant:Record<string,PropId>={Plants:ponds[0]??greens[0],Rocks:leaves.stone[0]};
  let scale:number=PLANT_SIZES.medium,clump=false;
  const forms:Partial<Record<PropId,PlantForm>>={};
  let palette:ReturnType<typeof plantForms>|undefined;
  const grouping=()=>mode==='Plants'&&canClump(PROPS[plant.Plants]);
  const tool=():ArrangeTool=>mode==='Move'&&selected?{move:selected}:mode==='Reef'?{plant:null,reef:patch}:{
    plant:mode==='Clear'?null:plant[mode]??null,form:forms[plant[mode]],scale,clump:clump&&grouping(),
  };
  const verb=app.touch()?'Tap':'Click';
  const sizes=Object.entries(PLANT_SIZES).map(([key,value])=>{
    const label=key[0].toUpperCase()+key.slice(1);
    return {value,button:btn(label,()=>{scale=value;showTools();},{title:label+' · '+Math.round(value*100)+'%'})};
  });
  const bunch=btn('Group of 3',()=>{clump=!clump;showTools();},{
    title:'Fill three corners of a tile. Turn the group to leave a gap on the other side.',
  });
  const options=h('div',{class:'ha-size pz-tabs',role:'group','aria-label':'Size and grouping'},
    h('span',null,'Size'),sizes.map(s=>s.button),bunch);
  const variants=h('div',{class:'ha-forms'});
  const note=h('div',{class:'pz-hint',role:'status'});
  const shelf=h('div',{class:'ha-shelf'}),description=h('p');
  const animalInfo=h('div',{class:'hp-brush-ratings'});
  const count=h('b'),summary=h('span');
  const map=exhibitMap({place:apply,hover:tile=>footprint(layout,tool(),tile),
    selected:()=>{const t=tool();return 'move' in t?t.move.tiles:[];}});
  const image=h('img',{alt:'Arrange habitat preview',draggable:false});
  const rotate=(k:number)=>{turn=(4+turn+k)%4 as Rot;table.draw();};
  const toggle=iconBtn('grid','Show placement grid',()=>{
    const on=toggle.getAttribute('aria-pressed')!=='true';
    toggle.setAttribute('aria-pressed',String(on));map.grid(on);
  });
  toggle.setAttribute('aria-pressed','true');
  const table=modelTable(image,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Turn exhibit left',()=>rotate(-1)),toggle,h('span',null,verb+' a tile'),
    iconBtn('turnRight','Turn exhibit right',()=>rotate(1))),
    (light,large)=>app.game.view.design(turnPrint(layout.print,turn,flip),large?960:800,undefined,showAnimals,light,
      projection=>map.set({layout,projection,turn,flip})));
  table.el.classList.add('ha-table');image.after(map.canvas);
  const modes=groups.map(key=>btn(key==='Reef'&&fresh?'Beds':key,()=>{if(mode!==key)shelf.scrollTop=0;mode=key;showTools();}));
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
  function commit(result:ReturnType<typeof arrange>,message:string){
    if(typeof result==='string'){
      note.classList.add('warn');note.textContent=result;app.sfx('deny');return;
    }
    past.push(positions());if(past.length>80)past.shift();
    future.length=0;
    p.arrangement=result.arrangement;layout=result.layout;
    app.sfx('click');refresh();note.textContent=message;
  }
  function apply(tile:number){
    const action=tool();
    // Selecting the same spot turns just this item, even after
    // resuming the editor or viewing a mirror image of the enclosure.
    let turning=false,changing=false;
    if('plant' in action&&action.plant){
      const {x,y,w,h}=layout.frame,width=layout.print.w;
      const at=positions().plants.find(spot=>spot.id===action.plant&&
        (y+Math.floor(spot.y*h))*width+x+Math.floor(spot.x*w)===tile);
      const live=at&&layout.print.plants.find(q=>q.def===action.plant&&
        Math.floor(q.y)*width+Math.floor(q.x)===tile);
      if(live){
        changing=action.scale!==live.scale||!!at.clump!==!!action.clump||at.form!==action.form;
        if(changing)action.rot=live.rot;
        else{
          const step=action.clump?Math.PI/2:Math.PI/4;
          action.rot=(live.rot+(flip?step:2*Math.PI-step))%(Math.PI*2);
          turning=true;
        }
      }else if(isLedgeStone(action.plant)||action.plant==='basking_branch')action.rot=0;
    }
    commit(arrange(sim,p,layout,action,tile),'move' in action?BUILDINGS[action.move.id].name+' moved.':
      action.reef?action.reef.kind==='clear'?'Channel cleared.':beds.find(b=>b.key===patch.kind)?.name+' planted. Use Plants to edit each tile.':
      action.plant?PROPS[action.plant].name+(action.clump?' × 3':'')+(turning?' turned.':changing?' updated.':' placed.')+
        ' '+verb+' the same tile to turn it.':'Tile cleared of plants and rocks.');
  }
  const cell=(id:BuildingId|PropId,title:string,selected:boolean,pick:()=>void)=>
    h('button',{class:'sample-tile',title,'aria-label':title,'aria-pressed':String(selected),onclick:pick},
      h('span',{class:'sample-sketch'},app.portrait(mode==='Move'?'building':'prop',id)),
      h('span',{class:'sample-name'},title));
  function showTools(){
    modes.forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(groups[i]===mode));
      b.disabled=groups[i]==='Move'?!fixtures.length:groups[i]==='Plants'?!greens.length:groups[i]==='Rocks'&&!leaves.stone.length;
    });
    note.classList.remove('warn');
    const y=shelf.scrollTop;
    options.hidden=mode!=='Plants'&&mode!=='Rocks';
    variants.hidden=options.hidden;
    if(!variants.hidden){
      const id=plant[mode];
      if(palette?.id!==id){
        palette=plantForms(app,id,form=>{
          forms[id]=form;
          palette!.select(form);
        });
        fill(variants,palette.el);
      }
      palette.select(forms[id]);
    }
    bunch.hidden=!grouping();
    bunch.setAttribute('aria-pressed',String(clump&&grouping()));
    for(const {value,button} of sizes)button.setAttribute('aria-pressed',String(value===scale));
    if(mode==='Move'){
      description.textContent='Choose a shelter or toy, then select a new spot. Gold marks its current location.';
      fill(shelf,fixtures.map(f=>{
        const many=fixtures.some(b=>b!==f&&b.id===f.id);
        const label=BUILDINGS[f.id].name+(many?' '+(f.index+1):'');
        return cell(f.id,label,f===selected,()=>{selected=f;showTools();});
      }));
      note.textContent=selected?BUILDINGS[selected.id].blurb:'Add a shelter or toys under Enrichment first.';
    }else if(mode==='Reef'){
      description.textContent='Shape the whole tank or '+verb.toLowerCase()+' a tile to plant a patch. Each step can be undone.';
      const scene=(key:Seascape,label:string,hint:string)=>btn(label,()=>{
        commit(arrangeReef(sim,p,layout,key),label+' planted. '+hint);
      },{title:'Replace all planting. '+hint});
      const option=(label:string,pressed:boolean,select:()=>void)=>{
        const b=btn(label,()=>{select();showTools();});
        b.setAttribute('aria-pressed',String(pressed));return b;
      };
      fill(shelf,h('h4',{class:'ha-section'},icon('wave'),'Replace all planting'),
        h('div',{class:'ha-bed-row'},
          scene('channel','Channel','Two banks frame a winding swim lane.'),
          scene('lagoon','Lagoon','A ring around open water.'),
          scene('islets','Islands','Three outcrops with gaps for swimming.'),
          scene('forest','Forest','Taller plants rise at the back, leaving a long pool by the glass.'),
          scene('cove','Cove','A sheltered bay opens towards the viewing path.'),
          scene('ridges','Ridges','A narrow pass links two winding reefs.')),
        h('h4',{class:'ha-section'},icon('leaf'),'Paint a patch'),
        h('div',{class:'ha-bed-row'},
          option('Small',!patch.wide,()=>patch.wide=false),
          option('Large',patch.wide,()=>patch.wide=true),
          option('Clear lane',patch.kind==='clear',()=>patch.kind='clear')),
        beds.map(b=>cell(b.icon,b.name,b.key===patch.kind,()=>{patch.kind=b.key;showTools();})));
      note.textContent=patch.kind==='clear'?'Keep this area open for swimming.':
        (beds.find(b=>b.key===patch.kind)?.name??'Planting')+' · '+(patch.wide?'5':'3')+' tiles wide. Shelters and toys stay in place.';
    }else if(mode==='Clear'){
      description.textContent=verb+' a tile to remove its plants or rocks. It stays clear when you shuffle the landscape.';
      fill(shelf);
      note.textContent='To remove a shelter or toy, return to Enrichment.';
    }else{
      const choices=mode==='Plants'?greens:leaves.stone;
      description.textContent=clump&&grouping()?'Replace a tile with three plants. Turn the group to move the gap.':
        'Choose a '+(mode==='Plants'?'plant':'rock')+', then a tile to replace its planting.';
      const card=(id:PropId)=>cell(id,PROPS[id].name,plant[mode]===id,()=>{plant[mode]=id;showTools();});
      if(mode==='Plants'&&sections.length){
        fill(shelf,sections.flatMap(({name,mark,ids})=>ids.length?[
          h('h4',{class:'ha-section'},icon(mark),name),...ids.map(card),
        ]:[]));
      }else fill(shelf,choices.map(card));
      const id=plant[mode];
      note.textContent=id==='basking_branch'?'Leave a clear approach for a tree boa, iguana or chameleon. '+verb+' again to turn it.':
        isLedgeStone(id)&&LEAPERS.has(p.species)?'Leave dry ground beside it to leap from. '+verb+' again to turn it.':
        isLedgeStone(id)&&ROCK_BASKERS.has(p.species)?'A warm perch for basking. '+verb+' again to turn it.':
        PROPS[id].name+' · '+(tank?'Tank':shore(id)?(PROPS[id].salinity==='fresh'?'Land or freshwater pond':'Land or pond'):
          PROPS[id].needs==='tidal'?'Saltwater pond':PROPS[id].needs==='water'?(PROPS[id].salinity==='fresh'?'Freshwater pond':'Pond'):'Dry ground')+'. '+verb+' again to turn.';
    }
    shelf.scrollTop=y;map.draw();
  }
  function refresh(){
    fixtures=movable(layout);
    selected=fixtures.find(q=>q.id===selected?.id&&q.index===selected.index)??fixtures[0];
    if(mode==='Move'&&!selected)mode=greens.length?'Plants':leaves.stone.length?'Rocks':'Clear';
    const a=positions(),n=a.furnishings.length+a.plants.length;
    count.textContent=n?plural(n,'custom spot'):'Automatic layout';
    summary.textContent=tank&&a.plants.length>=layout.area-fixtures.reduce((n,b)=>n+b.tiles.length,0)?'Planting and open lanes saved in the layout.':'Other tiles fill in automatically.';
    undo.disabled=!past.length;redo.disabled=!future.length;reset.disabled=!n;
    fill(animalInfo,[...plannedCare(sim,layout.print)].map(([id,fit])=>h('span',{title:SPECIES[id].name+' suitability'},
      app.portrait('species',id),markOf(fit.score))));
    showTools();table.draw();
  }
  const view=h('div',{class:'pz-view'},table.el,
    h('div',{class:'ha-history'},undo,redo,reset));
  const side=h('div',{class:'pz-right'},h('h3',null,icon('move'),'Arrange exhibit'),
    h('div',{class:'pz-tabs',role:'group','aria-label':'Arrangement tools'},modes),
    description,options,variants,shelf,note,animalInfo);
  const footer=h('div',{class:'pz-footer'},h('div',null,count,summary),
    btn('Cancel',()=>done()),btn('Use layout',()=>done(positions()),{kind:'main',icon:'check'}));
  refresh();
  const body=h('div',{class:'pz-body ha-body'},view,side);
  body.onkeydown=e=>{
    if(e.altKey||e.defaultPrevented)return;
    if(e.ctrlKey||e.metaKey){
      const code=letterCode(e);
      if(code==='KeyZ'&&!e.shiftKey)undo.click();
      else if(code==='KeyY'||code==='KeyZ'&&e.shiftKey)redo.click();
      else return;
    }else if(e.code==='KeyQ'||e.code==='KeyE')rotate(e.code==='KeyQ'?-1:1);
    else if(e.code==='KeyG')toggle.click();
    else return;
    e.preventDefault();e.stopPropagation();
  };
  return [body,footer];
}
