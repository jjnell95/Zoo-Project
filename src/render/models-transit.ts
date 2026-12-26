// The vehicles face along local X. Both fleets use the same platform
// datum, with cars above a rail or suspended from an overhead rope.
import { Kit } from './kit.ts';
import { circle, decal, orb, rect, rod } from './models-util.ts';
import { stationRoof } from './models-station-roofs.ts';
import type { StationRoof, TransportKind } from '../core/types.ts';

export const LANE=.335, ROPE=.93;
const tar='#233848', pane='#214459', teal='#326982', shine='#95d6e6', pearl='#fff6df', trim='#e1b561', lamp='#ffffbb';
const post='#9ab2bb', gray='#647e88', dark='#374658', bolt='#baced3';
const both=[-1,1];
const badge=(k:Kit,z:number,x:number,y:number,r:number,c:string)=>{
  decal(k,circle(r,0,0,12),c,{p:[x,y,z],r:[0,z<0?Math.PI:0,0]});
  decal(k,circle(r*.58,0,0,12),tar,{p:[x,y,z+Math.sign(z)*.002],r:[0,z<0?Math.PI:0,0]});
};

/** A moulded cab with a wraparound windscreen and a recessed inset for
 * each window. Driving cabs at either end, so it can reverse at a terminus. */
function train(k:Kit,coat:string) {
  k.slab([[-.83,.11],[-.77,.055],[.77,.055],[.83,.11],[.83,.24],[.76,.36],[.66,.49],[.57,.53],[-.57,.53],[-.66,.49],[-.76,.36],[-.83,.24]],.502,pearl);
  k.slab([[-.855,.105],[-.75,.035],[.75,.035],[.855,.105],[.848,.18],[-.848,.18]],.527,coat);
  k.slab([[-.823,.262],[-.67,.49],[-.54,.527],[.54,.527],[.67,.49],[.823,.262]],.514,pane);
  k.slab([[-.665,.505],[-.58,.555],[.58,.555],[.665,.505]],.54,coat);
  k.box(1.68,.025,.53,trim,{p:[0,.198,0]});
  k.box(1.45,.077,.26,tar,{p:[0,.03,0]});
  for(const s of both) {
    k.box(.255,.027,.42,shine,{p:[s*.741,.395,0],r:[0,0,-s*.978]});
    k.box(.208,.018,.03,tar,{p:[s*.752,.387,0],r:[0,0,-s*.978]});
    k.box(.29,.048,.38,bolt,{p:[s*.318,.563,0]});
    for(let i=-2;i<=2;i++) k.box(.015,.015,.29,gray,{p:[s*.318+i*.043,.59,0]});
    k.box(.085,.13,.44,tar,{p:[s*.51,.032,0]});
    for(const side of both) {
      const z=side*.263;
      // Window framing, reflection slivers and a paired sliding door.
      k.box(.019,.235,.014,pearl,{p:[s*.571,.38,z]});
      k.box(.015,.224,.014,tar,{p:[s*.36,.38,z]});
      k.box(.16,.035,.012,teal,{p:[s*.46,.469,z]});
      k.box(.155,.035,.012,teal,{p:[s*.25,.469,z]});
      k.box(.017,.199,.008,shine,{p:[s*.489,.374,z+side*.005],r:[0,0,-.37]});
      k.box(.051,.022,.05,dark,{p:[s*.824,.217,side*.14]});
      k.box(.055,.024,.026,lamp,{p:[s*.833,.218,side*.14]});
      k.box(.065,.078,.07,pearl,{p:[s*.809,.212,side*.192]});
      k.box(.13,.392,.018,coat,{p:[s*.07,.301,z]});
      k.box(.09,.189,.024,pane,{p:[s*.07,.382,z]});
      k.box(.014,.06,.022,trim,{p:[s*.039,.239,z+side*.004]});
      badge(k,side*.271,s*.685,.141,.044,pearl);
    }
  }
}

