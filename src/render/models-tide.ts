// The holdfasts sit just under the surface of a shallow pool, or on
// the floor of a tank. Kelp and grasses flex in the same current as the
// other marine plants. Shells, encrusted stone and corallines stay rigid.
import type { Grow } from './models-trees.ts';
import { blend, ramp, rgb, shade, type Plant } from './models-foliage.ts';
import { lathe, orb, pipe, rod, TAU, type Tones, type V3 } from './models-util.ts';
import { jade, ray, rosette } from './models-wild.ts';

const olive: Tones = ['#DAA836', '#938427', '#473117'];
const red: Tones = ['#EB6939', '#AD2443', '#521136'];
const plum: Tones = ['#FB9AAD', '#BF4F95', '#77366B'];

const seaPalm: Grow = (k, v, _s, r) => {
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4 + v,
      mid = ray(a, (0.156 * j) / 6, 0.113),
      p = ray(a, 0.047, 0.199 + r() * 0.14, mid);
    k.add(pipe([ray(a, (0.15 * j) / 6, 0), mid, p], [0.016, 0.01, 0.015], 4), '#77621D');
    for (let i = 0; i < 11; i++) {
      const d = a + i * 2.4,
        end = ray(d, 0.08 + 0.063 * r(), -0.014 - 0.168 * r(), p);
      k.frond('ribbon', [p, ray(d, 0.054, 0.05, p), ray(d, 0.098, 0.006, p), end], [0.008, 0.018, 0.019, 0.006], ramp(olive, 0.18), {
        tip: ramp(olive, 0.51 + 0.47 * r()),
      });
    }
  }
};
const grass: Grow = (k, v, _s, r) => {
  const t: Tones = ['#A9D667', '#518942', '#195C47'];
  for (let j = 0; j < 4; j++) rosette(k, r, 22, 0.174, 0.34, 0.013, v === 1 ? jade : t, 'ribbon', ray(j * 2.4, (0.158 * j) / 4, 0));
  for (let i = 0; i < 12; i++) {
    const p = ray(i * 2.4, 0.18 * r(), 0.086),
      a = 2.4 * i + v;
    k.frond('grass', [p, ray(a, 0.05, 0.17, p), ray(a, 0.11, 0.18, p)], 0.065, ramp(t, 0.4), { tip: ramp(t, 0.91) });
  }
};

const boa: Grow = (k, v, _s, r) => {
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4 + v,
      d = (0.146 * j) / 6,
      h = 0.38 + r() * 0.24;
    const pt = (t: number) => ray(a + Math.sin(t * 4) * 0.36, d + 0.126 * t * t, h * t);
    k.frond('ribbon', [pt(0), pt(0.27), pt(0.49), pt(0.81), pt(1)], 0.031, ramp(olive, 0.08), { tip: ramp(olive, 0.94) });
    for (let i = 0; i < 11; i++) {
      const t = 0.17 + i * 0.069,
        p = pt(t),
        dir = a + (i % 2 ? -1 : 1) * 1.27;
      const end = ray(dir, 0.083 * (1.4 - t), 0.068 + 0.062 * r(), p);
      k.frond('bladder', [p, end], 0.039, ramp(olive, 0.36), { tip: ramp(olive, 0.66 + 0.29 * r()) });
      if (i % 4 === 1) k.add(orb(0.013, 5, 2), '#C09824', { p: ray(dir, 0.044, 0.051, p), s: [1, 1.48, 1] });
    }
  }
};

const irish: Grow = (k, v, _s, r) => {
  for (let j = 0; j < 27; j++) {
    const a = j * 2.4 + v,
      p = ray(a, 0.203 * Math.sqrt(j / 27), 0),
      h = 0.119 + r() * 0.093;
    const tip = ray(a, 0.058, 0.54 * h, p);
    k.frond('ribbon', [p, tip], [0.013, 0.029], ramp(red, 0), { tip: ramp(red, 0.62) });
    for (let i = 0; i < 4; i++) {
      const turn = a + (i - 1.5) * 0.92,
        end = ray(turn, 0.07, 0.56 * h, tip);
      k.frond('fan', [tip, ray(turn, 0.043, h * 0.32, tip), end], [0.016, 0.046, 0.032], ramp(red, 0.27), {
        tip: ramp(red, 0.53 + 0.42 * r()),
      });
    }
  }
};

const coralline: Grow = (k, v, _s, r) => {
  for (let j = 0; j < 11; j++) {
    const a = j * 2.4 + v,
      p = ray(a, 0.23 * Math.sqrt(j / 13), 0),
      mid = ray(a, 0.046, 0.107, p),
      tip = ray(a, 0.071, 0.143 + r() * 0.084, p);
    k.add(pipe([p, mid, tip], [0.022, 0.014, 0.006], 4), plum[1]);
    for (const sign of [-1, 1]) {
      const turn = a + sign * 1.22,
        end = ray(turn, 0.067, 0.065, mid);
      k.add(rod(mid, end, 0.011, 4, 0.008), plum[0]);
      for (const fork of [-0.46, 0.46]) {
        const q = ray(turn + fork, 0.034, 0.046 + r() * 0.026, end);
        k.add(rod(end, q, 0.009, 3, 0.004), fork < 0 ? plum[1] : plum[0]);
      }
    }
    k.add(orb(0.014, 5, 2), '#FFD3CC', { p: tip });
  }
};

