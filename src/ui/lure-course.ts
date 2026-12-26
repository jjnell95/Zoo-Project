import { LEVEL_H, type Building, type ModelProjection, type ModelResident, type Rot } from '../core/types.ts';
import type { Blueprint, PrintStand } from '../core/blueprint.ts';
import { type Course } from '../core/lure.ts';
import { colorIndex } from '../core/animal-colors.ts';
import { exhibitScene, turnPoint, turnPrint } from '../sim/blueprint.ts';
import { habitatPrint, type Enclosure } from '../sim/habitat-print.ts';
import { BLOCKED, liveLanes, sketchLanes } from '../sim/lure-lane.ts';
import type { App } from './app.ts';
import { api } from './simapi.ts';
import { h } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { modelTable } from './model-table.ts';
import { icon } from './icons.ts';
import { plural } from './text.ts';

export const distanceLabel=(p:Course)=>Number(Math.hypot(...p).toFixed(1))+' tiles';
const same=(a?:Course|null,b?:Course|null)=>a===b||!!a&&!!b&&a[0]===b[0]&&a[1]===b[1];

export function sketchCourse(app:App,p:Enclosure,turn:Rot,flip:boolean,animals:boolean,done:(course?:Course|null)=>void){
  const base=habitatPrint(app.sim(),p)?.print,b=base?.stands.find(q=>q.def==='lure_reel');
  if(!base||!b)return h('div',null,'Add a chase lure first.',btn('Back',()=>done()));
  return editor(app,base,b,sketchLanes(base,b).choices(),turn,flip,()=>animals,done);
}

export function editCourse(app:App,id:number,close:()=>void){
  const s=app.sim(),b=s.d.byId.building(id);
  if(b?.def!=='lure_reel')return h('p',null,'This reel is no longer here.');
  const e=s.d.byId.exhibit(s.d.exhibitAt[b.x+b.y*s.state.world.w]);
  if(!e)return h('p',null,'Build a fence around this item first.');
  const scene=exhibitScene(s,e);
  if(typeof scene==='string')return h('p',null,scene);
  const {print,area}=scene;
  const unit=print.stands.find(q=>q.x===b.x-area.x&&q.y===b.y-area.y&&q.def===b.def);
  if(!unit)return h('p',null,'This reel is outside the exhibit.');
  const residents=(turn:Rot):ModelResident[]=>s.d.animalsIn(e.id).map(a=>{
    const [x,z]=turnPoint(print,turn,false,a.x-area.x,a.y-area.y);
    return {id:a.species,x,z,male:a.sex==='m',young:!api.isAdult(s,a),color:colorIndex(a),angle:-a.heading-turn*Math.PI/2};
  });
  return editor(app,print,unit,liveLanes(s,b).choices(),0,false,residents,close,b);
}

