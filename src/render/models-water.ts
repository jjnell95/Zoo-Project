// Marsh plants, eelgrass and the plants that were here before flowers.
import { lathe, pipe, TAU, type Tones, type V3 } from './models-util.ts';
import { waterLily } from './models-pond.ts';
import { by, type Grow } from './models-trees.ts';
import { ramp, rgb } from './models-foliage.ts';

const papyrus: Grow = (k, v, s, r) => {
  const n=[8,7,9][v], T=by<Tones>(s,['#CCD974','#84A149','#476B33'],['#BBCA62','#679449','#345E30'],
    ['#DAC16D','#A08B47','#69592C'],['#DFCC96','#B19761','#715A34']);
  for(let i=0;i<n;i++){
    const a=i*2.4+v, d=.034+.152*Math.sqrt(i/n), h=.395+r()*.285;
    const x=Math.cos(a)*d,z=Math.sin(a)*d;
    const top:V3=[x*1.52+.025,h,z*1.58];
    k.dress(pipe([[x,0,z],[x*1.21,h*.7,z*1.23],top],[.015,.009,.007],3),(_x,y)=>ramp(T,.16+y*.84));
    const radius=.123+r()*.057;
    for(let j=0;j<12;j++){
      const u=a+j*2.399, c=Math.cos(u), q=Math.sin(u), reach=radius*(.54+.53*r()), lift=.056+r()*.061;
      k.frond('tuft',[top,[top[0]+reach*.48*c,h+lift,top[2]+reach*.48*q],
        [top[0]+reach*c,h+lift*.47-.066*r(),top[2]+reach*q]],[.004,.032,.017],ramp(T,.39+.28*r()),
        {tip:ramp(T,.62+.36*r()),n:[c*.41,1,q*.41]});
    }
  }
};

const seagrass: Grow = (k, v, _s, r) => {
  const T: Tones = ['#A5E07E', '#57AE66', '#246F50'], n = [9, 8, 10][v]; for (let i = 0; i < n; i++) { const a = i * 2.4, R = 0.2 * Math.sqrt(i / n), x = Math.cos(a) * R, z = Math.sin(a) * R, h = 0.38 + r() * 0.1, u = r() * 0.4; k.frond('grass', [[x, 0, z], [x + 0.04, h * 0.6, z + 0.03], [x + 0.13, h, z + 0.08]], 0.12, ramp(T, 0.1 + u), { tip: ramp(T, 0.6 + u) }); }
};

const cycad: Grow = (k, v, s, r) => {
  const h = [0.22, 0.15, 0.27][v], n = [17, 16, 16][v], T = by<Tones>(s, ['#A4DC5C', '#58A745', '#21622F'], ['#86C852', '#40903E', '#17532A'], ['#93BE50', '#4E8A3C', '#1E522A'], ['#84B252', '#42803C', '#1B4E2A']);
  k.dress(lathe([[0.11, -0.01], [0.13, h * 0.25], [0.1, h * 0.45], [0.125, h * 0.65], [0.09, h * 0.85], [0.05, h]], 9, { stagger: true, rib: 0.1 }), (x, y, z) => { const m = 0.75 + 0.3 * Math.abs(Math.sin(y * 40 + Math.atan2(z, x) * 3)); return [0.24 * m, 0.14 * m, 0.075 * m]; });
  for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.2, ring = i / n, L = 0.36, lift = 1.2 - ring * 0.95, c = Math.cos(a), q = Math.sin(a), at = (t: number): V3 => [c * (0.02 + L * t), h - 0.01 + L * (Math.tan(Math.min(1.1, lift)) * t * 0.62 - t * t * 0.72), q * (0.02 + L * t)], u = 0.65 - ring * 0.45 + r() * 0.2; k.frond('fern', [at(0), at(0.35), at(0.7), at(1)], 0.082, ramp(T, u - 0.2), { tip: ramp(T, u + 0.25) }); }
  if (v !== 1) k.add(lathe([[0.03, 0], [0.058, 0.05], [0.042, 0.12], [0, 0.18]], 8, { stagger: true, wob: 0.06 }), '#F09A3A', { p: [0, h - 0.02, 0] });
};

const horsetail: Grow = (k, v, s, r) => {
  const n = [8, 7, 9][v], T = by<Tones>(s, ['#B7E67C', '#6FB35A', '#347A46'], ['#9AD46A', '#55A050', '#266A3E'], ['#C3C765', '#8AA04C', '#4E7038'], ['#C6BE7A', '#94945A', '#5C6A42']);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + v, R = 0.17 * Math.sqrt(i / n), x = Math.cos(a) * R, z = Math.sin(a) * R, h = (0.62 + r() * 0.2) * (i % 4 === 3 ? 0.6 : 1), at = (t: number): V3 => [x * (1 + 0.35 * t), h * t, z * (1 + 0.35 * t)]; k.dress(pipe([at(0), at(1)], [0.021, 0.013], 5), (_x, y) => (((y / h) * 5) % 1 < 0.12 ? rgb('#2E4A3A') : ramp(T, 0.45)));
    for (let j = 1; j <= 5; j++) { const t = j / 5.4; k.bunch('puff', at(t), 0.13 * (1.12 - t * 0.7), ramp(T, 0.15 + t * 0.6 + r() * 0.2), [x * 2, 1, z * 2], j, 0.5); } k.dress(lathe([[0.012, 0], [0.024, 0.03], [0, 0.085]], 6), () => rgb(by(s, '#E8AE5E', '#C98448', '#B07040', '#94704E')), { p: [x * 1.35, h - 0.005, z * 1.35] });
  }
};

export const WATER = { papyrus, water_lily: waterLily, seagrass, cycad, horsetail } satisfies Record<string, Grow>;
