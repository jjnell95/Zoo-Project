// The odd ones out: anteater, capybara, kangaroo, and the reptiles. Drawn in metres.
import type { SpeciesId } from '../core/types.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Paint, type RigBuilder, type Shape, type V2, type V3 } from './animals-rig.ts';
import { pelt } from './animals-pelt.ts';
import { pawLeg } from './animals-limbs.ts';

const INK = '#262125';

/* ---- giant anteater: a snout, a stripe, and a tail like a haystack ---- */
const GRIZZLE = '#7B7068', GRIZZLE_D = '#544B47', PALE = '#EFE8DA';
const giant_anteater: RigSpec = {
  size: 0.48, len: 1.95, young: 0.35,
  plan: { run: 'gallop', sleep: ['curl', 'side'], sit: 'sternal', headDown: -0.25, walkNeck: -0.2, runNeck: -0.15, neckMax: 1.2, tail: 'sway', tailRun: 0.15, heave: 0.03, shy: 0.45, look: 0.7, waterline: 0.75 },
  build(b) {
    b.part('torso', null, [0, 0.46, 0], s => {
      s.hull([[-0.42, 0.52, 0.36, 0.05], [-0.35, 0.63, 0.29, 0.13], [-0.12, 0.66, 0.25, 0.165], [0.12, 0.66, 0.25, 0.16], [0.32, 0.61, 0.29, 0.13], [0.42, 0.52, 0.34, 0.07]], shade(GRIZZLE_D, GRIZZLE, GRIZZLE_D, 40, 115));
      // The bib: a black wedge from the throat back over the shoulder, edged in white.
      s.stamp([[0.46, 0.62], [0.2, 0.62], [-0.2, 0.665], [0.12, 0.44], [0.24, 0.27], [0.46, 0.27]], PALE).stamp([[0.46, 0.57], [0.22, 0.575], [-0.06, 0.625], [0.14, 0.47], [0.29, 0.27], [0.46, 0.27]], INK, { lift: 1.8 });
      s.sheet([[[-0.36, 0.63, 0], [-0.3, 0.71, 0], [0, 0.73, 0], [0.3, 0.68, 0], [0.34, 0.6, 0]]], GRIZZLE_D);
    });
    b.part('neck', 'torso', [0.36, 0.48, 0], s => { s.limb([[0.3, 0.46, 0.14, 0.11], [0.52, 0.47, 0.09, 0.075]], (a) => (a > 100 ? INK : GRIZZLE)); s.stamp([[0.28, 0.5], [0.28, 0.42], [0.54, 0.42], [0.54, 0.46]], INK); });
    b.part('head', 'neck', [0.5, 0.48, 0], s => s.limb([[0.46, 0.485, 0.07, 0.066], [0.57, 0.47, 0.075, 0.062], [0.72, 0.43, 0.05, 0.043], [0.92, 0.365, 0.033, 0.029], [1.0, 0.335, 0.026, 0.024]], (a, i) => (i > 2 ? '#4B4442' : a > 110 ? GRIZZLE_D : GRIZZLE), { seg: 7 }).gaze(0.65, 0.475, 0.011));
    b.pair('ear', 'head', [0.53, 0.53, 0.05], s => s.leaf([0.53, 0.525, 0.05], [0.505, 0.585, 0.075], 0.05, [0.8, 0, 0.5], GRIZZLE_D, INK, { broad: 0.6, foot: 0.9 }), { chiral: true });
    b.part('tail', 'torso', [-0.38, 0.5, 0], s => { s.limb([[-0.34, 0.5, 0.09, 0.07], [-0.52, 0.48, 0.1, 0.055], [-0.74, 0.42, 0.11, 0.05]], GRIZZLE_D, { caps: 'none' }); if (s.fine) { for (let i = 0; i < 6; i++) for (const z of [1, -1]) { const x = -0.38 - i * 0.075; s.lock([x, 0.5, 0.05 * z], [x - 0.12, 0.14 + 0.05 * (i % 2), 0.05 * z], 0.15, [0, 0.1, z], i % 2 ? GRIZZLE : GRIZZLE_D); s.lock([x + 0.04, 0.58, 0.03 * z], [x - 0.16, 0.6, 0.02 * z], 0.12, [0, 0.8, z], GRIZZLE_D, GRIZZLE); } return; } s.sheet([[[-0.36, 0.56, 0.03], [-0.52, 0.66, 0], [-0.74, 0.64, 0], [-0.76, 0.36, 0.04]], [[-0.36, 0.56, -0.03], [-0.52, 0.66, 0], [-0.74, 0.64, 0], [-0.76, 0.36, -0.04]], [[-0.38, 0.42, 0.04], [-0.5, 0.18, 0.02], [-0.56, 0.24, 0.03], [-0.62, 0.12, 0.02], [-0.68, 0.18, 0.03], [-0.76, 0.1, 0.01], [-0.76, 0.42, 0.045]], [[-0.38, 0.42, -0.04], [-0.5, 0.18, -0.02], [-0.56, 0.24, -0.03], [-0.62, 0.12, -0.02], [-0.68, 0.18, -0.03], [-0.76, 0.1, -0.01], [-0.76, 0.42, -0.045]]], GRIZZLE_D); });
    b.part('tail2', 'tail', [-0.74, 0.42, 0], s => { s.limb([[-0.72, 0.425, 0.11, 0.05], [-0.92, 0.36, 0.08, 0.035], [-1.14, 0.26, 0.012, 0.01]], GRIZZLE, { caps: 'none' }); if (s.fine) { for (let i = 0; i < 6; i++) for (const z of [1, -1]) { const x = -0.76 - i * 0.07, y = 0.44 - i * 0.03; s.lock([x, y, 0.035 * z], [x - 0.13, y - 0.32 + i * 0.022 + 0.04 * (i % 2), 0.03 * z], 0.15, [0, 0.1, z], i % 2 ? GRIZZLE_D : GRIZZLE); s.lock([x + 0.05, y + 0.08, 0.02 * z], [x - 0.17, y + 0.06 - i * 0.012, 0.01 * z], 0.12, [0, 0.8, z], GRIZZLE, '#948A80'); } return; } for (const z of [0.03, -0.03]) s.sheet([[[-0.72, 0.64, 0], [-0.92, 0.55, 0], [-1.16, 0.34, 0], [-1.2, 0.24, 0], [-0.74, 0.4, z]], [[-0.74, 0.44, z], [-0.76, 0.1, z * 0.4], [-0.84, 0.16, z * 0.4], [-0.9, 0.08, 0], [-0.98, 0.15, z * 0.3], [-1.06, 0.1, 0], [-1.1, 0.18, 0], [-1.2, 0.24, 0]]], GRIZZLE); });
    pawLeg(b, 'front', { x: 0.27, y: 0.45, k: 0.25, z: 0.105, top: 0.13, wide: 0.07, arm: 0.066, bone: 0.056, paw: 0.05, toe: 1.2, up: PALE, low: bands(PALE, INK, PALE), markLow: s => s.stamp(stripe([[0.14, 0.13], [0.36, 0.13]], [0.05, 0.05]), INK) });
    pawLeg(b, 'hind', { x: -0.26, y: 0.44, k: 0.23, z: 0.105, top: 0.15, wide: 0.075, arm: 0.066, bone: 0.052, paw: 0.05, toe: 1.7, flat: true, up: bands(GRIZZLE, GRIZZLE_D), low: INK });
    b.muzzle = [1.01, 0.31];
  },
};

