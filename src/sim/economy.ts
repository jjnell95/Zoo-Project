import type { Sim, Goal } from '../core/types.ts';
/** Guest groups arriving per day right now. */
export function arrivalRate(_s: Sim): number { return 0; }
/** The admission price guests consider fair today. */
export function fairPrice(_s: Sim): number { return 1; }
export function goalProgress(_s: Sim, _g: Goal): { value: number; done: boolean } { return { value: 0, done: false }; }
export function season(_s: Sim): 'winter' | 'spring' | 'summer' | 'autumn' { return 'spring'; }
export function calendar(_s: Sim): { year: number; month: number; day: number; monthsElapsed: number } { return { year: 1962, month: 0, day: 1, monthsElapsed: 0 }; }
/** Called every tick by sim.step: daily and monthly book-keeping, rating, research, expeditions, goals. */
export function tickEconomy(_s: Sim): void {}
