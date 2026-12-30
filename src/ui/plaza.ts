import type { App } from './app.ts';
import { sampleField } from './samples.ts';
import { edgeArt } from './builder-art.ts';
import { facadeArt } from './facade-art.ts';
import { PAINTS, coatOf } from '../content/paints.ts';
import { icon } from './icons.ts';
import { modelTable } from './model-table.ts';
import type { Rot, Sim } from '../core/types.ts';
import { tx, ty } from '../core/grid.ts';
import { cleanText } from '../core/text.ts';
import { BUILDINGS, PATHS, PROPS, EDGINGS, EDGING_IDS, PATH_IDS } from '../content/index.ts';
import { SIGN_LIMIT, STYLES } from '../content/architecture.ts';
import { printCost, printUpkeep } from '../sim/blueprint.ts';
import { ARCHES, BLOOMS, CENTERS, SHOPS, TREES, newPlaza,newWaterside, plazaPrint, stationPlaza, type PlazaPlan } from '../sim/plaza.ts';
import { h, fill, type Child } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { money, plural } from './text.ts';
import { keepPrint } from './blueprints.ts';
import { printLock } from './print-items.ts';
import { RESEARCH } from '../content/research.ts';
import { workshopStyles } from './workshop.ts';

const drafts=new WeakMap<Sim,PlazaPlan>(),waters=new WeakMap<Sim,PlazaPlan>();
const chosen=new WeakSet<Sim>();
let serial=0;

