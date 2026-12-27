import { LEVEL_H, type BarrierId, type ModelProjection, type Rot } from '../core/types.ts';
import { edgeInfo } from '../core/grid.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { BARRIERS, barrierHeight } from '../content/barriers.ts';
import { turnPoint } from '../sim/blueprint.ts';
import { straightRun, type Materials, type Section } from '../sim/exhibit-fence.ts';
import { h } from './dom.ts';

type Point=[number,number];
interface Panel {
  q:Section; blind:boolean; face:Path2D; line:Path2D;
  x:number;y:number;length:number;
}
interface Brush {
  print:Blueprint;
  sections:Section[];
  material:()=>BarrierId|undefined;
  straight:()=>boolean;
  apply:(list:Section[])=>void;
  inspect:(section?:Section)=>void;
}
const mid=(a:Point,b:Point):Point=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5];
const path=(...p:Point[])=>{
  const out=new Path2D();
  out.moveTo(...p[0]);
  for(let i=1;i<p.length;i++)out.lineTo(...p[i]);
  return out;
};

/** Each mark is on the actual panel in the current 3D preview.
 * Commit a drag as a single stroke on release. While the pointer is
 * down, the projection stays fixed beneath it, even over tall walls. */
export function fenceBrush(b:Brush){
  const {print,sections}=b;
  const canvas=h('canvas',{class:'ha-grid',tabindex:0,role:'application','aria-label':'Paint fence sections',
    'aria-description':'Choose a panel with the arrow keys. Space applies the material. Shift also paints the straight run.'});
  const g=canvas.getContext('2d')!;
  let panels:Panel[]=[],marked=true,aim:Panel|undefined,drag=-1,last:Point|undefined;
  let stroke=new Set<Section>(),shift=false;
  const group=(p:Panel)=>shift||b.straight()?straightRun(print,sections,p.q):[p.q];
  function set(current:Materials,projection:ModelProjection,turn:Rot,flip:boolean){
    const {width,height}=projection;
    canvas.width=width;canvas.height=height;
    const pos=(x:number,y:number,up:number)=>{
      const d=(print.rise?.[x+y*(print.w+1)]??0)*LEVEL_H;
      return projection.point(...turnPoint(print,turn,flip,x,y),d+up);
    };
    panels=sections.map(q=>{
      const {x,y,horizontal}=edgeInfo(print,q.edge),right=x+Number(horizontal),bottom=y+Number(!horizontal);
      const id=current.get(q.edge)!,def=BARRIERS[id];
      const high=def.sunken?.105:barrierHeight(id);
      const face=path(pos(x,y,0),pos(right,bottom,0),pos(right,bottom,high),pos(x,y,high));
      face.closePath();
      const a=pos(x,y,high*.69),c=pos(right,bottom,high*.69),center=mid(a,c);
      return {q,blind:!!def.tank&&q.path&&def.view<.55,face,line:path(a,c),x:center[0],y:center[1],length:Math.hypot(c[0]-a[0],c[1]-a[1])};
    });
    aim=panels.find(p=>p.q===aim?.q);
    draw();
  }
  const units=()=>{
    const rect=canvas.getBoundingClientRect();
    return 1/Math.max(.01,Math.min(rect.width/canvas.width,rect.height/canvas.height));
  };
  function draw(){
    g.clearRect(0,0,canvas.width,canvas.height);
    const k=units();
    if(marked)for(const p of panels){
      const r=Math.min(p.length*.234,(p.q.gate?4.86:3.42)*k);
      g.lineWidth=k*1.35;g.strokeStyle='#17352f';
      g.fillStyle=p.blind?'#ff8158':p.q.gate?'#ffbf39':p.q.shared?'#e2c5f1':p.q.path?'#65e9f5':'#fff9d9';
      g.beginPath();
      if(p.q.gate)g.rect(p.x-r,p.y-r,r*2,r*2);
      else g.arc(p.x,p.y,r,0,Math.PI*2);
      g.fill();g.stroke();
    }
    const brush=b.material();
    const list=new Set(stroke);
    if(aim)group(aim).forEach(q=>list.add(q));
    const invalid=brush&&[...list].some(q=>!q.allowed.includes(brush));
    for(const p of panels)if(list.has(p.q)){
      g.lineJoin='round';g.lineCap='round';
      g.fillStyle=invalid?'#e5483277':'#ffd35387';g.fill(p.face);
      g.lineWidth=k*3;g.strokeStyle='#24331ccc';g.stroke(p.face);
      g.lineWidth=k*1.63;g.strokeStyle=invalid?'#ff9283':'#ffed99';g.stroke(p.face);
      g.lineWidth=k*2.2;g.strokeStyle=invalid?'#ef702d':'#fff7b6';g.stroke(p.line);
    }
  }
  const pick=(x:number,y:number,k:number)=>{
    let best:Panel|undefined,score=Infinity;
    for(const p of panels){
      const d=Math.hypot(p.x-x,p.y-y);
      if(d>p.length*2+17*k)continue;
      const fits=g.isPointInPath(p.face,x,y);
      if(!fits&&d>Math.max(12*k,p.length*.57))continue;
      const v=d+(fits?0:k*3.9);
      if(v<score){score=v;best=p;}
    }
    return best;
  };
  const mark=(p?:Panel)=>{
    if(drag>=0&&p)group(p).forEach(q=>stroke.add(q));
    if(aim!==p){aim=p;b.inspect(p?.q);}
  };
  const move=(e:PointerEvent)=>{
    if(drag>=0&&drag!==e.pointerId)return;
    const rect=canvas.getBoundingClientRect(),k=units();
    const x=canvas.width*.5+(e.clientX-rect.left-rect.width*.5)*k;
    const y=canvas.height*.5+(e.clientY-rect.top-rect.height*.5)*k;
    shift=e.shiftKey;
    if(drag>=0&&last){
      const [a,c]=last,n=Math.min(80,Math.ceil(Math.hypot(x-a,y-c)/(4*k)));
      for(let i=1;i<n;i++)mark(pick(a+(x-a)*i/n,c+(y-c)*i/n,k));
    }
    mark(pick(x,y,k));last=[x,y];draw();
  };
  const cancel=()=>{last=undefined;drag=-1;stroke.clear();mark();draw();};
  canvas.onpointerdown=e=>{
    if(e.button!==0||drag>=0)return;
    e.preventDefault();canvas.focus({preventScroll:true});
    drag=e.pointerId;last=undefined;stroke.clear();canvas.setPointerCapture(drag);move(e);
  };
  canvas.onpointermove=move;
  canvas.onpointerup=e=>{
    if(e.pointerId!==drag)return;
    move(e);
    const items=[...stroke];
    drag=-1;stroke.clear();last=undefined;
    if(e.pointerType==='touch')mark();
    if(items.length)b.apply(items);
    draw();
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===drag)cancel();};
  canvas.onpointerleave=()=>{if(drag<0){mark();draw();}};
  canvas.onblur=cancel;
  canvas.onkeydown=e=>{
    if(!panels.length)return;
    if(!['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Enter'].includes(e.key))return;
    e.stopPropagation();e.preventDefault();
    shift=e.shiftKey;
    const p=aim??panels[0];
    if(e.key===' '||e.key==='Enter'){
      mark(p);b.apply(group(p));
    }else if(e.key==='Home'||e.key==='End'||!aim)mark(e.key==='End'?panels.at(-1):panels[0]);
    else{
      const u=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
      const v=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;
      let best=Infinity,hit=p;
      for(const m of panels){
        const dx=m.x-p.x,dy=m.y-p.y,d=dx*u+dy*v;
        if(d<=.01)continue;
        const score=d+Math.abs(dx*v-dy*u)*1.35;
        if(score<best){best=score;hit=m;}
      }
      mark(hit);
    }
    draw();
  };
  return {canvas,set,draw,marks(show:boolean){marked=show;draw();}};
}
