// Beds and shelter openings face the positive Z edge. The undercuts
// are hollow all the way to the bedding, including the aquarium arches.
import type { LAND_HIDEAWAYS, WATER_HIDEAWAYS, BANK_DENS } from '../content/ids.ts';
import type { Kit } from './kit.ts';
import { log, type Build } from './models-parts.ts';
import { fern } from './models-houses.ts';
import { lathe, orb, rod, seeded, TAU, type V3 } from './models-util.ts';

const FOREST=['#385E33','#54783A','#7C9A41','#9CB34D'];
const STRAW=['#8B6132','#B78341','#CB9A52','#DAB567'];
const REEDS=['#8D793F','#B6A652','#C7B968','#8B984B'];
const TIDE=['#315C4A','#427654','#6A914A','#91AC51'];
const BARK='#704C35', WOOD='#A87C4D', ROPE='#DBC48E';
const SIDES=[-1,1];
const mix=(a:number,b:number,t:number)=>a+t*(b-a);
function bed(k:Kit,w:number,d:number,h=.027,tone='#A38254',y=0){
  k.add(lathe([[1,0],[.91,h*.84],[.68,h],[0,h*.84]],17,{seed:8,wob:.047}),tone,{p:[0,y,.02],s:[w,1,d]});
  const r=seeded(537);
  for(let i=0;i<24;i++){
    const a=r()*TAU,s=Math.sqrt(.8*r());
    k.add(rod([-.064,0,0],[.054,0,0],.0055,3),i%2?'#D0B372':'#866435',{
      p:[s*w*Math.cos(a),y+h*.95,.02+s*d*Math.sin(a)],r:[0,r()*TAU,0]});
  }
}
function rock(k:Kit,x:number,y:number,z:number,w:number,h:number,d:number,tone:string,seed:number,top?:string){
  k.add(lathe([[.82,0],[.99,.24],[.94,.61],[.72,.9],[.39,.99],[0,1]],9,
    {wob:.154,seed,stagger:true}),tone,{p:[x,y,z],s:[w,h,d],r:[0,Math.abs(w-d)>.14?.041*Math.sin(seed):seed*.4,0],top});
}

/** Folded blades in uneven fans, short fescues on scree or broad ribbons under water. */
function fan(k:Kit,p:V3,h:number,spread:number,n:number,palette:string[],seed:number,blade=.043){
  const r=seeded(seed),bands:V3[][][]=palette.map(()=>[]);
  for(let i=0;i<n;i++){
    const a=2.4*i+seed+.32*r(),x=Math.cos(a),z=Math.sin(a),size=h*(.56+.44*r()),lean=spread*(.29+.71*r());
    const w=blade*(.68+.32*r()),sway=lean*(r()-.5)*.53;
    const v=(u:number,e:number):V3=>{
      const reach=lean*(.2+.8*u*u),l=e*w*(.3+.69*Math.sin(u*2.75))+sway*Math.sin(3*u);
      return [p[0]+reach*x-z*l,p[1]+size*u*(1.16-.16*u)+Math.abs(e)*.007,p[2]+reach*z+x*l];
    };
    const j=Math.floor(r()*(palette.length-1));
    for(const s of SIDES)bands[j+(s===1?1:0)].push([v(0,0),v(0,s),v(.52,s),v(.52,0)],[v(.52,0),v(.52,s),v(1,0)]);
  }
  bands.forEach((b,i)=>{if(b.length)k.sheet(b,palette[i]);});
}

/** The opening and the outside of an eroded arch follow different curves.
 * Join them around both lips, with a softer band in the transition to shade. */
function tunnel(k:Kit,w:number,d:number,h:number,open:number,rise:number,skin:string[],inner:string,seed:number,
    power=.72,rough=.052){
  const strips=18,depth=8;
  const v=(i:number,j:number,u:number):V3=>{
    const a=Math.PI*i/strips,t=j/depth,ar=Math.sin(a),c=Math.cos(a);
    const groove=Math.sin(7*a+3*t+seed)+.55*Math.sin(12*t+3*a+seed);
    const ridge=Math.sin(Math.PI*t);
    const r=mix(open,w,u)*(1+rough*(groove*.65+.54*ridge));
    return [r*Math.sign(c)*Math.abs(c)**power,Math.pow(ar,power)*mix(rise,h,u)*(1+rough*(groove*.51+.57*ridge)),
      (2*t-1)*d*(1+rough*(Math.cos(5*a+seed+t*7)+.72*Math.sin(a*9+t*4))-.052*(1-u))];
  };
  const outside:V3[][][]=skin.map(()=>[]),lip:V3[][]=[],inside:V3[][]=[];
  for(let i=0;i<strips;i++){
    for(let j=0;j<depth;j++){
      const high=Math.sin(Math.PI*(i+.5)/strips),belt=.047*Math.sin(i*.9+j*.72+seed);
      outside[Math.min(skin.length-1,Math.floor(Math.max(0,high*.81+belt)*skin.length))].push(
        [v(i,j,1),v(i+1,j,1),v(i+1,j+1,1),v(i,j+1,1)]);
      inside.push([v(i,j,0),v(i,j+1,0),v(i+1,j+1,0),v(i+1,j,0)]);
    }
    for(const j of [0,depth]){
      outside[Math.min(skin.length-1,Math.floor(Math.sin(Math.PI*(i+.5)/strips)*skin.length))].push([v(i,j,.36),v(i+1,j,.36),v(i+1,j,1),v(i,j,1)]);
      lip.push([v(i,j,0),v(i+1,j,0),v(i+1,j,.36),v(i,j,.36)]);
    }
  }
  outside.forEach((q,i)=>{if(q.length)k.sheet(q,skin[i]);});
  k.sheet(inside,inner);k.sheet(lip,skin[0]);
}

