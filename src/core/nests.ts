import type { SpeciesId } from './types.ts';

/** What a clutch lies in: a scrape or a mound of sand, a heap of reeds, sticks and leaves, or a ring of stones. */
export type NestKind = 'sand' | 'sticks' | 'stones';
/** The open ground, or up a tree, where a platform is better still. Those that nest in a tree hole or a burrow lay out of sight, and only where a shelter offers one. */
export type NestPlace = 'ground' | 'tree' | 'hollow' | 'burrow';
/** Who stays with the eggs. A pair takes turns. Most turtles and lizards bury theirs and leave. */
export type Keeper = 'mother' | 'father' | 'pair' | 'nobody';
export interface Nesting {
  kind: NestKind; keeper: Keeper;
  sits: boolean;                        // on the eggs. The others lie beside them and keep watch
  place: NestPlace;
}
/** A clutch on the ground: its tile, and the tick it was laid. Always a new object, never changed in place. */
export interface Nest { tile: number; laid: number }

const NESTS: Partial<Record<SpeciesId, Nesting>> = {};
const lay = (kind: NestKind, keeper: Keeper, ids: readonly SpeciesId[], { sits = true, place = 'ground' as NestPlace } = {}) => { for (const id of ids) NESTS[id] = { kind, keeper, sits: sits && keeper !== 'nobody', place }; };
// Birds. The kiwi's eggs stay in his burrow, and an emperor penguin's on the feet of its father.
lay('sand', 'pair', ['ostrich', 'chilean_flamingo', 'flamingo', 'blue_footed_booby']);
lay('sand', 'mother', ['snowy_owl']);
lay('stones', 'pair', ['penguin', 'peregrine', 'california_condor', 'andean_condor']);
lay('stones', 'mother', ['eagle_owl']);
lay('sticks', 'father', ['emu', 'cassowary', 'lesser_rhea']);
lay('sticks', 'pair', ['dodo', 'crowned_crane', 'red_crowned_crane', 'sandhill_crane', 'shoebill', 'pelican', 'brown_pelican', 'australian_pelican', 'black_swan']);
lay('sticks', 'pair', ['crowned_pigeon', 'harpy_eagle', 'scarlet_ibis', 'secretary_bird', 'bald_eagle', 'painted_stork', 'roadrunner'], { place: 'tree' });
lay('sticks', 'mother', ['great_grey_owl'], { place: 'tree' });
lay('sticks', 'mother', ['golden_pheasant', 'gambels_quail', 'peafowl', 'guineafowl', 'wild_turkey', 'trumpeter_swan', 'black_necked_swan', 'mallard', 'shoveler', 'pintail', 'ruddy_duck', 'canada_goose', 'nene', 'bar_headed_goose']);
lay('sticks', 'pair', ['bali_myna', 'cockatoo', 'toucan', 'kookaburra', 'kingfisher'], { place: 'hollow' });
lay('sand', 'pair', ['humboldt_penguin'], { place: 'burrow' });
lay('sand', 'pair', ['quetzalcoatlus'], { sits:false });
lay('sticks', 'pair', ['puffin'], { place: 'burrow' });
lay('sticks', 'mother', ['macaw', 'hyacinth', 'lorikeet', 'hornbill', 'barn_owl', 'american_kestrel', 'kestrel', 'wood_duck', 'mandarin_duck', 'hooded_merganser'], { place: 'hollow' });
// Reptiles. A python lies coiled round her eggs, and a king cobra heaps up leaves for hers.
lay('sticks', 'mother', ['reticulated_python']);
lay('sticks', 'mother', ['king_cobra', 'alligator', 'saltwater_crocodile', 'spectacled_caiman'], { sits: false });
lay('sand', 'mother', ['crocodile', 'gharial', 'komodo_dragon'], { sits: false });
lay('sand', 'nobody', ['giant_tortoise', 'radiated_tortoise', 'sulcata', 'box_turtle', 'snapping_turtle', 'mata_mata', 'marine_iguana', 'green_iguana', 'tuatara', 'thorny_devil', 'panther_chameleon', 'leopard_gecko', 'frilled_lizard', 'gila_monster', 'dimetrodon']);
// Dinosaurs. Citipati was found sitting on its eggs, and its near relatives are taken to have done the same. The great sauropods buried theirs.
// Crocodiles and birds both watch over a nest, so the rest do here.
lay('sand', 'pair', ['gigantoraptor', 'citipati', 'velociraptor', 'utahraptor']);
lay('sand', 'nobody', ['dreadnoughtus', 'diplodocus', 'brachiosaurus', 'argentinosaurus', 'amargasaurus', 'apatosaurus', 'shunosaurus']);
lay('sticks', 'mother', ['ouranosaurus', 'parasaurolophus', 'corythosaurus', 'lambeosaurus', 'iguanodon'], { sits: false });
lay('sand', 'mother', ['carcharodontosaurus', 'sauropelta', 'regaliceratops', 'triceratops', 'stegosaurus', 'ankylosaurus', 'tyrannosaurus', 'spinosaurus', 'carnotaurus', 'styracosaurus', 'pachycephalosaurus', 'kentrosaurus', 'dilophosaurus', 'allosaurus', 'protoceratops', 'therizinosaurus', 'giganotosaurus',
  'baryonyx', 'edmontonia', 'centrosaurus', 'plateosaurus', 'ceratosaurus', 'acrocanthosaurus', 'yutyrannus', 'gallimimus', 'deinocheirus', 'borealopelta', 'pachyrhinosaurus', 'psittacosaurus'], { sits: false });

// The legendary birds bring kindling to their nests. The scaled
// guardians lie alongside their eggs instead of perching on the clutch.
lay('sticks', 'pair', ['phoenix', 'griffin']);
lay('stones', 'pair', ['dragon'], {sits:false});
lay('sticks', 'mother', ['hydra'], {sits:false});

/** How a species nests, if its eggs lie anywhere to be seen. */
export const nestingOf = (id: SpeciesId): Nesting | undefined => NESTS[id];
