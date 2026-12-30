import { DECK_RISE as y } from '../core/browse-deck.ts';
import { Kit } from './kit.ts';

const wood='#a5663e', honey='#cb904e',oak='#643f31',bronze='#674936',plinth='#655e51';
const green='#22584b',teal='#386f5c',gold='#eeb963';

// Guests climb on the path side. The open half at the rail has no posts
// or canvas above it, leaving the giraffe a clear approach to the branch.
export function browseDeck(){
  const k=new Kit();
  for(const sign of [-1,1])for(const x of [-.908,-.062,.905]){
    const z=.409*sign;
    k.box(.154,.21,.15,plinth,{p:[x,.096,z],top:'#93816b'});
    k.box(.099,y-.161,.1,oak,{p:[x,.15+(y-.161)/2,z]});
    k.box(.103,.064,.104,honey,{p:[x,y-.213,z]});
    k.box(.056,.475,.058,wood,{p:[x+(x<0?.16:-.16),y-.24,z],r:[0,0,x<0?-.78:.78]});
  }
  for(const sign of [-1,1]){
    k.box(1.963,.11,.074,wood,{p:[0,y-.093,.422*sign],top:honey});
    k.box(.067,.09,.99,oak,{p:[.948*sign,y-.116,0]});
    for(const x of [-.92,-.087,.912]){
      k.box(.054,.374,.054,bronze,{p:[x,y+.139,.445*sign],top:gold});
    }
    k.box(.031,.033,.92,oak,{p:[sign*.913,y+.298,0],top:honey});
    for(const h of [.106,.188])k.box(.015,.011,.91,green,{p:[sign*.913,y+h,0]});
  }
  for(let i=0;i<16;i++){
    const step=i>=8&&i<13;
    k.box(.118,.044,step?.584:.951,i%3?wood:'#ac7346',{p:[(i-7.5)*.122,y-.022,step?-.183:0]});
  }
  for(const h of [.116,.209,.297])k.box(1.869,h>.24?.041:.013,h>.24?.047:.018,h>.24?oak:green,{p:[0,y+h,-.445],top:h>.24?honey:green});
  for(const [x,l] of [[-.485,.87],[.809,.23]])for(const h of [.132,.304])
    k.box(l,.033,.049,bronze,{p:[x,y+h,.445],top:honey});
  // A narrow staircase clear of the public path with two timber strings.
  for(let i=0;i<9;i++)k.box(.592,.075,.069,wood,{p:[.343,(i+1)*.084-.034,.531-i*.049],top:honey});
  for(const x of [.041,.643]){
    k.box(.043,.863,.049,oak,{p:[x,.4,.329],r:[-.49,0,0]});
    k.box(.031,.862,.042,bronze,{p:[x,.621,.329],r:[-.49,0,0]});
  }
  // Shade the waiting end. Slim battens, canvas scallops and a barrel
  // of browse distinguish the program from an ordinary feeding talk.
  for(const x of [-.922,-.316])for(const z of [-.352,.423]){
    k.box(.059,.749,.059,wood,{p:[x,y+.355,z]});
    k.box(.074,.043,.074,gold,{p:[x,y+.662,z]});
  }
  for(const sign of [-1,1]){
    k.box(.824,.045,.487,green,{p:[-.62,y+.772,.094+.219*sign],r:[sign*.245,0,0]});
    for(let i=0;i<7;i++){
      const x=-.972+i*.117,tint=i%2?teal:green;
      k.box(.116,.022,.481,tint,{p:[x,y+.805,.094+.222*sign],r:[sign*.245,0,0]});
      k.box(.117,i%2?.063:.078,.043,tint,{p:[x,y+.692,.094+.442*sign]});
    }
  }
  k.box(.867,.041,.047,gold,{p:[-.62,y+.885,.094]});
  k.box(.539,.284,.049,green,{p:[-.52,y+.151,.495],top:gold});
  for(let i=-1;i<=1;i++)k.ball(.073,gold,{p:[-.52+i*.133,y+.152,.514],s:[.55,1.19,.26],r:[0,0,-.55*i]});
  k.cyl(.124,.096,.219,oak,{p:[.834,y+.11,.31],seg:8,top:bronze});
  for(let i=0;i<8;i++)k.ball(.11,i%2?'#609052':'#a2bd55',
    {p:[.85+.061*Math.cos(i*4.1),y+.263,.315+.056*Math.sin(i*4.1)],s:[1,.435,.45],r:[0,i*4.1,.65]});
  return k.build();
}
