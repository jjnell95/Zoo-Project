import type { ModelResident } from '../core/types.ts';
import type { Blueprint, PrintRoom } from '../core/blueprint.ts';
import { SPECIES, BUILDINGS, PROPS, TERRAIN } from '../content/index.ts';
import { roomTiles, standTiles, tileAt } from '../sim/blueprint.ts';
import { canAdoptFamily, familyOrder, plannedNumber } from '../sim/adoption.ts';
import { drawnLength, fromAfar } from './animals.ts';

interface Place {x:number;z:number;wet:boolean;cost:number}
interface Resident extends Place {
  reach:number; angle:number; id:NonNullable<PrintRoom['species']>; male:boolean; young:boolean; scale:number; color?:number; swimHeight?:number;
}

/** Site the preview animals for the isometric eye at (-.7,.72,.7).
 * A high tree can hide a whole animal two tiles behind it. Low vegetation
 * can share space with a herd, just as it can in an occupied habitat. */
export function previewResidents(p:Blueprint,room:PrintRoom,live?:ModelResident[]) {
  const chosen:Resident[]=[];
  if(live){
    const floor=new Set(roomTiles(p,room));
    for(const a of live){
      const t=Math.floor(a.z)*p.w+Math.floor(a.x);
      if(!floor.has(t))continue;
      const length=drawnLength(a.id),scale=fromAfar(length,440/(p.w+p.h));
      const wet=!room.salinity&&!!TERRAIN[p.soil[t]!]?.water;
      chosen.push({...a,wet,cost:0,scale,reach:scale*length*(a.young?.31:.47)});
    }
    return chosen;
  }
  if(!room.species)return chosen;
  const species=room.community??[room.species],tank=!!room.salinity;
  const tiles=roomTiles(p,room),inside=new Set(tiles),home=new Set(tiles);
  const obstacles:{x:number;z:number;h:number;r:number}[]=[];
  for(const b of p.stands)for(const i of standTiles(p,b)){
    home.delete(i);
    obstacles.push({x:i%p.w+.5,z:Math.floor(i/p.w)+.5,h:BUILDINGS[b.def].height,r:.72});
  }
  for(const q of p.plants){
    const d=PROPS[q.def],h=d.height*q.scale;
    if(d.kind==='tree'||d.kind==='rock'&&d.size===2)home.delete(tileAt(p,q));
    if(h>.21)obstacles.push({x:q.x,z:q.y,h,r:d.kind==='tree'?Math.min(1.4,h*.5):d.size*.31});
  }
  const spots:Place[]=[];
  for(const i of home){
    const x=i%p.w+.5,z=Math.floor(i/p.w)+.5;
    const wet=!tank&&!!TERRAIN[p.soil[i]!]?.water;
    // Leave a clear sight line over the near fence, especially for swimmers.
    let cost=(!inside.has(i-1)||x<1||!inside.has(i+p.w))?3:0;
    if(!inside.has(i+p.w-1))cost+=1.35;
    for(const o of obstacles){
      const dx=o.x-x,dz=o.z-z,across=Math.abs(dx+dz)*Math.SQRT1_2;
      if(across>o.r+.32)continue;
      const depth=(dz-dx)*Math.SQRT1_2;
      if(depth<-.33)continue;
      const occlusion=Math.min(1,Math.max(0,o.h-.73*depth-.1))*(1-across/(o.r+.32));
      cost+=5*occlusion;
    }
    for(const a of [-1,1])for(const b of [-1,1]){
      const t=x+a<0||x+a>=p.w||!home.has(i+b*p.w+a);
      if(t)cost+=.47;
    }
    spots.push({x,z,wet,cost});
  }
  // Show one of each kind first, then fill out the groups. Prefer a dry
  // bank for the first animal and open water for a second swimmer.
  // Most small animals are enlarged a little for the miniature. In a
  // full flock this can turn one real tile of space into two on the model.
  const dense=room.groups&&species.reduce((n,id)=>n+plannedNumber(id,room.groups),0)>.45*spots.length;
  const groups=species.map(id=>room.groups?.[id]&&familyOrder(room.groups[id]!));
  const limit=room.groups?Math.max(...species.map(id=>plannedNumber(id,room.groups))):4;
  for(let j=0;j<limit;j++)for(const [kind,id] of species.entries()){
    const sp=SPECIES[id];
    if(j>=plannedNumber(id,room.groups))continue;
    const part=groups[kind]?.[j];
    const family=!!room.family&&canAdoptFamily(id),young=part?part.young:family&&j===1;
    const dam=young?chosen.filter(a=>a.id===id&&!a.male&&!a.young)[part?.dam??0]:undefined;
    const length=drawnLength(id),zoom=fromAfar(length,440/(p.w+p.h));
    const scale=dense?Math.min(zoom,Math.max(1,1.05/length)):zoom;
    const reach=scale*length*(young?.31:.47);
    let best:Place|undefined,score=Infinity;
    for(const q of spots){
      if(q.wet&&sp.water!=='swim')continue;
      let distance=Infinity,crowded=false;
      for(const a of chosen){
        if(Math.hypot(a.x-q.x,a.z-q.z)<Math.max(.95,a.reach+reach)){crowded=true;break;}
        distance=Math.min(distance,Math.abs(a.x-q.x+a.z-q.z)*Math.SQRT1_2);
      }
      if(crowded)continue;
      const center=(kind-(species.length-1)*.5)*.185;
      const weight=Math.hypot(q.x-p.w*(.46+center),q.z-p.h*(.53+center))+
        Math.max(0,scale*length*(young?1:1.35)-distance)*2+q.cost+
        (q.wet?(j&&!young?-1.35:1.8):0)+(dam?Math.hypot(dam.x-q.x,dam.z-q.z)*1.35:0);
      if(weight<score){score=weight;best=q;}
    }
    if(!best)continue;
    chosen.push({...best,reach,id,scale,young,male:part?part.male:family?j===2:j===0,angle:[-2.97,-.32,-1.93,.38][(j+kind)%4]});
  }
  return chosen;
}