/** Roots taper into angular buttresses, with a narrow strand splitting
 * off the main trunk at a different height on each side. */
function roots(k:Kit,submerged:boolean){
  const r=seeded(261);
  for(const side of SIDES){
    for(let i=0;i<5;i++){
      const z=-.66+i*.323;
      const p:V3[]=[[side*(.79+r()*.09),.01,z+r()*.115],[side*.73,.4,z-.1],[side*(.74-.14*r()),.703,z-.061],
        [side*.41,.86+.124*r(),z+.03],[-side*.07,1.027+.098*r(),z-.13]];
      k.tube(p,[.136,.091,.118,.139,.088],['#503C30','#684630','#7B5039'][i%3],{seg:8});
      k.tube([p[2],[side*.831,.4,z+.091],[side*.81,.094,z+.225],[side*.787,.006,z+.267]],
        [.052,.059,.041,.016],'#876749');
      k.tube([p[0],[side*.659,.31,z+.07],[side*.58,.698,z+.032],[side*.37,.798,z+.12]],
        [.021,.025,.037,.041],'#A37954',{seg:5});
    }
    for(let i=0;i<7;i++)rock(k,side*(.631+.22*r()),.004,-.81+1.58*r(),.077+.051*r(),.17*r()+.045,.132,
      submerged?'#64665A':'#806948',i*2+412);
    fan(k,[side*.811,0,.72],.401,.224,10,submerged?TIDE:FOREST,13+side);
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.289,z=(i%2-.5)*.721;
    k.tube([[x-.25,.874,z-.361],[x,1.081,z],[x+.208,1.023,z+.36]],[.096,.092,.069],'#73513B');
    fern(k,x,1.057,z,.228,6,i+672,submerged?TIDE:FOREST);
  }
}

const hollow:Build=({b})=>{
  tunnel(b,.402,.451,.554,.254,.4,[BARK,'#865735','#694630','#99683D'],'#39261E',552,.8,.084);
  for(let i=0;i<15;i++){
    const a=(i+.5)*Math.PI/15;
    const point=(z:number):V3=>[.4*Math.cos(a),.553*Math.sin(a)+.018*Math.sin(a*4+z*5),z];
    b.tube([point(-.394),point(-.11),point(.18),point(.41)],[.028,.037,.03,.016],
      i%3?'#65442D':'#AB784F',{seg:5});
  }
  b.tube([[.212,.4,0],[.3,.535,-.068],[.33,.635,-.09]],[.07,.057,.044],BARK);
  bed(b,.238,.347,.014);
  for(let i=0;i<7;i++)rock(b,-.205+i*.058,.485,.195*Math.sin(i),.116,.09,.167,FOREST[i%3],i+231);
  fern(b,-.132,.563,-.19,.143,6,138,FOREST);
  for(const side of SIDES)fan(b,[side*.371,0,.299],.204,.133,9,FOREST,side+7,.021);
};

const den:Build=({b})=>{
  tunnel(b,.91,.817,1.02,.57,.789,['#694532','#725037','#896748'],'#402E25',111);
  bed(b,.578,.774);
  rock(b,0,0,-.789,.907,.986,.184,'#3A2A21',91);
  roots(b,false);
  for(let i=0;i<11;i++){
    const x=(i-5)*.134;
    rock(b,x,.954-.55*x*x,-.378+.29*Math.sin(i*1.85),.255,.238,.33,FOREST[i%3],i+315);
  }
  fern(b,-.312,1.09,.29,.373,9,831,FOREST.slice(1));
  fern(b,.511,1,-.181,.365,7,293,FOREST.slice(1));
  for(let i=0;i<3;i++)fan(b,[-.34+i*.31,1.13,-.23],.269,.177,9,FOREST,27+i);
};

