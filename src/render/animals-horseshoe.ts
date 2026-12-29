import type { RigSpec } from './animals-motion.ts';
import { afloat } from './animals-marine.ts';
import { bands, shade } from './animals-rig.ts';

// The prosoma and the smaller spined rear shield hinge independently.
// Each of the five leg pairs has its own beat. The rear pushers lag behind
// the grasping legs and the two tiny chelicerae work under the leading rim.
export const atlantic_horseshoe_crab: RigSpec={
  size:.25,len:.598,male:.79,young:.36,
  sitter(c){c.phase=.32;c.mv=.15;},
  plan:afloat({axis:'none',amp:0,stride:.34,idle:.062,limber:0},{
    pose(j,c){
      const wave=c.phase*2*Math.PI, live=1-c.p.still, search=c.act==='eat'||c.act==='enrich'?1:0,
        probe=live*(.5+.5*Math.sin(c.t*4.1+c.seed*13));
      j.rx[0]=j.ry[0]=j.rz[0]=0;j.oy[0]=.001*c.mv*(1+Math.cos(2*wave));
      for(let i=1;i<=10;i++){
        const d=j.rig.parts[i].side,k=Math.floor((i-1)/2);
        const step=wave+k*2.43+(d===1?Math.PI:0),up=Math.max(0,Math.sin(step));
        j.ry[i]=d*(.22*c.mv*Math.cos(step)+.07*probe*search);
        j.rx[i]=-d*(.15*c.mv*up+.042*search*Math.sin(c.t*6.3+k));
        j.rz[i]=.02*up;
      }
      for(let i=11;i<=12;i++){
        j.ry[i]=j.rig.parts[i].side*(.31*probe+.2*search);
        j.rz[i]=-.11-.22*(1-probe)*search;
      }
      j.rz[13]=-.033-.038*probe;j.ry[13]=c.turn*.04;
      j.ry[14]=.04*probe+.17*c.turn+.028*c.mv*Math.sin(wave);
      j.rz[14]=.041+.054*probe;
    }
  }),
  build(b){
    const tag=b.v.young?'sand':b.v.male?'clasper':'adult',
      rim=b.v.young?'#E1B680':'#B58B55',rust=b.v.young?'#AE6C41':'#765439',
      back=b.v.young?'#BE9652':'#61583C',dark='#3C322C',edge='#A97647',leg='#926849',amber='#D29F60',
      shield=shade(back,rust,rim,56,121);
    b.part('torso',null,[0,0,0],s=>{
      s.hull([[-.053,.071,.029,.126],[-.035,.097,.027,.137],[.002,.107,.028,.144],
        [.069,.11,.029,.143],[.119,.106,.03,.131],[.162,.086,.03,.101],[.193,.057,.031,.071],
        [.204,.04,.032,.023]],shield,{seg:16,soft:4});
      for(const z of [-1,1]){
        // Crescent-shaped anterior rim and pointed genal spines.
        s.tube([[-.116,.032,.128*z],[-.045,.038,.127*z],[.025,.037,.14*z],[.097,.036,.134*z],
          [.151,.034,.114*z],[.193,.033,.069*z],[.204,.033,0]],
          [.001,.012,.01,.009,.008,.006,.005],rim,6);
        s.tube([[-.046,.064,.1*z],[.008,.082,.089*z],[.093,.092,.061*z],[.147,.085,.03*z]],
          [.003,.009,.008,.002],rust,5);
        s.stud([.078,.095,.068*z],[.2,.88,.46*z],.011,.007,'#191718',{sides:9,long:1.6});
        if(s.fine){
          s.stud([.079,.102,.07*z],[0,.9,.34*z],.003,.002,'#EBE3B2',{sides:5});
          s.stud([.168,.079,z*.008],[.45,.88,0],.0036,.002,dark,{sides:5});
          for(let k=0;k<4;k++)s.stud([-.024+.024*k,.102,.033*z],[0,1,.33*z],.0046,.003,edge,{sides:5});
        }
      }
      s.tube([[-.042,.095,0],[.045,.113,0],[.127,.106,0],[.169,.081,0]],[.002,.006,.004,.001],edge,5);
    },{tag});
    for(let k=0;k<5;k++){
      const x=.094-k*.027,foot=x+.063-k*.033,z=.128-.008*Math.abs(2-k);
      b.pair('leg'+k,'torso',[x,.042,.027],s=>{
        s.tube([[x,.049,.018],[x,.018,.058],[x+.008,.021,z-.028],[foot,.005,z]],
          [.014,.012,.01,.005],bands(dark,leg,amber),5);
        if(k===4){
          for(const w of [-1,0,1])s.leaf([foot+.01,.011,z-.008],[foot-.02,.003,z+.019*w],
            .014,[0,1,0],amber,leg,{broad:.83,cup:.002});
        }else if(k===0&&b.v.male&&!b.v.young){
          s.tube([[foot-.004,.009,z],[foot+.01,.013,z-.004],[foot+.012,.013,z-.021],[foot-.002,.012,z-.018]],
            [.007,.006,.005,.002],edge,5);
        }else for(const w of [-1,1])s.tube([[foot,.006,z],[foot+.014,.003,z+.004*w]],[.005,.001],amber,4);
      },{tag,chiral:true});
    }
    b.pair('grasp','torso',[.108,.035,.018],s=>{
      s.tube([[.108,.037,.018],[.123,.014,.019],[.131,.009,.011],[.12,.012,.006]],[.01,.007,.005,.002],leg);
    },{tag,chiral:true});
    b.part('shield','torso',[-.042,.061,0],s=>{
      s.hull([[-.162,.053,.031,.039],[-.128,.075,.026,.068],[-.093,.083,.024,.09],
        [-.052,.089,.024,.103],[-.029,.067,.029,.104]],shield,{seg:12});
      for(const z of [-1,1])for(let i=0;i<6;i++){
        const x=-.057-i*.017,w=.097-.007*i;
        s.stud([x,.043,w*z],[-.62,.03,.76*z],.0085,.03-.001*i,edge,{sides:5});
        s.stud([x,.079-.004*i,.034*z],[0,1,.32*z],.005,.006,amber,{sides:5});
      }
      s.tube([[-.041,.087,0],[-.098,.083,0],[-.155,.063,0]],[.004,.006,.002],edge,5);
    },{tag});
    b.part('telson','shield',[-.148,.044,0],s=>{
      s.tube([[-.142,.045,0],[-.169,.04,0],[-.238,.034,0],[-.365,.036,0],[-.394,.037,0]],
        [.017,.014,.009,.004,.0008],bands(rust,edge,rust,dark),5);
    },{tag});
    b.muzzle=[.126,.011];
  }
};
