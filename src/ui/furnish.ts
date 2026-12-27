import { exhibitMap } from './exhibit-map.ts';
import { LEVEL_H } from '../core/types.ts';
import { shelterUnits } from '../sim/suitability.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { colorIndex } from '../core/animal-colors.ts';
import { DIRS, edgeTiles, footprint, tx, ty } from '../core/grid.ts';
import type { BuildingId, ModelResident, Outcome, Rot } from '../core/types.ts';
import { exhibitScene, turnPoint, turnPrint, standTiles, type Taken } from '../sim/blueprint.ts';
import { tileOf } from '../sim/derive.ts';
import { exhibitDrawing } from '../sim/exhibit-terrain.ts';
import { busy, floorLocks, furnishingMenu, type Furnish } from '../sim/furnish.ts';
import { clearance, overBudget, suggestFurnishings, type Position } from '../sim/furnish-sites.ts';
import { previewCare, previewGround } from '../sim/preview-care.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { markOf } from './exhibit-plan.ts';
import { modelTable } from './model-table.ts';
import { btn, iconBtn } from './parts.ts';
import { api } from './simapi.ts';
import { terrainBoard } from './terrain-board.ts';
import { money, plural } from './text.ts';

const facing=['South','West','North','East'];

export function furnishingEditor(app:App,id:number,close:()=>void,pick?:number){
  const s=app.sim(),e=s.d.byId.exhibit(id);
  if(!e?.tiles.length)return h('p',null,'This exhibit is no longer here.');
  const {installed,herd,residents,stock,match}=furnishingMenu(s,e);
  if(!stock.length)return h('p',null,'Research shelters and enrichment for this habitat first.');
  const w=s.state.world,grid=exhibitDrawing(s,e),{index,base}=grid;
  const ground={...grid,tiles:new Uint8Array(base.length)};
  const gear=installed.map((b,i)=>h('option',{value:b.id},'Move '+BUILDINGS[b.def].name+
    (installed.some(q=>q!==b&&q.def===b.def)?' · '+(i+1):'')));
  const select=h('select',{'aria-label':'Existing furnishing'},h('option',{value:''},'Add a new item'),gear);
  const oldItem=()=>installed.find(q=>q.id===+select.value);
  if(pick&&installed.some(b=>b.id===pick))select.value=String(pick);
  let old=oldItem(),key=old?.def??stock.find(k=>match(k).length&&!installed.some(b=>b.def===k))??
    stock.find(k=>match(k).length)??stock[0];
  let shelter=!!BUILDINGS[key].shelter,all=!residents.length,model=false,before=false,orbit:Rot=0;
  let locks=floorLocks(s,e,old),cmd:Furnish,quote:Outcome;
  const clear=h('input',{type:'checkbox'}),shelf=h('div',{class:'ha-shelf rf-shelf'});
  const count=h('b'),charge=h('span'),label=h('b'),note=h('small',{class:'hp-brush-note',role:'status'});
  const changes=h('div',{class:'eg-changes'}),positions=h('div',{class:'rf-places pz-tabs'});
  const issue=h('small',{class:'rf-issue'}),detail=h('div',{class:'rf-detail'});
  const pixels=Math.min(72,Math.max(1,Math.floor(1800/Math.max(grid.w,grid.h))));
  const canvas=h('canvas',{width:grid.w*pixels,height:grid.h*pixels,tabindex:0,'aria-label':'Furnishing map',
    'aria-description':'Click to place. Use arrow keys to move the footprint and R to turn it.'});
  const stage=h('div',{class:'eg-stage'});
  const original=exhibitScene(s,e);
  const image=h('img',{alt:'Furnished habitat preview',draggable:false});
  let shown:Taken,gridOn=false;
  const local=(c:Furnish)=>({...c,x:c.x-shown.area.x,y:c.y-shown.area.y});
  function fit(x:number,y:number,rot:Rot=cmd.rot){
    const [a,b]=footprint(BUILDINGS[key],rot);
    return {...cmd,rot,x:Math.max(grid.x,Math.min(grid.x+grid.w-a,x)),
      y:Math.max(grid.y,Math.min(grid.y+grid.h-b,y))};
  }
  function at(tile:number){
    const {area,print}=shown;
    return fit(area.x+tx(print,tile),area.y+ty(print,tile));
  }
  const tiles=(c:Furnish)=>standTiles(shown.print,local(c)).filter(q=>tx(shown.print,q)>=c.x-shown.area.x);
  const direct=exhibitMap({
    accepts:t=>s.d.exhibitAt[(shown.area.y+ty(shown.print,t))*w.w+shown.area.x+tx(shown.print,t)]===id,
    selected:()=>before?[]:tiles(cmd),
    invalid:()=>!quote.ok,
    pointer:()=>{
      if(before)return;
      const b=local(cmd),def=BUILDINGS[b.def],[a,d]=footprint(def,b.rot);
      const height=(shown.print.rise?.[b.x+(shown.print.w+1)*b.y]??0)*LEVEL_H+def.height+.061;
      return {x:b.x+a/2,y:b.y+d/2,height};
    },
    hover:t=>{
      const c=at(t),result=s.preview(c);
      return {tiles:tiles(c),reason:result.ok?'':result.reason};
    },
    place:t=>choose(at(t)),
  });
  direct.canvas.setAttribute('aria-label','Place furniture on the model');
  direct.grid(false);
  const spin=(n:number)=>{orbit=(orbit+n+4)%4 as Rot;table.draw();};
  const compare=btn('Before',()=>{before=!before;draw();});
  const table=modelTable(image,h('div',{class:'kit-turn'},iconBtn('turnLeft','Turn exhibit left',()=>spin(-1)),
    compare,btn('Map',()=>toggle(false),{icon:'map'}),iconBtn('turnRight','Turn exhibit right',()=>spin(1))),
    (light,large)=>{
      const p=before?undefined:previewGround(s,cmd,quote)?.preview;
      const scene=p?exhibitScene(p,e!):original;
      if(typeof scene==='string')return '';
      shown=scene;
      const {print,area}=scene;
      const poses:ModelResident[]=herd.map(a=>{
        const [x,z]=turnPoint(print,orbit,false,a.x-area.x,a.y-area.y);
        return {x,z,id:a.species,swimHeight:a.z,male:a.sex==='m',young:!api.isAdult(s,a),
          color:colorIndex(a),angle:-a.heading-orbit*Math.PI/2};
      });
      return app.game.view.design(turnPrint(print,orbit),large?1040:740,undefined,poses,light,
        projection=>direct.set({layout:scene,projection,turn:orbit,flip:false}));
    });
  table.el.classList.add('ha-table');image.after(direct.canvas);
  const lines=btn('Grid',()=>{
    gridOn=!gridOn;direct.grid(gridOn);
    lines.setAttribute('aria-pressed',String(gridOn));
  },{title:'Show tile edges on the 3D model'});
  const preview=btn('View in 3D',()=>toggle(true),{icon:'house'});
  const map=h('div',{class:'pz-view'},h('div',{class:'sk-board'},canvas),
    h('small',{class:'rf-legend'},'Click a tile to position the item. Stripes mark protected space.'));
  const turn=(dir:number)=>choose(fit(cmd.x,cmd.y,(cmd.rot+dir+4)%4 as Rot));
  const pose=h('div',{class:'sk-buttons'},iconBtn('turnLeft','Turn item left',()=>turn(-1)),label,
    iconBtn('turnRight','Turn item right',()=>turn(1)),typeof original==='string'?null:preview,lines);
  const use=btn('Apply',()=>{
    if(!quote.ok)return;
    const result=app.run(cmd,'place');
    if(!result.ok){note.textContent=result.reason??'Check the new position.';return;}
    close();app.toast(BUILDINGS[key].name+' placed in '+e.name+'.','good');
  },{icon:'check',kind:'main'});
  const roofs=btn('Shelters',()=>category(true),{icon:'house'});
  const items=btn('Enrichment',()=>category(false),{icon:'paw'});
  const more=btn('Show all',()=>{all=!all;renderShelf();});
  const memo=new Map<BuildingId,Position[]>();
  function sites(id:BuildingId){
    if(!memo.has(id))memo.set(id,suggestFurnishings(s,e!,id,old,clear.checked));
    return memo.get(id)!;
  }

  function choices(){
    return stock.filter(k=>!!BUILDINGS[k].shelter===shelter&&(all||match(k).length||old?.def===k))
      .sort((a,b)=>Number(b===old?.def)-Number(a===old?.def)||
        Number(!!sites(b).length)-Number(!!sites(a).length)||match(b).length-match(a).length||
        BUILDINGS[a].cost-BUILDINGS[b].cost);
  }
  function renderShelf(){
    roofs.setAttribute('aria-pressed',String(shelter));items.setAttribute('aria-pressed',String(!shelter));
    more.hidden=!residents.length;
    more.setAttribute('aria-pressed',String(all));
    const list=choices();
    fill(shelf,list.map(k=>{
      const b=BUILDINGS[k],fits=sites(k).length>0;
      return h('button',{class:'sample-tile','aria-pressed':String(k===key),'aria-label':b.name,
        title:b.name+' · '+b.w+' × '+b.d+' · '+money(b.cost)+'\n'+b.blurb,onclick:()=>selectItem(k)},
        h('span',{class:'sample-sketch'},app.portrait('building',k)),
        h('span',{class:'sample-name'},b.name),
        h('small',{class:fits?'':'warn'},fits?b.w+' × '+b.d+(old?.def===k?' · Move':''):overBudget(s,k,old)?'Over budget':'No site'));
    }),!list.length&&h('p',{class:'rf-empty'},'No matching items. Choose Show all to browse other designs.'));
    if(!list.includes(key)&&list.length)selectItem(list[0]);
  }
  function category(roof:boolean){
    shelter=roof;renderShelf();
    if(shelter!==!!BUILDINGS[key].shelter){
      if(!choices().length){all=true;renderShelf();}
    }
    shelf.scrollTop=0;
  }
  function restart(){
    old=oldItem();memo.clear();locks=floorLocks(s,e!,old);
    if(old){key=old.def;shelter=!!BUILDINGS[key].shelter;}
    renderShelf();selectItem(key);shelf.scrollTop=0;
  }
  function selectItem(k:BuildingId){
    key=k;
    const list=sites(k);
    const cards=shelf.querySelectorAll('.sample-tile');
    for(const card of cards)card.setAttribute('aria-pressed',String(card.getAttribute('aria-label')===BUILDINGS[k].name));
    fill(positions,h('b',null,'Sites'),list.map(({cmd:c,plants:n},i)=>
      btn(String(i+1),()=>choose(c),{title:'Site '+(i+1)+' · '+facing[c.rot]+' · '+
        (n?'Clears '+plural(n,'plant'):'Keeps planting')})),
      !list.length&&h('small',null,overBudget(s,k,old)?'Over budget':'Try a smaller item or a different tile.'));
    const def=BUILDINGS[k],belongs=match(k);
    const capacity=!e!.tank&&def.shelter&&def.capacity&&belongs.length===1?
      Math.floor(def.capacity/shelterUnits(belongs[0])+1e-6):0;
    fill(detail,h('b',null,def.name),capacity?' · Shelter for '+plural(capacity,'adult'):e!.tank&&def.shelter?' · Underwater':'',
      h('small',null,def.blurb),residents.length>0&&h('small',{class:belongs.length?'':'warn'},
        belongs.length?'Used by '+belongs.map(q=>q.name).join(', '):'No matching residents in this group.'));
    const other=old&&old.def!==k;
    const same=old&&{type:'furnish' as const,exhibit:id,from:old.id,def:k,x:old.x,y:old.y,rot:old.rot,clear:clear.checked};
    const best=other&&same&&s.preview(same).ok?same:list[0]?.cmd;
    choose(best??same??{type:'furnish',exhibit:id,def:k,x:tx(w,e!.tiles[0]),y:ty(w,e!.tiles[0]),rot:0,clear:clear.checked});
  }
  function toggle(on:boolean){
    model=on;before=false;
    if(quote.ok&&!old&&!note.classList.contains('warn'))note.textContent=on?'Click the model to move this item.':'Turn the item or choose a site to compare.';
    fill(stage,model?table.el:map);
    preview.hidden=model;lines.hidden=!model;
    draw();
  }
  function draw(){
    if(model){
      compare.disabled=!quote.ok;
      compare.setAttribute('aria-pressed',String(before));
      table.draw();
      return;
    }
    const source=quote.ok?previewGround(s,cmd,quote)?.preview??s:s;
    const buildings=source.state.buildings.filter(q=>s.d.exhibitAt[tileOf(w,q)]===id);
    const gate=e!.gate<0?undefined:edgeTiles(w,e!.gate).find(t=>s.d.exhibitAt[t]===id);
    terrainBoard(canvas,ground,base,{stands:buildings,plants:e!.tiles.flatMap(t=>source.d.propsAt.get(t)??[])},
      grid,-1,0,{animals:herd,food:e!.foodAt>=0?index(e!.foodAt):undefined,
        gate:gate===undefined?undefined:index(gate),protected:i=>locks.has(grid.at(i))});
    const g=canvas.getContext('2d')!;
    const [rw,rh]=footprint(BUILDINGS[key],cmd.rot),x=cmd.x-grid.x,y=cmd.y-grid.y;
    const [dx,dy]=DIRS[(cmd.rot+2)%4];
    const cx=x+rw/2+dx*(rw/2-.14),cy=y+rh/2+dy*(rh/2-.14);
    g.save();
    if(old){
      const [width,depth]=footprint(BUILDINGS[old.def],old.rot);
      g.setLineDash([.16,.12]);g.lineWidth=.081;g.strokeStyle='#ffefd1';
      g.strokeRect(old.x-grid.x+.06,old.y-grid.y+.06,width-.12,depth-.12);g.setLineDash([]);
    }
    const ink=quote.ok?'#075647':'#b33320';
    g.fillStyle=quote.ok?'#61d8a72b':'#ee402b64';g.fillRect(x,y,rw,rh);
    for(const [color,len] of [['#ffefd1',.163],[ink,.082]] as const){
      g.strokeStyle=color;g.lineWidth=len;g.lineJoin='round';
      g.strokeRect(x+.056,y+.056,rw-.112,rh-.112);
    }
    g.beginPath();g.moveTo(cx+dx*.48,cy+dy*.48);
    g.lineTo(cx-dy*.208,cy+dx*.208);g.lineTo(cx+dy*.208,cy-dx*.208);g.closePath();
    g.fillStyle=ink;g.fill();g.lineWidth=.045;g.strokeStyle='#fff8d2';g.stroke();
    g.restore();
  }

  function choose(c:Furnish){
    cmd=c;quote=s.preview(c);before=false;
    const def=BUILDINGS[c.def],[width,depth]=footprint(def,c.rot);
    const {plants,trees}=clearance(s,c);
    const action=old?old.def===key?'Move':'Replace':'Add';
    count.textContent=action+' '+def.name+' · '+width+' × '+depth;
    const cost=s.state.freeBuild?'Unlimited funds':quote.cost?money(Math.abs(quote.cost))+(quote.cost<0?' refund':''):'No charge';
    charge.textContent=quote.ok?cost+' · '+(plants.length?'Clear '+plural(plants.length,'plant')+
      (trees?' including '+plural(trees,'tree'):''):'Keeps planting'):'Choose another position';
    label.textContent='Faces '+facing[c.rot].toLowerCase();
    const list=sites(key);
    positions.querySelectorAll('.btn').forEach((el,i)=>{
      const k=list[i].cmd;
      el.setAttribute('aria-pressed',String(c.x===k.x&&c.y===k.y&&c.rot===k.rot));
    });
    fill(use,action==='Replace'?'Replace':action==='Move'?'Move item':'Place item');
    use.disabled=!quote.ok;
    const rows=previewCare(s,c,quote,true)[0]?.rows??[];
    const loss=rows.some(q=>q.after<q.before-.004);
    note.textContent=quote.reason??(loss?'Care falls for part of this group.':old&&old.def!==key?
      'Replaces '+BUILDINGS[old.def].name+'. The price includes the trade-in.':
      old?'Moving keeps any paint and condition.':model?'Click the model to move this item.':'Turn the item or choose a site to compare.');
    note.classList.toggle('warn',!quote.ok||loss);
    const blocked=old&&busy(s,old);
    issue.textContent=blocked||(!list.length&&!overBudget(s,key,old)&&!clear.checked?'Try allowing clearing or pick a smaller item.':'');
    issue.hidden=!issue.textContent||issue.textContent===note.textContent||quote.ok;
    fill(changes,rows.map(({species,before,after,reason})=>h('div',{class:'eg-change',title:reason||SPECIES[species].name},
      app.portrait('species',species),h('b',null,SPECIES[species].name),
      h('span',{class:after<before-.004?'eg-down':after>before+.004?'eg-up':''},Math.round(before)+'% →'),markOf(after))));
    draw();
  }
  function place(i:number,j:number){
    choose(fit(grid.x+i,grid.y+j));
  }
  canvas.onclick=event=>{
    const rect=canvas.getBoundingClientRect();
    place(Math.floor((event.clientX-rect.left)*grid.w/rect.width),Math.floor((event.clientY-rect.top)*grid.h/rect.height));
  };
  canvas.onkeydown=event=>{
    const n=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(event.key);
    if(n>=0)place(cmd.x-grid.x+DIRS[n][0],cmd.y-grid.y+DIRS[n][1]);
    else if(event.key.toLowerCase()==='r')turn(event.shiftKey?-1:1);
    else return;
    event.preventDefault();event.stopPropagation();
  };
  clear.onchange=()=>{memo.clear();renderShelf();selectItem(key);};
  select.onchange=restart;
  roofs.disabled=!stock.some(k=>BUILDINGS[k].shelter);
  items.disabled=!stock.some(k=>BUILDINGS[k].enrich);
  const side=h('div',{class:'pz-right'},h('div',{class:'hp-brush-top'},h('b',null,e.name)),
    select,h('div',{class:'pz-tabs'},roofs,items,more),shelf,detail,
    h('label',{class:'rf-clear'},clear,'Allow clearing under this item'),note,issue,changes);
  const first=h('div',{class:'pz-view rf-view'},pose,stage,positions);
  const footer=h('div',{class:'pz-footer sk-footer'},h('div',null,count,charge),btn('Cancel',close),use);
  restart();toggle(false);
  return [h('div',{class:'pz-body sk-body hp-brush eg-body rf-body'},first,side),footer];
}