const amphora:Build=({b})=>{
  const clay='#AF603E',rim='#DC925D';
  // Wheel-thrown profile with an inner wall and a thick, worn lip.
  const wheel=(profile:[number,number][],color:string)=>b.add(lathe(profile,21,{wob:.015,seed:77}),color,
    {p:[0,.271,0],r:[Math.PI/2,0,0]});
  wheel([[0,-.445],[.147,-.445],[.175,-.413],[.184,-.364],[.254,-.19],[.297,.03],
    [.282,.111],[.223,.248],[.21,.317],[.227,.34]],clay);
  wheel([[.227,.338],[.239,.346],[.245,.385],[.232,.398],[.202,.389],[.194,.368]],rim);
  wheel([[.194,.368],[.188,.321],[.204,.248],[.253,.113],[.272,.03],[.235,-.19],[.15,-.38],[0,-.391]],'#603D31');
  for(const z of [-.085,.069,.1])wheel([[.299,z],[.303,z+.009],[.299,z+.021]],z<0?'#8D4A32':rim);
  for(const s of SIDES){
    b.tube([[s*.21,.305,.28],[s*.324,.367,.281],[s*.39,.379,.18],[s*.377,.346,.09],[s*.277,.313,.04]],
      [.038,.032,.026,.029,.041],clay,{seg:8});
    fan(b,[s*.254,0,-.264],.383,.192,7,TIDE,9+s,.029);
    for(let i=0;i<4;i++)rock(b,s*(.26+.021*i),.003,.28-.16*i,.094,.135-.018*i,.11,'#968870',651+s*i);
  }
};
function chimneys(k:Kit,p:V3,seed:number){
  const r=seeded(seed);
  for(let i=0;i<5;i++){
    const a=2.4*i,dx=Math.cos(a),dz=Math.sin(a),h=.084+.105*r();
    const body=lathe([[.032,0],[.048,h*.7],[.042,h],[.026,h*1.02],[.018,h*.811],[0,h*.65]],9,{seed:i,wob:.14});
    k.add(body,i%2?'#DB8B51':'#BD6442',{p:[p[0]+.097*dx,p[1],p[2]+.097*dz],r:[.27*dz,0,-.275*dx],top:'#F1BB79'});
  }
}
const coral:Build=({b})=>{
  tunnel(b,.904,.82,.889,.586,.611,['#795E5A','#927A6A','#A88475','#8B746B'],'#493D44',9,.61,.092);
  const r=seeded(52);
  for(const s of SIDES){
    for(let i=0;i<6;i++){
      const x=s*(.66+.164*r()),z=-.695+i*.237;
      rock(b,x,.005,z,.179,.35*r()+.165,.25,'#9C806F',i+28);
      // Thin foliose shelves sprout at different heights on the outside wall.
      for(let j=0;j<2;j++){
        const h=.28+.342*j+.139*r();
        b.add(lathe([[.052,0],[.194,.028],[.221,.061],[.18,.066],[.047,.055],[0,.042]],13,
          {wob:.142,seed:i*15+j}),['#B96D5D','#DB9072','#917D9A','#B490A6'][i%4],
          {p:[s*.801,h,z],r:[r()*.36,0,s*(r()*.35-.08)],top:i%4<2?'#E6AF8B':'#D5A4BE'});
      }
    }
    fan(b,[s*.777,.01,.825],.29,.161,7,TIDE,4+s);
    chimneys(b,[s*.418,.858,.197+s*.244],42+s);
  }
  for(let i=0;i<10;i++){
    const x=(r()-.5)*1.193;
    rock(b,x,.825-.18*x*x,r()*1.291-.74,.228,.126+r()*.101,.203,['#997D74','#786474','#B87376'][i%3],61+i,'#CC9A82');
  }
  chimneys(b,[-.123,.997,-.377],943);
};
const basalt=['#42484D','#5B6064','#676967','#505660'];
function lava(k:Kit,kelp:boolean){
  const l=kelp?.885:1.332,top=kelp?1.221:1.414;
  tunnel(k,1.32,l,top,.954,top-.31,basalt,'#272F38',22,.844,.074);
  const r=seeded(581);
  for(const s of SIDES){
    for(let i=0;i<10;i++){
      const z=(r()*2-1)*l;
      rock(k,1.19*s,.004,z,.207+r()*.157,.248+r()*.542,.222,basalt[i%4],i+s*85);
      if(kelp&&i<6){
        const x=1.284*s,u=-.713+i*.299,h=1.14+.571*r();
        for(let j=0;j<4;j++){
          const angle=TAU*r(),dx=.124*Math.cos(angle),dz=.119*Math.sin(angle);
          const leaf=(t:number,a:number):V3=>{
            const w=.058*(.29+Math.sin(t*3.11))*a;
            return [x+dx*t+.079*Math.sin(5*t+i)+w*Math.sin(angle+4*t),.021+h*t*(1-.125*j),
              u+dz*t+.054*Math.sin(8*t+i)+w*Math.cos(angle+4*t)];
          };
          k.sheet(Array.from({length:10},(_,n)=>[leaf(n/10,-1),leaf(n/10,1),leaf((n+1)/10,1),leaf((n+1)/10,-1)]),TIDE[j]);
        }
      }
    }
    for(let i=0;i<4;i++){
      const x=s*(i+.19)*.25;
      rock(k,x,top*(.92-x*x*.23),l*.44*Math.cos(6*i+s),.36,.173,.393,basalt[i],419+i);
    }
    fan(k,[s*1.136,0,l],.423,.267,13,TIDE,31+s);
    if(kelp)fan(k,[s*.633,1.029,-.247*s],.388,.218,14,TIDE,11+s);
  }
}
export const MARINE_SHELTERS:Record<typeof WATER_HIDEAWAYS[number],Build>={
  amphora,root_arch:({b})=>roots(b,true),reef_shelf:coral,kelp_tunnel:({b})=>lava(b,true),lava_tube:({b})=>lava(b,false),
};

