import * as MythSea from './animals-myth-sea.ts';
import * as MythGlades from './animals-myth-glades.ts';
import * as MythBeasts from './animals-myth-beasts.ts';
import * as Thunder from './animals-thunder.ts';
import * as BigFish from './animals-big-fish.ts';
import * as RiverHerds from './animals-river-herds.ts';
import * as BlossomRiver from './animals-blossom-river.ts';
import * as BlossomForest from './animals-blossom-forest.ts';
import * as BlossomHerds from './animals-blossom-herds.ts';
import * as BlossomBirds from './animals-blossom-birds.ts';
import { gambels_quail, ringtail } from './animals-canyon.ts';
import { harpy_eagle, bali_myna, crowned_pigeon } from './animals-island-birds.ts';
import { fossa, numbat, quokka } from './animals-island-mammals.ts';
import { tree_kangaroo, proboscis_monkey } from './animals-island-trees.ts';
import { sumatran_tiger } from './animals-big-cats.ts';
import { ISLAND_REEF } from './animals-island-reef.ts';
import { ISLAND_SHARKS } from './animals-island-sharks.ts';
import { CETACEANS } from './animals-whale-coast.ts';
import { WATERFOWL_RIGS } from './animals-waterfowl.ts';
import { LAGOON_GIANTS } from './animals-lagoon-giants.ts';
import { LAGOON_INVERTS } from './animals-lagoon-inverts.ts';
import { BED_RIGS } from './animals-lagoon-bed.ts';
import { LONG_RIGS } from './animals-lagoon-long.ts';
import { LAGOON_FISH_RIGS } from './animals-lagoon-fish.ts';
// Which drawing belongs to which species. Add a file of rigs and spread it in here.
import type { SpeciesId } from '../core/types.ts';
import type { RigSpec } from './animals-motion.ts';
import { HOOFED } from './animals-hoofed.ts';
import { ANTELOPES } from './animals-antelopes.ts';
import { HUNTERS } from './animals-hunters.ts';
import { APES } from './animals-apes.ts';
import { BIRDS } from './animals-birds.ts';
import { OTHERS } from './animals-others.ts';
import { MARINE } from './animals-marine.ts';
import { DINOS } from './animals-dinos.ts';
import { FOSSILS } from './animals-fossils.ts';
import { OCEANS } from './animals-oceans.ts';
import { WILDLIFE } from './animals-wildlife.ts';
import { PLAINS } from './animals-plains.ts';
import { RIVER } from './animals-river.ts';
import { AVIARY } from './animals-aviary.ts';
import { WATERS } from './animals-waterworld.ts';
import { SNAKE_RIGS } from './animals-snakes.ts';
import { LIZARDS } from './animals-lizards.ts';
import { TURTLES } from './animals-turtles.ts';
import { SHORE_HOOFSTOCK } from './animals-shore-hoofstock.ts';
import { SHORE_CARNIVORES } from './animals-shore-carnivores.ts';
import { ARMORED_MAMMALS } from './animals-armor.ts';
import { HARES } from './animals-hare.ts';
import { PELAGIC } from './animals-pelagic.ts';
import { REEF } from './animals-reef.ts';
import { COILS } from './animals-coils.ts';
import { SHORE_INVERTEBRATES } from './animals-shore-invertebrates.ts';
import { COAST_HUNTERS } from './animals-coast-hunters.ts';
import { COAST_RUNNERS } from './animals-coast-runners.ts';
import { COAST_GIANTS } from './animals-coast-giants.ts';
import { COAST_HERBIVORES } from './animals-coast-herbivores.ts';
import { COAST_REPTILES } from './animals-coast-reptiles.ts';
import { COAST_WHALES } from './animals-coast-whales.ts';
import { COAST_FISH } from './animals-coast-fish.ts';
import { COAST_INVERTEBRATES } from './animals-coast-invertebrates.ts';
import { ICE_AGE } from './animals-iceage.ts';
import * as understory from './animals-understory.ts';
import * as glades from './animals-glades.ts';
import * as wildcats from './animals-wildcats.ts';
import * as southForest from './animals-asia-forest.ts';
import * as southHerds from './animals-asia-herds.ts';
import * as northBirds from './animals-north-birds.ts';
import * as prairie from './animals-north-prairie.ts';
import * as northernUngulates from './animals-north-hooves.ts';
import * as grasslands from './animals-grasslands.ts';
import { cape_porcupine, brush_tailed_porcupine } from './animals-porcupines.ts';
import { LANDLIFE_RIGS } from './animals-landlife.ts';
import { WATERLIFE } from './animals-waterlife.ts';
import { TREETOP_RIGS } from './animals-treetop.ts';

