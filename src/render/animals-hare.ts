import { blot, nosePad, shade, stripe, type Shape, type V3 } from './animals-rig.ts';
import { pawLeg } from './animals-limbs.ts';
import type { RigSpec } from './animals-motion.ts';

function prongs(s:Shape,young:boolean,female:boolean){
  const length=young?.245:female?.83:1,base='#71432E',amber='#B58554',ivory='#FCE3A8';
  for(const side of [-1,1]){
    const p=(x:number,y:number,z:number):V3=>[.318+x*length,.591+y*length,(.064+z*length)*side];
    const beam=[p(0,0,0),p(.004,.073,.054),p(-.048,.16,.142),p(-.096,.267,.224),p(-.02,.338,.238)];
    s.tube(beam,[.029,.025,.022,.017,.001],(_,i)=>[base,base,amber,amber,ivory][i],6);
    if(young)continue;
    s.tube([beam[1],p(.057,.142,.051),p(.108,.173,.037)],[.019,.012,.001],(_,i)=>i===2?ivory:amber);
    s.tube([beam[2],p(.009,.213,.16),p(.105,.25,.137)],[.018,.013,.001],(_,i)=>i===2?ivory:amber);
    s.tube([beam[3],p(-.106,.342,.208),p(-.12,.395,.177)],[.016,.011,.001],(_,i)=>i===2?ivory:amber);
    s.jointed([p(0,.019,.012),p(.002,.043,.026)],[.035,.033],base,8);
  }
}

