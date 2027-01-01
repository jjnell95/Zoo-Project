import { wetAt } from '../sim/animal-nav.ts';
import { galleryAt, galleryStride, type GalleryStyle } from '../core/gallery.ts';
import { idx, inside, tx, ty } from '../core/grid.ts';
import type { Exhibit, Sim } from '../core/types.ts';
import type { GalleryLine } from '../sim/gallery.ts';
import { h } from './dom.ts';

export const finishes={
  lagoon:{name:'Lagoon',rib:'#1d5662',wood:'#f4ce92',pin:'#5ddbd4'},
  brass:{name:'Brass',rib:'#743920',wood:'#d88745',pin:'#ffe697'},
  aurora:{name:'Aurora',rib:'#13536b',wood:'#204056',pin:'#5fffd9'},
  pearl:{name:'Pearl',rib:'#fff4e5',wood:'#4c7880',pin:'#ffb65c'}
};

export function passageMap(s:Sim,e:Exhibit,select:(tile:number)=>void,cycle:(step:number)=>void){
  const w=s.state.world;
  let u=w.w,v=w.h,r=0,d=0;
  for(const t of e.tiles){
    const x=tx(w,t),y=ty(w,t);
    u=Math.min(u,x);v=Math.min(v,y);r=Math.max(r,x+1);d=Math.max(d,y+1);
  }
  u=Math.max(u-2,0);v=Math.max(v-2,0);r=Math.min(w.w,r+2);d=Math.min(w.h,d+2);
  const scale=Math.max(6,Math.min(96,Math.floor(1920/Math.max(r-u,d-v))));
  const canvas=h('canvas',{width:(r-u)*scale,height:(d-v)*scale,tabindex:0,
    role:'application','aria-label':'Choose a row or column in the '+(e.tank?'tank':'exhibit'),
    'aria-description':'Select with arrow keys, or click and drag across the exhibit.'});
  const g=canvas.getContext('2d')!;
  const herd=s.d.animalsIn(e.id);
  const rect=(x:number,y:number,b:number,h:number,ink:string)=>{
    g.fillStyle=ink;
    g.fillRect(x,y,b,h);
  };
  const dot=(x:number,y:number,a:number,ink:string)=>{
    g.fillStyle=ink;g.beginPath();g.arc(x,y,a,0,Math.PI*2);g.fill();
  };
  function drawBay(t:number,across:boolean,style:GalleryStyle,blocked=false,other=false){
    g.save();
    g.translate(tx(w,t)+.5,ty(w,t)+.5);
    if(!across)g.rotate(Math.PI/2);
    const f=finishes[style];
    g.globalAlpha=other?.68:1;
    rect(-.502,-.456,1.004,.912,blocked?'#9f4134':f.rib);
    rect(-.502,-.39,1.004,.78,blocked?'#e89b76':f.wood);
    rect(-.502,-.33,1.004,.66,blocked?'#8b291a':e.tank?'#134454':f.wood);
    rect(-.502,-.19,1.004,.38,blocked?'#af422f':e.tank?'#246877':f.wood);
    rect(-.502,-.31,1.004,.045,f.pin);
    rect(-.502,.26,1.004,.045,f.pin);
    rect(-.044,-.41,.088,.82,f.rib);
    rect(-.021,-.39,.042,.78,f.pin);
    g.restore();
  }
  function draw(line:GalleryLine,style:GalleryStyle,remove=false){
    g.setTransform(scale,0,0,scale,-u*scale,-v*scale);
    const span=new Set(remove?[]:line.span);
    for(let y=v;y<d;y++)for(let x=u;x<r;x++){
      const t=idx(w,x,y),other=s.d.exhibitAt[t],tile=other===e.id;
      const water=other&&s.d.byId.exhibit(other)?.tank;
      rect(x,y,1.01,1.01,tile?'#368b91':water?'#215865':w.path[t]?'#b19a73':'#3b634f');
      if(w.path[t]){
        rect(x+.034,y+.034,.932,.932,'#dcc79d');
        rect(x+.088,y+.074,.82,.04,'#f5dfbb');
      }else if(tile){
        rect(x+.013,y+.013,.974,.974,e.tank||wetAt(s,t)?(x+y)%2?'#52b8b0':'#55bcb4':(x+y)%2?'#83a569':'#89ac67');
        rect(x+.013,y+.013,.974,.04,e.tank?'#78d1c2':'#a2bc7b');
      }
      if(!tile){
        const otherBay=galleryAt(s,t);
        if(otherBay)drawBay(t,galleryStride(w.w,otherBay)===1,otherBay.style,false,true);
      }
      for(const p of s.d.propsAt.get(t)??[]){
        const a=tile?.142:.111;
        dot(p.x,p.y,a+.034,tile?'#1a6960':'#244536');
        dot(p.x-.02,p.y-.015,a,tile?'#92ce72':'#7f9f57');
        dot(p.x-.047,p.y-.04,a*.54,tile?'#e2e57d':'#a8bd6e');
      }
      if(s.d.buildingAt[t]){
        rect(x+.054,y+.054,.892,.892,'#684831');rect(x+.115,y+.115,.77,.72,'#bc7847');
        rect(x+.115,y+.115,.77,.23,'#f7c47e');
      }
    }
    for(const t of e.tiles){
      const i=tx(w,t),j=ty(w,t);
      const insideTank=(x:number,y:number)=>inside(w,x,y)&&s.d.exhibitAt[idx(w,x,y)]===e.id;
      for(const sign of [0,1]){
        if(!insideTank(i+sign*2-1,j))rect(i+sign-.042,j-.04,.084,1.08,'#e9fff4');
        if(!insideTank(i,j+sign*2-1))rect(i-.042,j+sign-.042,1.08,.084,'#e9fff4');
      }
    }
    if(!remove){
      const across=line.axis==='across';
      for(const t of line.span)drawBay(t,across,style,!!line.obstacle);
      for(const [i,door] of line.doors.entries()){
        const t=i?line.gallery.to:line.gallery.from;
        const x=tx(w,t)+(across?i:.5),y=ty(w,t)+(across?.5:i);
        dot(x,y,.4,'#153e42');dot(x,y,.32,(e.tank?door.open:door.linked&&!door.tank&&!door.next)?'#7af4c7':'#ffcc64');
        g.fillStyle='#14383e';g.font='bold .43px sans-serif';
        g.textAlign='center';g.textBaseline='middle';g.fillText(String(i+1),x,y+.03);
      }
    }
    for(const a of herd){
      g.save();g.translate(a.x,a.y);g.rotate(a.heading);
      g.fillStyle='#fdf5dd';g.strokeStyle=span.has(idx(w,Math.floor(a.x),Math.floor(a.y)))?'#204956':'#327575';
      g.lineWidth=.036;g.beginPath();
      g.moveTo(-.12,0);g.lineTo(-.31,-.13);g.lineTo(-.31,.13);g.closePath();
      g.ellipse(.042,0,.224,.122,0,0,Math.PI*2);g.stroke();g.fill();
      dot(.15,-.018,.024,'#173f49');g.restore();
    }
  }
  let down=false,last=-1;
  function point(ev:PointerEvent){
    const b=canvas.getBoundingClientRect();
    const x=u+Math.floor((ev.clientX-b.left)/b.width*(r-u));
    const y=v+Math.floor((ev.clientY-b.top)/b.height*(d-v));
    const t=inside(w,x,y)?idx(w,x,y):-1;
    const valid=s.d.exhibitAt[t]===e.id;
    canvas.style.cursor=valid?'pointer':'default';
    if(down&&valid&&last!==t){last=t;select(t);}
  }
  canvas.onpointerdown=ev=>{
    if(ev.button!==0)return;
    down=true;last=-1;canvas.setPointerCapture(ev.pointerId);point(ev);
  };
  canvas.onpointermove=point;
  canvas.onlostpointercapture=()=>{down=false;};
  canvas.onkeydown=ev=>{
    const i=['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].indexOf(ev.key);
    if(i<0)return;
    ev.preventDefault();ev.stopPropagation();cycle(i<2?-1:1);
  };
  return {canvas,draw};
}
