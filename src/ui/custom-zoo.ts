// The survey map, brushes, gate and rules are a single editable design.
// Launching it always hands the simulation a fresh copy.
import type { App } from './app.ts';
import { readZooFile, zooFilename } from '../saves.ts';
import type { NewGame, PlanAction, SaveMeta } from '../core/game.ts';
import type { World, TransportKind, LinePlan } from '../core/types.ts';
import { cleanText } from '../core/text.ts';
import { clamp } from '../core/grid.ts';
import { MAX_LINES, MAX_STOPS, adjoining, planError, lineUpkeep, TRANSIT } from '../core/transport.ts';
import { CLIMATES, LANDSCAPES, MAP_SIZES, newDesign, readDesign, setStarterLines, starterLines, validGround, isGate, type Landscape, type ZooDesign } from '../content/zoo-design.ts';
import { PAINTS, SCHEME_IDS, SCHEMES } from '../content/paints.ts';
import { EDGING_IDS, EDGINGS } from '../content/edgings.ts';
import { PATH_IDS } from '../content/ids.ts';
import { PATHS } from '../content/paths.ts';
import { REGIONS, REGION_IDS, isRegion, type RegionId } from '../content/regions.ts';
import { STYLES } from '../content/architecture.ts';
import { customGame, customLand, mixBiomes, resizeDrawing } from '../sim/designer.ts';
import { brushArt, edgeArt } from './builder-art.ts';
import { animalPlan } from './animal-plan.ts';
import { menuEmblem } from './menu-art.ts';
import { btn, iconBtn } from './parts.ts';
import { h, fill, type Child } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { money, MONTHS } from './text.ts';
import { price } from '../core/money.ts';
import { selection, taskEditor } from './goal-editor.ts';
import { downloadText, openDesign, designFile, designs, keepDesigns } from './design-file.ts';
import { drawModel, loadTrees } from './relief-map.ts';
import { drawSurvey } from './survey.ts';
import { lineStyle, railCurve, serviceInfo, setVehicle, type LineStyle } from './line-style.ts';
import { letterCode } from './shortcuts.ts';
import { SurveyMap, type DrawMode } from './survey-map.ts';

const TABS={land:'Landscape',animals:'Animals',draw:'Draw',zoo:'Zoo',goals:'Goals',transit:'Transport'};
type Tab=keyof typeof TABS|'library';
const ICONS:Record<keyof typeof TABS,IconId>={land:'ground',animals:'paw',draw:'brush',transit:'train',zoo:'gate',goals:'flag'};
const TOOLS:[DrawMode,string][]=[
  ['land','Clear land'],['forest','Woods'],['rise','Hill'],
  ['summit','Mountain'],['foothills','Foothills'],['mesa','Mesa'],
  ['fresh','Pond'],['salt','Sea'],['sand','Beach'],
  ['path','Path'],['erase','Restore'],['pan','Pan map'],
];
const HUES=['teal','ocean','poppy','tangerine','sunflower','pine','navy','grape','rose'] as const;
const row=(...kids:Child[])=>h('div',{class:'zd-row'},kids);
const field=(text:string,...kids:Child[])=>h('div',{class:'zd-field'},h('b',null,text),kids);
const help=(text:string)=>h('p',{class:'zd-help'},text);
const sub=(text:string,...kids:Child[])=>h('div',{class:'zd-section'},h('b',null,text),kids);
const clone=(d:ZooDesign):ZooDesign=>structuredClone(d);
const names=<T extends object>(obj:T)=>Object.keys(obj) as (keyof T & string)[];
const dial=(label:string,value:number,min:number,max:number,update:(v:number)=>void,before:()=>void,word:(n:number)=>string=n=>n+'%')=>{
  let drag=false;
  const badge=h('output',null,word(value));
  const knob=h('input',{type:'range',min,max,value,'aria-label':label,
    oninput:()=>{
      if(!drag){before();drag=true;}
      const v=Number(knob.value);
      update(v);badge.textContent=word(v);
      knob.style.setProperty('--level',(v-min)/(max-min)*100+'%');
    },onchange:()=>{drag=false;}});
  knob.style.setProperty('--level',(value-min)/(max-min)*100+'%');
  return h('label',{class:'zd-dial'},h('span',null,label),knob,badge);
};

