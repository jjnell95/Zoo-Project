import { link } from '../sim/path-link.ts';
import { tourPassage } from '../sim/gallery-tour.ts';
import { GALLERY_STYLES, sameGallery } from '../core/gallery.ts';
import { tx, ty } from '../core/grid.ts';
import type { Command, ModelResident, Rot } from '../core/types.ts';
import { colorIndex } from '../core/animal-colors.ts';
import { exhibitScene, turnPoint, turnPrint } from '../sim/blueprint.ts';
import { canExtendGallery, galleryLines, type GalleryLine } from '../sim/gallery.ts';
import { passageScene } from '../sim/gallery-model.ts';
import { sightingStats } from '../sim/visiting.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { api } from './simapi.ts';
import { money, num, plural } from './text.ts';
import { finishes, passageMap } from './passage-map.ts';
import { exhibitMap } from './exhibit-map.ts';
import { modelTable } from './model-table.ts';

export function passageEditor(app:App,id:number,close:()=>void,align?:number){
  const s=app.sim(),e=s.d.byId.exhibit(id);
  if(!e?.tank)return h('p',null,'Choose a glass tank for a passage.');
  const w=s.state.world,old=e.gallery,herd=s.d.animalsIn(id);
  const lines=galleryLines(s,e,old?.style);
  if(!lines.length)return h('p',null,'The passage needs at least two tank tiles in a straight line.');
  const linked=align&&lines.find(q=>!q.obstacle&&q.doors.some(d=>d.next===align&&d.tank));
  const was=old&&lines.find(q=>sameGallery(q.gallery,old));
  let line=linked||was||lines[0],style=old?.style??'lagoon',orbit:Rot=0;
  let remove=false,model=false,before=false,previous=false;
  const proposed=()=>remove?undefined:{...line.gallery,style};
  const changed=()=>!sameGallery(old,proposed())||style!==old?.style;
  const command=():Extract<Command,{type:'gallery'}>=>({type:'gallery',exhibit:id,gallery:proposed()??null,clear:clear.checked});
  const note=h('small',{class:'pg-note',role:'status'});
  const cost=h('b'),action=h('span'),where=h('b'),label=h('span'),doors=h('div',{class:'pg-doors'});
  const clear=h('input',{type:'checkbox'}),consent=h('label',{class:'pg-clear'},clear,label);
  const stage=h('div',{class:'pg-stage'});
  const choose=(q:GalleryLine)=>{
    if(q!==line||remove){clear.checked=false;line=q;}
    remove=false;before=false;draw();
  };
  const order=()=>lines.filter(q=>q.axis===line.axis).sort((a,b)=>a.gallery.from-b.gallery.from);
  function cycle(step:number){
    const list=order();
    choose(list[(list.indexOf(line)+step+list.length)%list.length]);
  }
  function at(t:number){
    return lines.find(q=>q.axis===line.axis&&q.span.includes(t))??lines.find(q=>q.span.includes(t));
  }
  function select(t:number){
    const q=at(t);
    if(q)choose(q);
    else note.textContent='This part of the tank is only one tile wide.';
  }
  const map=passageMap(s,e,select,cycle);
  const scene=exhibitScene(s,e);
  const original=typeof scene==='string'?undefined:scene;
  const worldTile=(t:number)=>(original!.area.y+ty(original!.print,t))*w.w+original!.area.x+tx(original!.print,t);
  const local=(t:number)=>(ty(w,t)-original!.area.y)*original!.print.w+tx(w,t)-original!.area.x;
  const image=h('img',{alt:'Aquarium passage preview',draggable:false});
  const direct=exhibitMap({
    accepts:t=>s.d.exhibitAt[worldTile(t)]===id,
    place:t=>select(worldTile(t)),
    selected:()=>line.obstacle&&!before&&!remove?line.span.map(local):[],
    invalid:()=>!!line.obstacle,
    hover:t=>{
      const q=at(worldTile(t));
      return {tiles:q?.span.map(local)??[],reason:q?.obstacle?'Move the '+q.obstacle.toLowerCase()+' first.':undefined};
    }
  });
  direct.grid(false);direct.canvas.setAttribute('aria-label','Choose a passage on the model');
  const spin=(n:number)=>{orbit=(orbit+n+4)%4 as Rot;table.draw();};
  const compare=btn('Before',()=>{before=!before;draw();});
  const table=modelTable(image,h('div',{class:'kit-turn'},iconBtn('turnLeft','Turn tank left',()=>spin(-1)),compare,
    btn('Map',()=>toggle(false),{icon:'map'}),iconBtn('turnRight','Turn tank right',()=>spin(1))),(light,large)=>{
    if(!original)return '';
    const {area}=original;
    const print=before||!remove&&line.obstacle?original.print:passageScene(s,e!,original,proposed());
    const poses:ModelResident[]=herd.map(a=>{
      const [x,z]=turnPoint(print,orbit,false,a.x-area.x,a.y-area.y);
      return {x,z,id:a.species,swimHeight:a.z,male:a.sex==='m',young:!api.isAdult(s,a),
        color:colorIndex(a),angle:-a.heading-orbit*Math.PI/2};
    });
    return app.game.view.design(turnPrint(print,orbit),large?1080:812,undefined,poses,light,
      projection=>direct.set({layout:original,projection,turn:orbit,flip:false}));
  });
  table.el.classList.add('ha-table');image.after(direct.canvas);

  const preview=btn('View in 3D',()=>toggle(true),{icon:'eye'});
  const axes=(['across','along'] as const).map((axis,i)=>{
    const best=lines.find(q=>q.axis===axis);
    const b=btn(i?'Vertical':'Horizontal',()=>{if(best)choose(best);});
    b.disabled=!best;
    return b;
  });
  const samples=GALLERY_STYLES.map(key=>{
    const f=finishes[key];
    const sample=h('i',{'aria-hidden':true});
    sample.style.background='linear-gradient(125deg,'+f.rib+' 49%,'+f.pin+' 50% 59%,'+f.wood+' 60%)';
    return h('button',{onclick:()=>{style=key;choose(line);}},sample,f.name);
  });
  function toggle(on:boolean){
    model=on;before=false;preview.hidden=on||!original;
    fill(stage,on?table.el:h('div',{class:'pg-plan'},map.canvas));
    draw();
  }
  const use=btn('Build passage',()=>apply(),{icon:'check',kind:'main'});
  function apply(next?:number){
    if(changed()){
      const result=app.run(command(),'place');
      if(!result.ok){note.textContent=result.reason??'Check the selected row.';return;}
      app.toast((remove?'Removed passage from ':old?'Updated passage in ':'Built passage in ')+e!.name+'.','good');
    }
    close();
    if(next)app.passage(next,id);
  }
  const reset=btn('Reset',()=>{style=old?.style??'lagoon';choose(was??lines[0]);});
  const lift=btn('Remove',()=>{remove=!remove;before=false;clear.checked=false;draw();},{icon:'trash',kind:'warn'});
  const suggest=btn('Best fit',()=>choose(lines[0]),{title:'Favor a connection to the entrance, then a through route with the least replanting'});
  const census=h('div',{class:'pg-history'});
  function results(){
    const record=(previous?e!.watchingLast:e!.watching)?.gallery;
    const visit=sightingStats(record);
    const stat=(key:string,n:number)=>h('div',null,h('b',null,num(n)),h('small',null,key));
    fill(census,h('div',null,h('b',null,'Passage use'),btn(previous?'Last month':'This month',()=>{previous=!previous;results();},
      {title:previous?'Show this month':'Show last month'})),
      h('div',{class:'pg-tally'},stat('Entered',record?.entered??0),stat('Crossed',record?.crossed??0),
        stat('Stopped',record?.arrived??0),stat('Saw animals',visit.saw)));
  }
  const controls=h('div',{class:'pg-direct'});
  const walk=btn('Walk through',()=>{
    const model=tourPassage(s,id,changed()?command():undefined);
    if(model)app.tourPassage(model);
    else note.textContent='Check the route before starting your tour.';
  },{icon:'eye',title:'Test this passage at guest height without changing your zoo',kind:'main'});
  const facing=h('small',{class:'pg-help'},'Click a tile or use the arrows to reposition the passage.');
  const top=h('div',{class:'pg-heading'},h('b',null,e.name),preview);
  function draw(){
    const same=sameGallery(old,proposed()),fresh=changed();
    const quote=s.preview(command()),ok=quote.ok;
    const horizontal=line.axis==='across',at=line.gallery.from;
    const index=horizontal?ty(w,at):tx(w,at);
    const start=Math.min(...e!.tiles.map(t=>horizontal?ty(w,t):tx(w,t)));
    where.textContent=(horizontal?'Row ':'Column ')+(index-start+1)+' · '+plural(line.span.length,'tile');
    axes.forEach((b,i)=>b.setAttribute('aria-pressed',String(horizontal===(i===0))));
    samples.forEach((b,i)=>b.setAttribute('aria-pressed',String(style===GALLERY_STYLES[i])));
    use.disabled=!ok;
    walk.disabled=remove||!!line.obstacle||!!line.lost&&!clear.checked;
    const verb=remove?'Remove passage':!old?'Build passage':same?'Change finish':'Move passage';
    use.querySelector('span')!.textContent=fresh?verb:'No changes';
    lift.hidden=!old;
    lift.querySelector('span')!.textContent=remove?'Keep passage':'Remove';
    lift.setAttribute('aria-pressed',String(remove));
    reset.disabled=!!old&&!fresh||!old&&line===lines[0]&&style==='lagoon';
    compare.disabled=!fresh||!!line.obstacle&&!remove;
    compare.setAttribute('aria-pressed',String(before));
    consent.hidden=remove||!line.lost||!!line.obstacle;
    label.textContent='Clear '+plural(line.lost,'piece')+' of scenery with no space left';
    let continuation=0;
    fill(doors,line.doors.map((door,i)=>{
      const next=door.next?s.d.byId.exhibit(door.next):undefined;
      const name=(horizontal?['West','East']:['North','South'])[i];
      const sign=h('i',null,String(i+1));
      const align=!door.open&&next?.tank&&canExtendGallery(s,line.gallery,i);
      if(align&&!continuation)continuation=next.id;
      const caption=door.open?
        (door.tank?'Joins '+next!.name:door.linked?'Path to zoo entrance':line.linked?'Joins another path':'Path needs a connection'):
        align?'Align with '+next.name:next?.tank?'No clear span in '+next.name:next?'Exhibit wall':door.tile<0?'Map edge':w.path[door.tile]?'Check path height':'Add a path here';
      return h('div',{class:door.open?'pg-open':''},sign,h('span',null,h('b',null,name),h('small',null,caption)));
    }));
    doors.hidden=remove;
    const dest=s.d.byId.exhibit(continuation);
    if(dest&&!remove){
      const b=btn(fresh?'Build and continue':'Continue passage',()=>apply(dest.id),{icon:'right',title:'Continue into '+dest.name});
      b.disabled=fresh&&!ok;
      fill(controls,b);
    }else fill(controls);
    // Only attach to a built door. Keep the gallery draft and the path
    // as separate undo steps, and never clear scenery to make the link.
    if(!fresh&&!remove)line.doors.forEach((d,i)=>{
      if(!d.join||d.next||d.linked)return;
      const path=link(s,[d.tile],'boardwalk',false);
      if(!path?.tiles.length)return;
      const cmd:Command={type:'path',tiles:path.tiles,path:'boardwalk'};
      const q=s.preview(cmd);
      if(!q.ok)return;
      const side=(horizontal?['west','east']:['north','south'])[i];
      const cost=s.state.freeBuild?'': ' · '+money(q.cost);
      controls.append(btn('Add '+side+' boardwalk · '+plural(path.tiles.length,'tile')+cost,()=>{
        const result=app.run(cmd,'place');
        if(!result.ok){note.textContent=result.reason??'Check the route.';return;}
        close();app.passage(id);
      },{icon:'path',title:'Connect this door to the nearest reachable guest path'}));
    });
    controls.hidden=!controls.childElementCount;
    const path=line.linked?line.open===2?'Through route':'One entrance · Guests turn back inside':
      line.open?'Connect a path to the zoo entrance.':'Add a path at either end to admit guests.';
    const liftText=line.move?'Replant '+plural(line.move,'piece')+' of scenery':'Keeps planting';
    cost.textContent=!fresh?'Current passage':ok?s.state.freeBuild?'Unlimited funds':
      quote.cost?money(Math.abs(quote.cost))+(quote.cost<0?' refund':''):'No charge':'Check placement';
    action.textContent=remove?'Guests return to the nearest connected path.':
      line.obstacle?'Blocked by '+line.obstacle.toLowerCase():liftText+(line.lost?' · Clear '+num(line.lost):'');
    note.classList.toggle('warn',!ok&&fresh||!line.linked&&!remove);
    note.textContent=!ok&&fresh?quote.reason??'Check this location.':remove?'The tank, plants and residents stay here.':path;
    if(model)table.draw();else map.draw(line,style,remove);
  }
  clear.onchange=draw;
  const manage=btn('Manage visits',()=>{close();app.manageGuests('exhibits',undefined,id);},{icon:'crowd'});
  const side=h('div',{class:'pz-right pg-options'},
    h('div',{class:'pg-heading'},h('b',null,'Route'),suggest),h('div',{class:'pz-tabs'},axes),doors,controls,note,
    h('b',null,'Frame and floor'),h('div',{class:'pg-swatches'},samples),consent,
    (old||e.watching?.gallery||e.watchingLast?.gallery)&&census,
    walk,h('div',{class:'pg-tools'},reset,manage,lift));
  const left=h('div',{class:'pz-view pg-left'},top,stage,
    h('div',{class:'pg-position'},iconBtn('left','Previous passage',()=>cycle(-1)),where,iconBtn('right','Next passage',()=>cycle(1))),facing);
  const footer=h('div',{class:'pz-footer'},h('div',null,cost,action),btn('Cancel',close),use);
  results();toggle(false);
  return [h('div',{class:'pz-body pg-body'},left,side),footer];
}
