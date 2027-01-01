import { directions as names, missing, sideHistory } from './compare-sides.ts';
import { SPECIES } from '../content/index.ts';
import { tx, ty } from '../core/grid.ts';
import type { Rot, Sim } from '../core/types.ts';
import { VISITING, type ViewPlan, type Visits } from '../core/visiting.ts';
import { sightingStats, viewingReport, type Viewing } from '../sim/visiting.ts';
import { lookIn } from '../sim/views.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { icon } from './icons.ts';
import { btn } from './parts.ts';
import { districtMap } from './district-map.ts';
import { num, plural } from './text.ts';
import type { GuestMemory, LeaveSheet } from './sheet-memory.ts';

const pace:Record<Visits,string>={regular:'Regular',featured:'Featured',quiet:'Quiet',pause:'Pause stops'};
const info:Record<Visits,string>={
  regular:'Guests follow their interests and the time left in their day.',
  featured:'Recommend this stop to new groups as long as the viewing area has room.',
  quiet:'Offer this stop to one group at a time. Groups on the way count too.',
  pause:'Skip this stop on new routes. Existing visits, talks and paths stay open.'
};
const rate=(v:Pick<Viewing,'rate'>)=>v.rate===null?'—':v.rate+'%';
const arrivals=(v:Viewing)=>v.watching+v.onWay;
const concern=(v:Viewing)=>(v.herd.length&&!v.seats.length?1e6:0)+v.missed*3+(v.e.watching?.packed??0);

function advice(s:Sim,row:Viewing){
  if(!row.herd.length)return 'Add residents or pause new stops while this exhibit is empty.';
  if(!row.seats.length)return lookIn(s,row.e.id)==='cut'?'Connect the viewing path to the entrance.':
    'Add a connected path with a clear view of the animals.';
  if(row.e.viewPlan?.inside&&!row.seats.some(t=>t.inside))return 'Connect the passage to the entrance to make it a viewing stop.';
  if(row.e.viewPlan?.side!==undefined&&!row.seats.some(t=>!t.inside&&t.side===row.e.viewPlan!.side))
    return 'This side has no reachable viewing spot. Guests can still use the other sides.';
  if(row.main&&row.rate!==null&&row.rate<90){
    return ({empty:'Some guests arrived before the animals.',hiding:'Leave the animals a retreat. Try quiet visits or a second view.',
      far:'Move the feeding spot closer to a viewing path.',plants:'Try another angle before clearing plants.',
      building:'Try a viewing area on the other side of the building.',fence:'Add a window where the path meets this fence.'})[row.main];
  }
  if(row.e.watching?.packed)return 'Crowds formed at the rail. Spread visits along another path or try Quiet.';
  return 'Guests favor the selected side. They can use other spots when a view is blocked or busy.';
}

/** The map uses the actual stops a walking guest can pick, with the
 * same compass orientation as the placement map and the Views layer. */
