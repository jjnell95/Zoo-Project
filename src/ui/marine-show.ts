import type { Building, LightId, Sim } from '../core/types.ts';
import { TICKS_PER_DAY, TICKS_PER_SEC } from '../core/types.ts';
import { ACTS, ACT_IDS, GAPS, LEAD_IN, MAX_ACTS, debut, maxCast, runTime, segment, showTitle, type Act, type MarineProgram } from '../core/marine.ts';
import { SPECIES } from '../content/index.ts';
import { canStar, casting, chooseStage, duration, nextShow, resting, showProblem, showTanks, stageFor } from '../sim/shows.ts';
import { rehearse, type Rehearsal } from '../sim/rehearsal.ts';
import { frameTicks } from '../core/game.ts';
import type { App } from './app.ts';
import { h, fill, type Binds } from './dom.ts';
import { icon } from './icons.ts';
import { btn, iconBtn } from './parts.ts';
import { trialCamera } from './trial-camera.ts';
import { plural } from './text.ts';

const seconds=(ticks:number)=> +(ticks/TICKS_PER_SEC).toFixed(1)+' s';
const time=(ticks:number)=>Math.floor(Math.max(0,ticks)/TICKS_PER_SEC)+'s';
const isWatching=(app:App,id:number)=>app.following()?.type==='building'&&app.following()?.id===id;
export function showTime(s:Sim,b:Building):string{
  const w=b.show, tick=s.state.tick;
  if(w?.until)return w.bill?segment(w.bill,tick-w.next).name:'On right now!';
  if(w?.tank)return 'Starts in '+time(w.next-tick+9);
  if(!stageFor(s,b))return b.program?.tank?'Check the cast and tank':'Needs a tank with show animals nearby';
  const next=nextShow(s,b);
  return next?'In '+plural(Math.max(1,Math.ceil((next-tick)/TICKS_PER_DAY)),'day'):'On demand';
}
export function showPanel(app:App,bind:Binds,get:()=>Building) {
  const sim=app.sim(), id=get().id, ref={type:'building' as const,id};
  const watch=()=>{if(isWatching(app,id))app.follow(null);else app.follow(ref);bind.update();};
  const call=btn('Call audience',()=>{
    if(!app.run({type:'callShow',building:id},'click').ok)return;
    app.follow(ref);
    if(!app.game.speed()) app.toast('Doors open. Resume play to let guests take their seats.');
    bind.update();
  },{icon:'ticket'});
  const follow=btn('Watch',watch,{icon:'eye'});
  const edit=btn('Create show',()=>app.editShow(id),{icon:'pencil',kind:'main'});
  bind.text(edit.querySelector('span')!,()=>get().program?'Edit show':'Create show');
  bind.text(follow.querySelector('span')!,()=>isWatching(app,id)?'Leave view':'Watch');
  bind.show(call,()=>!get().show?.tank && !sim.state.planning);
  bind.attr(call,'disabled',()=>!!showProblem(sim,get(),get().program,true));
  bind.attr(call,'title',()=>showProblem(sim,get(),get().program,true)||'Open the doors and give guests 11 seconds at normal speed to arrive.');
  const status=bind.text(h('strong'),()=>get().show?.tank ? get().show?.bill?.title??'Stadium show' : get().program?.title??'Stadium show');
  const line=bind.text(h('span'),()=>{
    const b=get(),w=b.show;
    if(w?.until)return showTime(sim,b)+' · '+time(w.until-sim.state.tick+9)+' left';
    if(w?.tank)return 'Taking seats · '+showTime(sim,b);
    if(b.program&&!sim.state.planning){
      const why=showProblem(sim,b,b.program,true);
      if(why)return why;
    }
    const e=stageFor(sim,b);
    return e ? e.name+' · '+showTime(sim,b) : 'Dolphins, seals, sea lions, belugas or orcas within eight tiles.';
  });
  const progress=bind.show(h('progress'),()=>!!get().show?.until);
  bind.attr(progress,'aria-label',()=>'Show progress');
  bind.attr(progress,'value',()=>{const w=get().show;return String(w?.until?(sim.state.tick-w.next)/duration(w):0);});
  return h('div',{class:'ms-inspect'},status,line,progress,h('div',{class:'btns'},edit,follow,call,btn('Events calendar',()=>app.manageGuests('events',undefined,id),{icon:'calendar'})));
}

