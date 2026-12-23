import type { ScenarioDef, Goal } from '../core/types.ts';
import { GROUNDS } from './grounds.ts';
// Ten original postings for a traveling zoo director. Each teaches one idea and is winnable without knowing the next.
const g = (kind: Goal['kind'], target: number, label: string, x: Partial<Goal> = {}): Goal => ({ kind, target, label, ...x });

export const SCENARIOS: ScenarioDef[] = [
  { id: 'first_yard', name: 'The First Yard', place: 'Marl Lake, Wisconsin', difficulty: 1, size: [44, 44], seed: 1101, climate: 'temperate', money: 12000, loan: 0, startMonth: 3, startYear: 1962, deadlineMonths: null,
    brief: 'The county bought a hayfield and hired you. Last year\'s bales are still on it. There is a gate, a gravel walk and a check. Build one good yard, then another.', lesson: 'Enclosures, ground, keepers, and the distance an animal wants to keep.',
    goals: [g('species_count', 3, 'Keep 3 species'), g('animal_happiness', 60, 'Animal happiness at 60 for a month'), g('guests_month', 300, '300 visitors in a month')], research: [],
    view: { x: 26, y: 32, span: 22 }, setup: GROUNDS.first_yard },
  { id: 'the_pit', name: 'The Pit', place: 'Corliss Park, Ohio', difficulty: 2, size: [44, 44], seed: 2207, climate: 'continental', money: 9000, loan: 0, startMonth: 4, startYear: 1962, deadlineMonths: 24,
    brief: 'Two brown bears live in a bare yard that everybody calls the Pit. It was laid out in 1928, with a walk on every side, and the long cage beside it has stood empty for years. The papers have noticed. So has the mayor.', lesson: 'Exposure. Take away viewpoints, add cover, give them a back wall.',
    goals: [g('composure', 75, 'Average composure at 75 for a month'), g('have_species', 2, 'Still keep both brown bears', { species: 'brown_bear', count: 2 }), g('exhibit_quality', 75, 'Every exhibit at quality 75 for a month'), g('rating', 64, 'Zoo rating of 64')], research: ['forest_floor', 'cold_country', 'shelter_design'],
    view: { x: 24, y: 29, span: 22 }, setup: GROUNDS.the_pit },
  { id: 'no_fences', name: 'No Fences in Sight', place: 'Tamarack Hills, Vermont', difficulty: 2, size: [52, 48], seed: 3313, climate: 'temperate', money: 14000, loan: 0, startMonth: 4, startYear: 1963, deadlineMonths: 36,
    brief: 'The donor walked through a zoo in Hamburg and never got over it. The gift is a hill farm with a natural bowl in the granite, and it has one condition: no wire, no mesh, no glass. Visitors must think the animals could walk right up.', lesson: 'Moats, walls and hedges, and building views on purpose.',
    goals: [g('species_count', 9, 'Keep 9 species'), g('exhibit_quality', 78, 'Every exhibit at quality 78 for a month'), g('guests_month', 1500, '1,500 visitors in a month')], research: ['natural_barriers', 'grasslands'], noBarriers: ['chain_link', 'steel_mesh', 'glass_wall', 'electric', 'split_rail'],
    view: { x: 31, y: 35, span: 25 }, setup: GROUNDS.no_fences },
  { id: 'long_winter', name: 'Long Winter', place: 'Balsam Junction, Minnesota', difficulty: 3, size: [52, 52], seed: 4409, climate: 'continental', money: 14000, loan: 4000, startMonth: 8, startYear: 1962, deadlineMonths: 40,
    brief: 'It is September, and the train no longer stops here. Snow comes in eight weeks and stays until April. Attendance halves, and half the animals in the catalog would freeze. The other half have been waiting for this.', lesson: 'Climate, cold-hardy species, and a budget with a season in it.',
    goals: [g('species_count', 7, 'Keep 7 species'), g('money', 15000, 'Hold $15,000 in cash'), g('no_loan', 1, 'Repay the loan'), g('animal_happiness', 72, 'Animal happiness at 72 for a month')], research: ['forest_floor', 'cold_country'],
    view: { x: 31, y: 40, span: 22 }, setup: GROUNDS.long_winter },
  { id: 'red_ink', name: 'Red Ink', place: 'Port Alder, New Jersey', difficulty: 3, size: [52, 48], seed: 5519, climate: 'temperate', money: 3000, loan: 7000, startMonth: 2, startYear: 1963, deadlineMonths: 30,
    brief: 'The last director bought lions on credit, then a carousel, and then quit. Tickets cost too much, there is one restroom and nine staff, and what has its shutters down still sends a bill every month. The bank gives you thirty months.', lesson: 'Prices, wages, upkeep, and what visitors will actually pay for.',
    goals: [g('no_loan', 1, 'Repay the whole loan'), g('money', 4000, 'Hold $4,000 in cash'), g('guest_happiness', 68, 'Visitor happiness at 68 for a month')], research: ['grasslands', 'big_cats', 'menus'],
    view: { x: 29, y: 36, span: 23 }, setup: GROUNDS.red_ink },
  { id: 'low_tide', name: 'Low Tide', place: 'Cape Merrow, California', difficulty: 3, size: [48, 48], seed: 6607, climate: 'coastal', money: 24000, loan: 0, startMonth: 5, startYear: 1963, deadlineMonths: 34,
    brief: 'The salt works closed and left its pans, dikes and pumps where they stood. The town wants an ocean people can look into. No tricks, no hoops. Just the animals and somebody who can explain them.', lesson: 'Tanks, filtration, and teaching as an attraction.',
    goals: [g('have_species', 2, 'Keep 2 sea otters', { species: 'sea_otter', count: 2 }), g('species_count', 9, 'Keep 9 species'), g('education', 60, 'Visitor learning at 60 for a month'), g('guests_month', 2000, '2,000 visitors in a month')], research: ['saltwater'],
    view: { x: 29, y: 37, span: 22 }, setup: GROUNDS.low_tide },
  { id: 'pedigree', name: 'Pedigree', place: 'Ashgrove, Virginia', difficulty: 4, size: [56, 52], seed: 7703, climate: 'temperate', money: 18000, loan: 0, startMonth: 3, startYear: 1964, deadlineMonths: 60,
    brief: 'The estate went to its creditors, walled garden and all, and a dozen zoos took the lease. Snow leopards, tigers and red pandas are running out of wild, so they will share animals and records. They need someone to keep the file cards honest.', lesson: 'Breeding, unrelated pairs, and sending animals away on purpose.',
    goals: [g('births', 24, '24 births'), g('conservation', 1300, '1,300 conservation points'), g('animal_happiness', 80, 'Animal happiness at 80 for a month')], research: ['forest_floor', 'grasslands', 'big_cats', 'cold_country', 'keeper_training', 'shelter_design'],
    view: { x: 33, y: 41, span: 22 }, setup: GROUNDS.pedigree },
  { id: 'tar_and_ice', name: 'Tar and Ice', place: 'Buena Mesa, California', difficulty: 4, size: [56, 56], seed: 8819, climate: 'arid', money: 28000, loan: 0, startMonth: 1, startYear: 1964, deadlineMonths: 38,
    brief: 'A university has worked out how to bring back animals we missed by a few thousand years. The bones come out of the tar by the gate. Nobody has anywhere to put a mammoth, and the summers run past a hundred degrees.', lesson: 'Expeditions, fossils, and housing something nobody has kept before.',
    goals: [g('have_species', 2, 'Keep 2 mammoths', { species: 'mammoth', count: 2 }), g('have_species', 2, 'Keep 2 saber-toothed cats', { species: 'smilodon', count: 2 }), g('exhibit_quality', 75, 'Every exhibit at quality 75 for a month'), g('rating', 76, 'Zoo rating of 76')], research: ['fieldwork', 'lost_worlds', 'glasshouse', 'shelter_design'],
    view: { x: 33, y: 45, span: 22 }, setup: GROUNDS.tar_and_ice },
  { id: 'short_visit', name: 'Sunday Crowds', place: 'Lindenwood, Illinois', difficulty: 4, size: [40, 40], seed: 9901, climate: 'continental', money: 18000, loan: 0, startMonth: 4, startYear: 1965, deadlineMonths: 36,
    brief: 'Six acres between a rail yard and a boulevard, most of it parking lot, with a streetcar stop at the gate. Nobody will sell you another foot. More than two thousand people want in every month.', lesson: 'Dense planning: shared viewing, mixed species, and crowds that do not crush.',
    goals: [g('guests_month', 2300, '2,300 visitors in a month'), g('composure', 72, 'Average composure at 72 for a month'), g('species_count', 15, 'Keep 15 species'), g('guest_happiness', 72, 'Visitor happiness at 72 for a month')], research: ['grasslands', 'forest_floor', 'glasshouse', 'menus', 'natural_barriers'],
    view: { x: 24, y: 29, span: 22 }, setup: GROUNDS.short_visit },
  { id: 'deep_time', name: 'Deep Time', place: 'Cutbank Coulee, Montana', difficulty: 5, size: [64, 64], seed: 10007, climate: 'continental', money: 44000, loan: 0, startMonth: 3, startYear: 1966, deadlineMonths: 52,
    brief: 'The world\'s fair committee has a date, a budget, a valley of badlands and no idea what it has asked for. They want visitors to stand in front of a living Tyrannosaurus and learn something. Everybody who comes in is expected to go home.', lesson: 'Everything at once, and very strong walls.',
    goals: [g('have_species', 1, 'Keep a Tyrannosaurus', { species: 'tyrannosaurus', count: 1 }), g('have_species', 3, 'Keep 3 Triceratops', { species: 'triceratops', count: 3 }), g('rating', 80, 'Zoo rating of 80'), g('guests_month', 2200, '2,200 visitors in a month'), g('animal_happiness', 78, 'Animal happiness at 78 for a month')], research: ['fieldwork', 'lost_worlds', 'glasshouse', 'heavy_engineering', 'shelter_design', 'natural_barriers', 'grasslands'],
    view: { x: 38, y: 51, span: 24 }, setup: GROUNDS.deep_time },
];
/** Free play. Size, money, climate and seed are overridden by the new-game form. */
export const SANDBOX: ScenarioDef = { id: 'sandbox', name: 'Open Ground', place: 'Wherever you like', brief: 'No board, no deadline. A gate, a walk and room to think.', lesson: 'Whatever you came to try.', difficulty: 1, size: [56, 56], seed: 1, climate: 'temperate', money: 25000, loan: 0, startMonth: 3, startYear: 1962, deadlineMonths: null, goals: [], research: [], setup: GROUNDS.sandbox };