/* ---- capybara ---- */
const HAZEL = '#96673E', HAZEL_D = '#704931', HAZEL_L = '#B28151';
const capybara: RigSpec = {
  size: 0.3, len: 1.2, young: 0.32,
  plan: { run: 'gallop', sleep: ['sternal'], sit: 'dog', headDown: -0.35, walkNeck: 0, runNeck: 0, neckMax: 1.2, tail: 'still', heave: 0.03, shy: 0.6, waterline: 0.88, swimPitch: 0.06, look: 0.8 },
  build(b) {
    const pup=b.v.young;
    b.part('torso',null,[-.05,.36,0],s=>{
      s.hull([[-.55,.362,.247,.051],[-.512,.466,.19,.13],[-.412,.546,.144,.189],
        [-.236,.591,.124,.215],[-.028,.58,.131,.212],[.128,.56,.14,.197],
        [.218,.537,.158,.174],[.32,.501,.24,.119]],
        (a,i)=>a>132?'#B7875C':a>112?HAZEL_D:a<42?(i<2?HAZEL:HAZEL_L):i<2?'#855633':HAZEL,
        {seg:12,soft:21});
      // Short, coarse guard hairs sweep back along the spine and down
      // over the flanks. The skin between them shows through when wet.
      pelt(s,{n:88,close:390,long:(_x,y)=>y>.43?.052:.041,wide:.014,both:true,
        keep:(_x,y)=>y>.18,flow:(x,y)=>[-.87,x<-.26?-.66:-.43,(.54-y)*.82],
        lift:.052,hang:.028,tint:.12,seed:47});
    });
    b.part('neck','torso',[.24,.42,0],s=>{
      s.limb([[.128,.363,.168,.159],[.234,.413,.147,.155],[.306,.464,.148,.128],[.38,.486,.125,.105]],
        shade(HAZEL_L,HAZEL,'#B0845D',39,139),{seg:10,soft:21,caps:'none'});
      pelt(s,{n:14,close:60,long:.033,wide:.014,both:true,flow:()=>[-1,-.27,.15],tint:.2,lift:.075});
    });
    b.part('head','neck',[.36,.5,0],s=>{
      // Eyes, ears and nostrils sit above the water. The blunt muzzle
      // broadens at the whisker pads, then tapers under the jaw.
      const snout='#68462F', cheek='#A57650', lip='#40291F';
      s.hull([[.24,.571,.428,.068],[.31,.634,.37,.107],[.393,.65,.357,.122],
        [.454,.651,.35,.119],[.51,.629,.344,.108],[.576,.602,.351,.105],
        [.639,.597,.354,.103],[.68,.58,.372,.094],[.698,.543,.405,.075],[.704,.51,.437,.043]],
        (a,i)=>i>=7?(a>129?lip:'#5B3D2B'):i>4?(a<41?'#815636':a>124?'#87593A':snout):
          a<31?HAZEL_L:a>120?'#BA9165':a>76?cheek:HAZEL,
        {seg:12,soft:17,square:.85,maxBends:2});
      pelt(s,{n:28,close:100,long:.025,wide:.011,both:true,flow:()=>[-1,-.32,.09],
        keep:(x,y)=>x<.527&&(x<.401||y<.556),tint:.25,lift:.09,seed:16});
      if(s.fine){
        s.stamp(blot(.452,.595,.026,10,.048,1.32,.88),'#7A5132');
        s.stamp(stripe([[.399,.614],[.432,.628],[.471,.631],[.505,.616]],[.001,.005,.004,.001]),'#BA8A58');
        // The dark oval on the bridge is the adult male's scent gland.
        if(b.v.male&&!pup)s.stamp(blot(.569,0,.029,10,.044,1.06,.94),'#624631',{from:'top'});
      }
      s.gaze(.452,.601,pup?.0175:.014,INK,{iris:'#532E17',lid:'#37251B',fold:'#805634',tilt:.05});
      for(const z of [-1,1]){
        const nostril=blot(z*.041,.555,.012,9,.073,1.11,.71);
        s.stamp(nostril,'#201715',{from:'front',eps:.0013});
        if(!s.fine)continue;
        s.stamp(stripe([[z*.026,.557],[z*.038,.566],[z*.052,.564],[z*.058,.556]],[.001,.003,.003,.001]),'#94745B',{from:'front'});
        for(let i=0;i<6;i++){
          const x=.653-.026*(i%3), y=.476+.024*Math.sin(i*4.21);
          const a:V3=[x,y,.091*z], b:V3=[x+.033,y+.012-i*.003,.133*z];
          const c:V3=[x+.056-i*.014,y+.048-i*.016,(.195+.023*Math.cos(i*4))*z];
          s.sheet([[a,[a[0],a[1]+.0026,a[2]],[b[0],b[1]+.0015,b[2]],b],
            [b,[b[0],b[1]+.0015,b[2]],c]],i%3?'#E4CEAA':'#543D2A');
        }
      }
      s.stamp(stripe([[.59,.422],[.62,.411],[.66,.409],[.707,.425]],[.001,.005,.005,.003]),'#321F1A');
      s.stamp(stripe([[-.076,.412],[0,.426],[.076,.412]],[.001,.005,.001]),'#321F1A',{from:'front'});
    },{tag:pup?'pup':b.v.male?'scent gland':'adult'});
    b.pair('ear','head',[.309,.618,.072],s=>{
      // A cupped, rounded ear with a narrow rim.
      const edge:V2[]=[[-.018,-.036],[.014,-.034],[.031,-.009],[.029,.018],
        [.017,.033],[-.004,.037],[-.026,.026],[-.032,.003]];
      const U:V3=[.55,.1,-.76], V:V3=[-.17,.862,.257];
      s.plate(edge,[.316,.642,.084],U,V,'#765137',{back:'#553624',bow:.012,thick:.007,round:true});
      if(s.fine)s.plate(edge.map(([x,y])=>[x*.76,y*.76]),[.323,.643,.089],U,V,'#442C24',{bow:.007,round:true});
    },{chiral:true});
    pawLeg(b, 'front', { x: 0.17, y: 0.32, k: 0.17, z: 0.115, top: 0.11, wide: 0.07, arm: 0.05, bone: 0.033, paw: 0.036, toe: 1.7, toes: '#5C3D2A', up: HAZEL, low: bands(HAZEL_D, HAZEL_D, '#5C3D2A') });
    pawLeg(b, 'hind', { x: -0.3, y: 0.33, k: 0.17, z: 0.125, top: 0.16, wide: 0.085, arm: 0.056, bone: 0.036, paw: 0.037, toe: 2, flat: true, back: -0.05, toes: '#5C3D2A', up: HAZEL, low: bands(HAZEL_D, HAZEL_D, '#5C3D2A') });
    b.muzzle = [0.69, 0.35];
  },
};

