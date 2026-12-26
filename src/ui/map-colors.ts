import { TERRAIN_IDS } from '../content/ids.ts';
import { TERRAIN } from '../content/terrain.ts';
import type { TerrainId } from '../core/types.ts';

// The model and the survey have no ground texture, sky light or cast
// shadow passes. Use the midtones of the finished habitat on the paper.
const paints:Partial<Record<TerrainId,[string,string]>>={
  lawn:['#A7BE68','#62894B'],meadow:['#B7C772','#759947'],
  woodland:['#949450','#745A3E'],taiga:['#87985B','#605339'],
  jungle:['#729842','#345F3D'],moss:['#629957','#3E7246'],
  fresh:['#74C0B6','#295961'],salt:['#65C0BE','#225673'],
  marsh:['#A2AE57','#78813E'],silt:['#B6A77E','#887857'],
};
const rgb=(s:string)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
export const mapColors=TERRAIN_IDS.map(id=>{
  const [a,b]=paints[id]??[TERRAIN[id].color,TERRAIN[id].colorB];
  return [rgb(a),rgb(b)];
});
