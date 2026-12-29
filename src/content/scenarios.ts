import type { ScenarioDef, Goal } from '../core/types.ts';
import { GROUNDS } from './grounds.ts';
import { SPECIES } from './species.ts';
import { FREE_MAPS, freeScenario, type FreeMap } from './grounds-free.ts';
// The scenarios, easiest first. Every one opens on a living zoo with something wrong with it. Briefs and goals give amounts as the player sees them, ten times the sim's own.
const g = (kind: Goal['kind'], target: number, label: string, x: Partial<Goal> = {}): Goal => ({ kind, target, label, ...x });
const have = (species: Goal['species'], count: number, label: string) => g('have_species', count, label, { species, count });

/** Every cat there is, so that a new one counts in Big Cat Country from the day it joins. */
const CATS = Object.values(SPECIES).filter(s => s.cat).map(s => s.id);

/** What `difficulty` is called, 1 to 5. */
export const DIFFICULTY = ['', 'Tutorial', 'Beginner', 'Intermediate', 'Advanced', 'Expert'] as const;

export const SCENARIOS: ScenarioDef[] = [
  { id: 'first_yard', name: 'Your First Zoo', place: 'Maple Park', difficulty: 1, size: [48, 48], seed: 1101, climate: 'temperate', money: 10000, loan: 0, startMonth: 3, startYear: 1, deadlineMonths: null,
    brief: 'Welcome, Director! Your zoo has one happy family of lions and a big empty lot right next to it. Build an exhibit there, adopt some animals and make your guests smile.', lesson: 'Fences, terrain, animals and zookeepers.',
    goals: [g('species_count', 4, 'Have 4 kinds of animals'), g('animal_happiness', 70, 'Keep animal happiness at 70 for a month'), g('guests_month', 450, 'Welcome 450 guests in a month')], research: [],
    view: { x: 25, y: 34, span: 24 }, setup: GROUNDS.first_yard },
  { id: 'the_pit', name: 'Bear Rescue', place: 'Old Mill Park', difficulty: 2, size: [44, 44], seed: 2207, climate: 'continental', money: 9500, loan: 0, startMonth: 8, startYear: 1, deadlineMonths: 20,
    brief: 'Two brown bears live on bare concrete in this run-down old zoo. Give them grass, trees, water and a cave of their own. Then bring the rest of the zoo back to life.', lesson: 'Reading what an animal needs and rebuilding an exhibit.',
    goals: [g('animal_happiness', 70, 'Keep both bears happy (70) for a month', { species: 'brown_bear', count: 2 }), g('species_count', 6, 'Have 6 kinds of animals'), g('guests_month', 400, 'Welcome 400 guests in a month')], research: ['shelter_design'],
    view: { x: 23, y: 30, span: 23 }, setup: GROUNDS.the_pit },
  { id: 'no_fences', name: 'Safari Without Fences', place: 'Golden Plains', difficulty: 2, size: [56, 52], seed: 3313, climate: 'arid', money: 9000, loan: 0, startMonth: 4, startYear: 1, deadlineMonths: 22,
    brief: 'Your guests want to feel like they are on safari, so wire, bars and glass are not allowed here. Use moats and walls instead. Fill the plains with African animals, and be careful with the lions!', lesson: 'Moats, walls and animals that live together.',
    goals: [have('lion', 2, 'Have 2 lions'), g('species_count', 10, 'Have 10 kinds of animals'), g('guests_month', 1000, 'Welcome 1,000 guests in a month')], research: ['natural_barriers', 'grasslands'], noBarriers: ['chain_link', 'steel_mesh', 'glass_wall', 'reinforced_glass', 'electric', 'split_rail'],
    view: { x: 29, y: 38, span: 25 }, setup: GROUNDS.no_fences },
  { id: 'big_cats', name: 'Big Cat Country', place: 'Tiger Ridge', difficulty: 3, size: [52, 52], seed: 11213, climate: 'temperate', money: 16000, loan: 0, startMonth: 5, startYear: 1, deadlineMonths: 26,
    brief: 'This zoo keeps cats and nothing else. You have tigers and leopards. Find room for lions, jaguars, cheetahs and more, and remember that every one of them can jump.', lesson: 'Strong fences and picky animals.',
    goals: [g('species_count', 7, 'Have 7 kinds of cats'), g('animal_happiness', 82, 'Keep animal happiness at 82 for a month'), g('guests_month', 1200, 'Welcome 1,200 guests in a month')], research: ['big_cats'], only: CATS,
    view: { x: 27, y: 38, span: 24 }, setup: GROUNDS.big_cats },
  { id: 'long_winter', name: 'Snow Zoo', place: 'Frost Lake', difficulty: 3, size: [52, 52], seed: 4409, climate: 'continental', money: 14000, loan: 4000, startMonth: 11, startYear: 1, deadlineMonths: 34,
    brief: 'It is cold up here, and polar bears love it. Fewer guests come in winter, so save some money for it. Choose animals with thick fur, or build heated houses for the others.', lesson: 'Cold weather, warm animals and saving money.',
    goals: [have('gray_wolf', 3, 'Have 3 gray wolves'), have('moose', 2, 'Have 2 moose'), g('species_count', 8, 'Have 8 kinds of animals'), g('no_loan', 1, 'Pay back the $40,000 loan'), g('money', 15000, 'Have $150,000 in the bank')], research: ['forest_floor', 'cold_country'],
    view: { x: 28, y: 38, span: 24 }, setup: GROUNDS.long_winter },
  { id: 'red_ink', name: 'Zoo in Debt', place: 'Bridgeport', difficulty: 3, size: [56, 52], seed: 5519, climate: 'temperate', money: 5000, loan: 12000, startMonth: 7, startYear: 1, deadlineMonths: 32,
    brief: 'This big zoo loses money every month. Tickets cost too much, there is one restroom, and nine people work here with little to do. Turn it around and pay back the bank.', lesson: 'Prices, staff, upkeep and what guests will pay for.',
    goals: [g('no_loan', 1, 'Pay back the whole $120,000 loan'), g('money', 7500, 'Have $75,000 in the bank'), g('animal_happiness', 78, 'Keep animal happiness at 78 for a month'), g('guest_happiness', 68, 'Keep guest happiness at 68 for a month')], research: ['grasslands', 'big_cats', 'menus', 'heavy_engineering', 'shelter_design'],
    view: { x: 30, y: 38, span: 25 }, setup: GROUNDS.red_ink },
  { id: 'low_tide', name: 'Ocean Park', place: 'Pelican Bay', difficulty: 3, size: [52, 48], seed: 6607, climate: 'coastal', money: 15000, loan: 0, startMonth: 5, startYear: 1, deadlineMonths: 32,
    brief: 'Your park is right by the sea, with sea lions, sea turtles and a show stadium. Add sea otters, and then bring in the stars everybody is waiting for: a pod of dolphins that can fill those seats.', lesson: 'Tanks, water filters and animal shows.',
    goals: [have('sea_otter', 2, 'Have 2 sea otters'), have('dolphin', 4, 'Have 4 dolphins'), g('species_count', 10, 'Have 10 kinds of animals'), g('guests_month', 1800, 'Welcome 1,800 guests in a month')], research: ['saltwater', 'keeper_talks'],
    view: { x: 27, y: 34, span: 25 }, setup: GROUNDS.low_tide },
  { id: 'rainforest', name: 'Into the Rainforest', place: 'Parrot River', difficulty: 3, size: [52, 52], seed: 12007, climate: 'tropical', money: 18000, loan: 0, startMonth: 2, startYear: 1, deadlineMonths: 34,
    brief: 'A family of gorillas lives here under the tall trees, with lemurs next door. Make this the best place in the country to meet apes and monkeys, and plant plenty of green for them to hide in.', lesson: 'Apes, climbing toys and shy animals.',
    goals: [have('orangutan', 2, 'Have 2 orangutans'), have('chimpanzee', 4, 'Have 4 chimpanzees'), g('species_count', 9, 'Have 9 kinds of animals'), g('animal_happiness', 80, 'Keep animal happiness at 80 for a month')], research: ['forest_floor'],
    view: { x: 27, y: 38, span: 24 }, setup: GROUNDS.rainforest },
  { id: 'short_visit', name: 'Downtown Zoo', place: 'City Center', difficulty: 4, size: [44, 42], seed: 9901, climate: 'temperate', money: 18000, loan: 0, startMonth: 4, startYear: 1, deadlineMonths: 28,
    brief: 'Your zoo is one small city block, and nobody will sell you more land. Thousands of people want to come in. Use every corner, and do not let the lines get too long.', lesson: 'Small spaces and big crowds.',
    goals: [g('guests_month', 2000, 'Welcome 2,000 guests in a month'), g('species_count', 11, 'Have 11 kinds of animals'), g('guest_happiness', 72, 'Keep guest happiness at 72 for a month')], research: ['grasslands', 'forest_floor', 'glasshouse', 'menus', 'natural_barriers', 'souvenirs'],
    view: { x: 24, y: 29, span: 24 }, setup: GROUNDS.short_visit },
  { id: 'pedigree', name: 'Rare Babies', place: 'Cherry Hill', difficulty: 4, size: [56, 52], seed: 7703, climate: 'temperate', money: 18000, loan: 0, startMonth: 3, startYear: 1, deadlineMonths: 54,
    brief: 'Tigers, snow leopards and red pandas are in trouble in the wild. Keep them so happy that they have babies, and send grown young ones to other zoos. When you are ready, bring home a pair of giant pandas.', lesson: 'Babies, family trees and helping wild animals.',
    goals: [g('births', 24, 'Have 24 babies born at your zoo'), have('giant_panda', 2, 'Have 2 giant pandas'), g('conservation', 1000, 'Earn 1,000 conservation points'), g('animal_happiness', 80, 'Keep animal happiness at 80 for a month')], research: ['forest_floor', 'grasslands', 'big_cats', 'cold_country', 'keeper_training', 'shelter_design'],
    view: { x: 29, y: 38, span: 24 }, setup: GROUNDS.pedigree },
  { id: 'shark_cove', name: 'Shark Cove', place: 'Coral Beach', difficulty: 4, size: [52, 52], seed: 13331, climate: 'coastal', money: 18000, loan: 0, startMonth: 4, startYear: 1, deadlineMonths: 34,
    brief: 'Everybody loves your reef tank. Now they want to see the big ones. Learn how to keep hammerheads and a great white shark, and build tanks large enough for them.', lesson: 'Large tanks, research and animals that eat their neighbors.',
    goals: [have('hammerhead', 3, 'Have 3 hammerhead sharks'), have('great_white', 1, 'Have a great white shark'), g('species_count', 12, 'Have 12 kinds of animals'), g('guests_month', 2200, 'Welcome 2,200 guests in a month')], research: ['saltwater', 'reef_craft'],
    view: { x: 27, y: 38, span: 25 }, setup: GROUNDS.shark_cove },
  { id: 'tar_and_ice', name: 'Ice Age Zoo', place: 'Mammoth Valley', difficulty: 4, size: [56, 56], seed: 8819, climate: 'continental', money: 26000, loan: 0, startMonth: 9, startYear: 1, deadlineMonths: 38,
    brief: 'Scientists have brought back a woolly mammoth, and he is lonely. Dig up more bones, bring him friends, and build a home for the saber-toothed cat. Nobody has ever kept one before!', lesson: 'Digging for bones and very large animals.',
    goals: [have('mammoth', 3, 'Have 3 mammoths'), have('smilodon', 2, 'Have 2 saber-toothed cats'), g('species_count', 9, 'Have 9 kinds of animals'), g('rating', 74, 'Reach a zoo rating of 74')], research: ['fieldwork', 'lost_worlds', 'heavy_engineering', 'shelter_design'],
    view: { x: 28, y: 40, span: 25 }, setup: GROUNDS.tar_and_ice },
  { id: 'deep_time', name: 'Dinosaur Park', place: 'Thunder Island', difficulty: 5, size: [64, 64], seed: 10007, climate: 'tropical', money: 42000, loan: 0, startMonth: 5, startYear: 1, deadlineMonths: 52,
    brief: 'You have a Triceratops with her calf, a pack of raptors, and a giant empty exhibit. Everybody knows who it is for. Find the bones of a Tyrannosaurus, bring her to life, and make sure all your guests go home again.', lesson: 'Everything at once, and very strong fences.',
    goals: [have('tyrannosaurus', 1, 'Have a Tyrannosaurus'), have('triceratops', 4, 'Have 4 Triceratops'), g('rating', 78, 'Reach a zoo rating of 78'), g('guests_month', 2400, 'Welcome 2,400 guests in a month')], research: ['fieldwork', 'lost_worlds', 'glasshouse', 'heavy_engineering', 'shelter_design', 'natural_barriers', 'grasslands', 'mesozoic', 'paleobotany'],
    view: { x: 33, y: 49, span: 26 }, setup: GROUNDS.deep_time },
];
/** Freeform. The form starts `freeMap(map, pair)`, one of FREE_MAPS, and may still pass a size, money, climate and seed of its own. */
export const SANDBOX: ScenarioDef = { id: 'sandbox', name: 'Freeform', place: 'Green Park', brief: 'No goals and no time limit. Build the zoo you have always wanted.', lesson: 'Whatever you like.', difficulty: 1, size: [56, 56], seed: 1, climate: 'temperate', money: 50000, loan: 0, startMonth: 3, startYear: 1, deadlineMonths: null, goals: [], research: [], setup: GROUNDS.sandbox };
export { FREE_MAPS, type FreeMap };
/** What to start for a map of freeform. `pair` puts two animals into the lot inside the loop, with a zookeeper to look after them. */
export const freeMap = (m: FreeMap, pair = false): ScenarioDef => freeScenario(SANDBOX, m, pair);

