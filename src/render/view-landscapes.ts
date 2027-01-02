// The same irregular cells form ice plates, cracks and beds of intertidal
// rock. The first two components are radius and distance to a seam. The
// third stays constant across a cell, giving every plate its own colour.
import { TERRAIN_IDS } from '../content/ids.ts';

export const GLSL_WILDS = /* glsl */ `
vec3 plates(vec2 p) {
  vec2 q = floor(p), f = fract(p);
  float a = 5., b = 5., seed = 0.;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    vec2 cell = vec2(float(i),float(j));
    vec2 centre = cell + .17 + .66 * vec2(hash1(q+cell),hash1(q+cell+37.));
    float d = dot(centre-f,centre-f);
    if (d < a) { b = a; a = d; seed = hash1(q+cell+64.); }
    else b = min(b,d);
  }
  return vec3(sqrt(a),sqrt(b)-sqrt(a),seed);
}
`;

// Sand gives way to peat, slick basalt or the pale silt of a glacier.
export const GLSL_BANK = /* glsl */ `
vec3 bank(int id, float wet, float value) {
  vec3 dry = vec3(.56,.405,.219), mud = vec3(.263,.185,.081);
  if (id == ${TERRAIN_IDS.indexOf('swamp')} || id == ${TERRAIN_IDS.indexOf('reed_channel')}) {
    dry = id == ${TERRAIN_IDS.indexOf('swamp')} ? vec3(.23,.237,.09) : vec3(.46,.4,.14);
    mud = vec3(.09,.062,.032);
  } else if (id == ${TERRAIN_IDS.indexOf('jade_stream')}) {
    dry=vec3(.485,.469,.328);
    mud=vec3(.119,.238,.174);
  } else if (id == ${TERRAIN_IDS.indexOf('oxbow')}) {
    dry=vec3(.37,.323,.127);
    mud=vec3(.102,.074,.035);
  } else if (id == ${TERRAIN_IDS.indexOf('eelgrass_bay')}) {
    dry=vec3(.684,.578,.419);
    mud=vec3(.241,.251,.176);
  } else if (id == ${TERRAIN_IDS.indexOf('salt_shelf')}) {
    dry = vec3(.728,.582,.364);
    mud = vec3(.433,.349,.21);
  } else if (id == ${TERRAIN_IDS.indexOf('tide_pool')}) {
    dry = vec3(.26,.235,.19);
    mud = vec3(.052,.071,.077);
  } else if (id == ${TERRAIN_IDS.indexOf('meltwater')} || id == ${TERRAIN_IDS.indexOf('pack_ice')}) {
    dry = vec3(.89,.95,.98);
    mud = id == ${TERRAIN_IDS.indexOf('pack_ice')} ? vec3(.27,.62,.78) : vec3(.27,.34,.35);
  }
  return mix(dry,mud,smoothstep(.29,.51,wet+.21*(value-.5)))*(.37+1.23*value);
}

vec3 wildSoil(vec3 g, int id, vec2 p, vec4 lo, vec4 mid, vec4 s, vec4 season, float footprint) {
  float patchiness = mid.y*.49+lo.x*.34+s.g*.17;
  if (id == ${TERRAIN_IDS.indexOf('hummocks')} || id == ${TERRAIN_IDS.indexOf('marsh')}) {
    float bog = smoothstep(.54,.64,patchiness+.12*(s.r-.5));
    float pool = smoothstep(.635,.69,patchiness+.065*(s.b-.5));
    vec3 glimmer = vec3(.058,.11,.116)+.07*smoothstep(.42,.68,nz(p*vec2(7.,31.)+.77*mid.zy).y);
    g = mix(g,mix(vec3(.109,.058,.021)*(.48+s.r),glimmer,pool),bog*.91);
    if (id == ${TERRAIN_IDS.indexOf('hummocks')}) g += vec3(.034,.1,.011)*s.a;
  } else if (id == ${TERRAIN_IDS.indexOf('flood_meadow')} || id == ${TERRAIN_IDS.indexOf('peat_bank')}) {
    float turf=id==${TERRAIN_IDS.indexOf('flood_meadow')}?1.:0.;
    float tuft=smoothstep(.375,.57,patchiness+.16*(s.b-.5));
    float wet=smoothstep(.521,.71,.47*mid.w+.29*lo.b+.24*s.r);
    g*=mix(vec3(.76,.71,.624),vec3(1.08,1.19,1.026),tuft);
    g=mix(g,vec3(.078,.132,.083)*(.5+.64*s.r),wet*(1.-.671*turf));
    g=mix(g,vec3(.226,.311,.078)*(.57+.58*s.b),.66*tuft*s.a);
  } else if (id == ${TERRAIN_IDS.indexOf('alder_litter')}) {
    float leaf=smoothstep(.526,.735,s.a+.193*(mid.a-.5));
    vec3 green=vec3(.14,.217,.046)*(.67+.71*s.r);
    g=mix(g,green,smoothstep(.54,.71,patchiness)*.82);
    g=mix(g,mix(vec3(.449,.201,.034),green,mid.z),leaf*.827);
  } else if (id == ${TERRAIN_IDS.indexOf('coastal_turf')}) {
    float wind=nz(vec2(p.x*2.2,p.y*6.2+p.x*.37)+mid.yz*1.15).a;
    g*=mix(vec3(.644,.883,.878),vec3(1.212,1.09,.951),smoothstep(.29,.723,.61*patchiness+.39*wind));
    g+=vec3(.11,.064,.105)*s.a*smoothstep(.58,.71,mid.z);
  } else if (id == ${TERRAIN_IDS.indexOf('basalt_shore')}) {
    vec3 rock=plates(p*vec2(2.84,2.4)+mid.xz*.72+nz(p*9.2).xy*.154);
    float top=smoothstep(.02,.17+footprint*2.,rock.y+.09*(s.r-.5));
    g*=mix(.52,1.02,top)*(.71+.58*rock.z);
    g=mix(g,vec3(.234,.282,.092)*(.58+.46*s.r),smoothstep(.54,.719,patchiness)*top*.68);
    g+=vec3(.272,.242,.143)*s.a*smoothstep(.39,.67,mid.x);
  } else if (id == ${TERRAIN_IDS.indexOf('oyster_sand')}) {
    // Broken cups of shell in the wet sand, clustered along a wrack line.
    vec3 shell=plates(p*vec2(13.,17.)+mid.xz*2.4);
    float fade=1.-smoothstep(.008,.035,footprint);
    float wrack=smoothstep(.34,.66,.34*mid.z+.48*lo.x+.18*s.b);
    float rim=smoothstep(.156,.34,shell.x)+.18*sin(45.*shell.x);
    vec3 pearl=mix(vec3(.312,.211,.148),vec3(.87,.824,.724),clamp(.36*rim+.93*shell.z,0.,1.));
    float cups=(1.-smoothstep(.21,.277,shell.x))*smoothstep(.54,.69,shell.z);
    g=mix(g,pearl,fade*cups*wrack);
    g+=vec3(.106,.109,.112)*s.a*wrack;
  } else if (id == ${TERRAIN_IDS.indexOf('tundra')} || id == ${TERRAIN_IDS.indexOf('lichen_rock')}) {
    float fleck = nz(p*6.2).w;
    float stain = smoothstep(.42,.61,.4*patchiness+.24*fleck+.36*mid.z);
    vec3 moss = mix(vec3(.27,.34,.072),vec3(.61,.64,.397),smoothstep(.55,.72,mid.y));
    if (id == ${TERRAIN_IDS.indexOf('tundra')}) {
      g = mix(g,vec3(.41,.07,.044)*(.46+s.r),smoothstep(.56,.79,.7*mid.w+.3*lo.w));
      g = mix(g,moss*(.42+s.r),stain*.76);
    } else {
      float edge = smoothstep(.28,.55,stain+.18*(s.r-.5));
      vec3 lichen = mix(vec3(.64,.32,.052),moss,smoothstep(.34,.46,mid.y));
      g = mix(g,lichen*(.49+s.r),edge*.72);
    }
  } else if (id == ${TERRAIN_IDS.indexOf('tidal_rock')}) {
    vec3 rock = plates(p*vec2(3.6,5.1)+mid.zw*1.4+.46*nz(p*7.).xy+.15*nz(p*21.).zw);
    float shelf = smoothstep(.022,.21,rock.y+.31*(s.r-.49));
    g *= (.6+.43*shelf)*(.69+rock.z*.77);
    g = mix(g,vec3(.13,.205,.028)*(.45+s.r),smoothstep(.62,.75,patchiness)*shelf);
    g = mix(g,vec3(.86,.74,.62),s.a*smoothstep(.5,.74,mid.w)*.76);
  } else if (id == ${TERRAIN_IDS.indexOf('blue_ice')}) {
    // Stretch the fractures across the flow. A narrow white lip catches
    // light on one edge of each dark seam, bluer and deeper down its core.
    vec2 flow = mat2(.88,.48,-.48,.88)*p;
    float tilt = mid.z*.38+lo.y*1.5;
    vec4 rift = nz(p*3.);
    vec3 face = plates(flow*vec2(2.45,.69)+vec2(tilt,mid.x)+.12*rift.xy+.046*nz(p*10.).zw);
    float broken = smoothstep(.33,.8,.52*mid.x+.25*lo.y+.23*rift.w);
    float width = .046+.22*broken;
    float edge = smoothstep(.005,width,face.y);
    vec3 slip = mix(vec3(.027,.17,.325),vec3(.105,.595,.83),edge);
    g = mix(g,vec3(.84,.96,1.),smoothstep(.43,.64,mid.w*.54+lo.y*.46)*.62);
    g *= .74+face.z*.19+.13*rift.g+.064*nz(p*15.).z+.03*sin((flow.y+tilt)*35.+rift.x*3.);
    g = mix(mix(g,slip,.17+.82*broken),g,smoothstep(.006,width,face.y));
    g += vec3(.19,.17,.15)*(1.-smoothstep(.0,.045,abs(face.y-width)))*face.z;
    float drift = smoothstep(.41,.7,.51*mid.z + .24*rift.x + .25*s.g);
    g = mix(g,vec3(.93,.98,1.)*(.7+.49*s.r),drift*.79);
  } else if (id == ${TERRAIN_IDS.indexOf('moraine')}) {
    float powder = smoothstep(.56,.69,.46*mid.w+.34*lo.y+.2*s.g);
    g = mix(g,vec3(.76,.89,.94)*(.66+.57*s.r),powder);
  } else if (id == ${TERRAIN_IDS.indexOf('feather_moss')} || id == ${TERRAIN_IDS.indexOf('bilberry_heath')}) {
    // Moss forms cushions in the shade. Bilberry spreads over the dry
    // ridges and turns claret as the days shorten.
    float cushion = smoothstep(.32,.67,.36*lo.r+.42*mid.b+.22*s.a);
    float light = .43+.82*s.r+.24*s.b;
    vec3 mat = mix(vec3(.071,.132,.061),vec3(.301,.405,.083),cushion)*light;
    if (id == ${TERRAIN_IDS.indexOf('feather_moss')}) {
      g = mix(g,mat,.62);
      g = mix(g,vec3(.255,.176,.065)*light,.41*smoothstep(.55,.75,patchiness));
    } else {
      vec3 shrub = mix(vec3(.089,.211,.06),vec3(.418,.061,.037),season.w);
      g = mix(g,shrub*light,.67*smoothstep(.21,.67,.48*cushion+.52*mid.g));
      g = mix(g,vec3(.281,.158,.182)*light,.42*smoothstep(.55,.71,.73*mid.a+.27*s.r));
    }
  } else if (id == ${TERRAIN_IDS.indexOf('rain_litter')}) {
    float wet = smoothstep(.29,.66,.68*patchiness+.32*mid.z);
    vec3 humus = mix(vec3(.213,.117,.037),vec3(.051,.076,.031),wet);
    g = mix(g,humus*(.4+1.12*s.r),.64);
    g = mix(g,vec3(.176,.273,.048)*(.46+s.r),smoothstep(.52,.78,.73*lo.w+.27*s.b)*.61);
    g += vec3(.22,.093,.012)*s.a*.44;
  } else if (id == ${TERRAIN_IDS.indexOf('laterite')}) {
    // Old rain channels wash the fine red dust out of the deeper cuts.
    float runnel = nz(vec2(p.x*3.6+.82*mid.x,p.y*.84)).r;
    float cut = smoothstep(.53,.74,.67*runnel+.33*patchiness);
    g = mix(g,vec3(.174,.057,.024)*(.45+s.r),.72*cut);
    g *= .88+.28*smoothstep(.33,.68,lo.w);
  } else if (id == ${TERRAIN_IDS.indexOf('petal_lawn')} || id == ${TERRAIN_IDS.indexOf('blue_flower_field')}) {
    bool pink = id == ${TERRAIN_IDS.indexOf('petal_lawn')};
    float spread=smoothstep(.402,.69,.31*lo.b+.404*mid.y+.286*s.w);
    vec3 turf=mix(vec3(.085,.201,.081),vec3(.412,.547,.136),.29*lo.x+.45*mid.r+.26*s.y);
    vec3 petal=pink?vec3(.948,.492,.594):vec3(.178,.449,.907);
    g=mix(turf,g,.21)*(.715+.513*s.x);
    g=mix(g,petal*(.66+.51*s.g),spread*(pink?.251+.19*season.y:.59+.17*season.y));
  } else if (id == ${TERRAIN_IDS.indexOf('maple_drift')} || id == ${TERRAIN_IDS.indexOf('ginkgo_leaves')}) {
    bool red=id == ${TERRAIN_IDS.indexOf('maple_drift')};
    vec3 litter=red?mix(vec3(.18,.019,.03),vec3(.894,.151,.029),s.g):mix(vec3(.26,.098,.016),vec3(.983,.632,.059),s.g);
    float gaps=smoothstep(.507,.695,.22*lo.x+.36*mid.b+.42*s.r);
    g=mix(mix(g,litter,.576),vec3(.08,.132,.045)*(.5+s.g),gaps*.79)*(.65+.62*patchiness);
  } else if (id == ${TERRAIN_IDS.indexOf('raked_gravel')}) {
    // Rake lines flow uninterrupted across plot boundaries. Filter out
    // ridges narrower than a pixel before they can produce moire.
    vec2 q=mat2(.932,.362,-.362,.932)*p;
    vec2 arc=sin(q*1.193+.32*mid.ww);
    float rake=50.*length(arc)+.384*(s.b-.5);
    float ridges=(.179*cos(rake)+.067*sin(2.*rake))*(1.-smoothstep(.015,.096,footprint));
    g=mix(vec3(.801,.724,.571),g,.286)*(.829+.297*s.g+ridges);
  } else if (id == ${TERRAIN_IDS.indexOf('mossy_stone')}) {
    vec3 stone=plates(p*vec2(1.316,1.673)+.115*mid.rg+.036*s.ba);
    float moss=1.-smoothstep(.01,.188+.28*patchiness,stone.y+.34*(s.y-.5));
    float rim=smoothstep(.027,.078+footprint*.67,stone.y);
    g=mix(g,mix(vec3(.134,.176,.169),vec3(.383,.428,.389),stone.b),.66);
    g=mix(g,mix(vec3(.039,.112,.049),vec3(.235,.426,.072),s.b),moss*.91);
    g*=(.679+rim*.348)*(.771+.446*s.g);
  } else if (id == ${TERRAIN_IDS.indexOf('fern_bank')}) {
    float fronds=smoothstep(.365,.645,.22*lo.x+.43*mid.b+.35*s.g);
    vec3 shade=mix(vec3(.053,.134,.064),vec3(.187,.411,.081),fronds);
    g=mix(g,shade,.63)*(.521+.816*s.x);
  } else if (id == ${TERRAIN_IDS.indexOf('oak_litter')}) {
    vec3 leaf = mix(vec3(.229,.093,.022),vec3(.59,.279,.059),s.a);
    g = mix(g,leaf*(.54+s.r),.42+.12*season.w);
    g *= .72+.34*smoothstep(.3,.67,.46*mid.y+.54*lo.b);
    g = mix(g,vec3(.147,.189,.063)*(.54+s.r),smoothstep(.59,.75,.4*s.g+.6*mid.r)*.8);
  } else if (id == ${TERRAIN_IDS.indexOf('bluebell_wood')}) {
    float spread = smoothstep(.43,.64,.38*mid.r+.32*lo.g+.3*s.r);
    vec3 blue = mix(vec3(.112,.109,.387),vec3(.293,.264,.575),s.b);
    g = mix(g,blue*(.55+s.r),.48*spread*(season.y+.24*season.z));
  } else if (id == ${TERRAIN_IDS.indexOf('redwood_duff')}) {
    // Damp rust-coloured needles collect in hollows. Drier strips of
    // bark pick out the edge where the moss gives way to bare soil.
    float damp = smoothstep(.33,.69,.67*lo.z+.33*mid.g);
    float bark = smoothstep(.56,.705,.62*s.r+.38*mid.b);
    g *= mix(vec3(1.05,.87,.83),vec3(.709,.829,.681),damp) * (.98+.31*bark);
  } else if (id == ${TERRAIN_IDS.indexOf('sorrel_bed')}) {
    float light = smoothstep(.376,.641,lo.x*.45+mid.y*.4+s.b*.15);
    g *= mix(vec3(.624,.802,.756),vec3(1.269,1.146,.844),light);
  } else if (id == ${TERRAIN_IDS.indexOf('granite')}) {
    // A broad joint runs through pale feldspar and darker biotite grains.
    vec3 blocks=plates(mat2(.751,.656,-.656,.751)*p*vec2(.574,1.091)+lo.ba*.279+mid.rg*.093);
    float seam=1.-smoothstep(.009,.062+footprint*.32,blocks.y);
    float mineral=(smoothstep(.73,.841,s.g)-.913*(1.-smoothstep(.106,.29,s.g)))*(1.-smoothstep(.008,.043,footprint));
    g *= mix(vec3(.816,.862,.931),vec3(1.17,1.083,1.064),blocks.z)*(.966+.325*mineral-.177*seam);
    g = mix(g,g*vec3(.76,.973,.62),.63*smoothstep(.586,.719,patchiness));
  } else if (id == ${TERRAIN_IDS.indexOf('steppe')}) {
    // Wind bends the tufts in long sweeps with gaps of exposed earth.
    float turf=smoothstep(.33,.66,.42*lo.b+.39*mid.a+.19*s.g);
    g *= mix(vec3(.74,.66,.57),vec3(1.11,1.08,.91),turf);
    g += vec3(.077,.061,.031)*smoothstep(.47,.72,.57*mid.r+.43*s.b);
  } else if (id == ${TERRAIN_IDS.indexOf('lenga_floor')}) {
    vec3 beech=mix(vec3(.19,.062,.027),vec3(.56,.178,.046),s.b);
    g = mix(g,beech*(.51+s.r),.27+.29*season.w);
    g = mix(g,vec3(.116,.18,.055)*(.55+s.r),smoothstep(.43,.69,.41*s.g+.59*mid.r)*.66);
  } else if (id == ${TERRAIN_IDS.indexOf('alpine_meadow')}) {
    float exposed=smoothstep(.419,.702,.66*lo.r+.25*mid.a+.09*s.r);
    g *= mix(vec3(.723,.909,.798),vec3(1.239,1.031,.896),exposed);
  } else if (id == ${TERRAIN_IDS.indexOf('wind_sand')}) {
    // Continuous wind ripples with a short slip face. Fade their
    // harmonics before the ridges become smaller than a screen pixel.
    vec2 wind = mat2(.898,.44,-.44,.898)*p;
    float phase = wind.y*43. + 3.6*mid.y + 9.3*lo.b + .9*sin(wind.x*3.5+mid.r*3.);
    float ridge = .076*sin(phase) - .031*sin(phase*2.+.9)*(1.-smoothstep(.01,.033,footprint));
    float lee = smoothstep(.26,.69,.67*lo.g+.33*mid.w);
    g *= mix(vec3(.89,.718,.665),vec3(1.08,1.104,1.06),lee)
      * (1.+ridge*(1.-smoothstep(.018,.061,footprint)));
  } else if (id == ${TERRAIN_IDS.indexOf('desert_pavement')}) {
    // Alluvial fans of tiny stones, with a warmer apricot sand in the gaps.
    vec3 stone = plates(p*vec2(8.73,10.5)+mid.ba*1.1);
    float rock = (1.-smoothstep(.02,.188,stone.y))*.38+smoothstep(.56,.734,stone.x)*.6;
    float fan = smoothstep(.276,.57,patchiness);
    vec3 patina = mix(vec3(.101,.069,.061),vec3(.41,.268,.159),stone.z);
    g = mix(g,patina*(.43+s.r),(.7-.53*rock)*fan*(1.-smoothstep(.024,.08,footprint)));
  } else if (id == ${TERRAIN_IDS.indexOf('wallow')}) {
    // Bright puddles broken up by little raised islands of drier earth.
    vec4 puddle=nz(p*2.38+mid.rg*.28);
    float basin=.41*puddle.r+.31*mid.y+.17*lo.z+.11*s.x;
    float soak = 1.-smoothstep(.43,.61,basin);
    g *= 1.15-.57*soak;
    vec3 sky = mix(vec3(.15,.086,.044),vec3(.29,.282,.229),mid.x);
    float rim=1.-smoothstep(.002,.014,abs(basin-.445));
    g = mix(g,sky,.83*(1.-smoothstep(.414,.444,basin)))*(1.-.46*rim);
  } else if (id == ${TERRAIN_IDS.indexOf('game_trail')}) {
    float ruts = 1.-smoothstep(.015,.063+footprint,abs(s.r-.43));
    g *= .96+.16*mid.x-.19*ruts;
  } else if (id == ${TERRAIN_IDS.indexOf('tall_grass')}) {
    g *= mix(vec3(.825,.949,.772),vec3(1.28,1.09,.892),smoothstep(.28,.721,patchiness));
  }
  return g;
}
`;

