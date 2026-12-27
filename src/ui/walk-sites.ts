import { SPECIES } from '../content/index.ts';
import type { Area } from '../core/blueprint.ts';
import { clamp } from '../core/grid.ts';
import type { Rot } from '../core/types.ts';
import type { WalkBox, WalkFit } from '../sim/compact-walk.ts';
import type { ExhibitRow } from '../sim/exhibit-row.ts';
import { walkSites, type WalkSite, type WalkSurvey } from '../sim/walk-sites.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { buildSite } from './neighbor-sites.ts';
import { btn, iconBtn } from './parts.ts';
import { money, plural } from './text.ts';
import { walkMap } from './walk-map.ts';

export function chooseWalkSite(app:App,row:ExhibitRow,proposal:WalkFit,box:WalkBox,turn:Rot,
  adopt:boolean,finish:(site?:WalkSite)=>void,close:()=>void){
  const s=app.sim(),w=s.state.world,center=app.game.view.center();
  const a=Math.min(box.width,w.w),b=Math.min(box.depth,w.h);
  let area:Area={x:clamp(Math.round(center.x-a/2),0,w.w-a),y:clamp(Math.round(center.y-b/2),0,w.h-b),w:a,h:b};
  let result:WalkSurvey,index=0;
  const map=walkMap(s,area,q=>{area=q;search();});
  const clear=h('input',{type:'checkbox',onchange:search});
  const together=h('input',{type:'checkbox',onchange:search});
  const auto=h('input',{type:'checkbox',checked:true,onchange:()=>{
    if(!auto.checked)turn=result.sites[index]?.turn??turn;
    search();
  }});
  const group=h('input',{type:'checkbox',checked:adopt});
  const back=btn('Back to fit',()=>finish(),{icon:'left'});
  const use=btn('Use layout',()=>finish(result.sites[index]),{icon:'pencil',
    title:'Take this layout back to the walk editor without building.'});
  const build=btn('Build here',()=>{
    const q=result.sites[index];
    if(q)buildSite(app,q,group.checked,close);
  },{kind:'main',icon:'check'});
  const cost=h('b'),bill=h('small'),stats=h('div',{class:'rw-stats'});
  const note=h('div',{class:'pz-hint rw-note',role:'status'});
  const title=h('b'),badge=h('small');
  const prev=iconBtn('left','Previous walk site',()=>show(index-1)),next=iconBtn('right','Next walk site',()=>show(index+1));
  const residents=h('div',{class:'ws-animals'});
  const cycle=h('div',{class:'ws-cycle'},prev,h('div',{'aria-live':'polite'},title,badge),next);
  const orient=(d:number)=>{turn=((result.sites[index]?.turn??turn)+d+4)%4 as Rot;auto.checked=false;search();};
  const sheet=h('div',{class:'ws-sheet'},
    h('div',{class:'pz-body ws-main'},
      h('div',{class:'pz-view'},map.buttons,map.canvas,
        h('div',{class:'rw-note'},'Drag to mark a plot. Click to move it. Scroll to zoom. Hold Shift to pan.')),
      h('div',{class:'pz-right'},cycle,residents,stats,
        h('div',{class:'rw-ticks ws-switches'},
          iconBtn('turnLeft','Turn site left',()=>orient(-1)),h('label',null,auto,'Try all rotations'),
          iconBtn('turnRight','Turn site right',()=>orient(1)),
          h('label',{title:'Only move or rotate the proposed walk'},together,'Keep exact layout'),
          h('label',null,clear,'Allow clearing plants and rocks'),
          h('label',null,group,'Review groups after building')),
        note)),
    h('div',{class:'pz-footer'},h('div',null,cost,bill),back,use,build));

  function search(){
    result=walkSites(s,row,area,{turn,rotate:auto.checked,clear:clear.checked,extra:box.extra,
      keepSides:box.keepSides,fixed:box.fixed,exact:together.checked?proposal:undefined});
    show(0);
  }
  function show(i:number){
    const n=result.sites.length;
    index=n?(i+n)%n:0;
    const q=result.sites[index];
    prev.disabled=next.disabled=n<2;build.disabled=use.disabled=!q;
    map.show(q);
    note.classList.toggle('warn',!q?.linked||!!q.clearing||!!q.change.length||q.frontage.includes(0));
    if(!q){
      title.textContent='No site found';badge.textContent=auto.checked?'All rotations checked':'Try all rotations';
      fill(residents);fill(stats);cost.textContent='Choose another site';bill.textContent='';
      note.textContent=result.problem??'Choose another area.';return;
    }
    const p=q.preview;
    title.textContent='Site '+(index+1)+' of '+n;
    badge.textContent=p.w+' × '+p.h+' tiles · '+(q.turn%2?'North–south':'East–west')+' path';
    fill(residents,q.fit.row.plots.map(({design:d},i)=>h('div',{title:d.name||SPECIES[d.species].name},
      h('b',{class:q.frontage[i]?'':'warn'},i+1),app.portrait('species',d.species),h('span',null,
        h('b',null,SPECIES[d.species].name),h('small',{title:'Viewing panels connected to the entrance'},plural(q.frontage[i],'panel'))))));
    const stat=(v:number,text:string)=>h('span',null,h('b',null,v),text);
    fill(stats,stat(q.reuse.length,'Panels kept'),stat(q.change.length,'Upgrades'),stat(q.paths,'Path tiles reused'));
    const notes=[q.linked?'The walk connects to the entrance.':'Connect the walk to the entrance.'];
    if(q.frontage.includes(0))notes.push('Check the viewing path for '+q.frontage.flatMap((n,i)=>n?[]:[p.rooms[i].name]).join(', ')+'.');
    if(q.reuse.length||q.change.length)notes.push('Turquoise keeps the fence. Orange upgrades it.');
    if(q.moved||q.reused)notes.push('Path furniture moved '+q.moved+' · Shared '+q.reused+'.');
    notes.push(q.clearing?'Clears '+plural(q.clearing,'plant or rock','plants or rocks')+'.':'Keeps existing plants and rocks.');
    note.textContent=notes.join(' ');
    cost.textContent=plural(p.rooms.length,'exhibit')+' · '+p.w*p.h+' tiles';
    bill.textContent=s.state.freeBuild?'Unlimited funds':money(q.price);
  }
  search();
  return sheet;
}