/** What these scenarios asked for before they were rebuilt, in today's words. Games begun back then (their calendar starts in a real year) are played to the end on these terms. */
export const FORMER: Record<string, { months: number | null; goals: Goal[] }> = {
  first_yard: { months: null, goals: [g('species_count', 3, 'Have 3 kinds of animals'), g('animal_happiness', 60, 'Keep animal happiness at 60 for a month'), g('guests_month', 300, 'Welcome 300 guests in a month')] },
  the_pit: { months: 24, goals: [g('composure', 75, 'Keep the animals calm (75) for a month'), have('brown_bear', 2, 'Still have both brown bears'), g('exhibit_quality', 75, 'Bring every exhibit to 75 for a month'), g('rating', 64, 'Reach a zoo rating of 64')] },
  no_fences: { months: 36, goals: [g('species_count', 9, 'Have 9 kinds of animals'), g('exhibit_quality', 78, 'Bring every exhibit to 78 for a month'), g('guests_month', 1500, 'Welcome 1,500 guests in a month')] },
  long_winter: { months: 40, goals: [g('species_count', 7, 'Have 7 kinds of animals'), g('money', 15000, 'Have $150,000 in the bank'), g('no_loan', 1, 'Pay back the loan'), g('animal_happiness', 72, 'Keep animal happiness at 72 for a month')] },
  red_ink: { months: 30, goals: [g('no_loan', 1, 'Pay back the whole loan'), g('money', 4000, 'Have $40,000 in the bank'), g('guest_happiness', 68, 'Keep guest happiness at 68 for a month')] },
  low_tide: { months: 34, goals: [have('sea_otter', 2, 'Have 2 sea otters'), g('species_count', 9, 'Have 9 kinds of animals'), g('education', 60, 'Keep what guests learn at 60 for a month'), g('guests_month', 2000, 'Welcome 2,000 guests in a month')] },
  pedigree: { months: 60, goals: [g('births', 24, 'Have 24 babies born at your zoo'), g('conservation', 1300, 'Earn 1,300 conservation points'), g('animal_happiness', 80, 'Keep animal happiness at 80 for a month')] },
  tar_and_ice: { months: 38, goals: [have('mammoth', 2, 'Have 2 mammoths'), have('smilodon', 2, 'Have 2 saber-toothed cats'), g('exhibit_quality', 75, 'Bring every exhibit to 75 for a month'), g('rating', 76, 'Reach a zoo rating of 76')] },
  short_visit: { months: 36, goals: [g('guests_month', 2300, 'Welcome 2,300 guests in a month'), g('composure', 72, 'Keep the animals calm (72) for a month'), g('species_count', 15, 'Have 15 kinds of animals'), g('guest_happiness', 72, 'Keep guest happiness at 72 for a month')] },
  deep_time: { months: 52, goals: [have('tyrannosaurus', 1, 'Have a Tyrannosaurus'), have('triceratops', 3, 'Have 3 Triceratops'), g('rating', 80, 'Reach a zoo rating of 80'), g('guests_month', 2200, 'Welcome 2,200 guests in a month'), g('animal_happiness', 78, 'Keep animal happiness at 78 for a month')] },
};
