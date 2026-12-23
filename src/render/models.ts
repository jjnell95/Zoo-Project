import * as THREE from 'three';
import type { PropId, BuildingId, BarrierId } from '../core/types.ts';
/** Standing on y=0, centred on x/z, true size in world units (1 = one tile). `season` lets trees turn. Cached by caller. */
export function propModel(_id: PropId, _variant: number, _season: 'winter' | 'spring' | 'summer' | 'autumn'): THREE.BufferGeometry { return new THREE.BoxGeometry(.4, .4, .4); }
/** Footprint centred on x/z at rot 0 (front faces +z), standing on y=0. `glow`: parts that light up (globes, windows). `spin`: a part that turns about its own y axis (carousel). */
export function buildingModel(_id: BuildingId): { body: THREE.BufferGeometry; glow?: THREE.BufferGeometry; glass?: THREE.BufferGeometry; spin?: THREE.BufferGeometry } { return { body: new THREE.BoxGeometry(.9, .9, .9) }; }
/** One edge long: runs along x from -.5 to .5 at z=0, standing on y=0. `gate` is the version with a service gate. `glass` is drawn transparent. */
export function barrierModel(_id: BarrierId, _gate: boolean): { body: THREE.BufferGeometry; glass?: THREE.BufferGeometry } { return { body: new THREE.BoxGeometry(1, .5, .05) }; }
/** Small geometry items lying about: 'food_pile' | 'crate' | 'balloon' | 'shovel' | 'rope' */
export function itemModel(_id: 'food_pile' | 'crate' | 'balloon'): THREE.BufferGeometry { return new THREE.BoxGeometry(.2, .2, .2); }
