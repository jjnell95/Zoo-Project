import type { SpeciesId } from './types.ts';
import { clamp } from './grid.ts';

// Stroke bouts and coasting share one clock between simulation and skeleton.
// Each period is in simulation ticks. The floor is the residual effort on
// a glide. A filter feeder keeps swimming, a jet can almost stop completely.
const rhythm: Partial<Record<SpeciesId, [period: number, floor: number]>> = {
  elasmosaurus: [94, 0.19],
  plesiosaurus: [57, 0.12],
  liopleurodon: [74, 0.13],
  archelon: [88, 0.07],
  mosasaurus: [73, 0.31],
  tylosaurus: [67, 0.23],
  ichthyosaurus: [41, 0.28],
  shonisaurus: [91, 0.34],
  basilosaurus: [97, 0.27],
  livyatan: [102, 0.16],
  megalodon: [84, 0.36],
  helicoprion: [68, 0.33],
  dunkleosteus: [56, 0.22],
  leedsichthys: [110, 0.53],
  xiphactinus: [39, 0.13],
  asteroceras: [24, 0.03],
  anomalocaris: [45, 0.23],
  eurypterus: [33, 0.27],
};

export function strokePower(species: SpeciesId, id: number, tick: number): number {
  const r = rhythm[species];
  if (!r) return 1;
  const phase = ((tick + id * 47) % r[0]) / r[0];
  const coast = clamp((Math.cos(phase * Math.PI * 2) - 0.04) / 0.84, 0, 1);
  return 1 - (1 - r[1]) * coast * coast * (3 - 2 * coast);
}
