import { loadModels } from './load-models.ts';
import spots from './patterns.webp';
import { readPatterns } from './view-pattern.ts';
import coats from './coats.webp';
import { readCoats } from './view-coat.ts';
import atlas from './surfaces.webp';
import { readSurfaces } from './view-surface.ts';

// The base landscape works on its own if a browser cannot decode WebP.
export const materials = typeof document === 'undefined' ? Promise.resolve() :
  Promise.all([
    loadModels(),
    readSurfaces(atlas).catch(e => console.warn('Using painted materials.', e)),
    readPatterns(spots).catch(e => console.warn('Using unmarked coats.', e)),
    readCoats(coats).catch(e => console.warn('Using plain coats.', e)),
  ]);
