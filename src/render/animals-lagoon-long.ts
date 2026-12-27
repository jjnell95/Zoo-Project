import type { RigSpec } from './animals-motion.ts';
import { afloat, wing } from './animals-marine.ts';
import { profile, orbit, teeth, up, side } from './animals-paleo.ts';
import { blot, stripe, shade, type V3, type Shape, type Slice } from './animals-rig.ts';
import { clamp } from '../core/grid.ts';

const midnight='#142437', silver='#C4D4C7', ivory='#F6EACC', tau=2*Math.PI;
const portrait:RigSpec['sitter']=c=>{c.p.roll=.172;c.mv=.86;c.phase=.27;};
const fins=(stride:number,fold:number)=>afloat({stride,amp:.26,idle:.271,limber:1.09},{
  gape:.34,bite:.33,look:.24,
  pose(j,c){
    const t=c.phase*tau, bend=clamp(c.turn*.288,-.41,.41), flutter=.13*Math.cos(t);
    wing(j,'fin',-.163+flutter-bend,fold+.21*Math.sin(t),.17,-.163+flutter+bend);
  }
});

// The arapaima has a thick cylinder of armoured scales and two short
// raked fins far back on the body. The arowana rides high with a long
// ribbon of fin above and below, two barbels and large swept paddles.
function riverGiant(large:boolean):RigSpec{
  return {
    continuous:true,size:large?.75:.36,len:4.22,young:large?.219:.32,
    sitter:portrait,plan:fins(large?1.16:.968,large?-.46:-.87),
    build(b){
      const young=large&&b.v.young;
      const tag=young?'young':'';
      const olive=large?'#253F39':'#59756F',bronze=large?'#627558':'#C1CCB3',light=large?'#DAB779':'#F5EAD7';
      const fire=large?young?'#E09948':'#E74B2B':'#DEA56E';
      const outline:Slice[]=large?[
        [-1.656,.169,-.156,.088],[-1.487,.166,-.182,.128],[-1.28,.195,-.234,.156],
        [-1.032,.262,-.286,.207],[-.736,.309,-.334,.247],[-.317,.372,-.379,.323],
        [.19,.425,-.429,.355],[.629,.42,-.407,.327],[.959,.382,-.361,.302],
        [1.251,.32,-.23,.263],[1.446,.259,-.152,.2],[1.726,.219,.001,.147],
        [1.91,.166,.064,.082],
      ]:[
        [-1.71,.161,-.123,.049],[-1.543,.137,-.126,.082],[-1.317,.174,-.152,.099],
        [-1.04,.217,-.226,.118],[-.743,.276,-.284,.143],[-.316,.319,-.352,.185],
        [.197,.352,-.401,.22],[.616,.36,-.39,.229],[.977,.354,-.349,.234],
        [1.224,.34,-.251,.212],[1.437,.333,-.148,.187],[1.639,.307,.082,.113],
        [1.825,.329,.229,.06],
      ];
      const body=profile(outline,shade(olive,bronze,light,48,127),{seg:10,soft:16});
      // Each section of the fin has its own root in the flank. Carry it
      // over the bending joints so a turn cannot open a slit in the base.
      function ribbon(s:Shape,start:number,end:number){
        const stations=[
          [-.026,.234],[-.217,.391],[-.43,.449],[-.744,large?.253:.469],
          [-.902,large?.437:.462],[-1.127,large?.511:.445],[-1.325,large?.503:.411],
          [-1.479,large?.451:.356],[-1.56,.298],[-1.617,.178],
        ].slice(start,end+1);
        for(const sign of [1,-1]){
          const h=sign>0?1:1.06;
          s.foil(stations.map(([x,y])=>[[x,sign*y*h,0],[x+.021,sign*.066,0],.021]),side,large?'#AE502B':'#B8A270');
          s.tube(stations.map(([x,y]):V3=>[x,sign*y*h,0]),stations.map(()=>.014),fire,4);
          if(s.fine)for(const [x,y] of stations.slice(1,-1))for(const d of [-1,1])
            s.tube([[x+.06,sign*y*.55,d*.018],[x,sign*y*h,d*.006]],[.006,.002],large?'#DF8238':ivory,3);
        }
      }
      function scales(s:Shape,start:number,end:number){
        // Curved trailing rims rather than a sheet of flat discs.
        for(let i=start;i<end;i++){
          const x=.929-.174*i;
          const width=.98-Math.abs(x-.15)*.23;
          const colour=i>7&&large?fire:i>4&&large?'#CE8D51':large?'#A5A265':'#F8EDCE';
          for(const sign of [-1,1]){
            const y=sign*.109*width;
            s.stamp(stripe([[x,y+.087*width],[x-.064,y+.007],[x+.013,y-.087*width]],
              [.007,i>6&&large?.043:.023,.004]),colour,{eps:.005});
          }
          if(s.fine&&i<10)s.stamp(stripe([[x+.059,.32*width],[x+.004,.249*width],[x+.041,.203*width]],[.003,.021,.003]),olive,{eps:.005});
        }
      }
      b.part('torso',null,[0,0,0],s=>{
        body(s,4,8);scales(s,0,10);
        if(!large){
          s.stamp(stripe([[-.72,.029],[-.51,.069],[.31,.062],[.869,.102]],[.01,.029,.044,.016]),'#E3F3DC');
          ribbon(s,0,3);
        }
      },{tag});
      b.part('head','torso',[outline[8][0],0,0],s=>{
        body(s,8,12);
        const h=large?.126:.17;
        s.stamp(stripe([[1.218,.258],[1.06,.127],[1.088,-.145],[1.226,-.231]],[.013,.027,.047,.018]),olive);
        s.stamp(stripe([[1.301,-.114],[1.43,-.049],[1.61,.062],[1.82,h]],[.017,.061,.084,.026]),midnight);
        orbit(s,large?1.531:1.428,h,large?.065:.093,large?'#D98B3E':'#C7954F',olive);
        if(s.fine)for(let i=0;i<5;i++)s.stamp(blot(1.261+i*.041,h+.047*Math.cos(i),.012,6,.25),light);
      });
      const tip=large?1.978:1.938,y=large?.069:.281;
      b.part('jaw','head',[1.182,-.16,0],s=>{
        s.hull([[1.12,-.119,-.244,.153],[1.248,-.123,-.243,.212],[1.499,large?-.06:-.035,-.176,.186],
          [1.696,y-.08,large?-.086:.048,.139],[tip-.059,y+.033,y-.064,.117],
          [tip,y+.039,y+.018,.056]],shade('#6F4633',light,ivory),{seg:8});
        if(!large)for(const d of [-1,1])s.tube([[tip-.059,y+.019,.061*d],[2.074,.346,.094*d],[2.262,.39,.131*d]],[.018,.013,.002],'#D09E62',4);
      });
      b.pair('fin','torso',[.874,-.142,.215],s=>{
        const k=large?.677:.949;
        s.foil([[[.926,-.123,.18],[.733,-.186,.162],.039],
          [[.829,-.146,.272+.28*k],[.466,-.197,.29+.23*k],.032],
          [[.611,-.18,.292+.55*k],[.431,-.2,.262+.51*k],.026],
          [[.46,-.205,.271+.65*k],[.393,-.212,.267+.61*k],.006]],up,[olive,bronze,fire]);
      },{chiral:true,tag});
      b.part('tail','torso',[outline[4][0],0,0],s=>{
        body(s,2,4);scales(s,10,13);
        ribbon(s,3,6);
      },{tag});
      b.part('tail2','tail',[outline[2][0],0,0],s=>{
        body(s,0,2);scales(s,13,15);ribbon(s,6,9);
      },{tag});
      b.part('tail3','tail',[-1.56,0,0],s=>{
        for(const d of [1,-1])s.foil([
          [[-1.552,0,0],[-2.233,0,0],.029],
          [[-1.559,d*.129,0],[-2.219,d*.176,0],.028],
          [[-1.654,d*.25,0],[-2.151,d*.327,0],.019],
          [[-1.821,d*.372,0],[-2.043,d*.394,0],.006]],
          side,[large?'#994832':'#AB9478',large?'#CF4E2E':'#B19872',fire]);
      },{tag});
      b.muzzle=[tip,y];
    },
  };
}

