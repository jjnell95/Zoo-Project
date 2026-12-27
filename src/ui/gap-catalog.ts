import { SPECIES } from '../content/index.ts';
import { checkGap, gapChoices, type GapChoice, type GapSite } from '../sim/gap-choices.ts';
import type { App } from './app.ts';
import { h,fill } from './dom.ts';
import { markOf } from './exhibit-plan.ts';
import { btn,iconBtn } from './parts.ts';
import { money,plural } from './text.ts';

const pageSize=4;
const name=(q:GapChoice)=>SPECIES[q.id].name+(q.shore?' · Shore':q.tank?' · Tank':'');
type Home='tank'|'land'|'either';
export function gapCatalog(app:App,select:(plan:GapSite,q:GapChoice)=>void,back:()=>void){
  const s=app.sim();
  const search=h('input',{type:'search',placeholder:'Find an animal','aria-label':'Find an animal for this gap'});
  const filter=h('select',{'aria-label':'Filter animals by collection'},
    [['all','All animals'],['wanted','Wish list'],['new','New to zoo'],['land','Land & shore'],['tank','Tanks']].map(
      ([value,label])=>h('option',{value},label)));
  const title=h('b'),hint=h('small'),cards=h('div',{class:'gc-cards'}),status=h('span',{'aria-live':'polite'});
  let page=0,choices:GapChoice[]=[],site:GapSite|undefined,problem='';
  const prev=iconBtn('left','Previous animals',()=>{page--;show();});
  const next=iconBtn('right','Next animals',()=>{page++;show();});
  const root=h('div',{class:'pz-right gc-panel'},
    h('div',{class:'gc-heading'},title,btn('Close list',back)),
    h('div',{class:'gc-filters'},search,filter),hint,cards,h('div',{class:'gc-heading'},prev,status,next));
  function row(context:GapSite,q:GapChoice){
    const result=checkGap(s,context,q);
    const blocked=typeof result==='string';
    const label=name(q);
    const amount=plural(q.count,'adult');
    const action=h('button',{type:'button',class:'gc-option',disabled:blocked,
      'aria-label':'Preview '+label+' for '+amount,title:blocked?result:'Preview this group on the map'},
      app.portrait('species',q.id),
      h('span',{class:'gc-body'},h('b',null,label),
        h('span',null,amount+' · '+q.need+' tiles'+(q.wanted?' · Wish list':'')),
        h('small',{class:blocked?'gc-issue':''},blocked?result:
          [result.fit.site.windows?plural(result.fit.site.windows,'viewing panel'):'No linked view',
            !s.state.freeBuild&&money(result.fit.site.price)].filter(Boolean).join(' · '))),
      !blocked&&markOf(result.care.score));
    if(!blocked)action.onclick=()=>select(result.choice,q);
    return action;
  }
  function show(){
    const text=search.value.trim().toLowerCase(),collection=filter.value;
    const matches=choices.filter(q=>(collection==='all'||(collection==='wanted'?q.wanted:
      collection==='new'?!q.present:collection==='tank'?q.tank:!q.tank))&&name(q).toLowerCase().includes(text));
    const start=pageSize*page,group=matches.slice(start,start+pageSize);
    prev.disabled=page<=0;next.disabled=start+pageSize>=matches.length;
    status.textContent=group.length?(start+1)+'–'+(start+group.length)+' of '+matches.length:'No matches';
    const here=site;
    fill(cards,here&&group.length?group.map(q=>row(here,q)):h('p',{class:'note'},!here?
      problem||'Draw one connected outline on free ground.':!choices.length?
      'Make more room for the smallest available group.':'Try a different search, filter or outline.'));
  }
  search.oninput=filter.onchange=()=>{page=0;show();};
  function update(value:GapSite|undefined,area:number,home:Home,message:string){
    site=message?undefined:value;problem=message;page=0;
    choices=site?gapChoices(s,area,home):[];
    title.textContent='What fits '+plural(area,'tile')+'?';
    hint.textContent=(site?.mark.bank?'A solid wall can separate a tank from land. ':home==='tank'?'Shared glass requires a tank. ':home==='land'?'Shared fences need land or shore. ':'')+
      'Preview a group to change its size. Each animal gets room to grow.';
    show();
  }
  return {root,update,focus:()=>search.focus({preventScroll:true})};
}
