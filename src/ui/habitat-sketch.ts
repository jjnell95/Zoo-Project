// Tile editing lives in a private draft. Cancel never overwrites an outline.
import { idx, tx, ty } from '../core/grid.ts';
import { drawingTools } from './drawing-tools.ts';
import { inspectDrawing, type Drawing } from '../sim/footprint.ts';
import { gridFor, spaceForGroup, type Enclosure } from '../sim/habitat-print.ts';
import { h } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { plural } from './text.ts';

function showGrid(canvas:HTMLCanvasElement,d:Drawing,report:ReturnType<typeof inspectDrawing>,tip:number,radius:number,add:boolean){
  const g=canvas.getContext('2d')!, {w,h,tiles}=d;
  const unit=canvas.width/w;
  g.setTransform(unit,0,0,unit,0,0);
  g.fillStyle='#eadbb6';g.fillRect(0,0,w,h);
  const warning=new Set(report.loose.concat(report.gaps));
  const land=(x:number,y:number)=>x>=0 && x<w && y>=0 && y<h && tiles[idx(d,x,y)];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=idx(d,x,y);
    g.fillStyle=warning.has(i)?(tiles[i]?'#dd8a5d':'#ffd5a3'):
      tiles[i]?((x+y)%2?'#9dc066':'#a6c86f'):((x+y)%2?'#e4d5ad':'#efdfbb');
    g.fillRect(x,y,1,1);
    g.lineWidth=.026;g.strokeStyle='#30513f42';g.strokeRect(x,y,1,1);
    if(warning.has(i)){
      g.strokeStyle='#ac4c30';g.lineWidth=.062;
      g.beginPath();g.moveTo(x+.27,y+.27);g.lineTo(x+.73,y+.73);
      g.moveTo(x+.27,y+.73);g.lineTo(x+.73,y+.27);g.stroke();
    }
  }
  // Two tones match the rear and viewing sections of the 3D model.
  g.lineJoin='round';g.lineCap='round';
  for(const view of [false,true]){
    g.beginPath();
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(land(x,y)){
      if(!view && !land(x-1,y)){g.moveTo(x,y+1);g.lineTo(x,y);}
      if(!view && !land(x,y-1)){g.moveTo(x,y);g.lineTo(x+1,y);}
      if(view && !land(x+1,y)){g.moveTo(x+1,y);g.lineTo(x+1,y+1);}
      if(view && !land(x,y+1)){g.moveTo(x+1,y+1);g.lineTo(x,y+1);}
    }
    g.lineWidth=.176;g.strokeStyle=view?'#184e4a':'#5f361b';g.stroke();
    g.lineWidth=.086;g.strokeStyle=view?'#80dbce':'#e0ad5a';g.stroke();
  }
  if(tip>=0){
    const x=tx(d,tip)-radius,y=ty(d,tip)-radius,n=2*radius+1;
    g.fillStyle=add?'#cbf888a8':'#fb895196';g.fillRect(x,y,n,n);
    g.lineWidth=.085;g.strokeStyle=add?'#114634':'#8a2b1d';g.strokeRect(x,y,n,n);
  }
}

export function habitatSketch(p:Enclosure,preview:(d:Drawing)=>string,done:(d?:Drawing)=>void){
  const d=gridFor(p),{w,h:depth}=d;
  const canvas=h('canvas',{width:w*42,height:depth*42,tabindex:0,'aria-label':'Habitat drawing grid',
    'aria-description':'Use the arrow keys to move and Space to paint or erase.'});
  const img=h('img',{alt:'Drawn enclosure preview',draggable:false});
  const model=h('div',{class:'sk-model'},img);
  const hint=h('div',{class:'pz-hint',role:'status'}), amount=h('b'), dims=h('span',null,w+' × '+depth+' grid');
  let radius=0,add=true,frame=0;
  let report=inspectDrawing(d);
  const tools=drawingTools(canvas,d,()=>({radius,value:add}),refresh,draw);
  function draw(){showGrid(canvas,d,report,tools.tip,radius,add);}
  const use=btn('Use shape',()=>{if(!report.issue)done(d);},{icon:'check',kind:'main'});
  const undoButton=iconBtn('undo','Undo drawing',tools.undo);
  const redoButton=iconBtn('redo','Redo drawing',tools.redo);
  const gaps=btn('Fill gaps',()=>tools.commit(()=>{for(const i of report.gaps)d.tiles[i]=1;}));
  const empty=btn('Clear grid',()=>tools.commit(()=>d.tiles.fill(0)));
  const modes=['Paint','Erase'].map((label,i)=>btn(label,()=>{add=!i;select();}));
  const sizes=[1,3,5].map((n,i)=>btn(n+' × '+n,()=>{radius=i;select();}));
  function select(){
    modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(!i===add)));
    sizes.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===radius)));
    draw();
  }
  function refresh(live=false){
    report=inspectDrawing(d);draw();
    const diff=spaceForGroup(p.species,p.neighbors,p.groups)-report.area;
    hint.textContent=report.issue || (diff>0?'Add '+plural(diff,'tile')+' to fit the starter group.':
      'Ready to build. The blue edges mark the viewing fence.');
    hint.classList.toggle('warn',!!report.issue||diff>0);
    amount.textContent=plural(report.area,'habitat tile');
    undoButton.disabled=!tools.canUndo;redoButton.disabled=!tools.canRedo;
    use.disabled=!!report.issue;
    gaps.disabled=!report.gaps.length;
    empty.disabled=!report.area;
    if(live)return;
    cancelAnimationFrame(frame);
    model.classList.toggle('empty',!!report.issue);
    if(!report.issue)frame=requestAnimationFrame(()=>{
      if(!img.isConnected)return;
      const src=preview(d);
      if(src)img.src=src;
      model.classList.toggle('empty',!src);
    });
  }
  const view=h('div',{class:'pz-view'},
    h('div',{class:'sk-buttons'},...modes,undoButton,redoButton),
    h('div',{class:'sk-board'},canvas),
    h('div',{class:'sk-buttons',role:'group','aria-label':'Drawing brush'},...sizes));
  const side=h('div',{class:'pz-right'},h('b',null,'Draw your enclosure'),
    h('small',null,'Drag on the grid to change the outline. Keep one connected area. The empty margins will be cut away.'),
    h('div',{class:'sk-buttons'},empty,gaps),hint,model);
  const footer=h('div',{class:'pz-footer sk-footer'},h('div',null,amount,dims),btn('Cancel',()=>done()),use);
  select();refresh();
  return [h('div',{class:'pz-body sk-body'},view,side),footer];
}
