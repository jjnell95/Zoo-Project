// A small orthographic model of the starting land. This runs before a
// renderer exists, including on machines with no hardware acceleration.
// The survey, this view and the new zoo all read the same FreshLand.
import { clamp } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { along, sectionOf, sections, traceTrack, track } from '../core/track.ts';
import { planError, runAt, timetable } from '../core/transport.ts';
import type { StationRoof, TransitLine, World } from '../core/types.ts';
import { PATH_IDS, TERRAIN_IDS } from '../content/ids.ts';
import { STYLES } from '../content/architecture.ts';
import { PAINTS } from '../content/paints.ts';
import { PATHS } from '../content/paths.ts';
import { TERRAIN } from '../content/terrain.ts';
import { seedFrom, starterLines, type ZooDesign } from '../content/zoo-design.ts';
import { BASE_LEVEL, waterAt, type FreshLand } from '../sim/world.ts';
import { columns, sheets, side } from './art/index.ts';
import { printed } from './printed.ts';

type Pen=CanvasRenderingContext2D;
type Point=[number,number];
const rgb=(s:string)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
const hues=TERRAIN_IDS.map(id=>[rgb(TERRAIN[id].color),rgb(TERRAIN[id].colorB)]);
const props=new Map(sheets.prop.ids.map((id,i)=>[id,i]));
let trees:HTMLImageElement|undefined;
export async function loadTrees(){
  try {trees=await printed('prop');} catch { /* The model has its own fallback canopy. */ }
}

const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
// A scalar grid with a sample at every corner. x and y lie inside the plot.
function sample(grid:Float32Array,stride:number,x:number,y:number){
  const i=(y|0)*stride+(x|0),f=x%1;
  return lerp(lerp(grid[i],grid[i+1],f),lerp(grid[i+stride],grid[i+stride+1],f),y%1);
}

function surface(w:World,seed:number,cos:number,sin:number) {
  const n=w.w,m=n+1;
  const field=()=>new Float32Array(m*m);
  const h=field(),r=field(),g=field(),b=field(),wet=field();
  for(let i=0;i<m*m;i++)h[i]=(w.heights[i]-BASE_LEVEL)*.78;
  for(let y=0;y<m;y++)for(let x=0;x<m;x++){
    const i=y*m+x;
    const dx=h[x<n?i+1:i]-h[x?i-1:i],dy=h[y<n?i+m:i]-h[y?i-m:i];
    const light=1+.17*((cos+sin*.42)*dx+(cos*.42-sin)*dy)+.024*h[i];
    let sum=0;
    // Average across the surrounding ground, keeping the bank separate
    // from the water so a one-tile creek still has distinct edges.
    for(let v=Math.max(y-1,0);v<=Math.min(y,n-1);v++)for(let u=Math.max(x-1,0);u<=Math.min(x,n-1);u++){
      const t=v*n+u;
      if(waterAt(w,t)){wet[i]++;continue;}
      const [sun,shadow]=hues[w.terrain[t]],tone=.12+.32*hash2(u,v,seed);
      r[i]+=lerp(sun[0],shadow[0],tone)+10;
      g[i]+=lerp(sun[1],shadow[1],tone)+7;
      b[i]+=lerp(sun[2],shadow[2],tone);
      sum++;
    }
    wet[i]/=sum+wet[i];
    if(sum){r[i]*=light/sum;g[i]*=light/sum;b[i]*=light/sum;}
  }
  return {h,r,g,b,wet};
}

function model(w:World,width:number,height:number,turn:number,mini:boolean) {
  const n=w.w, angle=.61+turn*Math.PI/2;
  const cos=Math.cos(angle),sin=Math.sin(angle),span=Math.abs(cos)+Math.abs(sin);
  const tilt=mini?.52:.64;
  const scale=Math.min(width/(span*(mini?1:1.064)),height/(tilt*span+.24))/n;
  const cx=width*.5,cy=height*.5+scale*n*.009;
  const at=(x:number,y:number,z=0):Point=>[
    cx+scale*((x-n/2)*cos-(y-n/2)*sin),
    cy+scale*(tilt*((x-n/2)*sin+(y-n/2)*cos)-z)];
  return {n,cos,sin,span,cx,cy,at,tilt,scale,width,height};
}
type Model=ReturnType<typeof model>;

