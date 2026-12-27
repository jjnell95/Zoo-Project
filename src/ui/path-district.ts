import { SPECIES } from '../content/index.ts';
import { PRINT_SIDE, type Area, type Blueprint } from '../core/blueprint.ts';
import { clamp } from '../core/grid.ts';
import type { Rot } from '../core/types.ts';
import { turnPrint } from '../sim/blueprint.ts';
import { homeSpecies } from '../sim/coastal.ts';
import type { ExhibitRow } from '../sim/exhibit-row.ts';
import { alongPaths, districtPlan, pathAreas, type DistrictSurvey } from '../sim/path-district.ts';
import type { DistrictMode } from '../sim/path-plots.ts';
import type { App } from './app.ts';
import { wallMenu } from './bank-wall.ts';
import { keepPrint } from './blueprints.ts';
import { h, fill } from './dom.ts';
import { markOf } from './exhibit-plan.ts';
import { modelTable } from './model-table.ts';
import { buildSite } from './neighbor-sites.ts';
import { btn, iconBtn } from './parts.ts';
import { money, plural } from './text.ts';
import { walkMap } from './walk-map.ts';

const layouts:Record<DistrictMode,string>={
  compact:'Compact',fill:'Fill area',keep:'Keep shapes',
};
const memory=new WeakMap<ExhibitRow,{area:Area;mode:DistrictMode;extra:number}>();

/** Compare several ways to place the same list of habitats along
 * existing paths. Keep the original editable walk when going back. */
