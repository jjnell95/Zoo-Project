import { Kit } from './kit.ts';
import { blade, lathe, pipe, rod, TAU, type V3 } from './models-util.ts';
import { egg, pick, stamp } from './models-parts.ts';
import type { Ration } from '../content/rations.ts';

const straw=['#7FAD3C','#8CA241','#62882B','#CBBA52','#C0CA52'];
const leaf=['#628D2B','#89B437','#337C40','#AFCD46'];
const eucalyptus=['#488D6A','#80A676','#496E4B','#9BB586'];
const kelp=['#AEC049','#679834','#70842A','#728D44'];

/** One mouthful centered on the bite, long axis across the muzzle. */
export function morsel(what:Ration){
  const k=new Kit();
  switch(what){
    case 'algae':case 'grass':{
      const sea=what==='algae';
      for(let i=0;i<(sea?7:15);i++){
        const x=pick(i,9)*.067-.036,y=.044*pick(i,4)-.021;
        const l=(.069+.078*pick(i,13))*(sea?.85:1);
        for(const side of [-1,1])k.sheet(blade([x,y,0],side*Math.PI*.5+.4*(pick(i)-.5),l,sea?.052:.018,
          pick(i,4)*.52,.73,3,()=>1),sea?kelp[i%4]:straw[i%straw.length]);
      }
      break;
    }
    case 'gum':case 'greens':case 'bamboo':case 'browse':{
      const gum=what==='gum',bamboo=what==='bamboo',r=bamboo?.012:.006;
      k.add(rod([0,0,-.138],[0,.006,.124],r,6,bamboo?.011:.002),bamboo?'#8EAF46':'#99683D');
      for(let i=0;i<8;i++){
        const z=-.071+i*.026,d=i%2?1.04:2.2;
        if(bamboo&&i%3===2)k.add(rod([0,.003,z],[0,.003,z+.007],.014,6),'#D4D873');
        k.sheet(blade([0,.004,z],d+(pick(i,22)-.5)*1.12,.096+.036*pick(i),gum?.034:bamboo?.028:.058,.44+.5*pick(i,3),1.26,4,undefined,.25),
          gum?eucalyptus[i%4]:leaf[i%4]);
      }
      break;
    }
    case 'fish':{
      egg(k,[0,0,0],[.036,.042,.105],'#C6DDE1',[0,0,0],8,4);
      egg(k,[0,.016,0],[.031,.031,.1],'#57889C',[0,0,0],7,4);
      for(const s of [-1,1]){
        egg(k,[s*.022,.005,.07],.008,'#283339',[0,0,0],5,3);
        k.sheet([[[0,0,-.077],[0,s*.05,-.143],[0,0,-.121]]],'#DA823F');
      }
      break;
    }
    case 'meat':{
      egg(k,[0,0,0],[.048,.04,.099],'#D05044',[0,0,0],7,4);
      k.add(pipe([[.011,-.01,.085],[.043,0,.046],[.041,.013,-.04],[.004,-.006,-.095]],[.006,.009,.005,.009],5),'#F5CEC4');
      break;
    }
    case 'roots':{
      k.add(rod([0,0,-.12],[0,0,.063],.008,9,.038),'#F98525');
      egg(k,[0,0,.058],[.038,.038,.018],'#FFA139',[0,0,0],8,3);
      for(let i=0;i<6;i++)k.sheet(blade([0,0,.068],.6+.42*i,.115,.025,.32+.59*pick(i),.71),leaf[i%4]);
      break;
    }
    case 'insects':case 'shellfish':{
      const shrimp=what==='shellfish';
      k.add(pipe([[-.017,0,-.062],[.014,0,-.045],[.024,.002,-.016],[.02,.001,.019],[.01,.002,.043],[-.011,.005,.058]],
        shrimp?[.003,.014,.018,.023,.021,.002]:[.006,.011,.012,.011,.011,.007],5),shrimp?'#F89377':'#D99F54');
      egg(k,[.011,.01,.034],.007,shrimp?'#7E4037':'#875526',[0,0,0],5,3);
      if(shrimp)k.sheet([[[-.014,0,-.057],[-.026,.006,-.081],[-.036,.006,-.067],[-.024,.004,-.048]]],'#DD6654');
      break;
    }
    case 'seeds':{
      egg(k,[0,0,0],[.021,.015,.028],'#EAAA31',[0,0,0],6,3);
      break;
    }
    case 'mixed':case 'fruit':case 'nectar':{
      egg(k,[0,0,0],[.046,.042,.049],what==='mixed'?'#85434D':'#E75132',[0,0,0],8,5);
      k.add(rod([0,.033,0],[0,.054,.006],.004,4),'#724522');
      k.sheet(blade([0,.048,.004],1.7,.05,.024,.52,.86),leaf[1]);
    }
  }
  return k.build();
}

