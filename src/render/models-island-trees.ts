// Evergreen crowns, flowers and fruits. Heights are set by the catalogue,
// so all three forms share the same bough and animal reach.
import type { ISLAND_TREES } from '../content/ids.ts';
import { bark, wood, type Grow } from './models-trees.ts';
import { crown, ramp, rgb, type Plant } from './models-foliage.ts';
import { orb, pipe, rod, TAU, type Tones, type V3 } from './models-util.ts';
import { jade, lime, ray, root } from './models-wild.ts';

const jungle:Tones=['#9CC74B','#317846','#123C34'],emerald:Tones=['#73BD6A','#23734D','#0D3C34'],
  grey:Tones=['#B4CF73','#508762','#254F4A'];
const canopies={
  // Bark, leaf, tones, trunk radius, fork, crown centers, radii and height
  rainbow_gum:['#A89365','silver',grey,.107,1.233,1.783,2.557,.369,.296,.37],
  moreton_fig:['#88674B','fig',jungle,.159,.971,1.451,1.9,.357,.386,.339],
  golden_shower:['#6A4734','compound',lime,.071,.75,1.126,1.526,.355,.262,.234],
  silk_tree:['#80604F','compound',jade,.079,.654,.997,1.26,.4,.342,.197],
  frangipani:['#9E876C','broad',emerald,.061,.316,.74,.973,.279,.203,.2],
  bottlebrush:['#775540','silver',grey,.056,.271,.498,.839,.238,.211,.245],
  lychee:['#76503C','broad',jungle,.076,.488,.818,1.184,.308,.265,.251],
} as const;
type Broad=keyof typeof canopies;

function blooms(k:Plant,id:Broad,p:V3,a:number,r:()=>number){
  const dir=ray(a,1,.6);
  if(id==='golden_shower'){
    // Chains of blooms hang from the rim, with the youngest flowers at the tip.
    const l=.23+r()*.18;
    for(let i=0;i<5;i++){
      const at=ray(a,.034*Math.sin(i*1.4),-.25*l*i,p);
      k.bunch('bloom',at,.101-.012*i,rgb(i<2?'#FFF155':i===2?'#FFCD1D':'#FFA60A'),dir,i,1.22);
    }
  }else if(id==='silk_tree'){
    k.bunch('bloom',p,.109,rgb('#FB7798'),dir,0,.82);
    k.bunch('petal',ray(a,.003,.032,p),.076,rgb('#FFC3C2'),dir,2,.86);
  }else if(id==='frangipani'){
    k.bunch('bloom',p,.093,rgb('#FFFBD7'),dir,1);
    k.bunch('petal',ray(a,.01,.012,p),.043,rgb('#FDD855'),dir,3);
  }else if(id==='bottlebrush'){
    k.frond('tuft',[p,ray(a,.11,.092,p)],.041,rgb('#BD101E'),{tip:rgb('#FF5331')});
    k.bunch('bloom',ray(a,.063,.056,p),.068,rgb('#E8212A'),dir,1,1.3,-.49);
  }else if(id==='lychee'||id==='moreton_fig'){
    k.bunch('petal',p,id==='lychee'?.079:.044,rgb(id==='lychee'?'#FA5642':'#CF5D50'),dir,1,1.12);
  }
}

