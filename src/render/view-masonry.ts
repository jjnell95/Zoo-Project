// Assign grain to the same paints the builders use for the geometry.
// Nothing in this file changes the models, collision or barrier condition.
import * as THREE from 'three';
import { C, LOGS, PLANK, WALNUT, SHINGLE, THATCH, STONES, ROCK, MOSS, SILT, FOLIAGE, LOOKOUT_LEAVES } from './models-parts.ts';
import { WALL_TONES } from './models-reef-walls.ts';
import { SURFACES } from './surface-data.ts';
import { SIGN, WINDOW, setLamp, setSurface, surfaceOf } from './surface-tag.ts';

const materials = new Map<number, number>();
// Kit writes flat linear colours into a float32 buffer. Matching them in
// linear space avoids converting every corner to sRGB when a zoo opens.
const key = (r: number, g: number, b: number) => (Math.round(r * 4096) * 4097 + Math.round(g * 4096)) * 4097 + Math.round(b * 4096);
function paint(id: keyof typeof SURFACES, ...swatches: string[]) {
  for (const swatch of swatches) {
    const { r, g, b } = new THREE.Color(swatch);
    materials.set(key(r, g, b), SURFACES[id][0]);
  }
}
paint('rough_wood', ...LOGS, ...WALNUT, C.logDark, C.logLight, C.logEnd, '#6B4A28', '#4E331C', '#5C4226');
paint('oak_wood_planks', ...PLANK);
paint('clay_roof_tiles_02', ...SHINGLE.red, ...SHINGLE.sand);
paint(
  'roof_slates_03',
  ...SHINGLE.brown,
  ...SHINGLE.slate,
  ...SHINGLE.blue,
  ...SHINGLE.green,
  ...SHINGLE.purple,
  '#3E9C86',
  '#348A76',
  '#4BAE97',
);
paint('reed_roof_03', ...THATCH, C.thatch, C.straw, '#C7A469');
paint('stacked_stone_wall', ...STONES, C.mortar);
paint('stone_brick_wall_001', C.stone, C.stoneLight, C.sandstone, C.slabDark);
paint(
  'white_plaster_02',
  '#D8CFBF',
  '#DDD5C6',
  '#E7E0D2',
  C.slab,
  C.plaster,
  C.cream,
  '#D5CEBF',
  '#BDB5A5',
  '#CFC8B9',
  '#E4DED1',
  '#C3BBAB',
  '#EFD3A0',
  '#E6C68E',
  '#F5DEB3',
);
// Match boulders to the cliffs and caves, and run the wood grain
// down the exposed portions of timbers and roots.
paint('rough_wood', '#704C35','#A87C4D','#503C30','#684630','#7B5039','#876749','#A37954','#73513B',
  '#865735','#694630','#99683D','#65442D','#AB784F','#AF8F66','#C3A782','#83603F','#B29D7D','#C2AF90','#B5A582','#A89376');
paint('oak_wood_planks','#B38B56','#966842','#94663B','#AB7A4D','#855936','#704E35','#88613E');
paint('reed_roof_03','#8B6132','#B78341','#CB9A52','#DAB567','#A38254','#DBB264','#425D2C','#63803B','#7E9A40','#95A747');
paint('sand_02','#D7B482','#D2AD74','#BCAA83','#CEB990');
paint('leafy_grass','#385E33','#54783A','#7C9A41','#9CB34D');
paint('brown_mud', ...SILT,'#694532','#725037','#896748','#796148','#987556','#8F6C49','#503522');
paint('rock_boulder_cracked',
  '#42484D','#5B6064','#676967','#505660','#272F38','#353E41','#94958C','#797A72','#AA9A80','#85887C',
  '#A45838','#BB724A','#C58151','#D5915D','#E5AC70','#773E27','#975036','#AD6641','#89482F',
  '#795E5A','#927A6A','#A88475','#8B746B','#493D44','#997D74','#786474','#B87376','#CC9A82');
paint('leafy_grass', ...MOSS, ...FOLIAGE, '#6DB648', '#4F9A3D', ...LOOKOUT_LEAVES);
paint('rock_boulder_cracked',
  '#FFE7D0', '#F1B69B', '#D98D74', // Mineral block
  // Colour courses of the moat. Its running bond is already in the mesh.
  '#807361','#6B6754','#716450','#A89A83','#897B6B','#8D8968',
  '#B7A889','#A99880','#AD9E86','#D4C5A7','#C2B599','#C4AD90',
  ...ROCK.flat());

// Underwater walls touch the same rocks, gravel, roots and foliage.
paint('rock_boulder_cracked', ...WALL_TONES.coral, ...WALL_TONES.basalt);
paint('forest_ground_04',...WALL_TONES.bank);
paint('snow_field_aerial',...WALL_TONES.ice);
paint('rough_wood','#83583b','#66462f','#997046');
paint('coral_gravel','#f2ca87','#c79054','#895c49','#e59d76','#c9664f','#864b46','#ffce84','#cb6244','#722b31');
paint('leafy_grass','#404c2a','#707d31','#97a652','#434b22','#697526','#988835');