type Point=[x:number,y:number];
function editor(app:App,base:Blueprint,b:PrintStand,choices:Course[],turn:Rot,flip:boolean,
  residents:(turn:Rot)=>boolean|ModelResident[],done:(course?:Course|null)=>void,live?:Building){
  const original=(live??b).course??null;
  const selected=choices.findIndex(p=>same(p,original));
  let choice=selected<0&&original?-2:selected;
  const current=()=>choice===-2?original:choice<0?null:choices[choice];
  const lane=()=>choices[Math.max(0,choice)];
  const auto=btn('Automatic',()=>select(-1),{title:'Always use the longest clear course'});
  const reset=btn('Reset',()=>select(selected<0&&original?-2:selected));
  const length=h('b'),state=h('small'),info=h('div',{class:'pz-hint ef-tip',role:'status'});
  const alert=(message:string)=>{info.textContent=message;info.classList.add('warn');};
  const commit=btn(live?'Apply course':'Use course',()=>{
    const d=current();
    if(live){
      const result=app.run({type:'lureCourse',building:live.id,course:d},'click');
      if(!result.ok){alert(result.reason??'Choose a clear lane.');return;}
      app.toast(d?'Chase course set to '+distanceLabel(d)+'.':'The reel will pick the longest clear course.','good');
    }
    done(d);
  },{kind:'main',icon:'check'});

  const menu=h('select',{'aria-label':'Starting tile',onchange:()=>select(Number(menu.value))},
    choice===-2?h('option',{value:'-2',disabled:true},'Blocked start'):null,
    h('option',{value:'-1'},'Automatic · longest clear lane'),
    choices.map(([x,y],i)=>h('option',{value:i},distanceLabel([x,y])+' · '+(b.x+x+1)+', '+(b.y+y+1))));
  const image=h('img',{alt:'Chase course preview',draggable:false});
  const canvas=h('canvas',{class:'ha-grid',tabindex:0,role:'application','aria-label':'Set the chase start',
    'aria-description':'Select a dot, or use the arrow keys to step through clear starts in order of distance.'});
  const g=canvas.getContext('2d')!,readout=h('span',{class:'ef-inspect','aria-live':'polite'});
  let reel:Point=[0,0],positions:Point[]=[],hover=-1,pitch=0;
  function project(projection:ModelProjection){
    canvas.width=projection.width;canvas.height=projection.height;
    function point([u,v]:Course,above=.093):Point{
      const x=b.x+u,y=b.y+v,i=x+y*(base.w+1),rise=base.rise;
      const h=rise?(rise[i]+rise[i+1]+rise[i+base.w+1]+rise[i+base.w+2])*.25*LEVEL_H:0;
      return projection.point(...turnPoint(base,turn,flip,x+.5,y+.5),h+above);
    }
    reel=point([0,0],.42);positions=choices.map(d=>point(d));
    const p=projection.point(1,0,0),q=projection.point(0,0,0);
    pitch=Math.hypot(p[0]-q[0],p[1]-q[1]);
    draw();
  }
  const rotate=(k:number)=>{turn=(turn+k+4)%4 as Rot;hover=-1;table.draw();};
  const table=modelTable(image,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Turn course left',()=>rotate(-1)),readout,
    iconBtn('turnRight','Turn course right',()=>rotate(1))),
    (light,large)=>app.game.view.design(turnPrint(base,turn,flip),large?1080:840,undefined,residents(turn),light,project));
  table.el.classList.add('ha-table');image.after(canvas);

  const unit=()=>1/Math.max(.02,Math.min(canvas.clientWidth/canvas.width,canvas.clientHeight/canvas.height));
  function draw(){
    g.clearRect(0,0,canvas.width,canvas.height);
    const k=unit(),focus=hover>=0?hover:choice===-1?0:choice;
    const active=positions[focus];
    const dot=([x,y]:Point,r:number,color:string)=>{
      g.fillStyle=color;g.strokeStyle='#173d30';g.lineWidth=1.63*k;
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.stroke();
    };
    readout.textContent=active?distanceLabel(choices[focus])+(hover<0&&choice===-1?' · Auto':''):'No clear start';
    if(active){
      const [x,y]=active;
      g.lineCap='round';g.setLineDash([]);
      g.strokeStyle='#153629c9';g.lineWidth=k*6.7;
      g.beginPath();g.moveTo(x,y);g.lineTo(...reel);g.stroke();
      g.strokeStyle='#fff392';g.lineWidth=k*3.21;g.setLineDash([k*7,k*6]);g.stroke();g.setLineDash([]);
      const d=Math.atan2(reel[1]-y,reel[0]-x);
      g.save();g.translate((x+reel[0])*.5,(y+reel[1])*.5);g.rotate(d);
      g.fillStyle='#fffad4';g.strokeStyle='#153629';g.lineWidth=1.47*k;
      g.beginPath();g.moveTo(7*k,0);g.lineTo(-6*k,6*k);g.lineTo(-3*k,0);g.lineTo(-6*k,-6*k);g.closePath();g.fill();g.stroke();g.restore();
    }
    for(const pos of positions)if(pos!==active)dot(pos,Math.min(4.6*k,.263*pitch),'#66f1ec');
    dot(reel,6.1*k,'#fa7650');
    if(active){dot(active,8.2*k,'#ffdf6e');dot(active,3.18*k,'#174631');}
  }
  function find(e:PointerEvent){
    const box=canvas.getBoundingClientRect(),k=unit();
    const x=(e.clientX-box.left-box.width*.5)*k+canvas.width*.5;
    const y=(e.clientY-box.top-box.height*.5)*k+canvas.height*.5;
    let at=-1,d=Math.max(.63*pitch,k*15);
    positions.forEach(([u,v],i)=>{const h=Math.hypot(x-u,y-v);if(h<d){d=h;at=i;}});
    return at;
  }
  canvas.onpointermove=e=>{
    const next=find(e);
    if(next===hover)return;
    hover=next;canvas.style.cursor=hover<0?'default':'pointer';draw();
  };
  canvas.onpointerleave=()=>{hover=-1;draw();};
  canvas.onclick=e=>{const at=find(e);if(at>=0)select(at);};
  canvas.onkeydown=e=>{
    const n=choices.length;
    if(!n||!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    const dir=e.key==='ArrowRight'||e.key==='ArrowDown'?1:-1;
    select(e.key==='Home'?0:e.key==='End'?n-1:choice<0?(dir>0?0:n-1):(choice+dir+n)%n);
  };
  function select(i:number){
    hover=-1;choice=i;menu.value=String(i);
    const d=lane(),blocked=i===-2||!d;
    length.textContent=blocked?'Course blocked':distanceLabel(d);
    state.textContent=i===-1?'Automatic':i===-2?'Change the start':'Fixed start';
    const unchanged=same(original,current());
    reset.disabled=unchanged;
    auto.setAttribute('aria-pressed',String(i===-1));
    commit.disabled=blocked||!!live&&unchanged;
    if(blocked)alert(choices.length?'Your starting tile is blocked. Select a new dot or choose Automatic.':BLOCKED+' Move the reel or clear space around it.');
    else{
      info.classList.remove('warn');
      info.textContent=i===-1?'The longest clear lane adjusts as you change the exhibit.':'This starting tile stays fixed relative to the reel. Keep the whole lane clear.';
      if(live&&!unchanged){
        const check=app.sim().preview({type:'lureCourse',building:live.id,course:current()});
        if(!check.ok){commit.disabled=true;alert(check.reason??'Choose a different start.');}
      }
    }
    draw();
  }
  select(choice);table.draw();
  const key=(text:string,color:string)=>h('span',null,h('i',{style:'background:'+color}),text);
  const view=h('div',{class:'pz-view'},table.el,
    h('div',{class:'ef-key'},key('Start','#ffdf6e'),key('Clear tile','#66f1ec'),key('Reel','#fa7650')),
    h('div',{class:'ha-history'},auto,reset));
  const side=h('div',{class:'pz-right'},h('h3',null,icon('ball'),'Chase course'),
    h('div',{class:'lc-choices'},app.portrait('building','lure_reel'),
      h('div',null,h('b',null,plural(choices.length,'clear start')),h('small',null,'4 to 18 tiles from the reel'))),
    h('p',null,'Choose a blue dot. The animal walks to that spot, then chases the tassel back to the reel.'),
    h('label',{class:'lc-start'},'Starting tile',menu),info,
    h('p',null,live?'Invite an animal at the reel to try the course.':'Try the run in Test habitat. Choose Chase lure and press Invite.'));
  const footer=h('div',{class:'pz-footer'},h('div',null,length,state),btn('Cancel',()=>done()),commit);
  return [h('div',{class:'pz-body ha-body ef-body lc-body'},view,side),footer];
}
