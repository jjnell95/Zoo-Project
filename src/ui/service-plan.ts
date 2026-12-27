import { BUILDINGS } from '../content/index.ts';
import { fromDollars } from '../core/money.ts';
import type { BuildingId, GuestNeed } from '../core/types.ts';
import { coveragePercent, type VisitorReport } from '../sim/guest-report.ts';
import { MAX_FACILITIES } from '../sim/guest-sites.ts';
import { servicePlan, reviewServices, type ServiceChoice } from '../sim/service-plan.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import type { guestMap } from './guest-map.ts';
import { btn, iconBtn } from './parts.ts';
import { money, num, plural } from './text.ts';

type MapView=ReturnType<typeof guestMap>;

export function planServices(app:App,r:VisitorReport,need:GuestNeed,ids:BuildingId[],map:MapView,
  back:()=>void,built:(text:string)=>void){
  const s=app.sim(),w=s.state.world;
  const original=r.service[need].covered;
  const percent=(n:number)=>coveragePercent(n,r.paths.length)+'%';
  const skip=new Set<number>(),omit=new Set<number>();
  let sites:ServiceChoice[]=[];
  let id=ids[0];
  const type=h('select',{'aria-label':'Facility type',onchange:()=>{
    id=type.value as BuildingId;omit.clear();search();
  }},ids.map(def=>h('option',{value:def},BUILDINGS[def].name+' · '+money(BUILDINGS[def].cost))));
  const count=h('input',{type:'number',min:1,max:MAX_FACILITIES,step:1,value:6,onchange:search,'aria-label':'Maximum new sites'});
  const budget=h('input',{type:'number',min:0,step:100,placeholder:'No cap',onchange:search,'aria-label':'Budget in dollars'});
  const priority=h('select',{'aria-label':'Priority',onchange:search},
    h('option',{value:'people'},'Guests in need'),h('option',{value:'paths'},'Unserved paths'));
  const clear=h('input',{type:'checkbox',onchange:search});
  const sitesList=h('div',{class:'gp-sites','aria-label':'Service sites'});
  const review=h('div',{class:'gp-review','aria-live':'polite'});
  const error=h('small',{role:'status',class:'gp-report'});
  const artwork=h('div',{class:'gp-art'});
  const again=btn('Find alternatives',()=>{
    for(const i of skip)omit.add(sites[i].door);
    search();
  },{icon:'search',title:'Look for sites away from the doors you left out'});
  const reset=btn('Start over',()=>{omit.clear();search();},{kind:'quiet'});
  const build=btn('Build selected',()=>{
    const order=summary();
    if(!order.cmd.spots.length)return;
    const result=app.run(order.cmd,'place');
    if(!result.ok){error.textContent=result.reason??'Check the selected sites.';return;}
    built('Built '+plural(order.cmd.spots.length,'facility','facilities')+'. '+num(order.gain)+
      ' more path tiles have a short walk. Undo in the park removes the whole order.');
  },{icon:'check',kind:'main'});
  const panel=h('div',{class:'gm-preview gp-panel'},
    h('div',{class:'gm-at'},h('b',null,r.corridor?'Trail facilities':'Plan several sites'),btn(r.corridor?'Back to trail':'One site',back,{kind:'quiet'})),
    h('div',{class:'gp-kind'},artwork,type),
    h('div',{class:'gp-options'},h('label',null,'Up to',count),h('label',null,'Budget ($)',budget),h('label',null,'Priority',priority)),
    h('label',{class:'gp-clear'},clear,'Allow clearing plants and rocks'),
    review,sitesList,h('div',{class:'gm-acts'},again,reset),error,build);

  function summary(){return reviewServices(s,r,need,id,sites.filter((_,i)=>!skip.has(i)));}
  function toggle(i:number){
    if(skip.has(i))skip.delete(i);else skip.add(i);
    update();
  }
  function search(){
    const max=Math.min(MAX_FACILITIES,Math.max(1,Math.floor(+count.value)||1));
    count.value=String(max);
    const spending=budget.value===''?undefined:Math.max(0,fromDollars(+budget.value));
    const def=BUILDINGS[id];
    if(def.onPath)clear.checked=false;
    clear.disabled=!!def.onPath;
    fill(artwork,app.portrait('building',id));
    sites=servicePlan(s,r,need,id,{count:max,budget:spending,omit,clear:clear.checked,
      priority:priority.value==='people'?'people':'paths'});
    skip.clear();
    fill(sitesList,sites.map(({door},i)=>{
      const name='Site '+(i+1),at='X '+(door%w.w+1)+' · Y '+(Math.floor(door/w.w)+1);
      return h('div',null,h('button',{'aria-label':name,onclick:()=>toggle(i)},h('b',null,i+1),at),
        iconBtn('crosshair','Center on site '+(i+1),()=>map.focus(door)));
    }));
    update();
  }
  function update(){
    const order=summary(),n=order.cmd.spots.length;
    const q=n?s.preview(order.cmd):undefined;
    again.disabled=!skip.size;
    reset.disabled=!skip.size&&!omit.size;
    build.disabled=!q?.ok;
    build.querySelector('span')!.textContent=n?'Build '+n+' · '+money(order.cost):'No sites selected';
    [...sitesList.children].forEach((el,i)=>el.children[0].setAttribute('aria-pressed',String(!skip.has(i))));
    map.batch(need,sites,skip,order.walk,toggle);
    fill(review,
      h('div',{class:'gm-line'},'Short walk coverage',h('strong',null,percent(original)+' → '+percent(order.covered))),
      h('div',{class:'gm-line'},'New path tiles served',h('strong',null,'+'+num(order.gain))),
      h('div',{class:'gm-line'},'Guests with a shorter walk',h('strong',null,num(order.closer))),
      h('div',{class:'gm-line'},'Monthly upkeep',h('strong',null,money(n*BUILDINGS[id].upkeep))));
    if(!sites.length){
      error.textContent=original===r.paths.length?(r.corridor?'The entire trail has a short walk.':'All connected paths have a short walk.'):
        'No suitable new sites. Check the budget, open space or facility size.';
    }else if(q&&!q.ok)error.textContent=q.reason??'Check these sites.';
    else if(order.props)error.textContent='Clears '+plural(order.props,'plant or rock','plants or rocks')+
      ' including '+plural(order.trees,'tree')+'.';
    else error.textContent='Keeps the terrain, planting and rocks.';
  }
  search();
  return panel;
}
