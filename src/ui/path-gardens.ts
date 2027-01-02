import type { App } from './app.ts';
import { walks } from '../core/garden-walk.ts';
import type { Density } from '../core/plant-mix.ts';
import { tx, ty } from '../core/grid.ts';
import { PROPS } from '../content/props.ts';
import { entranceTile, plantedPaths } from '../sim/paths.ts';
import { firstGarden, gardenPaths, pathGarden, pathMix, pathStyles } from '../sim/path-gardens.ts';
import { fill, h } from './dom.ts';
import { btn } from './parts.ts';
import { icon } from './icons.ts';
import { guestMap } from './guest-map.ts';
import { money, num, plural } from './text.ts';
import './path-gardens.css';

const shades={beds:'#ff9ec7',canopy:'#b2ec78',lights:'#ffbb46',shore:'#66edff'};
const ranges=[8,22,Infinity] as const;

export function pathGardens(app:App,close:()=>void){
  const s=app.sim(),w=s.state.world,gate=entranceTile(s),all=gardenPaths(s);
  const opt={...(app.tools.opts.pathGarden??firstGarden)};
  const goal=s.scenario.goals.find(g=>g.kind==='planted_paths');
  let focus=gate,span=1;
  const description=h('p',{class:'pg-instruction'},'Pick a path on the map to move the garden.');
  const map=guestMap(s,{paths:all},tile=>{
    if(!all.includes(tile)){
      description.textContent='Choose a path connected to the front gate.';
      return;
    }
    focus=tile;
    if(span===2)span=0;
    draw();
  });
  const themes=h('div',{class:'pg-themes',role:'group','aria-label':'Garden style'});
  const names={sakura:'Cherry and phlox',brook:'Hostas and lilies',gold:'Katsura and maple',pine:'Pines and grasses',
    moon:'Glowing crystals',fossil:'Ferns and fossils',orchid:'Palms and ginger',lagoon:'Tropical flowers'};
  const buttons=pathStyles.map(style=>{
    const g=walks[style];
    const b=h('button',{type:'button','aria-label':g.name,onclick:()=>{opt.style=style;draw();}},
      h('div',{class:'pg-grove'},[g.small,g.tree,g.middle,g.carpet].map(id=>app.portrait('prop',id))),
      h('span',null,h('b',null,g.name),h('small',null,names[style])));
    themes.append(b);
    return {style,b};
  });
  const sizes=['8 steps','22 steps','All paths'].map((name,i)=>btn(name,()=>{span=i;draw(true);}));
  const densities=(['light','natural','lush'] as Density[]).map(key=>btn(
    {light:'Light',natural:'Natural',lush:'Lush'}[key],()=>{opt.density=key;draw();}));
  function check(key:'low'|'lanterns',label:string){
    const input=h('input',{type:'checkbox',checked:opt[key]});
    input.onchange=()=>{opt[key]=input.checked;draw();};
    return {input,el:h('label',{class:'tick'},input,h('i',{'aria-hidden':'true'},icon('check')),label)};
  }
  const low=check('low','Only low flowers'),lights=check('lanterns','Stone lanterns');
  const back=btn('Gate',()=>{focus=gate;span=0;draw(true);},{icon:'signpost'});
  const count=h('div',{class:'pg-count','aria-live':'polite'});
  const bill=h('div',{class:'pg-bill'});
  const legend=h('div',{class:'pg-legend'});
  const brush=btn('Use brush',()=>{
    const garden=pathMix(opt);
    close();
    app.dock('plants','r:'+garden.ids[0]);
    app.tools.setOpts({scatter:true,mix:true,scatterBrush:garden.width,garden,pathGarden:{...opt}});
    app.toast('Drag along paths to preview the planting. Release to plant.');
  },{icon:'brush',title:'Choose exactly where to plant in the zoo'});
  const buy=btn('Plant garden',()=>{}, {kind:'main',icon:'leaf'});
  const palette=h('div',{class:'pg-palette'});
  const toggle=(el:HTMLElement,on:boolean)=>el.setAttribute('aria-pressed',String(on));

  function draw(frame=false){
    const paths=span===2?all:gardenPaths(s,focus,ranges[span]);
    const plan=pathGarden(s,paths,opt),{cmd,beds,canopy,shore}=plan;
    const quote=cmd.items.length?s.preview(cmd):undefined, plots=beds.length+canopy.length+shore.length;
    const area=new Set(paths);
    buttons.forEach(({b,style})=>toggle(b,style===opt.style));
    sizes.forEach((b,i)=>toggle(b,i===span));
    densities.forEach((b,i)=>toggle(b,i===['light','natural','lush'].indexOf(opt.density)));
    lights.input.disabled=opt.low;
    lights.input.checked=opt.lanterns&&!opt.low;
    description.textContent=span===2?'All paths connected to the gate. Pick a path to work locally.':
      'Pick a path to move the garden. Drag to pan or use the arrows.';
    map.overlay({
      label:'Garden preview. Choose a path with the pointer or arrow keys. Use plus and minus to zoom.',
      color:t=>area.has(t)?'#fff4c6':'#7d9791',
      draw(g,px,py,k){
        for(const key of ['beds','canopy','shore','lights'] as const){
          const r=Math.max(2.3,Math.min(k*.442,22));
          g.fillStyle=shades[key];g.strokeStyle='#172e24';g.lineWidth=Math.max(1,r*.113);
          for(const i of plan[key]){
            if(key==='lights'){
              g.beginPath();g.arc(px(i),py(i),r*.76,0,2*Math.PI);g.fill();g.stroke();
            }else{
              g.beginPath();g.roundRect(px(i)-r,py(i)-r,2*r,2*r,key==='canopy'?r:r*.25);g.fill();
            }
          }
        }
      },
    },span===2?-1:focus);
    if(frame)map.frame(span===2?all:[...paths,...beds,...canopy]);
    const stats={beds:plural(beds.length,'bed'),canopy:plural(canopy.length,'shade tree'),
      lights:plural(plan.lights.length,'lantern'),shore:plural(shore.length,'pond tile')};
    fill(legend,(['beds','canopy','lights','shore'] as const).map(k=>plan[k].length?
      h('span',null,h('i',{style:'background:'+shades[k]}),stats[k]):null));
    const kinds=new Map<string,number>();
    for(const q of cmd.items)kinds.set(q.def,(kinds.get(q.def)??0)+1);
    fill(palette,[...new Set(cmd.items.map(p=>p.def))].map(id=>h('span',{title:PROPS[id].name+' × '+kinds.get(id)},
      app.portrait('prop',id),h('small',null,num(kinds.get(id)!)))));
    const issue=!plots?'No empty banks here. Try All paths, a wider reach or another path.':
      quote?.reason || (quote?.declined?.length?'Check the location of each bed.':'');
    fill(count,h('b',null,plots?plural(plots,'tile')+' · '+plural(cmd.items.length-plan.lights.length,'plant'):'No open beds'),
      h('span',null,quote?money(quote.cost):''));
    const progress=goal&&!issue?plantedPaths(s,new Set([...beds,...canopy,...shore]))+' / '+goal.target+' garden paths · ':'';
    fill(bill,h('small',null,issue||progress+(s.state.freeBuild?'Unlimited funds':money(s.state.money)+' available')+' · Undo in one step'));
    buy.disabled=!quote?.ok||!!issue;
    buy.onclick=()=>{
      if(buy.disabled)return;
      const out=app.run(cmd,'place');
      if(!out.ok){draw();return;}
      const at=canopy[0]??beds[0]??shore[0];
      close();app.dock(null);
      app.go(tx(w,at)+.5,ty(w,at)+.5,11);
      app.toast('Planted '+plural(plots,'tile')+' along the paths.');
    };
  }

  draw(true);
  return h('div',{class:'pg-layout'},
    h('section',{class:'pg-map'},h('div',{class:'pg-radius',role:'group','aria-label':'Walk distance'},back,sizes),
      map.el,legend,description),
    h('section',{class:'pg-settings'},themes,
      h('div',{class:'pg-densities',role:'group','aria-label':'Plant density'},densities),
      h('div',{class:'pg-checks'},low.el,lights.el),
      h('p',null,'Flowers stay low near animal views. Existing plants, exhibits and paths stay in place.'),
      palette,count,bill,
      h('div',{class:'pg-actions'},brush,buy)));
}
