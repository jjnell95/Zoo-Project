import { waterEditor } from './shore-editor.ts';
import { newPool, poolStats, recommendedPool, type Pool } from '../sim/pools.ts';
import type { ModelResident, Rot } from '../core/types.ts';
import { colorIndex } from '../core/animal-colors.ts';
import { SPECIES, TERRAIN, TERRAIN_IDS, soilType } from '../content/index.ts';
import { takeArea, turnPoint, turnPrint } from '../sim/blueprint.ts';
import { exhibitGround } from '../sim/exhibit-terrain.ts';
import type { App } from './app.ts';
import { fill, h } from './dom.ts';
import { markOf } from './exhibit-plan.ts';
import { btn, iconBtn } from './parts.ts';
import { terrainBoard } from './terrain-board.ts';
import { terrainBrush } from './terrain-brush.ts';
import { modelTable } from './model-table.ts';
import { api } from './simapi.ts';
import { money, plural } from './text.ts';

export function editTerrain(app:App,id:number,close:()=>void){
  const s=app.sim(),e=s.d.byId.exhibit(id);
  if(!e||!e.tiles.length)return h('p',null,'This exhibit is no longer here.');
  const plan=exhibitGround(s,e);
  const {x,y,w,h:depth,d,base,herd,allow}=plan;
  const taken=takeArea(s,{x,y,w,h:depth,exhibit:id},'exhibit');
  const print=typeof taken==='string'?null:taken.print;
  const objects={plants:s.state.props,stands:s.state.buildings};
  const count=h('b'),charge=h('span'),message=h('small',{class:'hp-brush-note',role:'status'});
  const goals=h('div',{class:'eg-goals'}),changes=h('div',{class:'eg-changes','aria-live':'polite'});
  const selected=h('div',{class:'hp-brush-stats'});
  const image=h('img',{alt:'Exhibit with proposed terrain',draggable:false});
  let turn:Rot=0,showModel=false,review=plan.review();
  const rotate=(dir:number)=>{turn=(turn+dir+4)%4 as Rot;table.draw();};
  const residents=(turn:Rot):ModelResident[]=>!print?[]:herd.map(a=>{
    const [u,v]=turnPoint(print,turn,false,a.x-x,a.y-y);
    return {x:u,z:v,id:a.species,swimHeight:a.z,male:a.sex==='m',young:!api.isAdult(s,a),color:colorIndex(a),
      angle:-a.heading-turn*Math.PI/2};
  });
  const table=modelTable(image,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Turn exhibit left',()=>rotate(-1)),
    btn('Back to brush',()=>toggle(false),{icon:'brush'}),
    iconBtn('turnRight','Turn exhibit right',()=>rotate(1))),(light,large)=>{
    if(!print||!showModel)return '';
    const soil=print.soil.map((v,i)=>v&&d.tiles[i]?TERRAIN_IDS[d.tiles[i]-1]:v);
    const preview=turnPrint({...print,soil},turn);
    return app.game.view.design(preview,large?960:640,undefined,residents(turn),light);
  });
  const markers={animals:herd,food:e.foodAt>=0&&s.d.exhibitAt[e.foodAt]===id?plan.index(e.foodAt):undefined};
  const brush=terrainBrush(app,d,base,plan.ideal,e.tank&&e.salinity,(canvas,tip,radius,patch)=>{
    const value=brush.id?TERRAIN_IDS.indexOf(brush.id)+1:0;
    terrainBoard(canvas,d,base,objects,{x,y},tip,radius,{...markers,protected:i=>!allow(i,patch?.get(i)??value)},patch);
  },refresh,measure,allow);
  const {view,palette,restore,tools}=brush;
  const preview=btn('3D preview',()=>toggle(true),{icon:'eye'});
  const auto=btn('Suggest mix',()=>tools.commit(()=>{
    const next=plan.suggest();
    if(next.every((v,i)=>v===d.tiles[i]))
      app.toast('The mix is as close as it can get without moving protected items.');
    d.tiles=next;
  }),{icon:'paw',title:'Balance the ground for all residents. You can undo this suggestion.'});
  const use=btn('Apply terrain',()=>{
    const fresh=plan.review();
    if(!fresh.ok){refresh();return;}
    const result=app.run(fresh.cmd,'place');
    if(result.ok){close();app.toast('Updated '+plural(fresh.cmd.tiles.length,'tile')+' in '+e.name+'.','good');}
    else{message.textContent=result.reason??'Check these changes.';message.classList.add('warn');}
  },{icon:'check',kind:'main'});
  const stage=h('div',{class:'eg-stage'},view);
  function toggle(next:boolean){
    showModel=next;
    fill(stage,next?table.el:view);
    preview.hidden=next;
    if(next)table.draw();else brush.draw();
  }
  function measure(){
    const key=brush.id;
    if(!key){fill(selected,'Erase a stroke to restore the original ground.');return;}
    const soil=soilType(key),area=e!.tiles.length;
    let n=0;
    for(let i=0;i<base.length;i++)if(base[i]&&soilType(TERRAIN_IDS[(d.tiles[i]||base[i])-1])===soil)n++;
    fill(selected,h('b',null,TERRAIN[key].name+' · '+Math.round(n/area*100)+'%'),
      h('span',null,plural(n,'tile')+' of '+area));
  }
  function refresh(live=false){
    brush.draw();measure();
    if(live){use.disabled=true;return;}
    review=plan.review();
    const n=review.cmd.tiles.length;
    restore.disabled=!d.tiles.some(Boolean);
    use.disabled=!review.ok;
    count.textContent=plural(n,'tile')+' changed';
    charge.textContent=s.state.freeBuild?'Unlimited funds':money(review.cost)+' · '+money(s.state.money)+' available';
    message.textContent=review.reason||'Paws mark residents. Striped tiles are protected from this brush.';
    message.classList.toggle('warn',!!review.reason);
    if(showModel)table.draw();
    auto.disabled=!review.goals.some(g=>g.want>g.have);
    fill(changes,review.changes.map(({id,before,after})=>{
      const swing=after.score-before.score;
      const first=[...after.parts].filter(p=>p.advice).sort((a,b)=>a.score-b.score)[0];
      return h('div',{class:'eg-change',title:first?.advice??SPECIES[id].name},
        app.portrait('species',id),h('b',null,SPECIES[id].name),
        h('span',{class:swing<-.5?'eg-down':swing>.5?'eg-up':''},Math.round(before.score)+'% →'),markOf(after.score));
    }));
    fill(goals,review.goals.filter(g=>g.want||g.have).map(g=>{
      const soil=TERRAIN[g.id];
      return h('button',{class:'eg-goal',title:'Paint '+soil.name,onclick:()=>{
        if(showModel)toggle(false);brush.choose(g.id);
      }},app.portrait('terrain',g.id),h('span',null,soil.name),
      h('b',{class:g.have===g.want?'eg-up':''},g.have+' / '+g.want));
    }));
  }
  let recent:{before:Uint8Array;after:Uint8Array;profile:Pool;share:number}|undefined;
  function shapeWater(){
    if(!print)return;
    const panel=sheet.closest('.modal-body'),scroll=panel?.scrollTop;
    const cancel=()=>{
      fill(sheet,editor,footer);refresh();
      if(panel)panel.scrollTop=scroll??0;
    };
    const pref=recommendedPool(plan.ideal);
    const ground=base.map((v,i)=>d.tiles[i]||v);
    const current=poolStats({w,h:depth,tiles:ground});
    const previous=recent&&recent.after.every((v,i)=>v===d.tiles[i])?recent:undefined;
    const before=previous?.before??d.tiles.slice();
    const salt=ground.some(v=>v&&TERRAIN[TERRAIN_IDS[v-1]].water==='salt');
    fill(sheet,waterEditor(app,{
      frame:{x:0,y:0,w,h:depth},turn,flip:false,
      initial:previous?.profile??newPool(pref.share?pref.water:salt?'salt':'fresh'),
      share:previous?.share??Math.min(.9,current.wet/current.area||pref.share||.22),
      cancel,residents,
      build(profile,share){
        const {tiles,fixed,strokes}=plan.pool(profile,share,before);
        const draft=plan.review(strokes);
        const soil=print.soil.map((v,i)=>v&&tiles[i]?TERRAIN_IDS[tiles[i]-1]:v);
        return {print:{...print,soil},fixed,
          hint:plural(draft.cmd.tiles.length,'tile')+' changed'+(s.state.freeBuild?'':' · '+money(draft.cost)),
          reason:draft.reason,scores:draft.changes.map(q=>({id:q.id,score:q.after.score}))};
      },
      done(profile,share){
        const {strokes}=plan.pool(profile,share,before);
        recent={before,after:strokes.slice(),profile,share};
        tools.commit(()=>{d.tiles=strokes;});
        cancel();
      }
    }));
    if(panel)panel.scrollTop=0;
  }
  const side=h('div',{class:'pz-right'},h('div',{class:'hp-brush-top'},h('b',null,e.name),print&&preview,restore),
    !e.tank&&print&&btn('Shape water',shapeWater,{icon:'wave',kind:'main'}),
    palette,selected,message,review.changes.length>0&&[
      h('div',{class:'eg-sub'},h('b',null,herd.length?'Resident suitability':'Planned suitability'),'Now → After'),
      changes,h('div',{class:'eg-sub'},h('b',null,'Tiles / goal'),auto),goals]);
  const footer=h('div',{class:'pz-footer sk-footer'},h('div',null,count,charge),btn('Cancel',close),use);
  const editor=h('div',{class:'pz-body sk-body hp-brush eg-body'},stage,side);
  const sheet=h('div',{class:'eg-sheet'},editor,footer);
  brush.select();refresh();
  return sheet;
}