/* ---- red kangaroo ---- */
const ROO = '#B8683F', ROO_D = '#8E4B2E', ROO_L = '#EBD6BC', DOE = '#A08D82', DOE_D = '#7D6C63';
function hopper(wallaby:boolean):RigSpec {
  return {
    size: wallaby ? .31 : .38, len: 1.5, young: 0.3, female: 0.82,
    plan: { oneLeg: 0, walk: 'hop', run: 'hop', sleep: ['side'], sit: 'haunch', headDown: -0.9, stoop: [0.7, 0.7], walkNeck: 0, runNeck: 0.1, neckMax: 1.9, tail: 'counter', tailRun: 0, lift: wallaby ? .82 : 1, shy: 0.45, look: 1.3, heave: 0,
      // Small arms hang, swing with the hop, and come down as props when it feeds.
      pose: (j, c) => { for (const a of j.rig.arms) { const s = j.rig.parts[a].side, down = Math.max(0, c.p.df); j.rz[a] = -c.p.rear * 0.5 + down * 0.2 + c.mv * 0.35 * Math.sin(c.phase * Math.PI * 2) + c.p.reach * 0.6 + 0.04 * Math.sin(c.t * 1.3 + s); j.rx[a] = -s * 0.06; } } },
    build(b) {
      const buck = b.v.male, C = wallaby ? '#8F7D6A' : buck ? ROO : DOE, D = wallaby ? '#594E4A' : buck ? ROO_D : DOE_D, tag = buck ? 'buck' : '';
      b.part('torso', null, [-0.2, 0.7, 0], s => s.limb([[-0.42, 0.56, 0.08, 0.07], [-0.33, 0.62, 0.19, 0.155, 0.2], [-0.14, 0.76, wallaby?.252:.2, wallaby?.204:.175, wallaby?.24:.2], [0.04, 0.94, wallaby?.19:.15, wallaby?.156:.14, .15], [0.14, 1.07, 0.105, 0.105], [0.19, 1.15, 0.065, 0.065]], shade(D, C, ROO_L, 40, 115), { seg: 8 }), { tag });
      b.part('neck', 'torso', [0.15, 1.08, 0], s => s.limb([[0.12, 1.04, 0.09, 0.08], [0.24, 1.24, wallaby?.082:.058, .052]], shade(D, wallaby?'#BA633C':C, ROO_L, 40, 115)), { tag });
      b.part('head', 'neck', [0.24, 1.25, 0], s => {
        s.limb([[0.19, 1.28, 0.045, 0.05], [0.26, 1.28, 0.068, 0.06], [0.35, 1.24, 0.05, 0.043], [0.44, 1.2, 0.036, 0.034], [0.465, 1.185, 0.02, 0.024]], (a, i) => (i > 2 ? INK : a > 110 ? ROO_L : C), { seg: 8 }).gaze(0.32, 1.28, wallaby?.019:.014);
        if(wallaby) {
          s.stamp(stripe([[.19,1.257],[.28,1.248],[.389,1.211]],[.003,.031,.007]),'#F8E2BE');
          s.stamp(stripe([[.253,1.319],[.32,1.305],[.407,1.252]],[.003,.018,.009]),'#3A2A25');
        }
      },{tag});
      b.pair('ear', 'head', [0.215, 1.335, 0.035], s => s.leaf([0.215, 1.325, 0.035], [0.17, wallaby?1.471:1.5, wallaby?.114:.075], wallaby?.092:.075, [.8,0,.6], wallaby?INK:C, ROO_L, {broad:wallaby?.6:.45}), { chiral: true, tag });
      b.pair('arm', 'torso', [0.12, 0.98, 0.1], s => { s.limb([[0.11, 1.0, 0.055], [0.12, 0.86, 0.036], [0.2, 0.76, 0.022], [0.27, 0.72, 0.026], [0.3, 0.7, 0.01]], bands(C, C, D, INK), { seg: 5, z: 0.11 }); }, { tag });
      b.part('tail', 'torso', [-0.36, 0.56, 0], s => s.limb([[-0.3, 0.6, 0.12, 0.1], [-0.48, 0.42, 0.09, 0.08], [-0.64, 0.24, 0.07, 0.062]], shade(C, C, D), { caps: 'none' }), { tag });
      b.part('tail2', 'tail', [-0.64, 0.24, 0], s => s.limb([[-0.63, 0.25, 0.07, 0.062], [-0.78, 0.13, 0.055, 0.05], [-0.98, 0.06, 0.042, 0.038], [wallaby?-1.05:-1.22, .035, wallaby?.032:.018, .016]], wallaby?bands(C,D,INK):shade(C, C, D)), { tag });
      b.leg('hind', {
        hip: [-0.22, 0.62, 0.13], knee: [0.04, 0.42, 0.14], ankle: [-0.24, 0.09, 0.14], sole: [-0.24, 0, 0.14], bend: -1, tag, inset: true,
        upper: s => s.limb([[-0.36, 0.68, 0.13, 0.05], [-0.22, 0.61, 0.17, 0.085], [-0.06, 0.5, 0.125, 0.078], [0.05, 0.41, 0.055, 0.05]], C, { z: [0.07, 0.13, 0.14, 0.14], seg: 7 }),
        lower: s => s.limb([[0.05, 0.43, 0.055, 0.05], [-0.06, 0.29, 0.055, 0.045], [-0.2, 0.13, 0.026, 0.024], [-0.25, 0.08, 0.03, 0.026]], bands(C, C, D), { z: 0.14, seg: 5 }),
        foot: s => s.hull([[-0.28, 0.1, 0.02, 0.022], [-0.2, 0.085, 0, 0.03], [0, 0.055, 0, 0.03], [0.12, 0.035, 0, 0.026], [0.2, 0.008, 0, 0.008]], bands(D, D, INK, INK), { z: 0.14, seg: 5 }),
      });
      b.muzzle = [0.46, 1.155];
    },
  };
}