export class CustomZoo {
  private d:ZooDesign={...newDesign(),banks:'wooded'};
  private past:ZooDesign[]=[];
  private future:ZooDesign[]=[];
  private tab:Tab='land';
  private tool:DrawMode='land';
  private brush=5;
  private selected:TransportKind='monorail';
  private hue:LinePlan['color']='teal';
  private serviceName='Park line';
  private route=0;
  private style:LineStyle={};
  private stationEdit?:{index:number; move:boolean};
  private statusTimer=0;
  private surveys=new Map<Landscape,HTMLCanvasElement>();
  private map:SurveyMap;
  private collection:ReturnType<typeof animalPlan>;
  private animals=h('button',{class:'zda-invite',onclick:()=>this.open('animals')});
  private undo=iconBtn('undo','Undo design edit',()=>this.revert(false));
  private redo=iconBtn('redo','Redo design edit',()=>this.revert(true));
  private name=h('input',{type:'text',maxlength:32,'aria-label':'Custom zoo name',autocomplete:'off',
    onchange:()=>{this.remember();this.name.value=this.d.name=cleanText(this.name.value,32)||'My Zoo';this.feedback();if(this.tab==='zoo')this.refresh();}});
  private tabs=h('div',{class:'zd-tabs',role:'group','aria-label':'Design tools'});
  private controls=h('div',{class:'zd-content'});
  private summary=h('small',{class:'zd-terms'});
  private status=h('div',{class:'zd-status',role:'status',hidden:true});
  private plan=btn('Build first',()=>this.start(true),{kind:'main',icon:'house',cls:'zd-plan',title:'Build for free with the clock stopped. Set the budget and goals when you open the zoo.'});
  private play=btn('Start zoo',()=>this.start(),{icon:'play',cls:'zd-go'});
  readonly el:HTMLElement;
  private loading=false;
  constructor(private app:App,private begin:(n:NewGame)=>void,private loaded:(play:boolean)=>void){
    this.map=new SurveyMap({
      design:()=>this.d,activeLine:()=>this.route,start:()=>this.remember(),drawn:()=>this.feedback(),
      place:(t,i)=>this.place(t,i),notice:msg=>this.feedback(msg,true),
    });
    this.map.el.querySelector('.sv-frame')!.append(this.animals);
    this.collection=animalPlan(this.app,()=>this.d,ids=>{
      this.remember();
      if(ids.length)this.d.wishlist=ids;else delete this.d.wishlist;
      this.feedback();
    });
    this.el=h('section',{class:'zoo-design','aria-label':'Custom zoo designer'},
      h('div',{class:'zd-main'},this.map.el,this.collection.preview,
        h('div',{class:'zd-paper'},this.tabs,this.controls)),
      h('div',{class:'zd-footer'},h('div',{class:'zd-actions'},this.undo,this.redo,
        btn('My designs',()=>this.open('library'),{icon:'book',cls:'zd-library'}),btn('Save design',()=>this.save(),{icon:'save',cls:'zd-save'})),
        h('label',{class:'zd-name'},h('b',null,'Zoo name'),this.name),
        this.summary,h('div',{class:'zd-launch'},this.plan,this.play)),
      this.status);
    this.el.addEventListener('keydown',e=>this.key(e));
    this.el.addEventListener('pointerdown',()=>{this.status.hidden=true;});
    this.open('land');
  }
  private key(e:KeyboardEvent){
    // AltGr counts as Ctrl and Alt together, and types letters such as ś.
    if(e.altKey||!(e.ctrlKey||e.metaKey))return;
    const code=letterCode(e);
    if(code==='KeyS'){
      e.preventDefault();
      // Fields hand over what was typed when they are left, so leave this one before saving.
      const field=document.activeElement as HTMLElement|null;
      field?.blur();this.save();
      if(field?.isConnected)field.focus({preventScroll:true});
      return;
    }
    if(e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement && ['text','search'].includes(e.target.type))return;
    if(code==='KeyZ'||code==='KeyY'){e.preventDefault();this.revert(e.shiftKey||code==='KeyY');}
  }
  attached(library=false){
    this.map.request();
    if(library)this.open('library');
    else if(this.tab==='library')this.open('land');
    else if(this.tab==='animals')this.collection.refresh();
  }
  private remember(){
    this.past.push(clone(this.d));
    if(this.past.length>42)this.past.shift();
    this.future=[];this.feedback();
  }
  private revert(forward:boolean) {
    const list=forward?this.future:this.past, next=list.pop();if(!next)return;
    (forward?this.past:this.future).push(clone(this.d));
    this.stationEdit=undefined;
    this.app.sfx('click'); this.d=next;
    this.route=Math.min(this.route,Math.max(0,starterLines(next).length-1));
    this.refresh();this.map.request();
  }
  private edit(fn:()=>void,render=true) {
    this.remember();fn();
    if(render)this.refresh();else this.feedback();
    this.map.request();
  }
  private lineIssue(){
    const {size}=this.d, lines=starterLines(this.d), seen=new Set<number>();
    for(const [index,line] of lines.entries()){
      const msg=planError({w:size,h:size} as World,line);
      const reason=line.stops.length<2?'Add a second station or remove this line.':
        line.stops.some(p=>isGate(size,p.tile))?'A station is on the entrance. Move it in Transport.':
        line.stops.some(p=>seen.has(p.tile))?'Two lines share a tile. Put their stops side by side.':msg;
      if(reason)return {index,reason:lines.length>1?line.name+' · '+reason:reason};
      for(const p of line.stops)seen.add(p.tile);
    }
  }
  private error(){return this.lineIssue()?.reason??'';}
  private feedback(message='',error=false) {
    const d=this.d, issue=this.error();
    this.summary.textContent=[d.budget?money(d.budget):'Unlimited',d.tasks.length?d.tasks.length+(d.tasks.length===1?' goal':' goals'):'Free play'].join(' · ');
    this.undo.disabled=!this.past.length;this.redo.disabled=!this.future.length;
    this.play.setAttribute('aria-disabled',String(!!issue));
    this.plan.setAttribute('aria-disabled',String(!!issue));
    this.play.title=issue||'Open this zoo with a fresh clock';
    this.status.hidden=!message;
    clearTimeout(this.statusTimer);
    if(message)this.statusTimer=window.setTimeout(()=>{this.status.hidden=true;},4800);
    this.status.textContent=message;this.status.classList.toggle('bad',error);
  }
  private valid(){
    const issue=this.lineIssue();
    if(issue){this.route=issue.index;this.open('transit');this.feedback(issue.reason,true);return false;}
    if(!readDesign(this.d)){this.feedback('Check the name, map and goals.',true);return false;}
    return true;
  }
  private start(planning=false){
    if(!this.valid())return;
    this.app.sfx('open');
    this.begin(customGame(this.d,planning));
    const first=this.d.wishlist?.[0];
    if(planning&&first&&this.app.sim().canBuy(first).ok)this.app.habitat(first);
  }
  private open(tab:Tab) {
    this.stationEdit=undefined;
    if(this.tab==='animals'||this.tab==='transit'||tab==='transit')this.map.request();
    this.tab=tab;this.controls.scrollTop=0;this.refresh();
  }
  private refresh(){
    this.name.value=this.d.name;
    const t=this.tab, scroll=this.controls.scrollTop;
    this.el.classList.toggle('library',t==='library');
    this.el.classList.toggle('choose-animals',t==='animals');
    this.collection.preview.hidden=t!=='animals';
    this.map.el.hidden=t==='animals';
    this.animals.hidden=t!=='land';
    if(t==='land'){
      const list=this.d.wishlist??[];
      fill(this.animals,this.app.portrait('species',list[0]??(this.d.region?REGIONS[this.d.region].animals[0]:'giraffe')),
        h('b',null,list.length?'Animal plan · '+list.length:'Choose animals'),icon('right'));
    }
    if(!this.tabs.childElementCount){
      for(const key of names(TABS))this.tabs.append(h('button',{'data-tab':key,
        onclick:()=>{this.app.sfx('click');this.open(key);}},menuEmblem(ICONS[key]),h('span',null,TABS[key])));
    }
    for(const b of this.tabs.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.tab===t));
    const paint=t==='draw'?this.tool:t==='transit'?'station':'pan';
    const hint=t==='draw'?(paint==='pan'?'Drag to pan. Use + to zoom.':paint==='erase'?'Restore the land under a drawing. Biomes stay put.':
      paint==='summit'||paint==='mesa'||paint==='foothills'?'Click to raise a peak. Drag along the crest to join a range.':
      paint==='eraseRegion'?'Brush over a district to use the map biome again.':isRegion(paint)?
      'Paint '+REGIONS[paint].label.toLowerCase()+' soil and plants. Paths, hills and ponds stay put.':'Drag to paint. Zoom in for fine detail.'):
      t==='transit'?this.stationEdit?this.stationHint():'Tap to add a stop. Drag a stop to move it, or drag the map to pan.':
      'Build first lets you set up the zoo in 3D before opening.';
    if(t==='animals'){
      fill(this.controls,this.collection.controls);
      this.collection.refresh();
      this.feedback();return;
    }
    this.map.mode(paint,this.brush,hint,t==='draw'||t==='transit');
    fill(this.controls,t==='land'?this.land():t==='draw'?this.draw():t==='transit'?this.transit():t==='zoo'?this.zoo():t==='library'?this.library():taskEditor(this.d,(f,r)=>this.edit(f,r)));
    this.controls.scrollTop=scroll; this.feedback();
  }
  private sample(kind:Landscape) {
    const have=this.surveys.get(kind);if(have)return have;
    const d={...newDesign(),terrain:kind,size:40,hills:kind==='ridge'?93:30,trees:48,water:kind==='plain'?0:54};
    const c=h('canvas',{width:302,height:178,'aria-hidden':true});
    void loadTrees().then(()=>drawModel(c,d,customLand(d),0,true));
    this.surveys.set(kind,c);return c;
  }
  private shorePlanting():Child {
    const choices = [
      ['off','Off','Keep the original terrain and tree cover'],
      ['low','Low plants','Low planting and open views along fresh and salt water'],
      ['wooded','Wooded','Add groves and shaded banks as well as low planting'],
    ] as const;
    return field('Shore planting',h('div',{class:'zd-brushes',role:'group','aria-label':'Shore planting'},
      choices.map(([value,label,title])=>h('button',{title,'aria-pressed':String((this.d.banks??'off')===value),
        onclick:()=>this.edit(()=>{if(value==='off')delete this.d.banks;else this.d.banks=value;})},label))));
  }
  private biomes(draw=false){
    const selected=draw?this.tool:this.d.region;
    const select=(id?:RegionId)=>{
      if(draw){this.tool=id??'eraseRegion';this.refresh();return;}
      this.edit(()=>{if(id)this.d.region=id;else delete this.d.region;});
    };
    const label=draw?'Paint biome':'Map biome';
    const mixed=!!Object.keys(this.d.patches??{}).length;
    const mix=()=>this.edit(()=>{if(mixed)delete this.d.patches;else mixBiomes(this.d);});
    return h('div',{class:'zd-biomes',role:'group','aria-label':label},
      h('div',null,h('b',null,label),!draw&&h('button',{
        title:mixed?'Remove the local biomes and keep your terrain and paths':'Add every biome to this landscape. Fine-tune them in Draw.',
        onclick:mix},mixed?'Clear patches':'Mix all '+REGION_IDS.length),h('button',{
        title:draw?'Restore the map biome here, keeping your other brush marks':'Use the climate’s usual soil and trees',
        'aria-pressed':String(selected===(draw?'eraseRegion':undefined)),onclick:()=>select()},
        draw?'Restore biome':'Use climate')),
      h('div',{class:'zd-brushes'},REGION_IDS.map(id=>{
        const {label,canopy,landscape}=REGIONS[id];
        return h('button',{'data-region':id,'aria-pressed':String(selected===id),title:landscape.hint,
          onclick:()=>select(id)},this.app.portrait('prop',canopy[1]),h('span',null,label));
      })));
  }
  private land():Child {
    const d=this.d;
    const seed=h('input',{type:'text',value:d.seed,maxlength:24,autocomplete:'off',spellcheck:'false','aria-label':'Map code',
      onchange:()=>this.edit(()=>{seed.value=d.seed=cleanText(seed.value,24)||'Park';},false)});
    const landscape=names(LANDSCAPES).map(k=>h('button',{'aria-pressed':String(k===d.terrain),onclick:()=>this.edit(()=>{
      d.terrain=k;if(k!=='plain'&&!d.water)d.water=42;
      if(k==='ridge')d.hills=Math.max(74,d.hills);
    })},this.sample(k),h('span',null,LANDSCAPES[k])));
    const reset=btn('Blank plot',()=>this.edit(()=>{
      Object.assign(d,{hills:0,trees:0,water:0,terrain:'plain',marks:{}});
      delete d.banks;delete d.region;delete d.patches;
      setStarterLines(d,[]);delete d.manualPaths;this.route=0;
      this.map.fit();
    }),{icon:'flat',title:'Clear all terrain and drawings. You can undo this.'});
    const climate=selection('Climate',names(CLIMATES),d.climate,k=>CLIMATES[k],v=>this.edit(()=>d.climate=v,false));
    const n=selection('Map size',MAP_SIZES,d.size,n=>n+' × '+n,n=>this.edit(()=>{resizeDrawing(d,n);this.map.fit();}));
    const random=btn('Shuffle',()=>this.edit(()=>{d.seed=String(Math.floor(Math.random()*999999999));}),{icon:'scatter'});
    const slide=(key:'hills'|'water'|'trees'|'clearing',label:string,low=0,high=100)=>
      dial(label,d[key],low,high,v=>{d[key]=v;this.map.request();},()=>this.remember(),key==='clearing'?n=>n+' tiles':undefined);
    return [sub('Shape the land',reset),h('div',{class:'zd-forms'},landscape),
      this.biomes(),row(field('Map size',n),field('Climate',climate)),
      h('div',{class:'zd-dials'},slide('water','Water'),slide('hills','Hills'),slide('trees','Tree cover'),slide('clearing','Clear at gate',4,24)),
      this.shorePlanting(),field('Map code',row(seed,random)),help('The biome sets soil and plants. Climate controls weather. Open Draw to paint different biomes on one map. Shuffle keeps your brush marks.')];
  }
  private finish() {
    const d=this.d;
    const tray=h('div',{class:'zd-palette',hidden:true});
    let expanded:HTMLButtonElement|undefined;
    const close=()=>{
      expanded?.setAttribute('aria-expanded','false');expanded=undefined;
      tray.hidden=true;tray.replaceChildren();
    };
    const options=<K extends string>(label:string,keys:readonly K[],id:K,name:(k:K)=>string,art:(k:K)=>HTMLElement,set:(k:K)=>void)=>{
      const desc='Show '+label.toLowerCase()+' samples';
      const swatch=h('button',{class:'zd-sample','aria-expanded':'false','aria-label':desc,title:desc},art(id));
      const select=selection(label,keys,id,name,k=>{
        close();this.edit(()=>set(k),false);swatch.replaceChildren(art(k));
      });
      swatch.onclick=()=>{
        const same=expanded===swatch;close();
        if(same)return;
        expanded=swatch;swatch.setAttribute('aria-expanded','true');
        tray.hidden=false;
        tray.append(...keys.map((key,i)=>h('button',{'aria-pressed':String(i===select.selectedIndex),
          onclick:()=>{
            select.selectedIndex=i;select.dispatchEvent(new Event('change'));swatch.focus({preventScroll:true});
          }},art(key),name(key))));
        tray.scrollIntoView({block:'nearest'});
      };
      return field(label,h('div',{class:'zd-picker'},swatch,select));
    };
    return [row(options('Paving',PATH_IDS,d.path,k=>PATHS[k].name,k=>this.app.portrait('path',k),k=>d.path=k),
      options('Path border',['none',...EDGING_IDS] as const,d.border??'none',k=>k==='none'?'None':EDGINGS[k].name,edgeArt,k=>d.border=k==='none'?null:k)),tray];
  }
  private draw():Child{
    const tools=TOOLS.map(([key,label])=>h('button',{'aria-pressed':String(this.tool===key),
      onclick:()=>{this.tool=key;this.refresh();}},brushArt(key),label));
    const sizes=[1,3,5,9].map(n=>h('button',{'aria-pressed':String(this.brush===n),onclick:()=>{this.brush=n;this.refresh();}},n+' × '+n));
    const clear=btn('Clear drawing',()=>this.edit(()=>{this.d.marks={};delete this.d.patches;}),{icon:'undo',title:'Remove all drawn terrain, paths and biome patches'});
    return [sub('Paint the map',clear),h('div',{class:'zd-tools'},tools),this.biomes(true),
      !['path','pan'].includes(this.tool)&&field('Brush size',h('div',{class:'zd-brushes'},sizes)),
      (this.tool==='fresh'||this.tool==='salt')&&this.shorePlanting(),
      this.finish(),help(this.tool==='fresh'||this.tool==='salt'?
        'Shore planting follows water across the map. Paint Clear land or Beach to keep a section open.':
        'Woods adds trees from the local biome. Restore removes terrain and paths. Restore biome removes only your local biome.')];
  }
  private stationHint(){
    const edit=this.stationEdit!;
    return edit.move?'Tap a new site for stop '+(edit.index+1)+'.':'Tap to add a stop after stop '+(edit.index+1)+'.';
  }
  private place(tile:number,move?:number) {
    const d=this.d,n=d.size;
    if(!validGround(n,tile)||isGate(n,tile)){
      this.feedback('Choose a tile inside the boundary and leave the entrance clear.',true);return;
    }
    const lines=starterLines(d);
    if(lines.some((l,k)=>k!==this.route && l.stops.some(p=>p.tile===tile))){
      this.feedback('Another stop is here. Put the stops side by side for transfers.',true);return;
    }
    const l:LinePlan=lines[this.route]??{...this.style,kind:this.selected,color:this.hue,name:this.serviceName,open:true,stops:[]};
    const proposed={...l,stops:[...l.stops]};
    const change=move===undefined?this.stationEdit:{index:move,move:true};
    if(change?.move && l.stops[change.index]){
      proposed.stops[change.index]={...l.stops[change.index],tile};
    }else{
      const at=change?change.index+1:l.stops.length;
      let n=l.stops.length+1;
      while(l.stops.some(s=>s.name==='Stop '+n))n++;
      proposed.stops.splice(at,0,{tile,name:'Stop '+n});
    }
    const why=planError({w:n,h:n} as World,proposed,true);
    if(why){this.feedback(why,true);return;}
    this.stationEdit=undefined;
    this.app.sfx('path');this.edit(()=>{lines[this.route]=proposed;setStarterLines(d,lines);});
  }
  private transit():Child{
    const d=this.d, lines=starterLines(d), l:LinePlan|undefined=lines[this.route],kind=l?.kind??this.selected,color=l?.color??this.hue,count=l?.stops.length??0;
    const change=(i:number)=>{
      this.route=i;this.stationEdit=undefined;
      if(!lines[i]){
        this.style={};
        this.selected=lines.at(-1)?.kind==='gondola'?'monorail':'gondola';
        this.hue=HUES.find(c=>!lines.some(l=>l.color===c))??HUES[i%HUES.length];
        this.serviceName=TRANSIT[this.selected].name+' '+(i+1);
      }
      this.controls.scrollTop=0;this.refresh();this.map.request();
    };
    const add=btn('Add line',()=>change(lines.length),{kind:'main',icon:'plus'});
    add.disabled=!l || lines.length>=MAX_LINES || !!this.error();
    const list=lines.map((_,i)=>i);
    if(!l)list.push(lines.length);
    const pick=selection('Current line',list,this.route,i=>lines[i]?(i+1)+' · '+lines[i].name:'New line',change);
    const remove=()=>{
      this.stationEdit=undefined;
      if(l){lines.splice(this.route,1);setStarterLines(d,lines);}
      this.route=Math.min(this.route,Math.max(0,lines.length-1));
    };
    const choices=(['monorail','gondola'] as const).map(k=>h('button',{'aria-pressed':String(k===kind),'aria-label':TRANSIT[k].name,
      onclick:()=>{this.selected=k;if(l)this.edit(()=>setVehicle(l,k));else this.refresh();}},
      h('img',{src:this.app.game.view.vehicle(k,k===kind?color:k==='gondola'?'poppy':'teal'),alt:''}),
      h('div',null,h('b',null,TRANSIT[k].name),h('small',null,TRANSIT[k].seats+' seats'))));
    const colors=HUES.map(c=>h('button',{'aria-pressed':String(c===color),title:PAINTS[c].name,'aria-label':PAINTS[c].name,
      style:'background-color:'+PAINTS[c].hex,onclick:()=>{this.hue=c;if(l)this.edit(()=>l.color=c);else this.refresh();}},c===color&&icon('check')));
    const name=h('input',{type:'text',maxlength:30,value:l?.name??this.serviceName,'aria-label':'Starter line name',
      onchange:()=>{
        const next=cleanText(name.value,30)||'Park line';name.value=this.serviceName=next;
        if(l)this.edit(()=>{l.name=next;pick.options[this.route].text=(this.route+1)+' · '+next;},false);
      }});
    const clear=iconBtn('trash','Remove line',()=>this.edit(remove));clear.disabled=!l;
    const connect=h('input',{type:'checkbox','aria-label':'Automatic paths'});
    connect.checked=!d.manualPaths;
    connect.onchange=()=>this.edit(()=>{if(connect.checked)delete d.manualPaths;else d.manualPaths=true;});
    const loop=h('input',{type:'checkbox','aria-label':'Loop route',disabled:count<3});
    loop.checked=!!l?.loop;
    loop.onchange=()=>{if(l)this.edit(()=>{l.loop=loop.checked;});};
    const stops=l?.stops.map((p,i)=>{
      const input=h('input',{type:'text',maxlength:30,value:p.name,'aria-label':'Station '+(i+1)+' name',
        onchange:()=>this.edit(()=>input.value=p.name=cleanText(input.value,30)||'Stop '+(i+1),false)});
      const action=(move:boolean)=>{
        const active=this.stationEdit?.index===i&&this.stationEdit.move===move;
        const el=iconBtn(move?'move':'plus',(move?'Move station ':'Insert after station ')+(i+1),()=>{
          this.stationEdit=active?undefined:{index:i,move};this.refresh();
        });
        el.setAttribute('aria-pressed',String(active));el.disabled=!move&&count>=MAX_STOPS;
        return el;
      };
      const transfers=adjoining(d.size,lines,l,p.tile).map(other=>
        h('button',{class:'zd-transfer',style:'--swatch:'+PAINTS[other.color].hex,onclick:()=>change(lines.indexOf(other))},
          icon(other.kind==='monorail'?'train':'cable'),h('span',null,'Change to '+other.name),icon('right')));
      return [row(h('span',{class:'zd-number',style:'background-color:'+PAINTS[color].hex},i+1),input,action(true),action(false),
        iconBtn('close','Remove station '+(i+1),()=>this.edit(()=>{this.stationEdit=undefined;l.stops.splice(i,1);if(l.stops.length<3)delete l.loop;if(!l.stops.length)remove();}))),railCurve(l,i,change=>this.edit(change)),...transfers];
    });
    const issue=this.error();
    const welcome=help('Choose a vehicle, then tap two or more places on the map. Place stops side by side to let guests transfer between lines.');
    return [sub('Transport network',l?add:h('small',null,lines.length+' / '+MAX_LINES+' lines')),
      lines.length>0&&h('div',{class:'zd-row zd-current'},h('i',{style:'background:'+PAINTS[color].hex}),pick,clear),
      h('div',{class:'zd-cars'},choices),h('div',{class:'zd-hues'},colors),
      field('Line name',name),
      lineStyle(this.app,kind,color,l??this.style,change=>{if(l)this.edit(change);else{change();this.refresh();}}),
      h('label',{class:'tr-loop'},loop,'Loop route',h('small',null,count<3?'Needs 3 stops':'Join the first and last stops')),
      !count?welcome:h('div',{class:'zd-stoplist'},sub('Stations',h('small',null,count+' / '+MAX_STOPS)),
        this.stationEdit&&h('div',{class:'zd-station-edit'},this.stationHint(),
          iconBtn('close','Cancel station edit',()=>{this.stationEdit=undefined;this.refresh();})),stops,
        issue?h('p',{class:'zd-danger'},issue):help(serviceInfo({w:d.size,h:d.size} as World,l!)+' · '+money(lineUpkeep({w:d.size,h:d.size} as World,l!))+' / month')),
      h('label',{class:'tr-loop'},connect,'Automatic paths'),
      help(d.manualPaths?'Draw paths from the gate to reach your stations or connect them when you build.':
        'The first line gets a path from the gate. Each new line joins the network at its first stop.'),
      this.finish()];
  }
  private zoo():Child{
    const d=this.d;
    const style=STYLES.find(s=>s.name===d.gate);
    const model=this.app.game.view.workshop({def:'entrance',facade:style&&{...style.facade,sign:d.name},paint:style?.paint},.29,256);
    const gate=selection('Gate style',['Classic',...STYLES.map(s=>s.name)],d.gate,n=>n,k=>this.edit(()=>d.gate=k));
    const scheme=selection('Park colors',['own',...SCHEME_IDS] as const,d.colors??'own',k=>k==='own'?'Original colors':SCHEMES[k].name,k=>this.edit(()=>d.colors=k==='own'?null:k,false));
    const month=selection('Opening month',MONTHS.map((_,i)=>i),d.month,m=>MONTHS[m],m=>this.edit(()=>d.month=m,false));
    const cost=selection('Starting funds',[0,2500,5000,10000,25000,50000,100000].includes(d.budget)?[0,2500,5000,10000,25000,50000,100000]:[0,d.budget,2500,5000,10000,25000,50000,100000],d.budget,v=>v?money(v):'Unlimited',v=>this.edit(()=>d.budget=v));
    const any=h('input',{type:'number',value:d.budget*10,min:10,max:10000000,step:10,'aria-label':'Starting cash in dollars',
      onchange:()=>this.edit(()=>{d.budget=clamp(Math.round(Number(any.value)/10)||1,1,1000000);})});
    const priceDial=dial('Admission',d.admission*4,0,80,v=>d.admission=v/4,()=>this.remember(),v=>price(v/4));
    return [sub('Entrance and colors'),row(h('div',{class:'zd-gate'},h('img',{src:model,alt:d.gate+' entrance'})),
      h('div',{class:'zd-exterior'},field('Gate style',gate),field('Park colors',scheme))),
      help('The gate carries your zoo name. You can remodel it in the workshop.'),
      row(field('Opening month',month),field('Starting funds',cost)),
      !!d.budget&&field('Starting cash in dollars',any),
      h('div',{class:'zd-dials'},priceDial),
      field('Animals and equipment',h('div',{class:'zd-brushes'},[false,true].map(v=>h('button',{'aria-pressed':String(d.research===v),onclick:()=>this.edit(()=>d.research=v)},v?'All unlocked':'Research to unlock')))),
      help(d.research?'All animals, plants, equipment and building styles are available immediately.':'Begin with the basic catalog. Set a research budget to unlock more.')];
  }
  private save(){
    if(!this.valid())return;
    const d=clone(this.d), list=designs();
    const same=list.find(q=>JSON.stringify(q)===JSON.stringify(d));
    if(same){this.feedback('Already saved in My designs.');return;}
    const reason=keepDesigns([d,...list]);
    if(reason){this.feedback(reason,true);return;}
    this.app.sfx('good');this.open('library');this.feedback('Saved “'+d.name+'” in My designs.');
  }
  load(d:ZooDesign) {
    this.edit(()=>{this.d=clone(d);this.route=0;this.stationEdit=undefined;this.tab='land';this.map.fit();});
    this.feedback('Opened “'+this.d.name+'”. Undo to go back to your last design.');
  }
  private async export(){
    if(!this.valid())return;
    const code=designFile(this.d);
    const name=(this.d.name.replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,40)||'Zoo')+'.zoodesign.json';
    try{
      await downloadText(this.app.game,name,code,'application/json');
      this.feedback('Exported '+name);
    }catch{this.feedback('Could not export this design. Check the download settings.',true);}
  }
  private async openPark(source:SaveMeta|File,mode:PlanAction){
    if(this.loading)return;
    this.loading=true;
    this.feedback('Opening a copy of the park…');
    try{
      const game=this.app.game;
      const from=this.tab,current=()=>this.el.isConnected&&this.tab===from;
      const file=source instanceof File?await readZooFile(source):undefined;
      if(!current())return;
      const result=source instanceof File?await game.importCode(file!,mode,false,current):await game.load(source.slot,mode,false,current);
      if(!result.ok&&!current())return;
      if(!result.ok)throw Error(result.reason??'The building plan could not be opened.');
      this.feedback();this.app.sfx('open');this.loaded(mode==='play');
    }catch(e){
      this.feedback(e instanceof Error?e.message:'Choose a building plan saved from a custom zoo.',true);
    }finally{this.loading=false;}
  }
  private parkCard(m:SaveMeta){
    const title=m.plan?.name||m.zooName;
    const kind=m.plan?.playing?'Opening park':'Building plan';
    const {goals,lines,exhibits}=m.plan??{};
    const info=goals===undefined?kind:kind+' · '+(!goals?'Free play':goals+(goals===1?' goal':' goals'));
    const save=btn('Download',async()=>{
      save.disabled=true;
      const name=zooFilename(title);
      try{
        const code=await this.app.game.exportPlan(m.slot);
        if(!save.isConnected)return;
        await downloadText(this.app.game,name,code);
        this.feedback('Exported '+name);
      }catch{this.feedback('Could not download this plan. Try opening the park first.',true);}
      finally{save.disabled=false;}
    },{icon:'out',title:'Download the opening park as a zoo file'});
    save.setAttribute('aria-label','Download '+title+' plan');
    const edit=btn('Edit',()=>void this.openPark(m,'edit'),{icon:'brush'});
    const play=btn('Play',()=>void this.openPark(m,'play'),{kind:'main',icon:'play'});
    edit.setAttribute('aria-label','Edit '+title);play.setAttribute('aria-label','Play '+title);
    const remove=!m.auto && m.slot.startsWith('plan-') && iconBtn('trash','Delete plan '+title,async()=>{
      if(!await this.app.ask({title:'Delete this plan?',body:'Remove the “'+title+'” plan saved on '+new Date(m.when).toLocaleString()+'? Other saved copies and games will stay.',yes:'Delete plan',no:'Keep',danger:true}))return;
      try{await this.app.game.erase(m.slot);this.refresh();}
      catch{this.feedback('This plan could not be removed.',true);}
    });
    return h('article',{class:'zd-park','data-zoo':title},
      m.thumb?.startsWith('data:image/jpeg;')?h('img',{src:m.thumb,alt:''}):icon('house'),
      h('div',null,h('b',null,title),h('small',null,info),
        lines!==undefined && exhibits!==undefined && h('small',null,lines,lines===1?' line · ':' lines · ',exhibits,exhibits===1?' exhibit':' exhibits'),
        h('small',null,new Date(m.when).toLocaleString(),m.where==='temporary'?' · This tab only':'')),
      m.plan?.brief&&h('p',null,m.plan.brief),
      h('div',{class:'zd-park-actions'},edit,save,play,remove));
  }
  private library():Child{
    const list=designs();
    const picker=h('input',{type:'file',accept:'.json,application/json,.txt,text/plain',hidden:true,'aria-label':'Choose a design file'});
    picker.addEventListener('change',async()=>{
      const file=picker.files?.[0];picker.value='';if(!file)return;
      if(/\.txt$/i.test(file.name)){await this.openPark(file,'edit');return;}
      const d=await openDesign(file);
      if(d)this.load(d);else this.feedback('Choose a valid Zoo Director design file ending in .zoodesign.json.',true);
    });
    const search=h('input',{type:'search',placeholder:'Find by zoo name','aria-label':'Find by zoo name',autocomplete:'off'});
    const none=help('No designs match that name.');
    const maps=h('div',{class:'zd-shelf'},list.map((d,i)=>{
        const c=h('canvas',{width:132,height:132,'aria-hidden':true});drawSurvey(c,d,customLand(d));
        const item=row(h('button',{class:'zd-open',onclick:()=>this.load(d),title:'Open '+d.name},
          c,h('span',null,h('b',null,d.name),h('small',null,d.size+' × '+d.size+' · '+LANDSCAPES[d.terrain]+(d.extraLines?' · '+starterLines(d).length+' lines':d.service?' · '+TRANSIT[d.service.kind].name:'')),
            h('small',null,d.tasks.length?d.tasks.length+(d.tasks.length===1?' goal':' goals'):'Free play'))),
          iconBtn('trash','Delete '+d.name,async()=>{
            const ok=await this.app.ask({title:'Delete this design?',body:'Remove “'+d.name+'” from this device? Zoos you started with it will stay in your saved games.',yes:'Delete design',no:'Keep',danger:true});
            if(!ok)return;
            const reason=keepDesigns(list.filter((_,j)=>j!==i));
            this.refresh();if(reason)this.feedback(reason,true);
          }));
        item.dataset.zoo=d.name;
        return item;
      }));
    const parks=h('div',{class:'zd-park-grid'}), recent=h('div',{class:'zd-park-grid'});
    const saved=h('section',null,sub('Saved parks'),parks);
    const shelf=h('section',null,sub('Maps and rules'),maps);
    const auto=h('details',{class:'zd-recent'},h('summary',null,'Recent autosaves'),recent);
    const filter=()=>{
      const query=search.value.trim().toLowerCase();
      for(const area of [parks,maps,recent]){
        let matches=0;
        for(const item of area.querySelectorAll<HTMLElement>('[data-zoo]')){
          item.hidden=!item.dataset.zoo!.toLowerCase().includes(query);
          if(!item.hidden)matches++;
        }
        area.parentElement!.hidden=matches===0;
      }
      none.hidden=!query || !saved.hidden || !shelf.hidden || !auto.hidden;
      auto.open=!!query || saved.hidden && shelf.hidden;
    };
    search.oninput=filter;
    const note=help('Looking for saved parks…');
    filter();
    void this.app.game.saves().then(items=>{
      // List every deliberate save, then the newest autosave for each
      // name. Keep automatic copies separate from the player's plans.
      const seen=new Set<string>();
      for(const m of items.sort((a,b)=>b.when-a.when)){
        if(!m.plan && m.label!=='Building plan')continue;
        const title=m.plan?.name||m.zooName;
        if(m.auto && seen.has(title))continue;
        seen.add(title);
        (m.auto?recent:parks).append(this.parkCard(m));
      }
      note.textContent=seen.size?'Edit or download the opening park, or play from day one.':
        'Use Open zoo → Save plan to keep a 3D park here. Save design keeps a map and its rules.';
      search.hidden=seen.size+list.length===0;
      filter();
    },()=>{note.textContent='Saved parks could not be read here. You can import a zoo file.';});
    return [sub('My designs',btn('Back to map',()=>this.open('land'),{icon:'left'})),
      h('div',{class:'zd-files'},picker,btn('Export design',()=>void this.export(),{icon:'out'}),
        btn('Import design',()=>picker.click(),{icon:'into'}),search),
      help('Import maps (.zoodesign.json) and parks (.zoo.txt). Export design saves the current map and rules.'),
      note,none,saved,shelf,auto];
  }
}
