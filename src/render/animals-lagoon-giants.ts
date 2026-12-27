// Offshore, kelp forest and coral reef residents. Swimmers are drawn
// stretched out with their snout toward +X and the waterline over +Y.
import { afloat, level, wing, MARINE } from './animals-marine.ts';
import { profile, side, up } from './animals-paleo.ts';
import type { RigSpec } from './animals-motion.ts';
import { blot, nosePad, paving, shade, stripe, type Slice, type V2 } from './animals-rig.ts';

const ivory='#F6F1DE',carbon='#191C21';
const TAU=2*Math.PI;

/** The spinner has a narrow stock, a thin beak and a triangular dorsal
 * fin. Risso’s has a broad head, a deep chest and a much taller sickle. */
function offshore(blunt:boolean):RigSpec{
  return {
    continuous:true, size:blunt?.86:.54,len:blunt?3.137:2.69,
    young:blunt?.394:.433,female:blunt?.97:.934,
    plan:afloat({axis:'up',amp:blunt?.282:.38,stride:blunt?.85:1.36,idle:.288,limber:.84,ride:-.056,leap:.041},{
      pose(j,c){
        const a=c.phase*TAU,k=c.mv,turn=c.turn*.247;
        const lift=-.221+.112*Math.cos(a-.43)*k+.384*c.dry;
        const sweep=-.16-.239*k+.294*c.p.wing;
        wing(j,'fin',lift-turn,sweep,.22*Math.sin(a+.12),lift+turn);
        j.rz[j.at('tail')]+=.172*c.p.limp;
        j.rz[j.at('tail2')]+=.202*c.p.limp;
      }
    }),
    sitter:c=>{c.mv=.98;c.p.roll=.128;c.phase=.312;c.climb=.236;},
    build(b){
      const pale=blunt&&!b.v.young;
      const cape=blunt?pale?'#737F84':'#37404D':'#273C4B';
      const flank=blunt?pale?'#B8BDBB':'#787C7E':'#92AAB4';
      const fin=blunt?'#424954':'#354458',tag=pale?'silver':'';
      const slices:Slice[]=blunt?[
        [-1.632,.015,-.021,.026],[-1.427,.059,-.04,.05],[-1.266,.106,-.071,.067],
        [-1.084,.135,-.108,.101],[-.804,.194,-.179,.127],[-.557,.247,-.233,.18],
        [-.306,.302,-.298,.215],[.09,.341,-.35,.289],[.443,.346,-.352,.315],
        [.812,.32,-.306,.287],[.986,.321,-.273,.259],[1.115,.337,-.241,.216],
        [1.231,.321,-.219,.195],[1.323,.25,-.173,.154],[1.376,.139,-.133,.114],
        [1.392,.051,-.121,.069],[1.397,-.01,-.095,.032],
      ]:[
        [-1.208,.011,-.015,.022],[-1.064,.033,-.027,.04],[-.927,.071,-.054,.056],
        [-.851,.092,-.081,.06],[-.737,.124,-.117,.077],[-.535,.155,-.142,.107],
        [-.251,.193,-.184,.14],[.047,.221,-.214,.172],[.336,.221,-.213,.185],
        [.611,.197,-.182,.154],[.738,.18,-.147,.14],[.882,.168,-.113,.12],
        [.986,.114,-.082,.081],[1.06,.035,-.06,.048],
        [1.193,.015,-.047,.042],[1.343,.001,-.046,.029],[1.391,-.014,-.041,.014],
      ];
      const body=profile(slices,(a,i)=>{
        if(blunt)return a<56?(i>=10?flank:cape):a<114?flank:pale?'#E6E8DD':'#AAAFAE';
        if(i>=13)return a<101?'#314451':'#C7D1D4';
        return a<63?cape:a<109?flank:ivory;
      },{seg:11,soft:13});
      b.part('torso',null,[0,0,0],s=>{
        body(s,5,9);
        if(blunt){
          // Rake marks accumulate with age and spare the flippers.
          if(pale){
            for(const [x,y,w,d,r] of [[-.48,.117,.166,-.106,.011],[-.415,.165,.143,-.134,.008],
              [-.209,-.055,.231,.208,.009],[.117,-.121,.23,.216,.007],[.143,-.124,.242,.201,.007],
              [.34,.272,.122,-.189,.014],[.417,.248,.101,-.165,.006],[.437,-.201,.25,.293,.009],
              [.616,.176,.103,-.228,.013],[.021,.207,.096,-.132,.006]]){
              s.stamp(stripe([[x,y],[x+w*.5,y+d*.34],[x+w,y+d]],[.001,r,.002]),'#EEEFE6',{eps:.003});
            }
          }
          s.foil([[[.246,.307,0],[-.38,.278,0],.061],[[.036,.556,0],[-.263,.45,0],.038],
            [[-.168,.709,0],[-.28,.618,0],.019],[[-.353,.769,0],[-.379,.746,0],.003]],side,[cape,fin,'#393E47']);
        }else{
          s.stamp([[-.529,.05],[-.26,.079],[-.096,.124],[.171,.134],[.47,.12],[.606,.047],
            [.37,.064],[.172,.075],[-.149,.052]],'#698894');
          s.stamp(stripe([[.607,.019],[.481,-.018],[.296,-.124]],[.025,.017,.004]),fin);
          s.foil([[[.124,.196,0],[-.243,.169,0],.035],[[-.046,.349,0],[-.22,.329,0],.024],
            [[-.192,.47,0],[-.229,.451,0],.004]],side,cape);
        }
      },{tag});
      b.part('head','torso',[slices[9][0],0,0],s=>{
        body(s,9,16);
        if(blunt){
          // The characteristic central crease in a Risso’s melon.
          s.stamp([[1.165,0],[1.295,-.015],[1.389,-.004],[1.389,.004],[1.295,.015]],'#5F6361',{from:'top',eps:.005});
          s.stamp(stripe([[1.123,-.064],[1.235,-.097],[1.392,-.106]],[.001,.009,.004]),fin);
          if(pale){
            s.stamp(stripe([[.826,.18],[1.04,.096],[1.285,.197]],[.002,.016,.007]),ivory);
            s.stamp(stripe([[1.02,-.14],[1.148,.031],[1.153,.128]],[.001,.009,.002]),ivory);
          }
          s.gaze(1.041,-.019,.025,carbon,{iris:'#5D4434',lid:fin,fold:'#737B7F',tilt:-.085});
        }else{
          s.stamp(stripe([[.61,.019],[.801,.014],[.904,.015],[1.074,-.009]],[.023,.031,.033,.006]),cape);
          s.gaze(.856,.013,.018,carbon,{iris:'#68402D',lid:'#24323C',tilt:-.099});
        }
        if(s.fine)s.stamp(blot(blunt?.985:.773,0,.021,10,.012,.551,1.354),carbon,{from:'top',eps:.003});
      },{tag});
      b.part('jaw','head',[blunt?1.139:1.02,blunt?-.119:-.059,0],s=>{
        s.hull(blunt?[[1.093,-.109,-.217,.111],[1.252,-.103,-.223,.134],[1.384,-.109,-.169,.096],[1.412,-.112,-.143,.035]]
          :[[.991,-.041,-.077,.049],[1.063,-.046,-.084,.051],[1.26,-.045,-.077,.031],[1.387,-.04,-.064,.016]],
          shade('#604749','#A8B2B7',ivory,43,109),{seg:8});
      });
      b.part('tail','torso',[slices[5][0],0,0],s=>body(s,3,5),{tag});
      b.part('tail2','tail',[slices[3][0],0,0],s=>body(s,1,3),{tag});
      b.part('tail3','tail2',[slices[1][0],0,0],s=>{
        body(s,0,1);
        level(s,blunt?[
          [[-1.374,0,0],[-1.61,0,0],.033],[[-1.425,0,.129],[-1.713,0,.129],.028],
          [[-1.523,.014,.281],[-1.69,.016,.287],.017],[[-1.708,.027,.451],[-1.732,.029,.435],.005],
        ]:[
          [[-1.019,0,0],[-1.198,0,0],.026],[[-1.06,0,.077],[-1.245,.01,.073],.021],
          [[-1.125,.007,.173],[-1.229,.013,.17],.015],[[-1.275,.025,.286],[-1.302,.025,.279],.003],
        ],fin,flank);
      },{tag});
      b.pair('fin','torso',blunt?[.643,-.152,.21]:[.427,-.111,.134],s=>{
        s.foil(blunt?[
          [[.766,-.14,.195],[.496,-.149,.206],.045],[[.651,-.205,.379],[.397,-.201,.38],.035],
          [[.437,-.276,.544],[.287,-.264,.543],.02],[[.192,-.332,.663],[.162,-.329,.639],.004],
        ]:[
          [[.507,-.095,.118],[.319,-.129,.121],.023],[[.413,-.18,.247],[.261,-.179,.244],.015],
          [[.199,-.235,.361],[.159,-.238,.353],.004],
        ],[0,1,.43],fin,blunt?'#777B7F':'#748C9C');
      },{chiral:true});
      b.muzzle=blunt?[1.411,-.106]:[1.392,-.042];
    },
  };
}