/* ------------------------------------------------------------------ sprawling reptiles */
interface Sprawl { hip: V3; knee: V3; sole: V3; r: number; foot: number; c: Paint; claw: string }
/** Thigh out to the side, shin down, toes splayed. The solver swings it about the vertical. */
function sprawlLeg(b: RigBuilder, which: 'front' | 'hind', o: Sprawl): void {
  const [hx, hy, hz] = o.hip, [kx, ky, kz] = o.knee, [sx, , sz] = o.sole, f = o.foot, front = which === 'front', col = typeof o.c === 'string' ? o.c : o.c(60, 0);
  b.leg(which, {
    hip: o.hip, knee: o.knee, sole: o.sole, bend: front ? 1 : -1, sprawl: true, chiral: true,
    upper: s => s.tube([[hx, hy, hz * 0.6], [(hx + kx) / 2, (hy + ky) / 2 + o.r * 0.2, (hz + kz) / 2], [kx, ky, kz]], [o.r * 1.25, o.r * 1.1, o.r * 0.72], col, 6),
    lower: s => s.tube([[kx, ky + o.r * 0.3, kz], [(kx + sx) / 2, ky * 0.5, (kz + sz) / 2], [sx, f * 0.14, sz]], [o.r * 0.8, o.r * 0.62, o.r * 0.55], col, 5)
      .plate([[-0.3 * f, -0.22 * f], [0.5 * f, -0.5 * f], [0.55 * f, -0.2 * f], [f, -0.14 * f], [0.62 * f, 0.08 * f], [0.92 * f, 0.4 * f], [0.4 * f, 0.4 * f], [0.3 * f, 0.72 * f], [-0.3 * f, 0.3 * f]], [sx, f * 0.07, sz], [1, 0, 0], [0, 0, -1], o.claw, { thick: f * 0.14 }),
  });
}