const headland:Build=({b})=>{
  const r=seeded(721);
  tunnel(b,1.31,.851,1.375,.956,.991,basalt,'#2B3238',505,.56,.063);
  rock(b,0,0,-.773,1.312,1.42,.226,'#353E41',92);
  for(const s of SIDES){
    for(let i=0;i<7;i++){
      const h=1.628-i*.119+.068*(r()-.82);
      const x=s*(1.108+.182*r());
      const z=i*.229-.691;
      b.add(lathe([[.188,.003],[.208,.3],[.173,h*.91],[.151,h*.975],[.111,h],[0,h]],6,
        {seed:41+i,wob:.063}),basalt[(i+(s>0?1:0))%4],{p:[x,0,z],top:'#94958C'});
      if(i%2)fan(b,[x,h*.98,z],.194,.16,8,REEDS,21*i+s,.017);
    }
    for(let i=0;i<8;i++)rock(b,s*(.931+.477*r()),.002,.702+.17*r(),.145,.22*r()+.04,.146,
      i%3?'#797A72':'#AA9A80',735+i);
    fan(b,[s*1.093,0,.799],.307,.17,11,REEDS,s+42,.024);
  }
  for(let i=0;i<8;i++){
    const x=-.936+i*.273;
    rock(b,x,1.226-.2*x*x,-.2+r()*.72,.495,.172+r()*.207,.422,basalt[i%4],22+i,'#85887C');
  }
  bed(b,.968,.741,.032,'#BCAA83');
};
const mesa:Build=({b})=>{
  const ochre=['#A45838','#BB724A','#C58151','#D5915D','#E5AC70'];
  const layer=(x:number,y:number,z:number,w:number,d:number,t:number,i:number)=>{
    b.add(lathe([[.739,0],[.932,t*.184],[1,t*.572],[.915,t*.862],[.792,t],[0,t]],17,
      {flat:true,wob:.056,seed:41+i}),ochre[i%5],{p:[x,y,z],s:[w,1,d],top:ochre[Math.min(4,i%5+1)]});
  };
  // A recessed back wall runs behind the sandy bed. Beds of stone
  // follow the same sloping grain as the underside of the ledge.
  rock(b,0,0,-.847,1.357,1.115,.149,'#773E27',5);
  for(let i=0;i<8;i++){
    const at=(j:number,u:number):V3=>{
      const x=(j-5)*.212;
      return [x,u*.134+.017*Math.cos(.93*j+u*.38)+.026*x,-.715+.044*Math.cos(j*.63+u*.91)];
    };
    b.sheet(Array.from({length:10},(_,j)=>[at(j,i),at(j+1,i),at(j+1,i+1),at(j,i+1)]),
      ['#975036','#89482F','#AD6641','#975036','#773E27'][i%5]);
  }
  for(const s of SIDES){
    for(let i=0;i<7;i++){
      layer(s*(1.128+.046*Math.sin(i*2)),i*.144,-.059,.281+.107*Math.cos(i*.623),.844-.068*(i%3),.206,i+1);
    }
    for(let i=0;i<4;i++)rock(b,s*(.908+.138*i),0,.667+.161*Math.sin(2*i),.184,.207-.023*i,.189,ochre[i],89+i);
    fan(b,[s*1.209,0,.607],.491,.297,15,['#64783C','#8F9946','#B8AC50'],s+98,.048);
    fan(b,[s*1.321,0,-.682],.391,.228,8,REEDS,s+9);
  }
  // Separate ribbons of sediment run all the way across the overhang.
  for(let i=0;i<6;i++)layer(.025*Math.sin(i),.923+i*.094,-.06,1.475-.017*i,.976-.044*i,.154,i);
  bed(b,1.027,.766,.024,'#D7B482');
};

function post(k:Kit,x:number,z:number,h:number,pale=false){
  const dx=.046*Math.sin(z*41);
  k.tube([[x,0,z],[x-dx,.32*h,z-.031],[x+dx,.71*h,z-.024],[x,h,z]],
    [.086,.071,.082,.056],pale?'#AF8F66':BARK,{seg:8});
  for(const s of SIDES){
    k.tube([[x,.56*h,z],[x-.112*Math.sign(x),.79*h,z+.052*s],
      [x-.177*Math.sign(x),h,z+.226*s]],[.067,.052,.036],pale?'#C3A782':'#83603F');
  }
  for(let i=0;i<3;i++)k.cyl(.088,.09,.019,ROPE,{p:[x,.838*h+i*.022,z-.012],seg:10});
}
/** Rows of overlapping thatch, with an uneven lower edge. */
function thatch(k:Kit,w:number,d:number,y:number,h:number,palm=false){
  const r=seeded(55),straw=palm?['#425D2C','#63803B','#7E9A40','#95A747']:STRAW;
  const n=38;
  for(let j=0;j<4;j++){
    const v=(i:number,t:number):V3=>{
      const a=i*TAU/n,depth=.59+(.41-t),radius=.024+.955*((j+t)/4)**.764;
      const c=Math.cos(a),s=Math.sin(a),tx=Math.sign(c)*Math.abs(c)**.604,tz=Math.sign(s)*Math.abs(s)**.604;
      return [tx*w*radius,y+h*(1-.246*(j+t))+.066*depth+.016*Math.sin(i*13+j*17),tz*d*radius];
    };
    for(let i=0;i<n;i++){
      const p=v(i,0),q=v(i+1,0),m=v(i,1),o=v(i+1,1);
      k.sheet([[p,q,o,m]],straw[1+Math.floor(2.98*r())]);
      k.sheet([[m,o,[o[0]*.95,o[1]-.058,o[2]*.95],[m[0]*.95,m[1]-.058,m[2]*.95]]],straw[0]);
      if(j===3){
        for(const u of [.15,.53,.9]){
          const b:V3=[mix(m[0],o[0],u),mix(m[1],o[1],u),mix(m[2],o[2],u)];
          k.add(rod(b,[b[0]*1.026,b[1]-.021-.063*r(),b[2]*1.026],.012,3,.003),straw[1+i%3]);
        }
      }
    }
  }
  k.cyl(.041,.19,.122,straw[2],{p:[0,y+h-.035,0],seg:14});
  k.add(lathe([[.99,0],[.935,.048],[.076,h-.024],[0,h]],19,{wob:.016,seed:93,flat:true}),straw[0],
    {p:[0,y-.019,0],s:[w*.987,1,d*.981]});
}
const acacia:Build=({b})=>{
  for(const s of SIDES){
    for(const z of SIDES)post(b,1.147*s,z*.664,1.274);
    log(b,[1.202*s,1.265,-.918],[1.202*s,1.265,.918],.065,BARK);
    log(b,[-1.304,1.277,.675*s],[1.304,1.277,.675*s],.068,WOOD);
    fan(b,[1.313*s,0,-.31],.61,.274,14,REEDS,s+42,.028);
    fan(b,[1.231*s,0,.61],.274,.203,13,REEDS,s+57,.022);
  }
  thatch(b,1.526,1.037,1.261,.553);
  bed(b,1.168,.791);
};
const cedar:Build=({b})=>{
  for(const s of SIDES){
    log(b,[.856*s,0,.352],[.856*s,1.159,.352],.078,BARK);
    for(let i=0;i<4;i++)log(b,[.858*s,.09+.16*i,-.374],[.858*s,.09+.16*i,.281-i*.035],.087,WOOD);
  }
  for(let i=0;i<5;i++)log(b,[-.974,.101+.164*i,-.374],[.974,.101+.164*i,-.374],.094,i%2?BARK:WOOD);
  for(let i=0;i<14;i++){
    const x=(i-6.5)*.142;
    b.box(.143,.084,1.132,i%2?'#704E35':'#88613E',{p:[x,.997,0],r:[-.332,0,0]});
    b.box(.144,.08,1.067,FOREST[i%3],{p:[x,1.054,0],r:[-.332,0,0]});
    fan(b,[x,1.095+.123*Math.sin(i),.381*Math.sin(i)],.113,.082,6,FOREST,i+177,.019);
  }
  for(const z of SIDES)log(b,[-1.023,.987+.167*z,.504*z],[1.023,.987+.167*z,.504*z],.053,BARK);
  bed(b,.744,.326);
};

