import { BUILDINGS, PROPS } from '../content/index.ts';
import { edgeInfo, footprint } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import type { Sim } from '../core/types.ts';
import { h } from './dom.ts';
import { mapColors } from './map-colors.ts';

/** A north-up base for guest maps. The lighter walkways, roofs and
 * fence strokes follow the actual footprints. Draw just once so a
 * filter, pan or zoom only has to change the overlay. */
type Pool={tank:boolean;salinity?:'fresh'|'salt';tiles:number[]};
export function districtMap(s:Sim,pools:readonly Pool[]=s.state.exhibits){
  const w=s.state.world,u=Math.min(22,Math.floor(2048/Math.max(w.w,w.h)));
  // This is a source bitmap, copied into other maps and their thumbnails.
  const paper=h('canvas',{width:u*w.w,height:u*w.h}),g=paper.getContext('2d',{willReadFrequently:true})!;
  g.scale(u,u);
  const ground=h('canvas',{width:w.w,height:w.h}),c=ground.getContext('2d')!;
  const data=c.createImageData(w.w,w.h),pixels=data.data;
  for(let i=0;i<w.terrain.length;i++){
    const [light,dark]=mapColors[w.terrain[i]],t=.3+.37*hash2(i,3,19);
    const p=i+Math.floor(i/w.w),rise=w.heights[p]-w.heights[p+w.w+2];
    const k=(w.owned[i]?1:.74)*(1+.056*rise);
    for(let j=0;j<3;j++)pixels[i*4+j]=(light[j]*(1-t)+dark[j]*t)*k;
    pixels[i*4+3]=255;
  }
  c.putImageData(data,0,0);g.drawImage(ground,0,0);
  const dot=(x:number,y:number,r:number,fill:string)=>{
    g.beginPath();g.ellipse(x,y,r,r*.91,0,0,Math.PI*2);g.fillStyle=fill;g.fill();
  };
  for(let i=0;i<w.path.length;i++)if(w.path[i]){
    const x=i%w.w,y=Math.floor(i/w.w);
    g.fillStyle='#be9963';g.fillRect(x,y,1,1);
    g.fillStyle='#f1d79f';g.fillRect(x+.024,y+.024,.952,.952);
  }
  for(const p of s.state.props){
    const d=PROPS[p.def],{x,y}=p,tree=d.kind==='tree',stone=d.kind==='rock',wet=d.kind==='aquatic';
    const r=(tree?.49:d.size===2?.318:.193)*p.scale;
    dot(x+r*.3,y+r*.25,r*1.14,'#16352482');
    dot(x,y,r,stone?'#847456':tree?'#255135':wet?'#165d5d':'#47612e');
    dot(x-r*.17,y-r*.24,r*.82,stone?'#d9ceb5':tree?'#608d40':wet?'#5ba499':'#8ea945');
    if(tree)dot(x-r*.31,y-r*.44,r*.51,'#9fbb57');
  }
  for(const b of s.state.buildings){
    const d=BUILDINGS[b.def],{x,y}=b,[a,l]=footprint(d,b.rot);
    if(d.onPath){dot(x+.5,y+.5,.21,'#996335');continue;}
    const roof=d.place==='grounds';
    g.fillStyle='#432f1f83';g.fillRect(x+.09,y+.17,a,l);
    g.strokeStyle=roof?'#6f4027':'#584c32';g.lineWidth=.09;
    g.fillStyle=roof?'#ba6b3a':'#8d7148';g.fillRect(x+.04,y+.04,a-.08,l-.08);
    g.strokeRect(x+.04,y+.04,a-.08,l-.08);
    g.fillStyle=roof?'#e69e56':'#c8a56a';
    g.beginPath();g.moveTo(x+.09,y+.09);g.lineTo(x+a-.09,y+.09);
    g.lineTo(x+a-.29,y+l*.48);g.lineTo(x+.29,y+l*.48);g.fill();
  }
  // Aquarium terrain is the bed. Show the water column above it.
  for(const e of pools)if(e.tank){
    const pool=new Path2D(),glints=new Path2D();
    for(const t of e.tiles){
      const x=t%w.w,y=Math.floor(t/w.w);
      pool.rect(x,y,1,1);
      if(hash2(t,5,17)<.24){
        glints.moveTo(x+.1,y+.3);glints.lineTo(x+.7,y+.3);
        glints.moveTo(x+.4,y+.47);glints.lineTo(x+.91,y+.47);
      }
    }
    g.fillStyle=e.salinity==='salt'?'#007992b2':'#258577b2';g.fill(pool);
    g.strokeStyle='#bbfaee8c';g.lineWidth=.061;g.stroke(glints);
  }
  const lines=new Path2D();
  for(let i=0;i<w.barrier.length;i++)if(w.barrier[i]){
    const {x,y,horizontal}=edgeInfo(w,i);
    lines.moveTo(x,y);lines.lineTo(x+Number(horizontal),y+Number(!horizontal));
  }
  g.lineCap='round';g.strokeStyle='#392e1c';g.lineWidth=.18;g.stroke(lines);
  g.strokeStyle='#ffefae';g.lineWidth=.057;g.stroke(lines);
  return paper;
}