/* ---- Nile crocodile ---- */
const scutes = (s: Shape, x0: number, x1: number, n: number, y0: number, y1: number, z: number, h: number, color: string) => {
  for (let i = 0; i < n; i++) { const t = i / (n - 1), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, d = Math.abs(x1 - x0) / n * 0.55; for (const q of z ? [z, -z] : [0]) s.sheet([[[x - d, y, q], [x - d * 0.6, y + h, q], [x + d, y, q]]], color); }
};
function crocodilian(kind:'nile'|'alligator'|'gharial'|'caiman'|'estuary'):RigSpec {
  const long=kind==='gharial',broad=kind==='alligator',caiman=kind==='caiman',salt=kind==='estuary';
  const [OLIVE,OLIVE_D,BUFF]=salt?['#695E48','#393F39','#E8C998']:caiman?['#83804B','#464830','#FFE3A1']:broad?['#464D46','#2D3432','#C7B48F']:long?['#86784F','#514D36','#F1D996']:['#6B7048','#4A5036','#C9BE8E'];
  return {
    size:salt?1.236:caiman?.596:long?1.17:broad?.93:1, len:salt?4.15:long?4.52:broad?3.89:caiman?3.84:4,
    young:.22,female:salt?.742:caiman?.817:.96,
    plan: { skin: 'hide', walk: 'sprawl', run: 'sprawl', tailUp: 0.3, eat: 'gnaw', sleep: ['prone'], sit: 'sternal', neckW: [1], neckMax: 0.5, headDown: -0.05, walkNeck: 0, runNeck: 0, tail: 'still', tailRun: 0, heave: 0, shy: 0.9, look: 0.45, waterline: 0.86, swimPitch: 0, stride: 1.4,
      pose: (j, c) => { if (c.act === 'sleep' || c.act === 'sit') { const o = c.style > 0.35 ? 1 : 0; if (o && j.rig.jaw >= 0) { j.rz[j.rig.jaw] = -0.1 * c.p.df; j.rz[j.rig.head] += 0.3 * c.p.df; } } } },   // basks with its mouth open
    build(b) {
      const juvenile=b.v.young&&(caiman||salt), tag=juvenile?'hatchling':'';
      const back = juvenile?shade('#86713B','#DAA94F','#F4DBA9',57,113):shade(OLIVE_D, OLIVE, BUFF, 40, 110);
      const end = salt?1.97:caiman?1.661:long ? 2.338 : broad ? 1.718 : 1.8;
      const barrel=long?.048:broad?.151:salt?.137:caiman?.122:.111;
      const bulb=long && b.v.male && !b.v.young;
      b.part('torso', null, [0, 0.32, 0], s => { s.hull([[-0.72, 0.42, 0.16, 0.18], [-0.5, 0.5, 0.11, 0.27], [-0.1, 0.52, 0.09, 0.33], [0.3, 0.5, 0.11, 0.29], [0.55, 0.45, 0.15, 0.2]], back, { square:.84, seg:10 });
        for (let j=0;j<(s.fine?12:6);j++) {
          const x=-.59+j*(s.fine?.091:.18);
          const h=.522-.146*x*x;
          for (const z of [-1,1]) {
            s.stud([x,h-.011,z*.062],[0,1,.2*z],.054,.042,OLIVE_D,{long:1.38,sides:6});
            s.stud([x,h-.05,z*.152],[0,1,.68*z],.047,.029,OLIVE_D,{long:1.46,sides:5});
          }
          if((b.v.young||caiman)&&j%2===0) s.stamp(stripe([[x,.512],[x-.03,.33],[x+.041,.187]],[.031,.058,.012]),caiman||salt?OLIVE_D:'#B39851');
        }
      },{tag:b.v.young?'hatchling':''});
      b.part('neck', 'torso', [0.5, 0.32, 0], s => s.hull([[0.46, 0.46, 0.15, 0.21], [0.86, 0.43, 0.17, 0.19]], back, { flat: true, caps: 'end' }),{tag});
      b.part('head', 'neck', [0.84, 0.31, 0], s => {
        s.hull([[.78,.44,.27,.2],[1,.46,.265,.205],[1.18,.393,.261,long?.123:broad?.189:.154],
          [1.344,long?.323:.379,.262,barrel],[end-.139,.343,.257,barrel*.984],
          [end-.055,.357,.254,barrel*.94],[end,.318,.262,barrel*.53]],back,{square:.84,seg:9});
        for (const z of [-1,1]) {
          s.limb([[.947,.447,.032],[1.048,.454,.069],[1.126,.441,.047]],OLIVE_D,{z:.108*z,seg:8});
          s.stud([end-.057,.354,barrel*.438*z],[.13,.92,.25*z],.018,.012,INK,{long:1.45});
        }
        if(caiman){
          // The transverse bar just ahead of the eyes.
          s.jointed([[1.102,.489,-.119],[1.117,.47,-.063],[1.132,.454,0],[1.117,.47,.063],[1.102,.489,.119]],
            [.018,.024,.025,.024,.018],juvenile?'#DBBD64':'#ADA05D',6);
        }
        if(salt)for(const side of [-1,1]){
          s.limb([[1.067,.461,.031,.021],[1.201,.402,.034,.023],[1.425,.381,.016,.022],[1.707,.354,.003,.003]],
            OLIVE,{seg:6,z:[side*.092,side*.074,side*.069,side*.05]});
        }
        if(bulb)s.limb([[end-.123,.336,.044,.056],[end-.064,.382,.081,.073],[end-.013,.379,.042,.059]],OLIVE,{seg:9});
        s.eye(1.083,.47,.153,.024,'#E9B94E').eye(1.087,.47,.162,.012,INK);
        for(let i=0;i<(long?17:8);i++)for(const z of [-1,1]) {
          const f=i/(long?17:8), x=(long?1.333:1.231)+f*(end-(long?1.341:1.279)),w=barrel*(.96-.13*f)*z;
          s.stud([x,.281,w],[.22,-1,.075*z],long?.011:.015,i%4?.043:.062,'#F4E8CE',{sides:5});
        }
      },{tag:bulb?'ghara':tag});
      b.part('jaw','head',[.84,.25,0],s=>{
        s.hull([[.781,.27,.167,.188],[1.068,.269,.17,.176],[1.33,.267,.192,barrel*.887],
          [end-.108,.259,.207,barrel*.817],[end-.029,.258,.23,barrel*.55]],a=>a<43?'#BB7772':a>82?BUFF:OLIVE,{square:.78});
        if(salt)for(const z of [-1,1])s.stud([1.732,.24,z*.129],[.19,1,.09*z],.023,.122,'#E0CB9E',{sides:6});
        if(s.fine)for(let i=0;i<9;i++) for(const z of [-1,1]) {
          const f=i/9;
          s.stud([1.323+f*(end-1.38),.248,barrel*(.85-.12*f)*z],[.14,1,.126*z],.011,.046,'#E9D9C1',{sides:4});
        }
      });
      b.part('tail', 'torso', [-0.68, 0.32, 0], s => { s.hull([[-1.25, 0.41, 0.13, 0.12], [-0.95, 0.43, 0.13, 0.16], [-0.66, 0.44, 0.15, 0.19]], back); scutes(s, -0.75, -1.2, 4, 0.42, 0.4, 0.06, 0.09, OLIVE_D); },{tag});
      b.part('tail2', 'tail', [-1.25, 0.28, 0], s => { s.hull([[-1.75, 0.32, 0.1, 0.05], [-1.5, 0.37, 0.115, 0.085], [-1.23, 0.41, 0.13, 0.12]], back); scutes(s, -1.32, -1.7, 4, 0.38, 0.33, 0, 0.12, OLIVE_D); },{tag});
      b.part('tail3', 'tail2', [-1.75, 0.2, 0], s => { s.hull([[-2.18, 0.14, 0.11, 0.008], [-1.98, 0.23, 0.095, 0.025], [-1.73, 0.32, 0.1, 0.05]], back); scutes(s, -1.8, -2.08, 3, 0.3, 0.19, 0, 0.11, OLIVE_D); },{tag});
      sprawlLeg(b, 'front', { hip: [0.36, 0.32, 0.22], knee: [0.3, 0.26, 0.44], sole: [0.38, 0, 0.48], r: 0.075, foot: 0.17, c: OLIVE, claw: OLIVE_D });
      sprawlLeg(b, 'hind', { hip: [-0.5, 0.33, 0.2], knee: [-0.4, 0.28, 0.46], sole: [-0.5, 0, 0.5], r: 0.095, foot: 0.21, c: OLIVE, claw: OLIVE_D });
      b.muzzle = [end-.014, .24];
    },
  };
}

