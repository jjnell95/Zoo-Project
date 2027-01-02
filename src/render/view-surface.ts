import * as THREE from 'three';
import { TERRAIN_IDS, type TerrainId } from '../content/ids.ts';
import { SURFACES } from './surface-data.ts';

// Keep a single array for the whole game. Each layer has separate mipmaps,
// so the edge of a leaf bed cannot leak into the grass as the camera moves.
const COUNT = Object.keys(SURFACES).length;
export const details = {
  uSurface: { value: new THREE.DataArrayTexture(new Uint8Array(COUNT * 4), 1, 1, COUNT) },
  uNatural: { value: 0 },
};
details.uSurface.value.needsUpdate = true;

export const SURFACE_SIDE = 512;
export async function readSurfaces(source: string) {
  if (details.uNatural.value > 0) return;
  const SIDE = SURFACE_SIDE, image = new Image();
  image.src = source;
  await image.decode();
  if (image.width !== 4 * SIDE || image.height !== COUNT / 4 * SIDE) throw new Error('Incorrect surface sheet size');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const n = SIDE * SIDE * 4, raw = new Uint8Array(n * COUNT);
  for (let i = 0; i < COUNT; i++) {
    ctx.drawImage(image, (i % 4) * SIDE, Math.floor(i / 4) * SIDE, SIDE, SIDE, 0, 0, SIDE, SIDE);
    raw.set(ctx.getImageData(0, 0, SIDE, SIDE).data, n * i);
  }
  const t = new THREE.DataArrayTexture(raw, SIDE, SIDE, COUNT);
  t.format = THREE.RGBAFormat;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  // Oblique ground and walls need more samples along the foreshortened
  // axis. Three caps this to the device limit and handles missing support.
  t.anisotropy = 4;
  t.needsUpdate = true;
  details.uSurface.value.dispose();
  details.uSurface.value = t;
  details.uNatural.value = 1;
}

const params = Object.values(SURFACES).map(([, mu, sd]) => `vec2(${mu.toFixed(4)}, ${sd.toFixed(4)})`);
export const GLSL_SURFACE = /* glsl */`
uniform highp sampler2DArray uSurface;
uniform float uNatural;
const vec2 signal[${COUNT}] = vec2[${COUNT}](${params.join(',')});
// Relative luminance, normalized for the full set of materials. Tints stay
// under the control of the season, lighting, biome and selected terrain.
float reliefOf(vec3 ink, int layer) {
  vec2 z = signal[layer];
  return clamp((dot(ink, vec3(0.25,0.60,0.15))-z.x)/z.y, -2.65, 2.65);
}
`;

