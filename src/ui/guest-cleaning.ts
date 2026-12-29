import { editPatrol } from './patrol.ts';
import { clamp, tx, ty } from '../core/grid.ts';
import type { Sim } from '../core/types.ts';
import { BIN_REACH, binRange } from '../sim/bin-reach.ts';
import { canOrder, cleanPaths, type Cleanup } from '../sim/clean-paths.ts';
import { coveragePercent, type VisitorReport } from '../sim/guest-report.ts';
import { MAX_FACILITIES } from '../sim/guest-sites.ts';
import { FAR } from '../sim/paths.ts';
import { cleanupRun, WAGES } from '../sim/staff.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { guestMap, TINT, type GuestLayer } from './guest-map.ts';
import { btn, iconBtn } from './parts.ts';
import { money, num, plural } from './text.ts';
import type { GuestMemory } from './sheet-memory.ts';
import './guest-cleaning.css';

const dirty='#fa7955',can='#184937',route='#a8cfff';

function layer(s:Sim,c:Cleanup,spots:number[],extra:Set<number>,walk:number[],near:Map<number,number>):GuestLayer{
  return {
    label:'Cleanliness map. Click a path or use the arrow keys to inspect it. Drag to pan.',
    markers:spots,
    color(t){
      if(extra.has(t))return TINT.proposal;
      return c.covered.has(t)?TINT.short:TINT.far;
    },
    draw(g,x,y,k){
      const line=(tone:string,width:number)=>{g.strokeStyle=tone;g.lineWidth=width;g.stroke();};
      const dot=(color:string)=>{g.fillStyle=color;g.fill();};
      g.save();
      if(near.size){
        g.beginPath();
        for(const t of near.keys())g.rect(x(t)-k/2,y(t)-k/2,k,k);
        dot('#ffffdf85');line('#eff7dc9c',1.5);
      }
      if(walk.length){
        g.beginPath();g.lineCap='round';g.lineJoin='round';
        for(const i of walk)g.lineTo(x(i),y(i));
        line('#163763',9);line(route,5);
        g.beginPath();g.arc(x(walk[0]),y(walk[0]),10,0,2*Math.PI);dot(route);line('#163763',3);
      }
      for(const [i,b] of c.cans){
        const full=b.litterLoad>=100;
        const a=x(i),v=y(i),r=clamp(k*.45,7,12);
        g.beginPath();g.roundRect(a-r,v-r,r*2,r*2,3);
        dot(!b.open?'#7b7661':full?'#9d2819':can);line('#fff6d9',2.8);
        g.fillStyle='#fff6d9';
        if(full||!b.open){
          g.font='900 '+(r*1.72)+'px Signika, sans-serif';g.fillText(full?'!':'×',a,v+.5);
        }else g.fillRect(a-r*.59,v+r*.66-r*1.32*b.litterLoad/100,r*1.18,r*1.32*b.litterLoad/100);
      }
      // Leave the fill gauge visible when a wrapper is beside a can.
      for(const i of c.dirty){
        const corner=c.cans.has(i)?clamp(k*.36,7,9):0;
        const radius=corner?5:clamp(Math.sqrt(s.state.world.litter[i])+1,9,13);
        g.beginPath();g.arc(x(i)+corner,y(i)-corner,radius,0,2*Math.PI);
        dot(dirty);line('#642908',2.6);
      }
      for(const [j,i] of spots.entries()){
        g.beginPath();g.arc(x(i),y(i),16,0,2*Math.PI);
        dot('#fff1bd');line('#623e14',3);
        g.font='800 21px Signika, sans-serif';g.fillStyle='#543107';g.fillText(String(j+1),x(i),y(i)+1);
      }
      g.restore();
    }
  };
}

