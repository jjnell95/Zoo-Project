import * as THREE from 'three';
import { SURFACE } from './animals-surfaces.ts';
import { GLSL_CAUSTIC } from './view-shade.ts';

/** Coat detail travels with the bone. A different zoo coming into view,
 * and hence a different position in the draw list, must not shift it. */
export const coatMap = { value: new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1) };
coatMap.value.needsUpdate = true;
const SIDE = 512;
export async function readCoats(source: string): Promise<void> {
  if (coatMap.value.image.width > 1) return;
  const image = new Image();
  image.src = source;
  await image.decode();
  if (image.width !== SIDE || image.height !== 3 * SIDE) throw new Error('Incorrect coat sheet size');
  const canvas = document.createElement('canvas');
  canvas.width = SIDE; canvas.height = SIDE * 3;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(image, 0, 0);
  const n = SIDE * SIDE * 4, pixels = ctx.getImageData(0, 0, SIDE, SIDE * 3).data;
  const packed = new Uint8Array(n);
  for (let p = 0; p < n; p += 4) {
    packed[p] = pixels[p]; packed[p + 1] = pixels[p + n];
    packed[p + 2] = pixels[p + n * 2]; packed[p + 3] = 255;
  }
  const t = new THREE.DataTexture(packed, SIDE, SIDE);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  coatMap.value.dispose(); coatMap.value = t;
}

