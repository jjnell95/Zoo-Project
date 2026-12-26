import { bands, blot, nosePad, shade, stripe, type Shape, type Slice, type V2, type V3 } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';
import { pelt } from './animals-pelt.ts';
import { pawLeg } from './animals-limbs.ts';

type Kind='brown_bear'|'black_bear'|'polar_bear';
interface Build {
  size:number; len:number; female:number; young:number;
  outline:Slice[];
  nape:[number,number,number,number][];
  /** Brow centre, cheek radius, eye and nose leather. */
  head:V2; skull:number; eye:V2; nose:V2; pad:number;
  /** Shoulder, wrist, hip and heel. */
  front:V3; rear:V3; wrist:number; heel:number;
  leg:number; paw:number; shoulder:number; tail:V2;
  coat:[top:string,back:string,side:string,belly:string,boots:string,muzzle:string,mouth:string];
}
const black='#201D20',lip='#301F20',ink='#151218',ivory='#F7E6C0';

/** Brown bears have a high mass of muscle over the shoulder and a
 * scooped profile. An American black bear slopes forward from the
 * rump. A polar bear carries its small head well out on a long neck. */
function bear(kind:Kind,o:Build):RigSpec {
  const snow=kind==='polar_bear',grizzly=kind==='brown_bear';
  const [gold,back,side,belly,boots,buff,chinline]=o.coat;
  const L=o.len/2.05,head=o.skull;
  return {
    size:o.size,len:o.len,female:o.female,young:o.young,
    plan:{run:'gallop',walk:'lateral',eat:'gnaw',sleep:['side','sternal'],sit:'dog',
      headDown:snow?-.584:grizzly?-.68:-.632,walkNeck:snow?-.193:-.119,runNeck:-.069,tail:'still',tailRun:0,
      heave:snow?.038:.059,stride:snow?1.14:1.05,waterline:snow?.866:.813,shy:grizzly?.43:.49,
      look:1.09,bite:.63,
      pose(j,c){
        if(c.act==='roar'){
          j.rz[j.at('neck')]+=.062*Math.sin(c.t*5.4+c.seed*13);
          j.ry[j.at('head')]+=.146*Math.sin(c.t*2.22+c.seed*7);
        }
      }},
    build(b){
      const cub=b.v.young,male=b.v.male&&!cub,tag=cub?'cub':male?'boar':'sow';
      const thick=male?1.057:cub?1.031:.953;
      const top=cub&&!snow?back:gold,mitt=cub&&!snow?side:boots;
      const coat=shade(top,side,belly,52,122);
      b.part('torso',null,[0,o.front[1],0],s=>{
        s.hull(o.outline.map(([x,y,low,w,ridge])=>{
          const hump=grizzly&&x>.093&&x<.586;
          const rise=hump?(male?.035:cub?-.099:-.045):0;
          return [x,y+rise,low+(cub?.029:male?-.019:0)*L,w*thick,ridge];
        }), a=>a<35?top:a<65?back:a<113?side:belly,{seg:8,maxBends:1});
        pelt(s,{n:131,far:21,close:331,long:x=>L*(cub?.096:snow?.111:x<0?.127:.158),wide:.086*L,
          both:true,color:side,seed:357,keep:(_,y)=>y>.321*L,flow:(x,y,z)=>[x<-.38*L?-.56:-1,y>.849*L?-.37:-1.135,.19*z],
          hang:.121,lift:snow?.173:.279,tint:snow?.045:.227});
      },{tag});
      const [nx,ny]=o.nape[1];
      b.part('neck','torso',[nx,ny,0],s=>{
        s.limb(o.nape.map(([x,y,d,w])=>[x,y,d*thick,w*thick]),coat,{seg:8,maxBends:2});
        if(cub&&!snow){
          const y=.68*L,w=.149*L;
          s.stamp([[-1,.3],[-.56,.03],[0,-.21],[.57,.08],[1,.19],[.65,-.38],[.25,-.72],[0,-.74],[-.42,-.53],[-.69,-.38]]
            .map(([i,h])=>[i*w,y+h*w]),grizzly?'#DEC094':'#DECDB0',{from:'front'});
        }
        pelt(s,{n:54,far:12,close:137,both:true,color:back,seed:5,
          long:L*(snow?.081:cub?.073:.126),wide:.09*L,
          flow:(_,y,z)=>[-.86,y>.9*L?-.5:-1.39,z*.21],hang:.201,lift:.195,tint:snow?.05:.244});
      },{tag});
      const [cx,cy]=o.head,[ex,ey]=o.eye,[nose,topy]=o.nose;
      const x=cub?ex+(nose-ex)*.681:nose,y=topy+(cub?.047*L:0);
      const r=o.pad*(cub?.975:1),cheek=head*(cub?1.071:male?1.049:.941);
      const root=ex+.32*(x-ex),flank=chinline;
      const mouth=y-1.59*r;
      b.part('head','neck',[cx-.37*head,cy-.14*head,0],s=>{
        const dip=grizzly?.274:snow?.197:.154;
        s.hull([
          [cx-.91*head,cy+.421*head,cy-.561*head,.736*cheek],
          [cx-.414*head,cy+.921*head,cy-.976*head,cheek],
          [cx+.145*head,cy+head,cy-1.127*head,1.03*cheek],
          [ex-.304*head,ey+.644*head,cy-.943*head,.921*cheek],
          [ex,ey+.344*head,cy-.967*head,.799*cheek],
          [root,ey-dip*head,mouth-.016*L,1.721*r],
          [x-.953*r,y+.782*r,mouth-.006*L,1.492*r],
          [x+.104*r,y+.369*r,mouth+.007*L,1.083*r],
          [x+.47*r,y-.46*r,mouth+.238*r,.697*r]
        ],(a,i)=>i>=5?(a>139?chinline:a>101?flank:buff):i===4&&a>54?buff:a<48?top:a>123?belly:side,
          {seg:8,maxBends:1});
        if(s.fine){
          s.stamp(blot(ex,ey,head*.237,8,.094,1.277,.81),snow?'#B49F7D':grizzly?'#493023':'#241918');
          s.stamp(stripe([[ex-.441*head,ey+.028*head],[ex-.143*head,ey+.28*head],[ex+.143*head,ey+.124*head]],
            [.029*head,.146*head,.024*head]),snow?'#E4D6B8':grizzly?'#B6895D':'#544239');
          s.stamp(stripe([[ex-.02*head,mouth+.237*r],[root,mouth-.021*r],[x-.46*r,mouth-.044*r],[x+.296*r,mouth+.221*r]],
            [.018*r,.135*r,.17*r,.064*r]),lip);
          if(s.detail>1){
            for(const [dx,h] of [[.78,.732],[1.065,.55],[.576,.4],[1.52,.95]]){
              s.stamp(blot(x-dx*r,mouth+h*r,.049*r,5,0),snow?'#826656':'#704833');
            }
            for(const sign of [1,-1]){
              const at=x-.773*r,z=.906*r*sign;
              s.jointed([[at,mouth+.348*r,z],[at+.137*r,mouth-.248*r,z],[at-.066*r,mouth-.641*r,z]],
                [.192*r,.122*r,.018*r],ivory,6);
            }
          }
        }
        pelt(s,{n:54,far:7,close:132,long:head*(cub?.32:.488),wide:.328*head,
          color:side,both:true,seed:675,keep:(px,py)=>px<ex-.39*head&&py>cy-.92*head,
          flow:()=>[-1,-.913,.43],lift:.247,hang:.2,tint:snow?.066:.18});
        s.gaze(ex,ey,head*(cub?.148:.108),ink,{iris:grizzly?'#72441E':'#57341F',
          lid:snow?'#4F3D2E':black,fold:snow?'#98846C':belly,tilt:.049});
        nosePad(s,x,y,r,.74);
      },{tag});
      b.part('jaw','head',[ex-.328*head,mouth+.33*r,0],s=>{
        s.limb([[ex-.604*head,mouth+.37*r,1.11*r,.669*cheek],
          [ex,mouth-.05*r,.762*r,1.37*r],[root,mouth-.41*r,.542*r,1.202*r],
          [x-.573*r,mouth-.465*r,.452*r,.993*r],[x+.012*r,mouth-.211*r,.206*r,.764*r]],
          shade('#401F21',lip,flank,44,64),{seg:6,maxBends:2});
        if(s.fine){
          s.limb([[ex,mouth+.079*r,.125*r,.77*r],[root,mouth+.018*r,.117*r,.79*r],
            [x-.429*r,mouth-.162*r,.087*r,.503*r]],'#C77276',{seg:5});
          if(s.detail>1)for(const sign of [1,-1]){
            const h=x-.53*r,z=sign*.812*r;
            s.jointed([[h,mouth-.246*r,z],[h+.079*r,mouth+.057*r,z],[h+.01*r,mouth+.37*r,z]],[.157*r,.106*r,.01*r],ivory,6);
          }
        }
      },{tag});
      const ear:V3=[cx-.24*head,cy+.61*head,.642*cheek],w=head*(snow?.653:grizzly?.744:.849)*(cub?1.235:1);
      b.pair('ear','head',ear,s=>{
        s.leaf(ear,[ear[0]-.194*w,ear[1]+1.04*w,ear[2]+.33*w],w,[.91,.094,.41],side,snow?'#A89270':grizzly?'#54372B':'#694C3E',
          {broad:.652,cup:w*.238,foot:.719});
        if(s.detail>1)for(let i=0;i<6;i++){
          const a=i*.316+.14,dx=-Math.cos(a)*w*.34,dz=-dx*1.08;
          s.lock([ear[0]+dx,ear[1]+w*.621,ear[2]+dz+w*.179],
            [ear[0]+dx-.101*w,ear[1]+(.84+.274*Math.sin(a))*w,ear[2]+dz+w*.288],
            .159*w,[.99,.09,.42],side,gold);
        }
      },{chiral:true,tag});
      const [tx,ty]=o.tail;
      b.part('tail','torso',[tx,ty,0],s=>s.limb([[tx,ty,.069*L],[tx-.089*L,ty-.052*L,.059*L],
        [tx-.111*L,ty-.118*L,.021*L]],shade(back,side,belly),{seg:5}));
      const fur=(s:Shape)=>pelt(s,{n:18,close:56,long:.114*L,wide:.077*L,flow:()=>[-.489,-1,.212],
        lift:.211,hang:.229,tint:snow?.06:.182});
      for(const front of [false,true]){
        const [px,py,pz]=front?o.front:o.rear;
        pawLeg(b,front?'front':'hind',{
          x:px,y:py,k:front?o.wrist:o.heel,z:pz*thick,top:o.shoulder*(front?1:1.104)*thick,
          arm:o.leg*(front?1.311:1.368)*thick,bone:o.leg,paw:o.paw*(front?1:.967),
          foot:front?.033*L:-.046*L,flat:!front,toe:front?1.61:1.77,five:true,
          up:bands(side,side,belly,mitt),low:bands(belly,mitt,mitt),toes:mitt,
          claw:grizzly?'#AC9067':black,mark:fur,tag});
      }
      b.muzzle=[x,mouth];
    }
  };
}

