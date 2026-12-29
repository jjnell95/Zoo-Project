import type { GalleryStyle } from '../core/gallery.ts';
import { Kit } from './kit.ts';

const timber={
  brass:['#a0673e','#b9794d','#694129','#254a40','#ddac62','#43474a'],
  lagoon:['#ab9068','#cbb082','#674735','#135365','#ed9c41','#6f766b'],
  pearl:['#73827e','#85938f','#495351','#f3ebce','#d49c45','#637882']
};
const wire='#445047',edge='#f6d598';

// Bays run east. Keep the deck level with the path. A low cable balustrade
// leaves the sightline open for a child, even at a stop on the boardwalk.
export function birdBay(style:GalleryStyle){
  const k=new Kit(),[wood,light,dark,paint,cap]=timber[style];
  k.box(1,.049,.916,dark,{p:[0,.013,0]});
  for(let i=0;i<7;i++)
    k.box(.136,.019,.886,i%3===1?light:wood,{p:[(i-3)/7,.04,0]});
  for(const side of [-1,1]){
    const z=side*.435;
    k.box(.063,.317,.058,paint,{p:[0,.171,z]});
    k.box(.075,.02,.067,cap,{p:[0,.326,z]});
    k.box(1,.033,.063,dark,{p:[0,.291,z],top:light});
    for(const y of [.145,.205])k.box(1,.009,.01,wire,{p:[0,y,z]});
  }
  return k.build();
}

// An airlock is contained entirely on the exhibit side. A pair of lintels,
// overlapping strip curtains, glazed cheeks, stone plinths and copper eaves.
// +x points inward. Keep the outer face exactly on the original fence line.
export function birdLodge(style:GalleryStyle){
  const k=new Kit(),[wood,light,dark,paint,cap,rock]=timber[style];
  for(const sign of [-1,1]){
    const z=sign*.441;
    k.box(.92,.178,.112,rock,{p:[.455,.088,z],top:'#9f9985'});
    k.box(.91,.052,.13,dark,{p:[.455,.196,z],top:light});
    for(const x of [.048,.437,.857]){
      k.box(.065,.796,.066,dark,{p:[x,.509,z],top:light});
      k.box(.081,.074,.084,cap,{p:[x,.717,z]});
    }
    k.box(.934,.083,.098,wood,{p:[.45,.825,z]});
    k.box(1.115,.053,.586,paint,{p:[.45,.941,sign*.257],r:[sign*.35,0,0]});
    k.box(1.127,.044,.039,dark,{p:[.45,.839,sign*.523],top:cap});
    for(const x of [.019,.285,.591,.892]){
      k.box(.013,.024,.579,style==='pearl'?'#c8bca3':'#41746a',{p:[x,.971,sign*.257],r:[sign*.35,0,0]});
    }
    for(const x of [.045,.856]){
      k.box(.047,.048,.475,light,{p:[x,.875,z*.52],r:[sign*.34,0,0]});
      k.box(.079,.615,.052,dark,{p:[x,.39,sign*.355]});
      k.box(.073,.14,.082,edge,{p:[x-.002,.619,sign*.397]});
      k.box(.09,.026,.095,paint,{p:[x,.69,sign*.397]});
    }
  }
  k.box(1.158,.052,.065,cap,{p:[.45,1.048,0]});
  for(const x of [.047,.855]){
    k.box(.082,.108,.888,paint,{p:[x,.773,0]});
    k.box(.091,.021,.909,cap,{p:[x,.712,0]});
    const front=x<.1?-.055:.055;
    k.box(.04,.153,.282,paint,{p:[x+front,.786,0]});
    // The same, small, gilded wing emblem on both approaches.
    for(const d of [-1,1])k.box(.017,.028,.127,edge,
      {p:[x+front*1.52,.788,d*.052],r:[-d*.5,0,0]});
  }
  return k.build();
}
export function birdCurtain(){
  const k=new Kit();
  for(const sign of [-1,1])k.box(.785,.531,.006,'#fff',{p:[.453,.489,sign*.447]});
  for(const x of [.066,.829])for(let i=-3;i<=3;i++)
    k.box(.004,.628,.089,'#fff',{p:[x+i%2*.007,.384,i*.093]});
  return k.build();
}

