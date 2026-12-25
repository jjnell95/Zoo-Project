// IDs belong to the simulation. An authored model replaces a drawing only.
// No references to Blender, loaders, file formats or DOM APIs in this module.
import type * as THREE from 'three';
import type { BuildingId, SpeciesId } from '../core/types.ts';

export type BuildingModel = {
  body: THREE.BufferGeometry;
  glow?: THREE.BufferGeometry;
  glass?: THREE.BufferGeometry;
  spin?: THREE.BufferGeometry;
};

export interface BoneMapping {
  name: string;
  part: number;
  motion: 'follow' | 'tassel' | 'jaw' | 'blink';
  // Offset from the animation joint to a secondary pivot.
  offset: THREE.Vector3;
  inverse: THREE.Matrix4;
  extent: THREE.Box3;
}

export interface AnimalModel {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshLambertMaterial;
  bones: readonly BoneMapping[];
  // The species' cell of the shared coat painting, which the distant herd
  // wears too, and the colour under its markings. UVs then span that cell.
  plate?: { cell: number; bare: THREE.Color };
  // Enter and leave the near model at different apparent heights to keep
  // wheel steps at the transition from repeatedly allocating skeletons.
  enter: number;
  leave: number;
}

interface Drawing {
  bounds: THREE.Box3;
  materials: readonly string[];
}
export type Authored = Drawing & (
  | { kind:'building'; id:BuildingId; model: BuildingModel }
  | { kind:'species'; id:SpeciesId; model: AnimalModel }
);

export class AssetRegistry {
  private readonly entries = new Map<string, Authored>();

  register(drawing: Authored) {
    const key = drawing.kind + '/' + drawing.id;
    if (this.entries.has(key)) throw new Error('Duplicate drawing ' + key);
    this.entries.set(key,drawing);
  }

  // Keep fallback builders lazy. A park that never uses an asset need not
  // build two complete versions of its geometry.
  building(id: BuildingId, procedural: (id: BuildingId) => BuildingModel): BuildingModel {
    const drawing = this.entries.get('building/' + id);
    return drawing?.kind === 'building' ? drawing.model : procedural(id);
  }

  animal(id: SpeciesId, heightPx: number, near = false) {
    const entry = this.entries.get('species/' + id);
    if (entry?.kind !== 'species' || heightPx < (near ? entry.model.leave : entry.model.enter)) return null;
    return entry;
  }
}

export const art = new AssetRegistry();
