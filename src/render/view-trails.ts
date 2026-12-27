// Inlaid enamel markers. The same faces as the paving below them keep
// the medallions flush on a climb, including the inside of a bend.
import * as THREE from 'three';
import { TRAIL_INK, type Ink, type TrailMarks } from '../core/trails.ts';
import { tx, ty, groundY } from '../core/grid.ts';
import type { Sim } from '../core/types.ts';
import { platformAt } from '../core/transport.ts';
import { traceTrail, trailStop } from '../sim/trail-planner.ts';
import { transfer } from '../sim/paths.ts';
import { PATH_RISE } from './view-relief.ts';
import type { Ground } from './view-ground.ts';
import { patch, type Shade } from './view-shade.ts';

type Mark={color:Ink;style:TrailMarks;number:number;turn:number};
export function pathInlays(s:Sim){
  const tiles=new Map<number,Mark[]>(),w=s.state.world;
  function add(tile:number,mark:Mark){
    if(!w.path[tile]||platformAt(s.state,tile))return;
    const at=tiles.get(tile);
    if(!at)tiles.set(tile,[mark]);
    else if(mark.number){
      const rest=at.filter(m=>m.number);
      if(!rest.some(m=>m.number===mark.number&&m.color===mark.color))rest.push(mark);
      tiles.set(tile,rest);
    }else if(!at.some(m=>m.number||m.color===mark.color))at.push(mark);
  }
  for(const t of s.state.trails??[]){
    const style=t.markers??'stops',color=t.color;
    if(style==='none')continue;
    const rows=t.stops.map(id=>trailStop(s,id));
    rows.forEach(({tile},i)=>{if(tile>=0)add(tile,{style:'stops',number:i+1,turn:0,color});});
    if(style==='stops')continue;
    const trip=traceTrail(s,rows);
    if(!Number.isFinite(trip.cost))continue;
    // Mark the outward walk only. Never paint an imaginary path
    // between two stations or footprints straight back over a route.
    const walked=new Set<number>();
    for(const {points} of trip.legs.slice(0,-1)){
      let last=-2;
      for(let i=1;i+1<points.length;i++){
        const a=points[i-1],b=points[i],c=points[i+1];
        if(transfer(s,b,c)||walked.has(b))continue;
        walked.add(b);
        const turn=c===b-1?3:c===b+1?1:c===b-w.w?0:2;
        if(i-last>=3||c-b!==b-a){
          add(b,{color,style,turn,number:0});
          last=i;
        }
      }
    }
  }
  return tiles;
}

type Pen=CanvasRenderingContext2D;
const gold='#efbe62',line='#6a461b';
function disc(g:Pen,x:number,y:number,r:number,color:string){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill();
}
function paint(g:Pen,m:Mark){
  const ink=TRAIL_INK[m.color];
  g.save();
  g.rotate(m.turn*Math.PI/2);
  if(m.number){
    disc(g,0,0,49,'#473a27');
    const edge=g.createLinearGradient(-25,-46,27,42);
    for(const [i,c] of ['#ffe7a7','#c7873e','#fff6b0','#ebae5d','#8f5f21'].entries())edge.addColorStop(i/4,c);
    g.fillStyle=edge;g.fill();
    g.lineWidth=2.8;g.strokeStyle=line;g.stroke();
    disc(g,0,0,41,line);disc(g,0,0,39,ink);
    for(let i=0;i<4;i++){
      const a=(i+.5)*Math.PI/2,x=31*Math.cos(a),y=31*Math.sin(a);
      disc(g,x+.5,y+1,3.1,line);disc(g,x,y,2.6,gold);
      disc(g,x-.4,y-.3,1.2,'#fff8c9');
    }
    g.font='bold '+(m.number===10?44:56)+'px Georgia,serif';g.textAlign='center';g.textBaseline='middle';
    g.fillStyle='#182819';g.fillText(String(m.number),1.7,3.6,53);
    g.fillStyle='#fff1bb';g.fillText(String(m.number),0,1.7,53);
  }else{
    g.lineJoin=g.lineCap='round';
    function enamel(){
      g.strokeStyle=line;g.lineWidth=8;g.stroke();g.strokeStyle=gold;g.lineWidth=5;g.stroke();
      g.fillStyle=ink;g.fill();
    }
    const trim=(outline:string)=>{g.lineWidth=3.5;g.strokeStyle=gold;g.stroke(new Path2D(outline));};
    if(m.style==='paw'){
      for(const d of [-1,1])for(const i of [0,1]){
        g.beginPath();g.ellipse((10+19*i)*d,-28+12*i,7.3,11,.16*d+i*.28*d,0,Math.PI*2);enamel();
      }
      g.beginPath();g.moveTo(0,-10);g.bezierCurveTo(15,-10,39,28,20,34);
      g.bezierCurveTo(12,38,4,32,0,32);g.bezierCurveTo(-4,32,-12,38,-20,34);
      g.bezierCurveTo(-39,28,-15,-10,0,-10);g.closePath();enamel();
    }else if(m.style==='fin'){
      g.beginPath();g.moveTo(0,-44);g.quadraticCurveTo(17,-37,17,-12);g.lineTo(32,6);g.lineTo(15,4);
      g.lineTo(6,21);g.lineTo(21,41);g.lineTo(0,35);g.lineTo(-21,41);g.lineTo(-6,21);
      g.lineTo(-15,4);g.lineTo(-32,6);g.lineTo(-17,-12);g.quadraticCurveTo(-17,-37,0,-44);g.closePath();enamel();
      trim('M-14 -18 Q0 -7 14 -18 M-13 2 Q0 8 13 2');
      disc(g,-6,-27,3,gold);disc(g,6,-27,3,gold);
    }else{
      g.beginPath();g.moveTo(1,-44);g.bezierCurveTo(33,-17,31,13,0,26);g.bezierCurveTo(-33,13,-32,-15,1,-44);
      g.closePath();enamel();
      trim('M-3 40 Q2 15 0 -30 M0 -5 L-12 -18 M0 8 L-15 -4 M0 -1 L11 -14 M0 13 L15 -1');
    }
  }
  g.restore();
}

