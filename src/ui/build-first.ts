import { DOLLARS } from '../core/types.ts';
import { clamp } from '../core/grid.ts';
import { cleanText } from '../core/text.ts';
import { type OpeningRules, setOpeningRules, exhibitView } from '../sim/opening.ts';
import { connected } from '../sim/paths.ts';
import { selection, taskEditor } from './goal-editor.ts';
import type { App } from './app.ts';
import { h, fill, type Child } from './dom.ts';
import { btn } from './parts.ts';
import { icon } from './icons.ts';
import { MONTHS, plural } from './text.ts';

export function openingSheet(app:App,close:()=>void) {
  const sim=app.sim(),s=sim.state,d=s.design!;
  const rules:OpeningRules={name:s.zooName,brief:d.brief,staged:d.staged,budget:d.budget,research:d.research,tasks:structuredClone(d.tasks),months:d.months};
  const goals=h('div',{class:'od-goals'}),note=h('p',{class:'od-status',role:'status',hidden:true});
  const render=()=>fill(goals,taskEditor(rules,(fn,refresh=true)=>{fn();if(refresh)render();},d.wishlist));
  render();
  const field=(name:string,...kids:Child[])=>h('label',{class:'od-field'},h('b',null,name),...kids);
  const zoo=h('input',{type:'text','aria-label':'Opening zoo name',value:s.zooName,maxlength:32,autocomplete:'off'});
  const month=selection('Opening month',MONTHS.map((_,i)=>i),s.startMonth,i=>MONTHS[i],v=>rules.month=v);
  const ticket=h('input',{type:'number','aria-label':'Admission in dollars',value:Math.round(s.admission*100)/10,min:0,max:20*DOLLARS,step:.1});
  const readTicket=()=>clamp(Math.round(Number(ticket.value)*10)/100,0,20);
  ticket.onchange=()=>{ticket.value=String(Math.round(readTicket()*100)/10);};
  const research=h('input',{type:'checkbox'});research.checked=rules.research;
  const unlimited=h('input',{type:'checkbox'});unlimited.checked=!rules.budget;
  const cash=h('input',{type:'number','aria-label':'Opening cash in dollars',value:(rules.budget||10000)*DOLLARS,min:DOLLARS,max:1e6*DOLLARS,step:DOLLARS,disabled:unlimited.checked});
  unlimited.onchange=()=>{cash.disabled=unlimited.checked;};
  cash.onchange=()=>{cash.value=String(clamp(Math.round(Number(cash.value)/DOLLARS),1,1e6)*DOLLARS);};
  const issue=(msg:string)=>{note.hidden=false;note.textContent=msg;app.sfx('deny');};
  const commit=()=>{
    rules.name=cleanText(zoo.value,32)||s.zooName;
    rules.research=research.checked;rules.admission=readTicket();
    rules.budget=unlimited.checked?0:clamp(Math.round(Number(cash.value)/DOLLARS),1,1e6);
    try{setOpeningRules(sim,rules);return true;}
    catch(e){issue(e instanceof Error?e.message:'Check the opening goals.');return false;}
  };
  const camera=app.game.view.center();
  const home=s.openingView;
  const views=['gate','current',...(home?['saved']:[]),...s.exhibits.map(e=>String(e.id))];
  const names:Record<string,string>={gate:'Zoo entrance',current:'This camera angle',saved:'Saved camera angle'};
  const choose=selection('Opening view',views,home?'saved':'gate',
    k=>names[k]??sim.d.byId.exhibit(Number(k))!.name,k=>{
      const ex=sim.d.byId.exhibit(Number(k));
      rules.openingView=ex?exhibitView(sim,ex,camera.rot):k==='current'?{
        x:clamp(camera.x,0,s.world.w),y:clamp(camera.y,0,s.world.h),span:clamp(camera.zoom,3.2,70),rot:camera.rot
      }:k==='saved'?home:null;
    });
  const stops=(s.transport??[]).flatMap(l=>l.stops);
  const isolated=stops.filter(stop=>!connected(sim,stop.tile)).length;
  const summary=h('div',{class:'od-summary'},
    h('div',null,icon('paw'),plural(s.animals.length,'animal')),
    h('div',null,icon('tree'),plural(s.exhibits.length,'exhibit')),
    h('div',null,icon('house'),plural(s.buildings.length-1,'building')));
  const form=h('div',{class:'od-page zd-content'},summary,
    isolated>0&&h('p',{class:'od-warn'},plural(isolated,'stop')+' out of reach. Connect the line to the entrance to attract riders.'),
    h('div',{class:'od-cols'},
      h('div',{class:'od-settings'},
        field('Zoo name',zoo),
        field('Opening view',choose,h('small',null,'Start and reload here.')),
        h('div',{class:'od-pair'},field('Opening month',month),field('Admission ($)',ticket)),
        field('Starting cash ($)',cash),
        h('label',null,unlimited,'Unlimited funds'),
        h('label',null,research,'Unlock all research'),
        h('p',null,'All construction so far is free. Your opening budget starts when guests arrive.'),
        h('p',null,'Your game keeps a copy of this park. Use Options → Edit opening park to change it and play again.')),
      goals));
  const footer=h('div',{class:'od-actions'},note,
    btn('Keep building',()=>{if(commit())close();}),
    btn('Save plan',()=>{if(commit()){close();app.saveDialog('save');}},{icon:'save'}),
    btn('Open gates',()=>{
      if(!commit())return;
      const why=app.game.playPlan(false);
      if(why){issue(why);return;}
      close();app.sfx('good');
      app.toast(rules.name+' is open!','good',rules.tasks.length?()=>app.list('goals'):undefined);
    },{kind:'main',icon:'play'}));
  return [form,footer];
}
