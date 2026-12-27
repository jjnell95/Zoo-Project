import type { Area } from '../core/blueprint.ts';
import type { Sim } from '../core/types.ts';
import { gapSites, type Gap } from '../sim/gap-sites.ts';
import { GRID_SIDE } from '../sim/park-footprint.ts';
import { areaMap } from './area-map.ts';
import { h,fill } from './dom.ts';
import { btn,iconBtn } from './parts.ts';
import { plural } from './text.ts';

const center=(a:Area)=>({x:a.x+a.w/2,y:a.y+a.h/2});
const fits=(q:Area,a:Area)=>a.x>=q.x&&a.y>=q.y&&a.x+a.w<=q.x+q.w&&a.y+a.h<=q.y+q.h;
const same=(a:Area,b:Area)=>a.x===b.x&&a.y===b.y&&a.w===b.w&&a.h===b.h;
const pageSize=4;
export function gapMap(s:Sim,near:number|undefined,start:Area,clearing:boolean,back:()=>void,
  choose:(area:Area,clear:boolean)=>void,banks=false){
  const clear=h('input',{type:'checkbox',checked:clearing}),label=h('b'),cards=h('div',{class:'gs-cards'});
  const summary=h('b'),readout=h('small'),pages=h('small');
  let gaps:Gap[]=[],area=start,page=0;
  const w=s.state.world;
  // Keep names on top of the actual enclosure, even for a crescent.
  const labels=s.state.exhibits.filter(e=>e.tiles.length).map(e=>{
    let x=0,y=0;
    for(const t of e.tiles){x+=t%w.w;y+=Math.floor(t/w.w);}
    x/=e.tiles.length;y/=e.tiles.length;
    const d=(t:number)=>Math.hypot(t%w.w-x,Math.floor(t/w.w)-y);
    const t=e.tiles.reduce((best,t)=>d(t)<d(best)?t:best);
    return {x:t%w.w+.5,y:Math.floor(t/w.w)+.5,name:e.name,near:e.id===near,tank:e.tank,
      width:Math.sqrt(e.tiles.length)};
  }).sort((a,b)=>Number(b.near)-Number(a.near));
  const map=areaMap(s,start,{
    survey:GRID_SIDE,label:'Find gaps across the zoo',
    paint(g,box,k,active){
      for(const q of gaps){
        g.fillStyle=q.linked?'#b0f18ed1':'#f9cd82cf';
        g.fillRect(q.x,q.y,q.w,q.h);
        g.lineWidth=3/k;g.strokeStyle='#194a36';g.strokeRect(q.x,q.y,q.w,q.h);
      }
      const a=active?box:area;
      g.fillStyle='#fff6a866';g.fillRect(a.x,a.y,a.w,a.h);
      g.strokeStyle='#123827';g.lineWidth=10/k;g.strokeRect(a.x,a.y,a.w,a.h);
      g.strokeStyle='#fff7cb';g.lineWidth=5/k;g.strokeRect(a.x,a.y,a.w,a.h);
      g.save();g.scale(1/k,1/k);g.font='bold 26px sans-serif';g.textAlign='center';g.textBaseline='middle';
      const drawn:{x:number;y:number;half:number}[]=[];
      for(const l of labels){
        if(k*l.width<130)continue;
        const x=l.x*k,y=l.y*k,half=Math.min(k*l.width*.41,12+g.measureText(l.name).width/2);
        const u=g.getTransform().transformPoint({x,y});
        if(u.x<half||u.y<22||u.x>g.canvas.width-half||u.y>g.canvas.height-22)continue;
        if(drawn.some(d=>Math.abs(d.y-y)<48&&Math.abs(d.x-x)<half+d.half+9))continue;
        if(x+half>=a.x*k&&x-half<=(a.x+a.w)*k&&y+22>=a.y*k&&y-22<=(a.y+a.h)*k)continue;
        g.fillStyle=l.near?'#fff1ba':l.tank?'#155565ec':'#1b4638e0';
        g.beginPath();g.roundRect(x-half,y-21,half*2,42,11);g.fill();
        g.fillStyle=l.near?'#2c4834':'#fff6d5';
        g.fillText(l.name,x,y+1,half*2-16);
        drawn.push({x,y,half});
      }
      g.restore();
      const p=center(a);
      g.beginPath();g.arc(p.x,p.y,13/k,0,Math.PI*2);
      g.fillStyle='#ffd465';g.fill();g.lineWidth=4/k;g.strokeStyle='#133e30';g.stroke();
    },
    choose(a){
      const one=a.w===1&&a.h===1;
      const match=gaps.findIndex(q=>one?fits(q,a):same(q,a));
      area=match<0?a:gaps[match];
      if(match>=0){
        page=Math.floor(match/pageSize);
        if(one)map.refocus(area,true);
      }
      show();
    }
  });
  const alternate=h('small',{class:'gs-extra'});
  const prev=iconBtn('left','Previous gaps',()=>{page--;show();});
  const next=iconBtn('right','Next gaps',()=>{page++;show();});
  function option(q:Gap){
    const header=(banks?'Land or tank':q.home==='tank'?'Tank':q.home==='land'?'Land or shore':'Open plot')+' · '+q.w+' × '+q.h;
    const link=q.linked?plural(q.frontage,'path tile'):'Path needs a link';
    const note=q.shared?plural(q.shared,'shared panel'):'Between paths';
    const b=h('button',{type:'button',class:'gs-option','aria-pressed':same(q,area)},
      h('span',null,h('b',null,header),h('b',null,plural(q.w*q.h,'tile'))),
      h('small',null,link+' · '+note+(q.plants?' · Clear '+q.plants:'')));
    b.onclick=()=>{area=q;map.refocus(area);show();};
    return b;
  }
  function show(){
    const start=page*pageSize,list=gaps.slice(start,start+pageSize);
    label.textContent=plural(gaps.length,'pathside gap');
    fill(cards,list.length?list.map(option):h('p',{class:'note'},
      'No open gaps between fences or paths. Draw a box on the map to choose your own site.'));
    prev.disabled=page<=0;next.disabled=start+pageSize>=gaps.length;
    pages.textContent=gaps.length?(start+1)+'–'+(start+list.length)+' of '+gaps.length:'';
    const one=area.w===1&&area.h===1;
    summary.textContent=one?'Open this part of the zoo':area.w+' × '+area.h+' · '+plural(area.w*area.h,'tile');
    readout.textContent='X '+(area.x+1)+' · Y '+(area.y+1)+(one?'':' · Existing buildings and paths stay in place.');
    map.draw();
  }
  function scan(){
    gaps=gapSites(s,center(start),near,clear.checked,banks);
    const more=!clear.checked&&!gaps.length?gapSites(s,center(start),near,true,banks).length:0;
    alternate.hidden=!more;
    if(more)alternate.textContent=plural(more,'possible gap')+' if you allow clearing.';
    page=0;show();
  }
  clear.onchange=scan;scan();
  const view=h('div',{class:'pz-view'},map.canvas,map.buttons);
  const side=h('div',{class:'pz-right gs-side'},h('div',{class:'gc-heading'},label,prev,pages,next),cards,
    h('label',null,clear,'Allow clearing plants and rocks'),alternate,
    h('div',{class:'pz-hint'},'Select a gap or drag a box up to '+GRID_SIDE+' × '+GRID_SIDE+'. Click anywhere else to sketch there.'));
  const foot=[h('div',null,summary,readout),btn('Back to sketch',back),
    btn('Use this area',()=>choose(area,clear.checked),{kind:'main',icon:'check'})];
  return {view,side,foot};
}