/** Layer several handfuls over the tray. */
export function serve(k:Kit,what:Ration){
  if(what==='seeds'||what==='insects'||what==='shellfish'){
    const grain=what==='seeds',worms=what==='insects';
    k.add(lathe([[.216,.03],[.18,.062],[.1,.09],[0,.101]],12),grain?'#BD8038':worms?'#AD8148':'#DD775E');
    const pile=morsel(what),n=grain?85:worms?43:21;
    for(let i=0;i<n;i++){
      const spread=Math.sqrt(i/n),angle=i*2.4,r=spread*(grain?.204:.17);
      const y=.104-.049*spread*spread;
      stamp(k,pile,{p:[Math.sin(angle)*r,y,Math.cos(angle)*r],r:[.25*pick(i),i*1.93,0],s:grain?.52+pick(i)*.42:1},
        c=>grain?['#FFE6AD','#F9BE43','#925D2F','#C69962'][i%4]:c);
    }
    return;
  }
  if(what==='mixed'||what==='fruit'||what==='nectar'){
    const berries=what==='mixed',syrup=what==='nectar';
    const piece=morsel(berries?'fish':'fruit');
    const colors=['#D44130','#F2BC3E','#779C39','#F78631'];
    for(let i=0;i<(berries?3:syrup?10:15);i++){
      const a=2.4*i,r=i<10?.15:.065;
      if(berries)stamp(k,piece,{p:[.091*(i-1),.081,.042],r:[.2,(i%2)*Math.PI+.26,1.4]});
      else stamp(k,piece,{p:[r*Math.sin(a),i<10?.076:.124,r*Math.cos(a)],r:[.43*pick(i),a,.6*pick(i,2)],s:.94+.15*pick(i,4)},
        c=>c==='#e75132'?colors[i%4]:c);
    }
    if(syrup){
      k.add(lathe([[.069,.033],[.101,.14],[.089,.14],[.08,.067]],13),'#F3E1BD');
      k.add(lathe([[.088,.127],[0,.127]],13),'#DB9730');
    }else if(berries)for(let i=0;i<24;i++){
      const a=i*2.4,r=.083*Math.sqrt(i/24);
      egg(k,[r*Math.sin(a)*1.8,.096-.18*r+pick(i)*.018,-.104+r*Math.cos(a)],.023,['#8B304C','#485678','#D63A37'][i%3],[0,0,0],6,4);
    }
    return;
  }
  const grass=what==='grass',roots=what==='roots',pile=morsel(what);
  const n=grass?10:roots?6:12;
  for(let i=0;i<n;i++){
    const a=i*2.4,u=i/n,d=.136*(1-u);
    const angle=grass?.7+.46*pick(i):a;
    stamp(k,pile,{p:[Math.sin(a)*d,.078+.082*u,Math.cos(a)*d],r:[.28*pick(i,3),angle,.43*pick(i,23)],s:.9+pick(i)*.14});
  }
  if(grass){
    for(let i=0;i<5;i++)stamp(k,pile,{p:[.13*Math.sin(i*1.6),.068+.007*i,.11*Math.cos(i*1.6)],r:[.14,i*1.62,.29]});
  }
  if(roots)for(let i=0;i<3;i++)egg(k,[.121*Math.cos(i*2),.089,.121*Math.sin(i*2)],.05,'#AA3546',[0,0,0],8,5);
}
