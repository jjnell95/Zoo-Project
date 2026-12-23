// Gorilla, orangutan and lemur. Drawn in metres.
import type { SpeciesId } from '../core/types.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, shade, type Shape } from './animals-rig.ts';
import { pawLeg } from './animals-limbs.ts';

const INK = '#231F24';

/* ---- western gorilla: high shoulders, long arms, weight on the knuckles ---- */
const JET = '#2E2A2F', JET_D = '#211E23', SILVER = '#9A9A9C', FACE = '#3F383B';
const gorilla: RigSpec = {
  size: 0.4, len: 1.6, young: 0.3, female: 0.76,
  plan: { walk: 'lateral', run: 'gallop', eat: 'hold', hand: [0.62, 0.86, 0.06], sit: 'upright', rear: 0.42, sleep: ['side'], headDown: -0.45, stoop: [0.35, 0.4], walkNeck: 0, runNeck: 0.05, neckMax: 1.5, tail: 'still', heave: 0.05, stride: 0.95, shy: 0.4, look: 1.1 },
  build(b) {
    const silver = b.v.male && !b.v.young;
    b.part('torso', null, [-0.2, 0.8, 0], s => s.hull([[-0.56, 0.66, 0.46, 0.1], [-0.48, 0.8, 0.36, 0.21], [-0.26, 0.98, 0.36, 0.265], [0, 1.18, 0.46, 0.32], [0.2, 1.33, 0.6, 0.34], [0.36, 1.3, 0.72, 0.27], [0.46, 1.14, 0.84, 0.13]], (a, i) => (silver && i > 0 && i < 4 && a < 80 ? SILVER : a > 115 ? JET_D : JET)), { tag: silver ? 'silver' : '' });
    b.part('neck', 'torso', [0.3, 1.14, 0], s => s.limb([[0.24, 1.12, 0.18, 0.18], [0.44, 1.26, 0.17, 0.155]], JET));
    b.part('head', 'neck', [0.42, 1.26, 0], s => {
      const c = silver ? 0.07 : 0;     // crest
      s.hull([[0.32, 1.42 + c, 1.16, 0.12], [0.43, 1.5 + c, 1.1, 0.155], [0.54, 1.44, 1.06, 0.15]], a => (silver && a < 40 ? '#5B3A2E' : JET), { seg: 8 });
      s.hull([[0.53, 1.375, 1.06, 0.13], [0.6, 1.36, 1.03, 0.115], [0.66, 1.26, 1.02, 0.1], [0.7, 1.19, 1.05, 0.075]], FACE, { seg: 8 });
      s.box(0.06, 0.03, 0.24, INK, [0.59, 1.365, 0]).box(0.03, 0.045, 0.085, INK, [0.665, 1.235, 0]).gaze(0.6, 1.325, 0.016, '#0F0C0E');
      for (const z of [1, -1]) s.box(0.045, 0.06, 0.02, FACE, [0.46, 1.32, 0.16 * z]);
    }, { tag: silver ? 'silver' : '' });
    pawLeg(b, 'front', { x: 0.26, y: 1.06, k: 0.6, z: 0.29, top: 0.17, wide: 0.12, arm: 0.105, bone: 0.082, paw: 0.082, toe: 1.1, foot: 0.08, up: JET, low: bands(JET, JET_D, JET_D) });
    pawLeg(b, 'hind', { x: -0.36, y: 0.6, k: 0.33, z: 0.17, top: 0.19, wide: 0.12, arm: 0.1, bone: 0.078, paw: 0.075, toe: 1.9, flat: true, back: -0.07, up: JET, low: bands(JET, JET_D, JET_D) });
    b.muzzle = [0.7, 1.09];
  },
};