function nearby(s:Sim,paper:HTMLCanvasElement,row:Viewing,choose:(side:Rot|'inside')=>void){
  const w=s.state.world,e=row.e;
  const canvas=h('canvas',{width:848,height:278,role:'img','aria-label':'Viewing spots at '+e.name});
  const g=canvas.getContext('2d')!,W=canvas.width,H=canvas.height;
  let x0=w.w,x1=0,y0=w.h,y1=0;
  for(const t of e.tiles.concat(row.seats.map(z=>z.tile))){
    const x=tx(w,t),y=ty(w,t);
    x0=Math.min(x0,x);x1=Math.max(x1,x+1);y0=Math.min(y0,y);y1=Math.max(y1,y+1);
  }
  const step=Math.min(W/(x1-x0+2.5),H/(y1-y0+1.8)),r=Math.max(4,Math.min(11,step*.389));
  const X=(x:number)=>W/2+(x-(x1+x0)/2)*step,Y=(y:number)=>H/2+(y-(y1+y0)/2)*step;
  const dot=(x:number,y:number,fill:string,radius:number)=>{
    g.fillStyle=fill;g.beginPath();g.arc(x,y,radius,0,Math.PI*2);g.fill();
  };
  g.fillStyle='#153c32';g.fillRect(0,0,W,H);
  g.drawImage(paper,X(0),Y(0),step*w.w,step*w.h);
  const mask=new Path2D();
  mask.rect(0,0,W,H);
  for(const t of e.tiles)mask.rect(X(tx(w,t)),Y(ty(w,t)),step,step);
  g.fillStyle='#062d2a86';g.fill(mask,'evenodd');
  if(e.gallery||e.aviary){
    const {from,to}=(e.gallery??e.aviary)!;
    g.beginPath();
    g.moveTo(X(tx(w,from)+.5),Y(ty(w,from)+.5));
    g.lineTo(X(tx(w,to)+.5),Y(ty(w,to)+.5));
    g.lineCap='round';g.lineWidth=.8*step;g.strokeStyle='#145565';g.stroke();
    g.lineWidth=.54*step;g.strokeStyle=e.aviary?'#dda357':e.viewPlan?.inside?'#ffd573':'#a4e8eb';g.stroke();
  }
  for(const a of row.herd){dot(X(a.x),Y(a.y),'#162c26',r*.864);dot(X(a.x),Y(a.y),'#fff8d6',r*.586);}
  const seats=row.seats.map(seat=>{
    const {tile,groups,side}=seat;
    const x=X(tx(w,tile)+.5),y=Y(ty(w,tile)+.5),chosen=seat.inside?e.viewPlan?.inside:side===e.viewPlan?.side;
    dot(x,y,'#153e37',r*1.22);
    if(chosen)dot(x,y,'#fff9e0',r*1.05);
    dot(x,y,groups>=(seat.inside?2:4)?'#ff906a':groups?'#ffcd57':'#65ebce',chosen?r*.706:r*.91);
    return {x,y,seat};
  });
  function closest(event:MouseEvent){
    const rect=canvas.getBoundingClientRect();
    const x=(event.clientX-rect.left)*W/rect.width,y=(event.clientY-rect.top)*H/rect.height;
    let best:typeof seats[number]|undefined,dist=Math.max(23,step*.82);
    for(const p of seats){
      const d=Math.hypot(p.x-x,p.y-y);
      if(d<dist){dist=d;best=p;}
    }
    return best?.seat;
  }
  canvas.onmousemove=ev=>{
    const p=closest(ev);
    canvas.style.cursor=p?'pointer':'default';
    canvas.title=p?'Favor '+(p.inside?'passage':names[p.side].toLowerCase())+' · '+plural(p.guests,'guest')+' here or on the way':'';
  };
  canvas.onclick=ev=>{const spot=closest(ev);if(spot)choose(spot.inside?'inside':spot.side);};
  g.textAlign='center';g.font='bold 24px Signika,sans-serif';
  g.lineWidth=6;g.lineJoin='round';g.strokeStyle='#12392e';
  for(const [i,[x,y]] of [[62,34],[98,65],[62,98],[26,65]].entries()){
    g.fillStyle=e.viewPlan?.side===i?'#ffdd69':'#fff6e4';
    g.strokeText(names[i][0],x,y);g.fillText(names[i][0],x,y);
  }
  dot(62,57,'#f5c959',6);
  return canvas;
}

