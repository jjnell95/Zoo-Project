import type { PathId, PathDef } from '../core/types.ts';
export const PATHS: Record<PathId, PathDef> = {
  gravel: { id: 'gravel', name: 'Pea gravel', cost: 3, color: '#D8CBB0', speed: 0.92, appeal: 0 },
  asphalt: { id: 'asphalt', name: 'Asphalt', cost: 4, color: '#8E8C90', speed: 1.05, appeal: -1 },
  brick: { id: 'brick', name: 'Herringbone brick', cost: 7, color: '#C27A5C', speed: 1, appeal: 2, research: 'fine_paving' },
  terrazzo: { id: 'terrazzo', name: 'Terrazzo', cost: 11, color: '#EFE6DC', speed: 1.1, appeal: 4, research: 'fine_paving' },
  boardwalk: { id: 'boardwalk', name: 'Boardwalk', cost: 8, color: '#B88D62', speed: 1, appeal: 3, research: 'fine_paving' },
};
