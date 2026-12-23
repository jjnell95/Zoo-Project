import type { Sim, Animal, SpeciesId, Suitability } from '../core/types.ts';
export function suitability(_s: Sim, _a: Animal): Suitability { return { score: 0, parts: [] }; }
/** What a species not yet living there would score with `count` of them. */
export function forecast(_s: Sim, _exhibit: number, _species: SpeciesId, _count?: number): Suitability { return { score: 0, parts: [] }; }
