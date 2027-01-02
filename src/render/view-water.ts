import { tankDepth } from '../core/tank-depth.ts';
import { PoolSheet, POOLS } from './view-pools.ts';
import { UNDER_GLASS } from './view-underwater.ts';
// Open water and glass tanks. Ponds are one see-through sheet over a sunk bed. A tank is a block of tinted water
// that writes depth, so whatever stands behind it stays behind and the glass in front still reads.
import * as THREE from 'three';
import { TERRAIN_IDS } from '../content/ids.ts';
import type { Sim } from '../core/types.ts';
import { MAX_LEVEL } from '../sim/world.ts';
import { FILTERS, TANK_LIGHTS } from '../core/tank-light.ts';
import { LEVEL_H } from '../core/types.ts';
import { groundY } from '../core/grid.ts';
import type { PortraitSight } from './view-camera.ts';
import { Plankton } from './view-plankton.ts';
import { Shade, patch, GLSL_NOISE } from './view-shade.ts';
import { GLSL_WILDS, GLSL_SHALLOWS } from './view-landscapes.ts';
import { GLSL_TILES, type Ground } from './view-ground.ts';
import { GLSL_BOW_PARS, GLSL_BOW, PondWakes } from './view-wakes.ts';
import { Reflections } from './view-reflections.ts';
import { nearWater, WATER_DROP, WATER_ID } from './view-relief.ts';
import { GLSL_RINGS } from './view-weather.ts';
import { GLSL_MOOD_PARS, GLSL_POND_MOOD, GLSL_TANK_MOOD } from './view-mood.ts';

export const ORDER = { pond: 1, tank: 2, glass: 3, marks: 4, ghost: 5, fx: 6 } as const;

const GLASSY = /* glsl */`
// The same swells that catch the sun split its reflected image. Wind
// stretches the fragments sideways, with a stronger wobble in depth.
if (uGlide.z > 0. && diffuseColor.a > .05) {
  int level = clamp(int(floor((vWorld.y + ${WATER_DROP}) / ${LEVEL_H} + .5)),0,${MAX_LEVEL});
  vec4 bounds = uPonds[level];
  vec2 place = (uThrough * vec4(vWorld,1.)).xy * bounds.xy + bounds.zw;
  vec2 chop = nzs(r3*1.74+vec2(uTime*.43, -uTime*.62)).rg - .5;
  vec2 tilt = vec2(lean.x*.065,lean.y*.123) + (w3-.5)*vec2(.026,.073)
    + chop*vec2(.022,.047) + drops.xy;
  vec2 uv = place + bounds.xy * tilt;
  vec4 bank = texture2D(uLake, uCorners[level]+clamp(uv,.004,.996)*uGlide.xy);
  float edge = min(min(uv.x,uv.y), min(1.-uv.x,1.-uv.y));
  float grazing = 1. - abs(viewMatrix[1][2]);
  float strength = (.53 + .39*grazing) * (1.-.24*depth) * (1.-.63*spark)
    * smoothstep(.52,.83,c.wet) * smoothstep(.0,.025,edge) * uGlide.z * (1.-uOverOn);
  gl_FragColor.rgb += (bank.rgb*vec3(.91,.98,1.) - gl_FragColor.rgb*bank.a) * strength;
}
gl_FragColor.rgb += drops.z * vec3(.39,.58,.65) * (1. - uDusk);
`;

// At management distance a swimmer's bow wave would be below a pixel.
// Retain the exact curved bank, depth classes and mixed substrates. Shade
// two moving ripple bands instead of computing every underwater detail.
const OVERVIEW=/* glsl */`
vec2 p=vWorld.xz;
vec2 uv=(warp(p)+uPad)/(uSize+2.*uPad);
vec4 pool=depths(uv,0.);
float wet=fray(pool.x,p), shore=pool.y*7.96875;
float wf=max(fwidth(wet),.004);
if(wet<.35)discard;
float factor=1./max(.0001,pool.x);
vec2 r3=p*vec2(2.3,4.6)+vec2(uTime*.42,-uTime*.6);
vec3 smallWave=nzs(r3).xyz;
float w2=smallWave.y,w3=smallWave.z;
float swell=mix(nzs(p*.98+vec2(uTime*.14,.1*uTime)).x,w3,.28);
vec2 lean=.24*(smallWave.xy-.5);
float waterline=wet+.055*(w3-.5);
float near=.8;
vec4 kind=depths(uv,1.)*factor;
float ford=kind.r,shelf=kind.g,fresh=kind.b,oxbow=pool.z*factor;
vec3 base=depths(uv,2.).rgb*factor,deep=depths(uv,3.).rgb*factor;
float depth=smoothstep(.38,2.93,shore+.35*(swell-.5));
depth=mix(mix(depth,.025,ford+shelf),.98,pool.w*factor*smoothstep(.47,.96,wet));
vec3 col=mix(mix(base,vec3(.62,.93,.88),.3*(1.-smoothstep(.0,.38,depth))),deep,depth);
vec3 shoal=mix(vec3(.19,.281,.183),vec3(.066,.27,.226),smoothstep(.34,1.64,shore+.35*(swell-.5)));
vec3 lake=mix(shoal,vec3(.022,.132,.169),.9*depth);
col=mix(col,mix(lake,vec3(.065,.19,.159),.6*oxbow),fresh);
col=mix(col,mix(vec3(.16,.624,.457),vec3(.017,.207,.219),depth),kind.a);
col=mix(col,vec3(.14,.33,.23),ford*.8);
col=mix(col,vec3(.11,.5,.44),shelf*.7);
col*=1.+(.39-.21*fresh)*(swell-.5);
col+=vec3(.11,.14,.14)*(smoothstep(.74,.95,w3)*smoothstep(.5,.7,swell)+.45*(1.-smoothstep(.55,.74,wet)));
diffuseColor.rgb=col;
${GLSL_POND_MOOD}
float transparency=mix(mix(.58,.91,smoothstep(.0,.8,depth)),.394,ford+shelf);
diffuseColor.a=smoothstep(.495-wf,.61+wf,waterline)*transparency;
if(diffuseColor.a<.01)discard;
`;

