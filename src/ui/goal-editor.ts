import { DOLLARS } from '../core/types.ts';
import { cleanText } from '../core/text.ts';
import { customGoal, MAX_BRIEF, MAX_TASKS, TASKS, type Task, type TaskKind, type ZooDesign } from '../content/zoo-design.ts';
import { SPECIES_IDS } from '../content/ids.ts';
import { SPECIES } from '../content/species.ts';
import { h } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { icon, type IconId } from './icons.ts';
import { starterGroup } from '../sim/community.ts';
import { num } from './text.ts';

const animalGoals:TaskKind[]=['exhibits','have_species','species_count','animal_happiness','births','mixed_exhibits','exhibit_quality','endangered_species','conservation'];
const examples:Partial<Record<TaskKind,IconId>>={
  exhibits:'wall',have_species:'paw',births:'family',animal_happiness:'heart',
  mixed_exhibits:'pair',exhibit_quality:'tree',endangered_species:'leaf',species_count:'book',
  conservation:'globe',rating:'star',stations:'signpost',transport_rides:'train',
};
const names=[...animalGoals,...(Object.keys(TASKS) as TaskKind[]).filter(k=>!animalGoals.includes(k))];
const alphabetical=[...SPECIES_IDS].sort((a,b)=>SPECIES[a].name.localeCompare(SPECIES[b].name));


export const selection=<T extends number|string>(label:string,keys:readonly T[],active:T,word:(v:T)=>string,change:(v:T)=>void)=>{
  const select=h('select',{'aria-label':label},keys.map((v,i)=>h('option',{value:i,selected:v===active},word(v))));
  select.addEventListener('change',()=>change(keys[select.selectedIndex]));
  return select;
};

