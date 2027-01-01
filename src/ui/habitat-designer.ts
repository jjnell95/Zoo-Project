import { TANK_DEPTHS, DEPTH_NAME, tankDepth } from '../core/tank-depth.ts';
import { FILTERS, TANK_LIGHTS } from '../core/tank-light.ts';
import { habitatPool } from './shore-editor.ts';
import { WATER_SHAPES } from '../sim/pools.ts';
import { exhibitRow, type RowEdit } from './exhibit-row.ts';
import { forageMenus } from '../core/foraging.ts';
import { fitGap } from './fit-gap.ts';
import type { SiteMark } from '../sim/park-footprint.ts';
import { OPENINGS, PATTERNS } from '../sim/plant-beds.ts';
import { designSpecies, homeSpecies, pinniped } from '../sim/coastal.ts';
import type { Rot, Sim, SpeciesId, TerrainId } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { cleanText } from '../core/text.ts';
import { plantMenu, type Layer } from '../sim/exhibit-plants.ts';
import { BARRIERS, BUILDINGS, PROPS, SPECIES, SPECIES_IDS, PATHS, PATH_IDS, EDGINGS, EDGING_IDS, TERRAIN } from '../content/index.ts';
import { MOST_WORDS } from '../sim/signs.ts';
import { groupPlan, careBreakdown, markOf } from './exhibit-plan.ts';
import { tryExhibit } from '../sim/exhibit-trial.ts';
import { plannedCare } from '../sim/planned-care.ts';
import { canAdoptFamily, dependents, plannedNumber, suggestedGroup } from '../sim/adoption.ts';
import { groupCounts } from './group-counts.ts';
import { sharedTerrain } from '../sim/community.ts';
import { furnishExhibit } from './exhibit-furnishings.ts';
import { sharedFences, furnishings, fenceExclusion } from '../sim/habitats.ts';
import { sketchCourse } from './lure-course.ts';
import { sketchLanes } from '../sim/lure-lane.ts';
import { sketchFence } from './exhibit-fence.ts';
import { draftSections, fenceStats } from '../sim/exhibit-fence.ts';
import { arrangeExhibit } from './arrange-exhibit.ts';
import { habitatHills } from './habitat-hills.ts';
import { paintHabitat } from './habitat-paint.ts';
import { habitatSketch } from './habitat-sketch.ts';
import { animalPicker, sampleField } from './samples.ts';
import { edgeArt } from './builder-art.ts';
import { icon } from './icons.ts';
import { modelTable } from './model-table.ts';
import { inspectDrawing } from '../sim/footprint.ts';
import { newEnclosure, habitatSize, habitatPrint, pinInSketch, gridFor, spaceForGroup, SHAPES, WALKS, type Enclosure } from '../sim/habitat-print.ts';
import { printCost, turnPrint, soundPrint } from '../sim/blueprint.ts';
import type { App, HabitatTarget } from './app.ts';
import { btn, iconBtn, speciesName } from './parts.ts';
import { browseNature } from './nature-plans.ts';
import { keepPrint } from './blueprints.ts';
import { h, fill, type Child } from './dom.ts';
import { BIOME, money, plural } from './text.ts';

const drafts=new WeakMap<Sim|HabitatTarget|RowEdit,Enclosure>();
const sites=new WeakMap<Enclosure,SiteMark>();
const comparing=new WeakMap<HabitatTarget,{turn:Rot;flip:boolean;adopt:boolean}>();
const replaced=new WeakMap<Sim|HabitatTarget|RowEdit,{plan:Enclosure;turn:Rot;flip:boolean}>();
const names=[...SPECIES_IDS].sort((a,b)=>SPECIES[a].name.localeCompare(SPECIES[b].name));
let serial=0;
const keys=<T extends object>(obj:T)=>Object.keys(obj) as (keyof T)[];