/** March along each projected column from the far edge. Higher ground
 * paints over the valley behind it. The bottom of each column reveals
 * the soil profile, including the shallows at the ends of a river. */
function relief(g:Pen,w:World,seed:number,m:Model) {
  const {n,width,height,scale,tilt,cx,cy,sin,cos,span}=m;
  const out=g.createImageData(width,height), pixels=out.data;
  const t=surface(w,seed,cos,sin),stride=n+1;
  const radius=n*span/2,step=1/(scale*tilt);
  const silt=n*scale*.045;
  for(let u=Math.max(0,Math.floor(cx-radius*scale));u<cx+radius*scale;u++){
    const off=(u+.5-cx)/scale;
    const x0=n*.5+off*cos,y0=n*.5-off*sin;
    const xa=-x0/sin,xb=(n-x0)/sin,ya=-y0/cos,yb=(n-y0)/cos;
    const start=Math.max(Math.min(xa,xb),Math.min(ya,yb)),stop=Math.min(Math.max(xa,xb),Math.max(ya,yb));
    if(start>=stop)continue;
    let prev=-1,water=false;
    for(let a=start;a<stop+step;a+=step){
      const depth=Math.min(stop,a),x=clamp(x0+depth*sin,0,n-.0001),y=clamp(y0+depth*cos,0,n-.0001);
      const h=sample(t.h,stride,x,y);
      const v=Math.floor(cy+scale*(depth*tilt-h));
      const grain=hash2(u,v,seed),dither=(grain-.5)*10;
      const sq=(y|0)*n+(x|0);
      const shore=.65*sample(t.wet,stride,x,y)+(waterAt(w,sq)?.35:0);
      water=shore>.475;
      let r:number,green:number,b:number;
      if(water){
        const sea=TERRAIN_IDS[w.terrain[sq]]==='salt',ripple=hash2(u/7,v,seed)*.9+grain*.1;
        const deep=clamp((shore-.48)*1.53+.18*ripple,0,1);
        r=lerp(115,sea?18:24,deep);
        green=lerp(227,sea?123:155,deep);
        b=lerp(209,sea?179:185,deep);
        if(ripple>.86||shore<.54){r+=78;green+=38;b+=31;}
      }else{
        r=sample(t.r,stride,x,y);
        green=sample(t.g,stride,x,y);
        b=sample(t.b,stride,x,y);
        if(shore>.15){const edge=clamp((shore-.15)*3.8,0,1);r=lerp(r,255,edge);green=lerp(green,230,edge);b=lerp(b,161,edge);}
      }
      for(let j=prev<0?v:Math.min(prev+1,v);j<=v;j++){
        const i=(j*width+u)*4;
        pixels[i]=r+dither;pixels[i+1]=green+dither;pixels[i+2]=b+dither;pixels[i+3]=255;
      }
      prev=v;
    }
    const light=off<(Math.sign(sin)*cos-Math.sign(cos)*sin)*n*.5?1:.74;
    for(let v=prev+1;v<cy+stop*scale*tilt+silt;v++){
      const d=(v-prev)/silt, k=(v-(cy+stop*scale*tilt))/silt, i=(v*width+u)*4;
      const band=k+.038*Math.sin(u*.035)+.022*Math.sin(u*.123);
      const variation=(hash2(u,v,seed)-.54)*20;
      const tone=light*(band>.74?.71:band>.61?1.03:band>.19?.9:1)+variation*.004;
      const grass=d<.13;
      pixels[i]=(water?29:grass?117:180)*tone;
      pixels[i+1]=(water?158:grass?158:109)*tone;
      pixels[i+2]=(water?193:grass?53:62)*tone;
      pixels[i+3]=255;
    }
  }
  g.putImageData(out,0,0);
  return t.h;
}

function dot(g:Pen,x:number,y:number,w:number,h:number,color:string) {
  g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,0,0,2*Math.PI);g.fill();
}
function shape(g:Pen,ink:string,...points:Point[]){
  g.fillStyle=ink;g.beginPath();for(const p of points)g.lineTo(...p);g.fill();
}
function ink(g:Pen,p:Path2D,color:string,width:number){
  g.lineWidth=width;g.strokeStyle=color;g.stroke(p);
}

