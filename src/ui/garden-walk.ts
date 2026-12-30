import type { GuestMemory, LeaveSheet } from './sheet-memory.ts';
import type { App } from './app.ts';
import type { OpenReport } from './guest-mood.ts';
import type { VisitorReport } from '../sim/guest-report.ts';
import { EDGINGS, BUILDINGS, PROPS } from '../content/index.ts';
import { walks, walkStops, type WalkStyle } from '../core/garden-walk.ts';
import { combineSections, plantingTile, walkBill, walkOptions, walkProposal } from '../sim/garden-walk.ts';
import { fromGate } from '../sim/guest-reach.ts';
import { stepOpen } from '../sim/paths.ts';
import { guestMap } from './guest-map.ts';
import { h, fill } from './dom.ts';
import { icon } from './icons.ts';
import { btn } from './parts.ts';
import { num, money, plural } from './text.ts';
import './garden-walk.css';

const color={bed:'#a4eb87',stop:'#54e5ff',edge:'#ffbd77',path:'#fffda6',rail:'#ff9873'};

export function gardenWalk(app:App,depart:LeaveSheet,r:VisitorReport,status:HTMLElement,open:OpenReport,
  m:GuestMemory,focus:number|undefined,refresh:()=>VisitorReport){
  const s=app.sim(),st=s.state,old=m.spot.garden;
  const opt={...walkOptions,...old?.opt};
  const rows=fromGate(s,r.gate)(0).rows.filter(q=>q.rail>=0);
  if(!rows.length)return h('div',{class:'gm-detail'},h('h3',null,'Garden walks'),
    h('p',null,'First connect the gate to a clear view of an occupied habitat.'),
    btn('Guest routes',()=>open('reach'),{icon:'signpost'}));
  let q=rows.find(p=>p.e.id===(old?.id??focus))??rows[0];
  const map=guestMap(s,{paths:r.paths},()=>{});
  const choices=h('div',{class:'gw-choices'}),bill=h('section',{class:'gm-detail gw-bill','aria-live':'polite'});
  const toolbar=h('div',{class:'gw-sections'}),heading=h('div',{class:'gr-summary'});
  const skip=new Set<number>();
  let draft=walkProposal(s,r,q.rail,opt),built=false,last=-1,undoAt=-1;
  if(!draft.points.length&&opt.feet&&!old){
    opt.feet=false;draft=walkProposal(s,r,q.rail,opt);
  }
  m.page=()=>{m.spot.garden={id:q.e.id,opt:{...opt}};};
  const target=h('select',{'aria-label':'Garden destination'},rows.map(p=>
    h('option',{value:p.e.id},p.e.name+' · '+plural(p.saw,'sighting'))));
  target.value=String(q.e.id);
  target.onchange=()=>{q=rows.find(p=>p.e.id===Number(target.value))!;reset();};
  const section=h('select',{'aria-label':'Walk length'},['Last 18 steps','Last 48 steps','Whole walk'].map((a,i)=>h('option',{value:i},a)));
  section.value=String(opt.extent);
  section.onchange=()=>{opt.extent=Number(section.value);reset();};
  const travel=h('select',{'aria-label':'Route choice'},h('option',{value:'foot'},'On foot'),h('option',{value:'rides'},'Allow rides'));
  travel.value=opt.feet?'foot':'rides';
  travel.onchange=()=>{opt.feet=travel.value==='foot';reset();};
  const theme=h('div',{class:'gw-themes',role:'group','aria-label':'Planting style'});
  const styles=(Object.keys(walks) as WalkStyle[]).map(key=>{
    const d=walks[key];
    const b=h('button',{'aria-label':d.name,onclick:()=>{
      if(key===opt.style)return;
      opt.style=key;reset(false);
    }},app.portrait('prop',d.tree),h('span',null,h('b',null,d.name),h('small',null,EDGINGS[d.border].name+' border')));
    theme.append(b);return {b,key};
  });
  function toggle(name:string,key:'edges'|'replace'|'plants'|'comfort'){
    const box=h('input',{type:'checkbox',checked:opt[key]});
    box.onchange=()=>{opt[key]=box.checked;reset(false);};
    choices.append(h('label',{class:'tick'},box,h('i',{'aria-hidden':'true'},icon('check')),name));
    return box;
  }
  toggle('Plant beds','plants');toggle('Rest, water & bins','comfort');
  toggle('Path borders','edges');const replace=toggle('Replace old borders','replace');
  // Planting makes the walk pleasant. It is the recommendation that sends people down it, so the two are built together unless told otherwise.
  let recommend=true,recommended='';
  const pace=()=>q.e.viewPlan?.pace??'regular';
  const guide=h('input',{type:'checkbox',checked:true});
  guide.onchange=()=>{recommend=guide.checked;};
  const guideLine=h('label',{class:'tick gw-guide'},guide,h('i',{'aria-hidden':'true'},icon('check')),h('span'));
  choices.append(guideLine);
  const select=(i:number)=>{
    if(built||i<0||i>=draft.sections.length)return;
    if(skip.has(i))skip.delete(i);else skip.add(i);
    paint();
  };
  function reset(frame=true){
    skip.clear();built=false;status.textContent='';recommended='';
    draft=walkProposal(s,r,q.rail,opt);
    paint(frame);
  }
  function paint(frame=false){
    const {sections,span,steps,hops,points}=draft;
    for(const {b,key} of styles)b.setAttribute('aria-pressed',String(opt.style===key));
    // An exhibit that is kept quiet or closed to stops was set so on purpose. One already recommended needs nothing more.
    const now=pace(),can=now==='regular';
    guide.disabled=!can||built;guide.checked=now==='featured'||can&&recommend;
    guideLine.lastElementChild!.textContent=now==='featured'?'Recommended to new guests':now==='regular'?'Recommend to new guests':
      now==='quiet'?'Kept quiet in Guest routes':'Stops paused in Guest routes';
    replace.disabled=!opt.edges;
    const count=sections.length-skip.size;
    fill(heading,h('div',null,h('b',null,'Garden walks'),h('span',null,points.length?
      plural(steps,'step')+(hops?' + '+plural(hops,'ride'):''):'No route')),
      h('strong',null,(built?'Built · ':'')+count+' / '+sections.length+' sections'));
    const marks=sections.map(p=>p.mark);
    const badges:{x:number;y:number;tile:number}[]=[];
    const near=(t:number)=>sections.findIndex(p=>p.mark===t);
    const tr=combineSections(opt.style,sections,skip);
    const show=(t:number)=>{if(!built)select(near(t));};
    map.overlay({
      label:'Garden walk to '+q.e.name+'. Toggle numbered sections on the map or with the buttons below.',
      markers:marks,badges,plot:{pick:show,hide:new Set(),title:t=>near(t)<0?'':'Section '+(near(t)+1)},
      color:()=>'#cebb9b',
      draw(g,x,y,k){
        g.save();g.lineJoin=g.lineCap='round';
        const point=(t:number,fill:string,size:number)=>{
          g.fillStyle=fill;g.strokeStyle='#193d36';g.lineWidth=3;
          g.beginPath();g.arc(x(t),y(t),size,0,2*Math.PI);g.fill();g.stroke();
        };
        const path=new Path2D(),ride=new Path2D();
        for(let i=1;i<span.length;i++){
          const a=span[i-1],b=span[i],leg=stepOpen(s,a,b)?path:ride;
          leg.moveTo(x(a),y(a));leg.lineTo(x(b),y(b));
        }
        for(const p of [path,ride]){
          g.setLineDash(p===path?[]:[9,10]);
          g.lineWidth=11;g.strokeStyle='#123128';g.stroke(p);
          g.lineWidth=5;g.strokeStyle=p===path?color.path:'#ccaaff';g.stroke(p);
        }
        g.setLineDash([]);
        for(const t of tr.borders)point(t,color.edge,Math.max(4,k*.24));
        for(const b of tr.beds)point(plantingTile(s,b),color.bed,Math.max(6,k*.39));
        for(const b of tr.stops)point(b.at,color.stop,Math.max(7,k*.35));
        point(q.rail,color.rail,12);
        g.textAlign='center';g.textBaseline='middle';g.font='bold 23px Signika, sans-serif';
        badges.length=0;
        // Offset the badges to reveal the exact tiles underneath.
        for(const [i,t] of marks.entries()){
          const u=x(t),v=y(t),left=u>540?-1:1;
          if(u<0||u>g.canvas.width||v<0||v>g.canvas.height)continue;
          let px=u,py=v;
          for(let j=0;j<24;j++){
            const theta=(j%8)*Math.PI/4+(i%2?.45:-.45),radius=43+38*Math.floor(j/8);
            px=u+left*radius*Math.cos(theta);py=v+radius*Math.sin(theta);
            if(px>23&&py>23&&px<g.canvas.width-23&&py<g.canvas.height-23&&
              !badges.some(b=>Math.hypot(b.x-px,b.y-py)<50))break;
          }
          badges.push({x:px,y:py,tile:t});
          g.strokeStyle='#173831';g.lineWidth=5;
          g.beginPath();g.moveTo(x(t),y(t));g.lineTo(px,py);g.stroke();
          g.beginPath();g.arc(px,py,19,0,Math.PI*2);
          g.fillStyle=skip.has(i)?'#aaa998':'#fff5cb';g.fill();g.stroke();
          g.fillStyle='#173831';g.fillText(String(i+1),px,py);
        }
        g.restore();
      }
    },-1);
    if(frame)map.frame(span.length?span:[q.rail]);
    fill(toolbar,!!sections.length&&h('b',null,built?'Built sections':'Include'),
      sections.map((p,i)=>h('button',{'aria-label':'Section '+(i+1),'aria-pressed':String(!skip.has(i)),disabled:built,
        title:[plural(p.beds.length,'bed'),plural(p.stops.length,'amenity','amenities'),plural(p.borders.length,'border')].join(' · '),
        onclick:()=>select(i)},i+1)),
      !built&&sections.length>1&&btn(count?'Clear all':'Select all',()=>{
        if(count)sections.forEach((_,i)=>skip.add(i));else skip.clear();
        paint();
      },{kind:'quiet'}));
    const undo=last===s.edits&&s.canUndo()&&app.tools.undoing()==='the garden walk'&&btn('Undo walk',()=>{
      if(!app.tools.undo())return;
      undoAt=s.edits;r=refresh();reset();
      status.textContent='Garden walk undone. The old planting and borders are back.';
    },{icon:'undo'});
    const redo=undoAt===s.edits&&s.canRedo()&&app.tools.redoing()==='the garden walk'&&btn('Redo walk',()=>{
      if(!app.tools.redo())return;
      last=s.edits;r=refresh();reset();
      status.textContent='Garden walk restored.';
    },{icon:'redo'});
    const back=btn('Guest routes',()=>open('reach',q.e.id),{icon:'signpost'});
    const go=btn('View in zoo',()=>{depart();app.show({type:'exhibit',id:q.e.id});},{icon:'eye'});
    if(built){
      fill(bill,h('b',null,icon('check'),' Garden walk complete'),h('p',null,
        'The garden is in place'+(recommended?', and '+recommended+' is now recommended to new guests':'')+
        '. Give it a month, then compare its sightings in Guest routes.'),
        h('div',{class:'gm-acts'},undo,go,back));
      return;
    }
    const {quote,plants,upkeep}=walkBill(s,tr);
    const oldBorders=tr.previous.filter(Boolean).length;
    const message=!points.length?'There is no continuous walk. Allow rides or connect a path.':
      !sections.length?'No space for these choices. Try another walk, change the options or allow border replacement.':
      !count?'Select one or more sections on the map.':quote?.reason;
    const build=btn('Build walk',()=>{
      const o=app.run(tr,'place');
      if(!o.ok){status.textContent=o.reason??'Check the sites again.';return;}
      // The recommendation is a setting, not part of the planting: Undo walk takes the garden out and leaves it.
      if(recommend&&pace()==='regular'&&app.sim().apply({type:'viewPlan',exhibit:q.e.id,plan:{...q.e.viewPlan,pace:'featured'}}).ok)recommended=q.e.name;
      last=s.edits;built=true;r=refresh();paint();
      status.textContent=plural(plants.length,'plant')+' · '+plural(tr.borders.length,'border')+' · '+
        plural(tr.stops.length,'amenity','amenities')+(st.freeBuild?'':' · '+money(o.cost));
    },{kind:'main',icon:'leaf'});
    build.disabled=!quote?.ok;
    const fixtures=walkStops.flatMap(id=>{
      const n=tr.stops.filter(p=>p.def===id).length;
      return n?[h('span',{class:'gw-fixture'},app.portrait('building',id),n+' × '+BUILDINGS[id].name)]:[];
    });
    const mix=[...new Set(plants.map(p=>p.def))].map(id=>PROPS[id].name).join(', ');
    fill(bill,quote&&h('div',{class:'gw-totals'},h('b',null,money(quote.cost)),h('small',null,
      st.freeBuild?'Unlimited funds':money(st.money)+' available',upkeep?' · '+money(upkeep)+'/month':'')),
      quote&&h('span',null,plural(plants.length,'plant')+' · '+plural(tr.borders.length,'border tile')+(oldBorders?' ('+oldBorders+' replaced)':'')),
      !!mix&&h('small',null,mix),!!fixtures.length&&h('div',{class:'gw-fittings'},fixtures),
      !!message&&h('p',null,message),
      h('div',{class:'gm-acts'},build,undo,redo,back));
  }
  paint(true);
  const key=(t:string,k:string)=>h('span',null,h('i',{style:'--swatch:'+k}),t);
  return h('div',{class:'gm-plan gw-walk'},h('div',{class:'gm-figure'},heading,map.el,
    h('div',{class:'gm-key'},key('Beds',color.bed),key('Amenities',color.stop),key('Borders',color.edge),
      key('Route',color.path),key('View',color.rail)),toolbar,
    h('small',null,'Choose sections from the exhibit back toward the gate. Dashes mark rides. Paths, buildings and plants stay in place.')),
    h('div',{class:'gm-side'},h('div',{class:'gm-detail gw-design'},
      h('div',{class:'gm-at'},h('b',null,icon('leaf'),'Walk to an exhibit'),h('small',null,'Least seen first')),
      h('p',{class:'gw-why'},'Plants the path from the gate to an exhibit few guests reach, and adds seats, water and bins on the way. '+
        'Guests are happier on a planted path and lose heart on a long bare one. Recommending the exhibit is what sends new groups down it.'),
      target,h('div',{class:'gw-choice'},travel,section),theme,choices),bill));
}
