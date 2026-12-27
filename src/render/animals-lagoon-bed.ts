import { clamp } from '../core/grid.ts';
import type { RigSpec } from './animals-motion.ts';
import { blot, shade, stripe, type Shape, type V3 } from './animals-rig.ts';
import { afloat, wing } from './animals-marine.ts';
import { profile, orbit, up, side } from './animals-paleo.ts';

const ink='#1E171E', cream='#ECD6AA', tau=2*Math.PI;

// A river ray's disc rolls from front to back with a smaller vertical
// excursion than the oceanic rays. Its whiplike tail lags behind a turn.
const motoro:RigSpec={
  size:.405,len:2.235,young:.323,female:1.12,
  sitter:c=>{c.p.roll=.794;c.mv=.763;c.phase=.572;},
  plan:afloat({axis:'none',stride:.634,amp:0,idle:.109,limber:.437},{
    pose(j,c){
      const a=c.phase*tau,k=.041+.959*c.mv,bank=clamp(c.turn*.219,-.24,.24);
      wing(j,'fin',.146*k*Math.sin(a)-bank,0,.122*k*Math.cos(a),.146*k*Math.sin(a)+bank);
      wing(j,'rim',.251*k*Math.sin(a-1.11)-bank*.41,0,.16*k*Math.cos(a-.54),.251*k*Math.sin(a-1.11)+bank*.41);
      j.ry[j.at('tail')]=clamp(c.turn*.435,-.58,.58);
      j.ry[j.at('tail2')]=.193*Math.sin(a-.9)+.21*Math.sin(c.t*.931+c.seed*9);
      j.ry[j.at('tail3')]=.32*Math.sin(a-1.69);
      j.rz[j.at('tail2')]=.061+.044*Math.sin(a);
      j.oy[0]+=.012*Math.sin(a);
    }
  }),
  build(b){
    const coffee='#654232',sand='#9B6F45';
    const eyelet=(s:Shape,x:number,z:number,r:number)=>{
      for(const [size,c,eps] of [[1,'#30242A',.003],[.66,'#E28932',.006],[.381,'#FFD364',.009]] as const){
        if(size<.4&&!s.fine)continue;
        s.stamp(blot(x,z,r*size,s.fine?10:7,.048,1.01,.93),c,{from:'top',eps});
      }
    };
    b.part('torso',null,[0,0,0],s=>{
      s.hull([[-.619,.034,-.04,.08],[-.472,.065,-.065,.198],[-.246,.083,-.082,.276],
        [.033,.122,-.097,.316],[.252,.143,-.088,.31],[.428,.106,-.069,.278],
        [.584,.047,-.051,.179],[.642,.014,-.033,.074]],shade(coffee,sand,cream,86,105),{seg:12});
      for(const d of [-1,1]){
        for(let i=0;i<4;i++)eyelet(s,-.399+.18*i,(.077+.084*(i%2))*d,.047+.009*(i%2));
        eyelet(s,.431,.155*d,.035);eyelet(s,.263,.051*d,.029);
        s.limb([[.161,.106,.054],[.258,.145,.078],[.346,.109,.029]],sand,{z:d*.146});
        s.stud([.298,.183,.161*d],[.6,.75,d*.6],.033,.021,ink);
        s.stud([.203,.16,.157*d],[-.23,1,d*.15],.032,.014,'#37242A',{long:1.6});
      }
      eyelet(s,-.137,0,.063);
    });
    b.pair('fin','torso',[.02,.015,.172],s=>{
      s.foil([[[.61,.004,.072],[-.528,.007,.096],.066],[[.595,.017,.2],[-.466,.005,.213],.071],
        [[.499,.009,.364],[-.377,.012,.371],.046],[[.41,.009,.47],[-.296,.011,.463],.025]],up,coffee,cream);
      for(let i=0;i<5;i++)eyelet(s,-.313+i*.184,.349+.052*Math.cos(4.3*i),.057-.008*(i%2));
    },{chiral:true});
    b.pair('rim','fin',[.008,.008,.43],s=>{
      s.foil([[[.453,.012,.416],[-.338,.006,.422],.039],[[.344,.016,.554],[-.196,.015,.559],.025],
        [[.196,.018,.614],[-.056,.016,.61],.012],[[.088,.015,.628],[.049,.014,.627],.003]],up,[coffee,coffee,sand],cream);
      for(let i=0;i<3;i++)eyelet(s,-.115+i*.149,.499+.032*(i%2),.032);
    },{chiral:true});
    b.part('tail','torso',[-.492,.008,0],s=>{
      s.limb([[-.426,0,.097],[-.711,0,.062],[-.895,.008,.037]],shade(coffee,sand,cream));
      s.tube([[-.672,.051,0],[-.844,.078,0],[-1.016,.104,0]],[.016,.014,.002],cream,5);
    });
    b.part('tail2','tail',[-.857,.01,0],s=>s.limb([[-.842,.005,.043],[-1.054,.011,.029],[-1.262,.013,.021]],coffee));
    b.part('tail3','tail2',[-1.227,.013,0],s=>s.limb([[-1.231,.01,.024],[-1.41,.018,.013],[-1.604,.028,.004]],ink));
    b.muzzle=[.542,-.061];
  },
};