function paving(g:Pen,m:Model,w:World,d:ZooDesign){
  const {n,scale:s,at}=m;
  for(let i=0;i<n*n;i++)if(w.path[i]){
    const x=i%n,y=Math.floor(i/n);
    shape(g,PATHS[PATH_IDS[w.path[i]-1]].color,at(x,y),at(x+1,y),at(x+1,y+1),at(x,y+1));
    const edge=new Path2D();
    if(!w.path[i-n]){edge.moveTo(...at(x,y));edge.lineTo(...at(x+1,y));}
    if(!w.path[i+n]){edge.moveTo(...at(x,y+1));edge.lineTo(...at(x+1,y+1));}
    if(!w.path[i+1]){edge.moveTo(...at(x+1,y));edge.lineTo(...at(x+1,y+1));}
    if(!w.path[i-1]){edge.moveTo(...at(x,y));edge.lineTo(...at(x,y+1));}
    ink(g,edge,'#51361daf',s*.19);ink(g,edge,d.border==='hedge'?'#397346':'#fff3c9',s*.098);
  }
}

function garden(g:Pen,m:Model,land:FreshLand,h:Float32Array,seed:number){
  const {n,scale:s,at}=m;
  const glints=new Path2D(),tussocks=new Path2D();
  for(let i=0;i<n*n;i++){
    const f=hash2(i,3,seed);
    if(f>.26||land.world.path[i])continue;
    const u=i%n+.25+.5*hash2(i,8,seed),v=(i/n|0)+.2+f*2;
    const [x,y]=at(u,v,sample(h,n+1,u,v));
    if(waterAt(land.world,i)){
      glints.moveTo(x-s*.26,y);glints.lineTo(x+s*.26,y);
      if(f<.11){glints.moveTo(x+.23*s,y+s*.24);glints.lineTo(x+.55*s,y+s*.24);}
    }else{
      const id=TERRAIN_IDS[land.world.terrain[i]];
      if(id!=='lawn'&&id!=='meadow'&&id!=='prairie')continue;
      tussocks.moveTo(x-.19*s,y-.13*s);tussocks.lineTo(x,y);tussocks.lineTo(x+s*.12,y-.21*s);
      if(id==='meadow'||f<.023){
        dot(g,x,y-.23*s,.102*s,.089*s,f<.09?'#feeb93':'#fff9d7');
        dot(g,x+.17*s,y,.073*s,.069*s,'#eb853d');
      }
    }
  }
  ink(g,tussocks,'#42702e59',s*.105);ink(g,glints,'#eafff6ac',s*.111);
  const cover=land.plants.map(({def,tile})=>{
    const k=hash2(tile,1,seed),l=hash2(7,tile,seed);
    const u=tile%n+.26+.48*k,v=(tile/n|0)+.26+.48*l;
    const [x,y]=at(u,v,sample(h,n+1,u,v));
    const size=['boulder','juniper','agave','philodendron','berry_bush'].includes(def)?1.31:3.28;
    const w=s*size*(.72+.46*k);
    const i=props.get(def);
    dot(g,x+.18*w,y+.01*w,w*.44,w*.16,'#14351b36');
    dot(g,x,y,w*.24,w*.102,'#102b186b');
    return {x,y,i,w};
  });
  cover.sort((a,b)=>a.y-b.y);
  for(const {x,y,w,i} of cover){
    if(trees&&i!==undefined)g.drawImage(trees,(i%columns)*side,Math.floor(i/columns)*side,side,side,x-.5*w,y-.83*w,w,w);
    else{
      dot(g,x,y-.3*w,w*.3,w*.35,'#236437');
      dot(g,x-w*.075,y-.41*w,w*.236,w*.26,'#659d32');
    }
  }
}

