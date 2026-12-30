// Four Andean garden plants. The blades and leaf clusters use the
// existing seasonal foliage surface, so dense mixed beds can be batched.
import { by, type Grow } from './models-trees.ts';
import { ramp, rgb } from './models-foliage.ts';
import { lathe, orb, pipe, rod, TAU, type Tones } from './models-util.ts';
import { frost, jade, lime, ray, root, rosette, sage, straw } from './models-wild.ts';

const myrtle:Tones=['#9DBF70','#377559','#183B3D'];

// Twined around a short willow tripod. The bases of the pale-tipped
// wax bells turn upward to meet the stem.
const copihue:Grow=(k,v,s,r)=>{
  const leaf=by(s,lime,myrtle,jade,sage);
  k.add(lathe([[.046,.663],[.046,.698]],8),'#B8844D');
  for(let i=0;i<3;i++){
    const a=v+i*TAU/3,p=ray(a,.169,.004),top=ray(a,.023,.713);
    k.add(rod(p,top,.009,4),'#906846');
    for(let j=0;j<8;j++){
      const u=.1+j*.07,theta=a+u*6.3,edge=ray(a,.168-.198*u,u);
      const tip=ray(theta,.105+r()*.044,.063,edge);
      k.frond('small',[edge,tip],.117,ramp(leaf,.27+j*.063));
      k.bunch('small',tip,.096,ramp(leaf,.39+.469*r()),ray(theta,.85,.55),i+j,1,r()*TAU);
      if(j%2===0||s==='winter'||s==='spring'&&j!==5)continue;
      const stalk=ray(a,.076,.022,tip);
      k.add(rod(tip,stalk,.007,4),'#507B3D');
      const c=(j+i+v)%3===0?'#F07787':'#DF3858';
      k.add(lathe([[.047,-.093],[.032,-.059],[.022,-.017],[.004,0]],6,{rib:.24}),c,{p:stalk});
      k.add(orb(.021,5,2),'#FFBE92',{p:ray(0,0,-.08,stalk),s:[1,.612,1]});
    }
  }
};

// Firebush sprays fan above the dark leaves.
const firebush:Grow=(k,v,s,r)=>{
  const leaf=by(s,jade,myrtle,myrtle,sage),warm=s==='spring'||s==='summer';
  for(let i=0;i<7;i++){
    const a=v+i*2.4+r()*.19,h=.8-.066*i;
    const tip=ray(a,.045+i*.031,h);
    const fork=ray(a,.048,.29*h);
    k.add(pipe([root,fork,tip],[.025,.016,.006],4),'#624534');
    for(let j=0;j<6;j++){
      const theta=a+j*2.4;
      const p=ray(a,.053+j*(i*.005-.002),h*(.328+j*.121));
      const q=ray(theta,.084,.063,p);
      k.frond('willow',[p,q,ray(theta,.061,.023,q)],.068,ramp(leaf,.37));
      k.bunch('willow',q,.106,ramp(leaf,.319+.467*r()),ray(theta,.9,.7),i+j,1,theta);
    }
    if(!warm)continue;
    for(let j=0;j<5;j++){
      const theta=a+j*2.4,petal=ray(theta,.061,.084+r()*.039,tip);
      k.frond('petal',[tip,petal,ray(theta,.027,-.016,petal)],.039,rgb(j%2?'#FF3B1C':'#E42919'));
      k.bunch('bloom',petal,.047,rgb(j%2?'#FF7C21':'#F4391B'),ray(theta,.82,.66),i+j,1,theta);
    }
  }
};

const mountain_puya:Grow=(k,v,s,r)=>{
  const tone=by(s,sage,myrtle,sage,frost);
  rosette(k,r,39,.326,.314,.048,tone,'grass');
  const top=ray(v,.033,.605);
  k.add(rod(root,top,.013,6,.006),s==='winter'?'#8C8260':'#465636');
  for(let j=0;j<27;j++){
    const a=v+j*2.4,t=j/27,p=ray(v,.013+.021*t,.264+.332*t);
    const q=ray(a,.098-.048*t,.039,p);
    k.frond('petal',[p,q],.051,rgb(s==='winter'?'#998465':'#255A5F'));
    k.bunch('petal',q,.053,rgb(s==='winter'?'#A09175':j%3?'#28999A':'#57D5C4'),ray(a,.63,.59),j,1,a);
    if(j%2&&s!=='winter')k.add(orb(.013,4,2),'#FFA335',{p:ray(a,.006,.008,q)});
  }
};

const inca_lily:Grow=(k,v,s,r)=>{
  const tone=by(s,lime,jade,straw,frost);
  for(let i=0;i<9;i++){
    const a=i*2.4+v,h=(.316+r()*.084)*(s==='winter'?.65:1),start=ray(a,.032,0);
    const tip=ray(a,.092+.139*r(),h);
    k.frond('strand',[start,tip],.012,ramp(tone,.43));
    for(let j=0;j<4;j++){
      const f=.132+j*.197;
      const mid=ray(a,.032+f*(Math.hypot(tip[0],tip[2])-.032),f*h);
      k.frond('willow',[mid,ray(a+j*2.4,.089,.086,mid)],.046,ramp(tone,.34+.51*r()));
    }
    if(s==='winter')continue;
    for(let j=0;j<6;j++){
      const theta=a+j*TAU/6;
      const end=ray(theta,.077,.053+.023*r(),tip);
      k.frond('petal',[tip,ray(theta,.034,.048,tip),end],.057,rgb(j%3===1?'#FFD234':'#FC8222'));
      if(j%3===1)k.frond('strand',[tip,ray(theta,.049,.061,tip)],.008,rgb('#9A3328'));
    }
    k.bunch('bloom',tip,.038,rgb('#A8431C'),ray(a,.19,1),i,1,a);
  }
};

export const ANDES_PLANTS={copihue,firebush,mountain_puya,inca_lily};