/** One texture shared by all copies of a design, including shared-path
 * combinations. It is only made for zoos that have marked walks. */
function atlas(tiles:Map<number,Mark[]>){
  const slots=new Map<number,number>(),used=new Map<string,number>(),groups:Mark[][]=[];
  for(const [tile,marks] of tiles){
    const key=marks.map(m=>[m.color,m.style,m.number,m.turn].join('/')).join(' ');
    if(!used.has(key)){used.set(key,groups.length);groups.push(marks);}
    slots.set(tile,used.get(key)!);
  }
  const cols=Math.ceil(Math.sqrt(groups.length)),rows=Math.ceil(groups.length/cols);
  const cell=Math.min(192,Math.floor(1024/cols)),canvas=document.createElement('canvas');
  canvas.width=cell*cols;canvas.height=cell*rows;
  const g=canvas.getContext('2d')!;
  for(const [i,stack] of groups.entries()){
    const wide=Math.ceil(Math.sqrt(stack.length)),tall=Math.ceil(stack.length/wide);
    const step=cell*.72/wide;
    for(const [n,m] of stack.entries()){
      const row=Math.floor(n/wide),across=Math.min(wide,stack.length-row*wide);
      g.save();
      g.translate((i%cols+.5)*cell+(n%wide-(across-1)/2)*step,
        (Math.floor(i/cols)+.5)*cell+(row-(tall-1)/2)*step);
      const scale=step*(m.number ? .009:.006);
      g.scale(scale,scale);paint(g,m);g.restore();
    }
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.anisotropy=4;texture.colorSpace=THREE.SRGBColorSpace;
  return {texture,slots,cols,rows};
}

function geometry(s:Sim,ground:Ground,sheet:ReturnType<typeof atlas>){
  const w=s.state.world,flow=ground.relief.flow!,positions:number[]=[],uv:number[]=[],index:number[]=[];
  for(const [t,cell] of sheet.slots){
    const x=tx(w,t),z=ty(w,t),rim=flow.shape(x,z);
    let cx=.5,cy=.5;
    if(flow.rims.has(t)){
      cx=cy=0;
      for(const p of rim){cx+=p.ix/rim.length;cy+=p.iy/rim.length;}
    }
    const first=positions.length/3;
    const edge=(d:number)=>Math.max(.025,Math.min(.975,d));
    const vertex=(u:number,v:number)=>{
      positions.push(x+u,groundY(w,x+u,z+v)+PATH_RISE+.0015,z+v);
      uv.push((cell%sheet.cols+edge(u))/sheet.cols,1-(Math.floor(cell/sheet.cols)+edge(v))/sheet.rows);
    };
    vertex(cx,cy);
    rim.forEach((p,i)=>{
      vertex(p.ix,p.iy);
      index.push(first,first+i+1,first+(i+1)%rim.length+1);
    });
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();return g;
}

export class Inlays{
  private key='';
  private design='';
  private mesh?:THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>;
  constructor(private scene:THREE.Scene,private shade:Shade,private ground:Ground){}
  sync(s:Sim){
    if(!s.state.trails?.length){
      if(this.mesh)this.dispose();
      return;
    }
    const v=s.d.versions,flow=this.ground.relief.flow;
    if(!flow)return;
    const key=[s.edits,v.terrain,v.paths,v.exhibits,v.buildings,v.props,v.barriers].join('/');
    if(key===this.key)return;
    this.key=key;
    const tiles=pathInlays(s);
    const design=tiles.size?[v.terrain,v.paths,v.barriers,v.buildings,JSON.stringify([...tiles])].join(':'):'';
    if(design===this.design)return;
    this.dispose();this.key=key;this.design=design;
    if(!tiles.size)return;
    const sheet=atlas(tiles);
    const mat=patch(new THREE.MeshLambertMaterial({map:sheet.texture,alphaTest:.42,polygonOffset:true,
      polygonOffsetFactor:-1,polygonOffsetUnits:-1}),this.shade,{key:'inlay'});
    const mesh=this.mesh=new THREE.Mesh(geometry(s,this.ground,sheet),mat);
    mesh.name='Trail inlays';mesh.receiveShadow=true;this.scene.add(mesh);
  }
  dispose(){
    this.key=this.design='';
    if(this.mesh){
      this.scene.remove(this.mesh);this.mesh.geometry.dispose();this.mesh.material.map?.dispose();
      this.mesh.material.dispose();this.mesh=undefined;
    }
  }
}
