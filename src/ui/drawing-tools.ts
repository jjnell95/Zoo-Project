import { clamp, idx, tx, ty } from '../core/grid.ts';
import { paintDrawing, type Drawing } from '../sim/footprint.ts';

/** Keep each drag a single reversible edit. A lost touch rolls the whole
 * stroke back. Both the footprint and terrain boards use the same keys. */
export function drawingTools(canvas:HTMLCanvasElement,d:Drawing,
  brush:()=>{radius:number;value:boolean|number;paint?:(from:number,to:number,initial:Uint8Array)=>void},
  refresh:(live?:boolean)=>void,draw:()=>void,mask?:Uint8Array,allow?:(i:number,value:number)=>boolean){
  const {w,h:depth}=d,undo:Uint8Array[]=[],redo:Uint8Array[]=[];
  let tip=-1,pointer=-1,last=-1,before:Uint8Array|null=null;
  function stroke(from:number,to:number){
    const {radius,value,paint}=brush();
    if(paint)paint(from,to,before??d.tiles.slice());
    else paintDrawing(d,from,to,radius,value,allow);
    if(mask)for(let i=0;i<mask.length;i++)if(!mask[i])d.tiles[i]=0;
  }
  function history(from:Uint8Array[],to:Uint8Array[]){
    if(!from.length||before)return;
    to.push(d.tiles);d.tiles=from.pop()!;refresh();
  }
  function commit(action?:()=>void){
    const was=before??d.tiles.slice();
    if(action)action();
    if(!was.every((t,i)=>t===d.tiles[i])){
      undo.push(was);if(undo.length>80)undo.shift();redo.length=0;
    }
    before=null;pointer=last=-1;refresh();
  }
  const tile=(e:PointerEvent)=>{
    const r=canvas.getBoundingClientRect();
    return idx(d,clamp(Math.floor((e.clientX-r.left)*w/r.width),0,w-1),
      clamp(Math.floor((e.clientY-r.top)*depth/r.height),0,depth-1));
  };
  function move(e:PointerEvent){
    if(pointer!==-1 && e.pointerId!==pointer)return;
    const t=tile(e);
    if(t===tip && last===t)return;
    tip=t;
    if(before){
      stroke(last<0?t:last,t);
      last=t;refresh(true);
    }else draw();
  }
  canvas.onpointerdown=e=>{
    if(before || e.button!==0)return;
    e.preventDefault();
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    pointer=e.pointerId;before=d.tiles.slice();move(e);
  };
  canvas.onpointermove=move;
  canvas.onpointerleave=()=>{if(!before){tip=-1;draw();}};
  canvas.onpointerup=e=>{
    if(pointer!==e.pointerId)return;
    move(e);tip=-1;commit();
  };
  canvas.onlostpointercapture=e=>{
    if(pointer!==e.pointerId||!before)return;
    d.tiles=before;before=null;tip=last=pointer=-1;refresh();
  };
  canvas.onkeydown=e=>{
    if(before)return;
    const x=tip<0?0:tx(d,tip),y=tip<0?0:ty(d,tip);
    if(e.key==='ArrowRight')tip=idx(d,Math.min(w-1,x+1),y);
    else if(e.key==='ArrowLeft')tip=idx(d,Math.max(0,x-1),y);
    else if(e.key==='ArrowUp')tip=idx(d,x,Math.max(0,y-1));
    else if(e.key==='ArrowDown')tip=idx(d,x,Math.min(depth-1,y+1));
    else if(e.key===' '||e.key==='Enter'){
      tip=idx(d,x,y);
      commit(()=>stroke(tip,tip));
    }else if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){
      if(e.shiftKey)history(redo,undo);else history(undo,redo);
    }else return;
    e.stopPropagation();e.preventDefault();draw();
  };
  function clearHistory(){undo.length=redo.length=0;tip=-1;}
  return {commit,clearHistory,undo:()=>history(undo,redo),redo:()=>history(redo,undo),
    get canUndo(){return !!undo.length;},get canRedo(){return !!redo.length;},get tip(){return tip;}};
}