export function followPaths(app:App,row:ExhibitRow,adopt:boolean,back:()=>void,close:()=>void){
  const s=app.sim(),w=s.state.world,point=app.game.view.center();
  const saved=memory.get(row);
  let nearby=pathAreas(s,row,point),wide=false,version=0;
  const width=Math.min(20,w.w),depth=Math.min(18,w.h);
  let area=saved?.area??nearby[0]??{x:clamp(Math.floor(point.x-width/2),0,w.w-width),
    y:clamp(Math.floor(point.y-depth/2),0,w.h-depth),w:width,h:depth};
  let index=0,turn:Rot=0,model=false,draft:Blueprint|undefined,survey:DistrictSurvey;
  let mode:DistrictMode=saved?.mode??'compact';
  const anchors=new Map<number,number>();
  let chosen=-1;
  const map=walkMap(s,area,next=>{area=next;search();},{locations:anchors,select:pos=>{
    if(pos!==undefined&&chosen>=0)anchors.set(chosen,pos);
    choose(-1);
    if(pos!==undefined)search();
  }});
  const clear=h('input',{type:'checkbox',onchange:()=>{
    const again=!survey.sites.length&&!saved;
    nearby=pathAreas(s,row,point,clear.checked);wide=false;search();
    if(again&&!survey.sites.length&&!anchors.size)find();
  }});
  const share=h('input',{type:'checkbox',checked:true,onchange:search});
  const group=h('input',{type:'checkbox',checked:adopt});
  const tanks=row.plots.filter(({design:p})=>homeSpecies(p.species,!p.shore).water==='aquatic');
  const bank=wallMenu(s,()=>search());
  bank.menu.value=row.bank??'';
  bank.show(!!(tanks.length&&tanks.length<row.plots.length)||s.state.exhibits.some(e=>
    e.tank?tanks.length<row.plots.length:tanks.length>0));
  const space=h('select',{'aria-label':'Extra space per group',onchange:search},[0,10,20,30,50].map(n=>
    h('option',{value:n,selected:n===(saved?.extra??0)},n?'Extra '+n+'%':'Group minimum')));
  const types=(Object.keys(layouts) as DistrictMode[]).map(k=>btn(layouts[k],()=>{
    mode=k;search();
  },{title:k==='fill'?'Grow into free corners around the path.':k==='keep'?'Keep every enclosure exactly as drawn.':
    'Use small plots, leaving more space for future building.'}));
  const status=h('b'),subtitle=h('small'),details=h('div',{class:'pd-info',role:'status'});
  const badge=h('b'),caption=h('small'),receipt=h('span',{class:'pz-notice',role:'status'});
  const residents=h('div',{class:'ws-animals pd-plots','aria-label':'Exhibits beside existing paths'});
  const stats=h('div',{class:'rw-stats'});
  const prev=iconBtn('left','Previous layout',()=>show(index-1));
  const next=iconBtn('right','Next layout',()=>show(index+1));
  const save=btn('Save blueprint',()=>{
    const p=blueprint();
    if(!p)return;
    const result=keepPrint(p,p.name);
    if(typeof result==='string'){app.sfx('deny');receipt.textContent=result;return;}
    save.disabled=true;receipt.textContent='Saved in Blueprints';app.sfx('good');
  },{icon:'save',title:'Save the habitats and nearby paving as a reusable blueprint.'});
  const build=btn('Build here',()=>{
    const site=survey.sites[index];
    if(site)buildSite(app,site,group.checked,close);
  },{kind:'main',icon:'check',title:'Build these habitats in one step. Existing paths and furniture stay put.'});
  const image=h('img',{alt:'Exhibits along the existing paths',draggable:false});
  const rotate=(n:number)=>{turn=(turn+n+4)%4 as Rot;table.draw();};
  const table=modelTable(image,h('div',{class:'kit-turn'},iconBtn('turnLeft','Turn model left',()=>rotate(-1)),
    btn('Zoo map',()=>switchView(false),{icon:'map'}),iconBtn('turnRight','Turn model right',()=>rotate(1))),(light,big)=>{
    const p=blueprint();
    return p?app.game.view.design(turnPrint(p,turn),big?1080:850,undefined,true,light):'';
  });
  const modelButton=btn('3D preview',()=>switchView(true),{icon:'eye'});
  const move=btn('Next path',find,{icon:'right',title:'Try another stretch of path in this zoo.'});
  const help=h('small');
  const release=btn('Clear pins',()=>{anchors.clear();choose(-1);search();},{icon:'undo'});
  const tip=h('div',{class:'pd-help'},help,release,move,modelButton);
  const board=h('div',{class:'pz-view'},map.buttons,map.canvas,tip);
  const right=h('div',{class:'pz-right'},
    h('div',{class:'pd-fit',role:'group','aria-label':'How to fit the exhibits'},types),
    h('div',{class:'ws-cycle'},prev,h('div',{'aria-live':'polite'},status,subtitle),next),
    residents,stats,
    h('div',{class:'pd-options'},h('label',null,h('span',null,'Room per group'),space),bank.field),
    h('div',{class:'rw-ticks pd-ticks'},
      tanks.some(q=>q.design.filter)&&h('label',null,share,'Share water filters'),
      h('label',null,clear,'Allow clearing plants and rocks'),
      h('label',null,group,'Review groups after building')),
    details);
  const main=h('div',{class:'pz-body ws-main pd-main'},board,right);
  const foot=h('div',{class:'pz-footer'},h('div',null,badge,caption),receipt,btn('Back to walk',back,{icon:'left'}),save,build);
  function switchView(enabled:boolean){
    model=enabled;
    if(enabled&&chosen>=0)choose(-1);
    if(model){fill(board,table.el);table.draw();}
    else{fill(board,map.buttons,map.canvas,tip);map.show(survey.sites[index]);}
  }
  function blueprint(){
    const site=survey.sites[index];
    return site?draft??=districtPlan(s,site):undefined;
  }
  function choose(i:number){
    chosen=i;
    if(i>=0){version++;move.disabled=!nearby.length;}
    if(chosen>=0&&model)switchView(false);
    for(const [j,el] of Array.from(residents.children).entries()){
      el.setAttribute('aria-pressed',String(chosen===j));
      el.classList.toggle('pd-anchor',anchors.has(j));
    }
    help.textContent=i>=0?'Click land by the path for '+SPECIES[row.plots[i].design.species].name+'. Esc cancels.':
      'Drag to mark an area. Select an animal to pin its location.';
    release.hidden=!anchors.size;move.hidden=i>=0||!!anchors.size;
    map.aim(i);
  }
  function pin(i:number){
    if(anchors.has(i)){anchors.delete(i);choose(-1);search();return;}
    choose(i===chosen?-1:i);
  }
  function offer(a:Area){
    return alongPaths(s,{...row,bank:bank.value()},a,{mode,extra:+space.value,clear:clear.checked,sharedFilters:share.checked,anchors});
  }
  function search(result?:DistrictSurvey|Event){
    version++;
    memory.set(row,{area,mode,extra:+space.value});
    survey=result&&'sites' in result?result:offer(area);
    types.forEach((b,i)=>b.setAttribute('aria-pressed',String(Object.keys(layouts)[i]===mode)));
    move.disabled=!nearby.length;
    show(0);
    return survey;
  }

  function find(){
    if(anchors.size||!nearby.length)return;
    const id=++version;
    move.disabled=true;
    help.textContent='Looking for a stretch of path with space for every group…';
    let fallback:{a:Area;result:DistrictSurvey}|undefined;
    const same=(q:Area,b:Area)=>q.x===b.x&&q.y===b.y&&q.w===b.w&&q.h===b.h;
    let count=nearby.length;
    function accept(a:Area,result:DistrictSurvey){
      area=a;map.refocus(area);search(result);
    }
    // A large zoo can have hundreds of tiny pockets. Yield between
    // quotes so a hand-drawn site or a changed setting always wins.
    function step(){
      if(version!==id||!board.isConnected)return;
      const since=performance.now();
      do{
        if(!count){
          if(wide){
            if(fallback)accept(fallback.a,fallback.result);
            else{
              move.disabled=false;
              help.textContent=clear.checked?'Try marking a different area by hand.':'Try another area or allow clearing.';
            }
            return;
          }
          wide=true;
          const broad=pathAreas(s,row,point,clear.checked,{w:PRINT_SIDE,h:PRINT_SIDE})
            .filter(b=>!nearby.some(q=>same(q,b)));
          nearby.unshift(...broad);count=broad.length;
          continue;
        }
        count--;
        const a=nearby.shift()!;nearby.push(a);
        if(same(a,area))continue;
        const result=offer(a);
        if(result.sites.length){
          if(result.sites[0].frontage.every(Boolean)){accept(a,result);return;}
          fallback??={a,result};
        }
      }while(performance.now()-since<21);
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function show(i:number){
    const {sites,available,needed}=survey,n=sites.length;
    index=n?(i+n)%n:0;
    const site=sites[index];
    draft=undefined;receipt.textContent='';
    build.disabled=save.disabled=modelButton.disabled=!site;
    move.querySelector('span')!.textContent=site?'Next path':'Find space';
    prev.disabled=next.disabled=n<2;
    if(!site&&model)switchView(false);
    if(model)table.draw();else map.show(site);
    status.textContent=site?'Layout '+(index+1)+' of '+n:'No layout here';
    subtitle.textContent=site?plural(site.used,'habitat tile')+' · '+plural(site.paths,'path tile')+' used':
      available+' open · '+needed+' needed';
    fill(residents,row.plots.map(({design:d},i)=>{
      const q=site?.homes[i];
      const line=q?q.tiles+' / '+q.need+(q.fixed?' fixed':''):'';
      const name=SPECIES[d.species].name;
      return h('div',{role:'button',tabindex:0,'aria-label':(anchors.has(i)?'Unpin ':'Pin ')+name,
        onclick:()=>pin(i),onkeydown:(e:KeyboardEvent)=>{
          if(e.key==='Enter'||e.key===' '){e.preventDefault();pin(i);}
        },title:(anchors.has(i)?'Remove pin for ':'Choose a tile for ')+d.name+(q?' · '+q.tiles+' tiles, '+q.need+' required · '+
        plural(site.frontage[i],'viewing panel')+(q.filtered===false?' · Needs a water filter':''):'')},
        h('b',{class:q&&!site.frontage[i]?'warn':''},i+1),app.portrait('species',d.species),
        h('span',null,h('b',null,SPECIES[d.species].name),h('small',null,line)),q&&markOf(q.fit));
    }));
    choose(-1);
    if(!site){
      fill(stats);
      badge.textContent='Try another area';caption.textContent=plural(survey.frontage,'pathside tile');
      details.classList.add('warn');
      details.textContent=survey.problem??'Mark more land near a path.';return;
    }
    const stat=(n:number,label:string)=>h('span',null,h('b',null,n),label);
    fill(stats,stat(site.panels,'Shared panels'),stat(site.reuse.length,'Panels kept'),stat(site.change.length,'Upgrades'));
    badge.textContent=plural(site.homes.length,'exhibit')+' · '+(s.state.freeBuild?'Unlimited funds':money(site.price));
    caption.textContent=(available-site.used-site.services)+' of '+available+' free tiles left';
    const notes:string[]=[];
    if(!site.linked)notes.push('Connect this path to the entrance.');
    else if(site.frontage.includes(0))notes.push('Check the view for '+site.preview.rooms.flatMap((r,i)=>site.frontage[i]?[]:[r.name]).join(', ')+'.');
    const missing=site.homes.filter(q=>q.filtered===false).length;
    if(missing)notes.push(plural(missing,'tank needs a filter','tanks need filters')+'.');
    if(site.clearing)notes.push('Clears '+plural(site.clearing,'plant or rock','plants or rocks')+'.');
    if(site.change.length)notes.push('Orange marks fence upgrades.');
    details.classList.toggle('warn',!!notes.length);
    if(!notes.length)notes.push('All exhibits have a view from the entrance path.');
    if(tanks.length&&!missing)notes.push(site.services?plural(site.services/2,'new filter')+' for '+plural(tanks.length,'tank')+'.':
      'Existing filters cover the tanks.');
    details.textContent=notes.join(' ');
  }
  const first=search();
  if(!saved&&!first.sites.length)find();
  return h('div',{class:'ws-sheet pd-sheet'},main,foot);
}