const strand:Build=({b})=>{
  const sail=(a:number,c:number):V3=>[a*.862,.993+.31*Math.pow(a*c,2)+.062*a*c+.023*(a*a+c*c),c*.838];
  for(const x of SIDES)for(const z of SIDES){
    const tip=sail(x,z);
    const p:V3[]=[[x*.782,.004,z*.711],[.853*x,.52,.794*z],[.81*x,.834,.813*z],[tip[0],tip[1]+.065,tip[2]]];
    b.tube(p,[.078,.059,.064,.045],'#B29D7D',{seg:8});
    b.tube([p[1],[x*.906,.797,z*.657],[x*.932,.952,z*.586]],[.045,.029,.023],'#C2AF90');
    b.cyl(.062,.069,.058,'#8A694A',{p:tip});
    if(z===-1){
      for(let n=0;n<7;n++)log(b,[x*.819,n*.11+.06,-.786],[x*.839,n*.11+.079,.167-n*.087],.055,n%2?'#B5A582':'#A89376');
      fan(b,[x*.884,0,-.372],.63,.211,18,REEDS,26+x,.019);
    }else{
      for(let i=0;i<3;i++)rock(b,x*(.768+i*.067),0,.773-.168*i,.145,.141+.079*i,.131,'#8F8C82',15+i);
      fan(b,[x*.749,0,.683],.4,.227,12,REEDS,589+x,.016);
    }
  }
  for(let i=0;i<14;i++){
    const a=i/7-1,c=(i+1)/7-1;
    for(let j=0;j<12;j++){
      const y=j/6-1,z=(j+1)/6-1;
      b.sheet([[sail(a,y),sail(c,y),sail(c,z),sail(a,z)]],j===0||j===11||!i||i===13?'#477C72':i%2?'#ECDDBB':'#E6D3AD');
    }
    for(const s of SIDES){
      b.add(rod(sail(a,s),sail(c,s),.013),ROPE);
      b.add(rod(sail(s,a),sail(s,c),.013),ROPE);
    }
  }
  bed(b,.729,.762,.018,'#CEB990');
};

const bamboo:Build=({b})=>{
  const r=seeded(72);
  for(const s of SIDES){
    for(let i=0;i<7;i++){
      const x=s*(.773+r()*.127),z=-.8+i*.254;
      const h=1.294+r()*.251;
      const p:V3[]=[[x,.003,z],[x*.989,.439,z],[x*.918,.974,z],[x*.66,h*.922,z],[x*.18,h,z]];
      b.tube(p,[.042,.038,.032,.027,.018],i%2?'#6E833C':'#80963A',{seg:7});
      for(let j=0;j<4;j++){
        const a=p[j],c=p[j+1];
        const at=(t:number):V3=>[mix(a[0],c[0],t),mix(a[1],c[1],t),mix(a[2],c[2],t)];
        for(const u of [.36,.94])b.add(rod(at(u),at(u+.043),.047-j*.005,6),'#AAB853');
      }
      for(let j=2;j<=4;j++){
        const a=p[j];
        for(let u=0;u<6;u++){
          const t=TAU*r(),dx=Math.cos(t),dz=Math.sin(t),l=.122+r()*.208;
          const point=(v:number,w:number):V3=>[a[0]+dx*v*l-dz*w,a[1]+(.19*r()-.01)*v,a[2]+dz*v*l+dx*w];
          b.sheet([[a,point(.49,-.037),point(1,0),point(.57,.025)]],FOREST[(u+j)%4]);
        }
      }
    }
    fan(b,[s*.853,.004,.631],.471,.224,14,FOREST,63+s);
    fern(b,s*.678,.005,-.681,.38,8,812+s);
  }
  for(let i=0;i<7;i++)log(b,[-.833,i*.129+.071,-.823],[.833,i*.129+.071,-.82],.063,'#818B47');
  bed(b,.671,.68);
};
/** Layers of mud over a dry chamber, tapering to a small front door.
 * Sticks follow the slope of the shell. Leave the upper lip clear for
 * the fresh branches brought in by the family. */
