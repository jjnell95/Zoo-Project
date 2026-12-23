// The scenarios in the order they are best taken. Nothing is locked: the order is advice.
import type { ScenarioDef } from '../core/types.ts';
import { SCENARIOS } from '../content/index.ts';
/** The next one worth trying: the first unfinished after `after`, or from the top. */
export const nextUp = (medals: Record<string, number>, after?: string): ScenarioDef | undefined => { const from = SCENARIOS.findIndex(s => s.id === after) + 1; return [...SCENARIOS.slice(from), ...SCENARIOS.slice(0, from)].find(s => medals[s.id] == null && s.id !== after); };