/** A smaller glazed observation cabin hung from an angled carrier. */
function cabin(k:Kit,coat:string) {
  k.slab([[-.328,.115],[-.25,.029],[.25,.029],[.328,.115],[.328,.219],[-.328,.219]],.516,coat);
  k.box(.52,.052,.379,tar,{p:[0,.036,0]});
  k.slab([[-.318,.201],[.318,.201],[.318,.453],[.262,.562],[-.262,.562],[-.318,.453]],.492,pane);
  k.slab([[-.307,.528],[.307,.528],[.275,.602],[.188,.627],[-.188,.627],[-.275,.602]],.531,coat);
  k.box(.665,.029,.542,pearl,{p:[0,.2,0]});
  k.box(.63,.026,.538,trim,{p:[0,.53,0]});
  for(const s of both) {
    const z=s*.256;
    // Corners, window frames and a bright edge on the curved glass.
    k.box(.653,.296,.024,tar,{p:[0,.371,z]});
    k.box(.02,.487,.032,bolt,{p:[0,.305,z]});
    for(const end of both) {
      k.box(.256,.256,.022,pane,{p:[end*.15,.368,z+s*.005]});
      k.box(.256,.039,.012,teal,{p:[end*.15,.477,z+s*.014]});
      k.box(.02,.202,.008,shine,{p:[end*.145,.377,z+s*.02],r:[0,0,-.392]});
      k.box(.035,.3,.039,pearl,{p:[end*.304,.369,z]});
      k.box(.054,.029,.052,lamp,{p:[end*.309,.128,s*.179]});
      k.box(.018,.26,.022,teal,{p:[end*.323,.35,s*.157]});
    }
    badge(k,z+s*.026,.136,.112,.048,trim);
    k.box(.21,.068,.053,tar,{p:[0,ROPE+.01,s*.026]});
    for(const a of both) k.add(orb(.044,6,3),gray,{p:[a*.065,ROPE+.014,s*.05],s:[1,1,.4]});
  }
  k.box(.315,.048,.166,post,{p:[0,.635,0]});
  k.tube([[-.105,.641,0],[.092,.753,0],[.092,.849,0],[0,ROPE,0]],[.034,.033,.031,.028],tar,{seg:5});
  k.add(rod([-.106,.641,0],[-.106,.759,0],.024,5),gray);
  k.add(rod([-.106,.759,0],[.084,.758,0],.022,5),gray);
}

export function vehicle(kind:TransportKind,coat:string) {
  const k=new Kit();
  if(kind==='monorail') train(k,coat); else cabin(k,coat);
  return k.build();
}

/** A party in the window is drawn only for a car which actually has riders. */
export function passengers(kind:TransportKind) {
  const k=new Kit(), rail=kind==='monorail';
  for(const s of both) for(const [i,x] of (rail?[-.444,-.232,.238,.45]:[-.163,.157]).entries()) {
    const z=s*(rail?.278:.289), y=.352+.009*(i%2);
    k.add(orb(.061,7,3),['#cf6f53','#49a1ae','#dba848','#875a74'][i],{p:[x,y-.055,z],s:[1,.65,.16]});
    k.add(orb(.049,7,4),['#f4c399','#cf926c','#aa6d54','#f2bd95'][i],{p:[x,y+.02,z],s:[1,1,.32]});
    k.add(orb(.053,7,3),['#63504f','#4a2e2b','#ddad59','#392d2b'][i],{p:[x,y+.047,z],s:[1,.64,.33]});
  }
  return k.build();
}

function clock(k:Kit,z:number,height:number) {
  const side=Math.sign(z);
  for(const [r,d,c] of [[.118,0,trim],[.101,.006,tar],[.082,.009,pearl]] as const)
    decal(k,circle(r,0,height,16),c,{p:[0,0,z+side*d],r:[0,z<0?Math.PI:0,0]});
  k.box(.009,.078,.012,dark,{p:[0,height+.027,z+side*.013]});
  k.box(.061,.012,.012,dark,{p:[.024,height-.01,z+side*.013],r:[0,0,-.3]});
}

