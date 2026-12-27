import { LEVEL_H, type ModelProjection, type Rot } from '../core/types.ts';
import { idx, tx, ty, inside } from '../core/grid.ts';
import { turnPoint } from '../sim/blueprint.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { h } from './dom.ts';

interface Frame {
  layout:{print:Blueprint}; projection:ModelProjection;
  turn:Rot; flip:boolean;
}

/** Draw over the model at its native pixel size. Project the four real
 * heights on each tile so that choosing a sloped bank stays accurate. */
type Editor={
  place:(tile:number)=>void;
  tint?:(tile:number)=>string;
  hover:(tile:number)=>{tiles:number[];reason?:string};
  selected:()=>number[];
  invalid?:()=>boolean;
  accepts?:(tile:number)=>boolean;
  pointer?:()=>{x:number;y:number;height:number}|undefined;
}|{
  brush:(stroke:readonly number[])=>{tiles:number[];reason?:string};
  grade:(stroke:readonly number[])=>void;
  tint:(tile:number)=>string;
};
export function exhibitMap(editor:Editor){
  const canvas=h('canvas',{class:'ha-grid',tabindex:0,role:'application',
    'aria-label':'place' in editor?'Arrange exhibit on the model':'Shape hills on the model',
    'aria-description':'Use the arrow keys to aim, then press Space or Enter. You can also click or tap a tile.'});
  const g=canvas.getContext('2d')!;
  const spaces=new Map<number,Path2D>();
  let frame:Frame|undefined,grid=true,aim=-1,drag=-1;
  const stroke=new Set<number>();
  const sequence=new Map<number,number>();
  let targets:number[]=[];
  function trace(tile:number){
    if(!frame||tile<0)return;
    const p=frame.layout.print;
    if(aim>=0&&tile!==aim){
      const x=tx(p,aim),y=ty(p,aim),dx=tx(p,tile)-x,dy=ty(p,tile)-y,n=Math.max(Math.abs(dx),Math.abs(dy));
      for(let k=1;k<n;k++){
        const q=idx(p,x+Math.round(dx*k/n),y+Math.round(dy*k/n));
        if(spaces.has(q))stroke.add(q);
      }
    }
    stroke.add(tile);
  }
  function set(next:Frame){
    frame=next;
    const {projection,layout:{print:p},turn,flip}=next;
    canvas.width=projection.width;canvas.height=projection.height;
    spaces.clear();sequence.clear();
    function corner(x:number,y:number){
      const [a,b]=turnPoint(p,turn,flip,x,y);
      return projection.point(a,b,(p.rise?.[x+y*(p.w+1)]??0)*LEVEL_H);
    }
    for(let i=0;i<p.soil.length;i++)if(p.soil[i]&&(!('accepts' in editor)||!editor.accepts||editor.accepts(i))){
      const x=tx(p,i),y=ty(p,i),line=new Path2D();
      line.moveTo(...corner(x,y));line.lineTo(...corner(x+1,y));
      line.lineTo(...corner(x+1,y+1));line.lineTo(...corner(x,y+1));
      line.closePath();spaces.set(i,line);
      const [u,v]=turnPoint(p,turn,flip,x+.5,y+.5);
      sequence.set(i,projection.point(u,v,0)[1]);
    }
    // A rising bank can hide a more distant tile in this view.
    targets=[...spaces.keys()].sort((a,b)=>sequence.get(b)!-sequence.get(a)!);
    draw();
  }
  function draw(){
    g.clearRect(0,0,canvas.width,canvas.height);
    if(!frame)return;
    g.lineJoin='round';
    if(grid){
      g.strokeStyle='#fffbda60';g.lineWidth=1.19;
      for(const [tile,outline] of spaces){
        if(editor.tint){g.fillStyle=editor.tint(tile);g.fill(outline);}
        g.stroke(outline);
      }
    }
    function mark(tiles:number[],edge:string,fill:string){
      for(const t of tiles){
        const outline=spaces.get(t);
        if(!outline)continue;
        g.fillStyle=fill;g.fill(outline);g.strokeStyle='#143c32aa';g.lineWidth=5;g.stroke(outline);
        g.strokeStyle=edge;g.lineWidth=3.1;g.stroke(outline);
      }
    }
    if('selected' in editor){
      const blocked=editor.invalid?.()??false;
      mark(editor.selected(),blocked?'#ff927c':'#ffd24c',blocked?'#d83a287a':'#ffd70032');
      const marker=editor.pointer?.();
      if(marker){
        const {layout:{print:p},projection,turn,flip}=frame;
        const [x,y]=projection.point(...turnPoint(p,turn,flip,marker.x,marker.y),marker.height);
        const size=canvas.width/54;
        g.save();g.translate(x,y);g.scale(size,size);
        if(y<2*size){g.rotate(Math.PI);g.translate(0,1);}
        g.beginPath();g.moveTo(0,0);g.lineTo(-.69,-.991);
        g.arc(0,-1.332,.77,Math.PI*.85,Math.PI*2.15);g.closePath();
        g.fillStyle=blocked?'#ab3023':'#ffdc68';g.fill();g.lineWidth=.108;g.strokeStyle=blocked?'#fff4c2':'#104134';g.stroke();
        g.beginPath();
        if(blocked){
          g.moveTo(-.29,-1.62);g.lineTo(.29,-1.04);g.moveTo(.29,-1.62);g.lineTo(-.29,-1.04);
          g.lineWidth=.19;g.lineCap='round';g.stroke();
        }else{
          g.arc(0,-1.33,.31,0,Math.PI*2);g.fillStyle='#125142';g.fill();
        }
        g.restore();
      }
    }
    if(aim>=0||stroke.size){
      const {tiles,reason}='brush' in editor?editor.brush(stroke.size?[...stroke]:[aim]):
        editor.hover(aim);
      mark(tiles,reason?'#ff9a7c':'#cfff9b',reason?'#dd382080':'#4ceb7380');
    }
  }
  function target(e:PointerEvent){
    const rect=canvas.getBoundingClientRect();
    const scale=Math.min(rect.width/canvas.width,rect.height/canvas.height);
    const x=canvas.width/2+(e.clientX-rect.left-rect.width/2)/scale;
    const y=canvas.height/2+(e.clientY-rect.top-rect.height/2)/scale;
    for(const tile of targets)if(g.isPointInPath(spaces.get(tile)!,x,y))return tile;
    return -1;
  }
  const point=(e:PointerEvent)=>{
    if(drag>=0&&e.pointerId!==drag)return;
    const t=target(e);
    if(drag>=0&&'brush' in editor)trace(t);
    if(aim!==t){aim=t;draw();}
  };
  canvas.onpointerdown=e=>{
    if(drag>=0||e.button!==0)return;
    e.preventDefault();
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    drag=e.pointerId;aim=-1;point(e);
  };
  canvas.onpointermove=point;
  canvas.onpointerup=e=>{
    if(e.pointerId!==drag)return;
    const tile=target(e);
    if('brush' in editor)trace(tile);
    drag=aim=-1;
    if('grade' in editor){
      if(stroke.size)editor.grade([...stroke]);
      stroke.clear();
    }else if(tile>=0)editor.place(tile);
    draw();
  };
  const cancel=()=>{aim=drag=-1;stroke.clear();draw();};
  canvas.onpointercancel=canvas.onlostpointercapture=canvas.onblur=cancel;
  canvas.onpointerleave=()=>{if(drag<0)cancel();};
  canvas.onkeydown=e=>{
    if(!frame||drag>=0)return;
    const {layout:{print:p},turn,flip}=frame;
    const dir=e.key==='ArrowRight'?[1,0]:e.key==='ArrowLeft'?[-1,0]:e.key==='ArrowDown'?[0,1]:e.key==='ArrowUp'?[0,-1]:null;
    if(!dir&&e.key!==' '&&e.key!=='Enter')return;
    e.stopPropagation();e.preventDefault();
    if(!spaces.has(aim))aim=idx(p,Math.floor(p.w/2),Math.floor(p.h/2));
    if(!spaces.has(aim))aim=spaces.keys().next().value??-1;
    if(aim<0)return;
    if(!dir){if('grade' in editor)editor.grade([aim]);else editor.place(aim);}
    else{
      let [u,v]=dir;
      for(let n=0;n<turn;n++)[u,v]=[v,-u];
      if(flip)u=-u;
      for(let x=tx(p,aim)+u,y=ty(p,aim)+v;inside(p,x,y);x+=u,y+=v){
        const t=idx(p,x,y);
        if(spaces.has(t)){aim=t;break;}
      }
    }
    draw();
  };
  return {canvas,set,draw,grid(enabled:boolean){grid=enabled;draw();}};
}