// A miniature of the gate and stations with the selected house colors.
function lodge(g:Pen,p:Point,s:number,color:string,trim:string,gate=false,roof?:StationRoof){
  g.save();g.translate(...p);g.scale(s,s);
  dot(g,.19,.04,1.32,.47,'#21362370');
  shape(g,'#452a26',[-1,-.84],[.38,-.69],[.36,.33],[-1,.09]);
  shape(g,trim,[-.94,-.8],[.31,-.66],[.31,.235],[-.94,.025]);
  shape(g,'#80432a',[.31,-.66],[1,-.79],[1,-.07],[.31,.33]);
  shape(g,'#193237',[-.69,-.76],[.02,-.66],[.02,.17],[-.69,.056]);
  shape(g,'#ffedac',[-1.19,-.88],[1.12,-1.06],[1.12,-.81],[.37,-.45],[-1.19,-.62]);
  shape(g,color,[-1.23,-.76],[-.47,-1.42],[.91,-1.28],[1.19,-.9],[.38,-.56]);
  shape(g,'#05262769',[.12,-.81],[.91,-1.28],[1.19,-.9],[.38,-.56]);
  shape(g,'#ffffff63',[-1.23,-.76],[-.47,-1.42],[.91,-1.28],[-.43,-1.29]);
  if(roof==='market'){
    for(let i=0;i<3;i++){
      const u=i*.45;
      shape(g,trim,[-1.08+u,-.76+.055*i],[-.4+u,-1.4+.044*i],[-.19+u,-1.38+.044*i],[-.87+u,-.73+.055*i]);
    }
  }else if(roof==='lodge'){
    shape(g,'#ffbd56',[-1.21,-.79],[-.45,-1.59],[.9,-1.46],[.24,-.63]);
  }else if(roof==='canopy'){
    shape(g,'#aee9f3',[-1.23,-.83],[-.45,-1.42],[.9,-1.25],[.24,-.68]);
    shape(g,'#fff7d7',[-1,-.8],[-.32,-1.36],[.12,-1.28],[-.63,-.77]);
  }else if(roof==='pavilion'){
    shape(g,color,[-.76,-1.26],[-.06,-1.78],[.73,-1.23],[.15,-1.08]);
    dot(g,-.06,-1.78,.11,.11,'#ffc248');
  }
  if(gate){
    g.fillStyle='#743725';g.fillRect(-.36,-2.25,.067,1.16);
    shape(g,'#ee642c',[-.31,-2.25],[.51,-2.01],[-.31,-1.76]);
    dot(g,-.32,-.72,.33,.33,'#543526');dot(g,-.32,-.76,.27,.27,'#ffd155');
  }
  g.restore();
}

function trains(g:Pen,m:Model,w:World,d:ZooDesign){
  const {at,n,scale:s}=m;
  for(const line of starterLines(d)){
    const color=PAINTS[line.color].hex,rail=line.kind==='monorail';
    const level=rail?1.6:2.9,beam=new Path2D(),shadow=new Path2D();
    for(let i=0;i<sections(line);i++){
      const edge=track(w,line,i),poles=Math.ceil(edge.length/(rail?6:14));
      for(let j=1;j<poles;j++){
        const pos=along(edge,j/poles),[x,y]=at(pos.x,pos.y);
        dot(g,x,y,s*.38,s*.19,'#27352c61');
        g.fillStyle='#4b473d';g.fillRect(x-s*.107,y-level*s,s*.214,level*s);
        g.fillStyle='#ffe8ae';g.fillRect(x-s*.098,y-level*s,s*.07,level*s);
      }
    }
    traceTrack(w,line,(u,v)=>{
      shadow.lineTo(...at(u+.61,v+.22));beam.lineTo(...at(u,v,level));
    });
    ink(g,shadow,'#1e281e48',s*(rail?.39:.19));
    for(const stop of line.stops){
      const u=stop.tile%n+.5,v=(stop.tile/n|0)+.5,p=at(u,v);
      g.fillStyle='#404039';g.fillRect(p[0]-.147*s,p[1]-level*s,s*.294,s*level);
    }
    ink(g,beam,'#233136',Math.max(1.8,s*(rail?.62:.28)));
    if(rail)ink(g,beam,'#fff7c9',Math.max(1.3,s*.47));
    ink(g,beam,color,Math.max(.8,s*(rail?.27:.14)));
    for(const stop of line.stops){
      lodge(g,at(stop.tile%n+.5,(stop.tile/n|0)+.5,level*.32),s*1.41,color,'#fff2c8',false,line.roof);
    }
  }
}

export function drawModel(canvas:HTMLCanvasElement,d:ZooDesign,land:FreshLand,turn=0,mini=false){
  const w=land.world,seed=seedFrom(d.seed);
  const g=canvas.getContext('2d')!,m=model(w,canvas.width,canvas.height,turn,mini);
  g.save();g.lineJoin=g.lineCap='round';
  const heights=relief(g,w,seed,m);
  paving(g,m,w,d);
  garden(g,m,land,heights,seed);
  const style=STYLES.find(s=>s.name===d.gate)??STYLES[0];
  lodge(g,m.at(m.n/2+.5,m.n-1.48),m.scale*(mini?2.04:2.33),PAINTS[style.paint[0]].hex,PAINTS[style.paint[1]].hex,true);
  trains(g,m,w,d);
  g.restore();
}