// Little line drawings of the trajectories, also used on the running order.
const traces:Record<Act,string>={
  parade:'M2 14Q6 10 10 14T18 14T26 14T34 14',
  wave:'M2 15Q6 2 12 15Q17 -4 23 15Q29 2 34 15',
  sound:'M2 9C12 9 10 23 18 23S24 9 34 9',
  look:'M3 18C15 18 12 3 18 3S21 18 33 18',
  roll:'M2 16C19 22 29 4 17 4S16 24 34 11',
  skim:'M2 17Q10 -1 18 17Q26 -1 34 17',
  twist:'M2 18C4 9 21 -3 20 7S10 7 16 4S30 7 34 18',
  bow:'M2 19Q18 -13 34 19',
};
function trace(id:Act) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 36 26');
  svg.setAttribute('aria-hidden','true');
  for(const [d,c] of [['M1 16H35','#52a9bc'],[traces[id],'currentColor']]){
    const line=document.createElementNS(ns,'path');
    line.setAttribute('d',d);line.setAttribute('stroke',c);line.setAttribute('stroke-width','2.3');
    line.setAttribute('stroke-linecap','round');line.setAttribute('fill','none');
    svg.append(line);
  }
  return svg;
}

export function showEditor(app:App,id:number,close:()=>void){
  const s=app.sim(),b=s.d.byId.building(id)!;
  const original=b.program, p=original?structuredClone(original):debut();
  const title=h('input',{type:'text',value:p.title,maxlength:36,'aria-label':'Show name',oninput:()=>{p.title=showTitle(title.value);status();}});
  const gap=h('select',{'aria-label':'Show schedule'},GAPS.map(v=>h('option',{value:v},v==='monthly'?'Same day every month':v?v+' days of rest':'On demand only')));
  gap.value=String(p.days);
  gap.onchange=()=>{p.days=gap.value==='monthly'?'monthly':+gap.value as MarineProgram['days'];status();};
  const stamp=h('span',{class:'ms-total'}),acts=h('div',{class:'ms-list'}), roster=h('div',{class:'ms-cast'});
  const tanks=showTanks(s,b);
  const tank=h('select',{'aria-label':'Tank'},h('option',{value:0},'Nearest suitable tank'),tanks.map(({tank,distance})=>
    h('option',{value:tank.id},tank.name+' · '+Math.ceil(distance)+' tiles')));
  if(p.tank&&!tanks.some(d=>d.tank.id===p.tank))tank.append(h('option',{value:p.tank},'Out of reach · choose another tank'));
  tank.value=String(p.tank);
  tank.onchange=()=>{p.tank=+tank.value;p.cast=[];artists();};
  const stage=h('div',{class:'ms-switch'}),stageHint=h('p',{class:'ms-help'}),castMode=h('div',{class:'ms-mode'});
  const note=h('div',{class:'ms-note',role:'status'}), menu=h('div',{class:'ms-menu'});
  const hint=h('p',{class:'ms-help ms-description'});
  const describe=(a:Act)=>{hint.textContent=ACTS[a].text;};
  const rehearseButton=btn('Rehearse',()=>{
    const why=showProblem(s,b,p);
    if(why){note.textContent=why;return;}
    app.rehearse(rehearse(s,b,p));
  },{icon:'play'});
  function save(program:MarineProgram|null){
    const result=app.run({type:'marineProgram',building:id,program},'click');
    if(!result.ok){note.textContent=result.reason??'Check your show.';return;}
    close();
    app.toast(program?program.title+' saved. '+(b.show?.tank?'Your changes start with the next show.':program.days?'The doors open automatically.':'Choose Call audience to start.'):'The original stadium show is back.','good');
  }
  const saveButton=btn('Save show',()=>save(p),{icon:'check',kind:'main'});
  function status(){
    const missing=!p.title?'Give the show a name.':!p.acts.length?'Add at least one act.':'';
    const error=missing||s.preview({type:'marineProgram',building:id,program:p}).reason;
    const why=showProblem(s,b,p);
    saveButton.disabled=!!error;
    saveButton.title=error||'Save this show at the stadium';
    rehearseButton.disabled=!!missing||!!why;
    rehearseButton.title=missing||why||'Try the whole show with the zoo clock stopped';
    stamp.textContent=p.acts.length+' / '+MAX_ACTS+' acts · '+seconds(runTime(p));
    const changed=JSON.stringify(original)!==JSON.stringify(p);
    note.textContent=missing||(changed&&error)||why||(b.show?.tank?'Changes apply to the next show.':p.days==='monthly'?'Set the date in Guest events. A missed show keeps its slot next month.':p.days?'Rehearsal leaves your zoo and animals untouched.':'Call the audience from the stadium when you’re ready.');
    note.classList.toggle('ms-warn',!!missing||!!why||!!(changed&&error));
  }
  function artists(){
    const e=chooseStage(s,b,p), limit=maxCast(p.stage);
    const options=e?s.d.animalsIn(e.id).filter(canStar):[], ready=e?casting(s,b,e.id,p):[];
    const pinned=p.cast.length>0;
    fill(stage,...(['pool','tank'] as const).map(value=>{
      const tooMany=p.cast.length>maxCast(value);
      const option=h('button',{'aria-pressed':String(p.stage===value),onclick:()=>{p.stage=value;artists();}},
        icon(value==='pool'?'ticket':'wave'),value==='pool'?'Stadium pool':'Home tank');
      option.disabled=tooMany;
      if(tooMany)option.title='Choose three or fewer performers for the stadium pool.';
      return option;
    }));
    stageHint.textContent=p.stage==='pool'?'Up to three performers in front of the stands.':
      'Up to six perform in their own water, with the habitat as their backdrop.';
    const reset=btn('Rotate cast',()=>{p.cast=[];artists();},{icon:'redo',kind:'quiet'});
    reset.disabled=!pinned;
    fill(castMode,h('b',null,pinned?p.cast.length+' / '+limit+' selected':ready.length+' ready · auto'),reset);
    const missing=p.cast.filter(n=>!options.some(a=>a.id===n));
    fill(roster,missing.map(n=>btn('Remove unavailable performer',()=>{p.cast=p.cast.filter(id=>id!==n);artists();},{icon:'close'})),
      options.map(a=>{
        const position=p.cast.indexOf(a.id), included=position>=0, rest=resting(s,a,b,p);
        const r=h('button',{class:'ms-animal','aria-pressed':String(included),'aria-label':'Cast '+a.name,
          onclick:()=>{
            if(!included){p.tank=e!.id;tank.value=String(p.tank);p.cast.push(a.id);}
            else p.cast.splice(position,1);
            artists();
          }},
          app.portrait('species',a.species),h('div',null,h('b',null,a.name),h('small',null,SPECIES[a.species].name)),
          h('small',{class:rest?'resting':'ready'},rest||'Ready'),
          h('span',null,included?position+1:!pinned&&ready.includes(a)?icon('check'):icon('plus')));
        r.disabled=!included&&p.cast.length>=limit;
        return r;
      }),!options.length&&h('div',{class:'ms-absent'},icon('wave'),h('b',null,'No performers here yet'),
        h('p',null,'Place a tank within eight tiles. Adopt dolphins, sea lions, harbor seals, belugas or orcas. You can save the routine now.')));
    status();
  }
  function move(from:number,to:number){
    p.acts.splice(to,0,...p.acts.splice(from,1));
    runningOrder(to);
  }
  let drag=-1;
  function runningOrder(show?:number){
    let seconds=LEAD_IN/TICKS_PER_SEC;
    fill(acts,p.acts.map((a,i)=>{
      const {name,ticks}=ACTS[a];
      const up=iconBtn('up','Move '+name+' earlier',()=>move(i,i-1));
      const down=iconBtn('down','Move '+name+' later',()=>move(i,i+1));
      up.disabled=i===0; down.disabled=i===p.acts.length-1;
      const row=h('div',{class:'ms-act',draggable:'true',title:ACTS[a].text},
        h('small',null,i+1),trace(a),h('b',null,name),h('span',null,+seconds.toFixed(1)+' s'),up,down,
        iconBtn('close','Remove '+name,()=>{p.acts.splice(i,1);runningOrder();}));
      row.onmouseenter=()=>describe(a);
      row.addEventListener('focusin',()=>describe(a));
      row.ondragstart=ev=>{drag=i;ev.dataTransfer?.setData('text/plain',name);};
      row.ondragover=ev=>{if(drag!==-1){ev.preventDefault();row.classList.add('hover');}};
      row.ondragleave=()=>row.classList.remove('hover');
      row.ondrop=ev=>{ev.preventDefault();if(drag!==-1)move(drag,i);drag=-1;};
      row.ondragend=()=>{drag=-1;};
      seconds+=ticks/TICKS_PER_SEC;
      return row;
    }),!p.acts.length&&h('p',{class:'ms-help'},'Choose an act below to get started.'));
    if(show!==undefined)acts.children[show]?.scrollIntoView({block:'nearest'});
    for(const button of menu.querySelectorAll('button'))button.disabled=p.acts.length>=MAX_ACTS;
    status();
  }
  fill(menu,ACT_IDS.map(a=>{
    const add=h('button',{title:ACTS[a].text,'aria-label':'Add '+ACTS[a].name,
      onclick:()=>{if(p.acts.length<MAX_ACTS){p.acts.push(a);runningOrder(p.acts.length-1);}}},
      trace(a),h('span',null,ACTS[a].name));
    add.onmouseenter=add.onfocus=()=>describe(a);
    return add;
  }));
  artists(); runningOrder();
  hint.textContent='Select acts to add them. Drag or use the arrows to reorder.';
  return h('section',{class:'ms-sheet'},
    h('div',{class:'ms-banner'},icon('wave'),
      h('label',null,'Show name',title),h('label',null,'Schedule',gap),stamp),
    h('div',{class:'ms-columns'},
      h('div',{class:'ms-performers'},h('h3',null,'Stage & performers'),stage,stageHint,tank,castMode,roster,
        h('p',{class:'ms-help'},'Pick animals in order of appearance or rotate the cast automatically. Animals who need rest sit out.')),
      h('div',{class:'ms-order'},h('h3',null,'Running order',h('small',null,'Start time at normal speed')),acts,
        h('h3',null,'Add an act'),menu,hint)),
    h('div',{class:'ms-bottom'},
      original&&btn('House show',()=>save(null),{kind:'quiet',icon:'undo',title:'Return to the automatic stadium show. You can undo this change.'}),
      note,rehearseButton,saveButton));
}