export function guestCleaning(app:App,depart:()=>void,status:HTMLElement,r:VisitorReport,worker?:number,m?:GuestMemory){
  const s=app.sim(),w=s.state.world;
  const was=m?.spot.clean,joined=(t:number)=>r.gate[t]!==FAR;
  let c=cleanPaths(s,r),spots=was?.spots.filter(joined)??[];
  if(m){m.spot.clean=undefined;m.page=()=>{m.spot.clean={tile,spots};};}
  let tile=was&&joined(was.tile)?was.tile:c.trouble[0]??c.suggest(1)[0]??r.paths[0]??-1;
  const map=guestMap(s,r,choose);
  const meter=h('div',{class:'gm-detail'}),action=h('div',{class:'gm-preview cl-spot'}),
    planner=h('div',{class:'gm-preview cl-plan'});
  const key=(color:string,name:string,cls='')=>h('span',null,h('i',{class:cls,style:'--swatch:'+color}),name);
  const legend=h('div',{class:'gm-key'},key(TINT.short,'In reach'),key(TINT.far,'No open can'),
    key(can,'Trash can','square'),key(dirty,'Litter','circle'),key(route,'Worker route'),key(TINT.proposal,'New coverage'));
  const line=(a:string,b:string)=>h('div',{class:'gm-line'},h('span',null,a),h('strong',null,b));
  const message=(text:string)=>{status.textContent=text;};
  const refresh=(text:string)=>{c=cleanPaths(s,r);message(text);update();};
  const count=h('select',{'aria-label':'Target number of cans'},
    [1,2,3,4,6,8,12,16].map(n=>h('option',{value:n,selected:n===(spots.length>4?12:4)},'Up to '+n)));
  const suggest=btn('Suggest sites',()=>{
    const limit=Number(count.value);
    if(limit<=spots.length){message('Raise the target or clear some sites to add more.');return;}
    const next=c.suggest(limit,spots);
    if(next.length===spots.length){message('No additional uncovered paths fit the available sites and budget.');return;}
    tile=next[spots.length];spots=next;
    message('Select a numbered site to remove it, or a path to add another.');update();
  },{icon:'map',title:'Start with gaps near food, litter and busy paths'});
  const clear=btn('Clear',()=>{spots=[];message('');update();});
  function choose(t:number){
    if(t<0||r.gate[t]===FAR){message('Select a path connected to the entrance.');return;}
    tile=t;message('');update();
  }
  function locate(by:number){
    const items=c.trouble,n=items.length;
    if(!n)return;
    const i=items.indexOf(tile);
    choose(items[i<0?0:(i+n+by)%n]);map.focus(tile);
  }
  function update(){
    const x=tx(w,tile),y=ty(w,tile),has=tile>=0;
    const trash=has?w.litter[tile]:0,bin=c.cans.get(tile),target=spots.indexOf(tile);
    const gained=c.gain(spots),size=r.paths.length,coverage=c.covered.size;
    const fraction=coveragePercent(coverage,size);
    const where=c.trouble.indexOf(tile);
    const prev=iconBtn('left','Previous cleanup',()=>locate(-1));
    const next=iconBtn('right','Next cleanup',()=>locate(1));
    prev.disabled=next.disabled=!c.trouble.length;
    const fixing=c.team.filter(p=>p.task.type==='repair').length;
    const cleaning=c.team.length-c.open.length-fixing;
    fill(meter,h('div',{class:'gm-score'},h('strong',null,size?fraction+'%':'—'),
        h('span',null,'within '+BIN_REACH+' steps of an open can'),h('progress',{value:fraction,max:100})),
      h('div',{class:'cl-jump'},prev,h('span',null,
        c.trouble.length?(where>=0?(where+1)+' of '+c.trouble.length+' · ':'')+c.dirty.length+' littered · '+c.full.length+' full':'All paths clear'),next),
      h('div',{class:'cl-jump'},h('span',null,'Maintenance · '+c.open.length+' of '+c.team.length+' free'),
        c.team.length>0&&btn('Patrols',()=>patrol(),{icon:'map'})),
      c.team.length>0&&line(cleaning+' on cleanup',fixing+' on repairs'));
    const job=bin?.litterLoad&&(!trash||bin.litterLoad>=100)?'empty':trash?'sweep':undefined;
    const run=job?cleanupRun(s,tile,job):undefined;
    const onDuty=typeof run==='object'?run:undefined;
    const hire=btn('Hire worker',()=>{
      if(!has)return;
      const hired=app.run({type:'hire',role:'groundskeeper',x,y},'click');
      if(!hired.ok){message(hired.reason??'Choose an open path.');return;}
      const name=s.d.byId.staff(hired.created![0])!.name;
      refresh(name+' hired at '+money(WAGES.groundskeeper)+' a month.');
    },{icon:'plus',title:'Hire at this path for '+money(WAGES.groundskeeper)+' per month'});
    const focus=btn('Go there',()=>{depart();app.go(x+.5,y+.5);app.fit({x:x-3,y:y-3,w:7,h:7},true);},{icon:'crosshair'});
    const toggle=()=>{
      if(target>=0)spots.splice(target,1);
      else spots.push(tile);
      message('');update();
    };
    const proposal=target<0&&has?s.preview(canOrder(s,[...spots,tile])):undefined;
    const put=btn(target>=0?'Remove site':'Add site',toggle,{icon:target>=0?'minus':'plus'});
    focus.disabled=hire.disabled=!has;
    put.disabled=!has||target<0&&(!proposal?.ok||spots.length>=MAX_FACILITIES);
    const label=trash&&bin?.litterLoad?'Send to clean both':job==='sweep'?'Send to sweep':'Send to empty';
    const send=job&&onDuty&&btn(label,()=>{
      const result=app.run({type:'cleanPath',tile,job},'click');
      refresh(result.reason??'Worker dispatched.');
    },{kind:'main',icon:'wrench'});
    const cleaner=onDuty?.worker??c.team.find(p=>p.task.tile===tile&&(p.task.type==='sweep'||p.task.type==='empty'));
    const walk=cleaner?[Math.floor(cleaner.y)*w.w+Math.floor(cleaner.x),...(onDuty?.route??cleaner.path)]:[];
    const here=bin?'Trash can · '+Math.floor(bin.litterLoad)+'% full'+(bin.open?'':' · closed'):
      target>=0?'Proposed can '+(target+1):c.covered.has(tile)?'Trash can nearby':c.installed.has(tile)?'Open or empty the can':'No trash can in reach';
    const issue=!has?'Connect a path to the front gate.':typeof run==='string'?run:
      onDuty?onDuty.worker.name+' · '+plural(onDuty.route.length,'step')+' away':
      proposal&&!proposal.ok&&!bin?proposal.reason:undefined;
    fill(action,h('div',{class:'cl-jump'},h('b',null,has?'Path '+(x+1)+', '+(y+1):'No paths'),
        has&&iconBtn('crosshair','Zoom to this path',()=>map.focus(tile)),focus),
      has&&line(here,trash?'Litter '+Math.ceil(100*trash/255)+'%':'Clean'),
      issue&&h('small',null,issue),
      h('div',{class:'gm-acts'},send,
        bin&&!bin.open&&btn('Reopen can',()=>{app.run({type:'setOpen',building:bin.id,open:true},'click');refresh('Trash can reopened.');}),
        !bin&&put,hire),
      h('small',null,'Wage per worker · '+money(WAGES.groundskeeper)+' a month'));
    const order=canOrder(s,spots),quote=spots.length?s.preview(order):undefined;
    const build=btn(spots.length?'Build '+plural(spots.length,'can'):'Build cans',()=>{
      if(!spots.length)return;
      const result=app.run(order,'click');
      if(!result.ok){message(result.reason??'Check the new sites.');return;}
      const n=spots.length;spots=[];refresh('Built '+plural(n,'can')+'. Undo to remove the group.');
    },{icon:'check',kind:'main'});
    build.disabled=!quote?.ok;
    clear.disabled=!spots.length;suggest.disabled=!size;
    fill(planner,h('div',{class:'cl-jump'},h('b',null,'Trash cans'),count,suggest),
      line('Paths covered',num(coverage)+(spots.length?' → '+num(coverage+gained.extra.size):'')+' of '+num(size)),
      h('small',null,quote?.reason??(spots.length?plural(gained.guests,'guest')+' closer to an open can.':
        'Add individual sites or fill gaps near food and busy paths.')),
      h('div',{class:'cl-jump'},clear,quote&&h('strong',null,s.state.freeBuild?'Free build':money(quote.cost)),build));
    map.overlay(layer(s,c,spots,gained.extra,walk,has?binRange(s,tile):new Map()),tile);
  }
  const holder=h('div');
  const cleaning=h('div',{class:'gm-plan cl-board'},
    h('div',{class:'gm-figure'},map.el,legend,h('small',null,'Select a path to inspect it. The highlighted area shows the walking range of a trash can.')),
    h('div',{class:'gm-side'},meter,action,planner));
  function patrol(id?:number){
    message('');
    fill(holder,editPatrol(app,c,r,tile,id,status,()=>{
      fill(holder,cleaning);refresh('');
    }));
  }
  if(worker&&c.team.some(p=>p.id===worker))patrol(worker);
  else{fill(holder,cleaning);update();}
  return holder;
}