const POND = /* glsl */`
vec2 p = vWorld.xz, q = warp(p); Cell c = cellAt(q, false); c.wet = fray(c.wet, p);
float fw = max(fwidth(vWorld.x) + fwidth(vWorld.z), 1e-4) * 0.6, wf = max(fwidth(c.wet), 0.004), D = c.shore;
// Two sheets of ripples sliding over one another. What matters is how they lean, for that is what catches the sun.
// The fine chop lies in streaks across the line of sight, as wind rows do seen from a height. All of it is read eased, so no ripple has a corner.
vec2 across = normalize(vec2(viewMatrix[0][0], viewMatrix[2][0]) + vec2(1e-6, 0.0));
vec2 r1 = p * 1.25 + vec2(uTime * 0.13, uTime * 0.07), r2 = p * vec2(2.3, 1.9) - vec2(uTime * 0.11, -uTime * 0.09), r3 = vec2(dot(p, across) * 3.3, dot(p, vec2(-across.y, across.x)) * 8.6) + vec2(-uTime * 0.2, uTime * 0.16);
float w1 = nzs(r1).x, w2 = nzs(r2 + 9.0).y, w3 = nzs(r3 + 3.0).z, swell = w1 * 0.5 + w2 * 0.32 + w3 * 0.18; vec2 lean = vec2(nzs(r1 + vec2(0.35, 0.0)).x - w1 + (nzs(r2 + vec2(9.3, 9.0)).y - w2) * 0.8, nzs(r1 + vec2(0.0, 0.35)).x - w1 + (nzs(r2 + vec2(9.0, 9.3)).y - w2) * 0.8);
float ford=waterMix(c,${TERRAIN_IDS.indexOf('fresh_ford')}), shelf=waterMix(c,${TERRAIN_IDS.indexOf('salt_shelf')});
float hole=waterMix(c,${TERRAIN_IDS.indexOf('fresh_pool')}), sound=waterMix(c,${TERRAIN_IDS.indexOf('salt_pool')});
float oxbow=waterMix(c,${TERRAIN_IDS.indexOf('oxbow')}), bay=waterMix(c,${TERRAIN_IDS.indexOf('eelgrass_bay')});
float jade=waterMix(c,${TERRAIN_IDS.indexOf('jade_stream')});
float fresh=waterMix(c,${TERRAIN_IDS.indexOf('fresh')})+ford+hole+oxbow+jade;
vec3 drops = vec3(0.);
if (uRain > .02 && fw < .042) drops = rings(p,fw,uRain);
vec3 base = uTerA[c.soils.x]*c.pools.x + uTerA[c.soils.y]*c.pools.y +
  uTerA[c.soils.z]*c.pools.z + uTerA[c.soils.w]*c.pools.w;
vec3 deep = uTerB[c.soils.x]*c.pools.x + uTerB[c.soils.y]*c.pools.y +
  uTerB[c.soils.z]*c.pools.z + uTerB[c.soils.w]*c.pools.w;
float depth = clamp((D - 0.38 + (swell - 0.5) * 0.48) / 2.55, 0.0, 1.0); depth = depth * depth * (3.0 - 2.0 * depth);
// A shelf in mid-channel stays clear. A deep pocket near the
// bank darkens below the lip without a hard outline in the reflection.
float hollow = (hole+sound)*smoothstep(.47,.96,c.wet);
depth = mix(depth,.025,ford+shelf);
depth = mix(depth,.98,hollow);
vec3 col = mix(mix(base, vec3(0.62, 0.93, 0.88), 0.45), base, smoothstep(0.0, 0.35, depth)); col = mix(col, deep, smoothstep(0.2, 1.0, depth));
if (fresh>.001) {
  // Fine silt warms the shallows while open water reflects cool sky.
  // A spring-fed pool has one gradient, without a bright aqua band
  // where the shallows used to mix into the ocean palette.
  vec2 wash = nzs(p*.39+3.6).xy;
  float shoal = smoothstep(.34,1.64,D+(wash.x-.5)*.5+(w2-.5)*.16);
  vec3 nearBank = mix(vec3(.147,.224,.119),vec3(.25,.337,.237),wash.y);
  vec3 middle = mix(vec3(.042,.225,.182),vec3(.095,.311,.266),wash.x);
  vec3 lake = mix(mix(nearBank,middle,shoal),vec3(.022,.132,.169),depth*.9);
  lake *= mix(vec3(1.), vec3(.55,.74,.69),c.woods*(1.-.63*depth));
  vec3 backwater=mix(vec3(.18,.245,.106),vec3(.027,.193,.166),.55*shoal+.45*wash.y);
  backwater=mix(backwater,vec3(.019,.107,.124),depth*.85);
  lake=mix(lake,backwater,oxbow*.77);
  col = mix(col,lake,fresh);
  if(jade>.001){
    vec3 spring=mix(vec3(.253,.606,.445),vec3(.051,.463,.394),shoal);
    spring=mix(spring,vec3(.014,.19,.206),depth);
    vec2 stones=nzs(p*6.+lean*.72).xy;
    float glint=smoothstep(.58,.812,stones.x+stones.y*.177);
    spring+=vec3(.161,.201,.117)*(glint-.285)*(1.-depth);
    col=mix(col,spring*(.742+.52*wash.y),jade);
  }
}
if(bay>.001){
  vec2 drift=nzs(p*vec2(.92,.63)+.27*w2).xz;
  float meadow=smoothstep(.357,.613,.78*drift.x+.22*drift.y);
  vec3 shoal=mix(vec3(.194,.51,.447),vec3(.034,.262,.179),meadow);
  col=mix(col,mix(shoal,vec3(.017,.154,.21),depth*.829),bay*.831);
}
col = mix(col, mix(vec3(.077,.254,.174),vec3(.212,.417,.285),w1),ford*.81);
col = mix(col, mix(vec3(.059,.353,.343),vec3(.193,.624,.521),w2),shelf*.74);
col *= 1.0 + (swell - 0.5) * (.42-.23*fresh); col += vec3(0.10, 0.17, 0.20) * (1.-.57*fresh) * clamp(dot(lean, vec2(-0.8, 0.6)) * 2.2, -0.35, 1.0);
// Light dancing on the bottom where it is shallow, a lace of foam where it laps the sand, and the sun on the crests.
float net = abs(w1 + w2 - 1.0 + (w3 - 0.5) * 0.3), near = 1.0 - smoothstep(0.05, 0.14, fw); col += vec3(0.10, 0.15, 0.106) * (1.-.72*fresh) * (1.0 - smoothstep(0.0, 0.045 + fw, net)) * (1.0 - smoothstep(0.1, 0.75, depth)) * near;
float reach = c.wet - 0.56 - (swell - 0.5) * 0.16, foam = (1.0 - smoothstep(0.0, 0.09 + wf, reach)) * (0.55 + 0.45 * smoothstep(0.4, 0.6, w3)), lap = (1.0 - smoothstep(0.0, 0.02 + wf, abs(reach - 0.14 - 0.03 * sin(uTime * 0.8 + p.x)))) * 0.5 * smoothstep(0.45, 0.6, w2);
col = mix(col, vec3(0.97, 1.0, 1.0), (1.-.64*fresh)*max(foam*.18, lap*.37*(1.0 - smoothstep(1.3, 1.6, D))));
// The sun on the water: short soft dashes, a few together where a swell leans to the light.
float spark = smoothstep(0.71, 0.89, w3 * 0.62 + w2 * 0.38) * smoothstep(0.02, 0.10, dot(lean, vec2(-0.8, 0.6))); // Resolve the waves that catch the light in close-ups. Scale out
// each frequency before it can shimmer across a distant pond.
spark *= 1.0 - 2.0 * min(uSheen.a, 0.44);        // the midday sun is not up
float macro = 1. - smoothstep(.004,.031,fw);
if (macro > .001) {
  vec2 st = vec2(p.x+p.y,p.x-p.y);
  vec2 drift = nz0(p * 6. + w2 + vec2(uTime*.32,-uTime*.24)).xy;
  vec2 wave = st + lean*.069 + (drift-.5)*.036;
  float a = sin(dot(wave,vec2(3.5,34.))+uTime*1.79+6.9*w2);
  float b = sin(dot(wave,vec2(-5.2,63.))-uTime*2.3+5.*w1);
  float c2 = sin(dot(wave,vec2(11.,105.))+uTime*3.11+7.3*w3);
  float ripples = .49*a+.31*b+.2*c2;
  vec3 reflection = mix(vec3(.048,.186,.247),vec3(.53,.79,.88),smoothstep(-1.1,1.6,ripples+lean.y));
  vec3 water = mix(col,reflection,.1+.036*ripples+.03*fresh);
  water *= mix(vec3(1.),vec3(.91,1.02,.979),fresh);
  float rim = abs(ripples-.07+lean.x*.63), crest = 1.-smoothstep(0.,.18,rim);
  float glint = crest*smoothstep(.39,.68,w3*drift.y);
  water += vec3(.22,.28,.33)*glint + .006*crest;
  col = mix(col,water,macro);
  spark *= mix(1.,smoothstep(.57,.96,ripples),macro);
}
col = mix(col,vec3(1.,.99,.95),spark * (.6-.17*macro) * near * (1.-.38*fresh));
float opacity = mix(0.58, 0.91, smoothstep(0.0, 0.8, depth));
opacity = mix(opacity,.355+.08*w1,ford+shelf);
float shallow = 1.-smoothstep(.57,.93,c.wet);
col += vec3(.12,.18,.146)*shallow*smoothstep(.17,.81,w2)*(1.-.7*fresh);
${GLSL_BOW}
${GLSL_SHALLOWS}
// As the nose goes under, bring out the bottom directly between it
// and the wildlife camera. The far side and the bank stay reflective.
if(uDepth>0.) {
  vec3 ray=(viewMatrix*vec4(vWorld-uDip.xyz,0.)).xyz;
  float clear=uDepth*smoothstep(-.09,.08,ray.z)*(1.-smoothstep(.25,1.03,length(ray.xy)/uDip.w));
  opacity=mix(opacity,.231+.069*w1,clear);
  col=mix(col,vec3(.092,.379,.461)+.12*lean.x,clear*.65);
}
diffuseColor.rgb = col;
${GLSL_POND_MOOD}
// The water has an edge: it comes on within a hand's breadth of the bank, and closer still when seen from close by.
// Thin fingers of shallower water leave the wet, pebbled bed visible.
float wash = c.wet + (w2-.5)*.053 + (w3-.5)*.039;
float lip = smoothstep(.458-wf,.652+wf,wash);
diffuseColor.a = mix(smoothstep(.495-wf,.61+wf,wash),lip,macro)*opacity;
if (uOverOn > 0.0) { float l = dot(col, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(col, vec3(l * 0.8 + 0.14), 0.5 * uOverOn); vec4 o = texture2D(uOver, vWorld.xz / uSize); diffuseColor.rgb = mix(diffuseColor.rgb, o.rgb, o.a * uOverOn); }
if (diffuseColor.a < 0.01) discard;
`;

