import { THUNDER_ANIMALS, COAST_IDS, type SpeciesId } from '../content/ids.ts';
import type { SpeciesDef } from './types.ts';

const thunder = new Set<SpeciesId>(THUNDER_ANIMALS);
const coast = new Set<SpeciesId>(COAST_IDS);
const seaReptiles = new Set<SpeciesId>([
  'archelon',
  'plesiosaurus',
  'tylosaurus',
  'shonisaurus',
  'ichthyosaurus',
  'mosasaurus',
  'elasmosaurus',
  'liopleurodon',
]);
const longNecks = new Set<SpeciesId>(['dreadnoughtus','apatosaurus', 'shunosaurus', 'diplodocus', 'brachiosaurus', 'amargasaurus', 'argentinosaurus']);
const plated = new Set<SpeciesId>(['sauropelta','borealopelta', 'ankylosaurus', 'edmontonia', 'stegosaurus', 'kentrosaurus']);
const beaked = new Set<SpeciesId>(['regaliceratops','pachyrhinosaurus', 'centrosaurus', 'triceratops', 'styracosaurus', 'protoceratops', 'psittacosaurus']);

/** Shared by the adoption catalog, the park directory and the dig ledger. */
export function fossilGroups({ id, group, water, biome, diet }: SpeciesDef): string[] {
  if (group !== 'prehistoric') return [];
  if (id === 'dodo' || id === 'thylacine') return ['Recent extinctions'];
  const tags = coast.has(id) ? ['Fossil Coast'] : [];
  if (water === 'aquatic') {
    const family = seaReptiles.has(id)
      ? 'Marine reptiles'
      : id === 'livyatan' || id === 'basilosaurus'
        ? 'Ancient whales'
        : id === 'asteroceras' || id === 'anomalocaris' || id === 'eurypterus'
          ? 'Ancient invertebrates'
          : 'Ancient fish';
    return ['Ancient seas', ...tags, family];
  }
  if (biome !== 'mesozoic') return ['Ice Age'];
  if (thunder.has(id)) tags.push('Thunder Basin','New arrivals');
  if (id !== 'dimetrodon') tags.push('Dinosaurs');
  if (longNecks.has(id)) tags.push('Sauropods');
  if (plated.has(id)) tags.push('Armored dinosaurs');
  if (beaked.has(id)) tags.push('Ceratopsians');
  return [...tags, diet === 'omnivore' ? 'Omnivores' : diet === 'carnivore' || diet === 'piscivore' ? 'Meat eaters' : 'Plant eaters'];
}

const findBy: Partial<Record<SpeciesId, string>> = {
  dreadnoughtus:'titanosaur titanosaurian giant long neck',carcharodontosaurus:'shark toothed carcharodontosaur hunter',
  regaliceratops:'crowned horned dinosaur frill',ouranosaurus:'sail back iguanodont',gigantoraptor:'giant feathered oviraptor',
  sauropelta:'armored dinosaur nodosaur spikes',
  eurypterus: 'sea scorpion eurypterid',
  asteroceras: 'ammonite spiral shell',
  anomalocaris: 'radiodont',
  archelon: 'giant sea turtle',
  helicoprion: 'tooth whorl buzzsaw shark',
  megalodon: 'giant shark',
  xiphactinus: 'bulldog fish',
  leedsichthys: 'giant filter feeder',
  basilosaurus: 'early whale',
  livyatan: 'sperm whale',
  shonisaurus: 'giant ichthyosaur',
  liopleurodon: 'pliosaur',
  tylosaurus: 'mosasaur',
  elasmosaurus: 'plesiosaur',
  yutyrannus: 'feathered tyrannosaur',
  gallimimus: 'ostrich mimic',
  deinocheirus: 'terrible hand',
  citipati: 'feathered oviraptor',
  psittacosaurus: 'parrot lizard',
  lambeosaurus: 'duckbill hadrosaur',
  corythosaurus: 'duckbill hadrosaur',
  parasaurolophus: 'duckbill hadrosaur',
  tyrannosaurus: 't rex',
  utahraptor: 'raptor',
  velociraptor: 'raptor',
};
export function fossilWords(s: SpeciesDef): string {
  if (s.group !== 'prehistoric') return '';
  return [s.water === 'aquatic' ? 'prehistoric marine life' : 'prehistoric', findBy[s.id] ?? ''].join(' ');
}