const lodge:Build=({b})=>{
  const r=seeded(3097);
  const shell=(a:number,z:number,out=0,inner=false):V3=>{
    const y=Math.max(0,Math.sin(a)),x=Math.cos(a),d=z*z;
    const ripple=.018*Math.sin(9*a+8*z)+.014*Math.sin(14*z-4*a);
    const w=inner?.527-.076*d:.945-.35*d+ripple+out;
    const h=inner?.53-.07*d:.926-.343*d+ripple+out;
    return [w*Math.sign(x)*Math.abs(x)**.86,h*y**.83,z*.858];
  };
  const mud=['#493624','#62452D','#755033','#8D6843'],clay:V3[][][]=mud.map(()=>[]);
  for(let i=0;i<19;i++){
    const a=i*Math.PI/19,c=(i+1)*Math.PI/19;
    for(let j=-6;j<6;j++){
      const z=j/6,q=(j+1)/6;
      const tone=Math.sin(a)*.96+r()*.23;
      clay[tone<.46?1:tone<.97?2:3].push([shell(a,z),shell(c,z),shell(c,q),shell(a,q)]);
      clay[0].push([shell(a,z,0,true),shell(a,q,0,true),shell(c,q,0,true),shell(c,z,0,true)]);
    }
    for(const z of SIDES)clay[1].push([shell(a,z),shell(a,z,0,true),shell(c,z,0,true),shell(c,z)]);
  }
  clay.forEach((q,i)=>b.sheet(q,mud[i]));
  rock(b,0,0,-.816,.666,.597,.179,'#503725',27);
  bed(b,.55,.716,.031,'#976843');
  const wood=['#8F5E3A','#795031','#926841','#633C2A','#725038','#9B7850','#A77845'];
  // Criss-crossing poles, thin shoots and snapped-off ends.
  for(let i=0;i<91;i++){
    const z=r()*1.97-.985;
    const a=i%2?r()*1.21:Math.PI-r()*1.21;
    const da=(.41+.53*r())*(a>Math.PI/2?-1:1);
    const dz=(z>0?-1:1)*(.36+.69*r());
    const p:V3[]=[];
    const off=.025+r()*.037;
    for(const t of [0,.33,.66,1]){
      const h=a+da*(i%4?t:t*.22);
      p.push(shell(h,z+dz*t,off+.013*r()));
    }
    const size=.014+r()*.029;
    b.tube(p,[size,size*.91,size*.84,size*.77],wood[i%7],{seg:5});
    if(i%3===0){
      const q=shell(a+da*.42,z+dz*.89,off+.048);
      b.add(rod(p[2],q,size*.58,4,size*.37),wood[(i+2)%7]);
    }
    if(i%5===0) b.add(orb(size*.87,5,2),'#D5AC73',{p:p[0]});
  }
  // The two crossing poles immediately above the entry catch loose
  // branches before they slide all the way back into the pond.
  for(const s of SIDES){
    b.tube([[s*.675,.018,.819],[s*.508,.43,.856],[s*.244,.529,.899],[-s*.463,.58,.806]],
      [.049,.043,.041,.026],s>0?'#6B452A':'#84552D',{seg:7});
    for(let i=0;i<10;i++){
      const a=(i/9)*1.56;
      const x=s*(.631+.27*Math.sin(a*2)),z=.891-a;
      rock(b,x,.003,z,.083+.068*r(),.078+.11*r(),.146,FOREST[i%3],49+i);
      if(i%3!==1)fan(b,[x,.02,z],.211+.293*r(),.16,8,FOREST,87+i,.024);
    }
  }
};

/** A riverbank undercut, with a fan of exposed roots arching over
 * the entrance. A sand sill runs out between the two clumps of ferns. */
const holt:Build=({b})=>{
  const r=seeded(6734);
  tunnel(b,.915,.742,.87,.564,.584,['#715038','#926D47','#537336'],'#4C3523',461,.71,.053);
  rock(b,0,.001,-.687,.881,.851,.249,'#62452F',351);
  bed(b,.649,.887,.022,'#C8A26E');
  for(let i=0;i<36;i++){
    const a=r()*TAU,k=Math.sqrt(r());
    const x=.797*k*Math.cos(a),z=.729*k*Math.sin(a);
    const y=.845-.423*x*x;
    rock(b,x,y-.061,z,.149+r()*.088,.115+.101*r(),.186,FOREST[i%3],i+228);
    if(i%3===0)fan(b,[x,y+.031,z],.235+r()*.133,.153,8,FOREST,i+851,.021);
  }
  for(const s of SIDES){
    const x=s*.428,y=.875,z=.321*s;
    const a:V3=[x,y,z];
    b.tube([a,[x+s*.058,1.047,z+.061],[x+s*.132,1.228,z+.026]],
      [.234,.149,.106],BARK,{seg:9});
    for(let i=0;i<8;i++){
      const w=i%4===0?-1:1;
      const f=.868-i*.121+z*.165;
      const p:V3=[s*(.65+r()*.151),.016,w*f];
      const m:V3=[s*(.688+.176*r()),.437,p[2]*.96];
      const t:V3=[s*(.41+.218*r()),.836,p[2]*.874+z*.17];
      b.tube([[x,1.082,z+.045],t,m,p],[.083,.067,.048,.018],i%2?'#845237':'#68412E',{seg:6});
      b.tube([m,[s*.845,.214,p[2]+.116],[s*.941,.002,p[2]+.176]],
        [.029,.018,.012],BARK,{seg:5});
    }
    for(let i=0;i<6;i++)rock(b,s*(.59+r()*.323),.002,.775+r()*.163,.107,.09,.117,'#9D8564',i+191);
    fern(b,s*.789,.008,.684,.381,7,s+248);
    fern(b,s*.58,.898,.342*s-.027,.285,7,s+631);
    fan(b,[s*.741,.01,-.607],.547,.231,10,FOREST,s+811);
  }
};

