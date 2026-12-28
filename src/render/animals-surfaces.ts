import type { SpeciesId } from '../content/ids.ts';

// Codes travel in the alpha byte of each vertex. Keep each inside the
// corresponding material band in view-coat (fish, smooth, shark, scale, fur).
export const SURFACE = {
  broadScales:59,
  fineScales:61,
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

// Side scales on the moving body only. Mandarinfish have a mucus
// coat, and the large river fish already have modelled bony plates.
export function reefSurface(id:SpeciesId){
  switch(id){
    case 'parrotfish':case 'garibaldi':case 'archerfish':case 'piranha':case 'blue_ram':
      return SURFACE.broadScales;
    case 'emperor_angelfish':case 'powder_blue_tang':case 'foxface':
    case 'firefish':case 'sixline_wrasse':case 'banggai_cardinal':
    case 'pajama_cardinal':case 'cardinal_tetra':case 'regal_angelfish':case 'copperband':case 'bannerfish':
    case 'royal_gramma':case 'cleaner_wrasse':case 'yellow_tang':case 'discus':
      return SURFACE.fineScales;
  }
}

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