/* ---- Bornean orangutan: a long red coat hung on long arms ---- */
const RED = '#B5552B', RED_D = '#86391F', RED_L = '#CC7440', HAND = '#4B3734';
const orangutan: RigSpec = {
  size: 0.32, len: 1.28, young: 0.32, female: 0.8,
  plan: { walk: 'lateral', run: 'lateral', eat: 'hold', hand: [0.5, 0.74, 0.05], sit: 'upright', rear: 0.38, sleep: ['side'], headDown: -0.4, stoop: [0.35, 0.4], walkNeck: 0, runNeck: 0, neckMax: 1.5, tail: 'still', heave: 0.09, stride: 0.95, shy: 0.4, look: 1.1 },
  build(b) {
    const lord = b.v.male && !b.v.young;
    b.part('torso', null, [-0.12, 0.6, 0], s => {
      s.hull([[-0.42, 0.52, 0.32, 0.09], [-0.35, 0.66, 0.24, 0.19], [-0.15, 0.82, 0.25, 0.24], [0.05, 0.96, 0.36, 0.255], [0.2, 1.0, 0.48, 0.22], [0.3, 0.88, 0.6, 0.11]], shade(RED_L, RED, RED_D, 40, 110));
      // Hanging locks along the flank, cut as one ragged paper edge.
      for (const z of [1, -1]) s.sheet([[[-0.4, 0.5, 0.14 * z], [-0.36, 0.22, 0.2 * z], [-0.28, 0.36, 0.22 * z], [-0.2, 0.18, 0.235 * z], [-0.12, 0.36, 0.24 * z], [-0.04, 0.24, 0.245 * z], [0.04, 0.42, 0.24 * z], [0, 0.66, 0.255 * z], [-0.2, 0.55, 0.245 * z]]], RED_D);
    });
    b.part('neck', 'torso', [0.16, 0.84, 0], s => s.limb([[0.12, 0.84, 0.17, 0.16], [0.28, 0.95, 0.13, 0.13]], RED));
    b.part('head', 'neck', [0.27, 0.95, 0], s => {
      s.hull([[0.18, 1.08, 0.88, 0.1], [0.27, 1.15, 0.84, 0.125], [0.36, 1.1, 0.84, 0.115]], shade(RED_L, RED, RED_D), { seg: 8 });
      if (lord) for (const z of [1, -1]) s.plate([[0, 0.09], [0.09, 0.08], [0.135, 0], [0.11, -0.1], [0, -0.14]], [0.36, 0.99, 0.07 * z], [-0.12, 0, 0.99 * z], [0.05, 1, 0], '#5D4643', { back: RED_D, bow: -0.25, thick: 0.012 });
      s.hull([[0.36, 1.07, 0.84, 0.095], [0.42, 1.04, 0.81, 0.085], [0.48, 0.95, 0.8, 0.075], [0.51, 0.9, 0.82, 0.05]], (_, i) => (i > 0 ? '#8A6B60' : '#5D4643'), { seg: 7 });
      s.sheet([[[0.44, 0.83, 0.05], [0.36, 0.68, 0], [0.44, 0.83, -0.05]], [[0.44, 0.83, 0.05], [0.36, 0.68, 0], [0.32, 0.84, 0.08]], [[0.44, 0.83, -0.05], [0.36, 0.68, 0], [0.32, 0.84, -0.08]]], RED_L).gaze(0.42, 1.01, 0.012);
    }, { tag: lord ? 'lord' : '' });
    const fringe = (x: number, y0: number, y1: number, z: number) => (s: Shape) => s.sheet([[[x - 0.05, y0, z], [x - 0.16, y1 + 0.1, z + 0.02], [x - 0.1, y1 + 0.08, z + 0.01], [x - 0.12, y1 - 0.02, z + 0.02], [x - 0.02, y1 + 0.04, z]]], RED_D);
    pawLeg(b, 'front', { x: 0.14, y: 0.8, k: 0.44, z: 0.21, top: 0.12, wide: 0.09, arm: 0.075, bone: 0.055, paw: 0.05, toe: 1.8, foot: 0.12, back: 0.02, up: RED, low: bands(RED, HAND, HAND), mark: fringe(0.12, 0.7, 0.4, 0.21), markLow: s => s.sheet([[[0.08, 0.44, 0.22], [0.05, 0.12, 0.225], [0.12, 0.2, 0.215], [0.16, 0.12, 0.21], [0.2, 0.24, 0.21]]], RED_D) });
    pawLeg(b, 'hind', { x: -0.27, y: 0.46, k: 0.25, z: 0.15, top: 0.13, wide: 0.09, arm: 0.075, bone: 0.054, paw: 0.05, toe: 2, flat: true, back: -0.06, up: RED, low: bands(RED, HAND, HAND) });
    b.muzzle = [0.5, 0.82];
  },
};