// Panes light up in the evening. They have no grain. Most are of one blue, the rest are the dark glass of the great barn and the yellow glass of a few houses.
const [shine, ...glass] = [C.shine, C.window, '#4F8FA8', '#F7C66A', '#FFD98A'].map(c => { const { r, g, b } = new THREE.Color(c); return key(r, g, b); });
/** Write what each face is made of into its tag (surface-tag.ts): the layer, and 32 or 64 more for the way the grain runs.
 * Only the original faces are tagged. A cutaway or reduced mesh carries
 * the same values and reads from the same object-local coordinates. */
export function markMaterials(g: THREE.BufferGeometry) {
  const { position: p, color: c, aGlow: tags } = g.attributes;
  let pane = false;
  for (let k = 0; k < p.count; k += 3) {
    const swatch = key(c.getX(k), c.getY(k), c.getZ(k));
    pane = glass.includes(swatch) || (pane && swatch === shine);               // the gleam lies on the pane before it. Elsewhere the same pale blue is a wet nose or a lemon
    if (pane) { setLamp(tags, k, WINDOW); continue; }
    const layer = g.userData.surfaces?.[k/3] ?? materials.get(swatch);
    if (!layer) continue;
    let axis = 0;
    if (layer === SURFACES.rough_wood[0] || layer === SURFACES.oak_wood_planks[0]) {
      const width = (a: number, b: number, c: number) => Math.max(a, b, c) - Math.min(a, b, c);
      const x = width(p.getX(k), p.getX(k + 1), p.getX(k + 2));
      const y = width(p.getY(k), p.getY(k + 1), p.getY(k + 2));
      const z = width(p.getZ(k), p.getZ(k + 1), p.getZ(k + 2));
      axis = y >= x && y >= z ? 1 : z >= x ? 2 : 0;
    }
    setSurface(tags, k, layer + axis * 32);
  }
}