// Only the snowshoe hare turns white in the short days (view-coat.ts).
function hare(horned:boolean,desert=false):RigSpec{return {
  size: horned?.231:desert?.17:.162,
  len: 1.062,
  young: 0.373,
  female: 1.068,
  plan: {
    walk: 'hop',
    run: 'hop',
    sleep: ['sternal', 'side'],
    sit: 'haunch',
    tail: 'still',
    tailRun: 0,
    walkNeck: 0.087,
    headDown: -0.681,
    stoop: [0.58, 0.24],
    stride: 1.067,
    look: 0.681,
    sentry: 0.237,
    rear: 0.682,
    pose(j, c) {
      const song=horned&&c.observing!==undefined?Math.sin(Math.PI*c.observing):0;
      if(song){j.rz[j.rig.head]+=.272*song;j.oy[j.rig.head]+=.017*Math.sin(c.t*23)*song;}
      const listening=desert?Math.sin(Math.PI*(c.observing??0)):0;
      j.rz[j.rig.head]+=.155*listening;
      const rest = c.p.still,
        time = c.t * 2.4 + c.seed * 9;
      for (const n of j.rig.ears) {
        const d = j.rig.parts[n].side;
        j.rx[n]+=song*d*.146;
        if(listening){
          j.rz[n]-=listening*(.31+.14*Math.sin(time+d));
          j.ry[n]+=listening*d*.57*Math.sin(time*1.6+d);
        }
        j.rz[n] += song*(-.28+.189*Math.sin(c.t*8+d)) + 0.72 * c.mv - 0.24 * c.p.rear + 0.46 * rest;
        j.ry[n] += d * (0.18 + 0.43 * Math.sin(time * 0.57 + d)) * (1 - c.mv) * (1 - rest);
      }
      j.oy[j.at('nose')] = 0.008 * Math.sin(time * 4.07) * (1 - rest);
    },
  },
  build(b) {
    const young = b.v.young,
      tag = young ? 'leveret' : horned&&!b.v.male?'doe':'',
      top = young ? '#915F49' : horned?'#724533':desert?'#6B5647':'#78533E',
      fur = young ? '#D3A577' : horned?'#D99447':desert?'#C7A478':'#B68357';
    const white = '#F3E2CD',
      tip = '#281D21',
      pale = '#D5B18B',
      skin = shade(top, fur, white, 51, 112);
    b.part(
      'torso',
      null,
      [0, 0.321, 0],
      (s) => {
        s.hull(
          [
            [-0.44, 0.397, 0.227, 0.11],
            [-0.361, 0.549, 0.137, 0.179],
            [-0.203, 0.593, 0.105, 0.203],
            [-0.039, 0.534, 0.103, 0.178],
            [0.119, 0.502, 0.109, 0.149],
            [0.239, 0.452, 0.158, 0.136],
            [0.294, 0.364, 0.227, 0.101],
          ],
          skin,
          { seg: 10 },
        );
        s.limb(
          [
            [-0.383, 0.299, 0.057],
            [-0.466, 0.315, 0.081],
            [-0.514, 0.405, 0.046],
          ],
          desert?shade(tip,tip,white,35,91):shade(top, white, white, 37),
        );
      },
      { tag },
    );
    b.part(
      'neck',
      'torso',
      [0.158, 0.367, 0],
      (s) =>
        s.limb(
          [
            [0.129, 0.292, 0.134, 0.134],
            [0.235, 0.402, 0.139, 0.128],
            [0.268, 0.503, 0.117, 0.103],
          ],
          skin,
          { seg: 8 },
        ),
      { tag },
    );
    b.part(
      'head',
      'neck',
      [0.273, 0.512, 0],
      (s) => {
        s.hull(
          [
            [0.178, 0.551, 0.443, 0.071],
            [0.269, 0.663, 0.404, 0.124],
            [0.364, 0.643, 0.377, 0.122],
            [0.448, 0.55, 0.412, 0.087],
            [0.514, 0.493, 0.42, 0.054],
          ],
          skin,
          { seg: 10 },
        );
        s.stamp(
          stripe(
            [
              [0.25, 0.531],
              [0.314, 0.591],
              [0.358, 0.592],
              [0.431, 0.563],
            ],
            [0.003, 0.015, 0.02, 0.005],
          ),
          white,
        );
        s.stamp(blot(0.361, 0.536, 0.055, 9, 0.031, 1.12, 0.896), top);
        s.gaze(0.36, 0.538, young ? 0.042 : 0.035);
        s.stamp(
          stripe(
            [
              [0.417, 0.468],
              [0.474, 0.45],
              [0.502, 0.447],
            ],
            [0.013, 0.024, 0.01],
          ),
          white,
        );
        if(horned)prongs(s,young,!b.v.male);
        if (s.fine)
          for (const d of [-1, 1])
            for (let i = 0; i < 4; i++) {
              const h = 0.445 + 0.007 * i;
              s.tube(
                [
                  [0.455, h, 0.066 * d],
                  [0.425 + i * 0.026, h + 0.031 * (i - 2), 0.238 * d],
                ],
                [0.002, 0.0007],
                white,
                3,
              );
            }
      },
      { tag },
    );
    b.pair(
      'ear',
      'head',
      [0.247, 0.592, 0.063],
      (s) => {
        const y = desert?(young?1.003:1.183):young?0.878:0.986;
        s.leaf([0.258, 0.577, 0.057], [0.107, y, 0.131], desert?.126:.104, [0.801, 0.09, 0.61], top, '#D6947C', { cup: 0.027, broad: 0.553 });
        s.leaf([desert?.143:.154, y - (desert?.147:.099), 0.106], [0.103, y + 0.007, 0.14], 0.069, [0.84, 0.08, 0.61], tip, tip, { cup: 0.012, broad: 0.381 });
      },
      { chiral: true, tag },
    );
    b.part('nose', 'head', [0.496, 0.477, 0], (s) => nosePad(s, 0.511, 0.474, 0.026));
    // Hind feet land level with the heels well behind the toes.
    pawLeg(b, 'front', {
      x: 0.157,
      y: 0.281,
      k: 0.148,
      z: 0.081,
      top: 0.078,
      arm: 0.039,
      bone: 0.022,
      paw: 0.039,
      toe: 1.93,
      up: fur,
      low: white,
      toes: white,
      tag,
    });
    b.leg('hind', {
      hip: [-0.233, 0.348, 0.105],
      knee: [-0.089, 0.178, 0.145],
      ankle: [-0.327, 0.052, 0.145],
      sole: [-0.327, 0, 0.145],
      bend: -1,
      inset: true,
      tag,
      upper: (s) =>
        s.limb(
          [
            [-0.317, 0.432, 0.133, 0.079],
            [-0.219, 0.334, 0.168, 0.106],
            [-0.135, 0.236, 0.106, 0.089],
            [-0.089, 0.17, 0.052, 0.058],
          ],
          skin,
          { z: [0.059, 0.099, 0.142, 0.145], seg: 8 },
        ),
      lower: (s) =>
        s.limb(
          [
            [-0.081, 0.187, 0.059, 0.057],
            [-0.192, 0.121, 0.061, 0.05],
            [-0.321, 0.047, 0.033, 0.043],
          ],
          pale,
          { z: 0.145 },
        ),
      foot: (s) => {
        s.hull(
          [
            [-0.371, 0.067, 0.013, 0.024],
            [-0.303, 0.081, 0.001, 0.046],
            [-0.138, 0.069, 0.001, 0.049],
            [-0.081, 0.044, 0.003, 0.02],
          ],
          white,
          { z: 0.145, seg: 7 },
        );
        for (let i = -1; i <= 1; i++)
          s.tube(
            [
              [-0.143, 0.038, 0.145 + 0.024 * i],
              [-0.074 - 0.013 * Math.abs(i), 0.024, 0.145 + 0.03 * i],
            ],
            [0.023, 0.017],
            white,
            5,
          );
      },
    });
    b.muzzle = [0.518, 0.43];
  },
};}
export const jackalope=hare(true);
export const HARES = { snowshoe_hare:hare(false), jackrabbit:hare(false,true) };