export function watchShow(app:App,model:Rehearsal,close:()=>void){
  const {sim,venue,length}=model,program=sim.d.byId.building(venue)!.program!;
  const spot={type:'building',id:venue} as const;
  let playhead=0,paused=false,slow=false,light=0;
  const caption=h('span'), lights:LightId[]=['day','golden','evening','misty'];
  const scrub=h('input',{type:'range',min:0,max:length-1,step:1,'aria-label':'Rehearsal time'});
  const timeline=h('div',{class:'ms-timeline'});
  let at=LEAD_IN;
  fill(timeline,program.acts.map((a,i)=>{
    const start=at;
    at+=ACTS[a].ticks;
    return h('button',{title:'Jump to '+ACTS[a].name,onclick:()=>{seek(start);}},i+1+' · '+ACTS[a].name);
  }));
  let shown=-3;
  const pause=iconBtn('pause','Pause rehearsal',()=>toggle());
  function toggle(){
    paused=!paused;
    const label=paused?'Play rehearsal':'Pause rehearsal';
    pause.title=label;pause.setAttribute('aria-label',label);
    fill(pause,icon(paused?'play':'pause'));
  }
  function seek(tick:number){
    playhead=tick%length;
    model.seek(playhead);
    const cue=segment(program,playhead);
    if(shown!==cue.index){
      for(const [i,item] of Array.from(timeline.children).entries())item.classList.toggle('current',i===cue.index);
      shown=cue.index;
    }
    scrub.value=String(Math.floor(playhead));
    const text='Rehearsal · '+cue.name+' · '+time(playhead)+' / '+seconds(length);
    if(text!==caption.textContent)caption.textContent=text;
  }
  scrub.oninput=()=>{if(!paused)toggle();seek(+scrub.value);};
  seek(0);
  const guest=app.game.visit(sim,{x:model.ring.x,y:model.ring.y,span:7.8},dt=>{
    if(!paused)seek(playhead+frameTicks(dt,1)*(slow?.42:1));
    return {alpha:playhead%1,paused};
  });
  const {view}=guest;
  view.light('day',true);view.follow(spot,true);
  const rate=btn('1×',()=>{slow=!slow;rate.querySelector('span')!.textContent=slow?'0.4×':'1×';},{title:'Slow motion'});
  const camera=h('div',{class:'et-card et-camera'},
    iconBtn('light','Change light',()=>view.light(lights[light=(light+1)%lights.length])),
    iconBtn('minus','Zoom out',()=>view.zoomBy(.8)),iconBtn('plus','Zoom in',()=>view.zoomBy(1.25)),
    iconBtn('eye','Whole cast',()=>{track.value='0';view.follow(null);view.follow(spot,true);}));
  const track=h('select',{'aria-label':'Rehearsal camera'},h('option',{value:0},'Whole cast'),
    model.cast.map(a=>h('option',{value:a.id},a.name)));
  track.onchange=()=>view.follow(+track.value?{type:'animal',id:+track.value}:spot,true);
  const board=h('div',{class:'et-card ms-bar'},h('div',null,pause,rate,scrub),timeline);
  const el=h('section',{class:'et-viewport ms-rehearsal',tabindex:-1,'data-first':true,'aria-label':'Show rehearsal'},
    h('div',{class:'et-top'},h('div',{class:'et-card et-name'},icon('wave'),h('div',null,h('b',null,program.title),caption)),
      h('div',{class:'et-card'},track),camera,btn('Back to show',close,{icon:'left',cls:'et-exit'})),
    h('div',{class:'et-bottom'},board));
  trialCamera(el,view,()=>true,()=>{});
  el.onkeydown=e=>{
    if(e.target!==el)return;
    if(e.code==='Space')toggle();
    else if(e.code==='ArrowRight')seek(playhead+5);
    else if(e.code==='ArrowLeft')seek(playhead+length-5);
    else return;
    e.preventDefault();
  };
  return {el,leave:guest.close};
}