function rock(k: Plant, v: number) {
  k.dress(
    lathe(
      [
        [0.264, 0],
        [0.306, 0.052],
        [0.261, 0.118],
        [0.196, 0.151],
        [0, 0.159],
      ],
      10,
      { wob: 0.105, stagger: true, seed: v },
    ),
    (x, y, z, up) => blend(rgb('#282834'), rgb('#877169'), 0.16 + 0.42 * up + 0.17 * Math.sin(x * 61 + y * 19 - z * 28)),
  );
  for (let j = 0; j < 12; j++) {
    const a = j * 2.4 + v;
    k.add(orb(0.02, 4, 2), j % 2 ? '#909752' : '#826456', { p: ray(a, 0.269, 0.089), s: [1.43, 0.8, 1.32] });
  }
}
const stars: Grow = (k, v, _s, r) => {
  rock(k, v);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + v,
      p = ray(a, 0.137, 0.157),
      col = ['#EF622C', '#AA416D', '#F7952C'][(v + i) % 3];
    k.add(orb(0.052, 6, 2), col, { p: ray(0, 0, -0.018, p), s: [1, 0.62, 1] });
    for (let j = 0; j < 5; j++) {
      const d = a + 0.11 + (TAU * j) / 5,
        bend = d + r() * 0.51 - 0.32;
      const m = ray(d, 0.064, 0.012, p),
        tip = ray(bend, 0.126, -0.006 - 0.023 * Math.cos(a - d), p);
      k.add(pipe([p, m, tip], [0.033, 0.022, 0.003], 5), col);
      k.add(rod(ray(d, 0.02, 0.034, p), ray(d, 0.072, 0.03, p), 0.004, 3, 0.003), '#FFD295');
    }
  }
};
const pool: Grow = (k, v, _s, r) => {
  rock(k, v);
  for (let j = 0; j < 4; j++) {
    const a = j * 2.4 + v,
      p = ray(a, (0.167 * j) / 4 + 0.044, 0.174),
      col = j % 2 ? '#44134C' : '#211132';
    k.add(orb(0.065, 6, 3), col, { p: ray(0, 0, -0.061, p) });
    for (let i = 0; i < 38; i++) {
      const d = i * 2.4,
        l = 0.089 + r() * 0.037,
        y = 1 - (i + 0.5) / 38,
        span = l * Math.sqrt(1 - y * y);
      k.add(rod(p, ray(d, span, y * l, p), 0.013, 3, 0.001), i % 4 ? col : '#76346F');
    }
  }
};
const shells: Grow = (k, v, _s, r) => {
  rock(k, v);
  for (let i = 0; i < 25; i++) {
    const a = i * 2.4 + v,
      p = ray(a, 0.231 * Math.sqrt(i / 25), 0.12 + r() * 0.024);
    k.dress(
      lathe(
        [
          [0.011, 0],
          [0.033, 0.062],
          [0.032, 0.091],
          [0, 0.117],
        ],
        5,
        { rib: 0.25 },
      ),
      (_x, _y, _z, up) => shade(rgb(i % 2 ? '#414578' : '#253747'), 0.97 + 0.55 * up),
      { p, s: [1, 0.93, 0.7], r: [0.45 + r() * 0.3, a, 0.446 * r()] },
    );
  }
};

/** Bivalves in low mounds of sand. A pair of short siphons shows
 * where the live shell is buried. The centre is left for the visitor. */
const clamBed:Grow=(k,v,_s,r)=>{
  const sand=['#998074','#D0B88D','#B8A385','#DAC9A6'];
  // Open bottoms sit below the sand. Keep the pale lip on each valve,
  // spending the finer radial ribs on the shell the animal uncovers.
  for(let j=0;j<5;j++){
    const a=j*2.399+v*.95,x=Math.cos(a),z=Math.sin(a);
    const d=.147+.053*r(),w=.096+.021*r(),h=.021+r()*.014;
    const p=ray(a,d,h);
    k.add(lathe([[w,-.011],[w*.62,.019],[0,.025]],6),sand[j%4],
      {p:ray(a,d,0),s:[1.26,1,.871],r:[0,a,0]});
    k.add(orb(.047,6,2),'#7B5234',{p:ray(a,d,h-.015),s:[1.19,.367,.832],r:[.1,a,.06]});
    for(const side of [-1,1]){
      const q={p,s:[1.19,1,.871] as V3,r:[side*.534,a,-.157] as V3};
      k.add(lathe([[.054,.001],[.047,.012]],8,{rib:.082}),side>0?'#D6B67E':'#F9D688',q);
      k.add(lathe([[.047,.012],[.028,.026],[0,.032]],8,{rib:.082}),side>0?'#EEE3C8':'#C2844C',q);
      k.add(lathe([[.013,.016],[.009,.039],[.012,.048]],5),'#BA7951',
        {p:[p[0]+side*.011*x,h,p[2]+side*.011*z]});
    }
  }
  for(let i=0;i<13;i++){
    const p=ray(i*2.4+v,.244*r()+.063,.004);
    k.add(orb(.013+r()*.017,5,2),sand[i%4],{p,s:[1.19,.472,1.28]});
  }
};

export const TIDE = {
  clam_bed:clamBed,
  sea_palm: seaPalm,
  surfgrass: grass,
  irish_moss: irish,
  feather_boa_kelp: boa,
  coralline,
  sea_stars: stars,
  urchin_pool: pool,
  mussel_bed: shells,
} satisfies Record<string, Grow>;
