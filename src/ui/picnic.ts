import { BUILDINGS } from '../content/index.ts';
import { tx, ty } from '../core/grid.ts';
import type { VisitorReport } from '../sim/guest-report.ts';
import { TABLE_REACH } from '../sim/guest-services.ts';
import { MAX_FACILITIES, type GuestSite } from '../sim/guest-sites.ts';
import { FAR } from '../sim/paths.ts';
import { picnicOrder, picnicReport, picnicSites } from '../sim/picnic.ts';
import type { App } from './app.ts';
import { itemOf } from './catalogue.ts';
import { h, fill } from './dom.ts';
import { guestMap, TINT } from './guest-map.ts';
import type { OpenReport } from './guest-mood.ts';
import { btn, iconBtn } from './parts.ts';
import type { LeaveSheet } from './sheet-memory.ts';
import { money, num, plural } from './text.ts';

const row=(label:string,value:string)=>h('div',{class:'gm-line'},label,h('strong',null,value));
const distance=(n:number)=>n===FAR?'No route':plural(n,'step');
const key=(name:string,color:string,shape='circle')=>h('span',null,h('i',{class:shape,style:'--swatch:'+color}),name);

export function picnicPanel(app:App,leave:LeaveSheet,r:VisitorReport,status:HTMLElement,open:OpenReport,
  at:number|undefined,refresh:()=>VisitorReport){
  const s=app.sim(),st=s.state,w=st.world,def=BUILDINGS.picnic_table;
  const root=h('div',{class:'gm-plan gm-picnic'});
  let limit=8,undoAt=-1;
  function render(){
    const p=picnicReport(s,r),all=p.counters.length;
    const map=guestMap(s,{paths:r.paths},()=>{});
    let target=p.counters.find(q=>q.door===at);
    const where=(t:number)=>(tx(w,t)+1)+', '+(ty(w,t)+1);
    const title=(q:typeof p.counters[number])=>q.service.def.name+' · '+where(q.door);
    const select=h('select',{'aria-label':'Takeout counter'},
      h('option',{value:-1},'All takeout counters'),
      p.counters.map(q=>h('option',{value:q.service.b.id},title(q)+' · '+(q.gap?'Gap':q.full?'Full':distance(q.steps)))));
    select.value=String(target?.service.b.id??-1);
    const choose=(id:number)=>{
      target=p.counters.find(q=>q.service.b.id===id);
      at=target?.door;
      select.value=String(target?.service.b.id??-1);
      search();
      if(target)map.focus(target.door);else map.frame(r.paths);
    };
    select.onchange=()=>choose(+select.value);
    const count=h('input',{type:'number',min:1,max:MAX_FACILITIES,value:limit,step:1,'aria-label':'Maximum picnic tables'});
    count.onchange=()=>{limit=Math.max(1,Math.min(Math.floor(+count.value)||1,MAX_FACILITIES));count.value=String(limit);search();};
    const headline=h('div',{class:'gm-detail'},
      h('div',{class:'gm-at'},h('b',null,'Picnic tables'),btn('Guest mood',()=>open('mood'),{icon:'heart',kind:'quiet'})),
      row('Takeout counters in reach',num(all-p.gaps.length)+' of '+num(all)),
      row('All nearby tables taken',plural(p.busy.length,'counter')),
      h('p',null,'Guests carry lunch up to '+TABLE_REACH+' steps. A cooling meal or an urgent need can shorten the walk. Each new table seats two groups.'),
      h('div',{class:'gp-kind'},h('div',{class:'gp-art'},app.portrait('building','picnic_table')),select));
    const note=h('small',{role:'status'}),list=h('div',{class:'gp-sites'});
    const bill=h('div',{class:'gp-review','aria-live':'polite'});
    const actions=h('div',{class:'gm-acts'}),detail=h('div',{class:'gm-detail'});
    const skip=new Set<number>();
    let sites:GuestSite[]=[];
    function toggle(i:number){
      if(skip.has(i))skip.delete(i);else skip.add(i);
      update();
    }
    function search(){
      sites=picnicSites(s,p,limit,target?.service.b.id);
      skip.clear();
      fill(list,sites.map(({door},i)=>h('div',null,
        h('button',{'aria-label':'Picnic site '+(i+1),onclick:()=>toggle(i)},h('b',null,i+1),where(door)),
        iconBtn('crosshair','Center on site '+(i+1),()=>map.focus(door)))));
      update();
    }
    function update(){
      const order=picnicOrder(s,p,sites.filter((_,i)=>!skip.has(i)));
      const {cmd,walk,gain}=order,n=cmd.spots.length,quote=n?s.preview(cmd):undefined;
      const build=btn(n?'Build '+plural(n,'table')+(st.freeBuild?'':' · '+money(quote?.cost??0)):'Select a site',()=>{
        const result=app.run(cmd,'place');
        if(!result.ok){status.textContent=result.reason??'Check these sites.';return;}
        undoAt=s.edits;r=refresh();render();
        status.textContent='Built '+plural(n,'table')+'. '+plural(gain.length,'more counter')+' in reach. The map shows the remaining gaps.';
      },{kind:'main',icon:'check'});
      build.disabled=!quote?.ok;
      const undo=undoAt===s.edits&&s.canUndo()&&app.tools.undoing()==='the new guest facilities'&&
        btn('Undo tables',()=>{
          if(!app.tools.undo())return;
          r=refresh();undoAt=-1;render();status.textContent='Picnic order undone.';
        },{icon:'undo'});
      fill(actions,!!sites.length&&build,undo);
      for(const [i,b] of [...list.children].entries())b.children[0].setAttribute('aria-pressed',String(!skip.has(i)));
      fill(bill,row('Gaps after this order',p.gaps.length+' → '+(p.gaps.length-gain.length)),
        row('Added monthly upkeep',money(order.upkeep)));
      note.textContent=!all?'Connect and open a takeout counter first.':!p.gaps.length?'All counters have a nearby table.':
        !s.unlocked(def)?'Picnic tables are locked.':!st.freeBuild&&st.money<def.cost?'One table costs '+money(def.cost)+'.':
        !sites.length?'No more clear sites. Try placing a table by hand or adding a short connecting path.':
        quote&&!quote.ok?quote.reason??'Check the selected sites.':'Choose numbered sites to include or skip. Keeps plants and terrain.';
      detail.hidden=!target;
      if(target){
        const t=target.door;
        const added=walk[t]<target.steps;
        const manual=btn('Place by hand',()=>{
          const item=itemOf('u:picnic_table');
          if(!item)return;
          leave();app.dock(item.cat,item.key);app.go(tx(w,t)+.5,ty(w,t)+.5);
          app.fit({x:tx(w,t)-4,y:ty(w,t)-4,w:9,h:9},true);
        },{icon:'crosshair'});
        fill(detail,h('b',null,title(target)),row('Closest open table',distance(target.steps)+(added?' → '+distance(walk[t]):'')),
          h('small',null,target.gap?added?'In reach with this order.':'No table in reach with this order.':
            target.full?'Nearby tables are full or reserved.':'A place is available now.'),
          h('div',{class:'gm-acts'},btn('Find counter',()=>open('facilities',target!.service.b.id),{icon:'house'}),
            s.unlocked(def)&&manual));
      }
      const markers=[...sites.map(a=>a.door),...p.counters.map(q=>q.door)];
      map.overlay({
        label:'Picnic tables and takeout counters. Choose a counter or toggle a numbered site.',
        markers,color:t=>walk[t]<=TABLE_REACH?'#f4df89':'#cbad79',
        plot:{hide:new Set(),pick:t=>{
          const i=sites.findIndex(a=>a.door===t),q=p.counters.find(a=>a.door===t);
          if(i>=0)toggle(i);else if(q)choose(q.service.b.id);
        },title:t=>{
          const i=sites.findIndex(a=>a.door===t),q=p.counters.find(a=>a.door===t);
          return i>=0?'Picnic site '+(i+1):q?title(q):'';
        }},
        draw(g,x,y,k){
          g.strokeStyle='#193832';g.lineWidth=3;
          for(const {service:{door}} of p.tables){
            g.fillStyle='#a1dfff';g.beginPath();g.roundRect(x(door)-8,y(door)-8,16,16,2);g.fill();g.stroke();
          }
          for(const q of p.counters){
            const t=q.door;
            g.fillStyle=q.gap?walk[t]<=TABLE_REACH?TINT.proposal:TINT.none:TINT.short;
            g.beginPath();g.arc(x(t),y(t),10,0,2*Math.PI);g.fill();g.stroke();
            if(q===target){g.strokeStyle='#fff';g.beginPath();g.arc(x(t),y(t),17,0,2*Math.PI);g.stroke();g.strokeStyle='#193832';}
          }
          for(const [i,a] of sites.entries()){
            const t=a.door,b=a.cmd.y*w.w+a.cmd.x,off=skip.has(i);
            if(!off&&k>18){
              g.fillStyle='#f39b4e';g.fillRect(x(b)-k*.45,y(b)-k*.45,k*.9,k*.9);
              g.beginPath();g.moveTo(x(t),y(t));g.lineTo(x(b),y(b));g.stroke();
            }
            g.fillStyle=off?'#466261':'#fff5cf';g.beginPath();g.arc(x(t),y(t),17,0,2*Math.PI);g.fill();g.stroke();
            g.font='800 22px Signika,sans-serif';g.fillStyle=off?'#fff':'#40280e';g.fillText(String(i+1),x(t),y(t));
          }
        }
      },-1);
    }
    fill(root,h('div',{class:'gm-figure'},map.el,h('div',{class:'gm-key'},
      key('Gap',TINT.none),key('Covered',TINT.short),key('New coverage',TINT.proposal),key('Existing table','#a1dfff','square')),
      h('small',null,'Select a counter to check its walk. Numbered markers show proposed table entrances.')),
      h('div',{class:'gm-side'},headline,detail,h('div',{class:'gm-preview gp-panel'},
        h('div',{class:'gm-at'},h('b',null,'Fill coverage gaps'),h('label',{class:'gp-kind'},'Up to',count)),
        bill,list,note,actions)));
    search();
    if(target)map.focus(target.door);
  }
  render();return root;
}

