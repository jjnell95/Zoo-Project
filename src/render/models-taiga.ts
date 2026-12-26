// Taiga woodland. The upright cones and flat sprays distinguish a fir
// from the drooping side branches of the spruces.
import type { Grow } from './models-trees.ts';
import { by } from './models-trees.ts';
import { ramp, rgb, type Plant } from './models-foliage.ts';
import { lathe, needle, orb, pipe, rod, type Tones, type V3 } from './models-util.ts';
import { frost, ray, root, sage } from './models-wild.ts';

const balsamFir: Grow = (k,v,s,r)=>{
  const tone:Tones=s==='winter'?['#BFDBCB','#548177','#1C3D3C']:['#82B274','#34674F','#123C38'];
  const lean=(v-1)*.054,at=(y:number):V3=>[lean*y*.45,y,.016*Math.sin(y*2)];
  k.add(pipe([root,at(.17),at(.52),at(1.29),at(2.16)],[.091,.059,.048,.032,.007],7),'#6D5F50');
  // Irregular whorls with a gap under every second branch.
  for(let j=0;j<10;j++){
    const h=.327+.191*j+.052*r(),len=.49*(1-j/10)**.99+.039;
    for(let i=0;i<5;i++){
      if((i+j*3)%7===1)continue;
      const a=i*1.255+j*1.632+r()*.36+v,span=len*(.719+r()*.441),dy=(r()-.61)*.37;
      // A broken whorl exposes the landing branch on the light side of
      // the trunk. Keep an owl's chest and head clear of the sprays.
      if(j<4&&Math.cos(a)>.47)continue;
      const p=(t:number)=>ray(a,span*t,span*t*(dy-.565+.473*t),at(h));
      const start=p(0),half=p(.6),tip=p(1),tuft=Math.min(.151,.058+.26*len);
      if(j<4&&i%2===0)k.add(rod(start,half,.016,4,.005),'#6C5344');
      k.frond('pine',[start,half,tip],[.06,tuft*1.2,tuft*.48],ramp(tone,.19+.028*j),
        {tip:ramp(tone,.53+.29*r()),n:ray(a,.47,1)});
      for(const side of [-1,1]){
        k.frond('cedar',[p(.36),ray(a+side*.44,span*.45,.024+.039*r(),half)],
          [tuft*.65,tuft*.68],ramp(tone,.276+.32*r()+.018*j),
          {tip:ramp(tone,.56+.031*j),n:ray(a+side*.42,.439,1)});
      }
      if(i%2===0)k.bunch('pine',p(.871),tuft*.71,ramp(tone,.371+.377*r()),ray(a,.89,.41),i%4,.744);
      if(s==='winter'&&i%2)k.bunch('tuft',ray(a,.037,.059,half),tuft,rgb('#E8F1ED'),ray(a,.37,1),i%4,.82);
      if(j>=5&&j<=8&&(i+j+v)%4===0){
        k.add(lathe([[.016,0],[.021,.042],[.014,.081],[0,.094]],5),
          s==='spring'?'#844566':'#6E4435',{p:half});
      }
    }
  }
  k.bunch('pine',at(2.05),.094,ramp(tone,.556),[.8,.13,.34],1,1.37);
};