/* ---- ring-tailed lemur: the tail goes up like a flag ---- */
const DOVE = '#A39C96', DOVE_D = '#7C7571', CHALKY = '#F1ECE2';
const lemur: RigSpec = {
  size: 0.24, len: 0.96, young: 0.35,
  plan: { walk: 'lateral', run: 'bound', eat: 'hold', hand: [0.27, 0.33, 0.02], sit: 'upright', rear: 0.65, sleep: ['curl'], headDown: -0.3, walkNeck: 0, runNeck: -0.1, neckMax: 1.2, tail: 'sway', tailRest: 0.3, tailRun: 0.2, heave: 0.02, shy: 0.45, look: 1.3 },
  build(b) {
    b.part('torso', null, [0, 0.29, 0], s => s.hull([[-0.2, 0.35, 0.25, 0.03], [-0.165, 0.395, 0.215, 0.068], [-0.05, 0.38, 0.21, 0.072], [0.07, 0.355, 0.2, 0.066], [0.14, 0.33, 0.21, 0.048], [0.175, 0.29, 0.24, 0.022]], shade(DOVE_D, DOVE, CHALKY, 40, 110)));
    b.part('neck', 'torso', [0.13, 0.3, 0], s => s.limb([[0.1, 0.29, 0.06, 0.05], [0.19, 0.36, 0.045, 0.043]], shade(DOVE_D, DOVE, CHALKY, 60, 100)));
    b.part('head', 'neck', [0.18, 0.365, 0], s => {
      s.limb([[0.15, 0.378, 0.04, 0.045], [0.195, 0.38, 0.056, 0.058], [0.235, 0.368, 0.044, 0.042], [0.26, 0.358, 0.024, 0.022], [0.305, 0.345, 0.014, 0.014]], (a, i) => (i > 2 ? INK : a < 40 ? DOVE_D : CHALKY), { seg: 8 });
      s.stamp([[0.222, 0.4], [0.25, 0.385], [0.248, 0.355], [0.225, 0.352], [0.208, 0.375]], INK).gaze(0.233, 0.379, 0.012, '#E08A2B');
    });
    b.pair('ear', 'head', [0.18, 0.425, 0.035], s => s.leaf([0.18, 0.42, 0.035], [0.168, 0.478, 0.058], 0.045, [0.9, 0, 0.35], CHALKY, DOVE_D, { broad: 0.4, foot: 1 }), { chiral: true });
    b.part('tail', 'torso', [-0.18, 0.35, 0], s => s.limb([[-0.17, 0.35, 0.022], [-0.24, 0.39, 0.026], [-0.29, 0.44, 0.029], [-0.325, 0.5, 0.031], [-0.34, 0.565, 0.032]], bands(CHALKY, INK, CHALKY, INK), { seg: 5, caps: 'none' }));
    b.part('tail2', 'tail', [-0.34, 0.565, 0], s => s.limb([[-0.34, 0.565, 0.032], [-0.335, 0.63, 0.033], [-0.315, 0.695, 0.033], [-0.28, 0.75, 0.032], [-0.235, 0.795, 0.03], [-0.18, 0.82, 0.024], [-0.13, 0.82, 0.008]], (_, i) => (i > 4 || i % 2 ? INK : CHALKY), { seg: 5 }));
    pawLeg(b, 'front', { x: 0.1, y: 0.26, k: 0.155, z: 0.04, top: 0.042, wide: 0.026, arm: 0.022, bone: 0.016, paw: 0.017, toe: 1.7, up: DOVE, low: bands(DOVE, DOVE, INK) });
    pawLeg(b, 'hind', { x: -0.11, y: 0.3, k: 0.17, z: 0.046, top: 0.07, wide: 0.034, arm: 0.03, bone: 0.018, paw: 0.017, toe: 2.4, flat: true, back: -0.05, foot: -0.03, up: DOVE, low: bands(DOVE, DOVE, INK) });
    b.muzzle = [0.31, 0.33];
  },
};

export const APES: Partial<Record<SpeciesId, RigSpec>> = { gorilla, orangutan, lemur };