const rookery:Build=({b})=>{
  const r=seeded(22);
  for(let i=0;i<22;i++){
    const x=(i-10.5)*.084,z=-.334+r()*.05,h=.366+r()*.427;
    b.add(rod([x,0,z],[x+.021,h,z],.009,5),'#797B34');
    if(i%2)b.add(rod([x+.018,h-.096,z],[x+.022,h+.052,z],.026,6),'#714424');
    if(i%3===0)fan(b,[x,0,z],.541,.191,8,REEDS,7+i,.024);
  }
  for(const s of SIDES){
    fan(b,[s*.84,0,.023],.67,.23,14,REEDS,s+230);
    const x=s*.427,z=.071;
    b.add(lathe([[.25,0],[.345,.09],[.353,.141],[.287,.163],[.211,.07],[0,.037]],18,{seed:88,wob:.059}),STRAW[1],{p:[x,0,z]});
    for(let j=0;j<57;j++){
      const a=r()*TAU,y=.03+r()*.119;
      const p=(v:number):V3=>[x+.343*Math.cos(a+v),y+.026*Math.sin(6*v+j),z+.344*Math.sin(a+v)];
      b.add(rod(p(-.32),p(.32),.011,4),STRAW[j%4]);
    }
  }
};
const deck:Build=({b})=>{
  for(const s of SIDES){
    log(b,[.687*s,0,-.657],[.687*s,1.311,-.657],.089,BARK);
    log(b,[.687*s,0,.298],[.687*s,1.311,.298],.085,BARK);
    log(b,[-.797,.327,.526*s-.216],[.796,.327,.526*s-.216],.058,WOOD);
    for(let i=0;i<4;i++)log(b,[.681*s,.496+i*.116,-.704],[.681*s,.496+i*.116,.225],.058,WOOD);
    fern(b,s*.742,.001,.418,.361,9,781+s,FOREST.slice(1));
  }
  for(let i=0;i<11;i++)b.box(.136,.088,1.199,i%2?WOOD:'#B38B56',{p:[(i-5)*.141,.387,-.217]});
  for(let j=0;j<=7;j++)log(b,[-.461,.414-j*.047,.425+j*.069],[.461,.414-j*.047,.425+j*.069],.053,WOOD);
  thatch(b,.98,.974,1.28,.51,true);
  bed(b,.568,.38,.034,'#DBB264',.431);
};

const earth:Build=({b,g})=>{
  tunnel(b,.911,.82,1.124,.564,.762,['#796148','#987556','#8F6C49'],'#503625',927,.76,.078);
  const r=seeded(285);
  rock(b,0,0,-.704,.93,1.142,.281,'#503522',922);
  for(let i=0;i<36;i++){
    const x=r()*1.58-.79,z=r()*1.356-.678,y=1.042-.651*x*x;
    rock(b,x,y-.092,z,.194,.249,.236,FOREST[i%4],i+97);
    if(i%2)fan(b,[x,y+.075,z],.237,.144,8,FOREST,72+i,.026);
    if(i%4===0){
      b.add(rod([x,y+.089,z],[x,y+.233,z],.009,4),'#617936');
      for(let j=0;j<5;j++){
        const a=j*TAU/5;
        b.add(orb(.022,5,3),i%3?'#FFF1B8':'#FFD359',{p:[x+.028*Math.cos(a),y+.24,z+.028*Math.sin(a)],s:[1,.43,1]});
      }
    }
  }
  for(let i=0;i<=14;i++){
    const a=i*Math.PI/14,x=.64*Math.cos(a),y=.833*Math.sin(a);
    rock(b,x,y-.035,.785,.112,.182,.146,i%3?'#BA9D79':'#AE8864',i*43);
  }
  for(const s of SIDES){
    fern(b,s*.773,0,.723,.29,7,s+16);
    b.box(.091,.141,.079,BARK,{p:[.781*s,.551,.914]});
    g.box(.08,.09,.042,'#FFCF72',{p:[.781*s,.553,.967]});
  }
  bed(b,.592,.722);
};

const garden:Build=({b,t,g})=>{
  const steel='#346258',light='#5C8874';
  // A glazed barrel roof on a low stone plinth.
  const at=(i:number,z:number):V3=>[1.397*Math.cos(Math.PI*i/16),1.153+.913*Math.sin(Math.PI*i/16),z];
  for(let j=0;j<=6;j++){
    const z=-.921+j*.307;
    for(let i=0;i<16;i++){
      b.add(rod(at(i,z),at(i+1,z),j%3?.016:.035,6),j%3?light:steel);
      if(j<6)t.sheet([[at(i,z),at(i+1,z),at(i+1,z+.307),at(i,z+.307)]],'#AFCDB6');
    }
    for(const s of SIDES)b.box(.061,.981,.062,steel,{p:[s*1.397,.667,z]});
  }
  for(let i=0;i<=16;i+=2)b.add(rod(at(i,-.96),at(i,.96),.028,6),steel);
  for(const s of SIDES){
    b.box(.174,.23,1.936,'#A8987E',{p:[1.389*s,.115,0]});
    t.box(.016,.922,1.84,'#AAC9BB',{p:[1.393*s,.691,0]});
    for(let j=0;j<6;j++){
      const z=-.77+j*.295;
      fern(b,1.149*s,.002,z,.282,5,j+52,FOREST.slice(1));
      fan(b,[1.221*s,0,z],.641,.168,9,FOREST,j+329);
    }
    b.box(.063,1.152,.074,steel,{p:[.892*s,.576,.921]});
    b.box(2.827,.078,.062,steel,{p:[0,1.164,.921*s]});
    b.box(.532,.314,.141,'#BEB297',{p:[1.146*s,.157,.919]});
    t.box(.487,.832,.012,'#B4DAC2',{p:[1.142*s,.721,.918]});
    g.add(orb(.077,9,5),'#FFDA80',{p:[s*.897,1.098,.983]});
    for(let i=0;i<16;i++){
      const p=at(i,.921*s),q=at(i+1,.921*s);
      t.sheet([[p,q,[q[0],1.152,q[2]],[p[0],1.152,p[2]]]],'#B8D8C8');
      if(i%2)b.add(rod(p,[p[0],1.15,p[2]],.017),steel);
    }
  }
  b.box(2.764,.25,.143,'#AE9D82',{p:[0,.125,-.92]});
  t.box(2.763,.945,.017,'#ACD1BD',{p:[0,.685,-.924]});
  for(let j=0;j<6;j++)b.box(.053,1.131,.057,steel,{p:[(j-2.5)*.412,.58,-.924]});
  bed(b,.997,.787);
};