const TANK_V = /* glsl */`
attribute vec2 aFace; varying vec3 vWorld; varying vec3 vN; varying vec2 vFace; uniform float uTime;
void main(){ vec4 p = modelMatrix * vec4(position, 1.0); vWorld = p.xyz; vN = normal; vFace = aFace;
  if (aFace.x < 0.5) p.y += sin(p.x * 2.1 + uTime * 1.1) * 0.012 + cos(p.z * 2.7 - uTime * 0.9) * 0.012;
  gl_Position = projectionMatrix * viewMatrix * p; }
`;
// A second aquarium can lie between the lens and the photographed animal.
// Only its water in front of the subject is cut away. The far background
// still looks through glass into a full tank, in every orbit direction.
const IN_FRONT = /* glsl */`
uniform vec4 uFocus;
bool inFront() {
  return uFocus.w > .5 && (viewMatrix * vec4(vWorld - uFocus.xyz, 0.)).z > 0.;
}
`;
const TANK_F = /* glsl */`
precision highp float;
${GLSL_NOISE}
uniform vec4 uBelow;
varying vec3 vWorld; varying vec3 vN; varying vec2 vFace; uniform float uTime; uniform vec2 uLamp; uniform vec3 uClear; uniform vec3 uMurk; uniform float uDirt; uniform bool uPortrait; uniform float uLevel;
${GLSL_MOOD_PARS}
${IN_FRONT}
uniform vec4 uRaft;
uniform float uColumn;
uniform float uSpread;
uniform float uSurface;
uniform vec2 uBreach;
// When the animal breaks the surface, show a fine moving edge of water
// and ripples travelling away from the length of its back. The depth
// test keeps paws, noses and fins above water in front of the light.
void skim(inout float white, inout vec3 through, inout float glow) {
  vec2 p = vWorld.xz;
  float size = max(.19,length(uRaft.zw));
  vec2 along = uRaft.zw/size;
  vec2 d = (p-uRaft.xy)/size;
  vec2 f = vec2(dot(d,along),dot(d,vec2(-along.y,along.x)));
  vec2 n = nzs(p*2.57 + vec2(.093,-.074)*uTime).xy;
  vec2 j = nzs(p*7.7 - vec2(.118,.051)*uTime).zy;
  float bend = dot(n-.5,vec2(.103,.055)) + .022*(j.x-.5);
  float dist = length(vec2(max(0.,abs(f.x)-.225),abs(f.y)-uSpread/size)) + bend;
  float near = 1.-smoothstep(.19,.94,dist);
  float edge = 1.-smoothstep(.012,.061,abs(dist-.134));
  float v = dist*43. - 3.35*uTime + bend*13. + j.x*.73;
  float rip = sin(v)+.2*sin(v*1.91+4.*n.y);
  float shadow = (1.-smoothstep(.0,.24,dist))*.116;
  float crest = smoothstep(.35,.94,rip)*.214 + smoothstep(.81,1.07,rip)*.294;
  float gleam = smoothstep(.63,1.23,n.y+j.y);
  float lace = smoothstep(.7,1.27, j.x + nz0(p*22.+.13*uTime).z);
  float shine = smoothstep(.64,1.,sin(112.*dist - 4.19*uTime + n.x*4. + j.y*1.7));
  float sky = .098*smoothstep(.47,.99,n.x+.31*j.y) + .057*gleam;
  float fade = uSurface*(1.-.68*uDirt);
  float sparkle = (edge*.44 + crest)*(.26+.48*gleam+.38*lace) + shine*lace*.159;
  white = min(.83,white + fade*(sky*.89 + near*sparkle));
  through *= vec3(1.) + fade*(vec3(-.152,-.045,-.026) + near*.094*rip - shadow);
  glow += fade*.072;
  if (uBreach.y > .0) {
    // The departing flukes leave a broken oval of white water astern.
    // On re-entry the flank drives a second, wider sheet out in front.
    float t = uBreach.x;
    float splash = uBreach.y*(1.-.48*uDirt);
    float behind = length(vec2((f.x+.088+.299*t)*.78,f.y)) + bend;
    float ahead = length(vec2((f.x-.135)*.63,f.y)) + bend;
    float impact = smoothstep(.74,1.,t);
    float trail = behind - (.084+.37*t);
    float bow = ahead - (.105+.5*max(.0,t-.83));
    float foam = (1.-smoothstep(.017,.124,abs(trail)))*(.93-.47*t)
      + (1.-smoothstep(.026,.157,abs(bow)))*impact;
    float churn = (1.-smoothstep(.03,.33,behind))*(1.-.61*t)
      + (1.-smoothstep(.05,.34,ahead))*impact;
    float peak = smoothstep(.55,1.,cos(trail*65.))*(1.-smoothstep(.04,.38,abs(trail)));
    float surf = foam*(.23+.64*lace+.25*gleam)+churn*lace*.63+peak*(.15+.31*shine);
    white = min(.83,white+splash*(.024+.044*gleam+.78*surf));
    through *= vec3(1.)-vec3(.19,.09,.048)*splash;
    glow += splash*(.058+.032*gleam);
  }
}
// Blended as light through coloured glass: what lies behind is multiplied by "through", and "glow" of the same colour is added.
void main(){
  if (uBelow.w>=0. || (!uPortrait && inFront())) discard;
  vec3 through = mix(uClear, uMurk, uDirt); float glow = mix(0.065, 0.62, uDirt), white = 0.0;
  // In the wildlife camera, look through the near pane at the subject.
  // Preserve salinity and dirty water, but keep the bright rim and
  // reflected window frames from running across the animal's face.
  if (uPortrait) {
    // Project the entry point and the focal plane back to the moving
    // surface along the sun direction. Rays meet on adjacent glass faces
    // and move in world coordinates when the photographer circles the tank.
    vec3 eye = vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
    float path = clamp(dot(eye,vWorld-uFocus.xyz),0.,4.);
    vec2 nearSun = vWorld.xz + uLamp*.57*(uLevel-vWorld.y);
    vec2 farSun = nearSun - (eye.xz - uLamp*.57*eye.y)*path;
    vec2 drift = vec2(.051,.033)*uTime;
    float beam = 0.;
    for (int i=0; i<4; i++) {
      vec2 q = mix(nearSun,farSun,(float(i)+.5)*.25);
      float wave = nz0(q*1.36+drift).b*.75 + nz0(q*3.7-drift).r*.25;
      beam += smoothstep(.46,.77,wave)*.25;
    }
    float depth = smoothstep(.0,uColumn,uLevel-vWorld.y+eye.y*path);
    through *= mix(vec3(1.07,1.04,1.026),vec3(.94,.981,1.034),depth);
    glow += (.077*beam-.028)*min(1.,path)*(1.-uDirt);
    white = .128*beam*min(1.,path)*(1.-uDirt);
    if (vFace.x < .5 && uSurface > .0) skim(white,through,glow);
  } else if (vFace.x < 0.5) {
    vec2 p = vWorld.xz, r = vec2(p.x * 0.8 + p.y * 0.8, (p.x - p.y) * 2.1);
    float swell = nz0(p * 0.75 + vec2(uTime * 0.11, uTime * 0.07)).x * 0.6 + nz0(p * 1.9 - vec2(uTime * 0.1, 0.0)).y * 0.4 - 0.58, sf = max(fwidth(swell), 0.003);
    float gl = nz0(r + vec2(uTime * 0.13, sin(uTime * 0.3) * 0.2)).z * 0.6 + nz0(r * 2.1 - vec2(uTime * 0.17, 0.0)).y * 0.4 - 0.69, gf = max(fwidth(gl), 0.004);
    // At portrait distances trade hard glints for a broad reflection.
    float nearView = 1. - smoothstep(.004,.017,fwidth(p.x));
    // Sky streaks follow the two crossing wave trains, with a bright
    // meniscus just inside the rail. Filter high frequencies on zoom out.
    float wave = gl*7.5 + r.x*5.1 + r.y*14. + 5.3*swell + uTime*.7;
    float a = sin(wave), b = sin(r.y*36. - 2.2*r.x + gl*13. - uTime*1.26);
    float fine = 1.-smoothstep(.009,.038,fwidth(p.x));
    float broken = smoothstep(.31,.96,a + b*.42) * smoothstep(-.08,.22,gl);
    float ribbon = smoothstep(.76,1.,a) * smoothstep(.5,.98,b);
    float border = 1.-smoothstep(.04,.34,vFace.y);
    white = (.05*smoothstep(-sf-.15,sf+.075,swell) + .105*smoothstep(-gf-.02,gf+.067,gl)
           + fine*(.265*broken+.19*ribbon))*(1.-.39*nearView);
    white = max(white,.41*(1.-smoothstep(.012,.048+fwidth(vFace.y),vFace.y)));
    through *= mix(vec3(1.),vec3(.72,.82,.86),border);
    through *= vec3(.95,1.015,1.012)+vec3(.07,.06,.05)*swell;
    glow += (.024+.036*swell)*(1.-uDirt);
  } else {
    float lit = clamp(dot(normalize(vN.xz + 1e-5), uLamp), -1.0, 1.0), y = vFace.y;             // y: 0 at the surface, 1 on the floor
    through *= mix(vec3(1.05), vec3(0.72, 0.86, 0.92), y) * mix(0.92, 1.04, lit * 0.5 + 0.5);
    float along = dot(vWorld.xz, vec2(vN.z, -vN.x)), shaft = nz0(vec2(along * 1.1 + y * 0.8 + uTime * 0.05, 3.0)).x;
    float sweep = fract(along*.33 + y*.48 + .015*shaft);
    float pane = smoothstep(.25,.28,sweep)*(1.-smoothstep(.36,.42,sweep))
               + .66*smoothstep(.17,.183,sweep)*(1.-smoothstep(.196,.21,sweep));
    white = (.074*smoothstep(.51,.71,shaft) + .087*pane) * (1.0 - .73*y) * (1.0 - uDirt);
    through *= mix(vec3(1.),vec3(.81,.91,.96),smoothstep(.76,1.,y));
    white = max(white,.45*(1.-smoothstep(.008,.018+fwidth(y),y)));
  }
  ${GLSL_TANK_MOOD}
  gl_FragColor = vec4(mix(through, vec3(0.86, 0.95, 0.94) * mix(1.0, 0.8, uDirt), white), mix(glow, 0.72, white));
}
`;
// Raw screen values, not paint: these multiply the finished picture.
const raw = (r: number, g: number, b: number) => new THREE.Vector3(r, g, b);
/** The far walls seen from inside: deep water, so the tank reads as a full volume and not as an empty frame. */
const FAR_F = /* glsl */`
precision highp float; varying vec3 vWorld; varying vec3 vN; varying vec2 vFace; uniform vec3 uClear; uniform vec3 uMurk; uniform float uDirt; uniform vec4 uAir, uAirAt;
${IN_FRONT}
${GLSL_NOISE}
uniform vec4 uBelow;
uniform float uDusk,uTime;
void main(){
${UNDER_GLASS}
if (vFace.x < 0.5 || inFront()) discard; vec3 t = mix(uClear, uMurk, uDirt); float y = vFace.y; vec3 c = mix(t * vec3(1.0, 0.98, 0.94), t * t * vec3(0.55, 0.72, 0.78), smoothstep(0.0, 1.0, y)); c = mix(c, vec3(0.80, 0.87, 0.88), uAir.a * 0.6 * clamp(dot(vWorld.xz, uAirAt.xy) - uAirAt.z, 0.0, 1.0)); c *= mix(vec3(1.0), vec3(0.26, 0.34, 0.46), min(1.0, uDusk * 2.2));      // night falls on the far wall too
gl_FragColor = vec4(c, mix(0.58, 0.9, max(y * 0.7, uDirt))); }
`;
const aquariumLights=new Map(TANK_LIGHTS.map(key=>[key,raw(...FILTERS[key].light)]));
const TWILIGHT=raw(.295,.493,.694);
const CLEAR = { salt: raw(0.68, 0.878, 0.959), fresh: raw(0.72, 0.89, 0.866) }, MURK = raw(0.41, 0.44, 0.2);