const spinner_dolphin=offshore(false), risso=offshore(true);

const fur_seal:RigSpec={
  continuous:true,size:.49,len:2.273,young:.39,female:.714,
  sitter:c=>{c.dry=1;},
  plan:afloat({axis:'up',amp:.097,stride:1.7,idle:.233,limber:1.192,ride:-.036,leap:.04},{
    look:1.23,
    pose(j,c){
      // Throw the foreflippers out, pull, fold to the side, then glide.
      // On shore the hind flippers swivel forwards, supporting the hips.
      const a=c.phase*TAU,reach=Math.max(0,Math.cos(a-1.781)),lead=Math.sin(a-.402);
      const d=c.dry,k=c.mv*(1-.81*c.p.still),turn=c.turn*.223*(1-d);
      const sleeping=d*c.p.limp,lift=d*k*(1-Math.cos(2*a))*.5;
      const swim=(-.28+(.783*reach-.379)*k+.109*(1-k)*Math.cos(c.t*2+c.seed*4))*(1-d);
      const roll=swim-d*(.277-.023*k-.085*sleeping),sweep=(k*(.881*reach-.957)-(1-k)*.32)*(1-d);
      const step=d*k*.527*lead,plant=d*k*(Math.cos(a)*.048-.046*Math.sin(a));
      wing(j,'fin',roll-turn+plant,sweep+.32*d+step,.447*reach*k*(1-d)+.118*d,
        roll+turn-plant,sweep+.32*d-step);
      wing(j,'foot',.159*lead*(1-d)-turn-.417*d,.121*c.p.limp-1.52*d-step,.13*Math.sin(a-.47)*(1-d)-.147*d-.089*sleeping,
        .159*lead*(1-d)+turn-.417*d,.121*c.p.limp-1.52*d+step);
      j.rz[0]+=.212*d+.082*lift-.178*sleeping;
      j.oy[0]+=.039*d+.034*lift-.036*sleeping;
      j.rz[j.at('tail')]+=-.134*d-.111*lift+.221*sleeping;
      j.ry[j.at('tail')]+=.19*d*k*lead;
      j.rz[j.at('neck')]+=.094+.538*d+.349*c.air*(1-d)-.429*sleeping+.075*lead*k;
      j.rz[j.at('head')]+=-.089-.593*d-.277*c.air*(1-d)+.162*c.p.jaw+.246*sleeping;
      j.rz[j.at('jaw')]-=.165*c.p.jaw;
    },
  }),
  build(b){
    const pup=b.v.young,bull=b.v.male&&!pup,k=bull?1:0;
    const tag=pup?'pup':bull?'bull':'cow';
    const dark=pup?'#231E21':bull?'#332C2C':'#544743';
    const coat=pup?'#392F2D':bull?'#534438':'#817263';
    const silver=pup?'#5E483C':bull?'#8A7360':'#BDAA8C';
    const chin=pup?'#866957':bull?'#AA8D6E':'#DFC5A2';
    const body=profile([
      [-.903,.059,-.043,.07],[-.727,.096,-.093,.112],[-.5,.152,-.137,.155],
      [-.271,.193,-.188,.204],[.021,.227,-.211,.216],[.197,.23+.044*k,-.211,.22+.024*k],
      [.32,.213+.059*k,-.194,.203+.033*k],[.494,.197+.044*k,-.135,.153+.036*k],
      [.619,.18+.033*k,-.071,.118+.025*k],[.714,.187+.013*k,-.027,.105+.012*k],
      [.796,.202+.006*k,-.039,.106],[.87,.169,-.019,.093],[.953,.126,-.01,.077],
      [1.044,.109,.019,.043],[1.068,.092,.052,.026],
    ],(a,i)=>{
      if(i>=12)return chin;
      if(i>=8)return a<47?coat:a<118?silver:chin;
      return a<46?dark:a<121?coat:silver;
    },{seg:10,soft:11});
    b.part('torso',null,[0,0,0],s=>body(s,2,6),{tag});
    b.part('tail','torso',[-.5,0,0],s=>body(s,0,2),{tag});
    b.part('neck','torso',[.32,.016,0],s=>{
      body(s,6,9);
      if(bull&&s.fine){
        for(const {at:[x,y,z],out:n} of s.roots(28,19,r=>r.at[1]>.052&&r.at[0]>.341)){
          s.stud([x,y,z],n,.015,.006,n[1]>.55?'#514133':'#655242',{long:2.1,sides:6});
        }
      }
    },{tag});
    b.part('head','neck',[.714,.08,0],s=>{
      body(s,9,14);
      s.stamp(stripe([[.785,.139],[.882,.158],[.936,.117]],[.002,.017,.005]),chin);
      s.gaze(.879,.108,.026,carbon,{iris:'#71452B',lid:dark,tilt:-.12});
      nosePad(s,1.057,.089,.039,.68);
      for(const d of [-1,1]){
        s.limb([[.776,.095,.016],[.724,.123,.026],[.687,.153,.008]],dark,
          {z:[.092*d,.113*d,.126*d],seg:6});
        s.limb([[.938,.053,.042],[.976,.051,.051],[1.034,.06,.032]],chin,
          {z:[.026*d,.038*d,.038*d],seg:7});
        for(let i=0;i<(s.fine?7:3);i++){
          const y=.028+.008*i;
          s.tube([[.986,y,.074*d],[1.04-i*.019,y-.008,.157*d],
            [1.031-i*.024,y-.062+.006*i,d*(.192+.015*(i%3))]],[.0035,.0024,.0004],'#F2E4C4',3);
        }
      }
    },{tag});
    b.part('jaw','head',[.883,.023,0],s=>s.hull([
      [.868,.021,-.043,.069],[.963,.018,-.031,.061],[1.036,.019,-.013,.031]
    ],shade('#654440',silver,chin,45,96),{seg:7}),{tag});
    b.pair('fin','torso',[.184,-.068,.155],s=>s.foil([
      [[.329,-.058,.128],[.052,-.084,.134],.048],[[.291,-.081,.296],[-.026,-.092,.295],.037],
      [[.13,-.114,.512],[-.148,-.123,.456],.024],[[-.048,-.133,.671],[-.193,-.138,.553],.014],
      [[-.137,-.15,.687],[-.183,-.15,.654],.004],
    ],[0,1,.174],[coat,dark,'#342E2C','#272328'],'#3E3835'),{chiral:true,tag});
    b.pair('foot','tail',[-.796,.014,.064],s=>{
      s.foil([[[-.74,0,.101],[-.822,-.006,.007],.044],[[-.955,.014,.18],[-1.037,0,.026],.027],
        [[-1.187,.024,.221],[-1.13,-.014,.045],.009]],up,'#382D2A','#483B34');
      for(let i=0;i<5;i++){
        const z=.059+.037*i;
        s.limb([[-1.08,.003,.016],[-1.127-.013*i,.005*i,.017],[-1.168-.011*i,.006*i,.012]],'#392F2F',{seg:4,z});
      }
    },{chiral:true});
    b.muzzle=[1.074,.051];
  }
};

