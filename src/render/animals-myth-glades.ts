// Moonlit clearings and mountain meadows.
import { bands, blot, DOE, shade, stripe, type Shape, type V3 } from './animals-rig.ts';
import { hornScale } from './animals-myth-light.ts';
import type { RigSpec } from './animals-motion.ts';
import { hoofLeg, pawLeg } from './animals-limbs.ts';

const ink='#281D39',porcelain='#FFFAF2',mist='#E5DEED',shadeBlue='#BFB7DD',deep='#523669',
  rose='#FA95A7',lavender='#A18BE1',lilac='#8967BE',blue='#4E80C8',aqua='#77E1DA',gold='#EBA33B',lemon='#FFF3A9';
const coat=shade(porcelain,'#F9F6FF',mist,71,119);
function spiral(s:Shape,young:boolean){
  const n=hornScale(young),x=1.144,y=2.013;
  const rise=.779*n,run=.594*n;
  // The horn and its two tapering gold threads share an axis. The
  // tip lines up with the light on the animated head.
  s.limb([[x,y,.089,.086],[x+.27*run,y+.27*rise,.07,.067],
    [x+.74*run,y+.74*rise,.033,.03],[x+run,y+rise,.004,.004]],
    bands(gold,'#FBCE65',lemon),{seg:8});
  if(s.fine){
    const count=s.detail>1?46:27;
    const helix:V3[]=[],width:number[]=[];
    for(let i=0;i<count;i++){
      const f=i/(count-1),a=f*26.16,r=.089*(1-.93*f);
      helix.push([x+run*f-r*.794*Math.sin(a),y+rise*f+r*.608*Math.sin(a),r*Math.cos(a)]);
      width.push(.0218*(1-f*.73));
    }
    s.jointed(helix,width,porcelain,s.detail>1?6:4);
  }
}
export const unicorn:RigSpec={
  size:.726,len:2.641,young:.424,female:.963,
  plan:{sleep:['stand','sternal'],eat:'graze',drink:'splay',run:'gallop',headDown:-.666,
    walkNeck:-.082,runNeck:-.266,chin:.278,tail:'swish',tailRun:.824,shy:.272,stride:1.083,
    pose(j,c){
      const t=c.observing??0,bow=Math.sin(Math.PI*t)**2;
      j.rz[j.at('neck')]-=.629*bow;
      j.rz[j.rig.head]-=.573*bow;
      j.ry[j.rig.head]+=.394*bow*Math.cos(8*t);
      j.rz[j.at('tail')]-=.364*bow;
      j.ry[j.at('tail')]+=.269*bow*Math.sin(14*t);
    }},
  build(b){
    const foal=b.v.young,tag=foal?'foal':'grown',strands=foal?[rose,lavender,lilac,aqua]:[blue,lilac,lavender,aqua,rose];
    b.part('torso',null,[-.041,1.117,0],s=>{
      s.hull([[-.968,1.345,1.044,.114],[-.794,1.487,.951,.231],[-.549,1.506,.872,.28],
        [-.273,1.437,.786,.311],[.036,1.431,.711,.332],[.434,1.509,.737,.311],
        [.678,1.458,.809,.271],[.803,1.321,.978,.164]],coat,{seg:10});
      for(let i=0;i<7;i++){
        const x=-.797+.079*i,y=1.319-.145*Math.sin(i*2.631)**2,r=i%2?.034:.057;
        s.stamp([[x,y+r],[x+.27*r,y+.18*r],[x+.821*r,y],[x+.27*r,y-.186*r],[x,y-r],
          [x-.26*r,y-.18*r],[x-.818*r,y],[x-.262*r,y+.163*r]],i%2?lavender:gold);
      }
    });
    b.part('neck','torso',[.509,1.224,0],s=>{
      s.limb([[.203,1.115,.368,.267],[.539,1.353,.346,.244],[.673,1.671,.254,.184],
        [.799,1.837,.207,.166],[1.011,1.899,.156,.14]],coat,{seg:10});
      for(let i=0;i<10;i++){
        const f=i/9,y=1.963-.592*f,x=.901-.511*Math.sqrt(f),z=.054+.093*f;
        const col=strands[i%strands.length],long=foal?.65:1;
        s.limb([[x,y,.061,.049],[x-.122,y+.092,.097,.064],[x-.264*long,y+.01,.089,.062],
          [x-.298*long,y-.209*long,.082,.043],[x-.461*long,y-.333*long,.006,.01]],
          bands(lilac,col,col,col),{seg:5,z:[0,z*.343,z,z*1.546+.064+.078*f,z*1.57+.056+.114*f],maxBends:1});
        if(i%2===0)s.lock([x,y,.01],[x-.187,y-.366,-.201],.13,[-.274,.234,-1],lavender,col);
      }
    },{tag});
    b.part('head','neck',[.94,1.846,0],s=>{
      s.limb([[.786,1.93,.113,.133],[.98,1.869,.201,.174],[1.138,1.786,.164,.138],
        [1.289,1.662,.133,.106],[1.379,1.565,.117,.111],[1.431,1.503,.074,.089]],
        (a,i)=>i===4?shadeBlue:i===3&&a>136?mist:a>119?mist:porcelain,{seg:10});
      s.stamp(stripe([[.96,1.861],[1.055,1.922],[1.136,1.899]],[.004,.019,.002]),lilac);
      s.gaze(1.085,1.838,foal?.06:.046,ink,{...DOE,iris:'#4B89B3',tilt:-.171});
      s.stamp(blot(1.419,1.58,.027,8,.08,1.114,.762),deep);
      for(let i=-1;i<=1;i++)s.lock([.963,2.028,.073*i],[1.185,1.96-.052*i,.123*i],.154,[.609,.749,i*.251],lavender,i?lilac:aqua);
      spiral(s,foal);
    },{tag});
    b.part('jaw','head',[1.041,1.744,0],s=>s.limb([[.973,1.738,.087,.103],[1.218,1.576,.066,.092],
      [1.34,1.465,.047,.071],[1.409,1.441,.033,.062]],bands(mist,mist,shadeBlue),{seg:7}));
    b.pair('ear','head',[.892,1.986,.079],s=>{
      s.leaf([.891,1.963,.074],[.845,2.219,.147],.104,[.819,.217,.449],porcelain,rose,{cup:.033,broad:.416});
    },{chiral:true});
    b.part('tail','torso',[-.859,1.292,0],s=>{
      for(let i=-2;i<=2;i++){
        const f=i/2,w=.132*f,d=f*f,col=strands[(i+2)%strands.length],span=.691+.078*f;
        const sections=s.detail>1?20:s.fine?10:6;
        const row=(j:number):V3[]=>{
          const u=j/sections,v=Math.sin(Math.PI*u),a=.015+.057*v+.041*(1-u);
          const x=-.862-span*u-.075*Math.sin(6.28*u+f*.54);
          const y=1.301-.82*u+.166*Math.sin(5.647*u)+.168*d*u;
          const z=w*(.496+.524*v)+.064*u*Math.cos(8*u+f);
          return [[x-a,y+a,z],[x,y,z+.834*a],[x+a,y-a,z],[x,y,z-.834*a]];
        };
        let a=row(0);
        for(let j=1;j<=sections;j++){
          const b=row(j);
          for(let v=0;v<4;v++){
            const k=(v+1)%4;
            s.sheet([[a[v],a[k],b[k],b[v]]],j===sections?aqua:col);
          }
          a=b;
        }
      }
    },{tag});
    const low=bands(mist,shadeBlue,gold,deep);
    hoofLeg(b,'front',{x:.513,y:1.094,k:.488,z:.181,top:.215,wide:.137,arm:.087,bone:.039,hoof:.073,cloven:false,
      up:coat,low,seg:6});
    hoofLeg(b,'hind',{x:-.629,y:1.202,k:.526,z:.177,top:.266,wide:.157,arm:.122,bone:.047,hoof:.078,cloven:false,
      back:.164,foot:-.076,up:coat,low,seg:6});
    b.muzzle=[1.446,1.472];
  }
};

