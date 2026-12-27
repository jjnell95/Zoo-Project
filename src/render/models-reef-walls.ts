// A room can touch another tank on every side. Model the submerged
// relief on both faces and keep it shallow enough to leave a swim lane.
import type { Fence, Works } from './models-barriers.ts';
import type { Kit } from './kit.ts';
import { facet, hoop, lathe, pipe, rod, upper, type V3 } from './models-util.ts';

type Rand=()=>number;
type Rock='coral'|'basalt'|'bank'|'ice';
const steel='#c7dbda',bronze='#d59d52',seal='#1B4851';

/** The keeper climbs up and over a sealed panel. A bright life ring
 * marks the access point even when the back wall is facing the camera. */
export function accessLadder({k,h}:Works){
  k.box(.43,.05,.42,seal,{p:[0,h+.019,.055],top:'#94babc'});
  for(const s of [1,-1]){
    const x=s*.142;
    k.add(pipe([[x,.04,.253],[x,h+.15,.253],[x,h+.22,.2],[x,h+.22,-.086],
      [x,h+.16,-.132],[x,h+.044,-.132]],[.018,.018,.018,.018,.018,.018],5),steel);
    for(const y of [.14,h-.4])k.box(.038,.04,.254,seal,{p:[x,y,.128]});
  }
  for(let i=0;i<13;i++)k.add(rod([-.14,.145+i*.179,.253],[.14,.145+i*.179,.253],.012,3),steel);
  k.add(hoop(.108,.108,.027,12,3),'#f2663a',{p:[0,h-.065,.292]});
  for(const s of [1,-1]){
    k.box(.057,.056,.056,'#fff4d9',{p:[s*.107,h-.065,.292]});
    k.box(.056,.057,.056,'#fff4d9',{p:[0,h-.065+s*.107,.292]});
  }
}
const pane=(t:Kit,h:number)=>t.sheet([[[-.5,.064,0],[.5,.064,0],[.5,h-.035,0],[-.5,h-.035,0]]],'#e8fffb');

const panorama:Fence={
  leaf:seal,
  run({k,t,h}){
    pane(t,h);
    k.box(1,.076,.144,seal,{p:[0,.038,0],top:'#7aaba9'});
    k.box(1,.028,.102,'#32636A',{p:[0,.085,0],top:steel});
    k.box(1,.04,.086,'#32636A',{p:[0,h-.02,0],top:'#ceece2'});
    k.box(1,.009,.088,bronze,{p:[0,h-.032,0]});
  },
  ends({k,h}){
    // Each bond is transparent all the way to the sill. Small steel shoes
    // close the mitres at turns without an upright through the viewing area.
    for(const s of [-1,1]){
      const f=1-s*.022;
      k.box(.165*f,.112*f,.165*f,seal,{p:[s*.5,.056,0],top:steel});
      k.box(.105*f,.045*f,.105*f,seal,{p:[s*.5,h-.019,0],top:'#ceece2'});
    }
  }
};

const porthole:Fence={
  leaf:seal,
  run({k,t,h}){
    pane(t,h);
    const r=.411,lo=.67,hi=h-.629;
    // The straight sections join two half circles. Build the bezel around
    // the aperture so only the glazing crosses the line of sight.
    for(const s of [-1,1]){
      k.box(.5-r,hi-lo,.149,'#1E4F57',{p:[s*(.5+r)*.5,(hi+lo)/2,0]});
      k.box(1,.048,.192,'#163844',{p:[0,s>0?h-.024:.024,0],top:'#78a292'});
      k.box(1,.025,.157,'#2C676A',{p:[0,s>0?h-.086:.086,0]});
      k.box(1,.012,.16,bronze,{p:[0,s>0?h-.112:.112,0]});
    }
    for(const s of [-1,1]){
      const face:V3[][]=[],cap:V3[][]=[],lip:V3[]=[];
      for(const d of [1,-1]){
        const y=d>0?hi:lo,top=d>0?h-.03:.03;
        const z=s*.0745;
        for(let i=0;i<=11;i++){
          const a=i*Math.PI/11,x=d*Math.cos(a)*r,b=y+d*Math.sin(a)*r;
          const p:V3=[x,b,z];
          if(i){
            const [u,v]=lip[lip.length-1];
            const band:V3[]=[[u,v,z],p,[x,top,z],[u,top,z]];
            face.push(s===1?band.reverse():band);
          }
          lip.push(p);
        }
        for(const x of [-1,1]){
          const side:V3[]=[[x*.5,y,z],[x*.5,top,z],[x*r,top,z],[x*r,y,z]];
          face.push(s*d*x===1?side:side.reverse());
        }
      }
      for(let i=0;i<lip.length;i++){
        const [x,y,z]=lip[i], [u,v]=lip[(i+1)%lip.length];
        cap.push([[x,y,0],[u,v,0],[u,v,z],[x,y,z]]);
      }
      upper(k,face,'#1E4F57');
      upper(k,s===1?cap.map(q=>q.reverse()):cap,'#163844');
      k.add(pipe([...lip,lip[0]],Array(lip.length+1).fill(.022),3),bronze);
      for(const x of [-.456,.456])for(const y of [lo,hi])k.box(.03,.03,.015,'#f4d79b',{p:[x,y,s*.08]});
    }
  },
  ends({k,h}){
    for(const s of [-1,1])k.box(.067,h+s*.003,.166,'#163844',{p:[s*.5,h/2,0],top:'#679493'});
  }
};