import { AQUARIA_RIGS } from './animals-aquaria.ts';
import { UNDERSTORY_RIGS } from './animals-trail-mammals.ts';
import { SKY_BIRDS_RIGS } from './animals-sky-birds.ts';
import { HERPS_RIGS } from './animals-herps.ts';
import { quetzalcoatlus } from './animals-pterosaur.ts';
import { black_howler, tufted_capuchin } from './animals-river-monkeys.ts';
import { atlantic_horseshoe_crab } from './animals-horseshoe.ts';
import { humboldt_penguin, lowland_tapir } from './animals-reserve-shore.ts';
import { ANDES_RIGS } from './animals-andes.ts';
import { PATAGONIA_RIGS } from './animals-patagonia.ts';
import { OUTCROP_RIGS } from './animals-outcrops.ts';
import { LEGENDS_RIGS } from './animals-legends.ts';
export const RIGS: Partial<Record<SpeciesId, RigSpec>> = { ...MythSea, ...MythGlades, ...MythBeasts, ...Thunder, ...BigFish, ...RiverHerds, ...BlossomRiver, ...BlossomForest, ...BlossomHerds, ...BlossomBirds, gambels_quail, ringtail, harpy_eagle, bali_myna, crowned_pigeon, fossa, numbat, quokka, tree_kangaroo, proboscis_monkey, sumatran_tiger, ...ISLAND_REEF, ...ISLAND_SHARKS, ...CETACEANS, quetzalcoatlus, humboldt_penguin, lowland_tapir, atlantic_horseshoe_crab, black_howler, tufted_capuchin, ...ANDES_RIGS, ...PATAGONIA_RIGS, ...OUTCROP_RIGS, ...WATERFOWL_RIGS, ...LAGOON_GIANTS, ...LAGOON_INVERTS, ...BED_RIGS, ...LONG_RIGS, ...LAGOON_FISH_RIGS, ...LEGENDS_RIGS, ...HERPS_RIGS, ...SKY_BIRDS_RIGS, ...UNDERSTORY_RIGS, ...AQUARIA_RIGS, ...HOOFED, ...ANTELOPES, ...HUNTERS, ...APES, ...BIRDS, ...OTHERS, ...MARINE, ...DINOS, ...PLAINS, ...RIVER, ...AVIARY, ...WATERS, ...SNAKE_RIGS, ...LIZARDS, ...TURTLES, ...SHORE_HOOFSTOCK, ...SHORE_CARNIVORES, ...ARMORED_MAMMALS, ...HARES, ...PELAGIC, ...REEF, ...COILS, ...SHORE_INVERTEBRATES, ...COAST_HUNTERS, ...COAST_RUNNERS, ...COAST_GIANTS, ...COAST_HERBIVORES, ...COAST_REPTILES, ...COAST_WHALES, ...COAST_FISH, ...COAST_INVERTEBRATES, ...ICE_AGE, ...WILDLIFE, ...OCEANS, ...FOSSILS, ...LANDLIFE_RIGS, ...WATERLIFE, ...TREETOP_RIGS, ...grasslands, ...northernUngulates, ...prairie, ...northBirds, ...southHerds, ...southForest, ...wildcats, ...glades, ...understory, cape_porcupine, brush_tailed_porcupine };

/** Stand-ins for a species nobody has drawn: a plain card maquette, one with legs and one that swims. */
export const PLAIN: RigSpec = {
  size: 0.5, len: 2,
  build(b) {
    const c = '#B8AFA2', d = '#8E867C';
    b.part('torso', null, [0, 0.95, 0], s => s.hull([[-0.85, 1.05, 0.85, 0.08], [-0.65, 1.25, 0.68, 0.27], [0, 1.2, 0.6, 0.32], [0.6, 1.28, 0.65, 0.27], [0.85, 1.12, 0.85, 0.1]], c));
    b.part('neck', 'torso', [0.68, 1.05, 0], s => s.limb([[0.62, 1.0, 0.24], [0.95, 1.35, 0.15]], c));
    b.part('head', 'neck', [0.93, 1.35, 0], s => s.limb([[0.85, 1.38, 0.1], [1.02, 1.36, 0.14], [1.32, 1.2, 0.08]], c).eye(1.08, 1.38, 0.105, 0.025));
    b.part('tail', 'torso', [-0.82, 1.1, 0], s => s.limb([[-0.8, 1.1, 0.06], [-0.98, 0.7, 0.03]], d, { seg: 5 }));
    b.leg('front', { hip: [0.55, 0.85, 0.16], knee: [0.55, 0.45, 0.16], sole: [0.55, 0, 0.16], bend: -1, upper: s => s.limb([[0.55, 0.95, 0.15], [0.55, 0.45, 0.075]], c, { z: 0.16 }), lower: s => s.limb([[0.55, 0.47, 0.075], [0.55, 0, 0.07]], d, { z: 0.16 }) });
    b.leg('hind', { hip: [-0.6, 0.95, 0.16], knee: [-0.7, 0.45, 0.16], sole: [-0.64, 0, 0.16], bend: 1, upper: s => s.limb([[-0.58, 1.05, 0.22], [-0.7, 0.45, 0.075]], c, { z: 0.16 }), lower: s => s.limb([[-0.7, 0.47, 0.075], [-0.64, 0, 0.07]], d, { z: 0.16 }) });
    b.muzzle = [1.32, 1.14];
  },
};
export const PLAIN_SWIMMER: RigSpec = {
  size: 0.6, len: 2.4, plan: { swimmer: { axis: 'side', amp: 0.35, stride: 0.9, idle: 0.4, limber: 0.8, ride: null, leap: 0 }, tail: 'still', tilt: 0 },
  build(b) {
    const c = '#8FA3AC';
    b.part('torso', null, [0.2, 0, 0], s => s.hull([[-0.4, 0.17, -0.16, 0.13], [0.1, 0.27, -0.25, 0.2], [0.7, 0.2, -0.19, 0.17], [1.2, 0.03, -0.05, 0.03]], c).eye(0.85, 0.05, 0.13, 0.03));
    b.part('tail', 'torso', [-0.4, 0, 0], s => s.limb([[-0.36, 0, 0.165, 0.13], [-1.0, 0, 0.06, 0.04]], c));
    b.part('tail2', 'tail', [-1.0, 0, 0], s => s.sheet([[[-0.95, 0, 0], [-1.25, 0.3, 0], [-1.15, 0, 0], [-1.25, -0.3, 0]]], c));
    b.pair('fin', 'torso', [0.5, -0.1, 0.16], s => s.sheet([[[0.55, -0.1, 0.15], [0.3, -0.2, 0.42], [0.35, -0.1, 0.15]]], c), { chiral: true });
    b.muzzle = [1.2, 0];
  },
};