/** Matching enamel name plates on both long edges of each platform. */
export const STATION_SIGN={w:1.398,h:.203,y:-.156,z:.818};
export function station(kind:TransportKind, coat:string, open=true, roof?:StationRoof) {
  const k=new Kit(), rail=kind==='monorail', top=rail?.81:1.107;
  // The edges are flared so that a train can change heading under the roof.
  k.box(1.86,.094,1.51,gray,{p:[0,-.098,0],top:bolt});
  k.box(1.91,.054,1.53,pearl,{p:[0,-.048,0],top:rail?'#677d80':'#865032'});
  // Wood slats for the gondola, steel-blue panels for the monorail.
  // Painted lane edges stay flush so there is clearance on every bend.
  const floor=(y:number)=>({p:[0,y,0] as [number,number,number],r:[-Math.PI/2,0,0] as [number,number,number]});
  const boards=rail?['#a8bbbe','#bfccca','#b4c6c4']:['#e1b673','#d69d5c','#ce9457'];
  for(let i=-6;i<=6;i++)decal(k,rect(.139,1.464,.146*i,0),boards[(Math.abs(i)+1)%3],floor(-.017));
  decal(k,rect(1.91,.136),tar,floor(-.012));
  decal(k,rect(1.906,.089),coat,floor(-.009));
  for(const d of both) {
    decal(k,rect(1.91,.39,0,d*LANE),rail?'#768b92':'#bb7e45',floor(-.015));
    for(let i=-5;i<=5;i++)decal(k,rect(.087,.031,i*.165,d*.569),pearl,floor(-.012));
    k.box(.096,.034,1.24,tar,{p:[d*.91,-.015,0]});
    for(let z=-2;z<=2;z++)decal(k,rect(.038,.134,d*.911,z*.226),trim,floor(.005));
  }
  k.box(1.79,.051,1.38,tar,{p:[0,-.157,0]});
  for(const side of both) {
    k.box(1.94,.037,.097,trim,{p:[0,-.011,side*.65]});
    k.box(1.917,.051,.038,coat,{p:[0,-.091,side*.763]});
    k.box(.023,.046,1.425,coat,{p:[side*.939,-.069,0]});
    for(const d of both)k.box(.034,.038,.124,open?lamp:'#b14b42',{p:[side*.953,-.073,d*.55]});
    const t=STATION_SIGN;
    k.box(t.w+.097,t.h+.069,.083,tar,{p:[0,t.y,side*(t.z-.059)]});
    k.box(t.w+.063,t.h+.045,.062,trim,{p:[0,t.y,side*(t.z-.04)]});
    k.box(t.w+.026,t.h+.014,.04,coat,{p:[0,t.y,side*(t.z-.025)]});
    for(const sideX of both) k.ball(.022,lamp,{p:[sideX*.823,-.095,side*.79],detail:0});
    for(const a of both) {
      const x=a*.624,z=side*.721;
      k.box(.055,top,.047,rail?gray:'#9c5c30',{p:[x,top/2,z]});
      k.box(.075,.125,.084,tar,{p:[x,.051,z]});
      k.box(.085,.041,.084,trim,{p:[x,.123,z]});
      k.box(.23,.03,.052,pearl,{p:[x,top-.128,z],r:[0,0,a*.66]});
      k.box(.085,.078,.091,open?lamp:'#c44d3a',{p:[x,top-.183,z+side*.046]});
      k.box(.103,.025,.113,tar,{p:[x,top-.138,z+side*.046]});
      k.box(.227,.037,.083,tar,{p:[a*.911,.003,side*.623]});
      for(let i=0;i<3;i++){
        const xx=a*(.088+i*.186);
        k.box(.021,.164,.019,pearl,{p:[xx,.067,z]});
      }
    }
    k.box(1.25,.022,.026,gray,{p:[0,.146,side*.72]});
    k.box(1.25,.026,.027,trim,{p:[0,.179,side*.72]});
    k.box(1.994,.061,.098,pearl,{p:[0,top-.05,side*.739]});
    k.box(1.981,.038,.076,coat,{p:[0,top-.099,side*.751]});
    k.box(.72,.17,.055,tar,{p:[0,top-.153,side*.778]});
    k.box(.65,.106,.057,coat,{p:[0,top-.152,side*.788]});
    clock(k,side*.822,top-.148);
    for(const a of both) k.box(.145,.019,.022,pearl,{p:[a*.211,top-.15,side*.818]});
  }
  if(!rail) for(const side of both)k.box(.072,.053,1.35,gray,{p:[side*.47,ROPE+.052,0]});
  if(roof){
    stationRoof(k,roof,top,coat);
  } else if(rail) {
    // Curved butterfly canopy, glazing over the middle of the tracks.
    for(const side of both) {
      k.box(2.077,.064,.663,coat,{p:[0,top+.054,side*.507],r:[-side*.14,0,0]});
      k.box(2.09,.028,.058,trim,{p:[0,top+.099,side*.825]});
      for(let i=-3;i<=3;i++) k.box(.021,.021,.652,pearl,{p:[i*.307,top+.093,side*.512],r:[-side*.14,0,0]});
    }
    k.box(2.025,.052,.378,teal,{p:[0,top,0],top:shine});
    for(let i=-3;i<=3;i++) k.box(.029,.019,.389,tar,{p:[i*.307,top+.038,0]});
  } else {
    // Timber pitched roof with rows of flashing and a pennant.
    for(const side of both) {
      k.box(2.069,.062,.916,coat,{p:[0,top+.14,side*.413],r:[side*.36,0,0]});
      for(let i=-4;i<=4;i++) k.box(.024,.021,.91,trim,{p:[i*.24,top+.178,side*.425],r:[side*.36,0,0]});
      k.box(2.098,.039,.063,pearl,{p:[0,top-.015,side*.843]});
      k.slab([[-.767,0],[0,.296],[.767,0]],.055,pearl,{p:[side*.939,top,0],r:[0,Math.PI/2,0]});
    }
    k.box(2.128,.064,.107,trim,{p:[0,top+.313,0]});
    k.cyl(.012,.016,.406,tar,{p:[0,top+.347,0]});
    k.ball(.032,trim,{p:[0,top+.763,0],detail:0});
    k.sheet([[[0,top+.719,0],[.291,top+.637,.04],[0,top+.564,0]]],coat);
  }
  return k.build();
}
