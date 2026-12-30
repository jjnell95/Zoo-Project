// Build a working facility or give an existing one a new exterior.
import type { App } from './app.ts';
import { modelTable } from './model-table.ts';
import { facadeArt } from './facade-art.ts';
import type { BuildingId, Coat, Facade, PaintId } from '../core/types.ts';
import { canDesign, isFacade, ROOFS, WALLS, SHADES, TOPS, SIGN_LIMIT, STYLES, WORKSHOP } from '../content/architecture.ts';
import { cleanText } from '../core/text.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { PAINTS, PAINT_IDS, isCoat, coatOf } from '../content/paints.ts';
import { buildingTab } from './catalogue.ts';
import { h, fill } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { money } from './text.ts';
import { icon } from './icons.ts';

type Pattern = { name: string; paint: Coat; facade: Facade };
const KEY = 'mm-workshop', MAX = 16;
export function workshopStyles(): Pattern[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.slice(0,MAX).filter(p=>p && typeof p.name==='string' && p.name.length<=32 && isFacade(p.facade) && isCoat(p.paint)) : [];
  } catch { return []; }
}

export function workshop(app: App, close: () => void, start?: BuildingId, edit?: number) {
  const sim = app.sim(), gate = sim.state.buildings.find(b=>b.def==='entrance'), existing = edit && sim.d.byId.building(edit) || undefined;
  const tool = app.tools.tool, hand = tool?.kind==='building' && canDesign(tool.id) ? tool.id : undefined;
  let id = existing?.def ?? start ?? hand ?? 'gift_shop';
  if (!canDesign(id) || !sim.unlocked(BUILDINGS[id])) id='snack_kiosk';
  const target = () => existing ?? (id==='entrance' ? gate : undefined);
  const copy = target() ?? (hand===id ? {facade:app.tools.opts.facade,paint:app.tools.opts.finish} : undefined);
  const first = STYLES[0], saved = workshopStyles();
  let f: Facade | undefined = { ...(copy?.facade ?? first.facade) };
  let paint: Coat = [...(copy?.paint ?? (copy?.facade ? [null,null] : first.paint))];
  let angle = .14;
  const facility=h('select',{'aria-label':'Facility',disabled:!!existing},
    WORKSHOP.map(def=>h('option',{value:def,disabled:!sim.unlocked(BUILDINGS[def])}, BUILDINGS[def].name, !sim.unlocked(BUILDINGS[def]) ? ' · Locked' : '')));
  const title = h('input',{type:'text',maxlength:SIGN_LIMIT,'aria-label':'Sign lettering',autocomplete:'off'});
  const board=h('img',{draggable:'false',alt:''}), details=h('span'), cost=h('b'), feedback=h('span',{role:'status'});
  const chosen=h('div',{class:'kit-styles',role:'group','aria-label':'Starting styles'});
  const refreshers: (()=>void)[] = [];
  const commit=btn('Place building',()=>{
    const b=target();
    if (b) {
      if (!app.run({type:'renovate',building:b.id,coat:paint,facade:f??null},'place').ok) return;
      close(); app.dock(null); app.show({type:'building',id:b.id},10.2);
      app.toast(BUILDINGS[id].name+' remodeled.','good');
    } else {
      close();
      app.select(null);
      app.dock(buildingTab(BUILDINGS[id]),'u:'+id);
      app.tools.setOpts({finish:paint,facade:f});
      app.toast('Place the front door beside a path. Press R to turn.','info');
    }
  },{kind:'main',icon:'house',cls:'kit-apply'});
  const draw=()=>table.draw();
  function refresh() {
    facility.value=id;
    title.disabled=!f; title.placeholder=id==='entrance'?sim.state.zooName:BUILDINGS[id].name;
    if(document.activeElement!==title) title.value=f?.sign??'';
    const b=target(), d=BUILDINGS[id];
    details.textContent=d.w+' × '+d.d+' tiles'+(d.capacity?' · Capacity '+d.capacity:'');
    cost.textContent=b?'Free remodel':money(d.cost);
    commit.querySelector('span')!.textContent=b?'Apply changes':'Place building';
    commit.disabled=!!b && !sim.preview({type:'renovate',building:b.id,coat:paint,facade:f??null}).ok;
    for(const update of refreshers) update();
    draw();
  }
  function change(next: Partial<Facade>) {
    f={...(f??first.facade),...next};
    app.sfx('click'); refresh();
  }
  function option<K extends 'walls'|'roof'|'shade'|'top'>(name:string,key:K,choices:Record<string,string>) {
    const select=h('select',{'aria-label':name}, Object.entries(choices).map(([value,label])=>h('option',{value},label)));
    select.onchange=()=>change({[key]:select.value});
    refreshers.push(()=>{select.value=f?.[key]??'';});
    return h('label',null,h('span',null,name),select);
  }
  function toggle(name:string,key:'flowers'|'lights') {
    const box=h('input',{type:'checkbox'});
    box.onchange=()=>change({[key]:box.checked});
    refreshers.push(()=>{box.checked=!!f?.[key];});
    return h('label',null,box,name);
  }
  function swatches(i:0|1,name:string) {
    const colors:[PaintId|null,...PaintId[]]=[null,...PAINT_IDS];
    const current=h('small');
    refreshers.push(()=>{
      const c=paint[i];
      current.textContent=c==='own'?'Original':c?PAINTS[c].name:'Zoo colors';
    });
    return h('div',{class:'kit-colors',role:'group','aria-label':name},
      h('div',null,name,current),h('div',null,colors.map(value=>{
        const label=value?PAINTS[value].name:'Zoo colors';
        const el=h('button',{title:label,'aria-label':label,onclick:()=>{
          paint[i]=value; app.sfx('click'); refresh();
        }},value?null:icon('brush'));
        if(value) el.style.backgroundColor=PAINTS[value].hex;
        refreshers.push(()=>el.setAttribute('aria-pressed',String(paint[i]===value)));
        return el;
      })));
  }
  function tile(p:Pattern) {
    const inks=coatOf(sim.state,{def:id,paint:p.paint});
    const dot=facadeArt(p.facade,inks[0]?PAINTS[inks[0]].hex:'#215849',inks[1]?PAINTS[inks[1]].hex:'#f7d275');
    const t=btn([dot,p.name],()=>{
      f={...p.facade,sign:f?.sign??''}; paint=[...p.paint]; app.sfx('click'); refresh();
    },{cls:'kit-pattern'});
    refreshers.push(()=>t.setAttribute('aria-pressed',String(!!f && sameStyle(p,f,paint))));
    return t;
  }
  function sameStyle(p:Pattern,q:Facade,coat:Coat) {
    return p.paint[0]===coat[0] && p.paint[1]===coat[1] && (Object.keys(q) as (keyof Facade)[]).every(k=>k==='sign'||p.facade[k]===q[k]);
  }
  chosen.append(...STYLES.map(tile));
  const use=btn('District palettes',()=>{
    const matching=f&&[...saved,...STYLES].find(p=>sameStyle(p,f!,paint));
    const style=f?{name:matching?.name??'Workshop design',facade:{...f,sign:''},paint}:undefined;
    close();app.districts({building:target()?.id,style});
  },{icon:'brush',title:'Preview this design on a group of buildings, paths and furniture'});
  const park=h('select',{'aria-label':'District style'},h('option',{value:''},'Apply a district style'),
    sim.state.districts?.map(d=>h('option',{value:d.id},d.name)));
  park.onchange=()=>{
    const d=sim.state.districts?.find(d=>d.id===Number(park.value));
    if(d){f={...d.style.facade,sign:f?.sign??''};paint=[...d.style.paint];refresh();}
    park.value='';
  };
  const library=h('select',{'aria-label':'My styles'}), name=h('input',{type:'text',maxlength:32,placeholder:'Style name','aria-label':'Style name'});
  function list(index=-1) {
    fill(library,h('option',{value:'-1'},'My styles ('+saved.length+')'),saved.map((p,i)=>h('option',{value:String(i)},p.name)));
    library.value=String(index);
  }
  function store(next: Pattern[],index:number,message:string) {
    try { localStorage.setItem(KEY,JSON.stringify(next)); } catch { feedback.textContent='Browser storage is unavailable.'; return; }
    saved.splice(0,saved.length,...next); list(index);
    feedback.textContent=message; app.sfx('good'); refresh();
  }
  const save=btn('Save style',()=>{
    const text=cleanText(name.value,32);
    if(!text || !f) { name.focus(); feedback.textContent='Choose a style and enter its name.'; return; }
    if(saved.some(s=>s.name.toLowerCase()===text.toLowerCase())) { feedback.textContent='Pick a different style name.'; return; }
    if(saved.length>=MAX){feedback.textContent='Remove a style to make room.';return;}
    store([...saved,{name:text,facade:{...f,sign:''},paint:[...paint]}],saved.length,'Saved in this browser.');
  },{icon:'save'});
  const remove=iconBtn('trash','Remove saved style',async()=>{
    const i=Number(library.value), p=saved[i];
    if(p && await app.ask({title:'Remove '+p.name+'?',body:'Buildings you already placed keep their design.',yes:'Remove',danger:true}))
      store(saved.filter(s=>s!==p),-1,'Style removed.');
  });
  refreshers.push(()=>{remove.disabled=Number(library.value)<0;save.disabled=!f;});
  library.onchange=()=>{
    const p=saved[Number(library.value)];
    if(p){f={...p.facade,sign:f?.sign??''};paint=[...p.paint];name.value='';}
    feedback.textContent='';refresh();
  };
  list();
  facility.onchange=()=>{id=facility.value as BuildingId;app.sfx('click');refresh();};
  title.oninput=()=>{ if(f) f.sign=cleanText(title.value,SIGN_LIMIT); refresh(); };
  title.onblur=()=>{title.value=f?.sign??'';};
  const turn=(q:number)=>{angle+=q;draw();};
  let last=0;
  board.onpointerdown=e=>{board.setPointerCapture(e.pointerId);last=e.clientX;};
  board.onpointermove=e=>{if(board.hasPointerCapture(e.pointerId)&&Math.abs(e.clientX-last)>=6){turn((e.clientX-last)*.014); last=e.clientX;}};
  const shelfUI=h('details',{class:'kit-shelf'},h('summary',null,'My styles'),h('div',null,library,remove),h('div',null,name,save),feedback);
  const table=modelTable(board,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Turn preview left',()=>turn(-Math.PI/4)),
    h('span',null,'Drag to turn'),iconBtn('turnRight','Turn preview right',()=>turn(Math.PI/4))),
    (light,large)=>{
      board.alt=(f?.sign || BUILDINGS[id].name)+' preview';
      return app.game.view.workshop({def:id,facade:f,paint},angle,large?960:560,light);
    });
  const kit=h('div',{class:'kit-body'},
    h('div',{class:'kit-leaf'},
      h('label',{class:'kit-field'},'Facility',facility),
      table.el,
      h('label',{class:'kit-field'},'Sign',title),
      shelfUI,sim.state.districts?.length?park:null,use),
    h('div',{class:'kit-opts'},h('div',{class:'kit-subhead'},h('b',null,'Starting styles'),
      btn('Original model',()=>{f=undefined;paint=[null,null];refresh();},{icon:'undo',kind:'quiet'})),
      chosen,
      h('div',{class:'kit-parts'},option('Roof','roof',ROOFS),option('Walls','walls',WALLS),
        option('Awning','shade',SHADES),option('Roof detail','top',TOPS)),
      h('div',{class:'kit-add'},toggle('Flower boxes','flowers'),toggle('Lanterns','lights')),
      swatches(0,'Roof color'), swatches(1,'Trim color')));
  refresh();
  return [kit,h('div',{class:'kit-go'},h('div',null,cost,details),commit)];
}
