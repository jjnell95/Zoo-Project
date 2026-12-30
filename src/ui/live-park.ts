import type { Speed } from '../core/game.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { clamp } from '../core/grid.ts';
import { mapWork, watchEmergencies, type AlertSite } from '../sim/live-park.ts';
import { gateLimit } from '../sim/admissions.ts';
import { angry } from '../sim/guest-feedback.ts';
import { successful, visitLevel } from '../sim/guest-reach.ts';
import { people } from '../sim/admissions.ts';
import { STEADY_DAYS, FULL_ENOUGH } from '../sim/park-office.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { btn } from './parts.ts';
import { icon, type IconId } from './icons.ts';
import { cash, dayDate, num, plural } from './text.ts';
import { districtMap } from './district-map.ts';
import './live-park.css';

type Layer = 'care' | 'grounds' | 'guests' | 'reach';
type MapPlace = {layer:Layer;selected:number;pause:boolean};
type Point = { x: number; y: number };
const cream = '#fffbe8', amber = '#ffc449', red = '#ff5a3e', blue = '#65eff9', green = '#a7f270';
const labels: Record<Layer, [string, IconId]> = {
  care: ['Animal care', 'paw'], grounds: ['Maintenance', 'wrench'], guests: ['Guests', 'crowd'], reach:['Sightings','eye'],
};
const put = (node: HTMLElement, value: string) => {
  if (node.textContent !== value) node.textContent = value;
};

/** The game clock, autosaves and existing staff continue as usual. Draw
 * the terrain once and update only the selected layer as the zoo runs. */
