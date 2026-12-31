import { SPECIES } from '../content/index.ts';
import type { Building } from '../core/types.ts';
import { watchViews } from '../sim/watch.ts';
import type { App } from './app.ts';
import { h, type Binds } from './dom.ts';
import { btn } from './parts.ts';
import { plural } from './text.ts';

export function watchPanel(app:App,b:Binds,get:()=>Building){
  const s=app.sim(),whale=get().def==='whale_watch';
  let views=watchViews(s,get()),stamp='';
  b.add(()=>{
    const key=s.edits+' '+s.state.tick;
    if(stamp!==key){views=watchViews(s,get());stamp=key;}
  });
  const heading=b.text(h('b'),()=>plural(get().watch?.visitors??0,'guest')+' with a sighting');
  const latest=b.text(h('span'),()=>{
    const last=get().watch;
    return last?'Last spotted · '+SPECIES[last.species].name+(last.display?' in action':''):'Waiting for the first sighting';
  });
  const text=b.text(h('p'),()=>{
    if(!get().open)return 'Open this attraction to welcome guests.';
    return views.length?'In view now · '+views.map(a=>a.name).slice(0,4).join(', '):
      'Face the rail toward '+(whale?'a whale lagoon':'a predator habitat')+'. Use a clear viewing fence and leave a gap in tall plants.';
  });
  const focus=b.show(btn('Watch wildlife',()=>{
    const a=views[0];if(a)app.spotlight(a.id,whale?'Whales':'Predators');
  },{icon:'eye'}),()=>!!views.length);
  const watching=()=>s.state.guests.find(g=>g.goal.type==='building'&&g.goal.id===get().id&&g.state==='use'&&!g.visit?.line);
  const visitors=b.show(btn('Guest journal',()=>{
    const g=watching();if(g)app.show({type:'guest',id:g.id},8,'passport');
  },{icon:'crowd'}),()=>!!watching());
  return h('section',{class:'terrace-status','aria-label':'Wildlife sightings'},heading,latest,text,
    h('small',null,'Each sighting adds 8 learning points, or 16 for a special display.'),h('div',null,focus,visitors));
}