export const WALL_TONES={
  coral:['#6a6960','#827b66','#92846f','#ab9779','#bbab8c','#cfbea0','#e1d3b2'],
  bank:['#302e28','#413e2f','#50493c','#60533d','#726544','#797647','#a09e5e'],
  basalt:['#30363c','#39444b','#44515a','#525e60','#667377','#81897e','#9da899'],
  ice:['#326993','#4a87ac','#549abe','#7bb4d0','#9ccde0','#cfe8eb','#f4fbf6']
};

/** Basalt and glacier ice fracture vertically. Limestone and banks have
 * ledges that run across the grain. Y and depth vary together to leave
 * shadowed overhangs, with a continuous joint at each end of a section. */
function relief({k,h}:Works,kind:Rock,s:number,r:Rand){
  const vertical=kind==='basalt'||kind==='ice';
  const cols=vertical?9:5,rows=vertical?5:10,tones=WALL_TONES[kind];
  const bands=tones.map(():V3[][]=>[]);
  const phase=r()*5,slant=.4+r()*.4;
  const fault=Array.from({length:cols+1},()=>r());
  let last:V3[]=[];
  for(let j=0;j<=rows;j++){
    const row:V3[]=[],v=j/rows;
    const ledge=(j%2?.062:.006)+r()*.033;
    for(let i=0;i<=cols;i++){
      const u=i/cols,end=!i||i===cols;
      const lean=vertical?Math.sin(phase+slant*v*4)*.24:0;
      const x=u-.5+(end?0:(lean+(r()-.5)*(vertical?.24:.64))/cols);
      const dy=j===0?0:j===rows?(end?-.019:-r()*.042):
        (Math.sin(phase+u*3.1+v*5)*.22+(r()-.5)*.39)/rows;
      const front=vertical?(i%2?.027:.072)+fault[i]*.036+r()*.021:ledge+r()*.037;
      const z=end?.132:.066+front*(j===rows?.49:1);
      row.push([x,v*h+dy,s*z]);
      if(!j||!i)continue;
      const tone=.56+v*3.55+(vertical?fault[i]*1.6:j%2?-.5:1.25)+r()*.86;
      const n=Math.max(0,Math.min(tones.length-1,Math.floor(tone)));
      const quad=[last[i-1],last[i],row[i],row[i-1]];
      bands[n].push(s===1?quad:quad.reverse());
    }
    last=row;
  }
  for(let i=1;i<=cols;i++){
    const a=last[i-1],b=last[i];
    const top:V3[]=[a,b,[b[0],h,0],[a[0],h,0]];
    bands[6].push(s===1?top:top.reverse());
  }
  bands.forEach((q,i)=>upper(k,q,tones[i]));
}

