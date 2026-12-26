import { loadModels } from './load-models.ts';
import spots from './patterns.webp';
import smallSpots from './patterns-small.webp';
import { patternTexture } from './view-pattern.ts';
import coats from './coats.webp';
import { readCoats } from './view-coat.ts';
import atlas from './surfaces.webp';
import { readSurfaces } from './view-surface.ts';

// The base landscape works on its own if a browser cannot decode WebP.
let ready: Promise<unknown> | undefined;
export function materials(detailed = true) {
  return ready ??= Promise.all([
    loadModels(),
    readSurfaces(atlas).catch(e => console.warn('Using painted materials.', e)),
    patternTexture.start(smallSpots, spots, detailed),
    readCoats(coats).catch(e => console.warn('Using plain coats.', e)),
  ]);
}