export function livePark(app: App, close: () => void) {
  const sim = app.sim(), st = sim.state, w = st.world, game = app.game;
  const checkAlerts = watchEmergencies(sim);
  let alert: AlertSite | undefined, layer: Layer = 'care', selected = 0, work = mapWork(sim);
  let version = -1;
  const W = 1040, H = 770, canvas = h('canvas', {width: W, height: H, role: 'img', 'aria-label': 'Live zoo map'});
  // Both layers feed save thumbnails. Keep the tiny moving markers on
  // the CPU so software WebGL doesn't have to paint hundreds of arcs.
  const ctx = canvas.getContext('2d', {willReadFrequently:true})!;
  const terrain = h('canvas',{width:W,height:H,'aria-hidden':'true'});
  const bg = terrain.getContext('2d', {willReadFrequently:true})!;
  const col = (i: number) => i % w.w + .5, row = (i: number) => Math.floor(i / w.w) + .5;
  const at = (i: number) => ({ x: col(i), y: row(i) });
  const points = [st.entrance];
  for (let t = 0; t < w.path.length; t++) if (w.path[t] || sim.d.exhibitAt[t]) points.push(at(t));
  let left = w.w, right = 0, top = w.h, bottom = 0;
  for (const p of points) {
    left = Math.min(left, p.x); right = Math.max(right, p.x);
    top = Math.min(top, p.y); bottom = Math.max(bottom, p.y);
  }
  // Keep a small park readable without magnifying an empty entrance.
  const scale = Math.min(W / Math.max(32, right-left+9), H / Math.max(24, bottom-top+9));
  const origin = (size: number, centre: number, length: number) =>
    length * scale <= size ? (size-length*scale)/2 : clamp(size/2-centre*scale, size-length*scale, 0);
  const x0 = origin(W, (left+right)/2, w.w), y0 = origin(H, (top+bottom)/2, w.h);
  const px = (x: number) => x0 + x * scale, py = (y: number) => y0 + y * scale;

  const date = h('strong'), funds = h('small'), gate = h('strong'), mood = h('small');
  const status = h('strong'), reason = h('span'), news = h('div',{class:'lp-news'},status,reason);
  const focus = h('button',{class:'lp-alert',hidden:true,onclick:()=>{
    if (!alert) return;
    close();
    if (alert.ref) app.show(alert.ref);
    else app.go(alert.x,alert.y);
  }});
  const stop = h('input',{type:'checkbox', 'aria-label': 'Pause for new emergencies'});
  stop.checked = true;
  const pause = h('label',{class:'tick lp-stop',title:'Stop for a new escape, broken fence, critical illness or extreme hunger.'},
    stop,h('i',{'aria-hidden':'true'},icon('check')),h('span',null,'Pause for new emergencies'));
  const pace = h('div',{class:'lp-pace',role:'group','aria-label':'Map speed'});
  const speeds = ([0,1,3,8] as const).map(v=>{
    const b = btn(v ? v+'×' : 'Pause',()=>setSpeed(v),{icon:v===0?'pause':v===1?'play':undefined});
    b.setAttribute('aria-label',v ? 'Play at '+v+'×' : 'Pause');
    pace.append(b);
    return {v,b};
  });
  function setSpeed(speed?: Speed) {
    if (speed===undefined) game.togglePause();
    else game.setSpeed(speed);
    for (const {v,b} of speeds) b.setAttribute('aria-pressed',String(v===game.speed()));
  }

  const key = h('div',{class:'lp-key'});
  const deck = h('div',{class:'lp-layers',role:'group','aria-label':'Live map layers'});
  const layers = (Object.keys(labels) as Layer[]).map(id=>{
    const [title,glyph] = labels[id], number = h('strong'), caption = h('span');
    const button = h('button',{'aria-label':title,onclick:()=>{layer=id;refresh();}},
      icon(glyph),h('span',null,h('b',null,title),number,caption));
    deck.append(button);
    return {id,button,number,caption};
  });
  const picker = h('select',{'aria-label':'Follow an exhibit'});
  const readout = h('div',{class:'lp-readout'}), inspect = btn('Find exhibit',()=>{
    if (!sim.d.byId.exhibit(selected)) return;
    close(); app.show({type:'exhibit',id:selected});
  },{icon:'crosshair'});
  const selection = h('div',{class:'lp-selection'},h('div',null,picker,inspect),readout);
  const board = h('div',{class:'lp-board'},h('div',{class:'lp-chart'},terrain,canvas),key,selection);
  const shortcut = (label:string, glyph:IconId, run:()=>void) =>
    btn(label,run,{icon:glyph});
  const actions = h('div',{class:'lp-actions'},
    shortcut('Park office','chart',()=>app.manageGuests('office')),
    shortcut('Care rounds','paw',()=>app.manageCare(selected || undefined)),
    shortcut('Guest mood','heart',()=>app.manageGuests('mood')),
    shortcut('Guest routes','signpost',()=>app.manageGuests('reach',undefined,layer==='reach'?selected:undefined)),
    shortcut('Cleanliness','trash',()=>app.manageGuests('clean')),
    btn('Save game',()=>app.saveDialog('save'),{icon:'save'}));
  const el = h('div',{class:'lp', 'data-first':'',tabindex:0},
    h('div',{class:'lp-bar'},h('div',null,date,funds),h('div',null,gate,mood),pace),
    h('div',{class:'lp-body'},board,h('div',{class:'lp-controls'},news,focus,deck,pause,actions)));
  let exhibitKey = '';
  function follow() {
    const identity = st.exhibits.map(e=>e.id).join('/');
    if (identity !== exhibitKey) {
      exhibitKey = identity;
      fill(picker,[...st.exhibits].sort((a,b)=>a.name.localeCompare(b.name)).map(e=>h('option',{value:e.id},e.name)));
    }
    if (!sim.d.byId.exhibit(selected)) {
      const urgent = st.animals.find(a=>a.exhibit && a.hunger < 10) ?? work.sick[0];
      selected = urgent?.exhibit || work.dirty[0]?.id || st.exhibits[0]?.id || 0;
    }
    const e = sim.d.byId.exhibit(selected);
    selection.hidden = !e;
    if (!e) return;
    if (picker.value !== String(selected)) picker.value = String(selected);
    const herd = sim.d.animalsIn(selected);
    let low = 100, sick = 0;
    for (const a of herd) { low = Math.min(low, a.hunger); if (a.sick) sick++; }
    if(layer==='reach'&&herd.length){
      put(readout,plural(e.watching?.saw??0,'sighting')+' this month · '+num(e.watchingLast?.saw??0)+' last month');
      return;
    }
    put(readout, herd.length ? plural(herd.length,'animal')+' · Least fed '+Math.round(low)+'% · Dirt '+
      Math.round(e.dirt)+'% · '+num(sick)+' sick' : 'No animals here');
  }
  function dot(p: Point, color: string, radius: number, square=false) {
    const x=px(p.x), y=py(p.y);
    ctx.fillStyle=color;
    ctx.beginPath();
    if (square) ctx.rect(x-radius,y-radius,radius*2,radius*2);
    else ctx.arc(x,y,radius,0,Math.PI*2);
    ctx.fill(); ctx.stroke();
  }
  function ring(p:Point) {
    const x=px(p.x),y=py(p.y);
    ctx.beginPath();ctx.arc(x,y,11.5,0,Math.PI*2);
    ctx.lineWidth=5;ctx.strokeStyle='#361c16';ctx.stroke();
    ctx.lineWidth=3;ctx.strokeStyle=red;ctx.stroke();
    ctx.fillStyle=cream;ctx.fillRect(x-7,y-2,14,4);ctx.fillRect(x-2,y-7,4,14);
  }
  const occupied=()=>st.exhibits.filter(e=>e.tiles.length&&sim.d.animalsIn(e.id).length);
  const activeColors={empty:amber,seen:green,busy:blue,limited:'#aeb9b2',cut:red};
  function draw() {
    const g=ctx;
    if (version!==sim.d.versions.barriers) {
      bg.fillStyle='#184535';bg.fillRect(0,0,W,H);
      bg.drawImage(districtMap(sim),x0,y0,w.w*scale,w.h*scale);
      bg.fillStyle='rgba(14,38,24,.31)';bg.fillRect(0,0,W,H);
      version=sim.d.versions.barriers;
    }
    g.clearRect(0,0,W,H);
    g.strokeStyle='#0a302a';g.lineWidth=2;
    if (layer==='care') {
      for (const e of work.dirty) {
        g.fillStyle='#ec8b25a6';
        for (const t of e.tiles) g.fillRect(px(col(t)-.5),py(row(t)-.5),scale+.35,scale+.35);
      }
      for (const p of work.crew) dot(p,p.role==='vet'?blue:green,p.role==='vet'?5.8:4.6,p.role==='vet');
      for (const a of work.sick) ring(a);
    } else if (layer==='grounds') {
      for (const p of work.maintenance) dot(p,green,5);
      for (const p of work.repairs) dot(p.at,blue,4,true);
      for (const p of work.spills) dot(at(p),amber,7);
      for (const p of work.full) dot(at(p),red,7,true);
      for (const p of work.gaps) ring(p);
    } else if (layer==='reach') {
      const exhibits=occupied();
      const mean=exhibits.reduce((sum,e)=>sum+successful(e),0)/Math.max(1,exhibits.length);
      for(const e of exhibits){
        g.fillStyle=activeColors[visitLevel(e,successful(e),mean)];
        for(const t of e.tiles)g.fillRect(Math.floor(px(col(t)-.5)),Math.floor(py(row(t)-.5)),Math.ceil(scale+.15),Math.ceil(scale+.15));
      }
    } else {
      g.lineWidth=1;
      for (const p of st.guests) if ((!p.journey || p.journey.car<0)&&!angry(p)) dot(p,p.mood>=70?cream:amber,3);
      for (const p of st.guests) if ((!p.journey || p.journey.car<0)&&angry(p)) dot(p,red,5);
    }
    const e=sim.d.byId.exhibit(selected);
    if (e) {
      let x=0,y=0;for (const t of e.tiles){x+=col(t);y+=row(t);}
      if(e.tiles.length){
        g.beginPath();g.arc(px(x/e.tiles.length),py(y/e.tiles.length),15,0,Math.PI*2);
        g.strokeStyle='#14372c';g.lineWidth=6;g.stroke();
        g.strokeStyle=cream;g.lineWidth=3;g.stroke();
      }
    }
    if (alert) {
      dot(alert,red,12,true);
      const x=px(alert.x),y=py(alert.y);
      g.fillStyle=cream;g.fillRect(x-2.5,y-9,5,11);g.fillRect(x-2.5,y+4,5,4);
    }
  }
  let shown: Layer|undefined, urgent = false;
  function refresh() {
    work = mapWork(sim);
    const {check:d} = work, plan=st.growth, limit=gateLimit(st);
    const hold=d.holds[0], done=plan && plan.target<=plan.limit;
    put(date,dayDate(st,st.tick));put(funds,st.freeBuild?'Unlimited funds':cash(st.money));
    put(gate,num(d.here)+' guests');put(mood,(d.mood===null?'No rating':'Mood '+d.mood+'/100')+' · '+num(st.staff.length)+' staff');
    put(status,plan?'Gate '+num(plan.limit)+' of '+num(plan.target):limit?'Gate limit '+num(limit):'No guest limit');
    put(reason, hold?.reason ?? (done?'Target limit set. Guests arrive as demand allows.':
      plan?num(plan.steady)+' of '+STEADY_DAYS+' steady days · '+(d.here>=Math.ceil(plan.limit*FULL_ENOUGH)?'Room to grow':'Waiting for more guests'):
      'Set a growth target in Park office.'));
    news.classList.toggle('hold',!!hold);
    focus.hidden = !alert;
    if (alert) put(focus,alert.text+' Show in zoo');
    for (const {id,button,number,caption} of layers) {
      button.setAttribute('aria-pressed',String(id===layer));
      if (id==='care') {
        put(number,d.sick+' sick · '+plural(d.dirty,'dirty exhibit'));
        put(caption,d.feeding+' feeding · '+d.cleaning+' cleaning · '+d.treating+' treating');
      } else if (id==='grounds') {
        put(number,plural(d.litter,'littered tile')+' · '+plural(d.repairs,'panel')+' on rounds');
        put(caption,d.tidying+' cleaning · '+d.mending+' repairing · '+plural(d.full,'full can'));
      } else if(id==='guests'){
        let upset=0,waiting=0;
        for(const g of st.guests){
          if(angry(g))upset+=people(g);
          if(g.journey?.car===-1)waiting+=people(g);
        }
        put(number,plural(st.guests.length,'group')+' · '+num(upset)+' angry guests');
        put(caption,d.closed?'Entrance closed':num(waiting)+' waiting for transit');
      } else {
        const rows=occupied();
        put(number,rows.filter(e=>successful(e)).length+' / '+rows.length+' exhibits seen');
        put(caption,'This month and last · Maps '+(st.explorerMaps??'off'));
      }
    }
    if (shown!==layer || urgent!==!!alert) {
      urgent=!!alert;
      shown=layer;
      const entry=(label:string,color:string,shape='')=>h('span',null,h('i',{style:'background:'+color,class:shape}),label);
      fill(key,layer==='care'?[entry('Care staff',green),entry('Vets',blue,'box'),entry('Dirty',amber,'box'),entry('Sick',red,'cross')]:
        layer==='grounds'?[entry('Crew',green),entry('Repairs',blue,'box'),entry('Litter',amber),entry('Full can',red,'box')]:
        layer==='reach'?[entry('No sightings',amber,'box'),entry('Seen',green,'box'),entry('Busy',blue,'box'),entry('Limited',activeColors.limited,'box')]:
          [entry('Happy',cream),entry('Mixed',amber),entry('Angry',red),h('span',null,'Groups on foot')],
        urgent && entry('Urgent',red,'urgent'));
      canvas.setAttribute('aria-label',labels[layer][0]+'. Select an exhibit on the map or in the list below.');
    }
    follow();draw();
    for (const {v,b} of speeds)b.setAttribute('aria-pressed',String(v===game.speed()));
  }
  picker.onchange=()=>{selected=Number(picker.value);follow();draw();};
  canvas.onclick=e=>{
    const box=canvas.getBoundingClientRect();
    const x=Math.floor(((e.clientX-box.left)*W/box.width-x0)/scale),y=Math.floor(((e.clientY-box.top)*H/box.height-y0)/scale);
    if (x<0||y<0||x>=w.w||y>=w.h) return;
    const id=sim.d.exhibitAt[y*w.w+x];
    if (id) {selected=id;follow();draw();}
  };
  el.onkeydown=e=>{
    if (e.target===picker) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code==='Space' && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement)) {
      e.preventDefault(); if(!e.repeat)setSpeed();
    } else if (e.code==='Digit1'||e.code==='Digit2'||e.code==='Digit3') {
      e.preventDefault();setSpeed(e.code==='Digit1'?1:e.code==='Digit2'?3:8);
    }
  };
  alert=checkAlerts().active[0];
  refresh();
  let tick=st.tick, elapsed=0;
  // A save made on the map should not force an expensive 3D render.
  function thumbnail() {
    const pic = h('canvas',{width:240,height:150});
    const g = pic.getContext('2d')!;
    g.fillStyle='#14382e'; g.fillRect(0,0,240,150);
    const wide = 150*W/H;
    for (const sheet of [terrain,canvas]) g.drawImage(sheet,(240-wide)/2,0,wide,150);
    return pic.toDataURL('image/jpeg',.84);
  }
  // Reports share this map. A player who follows a link into 3D and
  // returns by the report chip should also get their original place.
  function place(): MapPlace {return {layer,selected,pause:stop.checked};}
  function resume(where?:MapPlace){
    if(where){layer=where.layer;selected=where.selected;stop.checked=where.pause;}
    // A report can change a job or the gate while the clock is paused.
    version=-1;
    refresh();
  }
  return {el,close,thumbnail,place,resume,frame(dt:number) {
    elapsed+=dt;
    if (tick===st.tick || (elapsed<.16 && st.tick-tick<TICKS_PER_DAY)) return;
    tick=st.tick;elapsed=0;
    const {fresh,active}=checkAlerts();
    if(fresh && stop.checked) setSpeed(0);
    alert=fresh ?? active.find(q=>q.key===alert?.key) ?? active[0];
    refresh();
  }};
}