export function plaza(app:App,close:()=>void,station?:number){
  const sim=app.sim(), world=sim.state.world;
  const square=drafts.get(sim)??newPlaza(sim),water=waters.get(sim)??newWaterside(sim);
  drafts.set(sim,square);waters.set(sim,water);
  let p=station===undefined&&chosen.has(sim)?water:square;
  if(station!==undefined) p.center='station';
  const palette=h('input',{type:'checkbox'});
  const paletteChoice=h('label',{class:'pz-palette'},palette,'Review district links after placement');
  const district=btn('District palettes',()=>{close();app.districts();},{icon:'brush',title:'Manage districts already built in this park'});
  const sites=(sim.state.transport??[]).flatMap(line=>line.stops.map(s=>({tile:s.tile,name:line.name+' · '+s.name})));
  let site=station, saved=false, drawing=plazaPrint(p);
  const field=(name:string,...kids:Child[])=>h('label',null,h('span',null,name),...kids);
  const art=h('img',{alt:'Plaza model',draggable:'false'});
  const info=h('b'), bill=h('span'), hint=h('div',{class:'pz-hint',role:'status'}), dim=h('span');
  const notice=h('span',{class:'pz-notice',role:'status'});
  const place=btn('Place plaza',()=>{
    if(site!==undefined){
      const cmd=stationPlaza(sim,drawing,site);
      if(!app.run(cmd,'place').ok) return;
      const x=tx(world,site)+.5,y=ty(world,site)+.5;
      close();app.dock(null);app.tools.set(null);
      app.game.view.focus(x,y,p.side*1.65);
      app.toast('Plaza built around the station.','good');
      return;
    }
    close();app.dock('blueprints');
    app.tools.take({id:'hp'+(++serial),print:drawing,edits:sim.edits,...(palette.checked&&p.style?{palette:p.style}:{})});
    app.toast('Choose a site for the plaza. Rotate with R and mirror with F.','info');
  },{kind:'main',icon:'check'});
  const save=btn('Save blueprint',()=>{
    const result=keepPrint(drawing,drawing.name);
    if(typeof result==='string'){notice.textContent=result;app.sfx('deny');return;}
    saved=true; save.disabled=true; notice.textContent='Saved in Blueprints';app.sfx('good');
  },{icon:'save'});
  const title=h('input',{type:'text',value:p.name,maxlength:32,'aria-label':'Plaza name',autocomplete:'off',placeholder:'Plaza name'});
  title.oninput=()=>{p.name=cleanText(title.value,32);update(false);};
  title.onblur=()=>{title.value=drawing.name;};
  const where=h('select',{'aria-label':'Build site'},h('option',{value:''},'Choose a site on the map'),
    sites.map(s=>h('option',{value:s.tile},s.name)));
  where.value=site===undefined?'':String(site);
  where.onchange=()=>{
    site=where.value===''?undefined:Number(where.value);
    if(site!==undefined && p.center!=='station'){p.center='station';render();}
    update();
  };
  const turn=(d:number)=>{p.turn=((4+p.turn+d)%4) as Rot;update();};
  let start=0;
  art.onpointerdown=e=>{art.setPointerCapture(e.pointerId);start=e.clientX;};
  art.onpointermove=e=>{if(art.hasPointerCapture(e.pointerId)&&Math.abs(e.clientX-start)>48){
    turn(e.clientX>start?1:-1);start=e.clientX;
  }};
  const mirror=iconBtn('flip','Mirror plaza',()=>{p.flip=!p.flip;update();});
  function update(redraw=true){
    if(saved){saved=false;save.disabled=false;}
    notice.textContent='';
    drawing=plazaPrint(p);
    if(redraw)table.draw();
    dim.textContent=drawing.w+' × '+drawing.h+' tiles';
    if(sites.length)where.hidden=!!p.waterside;
    paletteChoice.hidden=site!==undefined||!p.style;
    mirror.setAttribute('aria-pressed',String(p.flip));
    const price=site===undefined?undefined:sim.preview(stationPlaza(sim,drawing,site));
    const cost=price?.ok?price.cost:printCost(drawing);
    info.textContent=sim.state.freeBuild?'Unlimited funds':(price?.ok?'Build for ':'Up to ')+money(cost);
    bill.textContent=sim.state.freeBuild?plural(drawing.path.filter(Boolean).length,'path tile')+' · '+plural(drawing.plants.length,'plant'):money(printUpkeep(drawing))+' upkeep per month';
    const locked=printLock(sim,drawing,id=>RESEARCH.find(d=>d.id===id)?.name??id);
    place.disabled=!!locked||!!price&&!price.ok;
    place.querySelector('span')!.textContent=site===undefined?'Place plaza':'Build at stop';
    hint.classList.toggle('warn',place.disabled);
    hint.textContent=locked?locked:p.waterside?'Face the glazed rail and screened hide toward wildlife. Connect the stone walk or the side paths.':price?(price.ok?'Fits this station. The line stays open.':price.reason??'Try another size or site.')
      :p.center==='station'?'The center is clear for a stop. Add the line in Transport.':'Connect any of the four entrances to your paths.';
  }

  function pick<T extends string|number|null>(label:string,items:readonly T[],value:T,name:(v:T)=>string,set:(v:T)=>void,picture?:(v:T)=>Child){
    const select=h('select',{'aria-label':label},items.map(v=>h('option',{value:v===null?'':String(v)},name(v))));
    select.value=value===null?'':String(value);
    select.onchange=()=>{set(items[select.selectedIndex]);app.sfx('click');update();};
    return picture?sampleField(label,select,items,picture):field(label,select);
  }
  const check=(label:string,k:'bench'|'drink'|'lamps'|'bin')=>{
    const el=h('input',{type:'checkbox'});el.checked=p[k];
    el.onchange=()=>{p[k]=el.checked;update();};
    return h('label',null,el,label);
  };
  const controls=h('div',{class:'pz-controls'});
  let tab=0;
  const pages=['Layout','Shops','Garden'].map((label,i)=>btn(label,()=>{tab=i;render();app.sfx('click');}));
  const styles=[...workshopStyles(),...STYLES,...(sim.state.districts??[]).map(d=>({...d.style,name:d.name+' · District'}))];
  const shapes=['Garden square','Waterside terrace'].map((name,i)=>btn(name,()=>{
    p=i?water:square;tab=0;site=undefined;where.value='';title.value=p.name;
    if(i)chosen.add(sim);else chosen.delete(sim);
    render();update();
  },{cls:'pz-template'}));
  const roads=PATH_IDS.filter(id=>sim.unlocked(PATHS[id]));
  const grid=(...kids:Child[])=>h('div',{class:'pz-choices'},...kids);
  function render(){
    shapes.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===Number(!!p.waterside))));
    pages.forEach((el,i)=>{el.hidden=!!p.waterside;el.setAttribute('aria-pressed',String(i===tab));});
    if(p.waterside){
      const colors=p.style,select=[...styles];
      if(colors&&!select.some(s=>s.name===colors.name))select.unshift(colors);
      const sign=(i:number,title:string)=>{
        const input=h('input',{type:'text',value:p.signs[i],maxlength:SIGN_LIMIT,autocomplete:'off','aria-label':title});
        input.oninput=()=>{p.signs[i]=cleanText(input.value,SIGN_LIMIT);update(false);};
        input.onblur=()=>{input.value=p.signs[i];update();};
        return field(title,input);
      };
      const picks=(k:'base'|'inlay',title:string)=>{
        const value=p[k]!,list=roads.includes(value)?roads:[value,...roads];
        return pick(title,list,value,id=>PATHS[id].name,id=>p[k]=id,id=>app.portrait('path',id));
      };
      fill(controls,h('div',{class:'pz-overlook'},h('b',null,'Dining with a view'),
        h('small',null,'Four covered tables, a wildlife hide, café, washrooms and a quiet garden. Rotate or mirror the whole court.')),
        pick('Building style',select.map((_,i)=>i),select.findIndex(s=>s.name===colors?.name),
          i=>select[i].name,i=>{p.style=select[i];}),
        grid(picks('base','Paving'),picks('inlay','Pier and inlays'),sign(0,'Café sign'),sign(1,'Washroom sign')),
        h('div',{class:'pz-furniture'},check('Benches','bench'),check('Trash cans','bin'),
          check('Lamp posts','lamps'),check('Drinking fountain','drink')));
    }else if(tab===0){
      fill(controls,grid(
        pick('Size',[9,11,13,15] as const,p.side,n=>n+' × '+n,n=>p.side=n),
        pick('Entrances',[1,3] as const,p.avenue,n=>plural(n,'tile')+' wide',n=>p.avenue=n)),
        pick('Centerpiece',CENTERS.filter(id=>id==='open'||id==='station'||id==='garden'||sim.unlocked(BUILDINGS[id])),p.center,
          id=>id==='open'?'Open square':id==='station'?'Station court':id==='garden'?'Tree garden':BUILDINGS[id].name,id=>{
            p.center=id;if(id!=='station'){site=undefined;where.value='';}
          },id=>id==='open'?app.portrait('path',p.base):id==='station'?icon('train'):id==='garden'?app.portrait('prop',p.tree??'oak'):app.portrait('building',id)),
        grid(pick('Paving',roads,p.base,id=>PATHS[id].name,id=>p.base=id,id=>app.portrait('path',id)),
          pick('Accent tiles',[null,...roads],p.inlay,id=>id?PATHS[id].name:'None',id=>p.inlay=id,id=>id?app.portrait('path',id):icon('minus'))),
        pick('Path border',[null,...EDGING_IDS],p.trim,id=>id?EDGINGS[id].name+' · '+EDGINGS[id].hint:'None',id=>p.trim=id,id=>edgeArt(id??'none')));
    } else if(tab===1) {
      const current=p.style, saved=styles.find(v=>v.name===current?.name);
      if(current&&!saved) styles.unshift(current);
      const choices=SHOPS.filter(id=>sim.unlocked(BUILDINGS[id]));
      const lots=p.shops.map((id,i)=>{
        const slot=['Back left','Back right','Front left','Front right'][i];
        const sign=h('input',{type:'text',value:p.signs[i],maxlength:SIGN_LIMIT,'aria-label':slot+' sign',
          placeholder:'Sign lettering',disabled:!id||!p.style,autocomplete:'off'});
        sign.oninput=()=>{p.signs[i]=cleanText(sign.value,SIGN_LIMIT);update(false);};
        sign.onblur=()=>{sign.value=p.signs[i];};
        return h('div',{class:'pz-lot'},pick(slot,[null,...choices],id,
          d=>d?BUILDINGS[d].name:'No shop',d=>{p.shops[i]=d;sign.disabled=!d||!p.style;},d=>d?app.portrait('building',d):icon('minus')),sign);
      });
      fill(controls,pick('Building style',[null,...styles.map((_,i)=>i)],current?styles.findIndex(v=>v.name===current.name):null,
        n=>n===null?'Original buildings':styles[n].name,n=>{p.style=n===null?null:styles[n];render();},
        n=>{
          if(n===null)return icon('house');
          const [roof,trim]=coatOf(sim.state,{def:p.shops.find(id=>!!id)??'snack_kiosk',paint:styles[n].paint});
          return facadeArt(styles[n].facade,roof?PAINTS[roof].hex:'#215849',trim?PAINTS[trim].hex:'#f7d275');
        }),
        grid(lots), h('small',null,'Styles you save in the Workshop appear here. You can change any building after placing it.'));
    } else {
      fill(controls,grid(
        pick('Trees',[null,...TREES.filter(id=>sim.unlocked(PROPS[id]))],p.tree,id=>id?PROPS[id].name:'None',id=>p.tree=id,id=>id?app.portrait('prop',id):icon('minus')),
        pick('Flower beds',[null,...BLOOMS.filter(id=>sim.unlocked(PROPS[id]))],p.flowers,id=>id?PROPS[id].name:'None',id=>p.flowers=id,id=>id?app.portrait('prop',id):icon('minus'))),
        pick('Entrance feature',[null,...ARCHES.filter(id=>sim.unlocked(BUILDINGS[id]))],p.arch,id=>id?BUILDINGS[id].name:'None',id=>p.arch=id,id=>id?app.portrait('building',id):icon('minus')),
        h('div',{class:'pz-furniture'},check('Benches','bench'),check('Trash cans','bin'),
          check('Lamp posts','lamps'),check('Drinking fountain','drink')));
    }
  }
  const table=modelTable(art,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Rotate plaza left',()=>turn(-1)),dim,mirror,iconBtn('turnRight','Rotate plaza right',()=>turn(1))),
    (light,large)=>app.game.view.design(drawing,large?960:600,site,false,light));
  const view=h('div',{class:'pz-view'},title,table.el,sites.length?where:null,paletteChoice,district);
  const body=h('div',{class:'pz-body'},view,
    h('div',{class:'pz-right'},station===undefined?h('div',{class:'pz-tabs',role:'group','aria-label':'Plaza layouts'},shapes):null,h('div',{class:'pz-tabs',role:'group','aria-label':'Plaza options'},pages),controls,hint));
  render();update();
  return [body,h('div',{class:'pz-footer'},h('div',null,info,bill),notice,save,place)];
}
