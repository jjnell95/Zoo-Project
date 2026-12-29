import type {Building} from '../core/types.ts';
import {BUILDINGS} from '../content/index.ts';
import {TABLE_X} from '../core/terrace.ts';
import {dinnerViews} from '../sim/terrace.ts';
import type {App} from './app.ts';
import {h,type Binds} from './dom.ts';
import {btn} from './parts.ts';
import {plural} from './text.ts';
import './terrace.css';

export function terracePanel(app:App,b:Binds,get:()=>Building){
  const sim=app.sim();
  let info=dinnerViews(sim,get()),stamp='';
  b.add(()=>{
    const key=sim.edits+' '+sim.state.tick;
    if(key!==stamp){info=dinnerViews(sim,get());stamp=key;}
  });
  const heading=b.text(h('b'),()=>info.seated.length+' of '+TABLE_X.length+' tables occupied');
  const row=b.text(h('span'),()=>{
    const n=info.seatedWithSight.length;
    return !n?'No sightings yet at these tables':plural(n,'group')+' spotted wildlife during this meal';
  });
  const table=b.text(h('p'),()=>{
    const q=info.outlook[0];
    const sight=info.present?plural(info.present,'animal')+' in view now from '+plural(info.tables,'table')+'.':
      q?'No resident is visible right now.':'Face the open rail toward a viewing fence. Check for tall planting and paused visits.';
    return (q?q.name+' · '+q.count+' of '+TABLE_X.length+' tables overlook this habitat. ':'')+sight;
  });
  const relief=b.text(h('small'),()=>{
    const {door,weather}=info;
    const status=!get().open?'Closed':!door.open?door.word:'Door · X '+(door.x+1)+' · Y '+(door.y+1);
    const cover=weather==='rain'?'Rain cover active':weather==='hot'?'Sheltered from heat':'Covered seating';
    const energy=BUILDINGS.cedar_terrace.relief!.energy;
    return status+' · '+cover+' · Up to +'+energy+' energy after a meal.';
  });
  const find=b.show(btn('View habitat',()=>{
    const site=info.outlook[0];if(site)app.show({type:'exhibit',id:site.exhibit},17,'guests');
  },{icon:'eye'}),()=>!!info.outlook[0]);
  const follow=b.show(btn('Meet diners',()=>{
    const g=info.seatedWithSight[0]??info.seated[0];
    if(g)app.show({type:'guest',id:g.id},8,'passport');
  },{icon:'crowd'}),()=>!!info.seated.length);
  return h('section',{class:'terrace-status','aria-label':'Dining and wildlife'},
    heading,row,table,relief,h('div',null,find,follow));
}