export function habitatDesigner(app:App,close:()=>void,pick?:SpeciesId,target?:HabitatTarget,editing?:RowEdit,findSpace:boolean|'walk'=false):HTMLElement {
  const sim=app.sim(), available=names.filter(id=>sim.canBuy(id).ok);
  const key=editing??(target?.nextTo?target:sim);
  const previous=editing?.draft??drafts.get(key),comparison=target&&comparing.get(target);
  const tank=target?.nextTo&&sim.d.byId.exhibit(target.nextTo)?.tank;
  const goals=sim.state.design?.wishlist??[];
  const population=new Map<SpeciesId,number>();
  for(const a of sim.state.animals)population.set(a.species,1+(population.get(a.species)??0));
  const fallback=tank&&available.includes('clownfish')?'clownfish':goals.find(id=>available.includes(id)&&!population.has(id))??(available.includes('zebra')?'zebra':available[0]);
  if(!fallback)return h('p',null,'No species are available to adopt yet. Check the research page.');
  let p=previous&&(!pick||previous.species===pick)?previous:newEnclosure(sim,pick??fallback);
  if(!previous&&target?.nextTo)Object.assign(p,{shape:'box',walk:'front',wide:false,...habitatSize(p.species,'box')});
  drafts.set(key,p);
  const layers:Layer[]=['canopy','undergrowth','stone'];
  const tabs=['Animals','Enclosure','Terrain','Enrichment','Paths'] as const;
  let draft:Blueprint|undefined, tab:typeof tabs[number]|'Suitability'|'Planting'='Animals', turn:Rot=comparison?.turn??0, flip=editing?.flip??comparison?.flip??false;
  const art=h('img',{alt:'Habitat model',draggable:'false'});
  let activeGroup:SpeciesId|undefined;
  const controls=h('div',{class:'pz-controls'});
  const rating=btn('Suitability',()=>{tab='Suitability';render();},{cls:'hp-rating'});
  let results:ReturnType<typeof plannedCare>=new Map();
  const hint=h('div',{class:'pz-hint',role:'status'}),dim=h('span'),status=h('b'),area=h('span');
  const notice=h('span',{class:'pz-notice',role:'status'});
  const name=h('input',{type:'text',value:p.name,'aria-label':'Habitat name',maxlength:MOST_WORDS,autocomplete:'off',placeholder:'Habitat name'});
  const animal=h('div',{class:'hp-species'});
  const adopt=h('input',{type:'checkbox'});adopt.checked=comparison?.adopt??true;
  const save=btn('Save blueprint',()=>{
    if(!draft)return;
    const r=keepPrint(draft,draft.name);
    if(typeof r==='string'){notice.textContent=r;app.sfx('deny');return;}
    save.disabled=true;notice.textContent='Saved in Blueprints';app.sfx('good');
  },{icon:'save'});
  const place=btn(editing?'Use in walk':target?.nextTo?'Compare sites':target?'Find sites':'Place habitat',()=>{
    if(!draft)return;
    if(editing){editing.finish(p,flip);return;}
    if(target){
      if(target.nextTo)comparing.set(target,{turn,flip,adopt:adopt.checked});
      close();target.preview(draft,adopt.checked);return;
    }
    close();app.dock('blueprints');
    app.tools.take({id:'he'+(++serial),print:draft,edits:sim.edits,adopt:adopt.checked});
    app.toast('Choose a site. Rotate with R or mirror with F. Adopt after building.');
  },{kind:'main',icon:'check'});
  const mirror=iconBtn('flip','Mirror habitat',()=>{flip=!flip;update();});
  function rotate(d:number){turn=(4+turn+d)%4 as Rot;update();}
  let start=0;
  art.onpointerdown=e=>{art.setPointerCapture(e.pointerId);start=e.clientX;};
  art.onpointermove=e=>{if(art.hasPointerCapture(e.pointerId)&&Math.abs(e.clientX-start)>48){
    rotate(e.clientX>start?1:-1);start=e.clientX;
  }};
  name.oninput=()=>{p.name=cleanText(name.value,MOST_WORDS);update(false);};
  name.onblur=()=>{name.value=p.name||SPECIES[p.species].name;};
  function changeSpecies(id:SpeciesId) {
    if(p.species===id)return;
    const before=p;
    activeGroup=undefined;
    p=newEnclosure(sim,id);
    for(const k of ['walk','surface','edging','wide','followFence','lamps','sign','benches','shape'] as const) Object.assign(p,{[k]:before[k]});
    if(before.drawing) Object.assign(p,{drawing:before.drawing,width:before.width,depth:before.depth});
    else Object.assign(p,habitatSize(id,p.shape));
    drafts.set(key,p);
    const site=sites.get(before);
    if(site)sites.set(p,site);
    name.value=p.name;
    showAnimal();render();app.sfx('animal',{species:id});
  }
  const species=h('select',{'aria-label':'Habitat species',onchange:()=>changeSpecies(species.value as SpeciesId)},
    available.map(id=>h('option',{value:id,selected:id===p.species},SPECIES[id].name)));
  const family=h('small'), portrait=animalPicker(app,species,available);
  fill(animal,portrait,h('div',null,species,
    h('div',{class:'hp-study'},family,btn('Preview',()=>{
      const g=p.groups?.[p.species];
      app.study(p.species,{family:g?!!dependents(g):p.family&&canAdoptFamily(p.species),sex:g?.females?'f':'m'});
    },{icon:'eye',title:'Preview animal'}))));
  function wantedAnimals(){
    if(!goals.length)return null;
    const current=goals.filter(id=>population.has(id)).length;
    const menu=h('select',{'aria-label':'Planned animals'},!goals.includes(p.species)&&h('option',{value:''},'Choose an animal'),
      goals.map(id=>{
        const count=population.get(id),disabled=!available.includes(id);
        const status=disabled?' · Locked':count?' · '+count+' here':'';
        return h('option',{value:id,selected:id===p.species,disabled},SPECIES[id].name+status);
      }));
    menu.onchange=()=>{
      if(!menu.value)return;
      species.value=menu.value;
      species.dispatchEvent(new Event('change'));
    };
    return h('label',{class:'hp-wanted'},icon('paw'),h('b',null,'My plan · '+current+'/'+goals.length),menu);
  }
  function showAnimal(){
    const n=plannedNumber(p.species,p.groups);
    family.textContent=BIOME[SPECIES[p.species].biome]+' · '+n+' '+speciesName(p.species,n);
  }
  function update(redraw=true) {
    notice.textContent='';
    gap.querySelector('span')!.textContent=sites.has(p)?'Review site':'Fit a gap';
    if(editing)Object.assign(p,{walk:'front',wide:false,followFence:false,surface:editing.draft.surface,edging:editing.draft.edging});
    const layout=habitatPrint(sim,p);
    draft=layout?turnPrint(layout.print,turn,flip):undefined;
    const valid=draft && soundPrint(draft);
    place.disabled=save.disabled=watch.disabled=!valid;
    mirror.setAttribute('aria-pressed',String(flip));
    feeding.textContent=!p.feedingSpot?'Use Test habitat to try a feeding spot.':
      draft?.rooms[0].feedingSpot!==undefined?'Feeding spot saved.':'The feeding spot is blocked. Staff will choose another spot.';
    resetMeal.hidden=!p.feedingSpot;
    const shortage=layout?layout.need-layout.area:0;
    const sp=homeSpecies(p.species,!p.shore),reason=sim.canBuy(p.species).reason;
    rating.disabled=!valid;
    if(!draft || !layout || !valid) {
      results.clear();fill(rating,'No rating');
      const issue=p.drawing?inspectDrawing(gridFor(p)).issue:'';
      hint.textContent=issue?issue+' Choose Edit shape or change the dimensions.':
        layout?'Choose a larger footprint for the furnishings.':'Research a suitable barrier for this species.';
      hint.classList.add('warn');
      status.textContent='No layout';area.textContent=dim.textContent='';table.clear();return;
    }
    if(redraw){
      results=plannedCare(sim,draft);
      const worst=Math.min(...[...results.values()].map(f=>f.score));
      const word=results.size>1?'Lowest suitability':'Suitability';
      fill(rating,markOf(worst),h('span',null,word),icon('right'));
      rating.setAttribute('aria-label','View suitability ratings');
      rating.title='See the score for each species and what to improve';
      rating.setAttribute('aria-pressed',String(tab==='Suitability'));
    }
    const cost=printCost(draft);
    status.textContent=sim.state.freeBuild?'Unlimited funds':'Up to '+money(cost);
    area.textContent=plural(layout.area,'habitat tile')+' · '+plural(draft.plants.length,'plant');
    dim.textContent=draft.w+' × '+draft.h+' tiles';
    if(target && !target.nextTo && p.walk==='none')place.disabled=true;
    const stands=draft.stands;
    const wet=draft.soil.filter(t=>t&&TERRAIN[t].water).length;
    const full=sp.water!=='aquatic'&&wet>=layout.area;
    const noSalt=p.shore&&!draft.soil.some(t=>t&&TERRAIN[t].water==='salt');
    if(full)place.disabled=save.disabled=watch.disabled=true;
    if(noSalt)watch.disabled=true;
    const low=[...results].sort((a,b)=>a[1].score-b[1].score)[0];
    const advice=low&&low[1].score<85?[...low[1].parts].sort((a,b)=>a.score-b.score).find(t=>t.advice)?.advice:undefined;
    if(p.shore)area.textContent=plural(layout.area-wet,'land tile')+' · '+plural(wet,'water tile');
    else if(p.paint&&sp.water!=='aquatic')area.textContent+=' · '+Math.round(wet/layout.area*100)+'% water';
    const missed=[...p.shelter?[p.shelter]:[],...p.toys??[]].find(id=>!stands.some(b=>b.def===id));
    const reel=draft.stands.find(q=>q.def==='lure_reel'),paths=reel&&sketchLanes(draft,reel);
    const blocked=paths&&!(reel?.course?paths.valid(reel.course):paths.automatic());
    const warning=noSalt?'Paint some salt water under Terrain before inviting animals.':full?'Leave some dry ground. Use Paint terrain to change the shoreline.':missed?'No room for '+BUILDINGS[missed].name+'. Increase the enclosure size or change the layout.':target && !target.nextTo && p.walk==='none'?'Add a viewing path under Paths to link the habitat to '+target.name+'.':
      blocked?'Chase course blocked. Choose a start under Enrichment or move the reel.':
      reason || (shortage>0?'Add '+plural(shortage,'tile')+' for this group, or choose Fit group.':
      sp.water==='aquatic' && !p.filter?'Build near a water filter or add one under Terrain.':
      advice?SPECIES[low[0]].name+' · '+advice:
      p.walk!=='none'&&!fenceStats(draftSections(layout.print,[]),new Map(layout.print.fence)).open?
        'No clear viewing panels by a path. Choose '+(sp.water==='aquatic'?'Tank walls':'Fence sections')+' to add one.':
      !p.foliage && sp.water!=='aquatic'?'You can plant the enclosure by hand after building.':'');
    hint.textContent=warning||(target?.nextTo?'Compare shared fences and viewing paths beside '+target.name+'.':target?'Preview sites a short walk from '+target.name+'. You can compare them before building.':
      p.neighbors?.length?'This layout fits the selected groups. You can adopt them separately after building.':
      p.groups?'This layout fits your group. Place the exhibit to adopt the animals.':
      'This layout fits a starter group. Place the enclosure first, then adopt the animals.');
    hint.classList.toggle('warn',!!warning);
    if(redraw)table.draw();
  }
  const field=(title:Child,...kids:Child[])=>h('label',null,h('span',null,title),...kids);
  const grid=(...kids:Child[])=>h('div',{class:'pz-choices'},...kids);
  function choose<T extends string|number|null|undefined>(label:string,items:readonly T[],current:T,word:(v:T)=>string,set:(v:T)=>void,picture?:(v:T)=>Child) {
    const menu=h('select',{'aria-label':label},items.map(v=>h('option',{value:v==null?'':String(v),selected:v===current},word(v))));
    menu.onchange=()=>{set(items[menu.selectedIndex]);update();};
    return picture?sampleField(label,menu,items,picture):field(label,menu);
  }
  function check(label:string,k:'hills'|'wide'|'filter'|'sign'|'lamps'|'benches'|'followFence') {
    const el=h('input',{type:'checkbox'});el.checked=!!p[k];
    el.onchange=()=>{p[k]=el.checked;update();};
    return h('label',null,el,label);
  }
  const slider=(label:string,k:'width'|'depth'|'foliage'|'rocks')=>{
    const size=k==='width'||k==='depth',factor=size?1:100;
    const value=()=>String(Math.round(p[k]*factor))+(size?'':'%');
    const amount=h('b',null,value());
    const el=h('input',{type:'range','aria-label':label,min:size?p.drawing?4:5:0,max:size?28:160,step:size?1:10,value:Math.round(p[k]*factor)});
    el.oninput=()=>{p[k]=Number(el.value)/factor;amount.textContent=value();update();};
    return field([label,amount],el);
  };
  const pages=tabs.map(word=>btn(word,()=>{activeGroup=undefined;tab=word;render();app.sfx('click');}));
  // A shoreline and a deep tank need different plants, fences and
  // equipment. Keep both designs when comparing them in the same draft.
  const waterDrafts=new WeakMap<Enclosure,Partial<Enclosure>>();
  function changeWater(shore:boolean){
    if(!!p.shore===shore)return;
    const saved=waterDrafts.get(p),keep:Partial<Enclosure>={};
    for(const k of ['arrangement','paint','elevations','shelter','toys','course','filter','sections','water','poolPlan','feedingSpot',
      'fence','window','canopy','undergrowth','stone'] as const){
      if(k in p)Object.assign(keep,{[k]:p[k]});
      delete p[k];
    }
    waterDrafts.set(p,keep);
    p.shore=shore;
    p.filter=!shore;
    if(saved)Object.assign(p,saved);
    else if(shore)p.window=sharedFences(sim,homeSpecies(p.species,false),designSpecies(p).slice(1)).find(b=>b.id==='glass_wall')?.id;
  }
  function waterLevel() {
    const residents=designSpecies(p);
    const natural=Object.entries(sharedTerrain(residents,Math.max(1,p.width*p.depth))).reduce((sum,[k,n])=>
      sum+(TERRAIN[k as TerrainId].water?n:0),0);
    const initial=Math.round((p.water??natural)*100);
    const value=h('b',null,initial+'%');
    const range=h('input',{type:'range','aria-label':'Pool size',min:0,max:Math.max(90,initial),step:1,value:initial});
    const reset=btn('Recommended',()=>{delete p.water;render();});
    reset.disabled=p.water===undefined;
    range.oninput=()=>{value.textContent=range.value+'%';p.water=+range.value/100;reset.disabled=false;update();};
    return h('div',{class:'hp-water'},field([p.paint?'Automatic pool':'Pool size',value],range),reset);
  }
  const arrangeButton=()=>btn('Arrange in 3D',()=>arrange(),{icon:'move',cls:'ha-open'});
  function render() {
    pages.forEach((b,i)=>b.setAttribute('aria-pressed',String(tabs[i]===(tab==='Planting'?'Terrain':tab))));
    const [sp,...others]=designSpecies(p),tank=sp.water==='aquatic';
    const coast=()=>{
      if(!pinniped(p.species))return null;
      if(others.some(q=>!pinniped(q.id)))return h('small',null,'Your companions need a tank. Remove them to design a shore.');
      return choose('Water habitat',['shore','tank'] as const,p.shore?'shore':'tank',
        k=>k==='shore'?'Beach and saltwater pool':'Deep aquarium tank',k=>{
          changeWater(k==='shore');render();
        });
    };
    const fences=sharedFences(sim,sp,others).map(b=>b.id);
    const layersAvailable=plantMenu(sim,[sp,...others]);
    const menus=forageMenus([sp,...others].map(q=>q.id));
    const planting=(label:string,key:Layer)=>{
      const list=layersAvailable[key];
      if(!list.length)return null;
      const selection=p[key]===null?'none':p[key]??'auto';
      return choose(label,['auto' as const,...list,'none' as const],selection,
        k=>k==='auto'?'Automatic':k==='none'?'None':PROPS[k].name+(menus.some(food=>food(k))?' · Foraging':''),
        k=>p[key]=k==='auto'?undefined:k==='none'?null:k,
        k=>k==='auto'?icon('brush'):k==='none'?icon('minus'):app.portrait('prop',k));
    };
    const size=(large:boolean)=>{
      if(!p.drawing)Object.assign(p,habitatSize(p.species,p.shape,large,p.neighbors,p.groups));
      else {
        const {w,h}=p.drawing;
        const goal=spaceForGroup(p.species,p.neighbors,p.groups)*(large?1.76:1.15);
        for(let n=Math.max(w,h);n<=28;n++){
          p.width=Math.round(n*w/Math.max(w,h));p.depth=Math.round(n*h/Math.max(w,h));
          if(inspectDrawing(gridFor(p)).area>=goal)break;
          if(n===28)p.width=p.depth=28;
        }
      }
      render();
    };
    const shapes=p.drawing?{...SHAPES,drawn:'Hand-drawn'}:{...SHAPES};
    function expand(){
      if(p.drawing)return;
      const fit=habitatSize(p.species,p.shape,false,p.neighbors,p.groups);
      p.width=Math.max(fit.width,p.width);
      p.depth=Math.max(fit.depth,p.depth);
    }
    if(tab==='Animals'&&activeGroup){
      const id=activeGroup;
      const members=[p.species,...p.neighbors??[]];
      const switches=members.map(one=>{
        const count=h('b',null,plannedNumber(one,p.groups));
        const b=h('button',{'aria-pressed':String(one===id),'aria-label':'Edit group for '+SPECIES[one].name,
          onclick:()=>{activeGroup=one;render();}},app.portrait('species',one),h('span',null,SPECIES[one].name),count);
        return {b,count};
      });
      const editor=groupCounts(app,id,{
        initial:p.groups?.[id]??suggestedGroup(id,p.family),
        change:g=>{
          const old=plannedNumber(id,p.groups);
          p.groups={...p.groups,[id]:g};
          const n=plannedNumber(id,p.groups);
          switches[members.indexOf(id)].count.textContent=String(n);
          if(old<n)expand();
          showAnimal();update();
        },
        done:()=>{activeGroup=undefined;render();}
      });
      fill(controls,members.length>1&&h('div',{class:'hp-care-tabs gc-switches'},switches.map(t=>t.b)),editor);
    }else if(tab==='Animals'){
      fill(controls,wantedAnimals(),coast(),groupPlan(app,p,next=>{
        const adding=next.length>(p.neighbors?.length??0);
        if(p.groups){
          for(const id of p.neighbors??[])if(!next.includes(id))delete p.groups[id];
          if(!Object.keys(p.groups).length)delete p.groups;
        }
        p.neighbors=next;
        const items=furnishings(sim,[sp,...next.map(id=>homeSpecies(id,tank))]);
        const beds=plantMenu(sim,[sp,...next.map(id=>homeSpecies(id,tank))]);
        for(const key of layers)if(p[key]&&!beds[key].includes(p[key]!))delete p[key];
        if(p.toys)p.toys=p.toys.filter(id=>items.toys.includes(id));
        if(p.shelter&&!items.shelters.includes(p.shelter))delete p.shelter;
        const safe=sharedFences(sim,sp,next.map(id=>homeSpecies(id,tank)));
        if(!safe.some(b=>b.id===p.fence))delete p.fence;
        if(!safe.some(b=>b.id===p.window))delete p.window;
        if(adding){
          app.sfx('animal',{species:next.at(-1)});
          expand();
        }
        render();
      },()=>{showAnimal();render();},()=>{activeGroup=p.species;render();}));
    }else if(tab==='Enclosure')fill(controls,
      h('div',{class:'hp-shape'},choose<keyof typeof SHAPES|'drawn'>('Shape',keys(shapes),p.drawing?'drawn':p.shape,
        k=>k==='drawn'?'Hand-drawn':SHAPES[k],k=>{if(k!=='drawn'){p.shape=k;delete p.drawing;render();}}),
        btn(p.drawing?'Edit shape':'Draw shape',sketch,{icon:'brush'})),
      grid(slider('Width','width'),slider('Depth','depth')),
      h('div',{class:'hp-sizes'},btn('Fit group',()=>size(false)),btn('Reserve size',()=>size(true))),
      choose(tank?'Back wall':'Back fence',[undefined,...fences],p.fence,id=>id?BARRIERS[id].name:'Automatic',id=>p.fence=id,id=>id?app.portrait('barrier',id):icon('brush')),
      choose(tank?'Viewing wall':'Viewing fence',[undefined,...fences],p.window,id=>id?BARRIERS[id].name:tank?'Match back wall':'Match back fence',id=>p.window=id,id=>id?app.portrait('barrier',id):p.fence?app.portrait('barrier',p.fence):icon('wall')),
      !tank && !fences.includes('moat') && h('small',{class:'hp-exclusion'},
        h('b',null,'Moat unavailable. '), [sp,...others].map(q=>fenceExclusion(sim,q,'moat')).find(Boolean)),
      fences.length>1&&btn(tank?'Tank walls':'Fence sections',panels,{icon:'wall',kind:'main',title:'Add viewing windows or screen individual parts of the fence'}),
      h('small',null,p.sections?'Custom panels override these settings. Restore panels to use the defaults.':
        tank&&fences.length>1?'Choose Tank walls to frame a reef, kelp forest, river or glacier with clear windows along the path.':
        fences.length>1?'The viewing fence runs along the front and right. Paint sections for a different layout.':
        'All sides use the same suitable barrier.'));
    else if(tab==='Enrichment'){
      update();
      fill(controls,arrangeButton(),h('div',{class:'hp-plant-top'},feeding,resetMeal),furnishExhibit(app,p,()=>draft,()=>update(),course,()=>results));
      return;
    }
    else if(tab==='Planting')fill(controls,
      h('div',{class:'hp-plant-top'},btn('Terrain',()=>{tab='Terrain';render();},{icon:'left'}),
        btn('Reset planting',()=>{for(const key of layers)delete p[key];p.garden='drifts';p.clearing=.26;delete p.margins;p.foliage=1;p.rocks=1;render();})),
      arrangeButton(),
      grid(choose('Planting pattern',PATTERNS,p.garden??'classic',
        k=>({drifts:'Natural drifts',backdrop:'Deep backdrop',islands:'Planted islands',low:tank?'Sea meadow':'Low meadow',classic:'Original'})[k],k=>{p.garden=k;render();}),
        p.garden!=='classic'&&choose(tank?'Swim lane':'Clearing',OPENINGS,p.clearing??.26,
          k=>k===.14?'Narrow':k===.26?'Balanced':'Wide',k=>{p.clearing=k;})),
      grid(slider('Foliage','foliage'),slider('Rocks','rocks')),
      !tank&&p.garden!=='classic'&&choose('Pond margins',['auto','all','bare'] as const,p.margins??'auto',k=>
        ({auto:'Keep painted water open',all:'Plant all suitable edges',bare:'Leave water open'})[k],k=>{p.margins=k;}),
      planting('Trees','canopy'),planting(tank?'Aquatic plants':'Ground plants','undergrowth'),planting('Rock type','stone'),
      h('small',null,menus.length?'Residents can visit plants marked Foraging. Try an invitation in Test habitat.':
        'Pick a favorite for each layer. Choose None to leave room for plants you add later.'),
      btn('Shuffle landscape',()=>{p.variation++;update();},{icon:'tree'}));
    else if(tab==='Terrain')fill(controls,coast(),
      h('div',{class:'hp-sizes hp-plant-top'},
        btn('Paint terrain',paint,{icon:'brush',kind:'main'}),
        btn('Plants and rocks',()=>{tab='Planting';render();},{icon:'tree'})),
      h('small',null,p.paint?'Painted tiles stay put when you adjust the automatic landscape.':sp.designNote),
      grid(slider('Foliage','foliage'),slider('Rocks','rocks')),
      !tank&&waterLevel(),
      tank&&choose('Water depth',TANK_DEPTHS,tankDepth(p),
        depth=>DEPTH_NAME[depth]+' · '+depth+' tiles',depth=>{p.tankDepth=depth===tankDepth()?undefined:depth;}),
      tank&&choose('Aquarium lighting',[undefined,...TANK_LIGHTS],p.tankLight,
        key=>key?FILTERS[key].name:'Natural',key=>{p.tankLight=key;}),
      !tank&&h('div',{class:'hp-sizes hp-plant-top'},
        btn('Shape water',water,{icon:'wave',kind:'main'}),
        p.poolPlan&&btn('Automatic pool',()=>{delete p.poolPlan;delete p.water;render();})),
      !tank&&p.poolPlan&&h('small',null,WATER_SHAPES[p.poolPlan.shape]+' · '+(p.poolPlan.water==='salt'?'Salt water':'Fresh water')),
      !tank&&!p.poolPlan&&choose('Pool position',['left','center','right'] as const,p.pool,k=>k==='left'?'Left':k==='right'?'Right':'Center',k=>p.pool=k),
      h('div',{class:'pz-furniture'},!tank&&[btn('Shape hills',sculpt,{icon:'smooth'}),
        (p.elevations||[p.species,...p.neighbors??[]].some(id=>SPECIES[id].relief))&&check('Hills','hills')],
        tank&&btn(sp.salinity==='fresh'?'Plant tank':'Build reef',()=>arrange(true),{icon:'wave',kind:'main'}),
        tank&&sim.unlocked(BUILDINGS.filtration_plant)&&check('Water filter','filter')),
      h('div',{class:'hp-sizes hp-plant-top'},arrangeButton(),btn('Shuffle landscape',()=>{p.variation++;update();})));
    else if(tab==='Paths')fill(controls,
      !editing&&btn('Compact layout',()=>{p.walk='front';p.wide=false;p.followFence=false;render();},{icon:'wall',title:'One path across the front. Keep both sides free to meet another exhibit.'}),
      editing?h('b',null,'Paving and width apply to the entire walk.'):choose('Viewing path',keys(WALKS),p.walk,k=>WALKS[k],k=>{p.walk=k;render();}),
      p.walk!=='none'&&[
        !editing&&choose('Paving',PATH_IDS.filter(k=>sim.unlocked(PATHS[k])),p.surface,id=>PATHS[id].name,id=>p.surface=id,id=>app.portrait('path',id)),
        !editing&&choose('Path border',[null,...EDGING_IDS],p.edging,id=>id?EDGINGS[id].name:'None',id=>p.edging=id,id=>edgeArt(id??'none')),
        h('div',{class:'pz-furniture'},!editing&&p.walk!=='ring'&&check('Follow fence','followFence'),
          !editing&&check('Double width','wide'),check('Name sign','sign'),check('Bench and bin','benches'),check('Lamp posts','lamps')),
        h('small',null,'After building, select the exhibit and choose Viewing path to connect it to the entrance.'),
      ]);
    update();
    if(tab==='Suitability')fill(controls,careBreakdown(app,results,tank));
  }
  const feeding=h('small');
  const resetMeal=btn('Reset spot',()=>{delete p.feedingSpot;update();});
  const watch=btn('Test habitat',()=>{
    if(!draft)return;
    const trial=tryExhibit(sim,draft);
    if(typeof trial==='string'){
      hint.textContent=trial;hint.classList.add('warn');app.sfx('deny');return;
    }
    const preview=draft;
    app.testExhibit(trial,table.light(),tile=>{
      const point=pinInSketch(sim,p,preview,turn,flip,tile);
      if(!point){app.toast('That feeding spot is no longer clear.');return;}
      p.feedingSpot=point;update();
      app.toast('Feeding spot saved with this habitat.','good');
    });
  },{kind:'main',icon:'play',cls:'hp-watch',title:'Watch this group explore the exhibit before you build it. No money or park time is spent.'});
  const table=modelTable(art,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Rotate habitat left',()=>rotate(-1)),watch,mirror,iconBtn('turnRight','Rotate habitat right',()=>rotate(1))),
    (light,large)=>draft&&dim.textContent?
      app.game.view.design(draft,large?960:620,undefined,adopt.checked,light):'');
  const restore=iconBtn('undo','Restore previous habitat draft',()=>{
    const before=replaced.get(key);if(!before)return;
    replaced.delete(key);
    applyDraft(before.plan,before.turn,before.flip);
  });
  restore.hidden=!replaced.has(key);
  const plans=btn('Nature plans',()=>{
    const panel=sheet.closest('.modal-body'),scroll=panel?.scrollTop;
    fill(sheet,browseNature(app,p.species,(next,rotation=0)=>{
      fill(sheet,main,foot);
      if(next){
        replaced.set(key,{plan:p,turn,flip});
        applyDraft(next,rotation,false);
      }else plans.focus({preventScroll:true});
      if(panel)panel.scrollTop=next?0:scroll??0;
    }));
    if(panel)panel.scrollTop=0;
    sheet.querySelector<HTMLButtonElement>('.hp-wild-tabs [aria-pressed=true]')?.focus({preventScroll:true});
  },{icon:'tree',title:'Find editable habitats by wildlife group or biome'});
  function applyDraft(plan:Enclosure,rotation:Rot,mirror:boolean){
    p=plan;turn=rotation;flip=mirror;tab='Animals';activeGroup=undefined;
    drafts.set(key,p);
    name.value=p.name;
    species.value=p.species;
    species.dispatchEvent(new Event('change'));
    restore.hidden=!replaced.has(key);
    showAnimal();render();
    plans.focus({preventScroll:true});
  }
  const view=h('div',{class:'pz-view'},h('div',{class:'hp-title'},name,restore,plans),table.el,h('div',{class:'hp-preview-line'},h('label',{class:'hp-adopt'},adopt,editing?'Preview animals':'Preview animals and select group after building'),rating));
  const sidebar=h('div',{class:'pz-right'},animal,h('div',{class:'pz-tabs',role:'group','aria-label':'Habitat options'},pages),controls,hint);
  adopt.onchange=()=>update();
  const main=h('div',{class:'pz-body'},view,sidebar);
  const gap=btn('Fit a gap',()=>fitOnMap(),{icon:'map',title:'Fit an enclosure between the existing fences and paths'});
  const foot=h('div',{class:'pz-footer'},h('div',null,status,h('div',{class:'hp-dimensions'},dim,area)),notice,
    editing?btn('Back to walk',()=>editing.finish(),{icon:'left'}):
      [!target&&btn('Exhibit walk',walk,{icon:'path',title:'Plan several habitats along a new or existing path (Shift + Y)'}),
        (!target||target.nextTo)&&gap],save,place);
  const sheet=h('div',{class:'hp-sheet'},main,foot);
  function walk(){
    const panel=sheet.closest('.modal-body');
    fill(sheet,exhibitRow(app,p,()=>{
      fill(sheet,main,foot);render();
      if(panel)panel.scrollTop=0;
    },close,q=>habitatDesigner(app,close,undefined,undefined,q)));
    if(panel)panel.scrollTop=0;
  }
  function course(){
    const panel=sheet.closest('.modal-body'),scroll=panel?.scrollTop;
    fill(sheet,sketchCourse(app,p,turn,flip,adopt.checked,d=>{
      if(d)p.course=d;
      else if(d===null)delete p.course;
      fill(sheet,main,foot);render();
      if(panel)panel.scrollTop=scroll??0;
    }));
    if(panel)panel.scrollTop=0;
  }
  function panels(){
    const panel=sheet.closest('.modal-body'),scroll=panel?.scrollTop;
    fill(sheet,sketchFence(app,p,turn,flip,adopt.checked,pattern=>{
      if(pattern){
        if(pattern.fence.length)p.sections=pattern;
        else delete p.sections;
      }
      fill(sheet,main,foot);render();
      if(panel)panel.scrollTop=scroll??0;
    }));
    if(panel)panel.scrollTop=0;
  }
  function arrange(reef=false){
    const panel=sheet.closest('.modal-body'),scroll=panel?.scrollTop;
    fill(sheet,arrangeExhibit(app,p,turn,flip,adopt.checked,arrangement=>{
      if(arrangement){
        if(arrangement.furnishings.length||arrangement.plants.length)p.arrangement=arrangement;
        else delete p.arrangement;
      }
      fill(sheet,main,foot);render();
      if(panel)panel.scrollTop=scroll??0;
    },reef));
    if(panel)panel.scrollTop=0;
  }
  function water(){
    const panel=sheet.closest('.modal-body'),scroll=panel?.scrollTop;
    fill(sheet,habitatPool(app,p,turn,flip,adopt.checked,()=>{
      fill(sheet,main,foot);render();
      if(panel)panel.scrollTop=scroll??0;
    }));
    if(panel)panel.scrollTop=0;
  }
  function sculpt(){
    const panel=sheet.closest('.modal-body'),scroll=panel?.scrollTop;
    fill(sheet,habitatHills(app,p,turn,flip,adopt.checked,drawing=>{
      if(drawing!==undefined){
        p.hills=true;
        if(drawing===null)delete p.elevations;
        else p.elevations=drawing;
      }
      fill(sheet,main,foot);render();
      if(panel)panel.scrollTop=scroll??0;
    }));
    if(panel)panel.scrollTop=0;
  }
  function paint(){
    const panel=sheet.closest('.modal-body'),scroll=panel?.scrollTop;
    fill(sheet,paintHabitat(app,p,adopt.checked,drawing=>{
      if(drawing){
        if(drawing.tiles.some(Boolean))p.paint=drawing;
        else delete p.paint;
      }
      fill(sheet,main,foot);render();
      if(panel)panel.scrollTop=scroll??0;
    }));
    if(panel)panel.scrollTop=0;
  }
  function fitOnMap(startWithList=false){
    const panel=sheet.closest('.modal-body');
    fill(sheet,fitGap(app,p,adopt.checked,target?.nextTo,sites.get(p),turn,flip,selection=>{
      fill(sheet,main,foot);
      if(selection){
        replaced.set(key,{plan:p,turn,flip});
        sites.set(selection.plan,selection.mark);
        applyDraft(selection.plan,selection.mark.turn,!!selection.mark.flip);
        gap.focus({preventScroll:true});
      }else{render();gap.focus({preventScroll:true});}
      if(panel)panel.scrollTop=0;
    },close,startWithList));
    if(panel)panel.scrollTop=0;
  }
  function sketch(){
    const panel=sheet.closest('.modal-body');
    fill(sheet,habitatSketch(p,drawing=>{
      const layout=habitatPrint(sim,{...p,drawing});
      return layout?app.game.view.design(layout.print,480,undefined,adopt.checked):'';
    },drawing=>{
      if(drawing){p.drawing=drawing;turn=0;flip=false;}
      fill(sheet,main,foot);render();
      if(panel)panel.scrollTop=0;
    }));
    if(panel)panel.scrollTop=0;
  }
  showAnimal();render();
  if(findSpace==='walk')walk();
  else if(findSpace)fitOnMap(true);
  return sheet;
}
