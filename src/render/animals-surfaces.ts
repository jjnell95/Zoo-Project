import type { SpeciesId } from '../content/ids.ts';

// Codes travel in the alpha byte of each vertex. Keep each inside the
// corresponding material band in view-coat (fish, smooth, shark, scale, fur).
export const SURFACE = {
  silver: 65,
  shell: 78,
  whale: 81,
  reptile: 86,
  shark: 96,
  pebble: 125,
  armor: 128,
  plume: 236,
  wetFur: 249,
} as const;

export function fossilCoat(id: SpeciesId, skin: 'hair' | 'hide' | 'wet'): number {
  switch (id) {
    case 'xiphactinus':
    case 'leedsichthys':
      return SURFACE.silver;
    case 'megalodon':
    case 'helicoprion':
      return SURFACE.shark;
    case 'basilosaurus':
    case 'livyatan':
      return SURFACE.whale;
    case 'anomalocaris':
    case 'asteroceras':
    case 'eurypterus':
    case 'dunkleosteus':
      return SURFACE.shell;
    case 'borealopelta':
    case 'ankylosaurus':
    case 'edmontonia':
      return SURFACE.armor;
    default:
      return skin === 'wet' ? SURFACE.reptile : skin === 'hair' ? SURFACE.plume : SURFACE.pebble;
  }
}
