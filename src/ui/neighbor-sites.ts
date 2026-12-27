import { wallMenu } from './bank-wall.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { neighborSites, type Neighbor } from '../sim/neighbor-sites.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { money, plural } from './text.ts';

let serial=0;
const sides=['North','East','South','West'];
const filters=['All sites','Shared wall','Facing path'] as const;

export function buildSite(app:App,site:Neighbor,adopt:boolean,leave:()=>void,beside?:string){
  const sim=app.sim(),w=sim.state.world;
  if(!app.run(site.cmd,'place').ok)return;
  const {x,y,print}=site.cmd,room=print.rooms[0];
  const ids=print.rooms.map(r=>sim.d.exhibitAt[(y+Math.floor(r.at/print.w))*w.w+x+r.at%print.w]).filter(Boolean);
  const exhibit=ids[0];
  leave();
  if(adopt&&(ids.length>1||room.community||room.groups)&&exhibit)app.arrivals(exhibit,ids.length>1?ids:undefined);
  else if(adopt&&room.species)app.tools.adoptGroup(room.species,room.family);
  else if(exhibit)app.select({type:'exhibit',id:exhibit});
  app.fit({x,y,w:print.w,h:print.h},adopt);
  const label=ids.length>1?plural(ids.length,'exhibit')+' built':beside?'Habitat built beside '+beside:'Habitat built';
  app.toast(label+(site.linked?'.':'. Connect a viewing path to the entrance.'),'good');
}

/** Keep the draft in the designer while comparing actual, priced sites
 * against the original exhibit. Building is one ordinary, undoable stamp. */
export function neighborDialog(app:App,id:number,draft:Blueprint,adopt:boolean,
  edit:()=>void,leave:()=>void,focus:(x:number,y:number,px:number,py:number,zoom:number)=>void) {
  const sim=app.sim(),w=sim.state.world,view=app.game.view,home=sim.d.byId.exhibit(id)!;
  const species=draft.rooms[0].species;
  const bank=wallMenu(sim,()=>search());
  bank.show(!!draft.rooms[0].salinity!==home.tank);
  let all:Neighbor[]=[],sites:Neighbor[]=[],index=0,filter=0;
  const clear=h('input',{type:'checkbox',onchange:()=>search()});
  const status=h('b',{role:'status'}),details=h('div',{class:'nd-stats','aria-live':'polite'});
  const prev=iconBtn('left','Previous site',()=>show(index-1));
  const next=iconBtn('right','Next site',()=>show(index+1));
  const tabs=filters.map((name,i)=>btn(name,()=>choose(i)));
  const cost=h('b');
  const build=btn('Build habitat',()=>{
    const site=sites[index];
    if(site)buildSite(app,site,adopt,leave,home.name);
  },{kind:'main',icon:'check'});
  const hand=btn('Place by hand',()=>{
    leave();app.dock('blueprints');
    app.tools.take({id:'nd'+(++serial),print:draft,edits:sim.edits,adopt});
  });
  const page=h('div',{class:'nd-body'},
    h('div',{class:'nd-name'},species&&app.portrait('species',species),
      h('div',null,h('b',null,draft.name),h('small',null,'Beside '+home.name))),
    h('div',{class:'nd-tabs',role:'group','aria-label':'Site type'},tabs),
    h('div',{class:'nd-cycle'},prev,status,next),details,
    h('label',null,clear,'Allow clearing plants and rocks'),
    bank.field,h('div',{class:'nd-options'},btn('Edit habitat',edit,{icon:'pencil'}),hand),
    h('div',{class:'nd-price'},cost,build));

  function frame(site:Neighbor) {
    // Show the full new enclosure plus a strip of the old one. Frame the
    // projection instead of its ground plan so it works from every angle.
    const {x,y,print}=site.cmd;
    const panel=page.getBoundingClientRect(),left=panel.right+28;
    const cx=x+print.w*.5,cy=y+print.h*.5,mid=view.project(cx,cy);
    const span=view.center().zoom;
    const pts=[];
    for(const u of [x,x+print.w])for(const v of [y,y+print.h])for(const z of [0,2])pts.push(view.project(u,v,z));
    for(const t of home.tiles){
      const u=t%w.w,v=Math.floor(t/w.w);
      if(u>=x-4&&u<x+print.w+4&&v>=y-4&&v<y+print.h+4)pts.push(view.project(u+.5,v+.5));
    }
    let l=Infinity,r=-Infinity,b=-Infinity,a=Infinity;
    for(const p of pts){l=Math.min(l,p.x);r=Math.max(r,p.x);a=Math.min(a,p.y);b=Math.max(b,p.y);}
    const width=Math.max(280,innerWidth-left-32),height=Math.max(230,innerHeight-120);
    const zoom=Math.max(12,Math.min(76,span*Math.max((r-l)/width,(b-a)/height)*1.1));
    focus(cx,cy,-left*.5+((l+r)*.5-mid.x)*span/zoom,18+((a+b)*.5-mid.y)*span/zoom,zoom);
  }
  function show(i:number){
    index=sites.length?(i+sites.length)%sites.length:0;
    const site=sites[index];
    prev.disabled=next.disabled=sites.length<2;
    build.disabled=!site;
    if(!site){
      view.setGhost(null);
      status.textContent='No site found';
      fill(details,h('b',null,'Try a smaller footprint'),
        'Choose Compact layout under Paths, or draw an outline that fits the gap.',
        !clear.checked&&'Allow clearing to search wooded land.');
      cost.textContent='';
      return;
    }
    const {cmd:{x,y},preview,reuse,change,walls,facing,paths,clearing,linked,direction,windows,earth}=site;
    view.setGhost({kind:'stamp',print:preview,x,y,ok:true,reuse,change,earth});
    status.textContent='Site '+(index+1)+' of '+sites.length+' · '+sides[direction];
    const row=(label:string,n:number,cls='')=>!!n&&h('div',{class:cls},h('span',null,label),h('b',null,n));
    fill(details,
      h('b',null,site.retaining?'Retaining wall':walls?'Shared wall':'Facing path',' · ',preview.w+' × '+preview.h),
      row('Fence panels kept',reuse.length,'nd-keep'),row('Fence panels upgraded',change.length,'nd-change'),
      row('Tiles facing the other exhibit',facing),row('Paved tiles reused',paths),
      row('Shared path furnishings',site.reused),row('New furnishings shifted',site.moved),
      h('small',{class:windows?'nd-keep':'nd-change'},windows?plural(windows,'viewing panel')+' linked to the entrance':
        linked?'Path connected. Add viewing panels.':'Connect a viewing path to the entrance'),
      h('small',{class:clearing?'nd-change':''},clearing?'Clears '+plural(clearing,'plant or rock','plants or rocks'):'Keeps existing plants and rocks'));
    cost.textContent=sim.state.freeBuild?'Unlimited funds':money(site.price);
    frame(site);
  }
  const matches=(q:Neighbor,i:number)=>i===0||(i===1?!!q.walls:!!q.facing);
  function choose(i:number) {
    filter=i;
    sites=all.filter(q=>matches(q,i));
    tabs.forEach((el,k)=>{
      el.disabled=k!==0&&!all.some(q=>matches(q,k));
      el.setAttribute('aria-pressed',String(k===i));
    });
    show(0);
  }
  function search() {
    all=neighborSites(sim,id,draft,clear.checked,bank.value());
    choose(all.some(q=>matches(q,filter))?filter:0);
  }
  // The sheet has its real width only once the modal has been mounted.
  requestAnimationFrame(()=>{if(page.isConnected)search();});
  return page;
}