function wrack(k:Kit,x:number,y:number,s:number,size:number,r:Rand,reed=false){
  const colors=reed?['#404c2a','#707d31','#97a652']:['#434b22','#697526','#988835'];
  for(let i=0;i<6;i++){
    const tilt=(i-2.5)*.29+r()*.19;
    const length=(.55+r()*.43)*size,dx=tilt*length*.58;
    const w=(.04+r()*.028)*size,base=.057,sign=i%2?1:-1;
    const a:V3=[x,y,s*base];
    const p:V3=[x+dx*.36,y+length*.4,s*(.205+r()*.046)];
    const m:V3=[p[0]-w,p[1]+w*tilt,p[2]+.01*sign];
    const n:V3=[p[0]+w,p[1]-w*tilt,p[2]-.01*sign];
    const v:V3=[x+dx,y+length*(reed?.69:1),s*(reed?.292:.185)+sign*.026];
    k.sheet([[a,m,v,n]],colors[i%3]);
  }
}
function dropOff({k}:Works,s:number,r:Rand){
  // Nested plate corals growing out from one ledge. Above them a cluster
  // of sponges with open mouths and dark throats catches the skylight.
  const x=r()*.5-.25,y=.235+r()*1.12,d=x<0?1:-1;
  for(let i=0;i<3;i++){
    const rad=.156+r()*.079-i*.025;
    const ring=lathe([[0,-.04],[.65,-.015],[1,.023],[.89,.041],[0,.026]],7,
      {wob:.096,seed:r()*1e4,flat:true});
    facet(k,ring,i===1?['#f2ca87','#c79054','#895c49']:['#e59d76','#c9664f','#864b46'],
      {p:[x+d*i*.102,y+i*.128,s*(.158-i*.021)],s:[rad,1,rad*.79],r:[-.12*s,0,(r()-.5)*.38]},.06,.555,.23);
  }
  for(let i=0;i<3;i++){
    const height=.117+r()*.114,rad=.031+r()*.026;
    const sponge=lathe([[.6,0],[1,.93],[.73,1],[.48,.65]],5,{wob:.11,flat:true,seed:r()*651});
    facet(k,sponge,['#ffce84','#cb6244','#722b31'],
      {p:[x+d*(.29+i*.064),y+.28,s*(.074+r()*.054)],s:[rad,height,rad],
        r:[s*(.27+r()*.45),0,-d*i*.195]},.04,.51,-.16);
  }
  wrack(k,-x,.02,s,.25+r()*.34,r);
}
function mangrove({k,h}:Works,s:number,r:Rand){
  const d=r()<.5?-1:1,x=d*(r()*.24+.04);
  const root=(a:number,b:number,c:number):V3=>[a*d,b,s*c];
  for(const t of [-1,1]){
    const left=.13+r()*.26,z=.185+r()*.043;
    const stem:V3[]=[[x,h-.102,s*.035],root(.16+t*.054,h-.312,z),root(t*.13,h-.676,z+.018),
      root(t*.28,h-1.1,z-.014),root(t*left,.6,z),root(t*(left+.04),.025,.063)];
    k.add(pipe(stem,[.088,.078,.064,.051,.041,.014],5),t===1?'#83583b':'#66462f',
      {top:'#997046'});
    for(let i=2;i<4;i++){
      const target=t*(i===2?.438:.025);
      k.add(pipe([stem[i],root(target,stem[i][1]-.32,z+.01),
        root(target+t*.03,stem[i][1]-.61,.055)],[.038,.022,.009],4),'#735139');
    }
  }
  for(let i=0;i<3;i++)wrack(k,(i-1)*.24,.035+i*.045,s,.256+r()*.325,r,true);
  wrack(k,x,h-.175,s,.266,r,true);
}
/** Ferns spring from shaded crevices on the landward face. */
function bankGarden({k,h}:Works,s:number,r:Rand){
  const x=(r()-.5)*.58;
  wrack(k,x,.03,s,.28+r()*.43,r,true);
  if(r()<.36)return;
  const y=.74+r()*(h-1.02);
  for(let i=0;i<5;i++){
    const a=(i-2)*.44,length=.34+r()*.53;
    const blade:V3[]=[];
    for(let j=0;j<=6;j++){
      const t=j/6,dx=Math.sin(a)*length*.38;
      const width=(1-t*.86)*(j%2?.056:.018);
      const point:V3=[-x+dx*t,y+t*.175-t*t*length,s*(.084+Math.sin(t*2.4)*.159)];
      for(const d of [-1,1])blade.push([point[0]+d*width,point[1]+d*width*dx,point[2]]);
    }
    const strips:V3[][]=[];
    for(let v=2;v<blade.length;v+=2)strips.push([blade[v-2],blade[v],blade[v+1],blade[v-1]]);
    k.sheet(strips,['#54783A','#7C9A41','#385E33'][i%3]);
  }
}
function cliff(kind:Rock):Fence{
  return {
    leaf:seal,
    run(w,_a,_b,r){
      const {k,h}=w;
      k.box(1,h-.042,.131,WALL_TONES[kind][2],{p:[0,(h-.042)*.5,0]});
      for(const s of [-1,1]){
        const wet=w.wet>0&&(s<0||w.wet===2);
        relief(w,kind,s,r);
        if(!wet&&kind!=='ice'){
          bankGarden(w,s,r);
          continue;
        }
        if(kind==='coral')dropOff(w,s,r);
        if(kind==='bank')mangrove(w,s,r);
        if(kind==='basalt'){
          for(let i=0;i<3;i++)wrack(k,(i-1)*.295,i<2?.03:.49+r(),s,.29+r()*.57,r);
        }
        if(kind==='ice'){
          for(let i=0;i<3;i++){
            const x=(i-1)*.32,height=.24+r()*.59;
            const icicle=lathe([[.19,0],[.83,.48],[1,.89],[.72,1],[0,1]],6,{wob:.14,flat:true,seed:r()*87});
            facet(k,icicle,['#fafffc','#b4d9e4','#8cbed7'],
              {p:[x,h-height,s*.054],s:[.214,height,.156],r:[0,r()*.327,0]});
          }
        }
      }
    },
    ends({k,h}){
      for(const s of [-1,1]){
        const core=lathe([[.128,0],[.13,h-.09],[.123,h-.018],[0,h-.008]],6,{phase:s*.42});
        k.add(core,WALL_TONES[kind][3],{p:[s*.5,0,0],top:WALL_TONES[kind][6]});
      }
    }
  };
}

export const AQUARIUM_WALLS={panorama,porthole,reef_wall:cliff('coral'),basalt_wall:cliff('basalt'),
  root_wall:cliff('bank'),glacier_wall:cliff('ice')};