function canopy(id:Broad):Grow{
  return (k,v,s,r)=>{
    const [tone,leaf,colors,radius,h,low,high,span,width,rise]=canopies[id],
      fig=id==='moreton_fig',gum=id==='rainbow_gum',silk=id==='silk_tree',fork:V3=[(v-1)*.05,h,.023],
      clusters:number[][]=[];
    for(let i=0;i<6;i++){
      const a=i*2.4+v*1.33+.33*r(),d=i===5?.051:span*(.79+.21*r()),
        y=i===5?high:low+(high-low)*(.28*(i%3)+.22*r());
      clusters.push([...ray(a,d,y),width*(.93+.15*r()),rise*(.92+.15*r())]);
    }
    wood(k,tone,[root,[.01,.163,0],[fork[0]*.42,h*.61,.009],fork],
      [radius*1.24,radius*1.086,radius,radius*.697],fork,clusters,.51*radius,
      {roots:fig?4:3,seed:v,sag:fig?-.09:.039,top:high,seg:gum?10:7});
    if(gum){
      // Long, offset ribbons of newly exposed green bark between older copper and violet strips.
      const colors=['#8DC052','#D48C46','#D9764C','#6AA65E','#936A7A','#B7CB7B'];
      for(let i=0;i<12;i++){
        const a=i*TAU/12+v*.55,y=.05+.31*r(),end=h*(.614+.42*r());
        const point=(f:number):V3=>ray(a+.152*Math.sin(f*5+i),radius*(1.18-.41*f),0,[fork[0]*f*.8+.006,h*f,fork[2]*f*.83]);
        k.add(pipe([point(y/h),point(.5*(end+y)/h),point(end/h)],[.009,.023,.004],3),colors[i%6]);
      }
    }
    if(fig){
      for(let i=0;i<5;i++){
        const a=.95+i*1.21+v*.43;
        k.dress(pipe([ray(a,.097,.691),ray(a,.196,.226),ray(a,.408,-.003)],
          [.054,.082,.019],4),bark(tone,high));
        const [x,y,z]=clusters[i];
        if(x<.2)k.add(rod([x,y-.136,z],[x+.03,.016,z*.94],.021,4,.032),tone);
      }
    }
    crown(k,colors,clusters,832+v,5,{leaf,dense:fig?.72:.68,size:width*.643,flat:silk?.65:1});
    if(gum)return;
    for(let i=0;i<clusters.length;i++){
      const [x,y,z,w,up]=clusters[i],where:V3=[x,y,z];
      const flowers=id==='frangipani'||silk||id==='bottlebrush';
      const n=fig?2:flowers?7:id==='lychee'?4:s==='winter'?2:4;
      for(let j=0;j<n;j++){
        const a=j*2.4+i*1.13,h=flowers?up*(.42+.48*r()):-up*.36;
        const p=ray(a,w*(flowers?.37+.59*r():.827),h,where);
        blooms(k,id,p,a,r);
      }
      if(id==='lychee'){
        const at=ray(i*2.4,w*.92,-up*.83,where);
        k.add(orb(.039,5,3),'#CA252D',{p:at});
        k.add(orb(.036,5,3),'#FD623E',{p:ray(i,.04,-.039,at)});
      }
    }
  };
}

const pine:Grow=(k,v,s,r)=>{
  const crown:V3=[.022*(v-1),2.59,.01],wood='#745441';
  k.dress(pipe([root,[0,.16,0],crown],[.11,.069,.011],7),bark(wood,2.6));
  // Ascending whorls, with a gap between the younger tiers.
  for(let i=0;i<9;i++){
    const f=i/8,h=.831+f*1.69,d=.456*(1-f*.721);
    for(let j=0;j<6;j++){
      const a=j*TAU/6+i*1.017+v*.87,length=d*(.82+.18*r()),start:V3=[crown[0]*f,h,0],
        mid=ray(a,length*.6,-.056,start),end=ray(a,length,.025+r()*.064,start);
      k.frond('pine',[start,mid,end],.11-f*.067,ramp(emerald,.219+r()*.35),{tip:ramp(emerald,.72+.2*r())});
      for(const side of [-1,1]){
        const b=a+.67*side;
        k.frond('spray',[mid,ray(b,length*.487,.14-.055*f,mid)],.078-.03*f,ramp(emerald,.4),{tip:ramp(emerald,.96)});
      }
    }
  }
  k.frond('pine',[[0,2.337,0],crown],.083,rgb('#28583E'),{tip:rgb('#91C64E')});
};

const lipstick:Grow=(k,v,s,r)=>{
  for(let i=0;i<3;i++){
    const a=i*2.4+v,h=1.376-.242*i,d=.092+i*.018,
      base=ray(a,.053,-.015),joint=ray(a,d*.74,h*.656),top=ray(a,d,h);
    k.dress(pipe([base,ray(a,d*.45,h*.437),joint],[.047,.039,.036],7),bark('#4D753E',h));
    k.add(rod(joint,top,.038,7,.025),'#DE3023');
    for(let j=0;j<13;j++){
      const b=j*2.4+v+i*.51,t=j/13,len=.446+r()*.061,
        tip=(u:number)=>ray(b,len*(.396+.513*t)*u,u*(len*(.82-.53*t)-.281*u*t),top);
      k.add(rod(top,tip(.32),.009,3,.005),'#F34F2D');
      k.frond('palm',[top,tip(.36),tip(.68),tip(1)],[.043,.113,.131,.055],ramp(jungle,.27+.23*r()),{tip:ramp(jade,.64+.3*r())});
    }
  }
};

export const CANOPY_TREES:Record<typeof ISLAND_TREES[number],Grow>={
  rainbow_gum:canopy('rainbow_gum'),moreton_fig:canopy('moreton_fig'),golden_shower:canopy('golden_shower'),
  silk_tree:canopy('silk_tree'),norfolk_pine:pine,frangipani:canopy('frangipani'),bottlebrush:canopy('bottlebrush'),
  lipstick_palm:lipstick,lychee:canopy('lychee'),
};
