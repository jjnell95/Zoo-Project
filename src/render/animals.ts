import * as THREE from 'three';
import type { Sim, SpeciesId } from '../core/types.ts';
/** All animals, instanced per species part, animated procedurally. */
export class AnimalRenderer {
  constructor(public scene: THREE.Scene) {}
  sync(_sim: Sim, _alpha: number, _time: number, _dt: number): void {}
  pick(_ray: THREE.Ray): { id: number; distance: number } | null { return null; }
  /** Standing model for portraits and placement ghosts. Facing +x, feet on y=0 (swimmers centred on y=0). */
  portraitModel(_s: SpeciesId, _sex?: 'm' | 'f', _young?: boolean): THREE.Object3D { return new THREE.Object3D(); }
  dispose(): void {}
}