// Marine iguanas have a blunt, white-flecked face and a laterally
// compressed swimming tail. Large males carry the longest dorsal spines.
const marine_iguana:RigSpec = {
  size:.33,len:1.344,young:.32,female:.76,
  plan:{skin:'hide',walk:'sprawl',run:'sprawl',sleep:['prone'],sit:'sternal',eat:'graze',headDown:-.09,walkNeck:.084,
    tail:'still',tailRun:0,tailUp:.29,heave:.013,look:.58,waterline:.82,swimPitch:.083,stride:1.32},
  build(b) {
    const male=b.v.male&&!b.v.young,tag=male?'male':'', stone='#41413E',coal='#262B2A', salt='#A9AEA1', green='#61705F';
    const skin=shade(coal,stone,green);
    const spines=(s:Shape,x:number,y:number,n:number,h:number,d:number,rise:number)=>{
      for(let j=0;j<n;j++){
        const t=j/n,a=x+t*d,u=y+rise*t,tip=h*(1-.37*t+.19*Math.cos(j*6.8));
        s.limb([[a,u-.01,.012,.009],[a-.006,u+tip*.46,.008,.004],[a-.019,u+tip,.001,.002]],bands(coal,stone),{seg:4,caps:'none'});
      }
    };
    b.part('torso',null,[0,.118,0],s=>{
      s.hull([[-.246,.156,.054,.047],[-.17,.196,.042,.076],[-.048,.219,.031,.109],[.117,.21,.041,.091],[.225,.182,.058,.062]],skin);
      for(let j=0;j<6;j++) {
        const x=.152-j*.063;
        s.stamp(stripe([[x,.228],[x+.017,.148],[x-.011,.087],[x+.003,.053]],[.023,.038,.016,.013]),male&&j%2?'#AF5943':coal);
      }
      spines(s,.179,.204,14,male?.076:.038,-.386,-.019);
    },{tag});
    b.part('neck','torso',[.158,.145,0],s=>{
      s.limb([[.119,.128,.071,.058],[.232,.168,.066,.073],[.302,.218,.06,.06]],skin);
      spines(s,.29,.276,6,male?.094:.043,-.121,-.071);
    },{tag});
    b.part('head','neck',[.281,.196,0],s=>{
      s.hull([[.253,.245,.161,.042],[.312,.288,.137,.079],[.369,.281,.149,.068],[.412,.253,.159,.052],[.43,.23,.17,.032]],shade(salt,stone,coal,45,131),{seg:11});
      s.stamp(stripe([[.314,.173],[.39,.185],[.431,.179]],[.001,.009,.005]),INK);
      for(const side of [-1,1]) {
        for(let i=0;i<4;i++) s.stud([.28+.029*i,.26+.019*Math.sin(i),side*.033],[0,.9,.52*side],.014,.019,salt);
        s.stud([.42,.233,.029*side],[.48,.79,side*.46],.008,.006,INK);
      }
      s.gaze(.368,.234,.016,'#9A682B').gaze(.37,.234,.009);
    });
    b.part('tail','torso',[-.193,.127,0],s=>{
      s.hull([[-.45,.151,.033,.032],[-.277,.159,.046,.046],[-.19,.169,.049,.055]],skin);
      scutes(s,-.214,-.443,9,.162,.146,0,.032,coal);
    });
    b.part('tail2','tail',[-.443,.089,0],s=>s.hull([[-.682,.103,.022,.017],[-.571,.127,.028,.026],[-.431,.151,.032,.032]],skin));
    b.part('tail3','tail2',[-.676,.052,0],s=>s.hull([[-.914,.043,.028,.004],[-.818,.075,.024,.009],[-.664,.106,.023,.018]],skin));
    sprawlLeg(b,'front',{hip:[.157,.139,.064],knee:[.109,.111,.154],sole:[.164,0,.177],r:.029,foot:.072,c:stone,claw:coal});
    sprawlLeg(b,'hind',{hip:[-.164,.122,.059],knee:[-.094,.101,.179],sole:[-.185,0,.191],r:.034,foot:.083,c:green,claw:coal});
    b.muzzle=[.429,.179];
  }
};

/* ---- Komodo dragon ---- */
const DRAKE = '#5F5A4C', DRAKE_D = '#35322C', DRAKE_L = '#8A7F62', TAWNY = '#B8A067';
const komodo_dragon: RigSpec = {
  size: 0.62, len: 2.45, young: 0.28, female: 0.85,
  plan: { skin: 'hide', walk: 'sprawl', run: 'sprawl', tailUp: 0.3, eat: 'gnaw', sleep: ['prone'], sit: 'sternal', neckMax: 1, headDown: 0, walkNeck: -0.1, runNeck: -0.1, tail: 'still', tailRun: 0, heave: 0, shy: 0.85, look: 0.9, waterline: 0.8, swimPitch: 0.03, stride: 1.3,
    pose: (j, c) => { const t = j.at('tongue'); if (t < 0) return; const q = (c.t / 3.1 + c.seed) % 1; j.sx[t] = q < 0.16 && c.act !== 'sleep' ? 0.6 + 0.4 * Math.sin(q * 140) : 0.02; } },
  build(b) {
    const skin = shade(DRAKE_L, DRAKE, DRAKE_D, 35, 125);
    b.part('torso', null, [0, 0.27, 0], s => { s.hull([[-0.48, 0.36, 0.17, 0.12], [-0.34, 0.41, 0.12, 0.19], [-0.05, 0.435, 0.09, 0.235], [0.22, 0.42, 0.11, 0.2], [0.4, 0.37, 0.16, 0.13]], skin); for (const x of [0.33, 0.27]) s.stamp(stripe([[x + 0.02, 0.45], [x - 0.02, 0.28], [x + 0.02, 0.12]], [0.018, 0.026, 0.018]), DRAKE_D);
      for (const [x, y] of [[-0.36, 0.34], [-0.22, 0.38], [-0.08, 0.37], [0.06, 0.38], [0.18, 0.36]]) s.stamp(stripe([[x + 0.03, y + 0.06], [x, y - 0.05], [x + 0.02, y - 0.14]], [0.05, 0.034, 0]), DRAKE_L, { min: 0.25 }); });
    b.part('neck', 'torso', [0.36, 0.28, 0], s => { s.limb([[0.32, 0.275, 0.108, 0.108], [0.45, 0.295, 0.094, 0.096], [0.56, 0.325, 0.088, 0.09], [0.68, 0.38, 0.075, 0.075]], skin, { seg: 8, caps: 'none' }); for (const [x, y] of [[0.43, 0.29], [0.52, 0.31], [0.61, 0.35]]) s.stamp(stripe([[x + 0.0, y + 0.1], [x - 0.012, y], [x + 0.03, y - 0.1]], [0.01, 0.02, 0.014]), DRAKE_D); });
    b.part('head', 'neck', [0.68, 0.38, 0], s => s.hull([[0.61, 0.445, 0.315, 0.08], [0.71, 0.475, 0.315, 0.112], [0.82, 0.458, 0.322, 0.1], [0.98, 0.415, 0.326, 0.07], [1.035, 0.388, 0.335, 0.04]], (a, i) => (a > 125 ? DRAKE_L : i > 1 ? TAWNY : a < 60 ? DRAKE_L : DRAKE), { seg: 8 }).stamp(stripe([[0.68, 0.362], [1.03, 0.358]], [0.012, 0.008]), DRAKE_D).gaze(0.84, 0.415, 0.011));
    b.part('tongue', 'head', [1.0, 0.355, 0], s => s.sheet([[[1.0, 0.355, 0.006], [1.0, 0.355, -0.006], [1.1, 0.35, 0]], [[1.09, 0.35, 0], [1.17, 0.34, 0.025], [1.12, 0.348, 0]], [[1.09, 0.35, 0], [1.17, 0.34, -0.025], [1.12, 0.348, 0]]], '#F0C93A'));
    b.part('tail', 'torso', [-0.42, 0.28, 0], s => s.hull([[-0.86, 0.29, 0.12, 0.068], [-0.62, 0.33, 0.13, 0.1], [-0.4, 0.36, 0.16, 0.13]], skin));
    b.part('tail2', 'tail', [-0.86, 0.2, 0], s => s.hull([[-1.24, 0.17, 0.055, 0.036], [-1.05, 0.23, 0.085, 0.052], [-0.85, 0.29, 0.12, 0.068]], skin, { seg: 6 }));
    b.part('tail3', 'tail2', [-1.24, 0.115, 0], s => s.hull([[-1.62, 0.05, 0.025, 0.006], [-1.42, 0.11, 0.033, 0.024], [-1.23, 0.17, 0.055, 0.036]], skin, { seg: 6 }));
    sprawlLeg(b, 'front', { hip: [0.27, 0.28, 0.13], knee: [0.2, 0.27, 0.3], sole: [0.27, 0, 0.34], r: 0.064, foot: 0.14, c: DRAKE, claw: DRAKE_D });
    sprawlLeg(b, 'hind', { hip: [-0.34, 0.28, 0.12], knee: [-0.24, 0.28, 0.31], sole: [-0.33, 0, 0.36], r: 0.076, foot: 0.16, c: DRAKE, claw: DRAKE_D });
    b.muzzle = [1.02, 0.33];
  },
};