// Alternating diagonal pairs take the load on the bottom. On a swimming
// stroke the same fins flatten against the body and the tail takes over.
const epaulette:RigSpec={
  continuous:true,size:.306,len:3.83,young:.31,
  sitter:c=>{c.phase=.625;c.mv=.796;c.p.roll=.151;},
  plan:afloat({amp:.361,stride:.843,idle:.145,limber:1.277},{
    pose(j,c){
      const a=c.phase*tau,ground=1-c.p.fan,walk=c.mv*ground;
      for(const group of ['fin','pelvic']){
        const swap=group==='pelvic'?-1:1;
        const h=Math.sin(a)*swap*walk, reach=.472*Math.cos(a)*swap*walk;
        const down=-.096-.386*ground;
        wing(j,group,down+.349*Math.max(0,h),-.33+reach,-.18+.21*h,down+.349*Math.max(0,-h),-.33-reach);
      }
      j.ry[0]+=.105*walk*Math.sin(a);
      j.rx[0]+=.133*walk*Math.sin(a+.73);
      j.oy[0]+=.024*walk*Math.cos(2*a);
    }
  }),
  build(b){
    const ochre='#B78D54',top='#845336',dark='#442B21',young=b.v.young;
    const body=profile([
      [-1.774,.103,.016,.032],[-1.423,.093,-.038,.071],[-1.096,.121,-.074,.084],
      [-.746,.137,-.095,.106],[-.431,.144,-.13,.118],[-.189,.166,-.164,.148],
      [.167,.203,-.189,.181],[.521,.222,-.213,.238],[.847,.236,-.224,.23],
      [1.043,.226,-.196,.206],[1.209,.214,-.176,.197],[1.349,.182,-.145,.199],
      [1.47,.11,-.137,.166],[1.554,.058,-.087,.124],[1.593,.009,-.052,.065],
    ],shade('#946939',ochre,cream,42,113),{seg:10});
    const tag=young?'pup':'';
    function flecks(s:Shape,x:number,n:number){
      for(let i=0;i<n;i++){
        const u=x+i*.087;
        if(young){
          if(i%3===1)s.stamp(stripe([[u-.029,.222],[u,.073],[u+.009,-.096]],[.112,.112,.061]),top);
        }else{
          s.stamp(blot(u,.044+.079*Math.sin(i*2.19),.014+.011*Math.cos(i*.72)**2,6,.19),dark,{eps:.003});
          if(s.fine)s.stamp(blot(u+.016,.025-.076*Math.sin(i*2.19),.009,6,.18),top,{eps:.005});
        }
      }
    }
    function crest(s:Shape,x:number,h:number){
      s.foil([[[x+.17,.061,0],[x-.24,.083,0],.029],
        [[x+.087,.191,0],[x-.241,.185,0],.023],[[x-.032,h-.016,0],[x-.212,h-.057,0],.021],
        [[x-.122,h,0],[x-.178,h-.004,0],.006]],side,[ochre,ochre,top]);
    }
    b.part('torso',null,[0,0,0],s=>{
      body(s,5,9);flecks(s,-.139,8);
      for(const [r,color,lift] of [[.143,cream,1],[.103,ink,1.68]] as const)
        s.stamp(blot(.692,.064,r,10,.087,1.035,.911),color,{eps:.006*lift});
      for(let i=0;i<5;i++){
        const x=.849+i*.046;
        s.stamp(stripe([[x,.124],[x-.019,.046],[x,-.045]],[.002,.018,.004]),dark);
      }
    },{tag});
    b.part('head','torso',[1.043,0,0],s=>{
      body(s,9,14);flecks(s,1.079,5);
      orbit(s,1.226,.129,.041,'#B5A346');
      s.stamp(stripe([[1.353,-.081],[1.416,-.114],[1.52,-.063]],[.008,.026,.013]),dark);
      for(const d of [-1,1])s.tube([[1.516,-.081,.094*d],[1.526,-.136,.11*d],[1.54,-.158,.137*d]],[.016,.009,.005],cream,4);
    },{tag});
    b.part('tail','torso',[-.189,0,0],s=>{
      body(s,3,5);flecks(s,-.682,6);crest(s,-.354,.369);
    },{tag});
    b.part('tail2','tail',[-.746,.006,0],s=>{
      body(s,1,3);flecks(s,-1.389,8);crest(s,-1.019,.306);
    },{tag});
    b.part('tail3','tail2',[-1.423,.031,0],s=>{
      body(s,0,1);
      s.foil([[[-1.405,.08,0],[-1.516,-.063,0],.042],[[-1.69,.134,0],[-1.708,-.095,0],.03],
        [[-1.804,.168,0],[-1.892,-.065,0],.024],[[-2.061,.205,0],[-2.016,.008,0],.018],
        [[-2.216,.158,0],[-2.213,.139,0],.004]],side,[ochre,top,ochre,dark]);
    });
    for(const front of [false,true]){
      const x=front?.643:.021,z=front?.153:.103,k=front?1:.76;
      b.pair(front?'fin':'pelvic','torso',[x,-.082,z],s=>s.foil([
        [[x+.092,-.08,z-.045],[x-.153,-.132,z],.048],
        [[x+.106,-.104,z+.17*k],[x-.201,-.119,z+.17*k],.039],
        [[x+.029,-.137,z+.271*k],[x-.185,-.13,z+.249*k],.018],
        [[x-.082,-.121,z+.294*k],[x-.159,-.127,z+.286*k],.008]],up,[ochre,ochre,top],cream),{chiral:true});
    }
    b.muzzle=[1.448,-.101];
  }
};

export const BED_RIGS={epaulette,motoro};