const bilberry:Grow=(k,v,s,r)=>{
  const tones=by<Tones>(s,['#C7DA74','#74A340','#314F25'],['#91BB4F','#538039','#274931'],
    ['#E0A04B','#A7432B','#691F25'],['#B4BBA2','#657749','#3D4C38']);
  for(let i=0;i<11;i++){
    const a=i*2.4+v,l=.137+.152*r(),h=.236-.44*l+.084*r(),p=ray(a,l*.17,.016),
      q=ray(a,l*.71,h*.71),end=ray(a+.112,l,h);
    k.add(pipe([p,q,end],[.009,.006,.002],3),s==='winter'?'#78503F':'#5B702D');
    for(let j=0;j<5;j++){
      const u=j/5,tip=ray(a+(j%2?-1:1)*.95,.063,.013+.034*r(),
        ray(a,l*(.54+.46*u),h*(.51+.49*u)));
      k.bunch(s==='winter'?'winter':'small',tip,.067,ramp(tones,.15+u*.51+r()*.32),ray(a,.8,.61),j%4,.86);
    }
    if(s==='summer'||s==='spring')for(let j=-1;j<=1;j++){
      const at=ray(a+.91*j,.049+r()*.021,-.006+r()*.032,q);
      k.add(needle(q,at,.0028),'#688333');
      k.add(orb(.016,4,3),s==='spring'?'#F5C5A0':j===1?'#63689C':'#3F4874',{p:at,s:[1,1.086,1]});
    }
  }
};

// A paired, pendent flower, flared at the lower end. The inside
// of the throat is visible when the player lowers the wildlife camera.
function bell(k:Plant,p:V3,a:number,size:number,hue:string){
  const points=[p,ray(a,size*.27,-.41*size,p),ray(a,size*.59,-size,p)];
  k.add(pipe(points,[size*.12,size*.36,size*.51],6),hue);
}
const twinflower:Grow=(k,v,s,r)=>{
  const tone=s==='winter'?frost:sage;
  for(let i=0;i<9;i++){
    const a=i*2.4+.32*v,base=ray(a,.235*Math.sqrt((i+.2)/9),.01);
    for(let j=0;j<5;j++){
      const dir=a+j*2.4;
      k.bunch('small',ray(dir,.054,.028,base),.058,ramp(tone,.39+.47*r()),ray(dir,.41,1),j%4,.92);
    }
    if(s==='winter'||s==='autumn')continue;
    const y=.1+.049*r(),top=ray(a,.029,y,base);
    k.add(needle(base,top,.0036),'#658543');
    for(const sign of [-1,1]){
      const q=a+sign*1.57,apex=ray(q,.028,.018,top),tip=ray(q,.01,-.007,apex);
      k.add(pipe([top,apex,tip],[.0027,.0021,.002],3),'#82934C');
      bell(k,tip,q,.033,r()>.34?'#FDB6B6':'#FFE7CC');
    }
  }
};

const buckbean:Grow=(k,v,s,r)=>{
  const tones=by<Tones>(s,['#C5D861','#73A241','#275936'],['#AED351','#58963A','#285B34'],
    ['#EEC254','#B88B36','#604B2B'],frost);
  // Three oval leaflets spread from one petiole above the water.
  for(let i=0;i<9;i++){
    const a=i*2.4+v,base=ray(a,.021,-.022),tip=ray(a,.073+r()*.149,.051+.075*r());
    k.add(rod(base,tip,.005,3,.003),'#7AA845');
    for(let j=-1;j<=1;j++){
      const dir=a+j*.981;
      k.bladeSurface('solid',3,2,(q,t)=>{
        const mid=ray(dir,t*.102,.045*t+.014*Math.sin(t*3.1),tip);
        return ray(dir+1.57,q*(.003+.036*Math.sin(t*3.08)),.008*q*q,mid);
      },ramp(tones,.21+r()*.31),ramp(tones,.67+.31*r()));
    }
  }
  if(s==='winter')return;
  for(let i=0;i<3;i++){
    const a=i*2.4+.34*v,p=ray(a,r()*.086,.008),q=ray(a,.046,.188+.038*r(),p);
    k.add(rod(p,q,.005,4,.003),'#6E8A44');
    for(let j=0;j<11;j++){
      const d=a+j*2.4;
      k.bunch('bloom',ray(d,.024,-.086+.009*j,q),.029,
        rgb(j>7?'#F9B3B9':'#FAF5EF'),ray(d,.73,.51),j%4,.926);
    }
  }
};
export const TAIGA_PLANTS={balsam_fir:balsamFir,twinflower,bilberry,buckbean};