export const brown_bear=bear('brown_bear',{
  size:.52,len:2.05,young:.36,female:.86,
  outline:[[-.713,.722,.503,.132],[-.61,.928,.392,.253],[-.398,1.035,.371,.286],
    [-.151,1.024,.323,.306],[.082,1.061,.309,.318],[.241,1.172,.324,.321,.421],
    [.37,1.198,.325,.295,.369],[.491,1.105,.361,.277],[.611,.891,.41,.211],[.684,.763,.528,.077]],
  nape:[[.298,.827,.258,.27],[.441,.843,.297,.277],[.558,.907,.254,.241],[.744,.917,.201,.188]],
  head:[.739,.941],skull:.207,eye:[.904,.94],nose:[1.115,.808],pad:.068,
  front:[.372,.777,.165],rear:[-.402,.706,.162],wrist:.422,heel:.375,leg:.102,paw:.11,shoulder:.228,tail:[-.68,.731],
  coat:['#BB8D59','#966338','#77472D','#5B3826','#392925','#BA8651','#AD825B']
});
export const black_bear=bear('black_bear',{
  size:.42,len:1.66,young:.34,female:.86,
  outline:[[-.578,.624,.407,.087],[-.499,.781,.336,.188],[-.331,.891,.281,.246],
    [-.094,.882,.258,.272],[.11,.851,.241,.25],[.234,.864,.254,.239],[.36,.848,.288,.197],
    [.497,.784,.386,.174],[.553,.668,.434,.082]],
  nape:[[.225,.633,.214,.182],[.327,.665,.238,.226],[.464,.746,.191,.182],[.589,.779,.178,.166]],
  head:[.588,.814],skull:.157,eye:[.74,.811],nose:[.914,.702],pad:.054,
  front:[.308,.651,.137],rear:[-.319,.596,.136],wrist:.365,heel:.316,leg:.077,paw:.085,shoulder:.167,tail:[-.539,.652],
  coat:['#493D34','#342E2E','#302A2B','#262328','#231F22','#B48454','#D0A475']
});
export const polar_bear=bear('polar_bear',{
  size:.6,len:2.4,young:.3,female:.82,
  outline:[[-.877,.838,.592,.116],[-.783,1.087,.428,.246],[-.529,1.22,.369,.341],
    [-.354,1.219,.344,.339],[-.07,1.163,.331,.358],[.172,1.151,.341,.336],
    [.334,1.138,.363,.327],[.549,1.047,.424,.254],[.719,.822,.5,.112]],
  nape:[[.238,.791,.287,.268],[.437,.806,.302,.274],[.614,.847,.267,.236],[.799,.923,.235,.199],[1.018,.984,.179,.165]],
  head:[1.013,1.014],skull:.207,eye:[1.189,1.017],nose:[1.417,.854],pad:.072,
  front:[.427,.811,.196],rear:[-.478,.789,.194],wrist:.465,heel:.424,leg:.113,paw:.143,shoulder:.243,tail:[-.814,.886],
  coat:['#FFFAE8','#F6ECD3','#ECE3CA','#E0D3B4','#E1D3B4','#E6D6B9','#F3E6C9']
});