// Two well-separated dorsal fins, a projecting lower jaw and a sharply
// forked tail. Dark saddles break up the line of the long silver flank.
const barracuda:RigSpec={
  continuous:true,size:.36,len:4.41,young:.36,sitter:portrait,plan:fins(1.21,-.91),
  build(b){
    const back='#314955',dark='#172B37';
    const body=profile([
      [-1.776,.062,-.071,.047],[-1.565,.082,-.072,.067],[-1.368,.127,-.112,.091],
      [-1.055,.143,-.128,.101],[-.71,.149,-.161,.128],[-.164,.187,-.196,.151],
      [.274,.214,-.216,.159],[.722,.236,-.241,.169],[1.134,.211,-.214,.156],
      [1.383,.151,-.124,.133],[1.616,.103,-.041,.105],[1.871,.086,-.006,.069],[2.037,.081,.023,.03],
    ],shade(back,'#8DA9A8','#E0E5D9',59,119),{seg:11});
    b.part('torso',null,[0,0,0],s=>{
      body(s,4,8);
      for(let i=0;i<12;i++){
        const x=1.024-i*.148;
        s.stamp(stripe([[x-.041,.24],[x,.119],[x-.029,.018+Math.sin(i*2)*.035]],[.073,.048,.003]),back);
        if(i%2)s.stamp(blot(x-.047,-.105,.024,5,.29,1.6,.79),midnight);
      }
      s.stamp(stripe([[-.72,.013],[-.464,.006],[.285,.017],[1.166,.031]],[.026,.038,.034,.014]),'#6B8589');
      s.foil([[[.391,.147,0],[-.043,.153,0],.026],[[.262,.282,0],[-.098,.228,0],.019],
        [[.093,.468,0],[-.019,.333,0],.008],[[.038,.485,0],[.002,.469,0],.002]],side,[back,silver,back]);
    });
    b.part('head','torso',[1.134,0,0],s=>{
      body(s,8,12);
      s.stamp(stripe([[1.197,.142],[1.23,-.041],[1.231,-.185]],[0,.024,.004]),back);
      s.stamp(stripe([[1.3,-.107],[1.465,-.053],[1.73,.013],[2.02,.03]],[.023,.056,.057,.017]),dark);
      orbit(s,1.428,.064,.073,'#B79834');
      teeth(s,[1.493,-.057,.086],[2.032,.034,.038],11,.052);
    });
    b.part('jaw','head',[1.274,-.131,0],s=>{
      s.hull([[1.18,-.125,-.19,.107],[1.413,-.085,-.171,.124],[1.714,-.041,-.112,.094],
        [1.91,-.026,-.065,.078],[2.112,.056,-.016,.048],[2.148,.074,.023,.024]],shade('#938581',silver,ivory),{seg:8});
      teeth(s,[1.527,-.077,.091],[2.105,.037,.047],8,.047,true);
    });
    b.part('tail','torso',[-.71,0,0],s=>{
      body(s,2,4);
      for(const sign of [1,-1])s.foil([[[-.882,.118*sign,0],[-1.321,.095*sign,0],.021],
        [[-1.043,.261*sign,0],[-1.312,.176*sign,0],.019],
        [[-1.281,.367*sign,0],[-1.328,.35*sign,0],.005]],side,[back,dark]);
    });
    b.part('tail2','tail',[-1.368,0,0],s=>body(s,0,2));
    b.part('tail3','tail2',[-1.697,0,0],s=>{
      for(const d of [-1,1])s.foil([[[-1.623,0,0],[-1.958,0,0],.019],
        [[-1.753,d*.164,0],[-2.093,d*.167,0],.027],
        [[-1.964,d*.337,0],[-2.192,d*.357,0],.014],
        [[-2.243,d*.473,0],[-2.268,d*.462,0],.003]],side,[back,dark,'#BAC9B9']);
    });
    b.pair('fin','torso',[1.012,-.102,.123],s=>s.foil([
      [[1.081,-.078,.129],[.938,-.145,.12],.024],[[.844,-.077,.326],[.64,-.113,.233],.012],
      [[.582,-.07,.376],[.551,-.087,.352],.003]],up,[back,silver]),{chiral:true});
    b.muzzle=[2.093,.023];
  }
};