// A narrow, pointed hawk-like bill for reaching into crevices. Each
// scute on the carapace overlaps the one behind like a roof shingle.
const hawksbill:RigSpec={
  size:.286,len:1.484,young:.218,
  sitter:c=>{c.mv=1;c.p.roll=.51;c.phase=.207;},
  plan:MARINE.sea_turtle!.plan,
  build(b){
    const amber='#DDA04A',light='#FCEAB3',shell='#572E1C',ochre='#AE6130',tar='#372720';
    b.part('torso',null,[0,0,0],s=>{
      s.hull([[-.59,-.014,-.044,.051],[-.487,.082,-.075,.175,.327],
        [-.33,.16,-.115,.305,.34],[-.104,.208,-.138,.371,.31],
        [.135,.224,-.147,.394,.31],[.324,.187,-.119,.344,.34],[.462,.087,-.079,.237,.39],
        [.486,.043,-.046,.114]],a=>a>101?light:amber,{seg:11});
      function shield(pts:V2[],x:number,z:number,i:number){
        s.stamp(pts,shell,{from:'top',eps:.007+.0009*i});
        if(s.fine){
          const burn:V2[]=pts.map(([u,v],k)=>[x+(u-x)*(k%2?.876:.624),z+(v-z)*(k%3?.845:.634)]);
          s.stamp(burn,ochre,{from:'top',eps:.013+.0009*i});
          s.stamp([[x-.041,z],[x+.017,z-.036],[x+.057,z],[x+.069,z+.04],[x+.012,z+.015]],
            amber,{from:'top',eps:.019+.0009*i});
        }
      }
      for(let i=0;i<5;i++){
        const x=-.404+.184*i,w=[.079,.104,.111,.105,.089][i];
        shield([[x-.122,0],[x-.086,-w*.63],[x+.012,-w],[x+.086,-w*.64],
          [x+.086,w*.64],[x+.012,w],[x-.086,w*.63]],x,0,i);
      }
      for(const d of [-1,1]){
        for(let i=0;i<4;i++){
          const x=-.305+.197*i,edge=[.229,.322,.342,.293][i];
          const pts:V2[]=[[x-.115,.142],[x-.02,.086],[x+.092,.127],
            [x+.101,edge*.91],[x-.024,edge],[x-.14,edge*.88]];
          shield(pts.map(([x,z])=>[x,z*d]),x,.192*d,i);
        }
        for(let i=0;i<8;i++){
          const x=-.48+i*.112,z=[.14,.225,.298,.332,.337,.359,.351,.31][i]*d;
          s.stamp([[x-.052,z-.021*d],[x-.032,z-.059*d],[x+.05,z-.042*d],
            [x+.069,z+.054*d],[x-.071,z+.057*d]],i%3?ochre:shell,{from:'top',eps:.008});
        }
        for(const [x,z] of [[-.468,.174],[-.37,.252],[-.261,.307],[-.134,.352]]){
          s.foil([[[x+.092,.038,d*(z-.093)],[x-.017,.018,d*(z-.064)],.021],
            [[x+.056,.01,d*(z+.012)],[x-.082,.003,d*z],.012],
            [[x-.062,-.022,d*(z+.016)],[x-.104,-.018,d*(z+.004)],.004]],up,[ochre,shell],light);
        }
      }
    });
    b.part('neck','torso',[.402,0,0],s=>{
      s.limb([[.375,.01,.113],[.477,.021,.114],[.583,.023,.075],[.638,.029,.076]],
        shade(shell,'#B8814B',light,51,92),{seg:8,caps:'none'});
    });
    b.part('head','neck',[.596,.027,0],s=>{
      s.hull([[.57,.091,-.023,.074],[.641,.146,-.052,.098],[.746,.127,-.048,.088],
        [.833,.081,-.028,.052],[.881,.026,-.048,.029],[.887,-.022,-.069,.008]],a=>a>108?light:'#EAC083',{seg:9});
      for(const [x,y,r] of [[.642,.084,.049],[.667,.004,.035],[.719,.105,.034],[.746,.016,.029],[.795,.039,.046]]){
        s.stamp(blot(x,y,r,6,.14),tar,{eps:.003});
      }
      s.stamp([[.794,.038],[.847,.068],[.896,.03],[.895,-.086],[.831,-.019]],'#563425',{eps:.004});
      s.gaze(.787,.069,.02,carbon,{lid:shell,iris:'#C78C43'});
    });
    b.part('jaw','head',[.706,-.02,0],s=>s.hull([
      [.68,-.012,-.06,.065],[.818,-.018,-.067,.048],[.854,-.021,-.048,.019]
    ],shade('#865844',light,light),{seg:7}));
    b.pair('fin','torso',[.312,-.024,.25],s=>{
      s.foil([[[.419,-.018,.189],[.188,-.02,.251],.039],[[.486,-.023,.387],[.234,-.026,.454],.034],
        [[.39,-.016,.631],[.215,-.023,.618],.027],[[.164,-.028,.856],[.064,-.034,.775],.018],
        [[-.093,-.042,.945],[-.108,-.048,.911],.005]],up,light,ivory);
      for(const p of paving(-.117,.294,.495,.98,.063,.857))s.stamp(p,tar,{from:'top',eps:.004});
    },{chiral:true});
    b.pair('foot','torso',[-.322,-.038,.194],s=>s.foil([
      [[-.237,-.033,.192],[-.407,-.053,.116],.034],[[-.431,-.051,.361],[-.556,-.056,.226],.022],
      [[-.673,-.066,.384],[-.638,-.074,.329],.004]],up,[amber,shell],ivory),{chiral:true});
    b.muzzle=[.885,-.057];
  }
};

export const LAGOON_GIANTS={spinner_dolphin,risso,fur_seal,hawksbill};