export function guestExhibits(app:App,depart:LeaveSheet,status:HTMLElement,active?:number,m?:GuestMemory){
  const s=app.sim(),rows=viewingReport(s),paper=districtMap(s);
  const was=m?.spot.exhibits;
  let compare=was?.compare??false,previous=was?.previous??false;
  const order=h('select',{'aria-label':'Sort exhibits'},
    h('option',{value:'issues'},'Needs attention'),h('option',{value:'busy'},'Busiest now'),
    h('option',{value:'most'},'Most visits'),h('option',{value:'few'},'Fewest visits'),h('option',{value:'missed'},'Missed sightings'),
    h('option',{value:'last'},'Last month'),h('option',{value:'packed'},'Crowded'),
    h('option',{value:'name'},'Exhibit name'));
  const search=h('input',{'aria-label':'Find an exhibit',type:'search',placeholder:'Exhibit or species'});
  const filter=h('select',{'aria-label':'Viewing policy'},h('option',{value:'all'},'All visits'),
    VISITING.map(v=>h('option',{value:v},pace[v])));
  const list=h('div',{class:'gm-list'}),card=h('div',{class:'gm-facility gx-card'});
  if(was){active=was.active;order.value=was.order;search.value=was.search;filter.value=was.filter;m!.spot.exhibits=undefined;}
  if(m)m.page=()=>{m.spot.exhibits={order:order.value,search:search.value,filter:filter.value,active,compare,previous};};
  const rank=(r:Viewing)=>order.value==='issues'?concern(r):order.value==='busy'?arrivals(r):
    order.value==='last'?sightingStats(r.e.watchingLast).missed:order.value==='packed'?r.e.watching?.packed??0:
    order.value==='most'?r.e.viewers:order.value==='few'?-r.e.viewers:order.value==='missed'?r.missed:0;
  function focus(row:Viewing){
    const {e,herd,seats}=row,plan=e.viewPlan??{pace:'regular'};
    function set(next:ViewPlan){
      const out=app.run({type:'viewPlan',exhibit:e.id,plan:next},'click');
      if(!out.ok){status.textContent=out.reason??'No changes made.';return;}
      active=e.id;
      status.textContent=e.name+' · '+pace[next.pace]+' · '+(next.inside?'Passage preferred':next.side===undefined?'Any side':names[next.side]+' preferred');
      render();
    }
    const preference=(side?:Rot|'inside')=>set(side==='inside'?{pace:plan.pace,inside:true}:side===undefined?{pace:plan.pace}:{pace:plan.pace,side});
    const paces=h('div',{class:'gx-choice',role:'group','aria-label':'New stops'},VISITING.map(v=>
      h('button',{'aria-pressed':String(plan.pace===v),title:info[v],onclick:()=>set({...plan,pace:v})},pace[v])));
    const sides=h('div',{class:'gx-choice',role:'group','aria-label':'Preferred viewing side'},
      h('button',{'aria-pressed':String(plan.side===undefined&&!plan.inside),onclick:()=>preference()},'Any side'),
      names.map((name,i)=>{
        const count=seats.filter(q=>!q.inside&&q.side===i).length;
        return h('button',{disabled:!count,title:plural(count,'connected spot'),'aria-pressed':String(plan.side===i),
          onclick:()=>preference(i as Rot)},name);
      }),e.gallery&&h('button',{'aria-pressed':String(!!plan.inside),disabled:!seats.some(q=>q.inside),
        title:'Favor stops inside the aquarium',onclick:()=>preference('inside')},'Passage'));
    const counts=(label:string,value:string|number)=>h('div',null,h('b',null,value),h('span',null,label));
    const visit=()=>{depart();app.show({type:'exhibit',id:e.id},undefined,'guests');};
    const title=h('div',{class:'gm-at'},h('b',null,e.name),
      btn(compare?'Back to map':'Compare sides',()=>{compare=!compare;render();},{icon:compare?'map':'chart'}));
    if(compare){
      fill(card,title,sideHistory(row,previous,p=>{previous=p;render();},preference));
      return;
    }
    const stats=h('div',{class:'gx-stats'},counts('Watching',num(row.watching)),counts('On the way',num(row.onWay)),
      counts('This month',num(e.viewers)),counts('Last month',num(e.viewersLast)));
    const details=h('details',null,h('summary',{title:'Sightings from stops completed this month. Arrival totals count visits as they start.'},
      row.stops?rate(row)+' saw animals at completed stops · '+num(row.missed)+' missed'+(row.main?' · '+missing[row.main]:''):'No visits finished this month'),
      h('div',{class:'gx-reasons'},Object.entries(missing).map(([key,text])=>counts(text,e.watching?.[key as keyof typeof missing]??0)),
        counts('Crowded on arrival',e.watching?.packed??0),counts('Completed stops',row.stops)));
    fill(card,title,
      stats,details,paces,h('small',null,info[plan.pace]),
      nearby(s,paper,row,preference),h('small',{class:'gx-key'},h('span',null,'Free'),h('span',null,'In use'),h('span',null,'Busy'),h('span',null,'Animal'),
        plural(seats.length,'reachable spot')),sides,h('small',null,advice(s,row)),
      h('div',{class:'gm-acts'},btn('Go to exhibit',visit,{icon:'crosshair'}),btn('Show views',()=>{visit();app.setOverlay('views');},{icon:'eye'}),
        e.aviary&&btn(e.aviary.raised?'Canopy walk':'Bird walk',()=>{depart();if(e.aviary?.raised)app.canopy(e.id);else app.passage(e.id);},{icon:'crowd'}),
        e.tank&&btn('Aquarium passage',()=>{depart();app.passage(e.id);},{icon:'crowd'}),
        btn('Start trail',()=>{depart('report');app.manageGuests('trails',undefined,e.id);},{icon:'signpost'}),
        btn(e.tank?'Tank walls':'Edit fence',()=>{depart();app.editFence(e.id);},{icon:'wall'}),
        !!herd.length&&btn('Feeding spot',()=>{visit();app.feedingSpot(e.id,true);},{icon:'food'})));
  }
  function render(){
    const text=search.value.toLowerCase().trim();
    const match=rows.filter(({e,herd})=>(filter.value==='all'||filter.value===(e.viewPlan?.pace??'regular'))&&
      (e.name.toLowerCase().includes(text)||herd.some(a=>SPECIES[a.species].name.toLowerCase().includes(text))));
    match.sort((a,b)=>rank(b)-rank(a)||a.e.name.localeCompare(b.e.name));
    const chosen=match.find(q=>q.e.id===active)??match[0],top=list.scrollTop;
    fill(list,match.map(row=>{
      const {e,herd}=row;
      const period=compare&&previous?sightingStats(e.watchingLast):row;
      const summary=!herd.length?'Empty':!row.seats.length?'No view':order.value==='busy'?num(arrivals(row))+' now':
        order.value==='last'?num(sightingStats(e.watchingLast).missed)+' missed last month':
        order.value==='packed'?num(e.watching?.packed??0)+' crowded':
        order.value==='missed'||order.value==='issues'&&row.missed?num(row.missed)+' missed':num(e.viewers)+' visits';
      const id=herd[0]?.species??e.intended;
      return h('button',{'aria-pressed':String(row===chosen),onclick:()=>{active=e.id;status.textContent='';render();}},
        id?app.portrait('species',id):icon('paw'),
        h('span',null,h('b',null,e.name),h('small',null,pace[e.viewPlan?.pace??'regular'],' · ',
          period.stops?rate(period)+' saw animals'+(period!==row?' last month':''):plural(herd.length,'animal'))),h('strong',null,summary),icon('right'));
    }));
    if(chosen){active=chosen.e.id;focus(chosen);}
    else{fill(card);fill(list,h('p',null,rows.length?'No matching exhibits.':'Build an exhibit to start planning visits.'));}
    list.scrollTop=top;
    const button=list.querySelector<HTMLElement>('[aria-pressed=true]');
    if(button)requestAnimationFrame(()=>{
      if(!button.isConnected)return;
      const a=list.getBoundingClientRect(),b=button.getBoundingClientRect();
      if(b.top<a.top)list.scrollTop+=b.top-a.top;
      else if(b.bottom>a.bottom)list.scrollTop+=b.bottom-a.bottom;
    });
  }
  search.oninput=()=>{status.textContent='';render();};
  order.onchange=filter.onchange=()=>{
    status.textContent='';
    if(order.value==='last'||order.value==='packed'){compare=true;previous=order.value==='last';}
    active=undefined;list.scrollTop=0;render();
  };
  render();
  return h('div',{class:'gm-facilities gx-room'},h('div',{class:'gm-counters'},
    h('div',{class:'gm-toolbar'},search,order,filter),list),card);
}
