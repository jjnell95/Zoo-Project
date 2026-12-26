// The landscape behind Three Gardens. Built on the same editable grid
// as the exhibits, so stretches can be copied into a new park.
import type { PropId, SetupKit, TerrainId } from '../src/core/types.ts';
import { hash2 } from '../src/core/rng.ts';
import { PROPS } from '../src/content/index.ts';
import { off } from '../src/content/grounds-kit.ts';
import { noise } from '../src/sim/world.ts';
import { flowing } from './starter-kit.ts';

export function woodedValley(z:SetupKit, south:number) {
  const line=flowing([[11,9],[17,7],[21,9],[29,7],[35,9],[42,4.8],[49,6],[53,9],
    [61,10.5],[68,7.5],[74,10],[82,9]].map(([x,d])=>[x,south-d]));
  const bounds=[4,south-24,88,24] as const;
  const bowl=(x:number,y:number,cx:number,cy:number,w:number,h:number)=>
    Math.max(0,1-((x-cx)/w)**2-((south-y-cy)/h)**2);
  // Wind around the raised spurs and spread into quiet backwaters.
  const bank=(x:number,y:number)=>{
    const d=off(line,x,y).d;
    return d-1.14-1.06*bowl(x,y,16,8,6,5)-1.78*bowl(x,y,46,5,8,5)
      -.92*bowl(x,y,74,9,5,4)-.82*(noise(x/2.5,y/2,35)-.5);
  };
  z.mold(...bounds,(x,y,level)=>{
    const d=south-y;
    const ridge=Math.max(5.8*bowl(x,y,17,15,10.7,7.1),4.2*bowl(x,y,28,13,9,6.2),
      3.7*bowl(x,y,35,15,6,4.3),5.5*bowl(x,y,54,13,11.4,7.1),
      3.1*bowl(x,y,69,13,7,6),4.2*bowl(x,y,80,14,8,6.2),
      2.1*bowl(x,y,28,3,8,3),2.7*bowl(x,y,61,4,7,4));
    const crest=ridge*(.53+.64*noise(x/4,y/3,27))+.69*bowl(x,y,38,13,32,7);
    return level+Math.max(0,Math.min(crest,(bank(x,y)-.88)*1.18,d*.86-1,6));
  });
  const soil=(i:number,j:number,h:number):TerrainId|null=>{
    const x=i+.5,y=j+.5,d=south-y;
    const edge=bank(x,y);
    const fleck=noise(x/3.7,y/2.7,20)*.74+.26*noise(x/1.5,y/1.7,2);
    if(edge<=0)return 'fresh';
    if(edge<1.3)return fleck<.35?'silt':fleck<.61?'marsh':'moss';
    if(h>3.8&&fleck>.57)return fleck>.72?'shale':'lichen_rock';
    if(h>4)return fleck<.29?'woodland':'needlebed';
    if(d>17+noise(x/5,y/4,97)*4.4||x<6||x>90)return null;
    if(x>65&&d<7)return fleck<.53?'meadow':'prairie';
    if(fleck<.31)return 'moss';
    if(fleck<.52)return 'meadow';
    if(fleck>.72&&x>59)return 'prairie';
    return fleck<.61?'woodland':'taiga';
  };
  z.paint(...bounds,soil);

  const items:{def:PropId;x:number;y:number;scale:number}[]=[];
  const {world}=z.sim.state;
  for(let j=south-23;j<south;j++)for(let i=5;i<91;i++) {
    const x=i+.5,y=j+.5,d=south-y,edge=bank(x,y);
    const random=(seed:number)=>hash2(i,j,seed+22);
    const v=j*(world.w+1)+i;
    const h=(world.heights[v]+world.heights[v+1]+world.heights[v+world.w+1]+world.heights[v+world.w+2])*.25;
    const type=soil(i,j,h);
    if(!type)continue;
    const grove=.66*noise(x/4.2,y/3.4,218)+.34*noise(x/1.96,y/2.54,61);
    const drift=noise(x/3.4,y/1.9,35);
    const pick=(...ids:PropId[])=>ids[Math.floor(random(32)*ids.length)];
    const add=(id:PropId,n=1)=>{
      const scale=Math.min(1.15,.87+random(42)*.29+(h>3?.048:0));
      if(PROPS[id].size===2)items.push({def:id,x,y,scale});
      else for(let k=0;k<n;k++){
        const q=(Math.floor(random(49)*4)+k)%4;
        items.push({def:id,x:i+(q%2?.75:.25),y:j+(q<2?.25:.75),scale:Math.max(.85,scale-k*.105)});
      }
    };
    const wet=edge<1.42, rock=type==='shale'||type==='lichen_rock';
    if(type==='fresh') {
      if(edge>-.65&&drift>.54&&random(28)<.63)add(pick('reeds','sedge','soft_rush'),2);
      else if(drift<.38&&random(6)<.38)add(pick('water_lily','water_lily','lotus'));
    } else if(rock&&random(19)<.52) {
      add(pick('boulder','erratic','boulder','boulder'));
    } else if(random(29)<(grove>.54?.51:grove>.4?.24:.033)) {
      if(wet)add(pick('willow','water_tupelo','bald_cypress'));
      else if(h>3.2)add(pick('spruce','larch','birch','spruce'));
      else if(d<6&&x>63)add(pick('cottonwood','oak','stone_pine'));
      else if(drift>.47)add(pick('oak','beech','maple','birch'));
      else add(pick('dogwood','birch','elm','magnolia'));
    } else if(wet&&random(51)<.61) {
      if(drift<.25)add(pick('boulder','hollow_log','boulder'));
      else add(drift<.63?pick('sedge','royal_fern','soft_rush'):pick('iris','marsh_marigold'),2);
    } else if(grove>.46&&random(45)<.5) {
      add(random(61)<.18?'hollow_log':pick('maidenhair','cinnamon_fern','giant_fern'));
    } else if(!rock&&drift>.58&&random(74)<.43) {
      add(h>3?pick('fireweed','heather','lupine'):pick('bluestem','feather_grass','lupine'),2);
    }
  }
  const result=z.sim.apply({type:'prop',items});
  if(!result.ok||result.bad)throw new Error(result.reason||'Could not plant the valley');
}
