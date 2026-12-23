import type { Sim, ScenarioDef, GameState } from '../core/types.ts';
export interface SimOptions { scenario: ScenarioDef; zooName: string; money?: number; size?: [number, number]; seed?: number; climate?: GameState['climate']; freeBuild?: boolean; allResearch?: boolean }
/** Build a fresh game, run scenario.setup, return a ready Sim. */
export function createSim(_o: SimOptions): Sim { throw new Error('stub'); }
/** Rebuild a Sim from saveSim output. Throws a readable Error on bad data. */
export function loadSim(_text: string): Sim { throw new Error('stub'); }
/** Compact JSON string. Typed arrays as base64 (run-length packed). */
export function saveSim(_sim: Sim): string { throw new Error('stub'); }
