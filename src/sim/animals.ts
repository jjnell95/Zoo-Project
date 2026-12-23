import type { Sim, Animal, SpeciesId } from '../core/types.ts';
/** Create and register an animal. No money changes hands here. */
export function spawnAnimal(_s: Sim, _species: SpeciesId, _sex: 'm' | 'f', _x: number, _y: number, _o: { ageYears?: number; sire?: number; dam?: number } = {}): Animal { throw new Error('stub'); }
export function removeAnimal(_s: Sim, _id: number): void {}
export function tickAnimals(_s: Sim): void {}
export function animalMonth(_s: Sim): void {}
export function ageYears(_s: Sim, _a: Animal): number { return 0; }
export function isAdult(_s: Sim, _a: Animal): boolean { return true; }
/** Coefficient of inbreeding for a hypothetical pairing. */
export function pairInbreeding(_s: Sim, _a: Animal, _b: Animal): number { return 0; }
/** Fee and conservation points for transferAnimal. */
export function transferValue(_s: Sim, _a: Animal): { fee: number; points: number } { return { fee: 0, points: 0 }; }