// Only the open water sheet animates these details. Keep the grounded
// stones fixed beneath the moving ripples and drift the ice very slowly.
export const GLSL_SHALLOWS = /* glsl */ `
// Shade each water type against the same patch of open water. Distinct
// features fade into one another without a cut through a swimming animal.
float swamp=waterMix(c,${TERRAIN_IDS.indexOf('swamp')}), reeds=waterMix(c,${TERRAIN_IDS.indexOf('reed_channel')});
float tidal=waterMix(c,${TERRAIN_IDS.indexOf('tide_pool')}), melt=waterMix(c,${TERRAIN_IDS.indexOf('meltwater')});
float iceShare=waterMix(c,${TERRAIN_IDS.indexOf('pack_ice')});
vec4 openWater=vec4(col,opacity), ponds=openWater;
if(swamp+reeds>.001) {
  float channel=reeds/(swamp+reeds);
  float still=mix(.93,.57,channel);
  vec4 stain = nz0(p*1.9+lean*.18);
  float leaves = nz0(p*38.+lean).y;
  float raft = smoothstep(.55,.72,stain.w*.49+nz0(p*.48).z*.41+.1*leaves);
  vec3 green = mix(vec3(.045,.109,.024),vec3(.22,.34,.055),smoothstep(.42,.71,leaves));
  float mat = raft*mix(.55,smoothstep(.31,.51,leaves),macro);
  // At wildlife distance resolve the raft into tiny pairs of leaves.
  // Crossfade to a single wash of colour before the leaves become subpixel.
  float detail=1.-smoothstep(.0041,.015,fw);
  if(detail>.001 && raft>.001){
    vec2 place=p*58.+.14*lean+stain.xy*.68;
    vec2 cell=floor(place);
    float seed=hash1(cell);
    vec2 centre=fract(place)-.5+(vec2(seed,hash1(cell+5.12))-.5)*.29;
    vec2 dir=normalize(vec2(hash1(cell+7.3)-.5,seed-.5)+1.e-5);
    vec2 at=vec2(dot(centre,dir),dot(centre,vec2(-dir.y,dir.x)));
    float d=min(length((at+vec2(.105,0.))*vec2(.77,1.)),length(at-vec2(.164,.05))*1.25);
    float width=clamp(fw*26.,.026,.212);
    float leaf=1.-smoothstep(.177-width,.211+width,d-.054*seed);
    vec3 pad=mix(vec3(.058,.133,.029),vec3(.263,.378,.064),.69*seed+.31*stain.y);
    green=mix(green,pad*(1.04-.52*at.y),detail);
    mat=mix(mat,raft*leaf,detail);
  }
  mat *= mix(1.,.17,channel)*(1.-cleared);
  vec3 tea = mix(base,deep,.29+.54*depth+.15*stain.y) * (1.+.24*(swell-.5));
  col = mix(mix(col,tea,.77*still),green,mat*still);
  col += vec3(.22,.23,.26)*spark*near;
  opacity = max(opacity,.71+.24*mat);
  ponds += (vec4(col,opacity)-openWater)*(swamp+reeds);
}
if (tidal>.001) {
  col=openWater.rgb;opacity=openWater.a;
  vec4 tide = nz0(p*1.28);
  vec4 surge = nz0(p*3.87+lean*.14);
  vec3 stone = plates(p*vec2(3.6,5.1)+tide.xy+lean*.14+.42*nz0(p*8.).xy+.17*nz0(p*22.).zw);
  float ledge = .53*tide.w+.28*surge.y+.19*nz0(p*12.).x;
  float edge = .29*stone.y+1.38*(ledge-.69)-.22*depth+.09*(stone.z-.5);
  float line = 1.-smoothstep(.003,.031+fw,abs(edge+.064*(w2-.5)));
  float rim = smoothstep(.01,.06+fw,edge);
  vec3 basalt = mix(vec3(.036,.052,.063),vec3(.19,.149,.108),stone.z);
  basalt *= .56+.54*smoothstep(.05,.28,edge)+.19*nz0(p*16.).x;
  basalt = mix(basalt,vec3(.18,.27,.046),smoothstep(.59,.75,tide.y)*.83);
  col = mix(mix(col,deep,.79*smoothstep(.52,.81,1.-ledge)),basalt,rim*.94);
  col += vec3(.4,.52,.58)*line*smoothstep(.24,.7,w3)*near;
  opacity = max(opacity,.61+.24*rim);
  ponds += (vec4(col,opacity)-openWater)*tidal;
}
if(melt>.001){
  col=openWater.rgb;opacity=openWater.a;
  vec2 ribbon = p+vec2(.07,-.03)*uTime;
  float dust = nz0(vec2(ribbon.x*.49,ribbon.y*2.43)+nz0(p*.71).xy*.58).y;
  col = mix(col,vec3(.69,.95,.96),smoothstep(.36,.71,dust)*.29);
  opacity = max(opacity,.75);
  ponds += (vec4(col,opacity)-openWater)*melt;
}
if(iceShare>.001){
  col=openWater.rgb;opacity=openWater.a;
  vec2 centre = p + .052*vec2(sin(uTime*.16),cos(uTime*.22));
  vec4 chips = nz0(centre*6.);
  vec4 crack = nz0(centre*16.);
  vec4 sheet = nz0(centre*.85);
  vec3 ice = plates(centre*vec2(1.44,1.12)+sheet.zy*.82+.135*chips.zw+.053*crack.xy);
  float gap = ice.y-.23+.14*(chips.x-.5)+.067*(crack.z-.5)+.26*(ice.z-.5)-.5*(sheet.w-.5);
  float grow = smoothstep(.27,.5,sheet.x*.57+.28*ice.z+.15*chips.w);
  float cap = smoothstep(-.024-fw,.013+fw,gap)*grow;
  float brash = smoothstep(.67,.86,.43*crack.x+.31*chips.w+.26*sheet.x);
  cap = max(cap,brash);
  vec3 snow = mix(vec3(.34,.758,.86),vec3(.97,.99,1.),smoothstep(-.03,.064,gap));
  snow *= .62+.21*chips.y+.15*ice.z+.085*crack.w;
  snow = mix(snow,vec3(.16,.54,.72),.85*(1.-grow));
  col = mix(mix(col,deep,.33),snow,cap);
  opacity = max(opacity,.667+.333*cap);
  ponds += (vec4(col,opacity)-openWater)*iceShare;
}
col=ponds.rgb;
opacity=ponds.a;
`;
