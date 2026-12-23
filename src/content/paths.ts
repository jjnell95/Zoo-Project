import type { PathId, PathDef } from '../core/types.ts';
export const PATHS: Record<PathId, PathDef> = {
  concrete: { id: 'concrete', name: 'Concrete path', cost: 3, color: '#D9D3C6', speed: 1, appeal: 0 },
  gravel: { id: 'gravel', name: 'Dirt path', cost: 3, color: '#CFA976', speed: 0.92, appeal: 0 },
  asphalt: { id: 'asphalt', name: 'Asphalt path', cost: 4, color: '#8B8A8E', speed: 1.05, appeal: -1 },
  brick: { id: 'brick', name: 'Brick path', cost: 7, color: '#C8704E', speed: 1, appeal: 2, research: 'fine_paving' },
  cobblestone: { id: 'cobblestone', name: 'Cobblestone path', cost: 8, color: '#B3AA9A', speed: 1, appeal: 3, research: 'fine_paving' },
  boardwalk: { id: 'boardwalk', name: 'Boardwalk', cost: 8, color: '#BE8C56', speed: 1, appeal: 3, research: 'fine_paving' },
  terrazzo: { id: 'terrazzo', name: 'Patterned tile path', cost: 11, color: '#F0E2C4', speed: 1.1, appeal: 4, research: 'fine_paving' },
};