const longhouse:Build=({b,g,t})=>{
  const copper=['#405C4B','#42604F','#52695A','#4B6B5B'];
  for(const s of SIDES){
    for(let i=0;i<=4;i++){
      const z=(i-2)*.637;
      log(b,[s*1.784,0,z],[s*1.784,2.116,z],.117,BARK);
      b.box(.295,.332,.291,'#7A7665',{p:[s*1.784,.166,z]});
      log(b,[s*1.79,1.69,z],[s*1.447,2.192,z],.075,WOOD);
      log(b,[s*1.954,2.046,z],[s*.313,2.684,z],.091,WOOD);
    }
    for(let i=0;i<19;i++)b.box(.079,1.728,.144,i%3?WOOD:'#966842',{p:[s*1.81,.899,(i-9)*.15]});
    for(const y of [.891,1.782,2.016])b.box(.151,.098,2.817,BARK,{p:[s*1.798,y,0]});
    t.box(.025,.299,2.61,'#D5D5AB',{p:[s*1.804,1.878,0]});
    for(let i=0;i<7;i++){
      b.box(.13,2.261,.085,i%2?'#94663B':'#AB7A4D',{p:[s*(1.134+i*.137),1.153,1.322]});
      fern(b,s*(1.196+i*.088),.005,1.391,.221,5,i+93);
    }
    b.box(.169,2.391,.183,BARK,{p:[s*1.042,1.196,1.349]});
    b.box(.154,.343,.14,BARK,{p:[s*1.301,1.822,1.41]});
    g.box(.136,.245,.133,'#F6C268',{p:[s*1.301,1.822,1.458]});
    for(let i=0;i<20;i++){
      const z=(i-9.5)*.154;
      b.box(1.96,.081,.157,copper[i%4],{p:[s*1.184,2.408,z],r:[0,0,-s*.364]});
      b.box(.493,.072,.159,copper[i%4],{p:[s*.213,2.916,z],r:[0,0,-s*.334]});
    }
    t.box(.062,.287,2.93,'#EEE4C2',{p:[s*.343,2.733,0]});
    for(let i=0;i<8;i++)b.box(.092,.319,.068,BARK,{p:[s*.347,2.728,(i-3.5)*.412]});
    for(const z of [-1.507,1.507]){
      log(b,[s*2.058,2.017,z],[s*.308,2.684,z],.057,WOOD);
      log(b,[s*.455,2.824,z],[0,2.992,z],.046,WOOD);
    }
  }
  for(let i=0;i<26;i++)b.box(.141,2.113,.111,i%3?BARK:'#855936',{p:[(i-12.5)*.142,1.056,-1.346]});
  b.box(3.771,.135,.147,BARK,{p:[0,2.173,1.303]});
  b.sheet([[[-1.811,2.15,1.301],[-.378,2.682,1.301],[.378,2.682,1.301],[1.811,2.15,1.301]]],WOOD);
  bed(b,1.588,1.141,.038);
};

const dunes:Build=({b,g})=>{
  const sand=['#B77D52','#DDAB78','#DFB781','#E6BE87'];
  tunnel(b,2.376,1.347,3.131,1.902,2.641,sand,'#AE7852',14,.61,.006);
  for(let i=0;i<5;i++){
    const z=-1.308+i*.654;
    for(let j=0;j<20;j++){
      const arch=(n:number):V3=>{
        const a=n*Math.PI/20,c=Math.cos(a);
        return [2.377*Math.sign(c)*Math.abs(c)**.61,3.142*Math.sin(a)**.61,z];
      };
      b.add(rod(arch(j),arch(j+1),.074,7),'#E9C890');
    }
  }
  for(const s of SIDES){
    for(let i=0;i<7;i++)rock(b,s*(1.989+.313*Math.sin(i*2)),0,-1.209+.382*i,.292,.476+.18*Math.cos(i),.289,
      i%2?'#B88558':'#D6A875',i*43);
    fan(b,[s*2.292,0,1.041],.784,.313,19,REEDS,721+s);
    b.box(.194,.569,.132,'#834E2E',{p:[s*2.058,1.183,1.371]});
    g.box(.136,.406,.089,'#FFC264',{p:[s*2.058,1.203,1.447]});
  }
  b.box(3.958,2.014,.109,'#8E5E44',{p:[0,1.007,-1.248]});
  bed(b,1.922,1.272,.041,'#D2AD74');
};
export const LAND_SHELTERS:Record<typeof LAND_HIDEAWAYS[number]|typeof BANK_DENS[number],Build>={
  beaver_lodge:lodge,otter_holt:holt,
  savanna_thatch:acacia,cedar_break:cedar,strand_shelter:strand,bamboo_bower:bamboo,
  hollow_cedar:hollow,root_den:den,basalt_cave:headland,mesa_overhang:mesa,reed_rookery:rookery,
  canopy_nest:deck,winter_garden:garden,earth_lodge:earth,forest_hall:longhouse,dune_hall:dunes,
};
