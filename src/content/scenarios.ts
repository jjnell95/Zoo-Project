import type { ScenarioDef } from '../core/types.ts';
export const SCENARIOS: ScenarioDef[] = [];
/** Free play. Size, money, climate and seed are overridden by the new-game form. */
export const SANDBOX: ScenarioDef = { id: 'sandbox', name: 'Open ground', place: 'Anywhere', brief: '', lesson: '', difficulty: 1, size: [56, 56], seed: 1, climate: 'temperate', money: 25000, loan: 0, startMonth: 3, startYear: 1962, deadlineMonths: null, goals: [], research: [] };