type Coat = [front: THREE.ShaderMaterial, back: THREE.ShaderMaterial];
export interface Tank { column:number; key: string; id: number; level: number; tiles: Set<number>; minX: number; minY: number; maxX: number; maxY: number; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; far: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> }

export class Water {
  readonly reflections = new Reflections();
  readonly wakes = new PondWakes();
  readonly tanks: Tank[] = []; private readonly shelf: Coat[] = []; private wet: Uint8Array | null = null;
  private plankton?: Plankton;
  private readonly focus = new THREE.Vector4(0,0,0,0);
  private readonly dive={uDip:{value:new THREE.Vector4(0,0,0,0)},uDepth:{value:0}};
  private pond: THREE.Mesh | null = null;
  private readonly material: THREE.MeshLambertMaterial;
  private pools?: PoolSheet;
  private simple?:THREE.MeshLambertMaterial;
  constructor(private scene: THREE.Object3D, private shade: Shade, private ground: Ground) {
    this.material = patch(new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false }), shade, {
      key: 'pond', uniforms: { ...this.dive, ...ground.u, ...this.reflections.u, ...this.wakes.u }, finish: GLASSY,
      fragmentPars: `${GLSL_BOW_PARS}uniform vec4 uDip; uniform float uDepth; uniform sampler2D uLake; uniform mat4 uThrough; uniform vec4 uPonds[${MAX_LEVEL+1}]; uniform vec2 uCorners[${MAX_LEVEL+1}]; uniform vec3 uGlide; uniform float uRain;\n${GLSL_RINGS}${GLSL_TILES}${GLSL_WILDS}\nuniform vec3 uTerA[${TERRAIN_IDS.length}]; uniform vec3 uTerB[${TERRAIN_IDS.length}]; uniform sampler2D uOver; uniform float uOverOn;`, color: POND, light: 'if (uOverOn > 0.0) asDrawn = 0.6 * uOverOn;',
    });
  }
  overview(on:boolean){
    if(!this.pond)return;
    if (!on) { this.pond.material=this.material; return; }
    const tiles=this.ground.u.uTiles.value!;
    const sheet=this.pools??=new PoolSheet(tiles.image.width,tiles.image.height);
    sheet.sync(tiles,this.shade);
    this.pond.material=this.simple??=patch(new THREE.MeshLambertMaterial({transparent:true,depthWrite:false}),this.shade,{
      key:'pond-distant',uniforms:{...this.ground.u,uPools:{value:sheet.map}},fragmentPars:POOLS,color:OVERVIEW,
    });
  }
  /** Lay the pond sheet over every tile that has water in or beside it. */
  buildPonds(touched: number[] | null = null): void {
    const r = this.ground.relief, w = r.world, pos: number[] = [], was = this.wet;
    if (touched && was && !touched.some(i => was[i] || nearWater(r, i % w.w, (i / w.w) | 0))) return;
    this.reflections.clearTiles();
    const wet = this.wet = new Uint8Array(w.w * w.h);
    for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) {
      if (!nearWater(r, x, y)) continue;
      wet[y * w.w + x] = 1; if (r.tank[y * w.w + x]) continue;
      if (WATER_ID[w.terrain[y * w.w + x]]) this.reflections.tiles.push({ x: x+.5, y: groundY(w, x+.5, y+.5) - WATER_DROP, z: y+.5 });
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const x0 = x + i / 2, y0 = y + j / 2, x1 = x0 + 0.5, y1 = y0 + 0.5, a = groundY(w, x0, y0) - WATER_DROP, b = groundY(w, x1, y0) - WATER_DROP, c = groundY(w, x0, y1) - WATER_DROP, d = groundY(w, x1, y1) - WATER_DROP;
        pos.push(x0, a, y0, x0, c, y1, x1, d, y1, x0, a, y0, x1, d, y1, x1, b, y0);
      }
    }
    if (!pos.length) { if (this.pond) { this.scene.remove(this.pond); this.pond.geometry.dispose(); this.pond = null; } return; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeBoundingSphere();
    // Water is lit as lying level, also where the land under it slopes: lit face by face, a pond on a hillside shows the squares it is laid in.
    const up = new Float32Array(pos.length); for (let i = 1; i < up.length; i += 3) up[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
    if (this.pond) { this.pond.geometry.dispose(); this.pond.geometry = g; }
    else { this.pond = new THREE.Mesh(g, this.material); this.pond.renderOrder = ORDER.pond; this.pond.receiveShadow = true; this.scene.add(this.pond); }
  }
  /** Rebuild tanks whose floor plan or ground has changed. Materials go back on a shelf, not in the bin: a tank's shader is slow to compile. */
  buildTanks(sim: Sim): void {
    const w = sim.state.world, lines = this.ground.relief.flow?.fences, kept = new Map(this.tanks.map(t => [t.key, t])); this.tanks.length = 0;
    for (const e of sim.state.exhibits) {
      if (!e.tank || !e.tiles.length) continue;
      // A neighbouring junction can pin a post without changing which tiles hold water.
      const rim = lines?.moved.length ? e.tiles.filter(i => lines.near[i]).map(i => {
        const x = i % w.w, y = Math.floor(i / w.w);
        return [lines.at(x, y), lines.at(x + 1, y), lines.at(x, y + 1), lines.at(x + 1, y + 1)];
      }).join() : '';
      const column=tankDepth(e);
      const key = `${e.id}:${column}:${rim}:${e.tiles.map(i => { const v = i + ((i / w.w) | 0); return `${i}.${w.heights[v]}${w.heights[v + 1]}${w.heights[v + w.w + 1]}${w.heights[v + w.w + 2]}`; }).join()}`, same = kept.get(key);
      if (same) { this.tanks.push(same); kept.delete(key); continue; }
      const tiles = new Set(e.tiles), pos: number[] = [], nor: number[] = [], face: number[] = [];
      let low = Infinity, minX = Infinity, minY = Infinity, maxX = -1, maxY = -1;
      for (const i of tiles) { const x = i % w.w, y = (i / w.w) | 0; minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x + 1); maxY = Math.max(maxY, y + 1); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) low = Math.min(low, groundY(w, x + a, y + b)); }
      const level = low + column, cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, has = (x: number, y: number) => x >= 0 && y >= 0 && x < w.w && y < w.h && tiles.has(y * w.w + x), G = 0.035;
      const put = (x: number, y: number, z: number, n: number[], f0: number, f1: number) => { if (lines) [x, z] = lines.at(x, z); pos.push(x - cx, y - level, z - cy); nor.push(...n); face.push(f0, f1); };
      for (const i of tiles) {
        const x = i % w.w, y = (i / w.w) | 0, W = has(x - 1, y), E = has(x + 1, y), N = has(x, y - 1), S = has(x, y + 1);
        const edge = (px: number, py: number) => { let d = 9; if (!W) d = Math.min(d, px - x); if (!E) d = Math.min(d, x + 1 - px); if (!N) d = Math.min(d, py - y); if (!S) d = Math.min(d, y + 1 - py); return Math.max(0, d - G); };
        const xs = [W ? x : x + G, x + 0.12, x + 0.5, x + 0.88, E ? x + 1 : x + 1 - G], ys = [N ? y : y + G, y + 0.12, y + 0.5, y + 0.88, S ? y + 1 : y + 1 - G];
        for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) { const v = (a: number, b: number) => put(xs[a], level, ys[b], [0, 1, 0], 0, edge(xs[a], ys[b])); v(k, j); v(k, j + 1); v(k + 1, j + 1); v(k, j); v(k + 1, j + 1); v(k + 1, j); }
        const wall = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number) => {
          if (lines?.near[i]) {
            const [x0, y0] = lines.at(ax, ay), [x1, y1] = lines.at(bx, by), l = Math.hypot(x1 - x0, y1 - y0);
            nx = (y0 - y1) / l; ny = (x1 - x0) / l;
          }
          for (let q = 0; q < 2; q++) {
            const x0 = ax + (bx - ax) * q / 2, y0 = ay + (by - ay) * q / 2, x1 = ax + (bx - ax) * (q + 1) / 2, y1 = ay + (by - ay) * (q + 1) / 2, h0 = groundY(w, x0, y0), h1 = groundY(w, x1, y1), n = [nx, 0, ny], d0 = (level - h0) / column, d1 = (level - h1) / column;
            put(x0, level, y0, n, 1, 0); put(x0, h0, y0, n, 1, d0); put(x1, h1, y1, n, 1, d1); put(x0, level, y0, n, 1, 0); put(x1, h1, y1, n, 1, d1); put(x1, level, y1, n, 1, 0);
          }
        };
        if (!W) wall(xs[0], ys[0], xs[0], ys[4], -1, 0); if (!S) wall(xs[0], ys[4], xs[4], ys[4], 0, 1); if (!E) wall(xs[4], ys[4], xs[4], ys[0], 1, 0); if (!N) wall(xs[4], ys[0], xs[0], ys[0], 0, -1);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 2)); g.computeBoundingSphere();
      const [front, back] = this.shelf.pop() ?? this.coat(), mesh = new THREE.Mesh(g, front), far = new THREE.Mesh(g, back);
      mesh.position.set(cx, level, cy); far.position.copy(mesh.position); mesh.renderOrder = ORDER.tank; far.renderOrder = ORDER.tank - 0.5; this.scene.add(far, mesh);
      this.tanks.push({ column, key, id: e.id, level, tiles, minX, minY, maxX, maxY, mesh, far });
    }
    for (const t of kept.values()) this.drain(t);
    this.tint(sim);
  }
  /** Water quality and salinity drift slowly; read them every frame, they cost nothing. */
  tint(sim: Sim, portraitTank = 0, sight?: PortraitSight): void {
    if (sight) this.focus.set(sight.x, sight.base + .5 * sight.height, sight.z, 1);
    else this.focus.w = 0;
    const d=sight?.dive;
    this.dive.uDepth.value=d?.depth??0;
    if(d)this.dive.uDip.value.set(d.x,d.y,d.z,d.span);
    let featured: Tank | undefined;
    for (const t of this.tanks) {
      const e = sim.d.byId.exhibit(t.id);
      if (!e) continue;
      const u = t.mesh.material.uniforms, q = 1 - e.waterQuality/100;
      u.uDirt.value = Math.min(1,Math.max(0,q*1.15-.08));
      const residents=sim.d.animalsIn(e.id);
      const deep=residents.length?residents.some(a=>a.species==='anglerfish'):e.intended==='anglerfish';
      u.uClear.value = e.tankLight?aquariumLights.get(e.tankLight):deep?TWILIGHT:CLEAR[e.salinity];
      u.uPortrait.value = t.id === portraitTank;
      u.uColumn.value=t.column;
      u.uLevel.value = t.level;
      if(t.id === portraitTank) {
        featured = t;
        const a=sight?.swimmer;
        u.uSpread.value=a?.spread??0;
        u.uBreach.value.set(a?.wake?.phase??0,a?.wake?.strength??0);
        u.uSurface.value=a?Math.max(a.wake?.strength??0,1-THREE.MathUtils.smoothstep(Math.abs(t.level-a.up)/a.length,.08,.34)):0;
        if(a) u.uRaft.value.set(a.x,a.z,a.length*Math.cos(a.heading),a.length*Math.sin(a.heading));
      }
    }
    if(featured) this.plankton ??= new Plankton(this.scene, this.shade.u.uTime, ORDER.tank-.25);
    this.plankton?.visit(featured,sim.state.world.w);
  }
  private coat(): Coat {
    const front = new THREE.ShaderMaterial({ vertexShader: TANK_V, fragmentShader: TANK_F, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...this.shade.mood, uBelow:this.shade.u.uBelow, uTime: this.shade.u.uTime, uNoise: this.shade.u.uNoise, uLamp: this.shade.u.uLamp, uClear: { value: CLEAR.salt }, uMurk: { value: MURK }, uDirt: { value: 0 }, uPortrait: { value: false }, uRaft: { value: new THREE.Vector4() }, uSpread: { value: 0 }, uSurface: { value: 0 }, uBreach: { value: new THREE.Vector2() }, uLevel: { value: 0 }, uColumn:{value:0}, uFocus: { value: this.focus } } });
    return [front, new THREE.ShaderMaterial({ vertexShader: TANK_V, fragmentShader: FAR_F, transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: front.uniforms })];
  }
  private drain(t: Tank): void { this.scene.remove(t.mesh, t.far); t.mesh.geometry.dispose(); this.shelf.push([t.mesh.material, t.far.material]); }
  dispose(): void { this.reflections.dispose(); this.plankton?.dispose(); for (const t of this.tanks) this.drain(t); this.tanks.length = 0; for (const c of this.shelf) for (const m of c) m.dispose(); this.shelf.length = 0; if (this.pond) { this.scene.remove(this.pond); this.pond.geometry.dispose(); } this.material.dispose(); this.simple?.dispose(); this.pools?.map.dispose(); }
}
