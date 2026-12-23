import * as THREE from 'three';
import type { Sim, StaffRole } from '../core/types.ts';
/** Guests and staff, instanced. */
export class PeopleRenderer {
  constructor(public scene: THREE.Scene) {}
  sync(_sim: Sim, _alpha: number, _time: number): void {}
  /** Nearest person to a ray, or null. */
  pick(_ray: THREE.Ray): { type: 'guest' | 'staff'; id: number; distance: number } | null { return null; }
  portraitModel(_role: StaffRole | 'guest'): THREE.Object3D { return new THREE.Object3D(); }
  dispose(): void {}
}