// The burrowing moray swims as a single wave. The yellow crest and
// the blue sides follow all six moving joints, including the last taper.
const ribbon_eel:RigSpec={
  continuous:true,size:.32,len:4.04,young:.47,sitter:portrait,
  plan:afloat({stride:1.016,amp:.399,limber:1.63,idle:.343},{look:.316,gape:.54,bite:.42,
    pose(j,c){
      const jaw=j.rig.jaw;
      if(jaw>=0)j.rz[jaw]-=.147+.072*Math.sin(c.t*2.73+c.seed*tau);
    }
  }),
  build(b){
    const tag=b.v.young?'young':b.v.male?'male':'female';
    const back=b.v.young?'#100F1B':b.v.male?'#1665B7':'#E1AF16';
    const flank=b.v.young?'#242231':b.v.male?'#187ED7':'#FFE12B';
    const under=b.v.young?'#312E30':b.v.male?'#72B0DE':'#FFF0A2', gold='#FFE226';
    const outline:Slice[]=Array.from({length:14},(_,i)=>{
      const u=i/13,x=3.293*u-2.286,h=.012+.108*Math.pow(u,.491);
      return [x,h,-h,.67*h];
    });
    outline.push([1.204,.132,-.115,.081],[1.403,.116,-.039,.087],[1.578,.143,.032,.076],
      [1.716,.167,.081,.041],[1.751,.165,.112,.027]);
    const body=profile(outline,shade(back,flank,under,42,136),{seg:8});
    function span(s:Shape,i:number,k:number){
      body(s,i,k);
      const web=outline.slice(i,k+1);
      s.foil(web.map(([x,h])=>[[x,h*(i===12?1.42:1.716),0],[x,h*.72,0],.012]),side,gold);
      if(i<12)s.foil(web.map(([x,h])=>[[x,-h*1.256,0],[x,-h*.69,0],.008]),side,back);
    }
    b.part('torso',null,[0,0,0],s=>span(s,8,12),{tag});
    for(let i=0;i<4;i++){
      const start=6-2*i;
      b.part(i?'tail'+(i+1):'tail',i===0?'torso':i===1?'tail':'tail'+i,[outline[start+2][0],0,0],
        s=>span(s,start,start+2),{tag});
    }
    b.part('neck','torso',[outline[12][0],0,0],s=>span(s,12,14),{tag});
    b.part('head','neck',[1.204,0,0],s=>{
      body(s,14,18);
      s.stamp(stripe([[1.192,.088],[1.347,.086],[1.596,.106],[1.736,.143]],[.045,.077,.096,.053]),gold);
      orbit(s,1.461,.083,.032,'#FFE353');
      // Petal-like anterior nostrils and chin barbels.
      for(const d of [-1,1]){
        s.tube([[1.684,.151,.028*d],[1.784,.216,.072*d],[1.861,.241,.126*d]],[.017,.033,.058],gold,7);
        s.tube([[1.86,.24,.125*d],[1.869,.246,.13*d]],[.041,.042],'#8A651E',7);
      }
    },{tag});
    b.part('jaw','head',[1.265,-.083,0],s=>{
      s.hull([[1.217,-.048,-.114,.064],[1.397,-.051,-.123,.079],[1.58,-.026,-.092,.062],
        [1.728,.008,-.037,.026]],shade('#42303C',gold,'#FBCB1A'),{seg:7});
      for(const d of [-1,0,1])s.tube([[1.697,-.031,.019*d],[1.753,-.085,.044*d],[1.823,-.068,.064*d]],[.012,.009,.002],gold,4);
    });
    b.muzzle=[1.733,.064];
  }
};

export const LONG_RIGS={arapaima:riverGiant(true),arowana:riverGiant(false),barracuda,ribbon_eel};