// Layer in SURFACES.md, physical span in tiles, contrast and how much of
// the painted material to retain. Match the paints by name across saves.
const natural: Record<TerrainId, [number, number, number, number]> = {
  lawn: [0, 2.9, .31, .19], savanna: [1, 1.92, .32, .13], prairie: [0, 2.2, .36, .2],
  jungle: [3, 2.65, .39, .14], woodland: [4, 2.35, .41, .15], taiga: [5, 2.6, .39, .28],
  sand: [6, 2.75, .23, .42], redearth: [7, 2.7, .38, .14], scree: [8, 3.2, .52, .12],
  snow: [9, 5.4, .17, .22], mud: [10, 2.2, .46, .22], reef: [11, 1.8, .34, .39],
  fresh: [6, 2.5, .18, .52], salt: [11, 2.7, .2, .43], meadow: [2, 2.1, .43, .21],
  moss: [0, 1.9, .37, .16], clay: [7, 2.25, .28, .33], dunes: [6, 2.2, .24, .37],
  shale: [13, 2.8, .44, .28], glacier: [9, 3.4, .19, .38], peat: [5, 2.1, .38, .3],
  lagoon: [11, 1.85, .34, .42], straw: [1, 3.5, .46, .47], fescue: [2, 3.1, .43, .24],
  leaves: [4, 3.14, .46, .26], needlebed: [5, 3.4, .38, .4], bamboo_mat: [1, 2, .4, .45],
  saltpan: [13, 4.3, .19, .38], black_sand: [6, 1.6, .42, .43], limestone: [8, 2.7, .32, .37],
  silt: [10, 1.9, .39, .26], shell_bed: [11, 2.4, .41, .36],
  swamp: [10, 2.25, 0.42, 0.3], hummocks: [5, 2.3, 0.46, 0.35], marsh: [2, 1.65, 0.38, 0.38],
  reed_channel: [10, 2, 0.35, 0.3], tundra: [2, 2.12, 0.42, 0.3], lichen_rock: [8, 2.35, 0.54, 0.19],
  tide_pool: [11, 1.5, 0.38, 0.3], tidal_rock: [13, 2.6, 0.58, 0.22], blue_ice: [9, 3.7, 0.23, 0.42],
  moraine: [8, 3.15, 0.6, 0.16], meltwater: [8, 2.2, 0.23, 0.27], pack_ice: [9, 2.7, 0.32, 0.34],
  feather_moss:[5,2.97,.32,.28], bilberry_heath:[2,2.65,.42,.32],
  rain_litter:[4,2.29,.54,.33], laterite:[10,3.2,.34,.27],
  petal_lawn:[2,2.75,.35,.23],ginkgo_leaves:[4,2.85,.44,.36],maple_drift:[4,2.42,.53,.38],
  blue_flower_field:[2,2.48,.34,.27],fern_bank:[2,2.85,.44,.33],raked_gravel:[8,3.6,.32,.21],
  mossy_stone:[8,2.15,.49,.42],jade_stream:[8,2.8,.25,.28],
  steppe:[2,2.68,.43,.36], lenga_floor:[4,2.81,.52,.35],
  oak_litter:[4,2.57,.56,.37], bluebell_wood:[2,2.73,.36,.24],
  redwood_duff:[5,3.14,.553,.38], sorrel_bed:[2,2.82,.36,.284],
  flood_meadow:[2,2.49,.38,.33],peat_bank:[10,2.58,.51,.31],
  alder_litter:[4,2.72,.5,.36],oxbow:[10,2.36,.33,.36],
  coastal_turf:[1,2.51,.36,.32],oyster_sand:[6,2.94,.4,.34],
  basalt_shore:[13,2.09,.57,.24],eelgrass_bay:[11,2.2,.37,.32],
  fresh_ford:[11,1.64,.46,.43], fresh_pool:[6,2.5,.18,.52],
  salt_shelf:[6,2.25,.31,.43], salt_pool:[11,2.7,.2,.43],
  pasture:[0,2.12,.29,.22], tall_grass:[1,2.1,.45,.29],
  wallow:[10,1.72,.39,.35], game_trail:[7,2.4,.27,.25],
  granite:[11,2.46,.42,.408], alpine_meadow:[2,2.77,.38,.317],
  wind_sand:[6,2.33,.21,.28], desert_pavement:[11,3.87,.55,.36],
};
const materials = TERRAIN_IDS.map(id => 'vec4(' + natural[id].map(n => n.toFixed(3)).join(',') + ')').join(',');
/** The editor and the park share the same sand ripples and reef crust. */
export const GLSL_SEABED = /* glsl */ `
vec3 seabed(vec3 g,vec2 gp,vec3 grit){
  // Keep the player's sand, shell and stone hues through the water.
  // A crest catches the light while its lee is dark. The ripples break
  // into patches of coralline crust near a rough outcrop.
  vec3 eddy=nz(gp*.42).rgb;
  float bank=smoothstep(.24,.72,eddy.y*.57+eddy.z*.29+grit.x*.14);
  float wave=30.*gp.x+15.*gp.y+eddy.x*12.+nz(gp*2.1).g*1.9;
  float crest=sin(wave)+.41*sin(wave*2.-.56);
  float lum=dot(g,vec3(.25,.64,.11));
  float sand=smoothstep(.10,.53,lum);
  float ledge=smoothstep(.41,.68,.3*grit.y+.7*eddy.z);
  vec3 crust=mix(vec3(.105,.168,.098),vec3(.322,.139,.118),grit.z);
  g=mix(g,crust,.26*ledge*(1.-sand*.71));
  g*=mix(vec3(.688,.778,.85),vec3(1.163,1.116,1.),bank);
  g*=1.+.157*crest*sand*(.57+.43*bank)+.185*(grit.z-.5);
  g=mix(g*vec3(.927,1.,1.),vec3(.084,.243,.237)*(.568+lum),.186);
  return g;
}
`;

export const GLSL_TERRAIN = /* glsl */ `const vec4 MAT[${TERRAIN_IDS.length}] = vec4[${TERRAIN_IDS.length}](${materials});`;