/* ---- Aldabra giant tortoise ---- */
const SHELL = '#5D5548', SHELL_L = '#857A64', HORN = '#3F3A34', LIMB = '#7A7264';
const giant_tortoise: RigSpec = {
  size: 0.3, len: 1.25, young: 0.16,
  plan: { skin: 'hide', walk: 'lateral', run: 'lateral', sleep: ['prone'], sit: 'sternal', headDown: 0, neckMax: 1.8, walkNeck: -0.2, runNeck: -0.2, tail: 'still', tailRun: 0, heave: 0.035, stride: 0.75, shy: 0.92, look: 0.9, waterline: 0.75, swimPitch: 0,
    // Trouble: head and forelegs go in, and the door is shut.
    pose: (j, c) => { const n = j.rig.neck[0], k = c.p.ears; j.ox[n] = -0.2 * k; j.oy[n] = -0.03 * k; j.rz[n] -= 0.25 * k; } },
  build(b) {
    b.part('torso', null, [0, 0.36, 0], s => {
      s.hull([[-0.52, 0.3, 0.17, 0.2, 0.3], [-0.44, 0.44, 0.145, 0.33, 0.3], [-0.22, 0.62, 0.13, 0.41, 0.26], [0.04, 0.67, 0.13, 0.42, 0.24], [0.28, 0.57, 0.14, 0.38, 0.28], [0.44, 0.4, 0.19, 0.27, 0.35], [0.5, 0.32, 0.23, 0.16, 0.4]], a => (a > 112 ? '#9A8D70' : SHELL), { seg: 10 });
      // Scutes as raised plates, each a shade lighter than the seams between them.
      const cut = (p: V2[], from: 'side' | 'top', c = SHELL_L) => s.stamp(p, c, { from, min: 0.16, eps: 0.014 });
      for (const [x0, x1, w0, w1] of [[-0.4, -0.22, 0.09, 0.14], [-0.19, 0.01, 0.15, 0.16], [0.04, 0.22, 0.16, 0.13], [0.25, 0.4, 0.12, 0.07]]) cut([[x0, -w0], [x1, -w1], [x1 + 0.015, 0], [x1, w1], [x0, w0], [x0 + 0.015, 0]], 'top');
      for (const [x0, x1, t0, t1] of [[-0.42, -0.25, 0.1, 0.17], [-0.22, -0.01, 0.18, 0.19], [0.02, 0.21, 0.19, 0.165], [0.24, 0.38, 0.155, 0.1]]) for (const z of [1, -1]) cut([[x0, t0 * z], [x1, t1 * z], [x1 * 0.98, (t1 + 0.165) * z], [x0 * 0.98, (t0 + 0.165) * z]], 'top', '#776C58');
    });
    b.part('neck', 'torso', [0.4, 0.29, 0], s => s.limb([[0.36, 0.27, 0.075, 0.07], [0.52, 0.32, 0.058, 0.053], [0.64, 0.43, 0.05, 0.045]], LIMB, { caps: 'none' }));
    b.part('head', 'neck', [0.63, 0.43, 0], s => s.limb([[0.6, 0.44, 0.048, 0.046], [0.67, 0.455, 0.064, 0.058], [0.75, 0.44, 0.05, 0.044], [0.79, 0.425, 0.026, 0.026]], (_, i) => (i > 1 ? HORN : LIMB), { seg: 7 }).gaze(0.725, 0.462, 0.01));
    b.part('tail', 'torso', [-0.48, 0.24, 0], s => s.limb([[-0.46, 0.25, 0.035], [-0.56, 0.17, 0.01]], LIMB, { seg: 5 }));
    pawLeg(b, 'front', { x: 0.3, y: 0.27, k: 0.16, z: 0.25, top: 0.1, wide: 0.075, arm: 0.075, bone: 0.066, paw: 0.062, toe: 1.25, foot: 0.03, up: LIMB, low: bands(LIMB, LIMB, HORN), seg: 7 });
    pawLeg(b, 'hind', { x: -0.31, y: 0.26, k: 0.15, z: 0.24, top: 0.1, wide: 0.08, arm: 0.075, bone: 0.068, paw: 0.066, toe: 1.1, flat: true, back: -0.02, foot: 0, up: LIMB, low: bands(LIMB, LIMB, HORN), seg: 7 });
    b.muzzle = [0.79, 0.4];
  },
};
// A sprawling synapsid. The sail follows the ribs. The long, tapering
// tail bends in three sections and carries through the turn.
const dimetrodon: RigSpec = {
  size: 0.88, len: 3.49, young: 0.224, female: 0.901,
  plan: { skin: 'hide', walk: 'sprawl', run: 'sprawl', tailUp: 0.233, eat: 'gnaw', sleep: ['prone'], sit: 'sternal', neckMax: 1, headDown: -0.11, walkNeck: -0.1, runNeck: -0.095, tail: 'still', tailRun: 0.09, heave: 0.028, stride: 0.848, waterline: 0.824, look: 0.833 },
  build(b) {
    const dark = '#553C38', clay = '#9D6644', light = '#DEB776', skin = shade(dark, clay, light, 51, 118);
    const k = b.v.young ? 0.51 : 1;
    b.part('torso', null, [0, 0.417, 0], s => {
      s.hull([[-0.753, 0.57, 0.299, 0.139], [-0.607, 0.694, 0.169, 0.271], [-0.273, 0.79, 0.136, 0.366], [0.097, 0.766, 0.129, 0.344], [0.451, 0.681, 0.156, 0.272], [0.619, 0.594, 0.301, 0.184]], skin);
      const sail: V2[] = [[-0.729, 0.519], [-0.732, 0.683], [-0.648, 0.976], [-0.539, 1.289], [-0.346, 1.518], [-0.139, 1.651], [0.095, 1.689], [0.296, 1.606], [0.476, 1.381], [0.572, 1.1], [0.605, 0.773], [0.627, 0.527]];
      s.plate(sail.map(([x, y]): V2 => [x, y - 0.514]), [0, 0.514, 0], [1, 0, 0], [0, k, 0], '#CD5830', { thick: 0.034, round: true });
      sail.slice(1, -1).forEach(([x, y], i) => {
        const y1 = 0.514 + (y - 0.514) * k;
        s.tube([[x * 0.9, 0.555, 0], [x * 0.95, 0.525 + (y1 - 0.525) * 0.66, 0], [x, y1, 0]], [0.042, 0.029, 0.02], i % 2 ? '#ED993A' : '#912D2B', 5);
        if (i > 0) {
          const [x0, y0] = sail[i];
          s.tube([[x0, 0.514 + (y0 - 0.514) * k, 0], [x, y1, 0]], [0.024, 0.024], '#6A2424', 5);
        }
      });
      for (let i = 0; i < 8; i++) {
        const x = -0.584 + i * 0.154;
        s.stamp(stripe([[x, 0.786], [x - 0.051, 0.479], [x + 0.034, 0.224]], [0.076, 0.082, 0]), light, { min: 0.45 });
      }
    }, { tag: b.v.young ? 'smallSail' : '' });
    b.part('neck', 'torso', [0.494, 0.449, 0], s => s.limb([[0.398, 0.462, 0.202], [0.645, 0.484, 0.174], [0.815, 0.539, 0.14]], skin));
    b.part('head', 'neck', [0.748, 0.54, 0], s => {
      s.hull([[0.649, 0.633, 0.437, 0.093], [0.867, 0.753, 0.388, 0.164], [1.058, 0.746, 0.41, 0.155], [1.238, 0.637, 0.419, 0.129], [1.32, 0.571, 0.398, 0.091], [1.357, 0.44, 0.391, 0.042]], skin);
      s.gaze(0.978, 0.614, 0.054, '#EFB444').gaze(0.985, 0.615, 0.029).gaze(1.261, 0.543, 0.018);
      for (const z of [-1, 1]) for (let i = 0; i < 7; i++) {
        const x = 1.283 - i * 0.051;
        s.tube([[x, 0.453, z * (0.076 + 0.007 * i)], [x - 0.014, i === 2 ? 0.296 : 0.367, z * (0.069 + 0.007 * i)]], [0.023, 0.001], PALE, 4);
      }
    });
    b.part('jaw', 'head', [0.85, 0.403, 0], s => s.limb([[0.819, 0.427, 0.09, 0.113], [1.055, 0.363, 0.059, 0.101], [1.305, 0.36, 0.036, 0.059]], a => a < 52 ? '#AB4C40' : light));
    b.part('tail', 'torso', [-0.648, 0.438, 0], s => s.limb([[-0.627, 0.431, 0.184, 0.182], [-0.862, 0.377, 0.152], [-1.236, 0.287, 0.104]], skin));
    b.part('tail2', 'tail', [-1.185, 0.306, 0], s => s.limb([[-1.163, 0.297, 0.102], [-1.428, 0.253, 0.091], [-1.752, 0.182, 0.041]], bands(clay, dark)));
    b.part('tail3', 'tail2', [-1.715, 0.19, 0], s => s.limb([[-1.683, 0.194, 0.051], [-1.94, 0.132, 0.033], [-2.16, 0.117, 0.004]], bands(clay, dark)));
    sprawlLeg(b, 'front', { hip: [0.397, 0.42, 0.164], knee: [0.291, 0.346, 0.422], sole: [0.451, 0, 0.476], r: 0.098, foot: 0.216, c: clay, claw: dark });
    sprawlLeg(b, 'hind', { hip: [-0.507, 0.411, 0.173], knee: [-0.326, 0.373, 0.458], sole: [-0.483, 0, 0.506], r: 0.114, foot: 0.223, c: clay, claw: dark });
    b.muzzle = [1.337, 0.355];
  },
};

export const OTHERS: Partial<Record<SpeciesId, RigSpec>> = { giant_anteater, capybara, kangaroo:hopper(false), wallaby:hopper(true),
  saltwater_crocodile:crocodilian('estuary'),spectacled_caiman:crocodilian('caiman'),
  crocodile:crocodilian('nile'), alligator:crocodilian('alligator'), marine_iguana, gharial:crocodilian('gharial'), komodo_dragon, giant_tortoise, dimetrodon };