export const COAT_PARS = /* glsl */`
varying vec3 vHair;
varying vec3 vCoatNormal;
varying float vCoatSeed;
varying float vSurface;
${GLSL_CAUSTIC}
uniform sampler2D uCoats;
uniform vec4 uMonthMix;

// Bind-pose coordinates in metres, independent of view, age, zoom and gait.
vec3 fibre(vec3 p, vec3 n) {
  vec3 w = n*n; w *= w;
  w /= max(.00001,w.x + w.y + w.z);
  return texture2D(uCoats,p.zy).rgb * w.x +
         texture2D(uCoats,p.xz).rgb * w.y +
         texture2D(uCoats,p.xy).rgb * w.z;
}
`;
export const COAT_COLOR = /* glsl */`
float fur = step(.9,coat), leather = step(.58,coat) - fur, scale = step(.41,coat) - leather - fur;
float smoothHide = leather * (1. - step(.63,coat));
// A furred swimmer still catches the light, in broken streaks along the hair.
float wetFur = 1. - step(.0019,abs(coat-${SURFACE.wetFur}./255.));
float wet = 1. - step(.41,coat) + smoothHide * .48 + wetFur * .52;
float fish = 1. - step(.28,coat);
float shark = step(.35,coat) * (1. - step(.4,coat));
vec3 at = vHair * (.53 + leather * .29 + fur * .21 + smoothHide * .83 + scale * (.22 + 1.44 * (1. - step(.46,coat))) + fish*1.71);
// Long guard hairs on the winter coats run down from the spine.
float longHair = fur * (1. - step(.95,coat));
// Finer scales around the jaws and on the aquatic forms.
float grainScale = abs(coat-${SURFACE.reptile}./255.) < .0019 ? 2.78 :
  abs(coat-${SURFACE.pebble}./255.) < .0019 ? 1.41 + .77*smoothstep(.83,1.89,vHair.x) : 1.;
vec3 roots = at * grainScale + vCoatSeed * vec3(4.61,7.23,2.03);
vec3 grain = fibre(mix(roots,roots.yxz*vec3(.47,1.13,1.13),longHair),mix(vCoatNormal,vCoatNormal.yxz,longHair)) - .5;
vec3 up = normalize(vCoatNormal);
float coatHeight = dot(grain,vec3(fur * (1.25 + .82 * longHair + .85 * wetFur),leather * (1.24 - .94 * smoothHide),scale * 1.12 + fish * .82));
// Shark denticles diffuse the sheen. A dolphin has a smooth, wet surface.
coatHeight += grain.y * (.083*wet + .23*shark);
if (coat > .701 && coat < .8) {
  float arch = at.y + at.x * .2 + at.z * at.z * 1.9 + grain.y*.006;
  float ridge = smoothstep(.47,.965,sin(arch * 126.));
  coatHeight += (.14-ridge*.47) * (1. - smoothstep(.005,.021,fwidth(arch)));
}
float dapples = texture2D(uCoats, vec2(roots.x - roots.z*.45, roots.y + roots.z*.32)*.31).g - .5;
// Fossil animals use one coordinate system over the entire spine. Two
// non-parallel projections keep pigment variation visible around the back
// and all the way down the sides. It stays fixed when a whale banks.
int finish = int(coat*255.+.5);
bool ancientSea = finish == ${SURFACE.silver} || finish == ${SURFACE.shell} || finish == ${SURFACE.whale} ||
  finish == ${SURFACE.reptile} || finish == ${SURFACE.shark};
bool plated = finish == ${SURFACE.armor} || finish == ${SURFACE.pebble};
float fleckLight = 0.;
// Overlapping arcs are anchored to the straight spine, including
// across the moving tail joint. Let each row slim down at the wrist.
// Fade the relief before a scale becomes smaller than a few pixels.
float silvering = 0.;
if (finish == ${SURFACE.broadScales} || finish == ${SURFACE.fineScales}) {
  vec3 q = vHair;
  float width = smoothstep(.078,.292,abs(q.z));
  float trunk = width*smoothstep(-2.22,-1.43,q.x)*(1.-smoothstep(.771,1.14,q.x+.146*q.y));
  float size = finish == ${SURFACE.broadScales} ? 6.06 : 9.78;
  vec2 uv = vec2(q.x-.072*q.y*q.y, (q.y-.089*q.x+.016*q.x*q.x)*(1.047+.12*q.x*q.x));
  uv = uv*size + vec2(.741,.133)*vCoatSeed;
  vec2 footprint = fwidth(uv);
  float grainSize = max(footprint.x,footprint.y);
  float mask = trunk*(1.-smoothstep(.117,.338,grainSize));
  float row = floor(uv.y+.5);
  float h = uv.y-row;
  float edge = fract(uv.x+row*.5-1.93*h*h+.5)-.5;
  float groove = 1.-smoothstep(.021,.123+grainSize*.46,abs(edge));
  float ridge = 1.-smoothstep(.028,.146+grainSize*.46,abs(edge-.178));
  float flash = .5+.5*sin(1.946*row+floor(uv.x+row*.5-1.93*h*h+.5)*.922+q.y*.67);
  coatHeight += mask*(.085*ridge-.212*groove+.076*(flash-.5));
  silvering = mask*ridge*(.063+.424*flash);
  diffuseColor.rgb += silvering*vec3(.017,.037,.046);
}
if (ancientSea || plated || finish == ${SURFACE.plume}) {
  vec3 p = vHair + vCoatSeed*vec3(17.,8.,4.);
  vec2 flank = vec2(p.x+.29*p.y, p.y+.4*p.z);
  vec2 back = vec2(p.x-.26*p.z,p.z-.62*p.y);
  vec3 field = nz(flank*3.84).xyz - .5;
  vec3 speck = nz(17.8*back+field.yz*.87).rgb + nz(22.7*flank+field.xy).bgr - 1.;
  float pigment = field.x*.5 + nz(6.4*back+field.xy*.81).r*.5 - .25;
  float guard = smoothstep(.008,.039,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b));
  float dorsal = smoothstep(-.82,.28,up.y);
  float fleck = smoothstep(.33,.64,speck.r + .47*pigment);
  float mottled = pigment*.64 + .28*speck.g + .7*fleck;
  if (ancientSea) {
    bool whale = finish == ${SURFACE.whale};
    bool turtle = finish == ${SURFACE.reptile};
    bool hard = finish == ${SURFACE.shell};
    // Old whales have scattered depigmented patches, reptiles carry
    // finer broken markings, and a shell has a hard nacreous highlight.
    float cloud = smoothstep(.08,.27,pigment+.135*speck.y);
    float freckle = (.05+.95*dorsal)*guard;
    float mottling = turtle ? .91 : whale ? .80 : .53;
    diffuseColor.rgb *= 1.+freckle*mottled*mottling;
    diffuseColor.rgb += vec3(.072,.089,.094)*freckle*(fleck*(whale ? 1.05 : .52) + (whale ? .34 : .10)*cloud);
    coatHeight += grain.b*(turtle ? .63 : hard ? .38 : .077) + speck.z*.122;
    fleckLight = (hard ? .16 : .06)*cloud + (fish*.19+.08)*fleck;
    if (whale) {
      // Soft transverse creases along the flank. Reduce them on the brow.
      float fold = vHair.x + .35*vHair.y - .39*vHair.z*vHair.z + field.z*.043;
      float trough = smoothstep(.66,1.,cos(fold*94.))*(1.-smoothstep(.009,.025,fwidth(fold)));
      coatHeight -= trough*.154*guard*(1.-smoothstep(.22,.77,up.y));
    }
  } else if (plated) {
    // Pebbled hides break into paler flecks over the ridges of the back.
    // Large plates get a mix of broad and fine scales in the keratin.
    float scute = finish == ${SURFACE.armor} ? .60 : .34;
    coatHeight += scute*fibre(roots*.411+field*.009,up).b - scute*.5;
    diffuseColor.rgb *= 1. + guard*(.38+.62*dorsal)*mottled*.84;
    diffuseColor.rgb += vec3(.069,.049,.025)*dorsal*guard*fleck;
  } else {
    // Angled filaments sweep down and back from the quill. The shorter
    // barbs catch the light as the head turns or the tail fan opens.
    vec2 down = vec2(p.x+.34*p.z, p.y-.53*p.x-.36*p.z);
    vec3 barb = nz(down*vec2(8.,58.) + field.yz*1.37).xyz - .5;
    coatHeight += guard*(barb.r*.64 + speck.g*.144);
    diffuseColor.rgb *= 1.+guard*(pigment*.69+barb.g*.33);
    fleckLight = smoothstep(.08,.44,barb.b)*dorsal*.08;
  }
}
// A traveling contrast band across the cuttlefish mantle. Keep the
// pupil and arms unaltered as the chromatophores open and close.
if (abs(coat - 76./255.) < .0019) {
  float display = smoothstep(-.56,.8,sin(.84*uTime+vCoatSeed*17.));
  float band = sin(34.*vHair.x+vHair.z*4.+uTime*6.1+grain.g*6.);
  float flash = smoothstep(-.1,.81,band)*display;
  diffuseColor.rgb *= mix(vec3(1.),vec3(.27,.34,.41),flash);
  diffuseColor.rgb += vec3(.19,.148,.072)*(display-flash)*smoothstep(-.09,.13,vHair.y);
}
// Snowshoe hare molt. Shorter days start it before the first snow.
if (abs(coat - 246./255.) < .0019) {
  float pale = smoothstep(.15,.84,uMonthMix.x + .37*uMonthMix.w + .16*uMonthMix.y + .075*(vCoatSeed-.5) + grain.r*.38 + .12*up.y);
  // Preserve the dark nose, rim of the ears and eyes.
  float guard = smoothstep(.018,.046,diffuseColor.g);
  vec3 winter = vec3(.912,.923,.892)*(.813 + .18*diffuseColor.r);
  diffuseColor.rgb = mix(diffuseColor.rgb,winter,guard*pale);
}
diffuseColor.rgb *= max(.30, 1.0 + coatHeight + (.70 - .26 * wet)*dapples);
// A little more occlusion on the underside of a tail, chin or barrel.
diffuseColor.rgb *= mix(vec3(.67,.61,.55),vec3(1.),smoothstep(-1.,.22,up.y));
`;
// A faint relief over the actual geometry. Derivatives fade to zero with
// distance as the renderer selects smaller versions of the same texture.
export const COAT_NORMAL = /* glsl */`
normal = normalize(normal + vec3(-dFdx(coatHeight), -dFdy(coatHeight), 0.) * (.18 * fur + .45 * leather + .52 * scale + .4*silvering + (ancientSea ? .58 : 0.)));
`;
export const COAT_LIGHT = /* glsl */`
{
  float ring = smoothstep(.42,.97,1. - abs(normal.z));
  float edge = ring * smoothstep(-.15,.75,normal.y);
  reflectedLight.directDiffuse += edge * (vec3(.105,.10,.09) + diffuseColor.rgb * .32) * (.80 + .42 * fur + coatHeight);
  reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.13,.105,.068) * (1. - .6 * normal.y);
  float angle = max(0.,dot(normal,normalize(vec3(-.42,.72,.55))));
  vec3 glint = vec3(.30,.36,.42) * pow(angle,32.) * wet * (1.-.52*shark + wetFur*clamp(grain.x*3.,-.63,.41));
  float sheen = fish * (.36+.64*ring) * max(0.,.45+.53*normal.y);
  glint += silvering * vec3(.153,.231,.216)*(.19+1.31*pow(angle,5.)+.42*ring);
  glint += sheen * (vec3(.047,.136,.122) + vec3(.09,.11,.15) * clamp(coatHeight*3.,0.,1.));
  glint += vec3(.085,.138,.168) * ring * wet * smoothstep(-.5,.35, normal.y);
  glint += vec3(.051,.044,.031) * pow(angle,12.) * (leather*.34 + scale*.74 + fur*.44);
  glint += vec3(.41,.63,.66)*fleckLight*(.21+.79*pow(angle,6.));
  reflectedLight.directDiffuse += glint;
  // The anglerfish's esca is itself a tiny light source.
  if (coat < .06) reflectedLight.indirectDiffuse += vec3(.27,1.38,1.51);
  if (vSurface > .01) {
    // Surface ripples concentrate sunlight on backs and fins. A breaching
    // animal passes through the pattern as it leaves the water.
    float depth = vSurface - vWorld.y;
    float below = smoothstep(.0,.12,depth);
    vec3 worldN = inverseTransformDirection(normal, viewMatrix);
    float filament = caustic(vWorld.xz + vec2(.32,.19)*max(0.,depth));
    float sun = below*smoothstep(-.25,.78,worldN.y)*(1. - smoothstep(.016,.069,fwidth(vWorld.x)));
    reflectedLight.directDiffuse *= 1. + (filament - .391)*vec3(.68,.81,.86)*sun;
    reflectedLight.indirectDiffuse += vec3(.008,.028,.036)*below*(.34+.66*ring);
  }
}
`;
