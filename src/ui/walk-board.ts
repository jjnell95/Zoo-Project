import type { Blueprint } from '../core/blueprint.ts';
import { edgeInfo, edgeTiles, idx, inside, tx, ty } from '../core/grid.ts';
import { roomTiles } from '../sim/blueprint.ts';
import { printZoo } from '../sim/print-zoo.ts';
import { districtMap } from './district-map.ts';
import { h } from './dom.ts';

/** Give the second side of a tall tank equal visibility. The drawing
 * and hit test both follow the final rotation, including irregular pens. */
export function walkBoard(choose:(i:number)=>void,swap?:(i:number,j:number)=>void,edit?:(i:number)=>void){
  const canvas=h('canvas',{class:'rw-map','aria-label':'Walk floor plan',hidden:true});
  const ctx=canvas.getContext('2d')!;
  let source:Blueprint|undefined,paper:HTMLCanvasElement,selected=-1,drag=-1,target=-1;
  let lots:ArrayLike<number>=[],building:ArrayLike<number>=[];
  let centers:number[]=[],u=1;
  const read=(p:Blueprint)=>{
    source=p;
    const zoo=printZoo(p);
    lots=zoo.d.exhibitAt;building=zoo.d.buildingAt;
    const floors=p.rooms.map(q=>({tiles:roomTiles(p,q),tank:!!q.salinity,salinity:q.salinity}));
    paper=districtMap(zoo,floors);
    u=paper.width/p.w;
    centers=floors.map(({tiles})=>{
      const x=tiles.reduce((n,t)=>n+tx(p,t),0)/tiles.length;
      const y=tiles.reduce((n,t)=>n+ty(p,t),0)/tiles.length;
      const distance=(t:number)=>(tx(p,t)-x)**2+(ty(p,t)-y)**2;
      return tiles.reduce((a,b)=>distance(a)<=distance(b)?a:b);
    });
    canvas.width=paper.width;canvas.height=paper.height;
  };
  function paint(){
    const p=source;
    if(!p||canvas.hidden)return;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(paper,0,0);ctx.scale(u,u);
    for(let i=0;i<lots.length;i++){
      const x=tx(p,i),y=ty(p,i);
      if(!p.soil[i]&&!p.path[i]&&!lots[i]&&!building[i])ctx.fillStyle='#183c39a3';
      else if(lots[i]===selected+1)ctx.fillStyle='#ffe68835';
      else if(target>=0&&lots[i]===target+1)ctx.fillStyle='#f9fff370';
      else ctx.fillStyle='#20343d17';
      ctx.fillRect(x,y,1,1);
    }
    ctx.lineCap='round';
    for(const [e] of p.fence){
      const [a,b]=edgeTiles(p,e),first=lots[a],other=lots[b];
      const pick=first===selected+1||other===selected+1,share=!!first&&!!other;
      if(!pick&&!share)continue;
      const {x,y,horizontal}=edgeInfo(p,e);
      ctx.strokeStyle=share?'#3aecd7':'#ffe086';ctx.lineWidth=share?.157:.103;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Number(horizontal),y+Number(!horizontal));ctx.stroke();
    }
    const r=Math.max(.67,Math.max(p.w,p.h)*.035);
    for(const [i,t] of centers.entries()){
      const x=tx(p,t)+.5,y=ty(p,t)+.5,active=selected===i;
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
      ctx.lineWidth=r*.131;ctx.strokeStyle='#fef1b9';ctx.fillStyle=active?'#ffd786':i===target?'#269c94':'#143d35';
      ctx.fill();ctx.stroke();
      ctx.fillStyle=active?'#163f32':'#fff3d6';ctx.textBaseline='middle';ctx.textAlign='center';
      ctx.font='bold '+(r*1.34)+'px sans-serif';
      ctx.fillText(String(i+1),x,y+.045);
    }
  }
  const aim=(e:PointerEvent|MouseEvent)=>{
    const p=source;
    if(!p)return -1;
    const box=canvas.getBoundingClientRect(),scale=Math.min(box.width/p.w,box.height/p.h);
    const x=Math.floor((e.clientX-box.left-box.width/2)/scale+p.w/2);
    const y=Math.floor((e.clientY-box.top-box.height/2)/scale+p.h/2);
    return inside(p,x,y)?lots[idx(p,x,y)]-1:-1;
  };
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag=aim(e);
    if(drag<0)return;
    if(swap)canvas.setPointerCapture(e.pointerId);
    choose(drag);
  };
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return;
    const k=aim(e);
    if(target!==k){target=k;paint();}
  };
  canvas.onpointerup=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return;
    const i=drag,j=aim(e);target=drag=-1;
    if(i>=0&&j>=0&&j!==i)swap?.(i,j);else paint();
  };
  canvas.onlostpointercapture=()=>{drag=target=-1;paint();};
  canvas.ondblclick=e=>{const i=aim(e);if(i>=0)edit?.(i);};
  function show(p:Blueprint|undefined,i:number,visible:boolean){
    canvas.hidden=!visible||!p;
    if(canvas.hidden||!p)return;
    if(p!==source)read(p);
    selected=i;paint();
  }
  return {canvas,show};
}
