import type { EdgingId, PathId, TransitLine } from '../core/types.ts';
import { EDGINGS, EDGING_IDS, PATHS, PATH_IDS } from '../content/index.ts';
import { pathToGate, type StationPath } from '../sim/path-link.ts';
import { h, fill } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import type { App } from './app.ts';
import { money, plural } from './text.ts';

/** Show the proposed footpath on the same map as the route. No clearing
 * or replacing existing pavement without an explicit choice. */
export function stationPath(app:App,line:TransitLine,body:HTMLElement,foot:HTMLElement,fit:(tiles:number[])=>void,back:()=>void) {
  const sim=app.sim(),view=app.game.view,stops=line.stops;
  const field=(label:string,choices:string[][],value:string)=>{
    const el=h('select',{'aria-label':label,onchange:()=>preview()},choices.map(([v,name])=>h('option',{value:v,selected:v===value},name)));
    return {el,row:h('label',{class:'tr-field'},label,el)};
  };
  const where=field('Station',[['','Best connection'],...stops.map((q,i)=>[String(q.tile),(i+1)+' · '+q.name])],'');
  const paving=field('Paving',PATH_IDS.filter(k=>sim.unlocked(PATHS[k])).map(k=>[k,PATHS[k].name]),'paw_stones');
  const edging=field('Border',[['','None'],...EDGING_IDS.map(k=>[k,EDGINGS[k].name])],'');
  const check=h('input',{type:'checkbox',onchange:()=>preview()});
  const summary=h('p',{class:'tr-help'}),price=h('div',{class:'tr-funds'}),note=h('p',{class:'tr-invalid',role:'status'});
  let plan:StationPath|null=null, lastMoney=NaN;
  const command=()=>({type:'path' as const,path:paving.el.value as PathId,tiles:plan!.tiles,
    edging:(edging.el.value||null) as EdgingId|null});
  const commit=btn('Build path',()=>{
    if(!plan || !update(true))return;
    const result=app.run(command(),'path');
    if(result.ok)back();else note.textContent=result.reason??'Check the route.';
  },{kind:'main',icon:'check'});
  function update(force=false) {
    const cash=sim.state.money;
    if(!force && lastMoney===cash)return !commit.disabled;
    lastMoney=cash;
    if(!plan?.tiles.length){
      commit.disabled=true;
      note.textContent=plan?'Guests can already reach this stop.':'No clear route. Try another stop, allow clearing or use a boardwalk to cross water.';
      fill(price);return false;
    }
    const offer=sim.preview(command());
    commit.disabled=!offer.ok || !!offer.bad?.length;
    note.textContent=commit.disabled?offer.reason??'Some tiles are blocked.':'';
    fill(price,sim.state.freeBuild?'Unlimited funds':money(cash)+' available',h('b',null,money(offer.cost)));
    return !commit.disabled;
  }
  function preview() {
    const tiles=where.el.value?[Number(where.el.value)]:stops.map(q=>q.tile);
    const path=paving.el.value as PathId;
    plan=pathToGate(sim,tiles,path,check.checked);
    if(plan){
      const stop=stops.find(q=>q.tile===plan!.route.at(-1))!;
      view.setGhost({kind:'tiles',tiles:plan.tiles,color:PATHS[path].color,flow:path});
      summary.textContent=stop.name+' · '+plural(plan.tiles.length,'new tile')+
        (plan.clearing?' · Clears '+plural(plan.clearing,'plant or rock','plants or rocks'):'');
      fit(plan.route);
    }else{
      summary.textContent='';view.setGhost(null);
    }
    update(true);
  }
  fill(body,h('div',{class:'tr-sub'},'Path to the entrance',
    iconBtn('map','Show path',()=>{if(plan)fit(plan.route);})),
    h('p',{class:'tr-help'},'Join a stop to the nearest path that reaches the gate. Existing paths keep their paving.'),
    where.row,paving.row,edging.row,
    h('label',{class:'tr-loop'},check,'Allow clearing plants and rocks'),summary);
  fill(foot,price,note,h('div',{class:'tr-actions'},btn('Cancel',back),commit));
  body.scrollTop=0;
  preview();
  return ()=>update();
}
