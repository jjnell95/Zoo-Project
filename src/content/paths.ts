import type { PathId, PathDef } from '../core/types.ts';
export const PATHS: Record<PathId, PathDef> = {
  concrete: { id: 'concrete', name: 'Concrete path', cost: 3, color: '#D9D3C6', speed: 1, appeal: 0 },
  gravel: { id: 'gravel', name: 'Dirt path', cost: 3, color: '#CFA976', speed: 0.92, appeal: 0 },
  asphalt: { id: 'asphalt', name: 'Asphalt path', cost: 4, color: '#8B8A8E', speed: 1.05, appeal: -1 },
  brick: { id: 'brick', name: 'Brick path', cost: 7, color: '#C8704E', speed: 1, appeal: 2, research: 'fine_paving' },
  cobblestone: { id: 'cobblestone', name: 'Cobblestone path', cost: 8, color: '#B3AA9A', speed: 1, appeal: 3, research: 'fine_paving' },
  boardwalk: { id: 'boardwalk', name: 'Boardwalk', cost: 8, color: '#BE8C56', speed: 1, appeal: 3, research: 'fine_paving' },
  terrazzo: { id: 'terrazzo', name: 'Patterned tile path', cost: 11, color: '#F0E2C4', speed: 1.1, appeal: 4, research: 'fine_paving' },
  flagstones: { id: 'flagstones', name: 'Slate flagstones', cost: 6, color: '#807E81', speed: 1.03, appeal: 1 },
  terracotta: { id: 'terracotta', name: 'Terracotta court', cost: 8, color: '#D68E65', speed: 1.04, appeal: 2, research: 'fine_paving' },
  seaglass: { id: 'seaglass', name: 'Sea glass mosaic', cost: 12, color: '#6ABDB5', speed: 1.08, appeal: 4, research: 'fine_paving' },
  endgrain: { id: 'endgrain', name: 'Cedar rounds', cost: 5, color: '#B99168', speed: 0.96, appeal: 2 },
  fossil_walk: { id: 'fossil_walk', name: 'Fossil trail', cost: 10, color: '#E3C787', speed: 1, appeal: 4, research: 'fine_paving' },
  paw_stones: { id: 'paw_stones', name: 'Paw print walk', cost: 6, color: '#EDC58E', speed: 1.02, appeal: 2 },
  limestone: {id:'limestone',name:'Cut limestone',cost:9,color:'#DBCCB5',speed:1.04,appeal:3,research:'fine_paving'},
  hardwood: {id:'hardwood',name:'Hardwood deck',cost:9,color:'#A26643',speed:1,appeal:3,research:'fine_paving'},
  sunburst: { id: 'sunburst', name: 'Sunburst mosaic', cost: 12, color: '#E4AE85', speed: 1.08, appeal: 4, research: 'fine_paving' },
};
