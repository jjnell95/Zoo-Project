import type { Animal, Building, Rot, Sim } from '../core/types.ts';
import { current, swimName, type Run } from '../core/currents.ts';
import { SPECIES } from '../content/index.ts';
import { swimLine, swimPoint } from '../sim/currents.ts';
import type { App } from './app.ts';
import { Binds, h, segmented } from './dom.ts';

const bearing=[
  {v:2,text:'North'},{v:3,text:'East'},{v:0,text:'South'},{v:1,text:'West'},
] as const;

/** Show a local patch of the actual tank. The spring remains in the
 * middle even for a thin bay or a tank with hundreds of tiles. */
function draw(map:HTMLCanvasElement,s:Sim,b:Building,run?:Run){
  const g=map.getContext('2d')!,w=s.state.world;
  const x=b.x+.5,y=b.y+.5,e=s.d.exhibitAt[b.x+b.y*w.w];
  const half=Math.ceil((run?.span??1.1)+1.1),step=map.height/(half*2+.82);
  const span=Math.ceil(map.width/step/2);
  g.save();g.fillStyle='#173b40';g.fillRect(0,0,map.width,map.height);
  g.translate(map.width/2,map.height/2);g.scale(step,step);
  const dot=(u:number,v:number,r:number,color:string)=>{
    g.beginPath();g.arc(u,v,r,0,2*Math.PI);g.fillStyle=color;g.fill();
  };
  for(let i=-span;i<=span;i++)for(let j=-half;j<=half;j++){
    const u=b.x+i,v=b.y+j,t=u+v*w.w;
    if(u<0||v<0||u>=w.w||v>=w.h||s.d.exhibitAt[t]!==e)continue;
    g.fillStyle='#42939a';g.fillRect(i-.487,j-.487,.974,.974);
    const at=s.d.buildingAt[t];
    if(at&&at!==b.id){
      g.fillStyle='#495c55';g.fillRect(i-.413,j-.413,.826,.826);
    }
    for(const p of s.d.propsAt.get(t)??[])dot(p.x-x,p.y-y,.143,'#a0cd77');
  }
  if(run){
    const points=Array.from({length:41},(_,k)=>swimPoint(0,0,run,k/40));
    g.beginPath();
    for(const p of points)g.lineTo(p.x,p.y);
    g.lineCap='round';g.lineJoin='round';
    g.lineWidth=.298;g.strokeStyle='#143338';g.stroke();
    g.lineWidth=.142;g.strokeStyle='#fff3bc';g.stroke();
    const start=points[0],end=points.at(-1)!;
    dot(start.x,start.y,.237,'#143338');dot(start.x,start.y,.14,'#fffdf1');
    g.save();g.translate(end.x,end.y);g.rotate(end.heading);
    g.beginPath();g.moveTo(.299,0);g.lineTo(-.187,-.232);g.lineTo(-.147,0);g.lineTo(-.187,.232);
    g.closePath();g.lineWidth=.119;g.strokeStyle='#143338';g.stroke();g.fillStyle='#fff3bc';g.fill();
    g.restore();
  }
  dot(0,0,.337,'#143338');dot(0,0,.241,'#ffbd50');dot(0,0,.112,'#815620');
  g.restore();
}

export function currentPanel(app:App,b:Binds,item:()=>Building,residents:()=>Animal[],action:(a:()=>Animal,b:Binds)=>HTMLElement){
  const s=app.sim(),map=h('canvas',{width:570,height:254,role:'img','aria-label':'Tank detail, north up. The amber dot marks this site.'});
  const caption=h('small'),readout=h('p',{class:'note'});
  let chosen=0,last='';
  const who=b.swap(h('div'),()=>residents().map(q=>q.id+q.name).join(),()=>{
    const group=residents();
    if(!group.some(q=>q.id===chosen))chosen=group.find(q=>q.plan==='current'&&q.current?.at===item().id)?.id??group[0]?.id??0;
    if(!chosen)return;
    const picker=h('select',{'aria-label':'Preview a swim'},group.map(a=>
      h('option',{value:a.id,selected:a.id===chosen},a.name+' · '+SPECIES[a.species].name)));
    picker.onchange=()=>{chosen=Number(picker.value);b.update();};
    return picker;
  });
  const visit=b.list(h('div',{class:'play-menu'}),()=>residents().filter(a=>a.id===chosen),
    a=>a.id,action,'No residents can use this feature right now.');
  const turn=segmented<Rot>(b,'Preferred swim direction',bearing,()=>item().rot,rot=>{
    if(item().rot!==rot)app.run({type:'turnCurrent',building:item().id,rot},'click');
  });
  b.add(()=>{
    const site=item(),animal=s.d.byId.animal(chosen);
    const busy=residents().find(a=>a.plan==='current'&&a.current?.at===site.id);
    const key=[s.edits,site.rot,chosen,site.open,site.condition>0,busy?.id,Math.floor(s.state.tick/12)].join('/');
    if(key===last)return;
    last=key;
    const line=animal&&swimLine(s,animal,site),run=line?.run;
    draw(map,s,site,run);
    const facing=site.rot+1;
    const compass=['east','east-southeast','southeast','south-southeast','south','south-southwest','southwest','west-southwest',
      'west','west-northwest','northwest','north-northwest','north','north-northeast','northeast','east-northeast'];
    const direction=run?compass[(Math.round(run.heading*8/Math.PI)+16)%16]:'';
    const title=current(site.def)&&animal?swimName(site.def,animal.species):'Swim route';
    caption.textContent=title;
    const turns=run&&Math.cos(run.heading-facing*Math.PI/2)<.999;
    readout.textContent=!site.open?'Open this feature for a swim.':site.condition<=0?'Repair this feature first.':
      busy?busy.name+' has this turn.':!animal?'Choose the preferred direction for future residents.':
      !run?'No clear turn. Leave more space around this feature.':
      turns?'The nearest clear route runs '+direction+'.':animal.name+' can swim '+direction+' here.';
  });
  return h('div',{class:'swim-preview'},who,caption,map,h('small',null,'Preferred direction'),turn,readout,visit);
}