// Only this clear sheet changes while the timetable runs. The new zoo
// starts at tick zero, regardless of time spent looking at the model.
export function modelTraffic(canvas:HTMLCanvasElement,d:ZooDesign,w:World,turn:number){
  const m=model(w,canvas.width,canvas.height,turn,false),s=m.scale;
  const g=canvas.getContext('2d')!;
  g.clearRect(0,0,m.width,m.height);
  const routes=starterLines(d).filter(p=>p.open&&!planError(w,p)).map((p,id)=>{
    const line:TransitLine={...p,id,started:0,riders:0};
    return {line,times:timetable(w,line),color:PAINTS[line.color].hex};
  });
  if(!routes.length)return;
  return (tick:number)=>{
    g.clearRect(0,0,m.width,m.height);
    for(const {line,times,color} of routes){
      const rail=line.kind==='monorail';
      for(let c=0;c<times.cars;c++){
        const {run,progress}=runAt(times,0,c,tick);
        const i=sectionOf(line,run.from,run.to),forwards=i===run.from;
        const edge=times.tracks[i],p=along(edge,forwards?progress:1-progress);
        const dx=Math.cos(p.angle),dy=Math.sin(p.angle);
        const off=forwards?.28:-.28, x=p.x-dy*off,y=p.y+dx*off;
        const [u,v]=m.at(x,y,rail?1.6:2.9);
        g.save();g.translate(u,v);g.scale(s,s);
        if(rail){
          // The end cap, side panels, lights and roof all follow the
          // tangent of the curve, including nearly end-on views.
          const a=m.cos*dx-m.sin*dy,b=m.sin*dx+m.cos*dy;
          const point=(l:number,r:number,h:number):Point=>[a*l-b*r,(b*l+a*r)*m.tilt-h];
          const side=a<0?-.55:.55,front=b<0?-1.75:1.75;
          const panel=(l:number,r:number,h:number,k:number,ink:string)=>
            shape(g,ink,point(l,side,h),point(r,side,h),point(r,side,k),point(l,side,k));
          panel(-1.75,1.75,.07,1.4,'#272e2b');
          panel(-1.69,1.69,.15,1.34,color);
          panel(-1.69,1.69,.44,1.29,'#fff4c7');
          for(let j=0;j<5;j++)panel(-1.57+j*.65,-1.07+j*.65,.61,1.15,'#214049');
          shape(g,color,point(front,-.55,.1),point(front,.55,.1),point(front,.55,1.42),point(front,-.55,1.42));
          shape(g,'#233438',point(front,-.42,.57),point(front,.42,.57),point(front,.42,1.2),point(front,-.42,1.2));
          shape(g,'#fff9de',point(-1.75,-.55,1.39),point(1.75,-.55,1.39),point(1.75,.55,1.39),point(-1.75,.55,1.39));
          shape(g,color,point(-1,-.31,1.4),point(1,-.31,1.4),point(1,.31,1.4),point(-1,.31,1.4));
          for(const r of [-.27,.27])dot(g,...point(front,r,.35),.094,.085,forwards===(front>0)?'#fffade':'#f9977c');
        }else{
          g.fillStyle='#243638';g.fillRect(-.078,0,.158,.52);
          g.translate(0,1.06);
          g.fillStyle=color;g.beginPath();g.roundRect(-.8,-.72,1.6,1.5,.32);g.fill();
          g.lineWidth=.096;g.strokeStyle='#1b302c';g.stroke();
          g.fillStyle='#fff5d3';g.fillRect(-.71,-.52,1.42,.64);
          g.fillStyle='#193744';g.fillRect(-.61,-.47,.76,.5);g.fillRect(.25,-.47,.39,.5);
          shape(g,'#a6f0ffad',[-.57,-.04],[-.28,-.47],[.045,-.47],[-.3,-.04]);
          dot(g,0,.42,.094,.094,'#ffdea8');
        }
        g.restore();
      }
    }
  };
}
