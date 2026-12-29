// Keep path materials identical in the builder's model and on the ground.
import { SURFACES } from './surface-data.ts';

export const PATH_MATH = /* glsl */`
float cut(float v, float fw){ return smoothstep(-fw, fw, v); }
float ln(float d, float w, float fw){ return (1.0 - smoothstep(w - fw, w + fw, abs(d))) * min(1.0, w / fw + 0.25); }
`;

export const PAVING = /* glsl */`
vec3 paving(int id, vec2 p, float turn, float fw, vec3 base){
  vec2 run = vec2(cos(turn * 3.15396), sin(turn * 3.15396)), b = vec2(dot(p, run), dot(p, vec2(-run.y, run.x)));      // along the way the path goes, and across it
  float near = 1.0 - smoothstep(0.02, 0.075, fw);
  if (id == 0) {                                    // dirt: packed earth with a few stones trodden into it
    vec2 g = p / 0.055; vec2 c = floor(g); float h = hash1(c), r = length(fract(g) - 0.5 - (vec2(h, hash1(c + 3.0)) - 0.5) * 0.4);
    float s = (1.0 - smoothstep(0.26, 0.42, r)) * near;
    vec3 col = base * (0.97 + 0.05 * cut(nz(p * 0.7).x - 0.52, fwidth(p.x) * 0.5));
    return mix(col, base * (h < 0.45 ? 0.82 : h < 0.75 ? 1.12 : 0.95), s * 0.75);
  }
  if (id == 1) {                                    // asphalt: patched, with pale expansion joints
    float t = cut(nz(p * 0.55 + 3.0).y - 0.55, 0.02);
    vec3 col = base * (0.98 + 0.05 * t); vec2 j = abs(fract(p * 0.5 + 0.5) - 0.5) * 2.0;
    float h = hash1(floor(p / 0.035));
    col *= 1.0 + (h - 0.5) * 0.14 * near;
    return mix(col, vec3(0.62, 0.60, 0.58), max(ln(j.x, 0.02, fw), ln(j.y, 0.02, fw)) * 0.7);
  }
  if (id == 2) {                                    // herringbone
    const float u = 0.125; vec2 c = floor(p / u), f = p / u - c; float k = mod(c.x - c.y, 4.0); vec2 q, o, size;
    if (k < 1.0) { q = f; o = c; size = vec2(2.0, 1.0); } else if (k < 2.0) { q = f + vec2(1.0, 0.0); o = c - vec2(1.0, 0.0); size = vec2(2.0, 1.0); }
    else if (k > 2.5) { q = f; o = c; size = vec2(1.0, 2.0); } else { q = f + vec2(0.0, 1.0); o = c - vec2(0.0, 1.0); size = vec2(1.0, 2.0); }
    // Vary each fired brick while keeping the worn surface continuous
    // across tile boundaries. Taper the sunlit arris before subpixel zoom.
    vec2 e = min(q, size - q) * u;
    float h = hash1(o), d = min(e.x, e.y), detail = 1. - smoothstep(.005, .02, fw);
    float grain = 0.;
    #ifndef IN_MODEL
    if (uNatural > 0.) {
      const int clay = ${SURFACES.rock_boulder_cracked[0]};
      grain = reliefOf(texture(uSurface, vec3(p*.72, float(clay))).rgb, clay);
    }
    #endif
    d += .0016*grain*detail;
    float rim = ln(d - .008, .004, fw)*detail;
    float shade = e.x < e.y ? step(q.x, size.x*.5) : step(q.y, size.y*.5);
    float heat = hash1(o + 5.);
    vec3 brick = base * mix(vec3(.99, 1.22, 1.37), vec3(1.00, .88, .83), heat);
    brick *= .96 + (.27*(h-.5) + .105*grain)*near + (shade-.55)*.34*rim;
    // Fine, recessed mortar sits below the rounded edges of the pavers.
    // The mortar is narrower than one pixel at park zoom. Keep a little
    // pale lime across the footprint so the pattern still reads as brick.
    float mortar = 1. - smoothstep(.003, .005 + fw*.78, max(0.,d));
    vec3 lime = mix(vec3(.57,.395,.276), vec3(.41,.26,.17), detail);
    return mix(mix(base*.98, brick, near), lime, mortar*(.53 + .27*detail)*near);
  }

  if (id == 3) {                                    // patterned tile: cream squares, a blue diamond on every corner, a red star in the middle of the tile
    vec2 g = p * 2.0, c = floor(g), f = fract(g) - 0.5, a = abs(f), q = abs(fract(g + 0.5) - 0.5); float w = fw * 2.0, h = hash1(c), odd = mod(c.x + c.y, 2.0);
    vec3 col = base * (0.95 + 0.08 * h);
    col = mix(col, vec3(0.62, 0.17, 0.10), (1.0 - smoothstep(0.17 - w * 0.5, 0.17 + w * 0.5, max(a.x + a.y, max(a.x, a.y) * 1.45))) * odd * 0.85);
    col = mix(col, vec3(0.86, 0.55, 0.12), (1.0 - smoothstep(0.17 - w * 0.5, 0.17 + w * 0.5, max(a.x + a.y, max(a.x, a.y) * 1.45))) * (1.0 - odd) * 0.85);
    col = mix(col, vec3(0.07, 0.27, 0.42), (1.0 - smoothstep(0.2 - w * 0.5, 0.2 + w * 0.5, q.x + q.y)) * 0.9);
    return mix(col, base * 0.55, max(ln(0.5 - a.x, 0.012, w), ln(0.5 - a.y, 0.012, w)) * 0.6 * near);
  }
  if (id == 5) {                                    // concrete: big pale slabs with a brushed face and tooled joints
    vec2 c = floor(p + 0.5), e = 0.5 - abs(fract(p + 0.5) - 0.5); float h = hash1(c + 3.0), brush = nz(vec2(p.x * 2.0, p.y * 22.0) + h * 9.0).y;
    vec3 col = base * (0.95 + 0.07 * h + (brush - 0.5) * 0.07 * near) * (1.0 + (hash1(floor(p / 0.03)) - 0.5) * 0.05 * near);
    col = mix(col, base * 1.07, (1.0 - smoothstep(0.035, 0.05 + fw, min(e.x, e.y))) * 0.6);
    return mix(col, base * 0.6, max(ln(e.x, 0.011, fw), ln(e.y, 0.011, fw)) * 0.8);
  }
  if (id == 6) {                                    // cobblestone: rounded setts, no two rows alike
    const float s = 0.17; vec2 g = p / s; float row = floor(g.y); g.x += hash1(vec2(row, 4.0)) * 0.9 + sin(row * 2.4) * 0.3; vec2 c = floor(g), f = fract(g) - 0.5; float h = hash1(c), k = hash1(c + 23.0);
    f = abs(f + (vec2(h, k) - 0.5) * 0.08); float r = length(max(f - vec2(0.24 + 0.05 * k, 0.24 + 0.04 * h), 0.0)), w = fw / s, stone = 1.0 - smoothstep(0.16 - w * 0.5, 0.2 + w * 0.5, r);
    vec3 tone = base * (0.8 + 0.36 * h) * mix(vec3(1.05, 1.0, 0.92), vec3(0.93, 0.98, 1.06), k); tone *= 1.0 + 0.1 * (0.35 - length(f)) * near;
    return mix(base * 0.92, mix(base * 0.52, tone, stone), near * 0.92);
  }
  if (id == 7) {                                    // staggered slabs with fine veins
    vec2 q = p * vec2(2.0,4.0); q.x += mod(floor(q.y),2.0)*0.5;
    vec2 seam = 0.5 - abs(fract(q)-0.5);
    float tint = hash1(floor(q)), veins = sin(p.x*20.0 + p.y*44.0 + 6.0*nz(p*4.0).y);
    vec3 stone = base * (0.77 + 0.47*tint + 0.13*smoothstep(.8,.99,veins)*near);
    return mix(stone,base*.46,ln(min(seam.x*.5,seam.y*.25),.009,fw));
  }
  if (id == 8) {                                    // fired clay octagons with painted corner insets
    vec2 q = p*3.0, d = abs(fract(q)-0.5);
    float cutCorner = d.x + d.y;
    vec3 paint = mix(base * (.82+.35*hash1(floor(q))), vec3(.08,.21,.24), smoothstep(.72-fw,.72+fw,cutCorner));
    float seam = min(.5-max(d.x,d.y),abs(cutCorner-.72));
    return mix(paint,vec3(.9,.76,.51),ln(seam,.025,fw*3.0)*.57*near);
  }
  if (id == 9) {                                    // waves of blue and ivory tesserae
    vec2 q = p * 10.0, t = floor(q);
    float band = .5+.5*sin(t.y*.72 + sin(t.x*.59)*1.35);
    vec3 sea = mix(vec3(.035,.21,.31),base*1.4,band);
    sea = mix(sea,vec3(.9,.86,.66),step(.94,band))*(.82+.34*hash1(t));
    vec2 seam = .5-abs(fract(q)-.5);
    return mix(mix(base,sea,.78+.22*near),base*.47,ln(min(seam.x,seam.y),.05,fw*10.0)*near);
  }
  if (id == 10) {                                   // cedar rounds and growth rings
    vec2 q = p*4.0; q.x += .5*mod(floor(q.y),2.0);
    float h = hash1(floor(q)), r = length(fract(q) - .5);
    vec3 roundel = base * (.79+h*.43+.13*sin(r*61.0+h*6.0)*near);
    return mix(roundel,base*.29,smoothstep(.48-fw*4.0,.48+fw*4.0,r)*.9);
  }
  if (id == 11) {                                   // alternating three-toed tracks in sandstone
    vec2 q = b.yx;
    q.y *= 2.0; float foot = mod(floor(q.y), 2.0)-.5;
    vec2 k = (fract(q) - vec2(.5+.26*foot,.54)) * vec2(1.0,.5);
    float print = length(k*vec2(.93,1.12))-.095;
    for (int i = -1; i <= 1; i++) {
      vec2 u = vec2(float(i)*.088,-.17+abs(float(i))*.04);
      float t = clamp(dot(k,u)/dot(u,u),0.0,1.0);
      print = min(print,length(k-t*u)-.059+.042*t);
    }
    return mix(base*(.9+.14*nz(p*6.0).x),base*.43,1.0-smoothstep(-fw,fw,print));
  }
  if (id == 12) {                                   // honey stone, with little brass paw medallions
    vec2 q = fract(p)-.5, a = abs(q);
    float r = length(q);
    float grout = ln(.5-max(a.x,a.y),.008,fw);
    vec3 slab = mix(base,base*.51,grout*.72)*(.91+.12*hash1(floor(p))+.07*nz(p*6.).x);
    float ring = ln(r-.312,.016,fw);
    vec3 c = mix(slab, vec3(.36,.129,.046), (.8*ring+.47*ln(r-.352,.006,fw))*near);
    // Two rounded lobes and a smaller centre pad sit under four toes.
    float pad = min(length(vec2(a.x-.066,q.y-.1)*vec2(.94,1.19))-.087, length(q-vec2(0.,.048))-.093);
    float toe = min(length((vec2(a.x,q.y)-vec2(.068,-.139))*vec2(1.,.79))-.052,
                    length((vec2(a.x,q.y)-vec2(.182,-.065))*vec2(1.,.87))-.046);
    float mark = min(pad,toe);
    c = mix(c,vec3(.36,.12,.039), (1.-smoothstep(-fw,fw,mark))*(.45+.54*near));
    return mix(c,vec3(1.,.68,.18),ln(mark-.017,.009,fw)*near);
  }
  if (id == 13) {                                   // a star of eight petals, set in a turquoise and ivory lattice
    vec2 q = abs(fract(p)-.5);
    float axis = max(q.x,q.y), diag = (q.x+q.y)*.707107, star = min(axis,diag);
    float arm = min(min(q.x,q.y),abs(q.x-q.y)*.707107);
    vec3 jade = vec3(.022,.235,.214), ivory = vec3(.942,.835,.608), red = vec3(.81,.153,.067);
    vec3 c = mix(jade,ivory,smoothstep(.28-fw,.28+fw,star));
    c = mix(c,red,1.-smoothstep(.224-fw,.224+fw,star));
    c = mix(c,ivory,1.-smoothstep(.112-fw,.112+fw,max(axis,diag)));
    c = mix(c,vec3(.994,.503,.047),1.-smoothstep(.076-fw,.076+fw,length(q)));
    c = mix(c, jade, smoothstep(.785-fw,.785+fw,q.x+q.y));
    c = mix(c, ivory, smoothstep(.894-fw,.894+fw,q.x+q.y));
    float joint = min(min(.5-axis,abs(star-.28)), min(arm,abs(star-.224)));
    c *= (.92+.16*hash1(floor(p*12.)))-.32*ln(joint,.005,fw)*near;
    return mix(base,c,.68+.32*near);
  }
  if (id == 14) {                                   // pale running ashlar with two rough-cut reveal bands
    vec2 q = p * vec2(1.5, 3.0);
    q.x += .5 * mod(floor(q.y), 2.);
    vec2 key=floor(q), edge=(.5-abs(fract(q)-.5)) * vec2(.66667,.33333);
    float cutEdge = min(edge.x,edge.y);
    float height = .95+.09*hash1(key);
    float shell = nz(p*2.93 + 4.6*hash1(key)).x - .5;
    vec3 rock=base*(height+.082*shell);
    rock *= 1.+.124*ln(cutEdge-.015,.005,fw)*near;
    rock *= 1.-.043*ln(cutEdge-.032,.003,fw)*near;
    return mix(rock,base*.45,ln(cutEdge,.006,fw));
  }
                                                    // boardwalk: planks across the way you walk
  float w = id == 15 ? .111111 : 1. / 7.;
  float n = floor(b.x / w), across = fract(b.x / w) - .5;
  float row = b.y*.5 + .5*mod(n, 2.), along = fract(row);
  float h = hash1(vec2(n, floor(row)));
  float e = (.5-abs(across))*w, end = (.5-abs(along-.5))*2.;
  float grain = nz(vec2(b.x*21., b.y*1.6)).x - .5;
  #ifndef IN_MODEL
  if (uNatural > 0.) {
    const int wood = ${SURFACES.rough_wood[0]};
    // Sample between the plank edges. An unbroken grain along the board
    // makes the shaded seams line up with the nail pairs.
    vec2 uv = b*vec2(1.25, .64) + vec2(.026*grain, 0.);
    grain += reliefOf(texture(uSurface, vec3(uv, float(wood))).rgb, wood)*.43;
  }
  #endif
  vec3 col = base * (1. + (.30*(h-.5) + .25*grain - .093*abs(across))*near);
  vec2 nail = vec2((abs(across)-.244)*w, abs(fract(b.y)-.5)-.411);
  col = mix(col, vec3(.105,.07,.05), (1.-smoothstep(.0045,.0045+fw,length(nail)))*near*.72);
  float edge = min(e, end);
  col *= 1. + .14*ln(edge-.011,.004,fw)*step(0.,across)*near;
  return mix(col, base*.29, ln(edge,.0055,fw)*.93);

}
`;