const white='#FFF3DC',snow='#FFFDF6',ginger='#F07029',red='#BC3026',umber='#492130';
// A centre plume plus two pairs of inner and outer fans. Each pair
// bends as a unit at the rump, but every tip follows a separate curve.
function tailPlume(s:Shape,i:number,kit:boolean){
  const f=i/4,k=kit?.763:1,h=.817*k*(1-.517*f*f),x=-.321,w=.063+.035*f;
  const end=-.631-.269*f+.073*Math.cos(i*2.5),z=.182*i+.046*f**4;
  s.limb([[x,.468,.052,.037],[x-.139,.582,.073,.059],[x-.266,.498+.343*h,.085,.068],
    [end-.082,.497+.584*h,.102,.077],[end-.095,.497+.741*h,w,.069],
    [end-.055,.493+.861*h,.058,.047],[end+.021,.502+h,.002,.004]],
    bands(kit?red:ginger,kit?ginger:white,white,snow,i%2?red:ginger,gold),
    {seg:5,bends:2,maxBends:2,z:[.085*f,.141*f,.439*z,.722*z,.903*z,.996*z,z]});
}

export const nine_tailed_fox:RigSpec={
  size:.493,len:1.303,young:.423,female:.926,
  plan:{sleep:['curl','side'],sit:'dog',eat:'gnaw',run:'bound',walkNeck:-.081,runNeck:-.358,foldHock:true,
    chin:.366,headDown:-.604,tail:'still',tailRest:.11,shy:.296,
    pose(j,c){
      const t=c.observing??0,open=Math.sin(Math.PI*t)**1.38,beat=c.t*2.374;
      // The body pitches up when seated. Sweep the brushes clear
      // of the heels so that settling never lifts the paws off the ground.
      const tuck=c.p.sat*.91;
      j.rz[j.at('tail')]=.316*(1-open)+.062*Math.sin(beat)-tuck;
      for(const key of ['inner','outer']){
        const outer=key==='outer',i=outer?2:1;
        for(const w of j.rig.duos.get(key)!){
          const d=j.rig.parts[w].side;
          const start=outer?.176:.064,stage=Math.sin(Math.PI*Math.max(0,t-start)/(1-start));
          j.rx[w]=d*((outer?.499:.187)*stage+.054*Math.sin(beat-i*.52));
          j.rz[w]=(.332+.07*i)*(1-open)+.076*Math.sin(beat-.416*i+d*.347)-tuck;
          j.ry[w]=-d*(.267-.134*open);
        }
      }
      j.ry[j.rig.head]+=.469*open*Math.sin(t*9.266);
      j.rx[j.rig.head]+=.204*open*Math.cos(t*13.612);
      j.rz[j.at('neck')]+=.181*open;
    }},
  build(b){
    const kit=b.v.young,tag=kit?'kit':'adult',skin=shade(kit?ginger:snow,white,'#DFBB96',36,133);
    b.part('torso',null,[-.058,.411,0],s=>{
      s.hull([[-.39,.543,.363,.069],[-.282,.603,.314,.119],[-.119,.578,.318,.132],
        [.043,.587,.263,.141],[.207,.621,.243,.159],[.313,.543,.311,.108]],
        skin,{seg:9,maxBends:1});
      for(let i=0;i<4;i++)s.stamp(stripe([[-.267+.127*i,.56],[-.256+.115*i,.497],[-.28+.11*i,.47]],
        [.004,.016,.002]),ginger);
    },{tag});
    b.part('neck','torso',[.194,.469,0],s=>{
      s.limb([[.099,.398,.151,.106],[.233,.493,.182,.137],[.297,.659,.127,.113],
        [.394,.705,.084,.096]],shade(ginger,red,white,59,114),{seg:9});
      for(const d of [-1,1])for(let i=0;i<7;i++){
        const f=i/6;
        s.lock([.238+.156*f,.593-.111*f,(.118-.076*f)*d],
          [.129+.214*f,.272+.037*Math.cos(i*4),(.176-.129*f)*d],
          .092,[.277,.12,d],white,i%3?white:gold);
      }
    });
    b.part('head','neck',[.361,.682,0],s=>{
      s.limb([[.269,.716,.087,.091],[.411,.691,.146,.143],[.522,.658,.089,.088],
        [.594,.627,.056,.05],[.663,.627,.031,.029]],a=>a<31?ginger:a<125?snow:white,{seg:10});
      s.stamp(stripe([[.342,.765],[.443,.745],[.517,.697]],[.027,.044,.007]),red);
      s.stamp(stripe([[.35,.664],[.427,.648],[.465,.659]],[.006,.019,.002]),red);
      s.stamp(stripe([[.399,.752],[.441,.79],[.466,.776]],[.003,.011,.001]),gold);
      s.gaze(.475,.701,kit?.039:.031,ink,{iris:'#D67C1D',lid:umber,tilt:-.158});
      s.stud([.651,.634,0],[.942,.231,0],.031,.032,ink,{sides:8,long:1.063});
      for(const d of [-1,1]){
        s.leaf([.35,.773,.073*d],[.266,1.001,.193*d],.141,[.936,.267,.326*d],red,ginger,{cup:.056,broad:.332});
        s.leaf([.368,.775,.082*d],[.285,.966,.187*d],.088,[.936,.267,.326*d],white,rose,{cup:.038,broad:.337});
        for(let i=0;i<4;i++)s.lock([.411,.688-.029*i,.114*d],[.263,.651-.044*i,.192*d],
          .077,[.379,.132,d],white,i%2?white:ginger);
      }
    },{tag});
    b.part('tail','torso',[-.323,.473,0],s=>tailPlume(s,0,kit),{tag});
    b.pair('inner','torso',[-.323,.473,.021],s=>{tailPlume(s,1,kit);tailPlume(s,2,kit);},{chiral:true,tag});
    b.pair('outer','torso',[-.323,.473,.061],s=>{tailPlume(s,3,kit);tailPlume(s,4,kit);},{chiral:true,tag});
    const low=bands(ginger,red,umber);
    pawLeg(b,'front',{x:.197,y:.424,k:.214,z:.079,top:.094,wide:.065,arm:.044,bone:.021,paw:.031,
      up:white,low,seg:5});
    pawLeg(b,'hind',{x:-.245,y:.452,k:.2,z:.078,top:.117,wide:.071,arm:.061,bone:.028,paw:.037,
      back:.073,foot:-.015,up:white,low,seg:5});
    b.muzzle=[.661,.606];
  }
};