export function taskEditor(d:Pick<ZooDesign,'tasks'|'months'|'brief'|'staged'|'wishlist'>,change:(fn:()=>void,refresh?:boolean)=>void,wanted=d.wishlist??[]) {
  const pool=[...wanted,...alphabetical.filter(id=>!wanted.includes(id))];
  const defaultTask=(kind:TaskKind):Task=>{
    const species=wanted.find(id=>!d.tasks.some(t=>t.species===id))??wanted[0];
    if(kind==='have_species')return {kind,target:species?starterGroup(SPECIES[species]):TASKS[kind][3],species:species??'giraffe'};
    return {kind,target:TASKS[kind][3]};
  };
  const brief=h('textarea',{rows:3,value:d.brief??'',maxlength:MAX_BRIEF,'aria-label':'Scenario brief',
    placeholder:'Describe your park and the challenge for its next director.'});
  brief.onchange=()=>change(()=>{
    brief.value=cleanText(brief.value,MAX_BRIEF);
    d.brief=brief.value||undefined;
  },false);
  const stages=h('input',{type:'checkbox','aria-label':'Play in stages'});
  stages.checked=!!d.staged;
  stages.onchange=()=>change(()=>{d.staged=stages.checked;});
  const rows=d.tasks.map((t,i)=>{
    const label=h('small',null,customGoal(t).label);
    const [,low,high]=TASKS[t.kind];
    const kind=selection('Goal '+(i+1),names,t.kind,k=>TASKS[k][0],k=>change(()=>{d.tasks[i]={...defaultTask(k),...(t.grant?{grant:t.grant}:{})};}));
    const amount=h('input',{type:'number',min:low,max:high,value:t.target,step:1,'aria-label':'Target '+(i+1),
      onchange:()=>change(()=>{
        t.target=Math.min(high,Math.max(low,Math.round(Number(amount.value)||low)));
        amount.value=String(t.target);label.textContent=customGoal(t).label;
      },false)});
    const pick=t.kind==='have_species'?selection('Species '+(i+1),pool,t.species!,k=>SPECIES[k].name,k=>change(()=>{
      t.species=k;label.textContent=customGoal(t).label;
    },false)):t.kind==='births'||t.kind==='animal_happiness'?
      selection('Species '+(i+1),['' as const,...pool],t.species??'',
        k=>k?SPECIES[k].name:t.kind==='births'?'Any species':'All animals',
        k=>change(()=>{
          if(k)t.species=k;else delete t.species;
          label.textContent=customGoal(t).label;
        },false)):null;
    const remove=iconBtn('close','Remove goal '+(i+1),()=>change(()=>{
      d.tasks.splice(i,1);
      if(!d.tasks.length){d.months=0;d.staged=false;}
    }));
    const grant=h('input',{type:'number',min:0,step:DOLLARS,max:1000000*DOLLARS,
      'aria-label':'Grant '+(i+1)+' in dollars',placeholder:'0',value:t.grant?t.grant*DOLLARS:''});
    grant.onchange=()=>change(()=>{
      const value=Math.min(1000000,Math.max(0,Math.round(Number(grant.value)/DOLLARS)));
      if(value)t.grant=value;else delete t.grant;
      grant.value=value?String(value*DOLLARS):'';
    },false);
    const move=(j:number)=>change(()=>{[d.tasks[i],d.tasks[j]]=[d.tasks[j],d.tasks[i]];});
    const up=iconBtn('up','Move goal '+(i+1)+' up',()=>move(i-1));
    const down=iconBtn('down','Move goal '+(i+1)+' down',()=>move(i+1));
    up.disabled=!i;down.disabled=i===d.tasks.length-1;
    return h('div',{class:'zd-task'},h('div',{class:'zd-row'},kind,amount,remove),pick,label,
      h('div',{class:'zd-grant'},d.staged&&h('b',null,'Stage '+(i+1)),
        d.staged&&up,d.staged&&down,h('label',null,'Grant ($)',grant)));
  });
  const add=btn('Add goal',()=>{
    const kind=names.find(k=>!d.tasks.some(t=>t.kind===k))??'have_species';
    change(()=>d.tasks.push(defaultTask(kind)));
  },{kind:'main',icon:'plus'});
  add.disabled=d.tasks.length>=MAX_TASKS;
  const starter=wanted.slice(0,MAX_TASKS-2);
  const breeding=starter.find(id=>SPECIES[id].breed>0&&SPECIES[id].groupMax>=2);
  const suggest=()=>change(()=>{
    for(const species of starter)d.tasks.push({kind:'have_species',species,target:starterGroup(SPECIES[species])});
    d.tasks.push({kind:'exhibit_quality',target:85});
    if(breeding)d.tasks.push({kind:'births',target:1,species:breeding});
  });
  const deadline=selection('Deadline',[0,3,6,12,18,24,36,48,60,120,240],d.months,n=>n?num(n)+' months':'No deadline',n=>change(()=>{d.months=n;},false));
  return h('section',{class:'zd-tasks'},
    h('div',{class:'zd-section'},icon('flag'),h('b',null,d.tasks.length?'Your challenge':'Free play'),add),
    d.tasks.length>0&&h('label',{class:'zd-order'},stages,'Play in stages'),
    h('p',null,d.tasks.length?(d.staged?
      'Finish goals in order, up to one per day. Completed stages stay finished.':
      'Reach all goals together to win.')+' Each optional grant pays once.':
      'Build at your own pace. Add up to six goals to create a challenge.'),
    !d.tasks.length&&starter.length>0&&h('div',{class:'zd-suggest'},
      btn('Use my animal plan',suggest,{icon:'paw'}),
      h('small',null,'Start with '+starter.map(id=>SPECIES[id].name).join(', ')+'. Add habitat'+(breeding?' and breeding':'')+' goals you can edit.')),
    rows,
    d.tasks.length?h('label',{class:'zd-section'},'Deadline',deadline):
      h('div',{class:'zd-examples'},h('b',null,'Choose a goal to get started'),
        (Object.keys(examples) as TaskKind[]).map(k=>
          h('button',{onclick:()=>change(()=>d.tasks.push(defaultTask(k)))},icon(examples[k]!),TASKS[k][0]))),
    h('label',{class:'zd-story'},h('b',null,'Scenario brief'),h('small',null,'Optional'),brief));
}