export const MASONRY_PARS = 'varying vec3 vBuild;';
export const MASONRY = /* glsl */ `
if (madeOf > 0 && uNatural > .5) {
  int layer = madeOf & 31;
  int grain = madeOf >> 5;
  vec3 dp = dFdx(vBuild), dq = dFdy(vBuild);
  float near = 1. - smoothstep(.019,.069,max(length(dp),length(dq)));
  if (near > .001) {
    vec3 n = abs(normalize(cross(dp,dq)));
    // Keep the same mineral grain across ledges, cliff sections and the den.
    // Blend the projections on diagonal faces instead of stretching each
    // triangle. At park scale the coarser mip is enough on its own.
    bool stone = layer == ${SURFACES.rock_boulder_cracked[0]};
    vec3 place = vBuild;
    // Masonry is laid continuously along a run of fence. Offset the
    // timbers of adjoining sections without rotating their grain.
    if (stone) {
      place = vWorld;
      n = abs(normalize(cross(dFdx(vWorld),dFdy(vWorld))));
    } else if (floor(vInst.a) < 19.5) {
      if (layer == ${SURFACES.stacked_stone_wall[0]} || layer == ${SURFACES.white_plaster_02[0]}) {
        place = vWorld;
        n = abs(normalize(cross(dFdx(vWorld),dFdy(vWorld))));
      } else {
        place += vec3(.36,.64,.83) * dot(vWorld.xz,vec2(.217,.373));
      }
    }
    vec2 st = n.y > max(n.x,n.z) ? place.xz : vec2(n.x>n.z ? place.z : place.x,-place.y);
    vec2 uv;
    float strength;
    if (layer == ${SURFACES.rough_wood[0]} || layer == ${SURFACES.oak_wood_planks[0]}) {
      // Follow the actual beams. Rafter, fence post and top rail all
      // keep their own grain even when the entire building turns.
      vec3 q = grain==0 ? place.yzx : grain==1 ? place.xzy : place.xyz;
      vec3 f = grain==0 ? n.yzx : grain==1 ? n.xzy : n.xyz;
      uv = vec2(f.x > f.y ? q.y : q.x,q.z);
      if (f.z > max(f.x,f.y)) uv = q.xy;
      uv = layer == ${SURFACES.rough_wood[0]} ? uv * vec2(1.47,.82) : uv.yx * vec2(.74,.66);
      strength = .26;
    } else if (layer == ${SURFACES.reed_roof_03[0]} || layer == ${SURFACES.roof_slates_03[0]} || layer == ${SURFACES.clay_roof_tiles_02[0]}) {
      vec2 slope = n.x>n.z ? vBuild.zx : vBuild.xz;
      uv = layer == ${SURFACES.reed_roof_03[0]} ? slope * 1.18 :
        layer == ${SURFACES.clay_roof_tiles_02[0]} ? slope.yx * .85 : slope * .56;
      strength = .23;
    } else if (layer == ${SURFACES.brown_mud[0]}) {
      uv = vWorld.xz * .82;
      strength = .23;
    } else if (layer == ${SURFACES.snow_field_aerial[0]}) {
      // Bands of trapped air trail through the split ice. Project in
      // world space so a line can continue around a corner.
      vec2 q = vec2(vWorld.x + vWorld.z*.58, vWorld.y - vWorld.x*.20 + vWorld.z*.13);
      vec4 cloud = nz(q * 4.7);
      vec4 fine = nz(q * vec2(21.,69.) + cloud.xy * 1.9);
      float layerLine = sin(143.*q.y + cloud.x*6. + 1.5*fine.z);
      float band = smoothstep(.64,.925,layerLine)*smoothstep(.27,.8,cloud.y);
      float frost = smoothstep(.34,.76,n.y*.75+fine.x*.36);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.96,1.), near * min(1.,.76*frost+.21*band));
      uv = q * .62;
      strength = .135;
    } else if (layer == ${SURFACES.forest_ground_04[0]} || layer == ${SURFACES.coral_gravel[0]}) {
      uv = st * .85;
      strength = .30;
    } else if (layer == ${SURFACES.leafy_grass[0]}) {
      uv = st * 2.4;
      strength = .32;
    } else if (layer == ${SURFACES.stacked_stone_wall[0]}) {
      // The fence already models every stone and joint. Give those faces
      // the grain of a single stone instead of printing a wall on each one.
      if (floor(vInst.a) < 19.5) {
        layer = ${SURFACES.rock_boulder_cracked[0]};
        uv = st * 1.32;
        strength = .155;
      } else {
        uv = st * .46;
        strength = .21;
      }
    } else if (layer == ${SURFACES.stone_brick_wall_001[0]}) {
      // The cut-stone atlas has about half as many courses per image
      // as the rubble wall. Give both a course height around .12 tiles.
      uv = st * .96;
      strength = .22;
    } else {
      uv = st * (stone ? .84 : .65);
      strength = layer == ${SURFACES.white_plaster_02[0]} ? .105 : .215;
    }
    float grainTone;
    if (stone && max(length(dp),length(dq)) < .026) {
      vec3 at = place * vec3(.84,1.03,.84);
      vec3 weights = n*n;
      weights = weights*weights;
      weights /= max(1.e-5,dot(weights,vec3(1.)));
      vec3 rock = weights.x * texture(uSurface,vec3(at.zy,float(layer))).rgb
                + weights.y * texture(uSurface,vec3(at.xz,float(layer))).rgb
                + weights.z * texture(uSurface,vec3(at.xy,float(layer))).rgb;
      // Rain stains collect in recesses and flecks of lichen grow on ledges.
      const int lichen = ${SURFACES.lichen_rock[0]};
      vec3 stain = texture(uSurface,vec3((place.xz+place.y*vec2(.43,.71))*.37,float(lichen))).rgb;
      float fleck = reliefOf(stain,lichen);
      float moss = smoothstep(.65,1.85,fleck)*(.16+.28*n.y);
      diffuseColor.rgb *= mix(vec3(1.),vec3(.64,.79,.42),moss);
      grainTone = reliefOf(rock,layer)*.86 + fleck*.32;
    } else {
      grainTone = reliefOf(texture(uSurface,vec3(uv,float(layer))).rgb,layer);
    }
    float splash = (1. - smoothstep(.0,.19,vBuild.y)) * (.135-.04*grainTone);
    diffuseColor.rgb *= 1. + near*(strength*grainTone - splash);
    if (layer == ${SURFACES.brown_mud[0]}) {
      // Sky light breaks up over the hollows between hummocks of mud.
      float pool = reliefOf(texture(uSurface,vec3(uv*.37,float(layer))).rgb,layer);
      float wet = (1. - smoothstep(.034,.069,vBuild.y)) *
         (1. - smoothstep(-.82,.25,pool+.34*grainTone));
      diffuseColor.rgb += near*wet*vec3(.074,.079,.073);
    }
  }
}
`;
/** Whatever is painted and stands above the awning of a shop is its sign: a giant hot dog, a soda cup, the letters over the gate. Roofs have a surface of their own and stay dark. */
export function markSigns(g: THREE.BufferGeometry, above: number) {
  const { position: p, aGlow: tags } = g.attributes;
  for (let k = 0; k < p.count; k += 3) if (tags.getX(k) <= 0 && !surfaceOf(tags.getX(k)) && Math.min(p.getY(k), p.getY(k + 1), p.getY(k + 2)) > above) setLamp(tags, k, SIGN);
}
