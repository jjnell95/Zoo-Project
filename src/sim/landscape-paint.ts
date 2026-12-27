import { TERRAIN, TERRAIN_IDS, waterDepth } from '../content/index.ts';
import type { TerrainId } from '../core/types.ts';
import { hash2 } from '../core/rng.ts';
import { traceDrawing, type Drawing } from './footprint.ts';

/** Each swath grades outwards from its centre. The layers are ordinary
 * paints, so individual tiles remain editable and travel with blueprints. */
type Layer=TerrainId|readonly TerrainId[];
export interface Landscape {
  name:string;
  layers:[TerrainId,Layer,Layer];
  bed?:'fresh'|'salt';
  thin?:true;
}
export const LANDSCAPES:Landscape[]=[
  {name:'River bend',layers:['fresh_pool','fresh_ford',['silt','hummocks','marsh']]},
  {name:'Marsh creek',layers:['reed_channel','fresh_ford',['marsh','marsh','peat']]},
  {name:'Spring pool',layers:['fresh_pool','fresh_ford',['moss','moss','shale']]},
  {name:'Tidal inlet',layers:['salt_pool','salt_shelf',['sand','black_sand','tidal_rock']]},
  {name:'Polar cove',layers:['salt_pool','salt_shelf',['blue_ice','snow','moraine']]},
  {name:'Game trail',layers:['game_trail',['straw','pasture'],['tall_grass','fescue','tall_grass']],thin:true},
  {name:'Mud bath',layers:['wallow',['mud','silt'],['hummocks','savanna']]},
  {name:'Grazing glade',layers:['pasture',['pasture','meadow'],['fescue','tall_grass','prairie']]},
  {name:'Oak clearing',layers:['bluebell_wood',['leaves','oak_litter'],'woodland']},
  {name:'Redwood hollow',layers:['sorrel_bed',['redwood_duff','oak_litter'],'redwood_duff']},
  {name:'Boreal heath',layers:['bilberry_heath',['feather_moss','taiga'],'needlebed']},
  {name:'Rainforest floor',layers:['moss',['rain_litter','jungle'],['laterite','rain_litter']]},
  {name:'Dune ridge',layers:['dunes',['sand','wind_sand'],['desert_pavement','saltpan']]},
  {name:'Oxbow lake',layers:['oxbow','fresh_ford',['peat_bank','flood_meadow','alder_litter']]},
  {name:'Coastal bluff',layers:['basalt_shore',['oyster_sand','basalt_shore'],'coastal_turf']},
  {name:'Sheltered bay',layers:['eelgrass_bay','salt_shelf',['oyster_sand','oyster_sand','basalt_shore']]},
  {name:'Oyster bed',layers:['shell_bed',['oyster_sand','reef'],'basalt_shore'],bed:'salt'},
  {name:'Reef channel',layers:['lagoon',['shell_bed','reef'],'tidal_rock'],bed:'salt'},
  {name:'Shell bar',layers:['shell_bed','reef',['lagoon','reef']],bed:'salt'},
  {name:'Basalt ridge',layers:['tidal_rock',['black_sand','shale'],['black_sand','sand']],bed:'salt'},
  {name:'Sandy run',layers:['sand',['silt','sand'],['limestone','shale']],bed:'fresh'},
  {name:'River gravel',layers:['shale',['scree','limestone'],['silt','mud']],bed:'fresh'},
  {name:'Coral lagoon',layers:['oyster_sand',['lagoon','lagoon','shell_bed'],['reef','reef','shell_bed']],bed:'salt',thin:true},
  {name:'Lava shelf',layers:['basalt_shore',['black_sand','black_sand','tidal_rock'],['shell_bed','reef']],bed:'salt'},
  {name:'Silt channel',layers:['silt',['sand','silt'],['shale','scree','silt']],bed:'fresh',thin:true},
  {name:'Forest pool',layers:['peat',['mud','silt','mud'],['alder_litter','silt']],bed:'fresh'},
];

export function landscapes(tank:boolean,water?:'fresh'|'salt'){
  const choices=LANDSCAPES.filter(q=>!!q.bed===tank);
  if(tank&&water)choices.sort((a,b)=>Number(b.bed===water)-Number(a.bed===water));
  return choices;
}

/**
 * Retain the nearest part of the stroke at each point. Passing the edge
 * of the brush back over a channel must not fill it in. A protected
 * centre restores the original surface instead of leaving a stray skirt.
 */
export function landscapeStroke(d:Drawing,ground:Uint8Array,previous:Uint8Array,
  style:Landscape,width:number,allow?:(i:number,value:number)=>boolean) {
  const nearest=new Map<number,number>();
  const radius=2+width,inner=style.thin?.5:.57+.4*width;
  const values=style.layers.map(v=>(typeof v==='string'?[v]:v).map(id=>TERRAIN_IDS.indexOf(id)+1));
  function stamp(x:number,y:number,write:(i:number,v:number)=>void){
    for(let v=Math.max(0,y-radius);v<=Math.min(d.h-1,y+radius);v++){
      for(let u=Math.max(0,x-radius);u<=Math.min(d.w-1,x+radius);u++){
        const i=v*d.w+u,sq=(u-x)**2+(v-y)**2;
        if(!ground[i]||sq>=(nearest.get(i)??Infinity))continue;
        const r=Math.sqrt(sq)+(hash2(u,v,379)-.5)*.41;
        if(r>radius+.23)continue;
        nearest.set(i,sq);
        const layer=r<inner?0:r<=1.53+.77*width?1:2;
        const group=values[layer];
        const pick=hash2(Math.floor(u*.62),Math.floor(v*.62),41)*.68+hash2(u,v,753)*.32;
        const n=group[Math.min(group.length-1,Math.floor(group.length*pick))];
        const old=TERRAIN_IDS[(previous[i]||ground[i])-1],now=TERRAIN_IDS[n-1];
        // Preserve crossings, tributaries and banks already detailed by
        // hand. Single paint is available to replace individual tiles.
        if(allow&&!allow(i,n) ||
           layer>0&&TERRAIN[old].water&&(!TERRAIN[now].water||
             !!previous[i]&&waterDepth(old)>waterDepth(now)) ||
           layer>0&&previous[i]&&old==='game_trail'){
          write(i,previous[i]);
        }else write(i,n);
      }
    }
  }
  return (from:number,to:number,write:(i:number,v:number)=>void)=>{
    traceDrawing(d,from,to,(x,y)=>stamp(x,y,write));
  };
}
