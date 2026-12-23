// All sound is synthesised here: a small lounge combo that improvises, plus effects and a few animal voices.
// The combo never plays a written tune. It walks through chord changes and builds short motifs from chord tones, then varies them.
import type { AudioApi, Sfx } from '../core/game.ts';
import type { Sim, SpeciesId } from '../core/types.ts';

type Voice = 'low' | 'roar' | 'bark' | 'chirp' | 'honk' | 'whistle' | 'squeal' | 'growl' | 'bellow' | 'none';
const VOICE: Partial<Record<SpeciesId, Voice>> = {
  lion: 'roar', tiger: 'roar', jaguar: 'growl', cheetah: 'chirp', snow_leopard: 'growl', smilodon: 'growl', brown_bear: 'growl', polar_bear: 'growl', giant_panda: 'chirp',
  elephant: 'bellow', mammoth: 'bellow', hippo: 'low', white_rhino: 'low', bison: 'low', moose: 'bellow', camel: 'low', zebra: 'bark', gray_wolf: 'whistle', warthog: 'squeal',
  gorilla: 'low', orangutan: 'low', lemur: 'squeal', red_panda: 'chirp', ostrich: 'low', flamingo: 'honk', penguin: 'honk', peafowl: 'squeal', dodo: 'honk', crocodile: 'growl',
  dolphin: 'whistle', beluga: 'whistle', sea_lion: 'bark', sea_otter: 'squeal', triceratops: 'low', stegosaurus: 'low', diplodocus: 'low', tyrannosaurus: 'low', parasaurolophus: 'bellow', velociraptor: 'chirp', ankylosaurus: 'low', megatherium: 'low', thylacine: 'bark',
};

// Four-bar changes as semitone roots with chord colours, in a key chosen per chorus.
const CHANGES: [number, 'maj9' | 'min9' | 'dom13' | 'min6'][][] = [
  [[0, 'maj9'], [9, 'min9'], [2, 'min9'], [7, 'dom13']], [[0, 'min9'], [5, 'dom13'], [0, 'min9'], [10, 'maj9']],
  [[0, 'maj9'], [3, 'maj9'], [8, 'maj9'], [1, 'maj9']], [[0, 'min6'], [8, 'maj9'], [2, 'min9'], [7, 'dom13']], [[0, 'maj9'], [10, 'dom13'], [0, 'maj9'], [5, 'min6']],
];
const CHORD = { maj9: [0, 4, 7, 11, 14], min9: [0, 3, 7, 10, 14], dom13: [0, 4, 10, 14, 21], min6: [0, 3, 7, 9, 14] };
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

export function createAudio(): AudioApi {
  let ctx: AudioContext | null = null, master: GainNode, musicBus: GainNode, fxBus: GainNode, wet: ConvolverNode, noise: AudioBuffer;
  let musicVol = 0.5, fxVol = 0.7, nextBeat = 0, beat = 0, key = 57, changes = CHANGES[0], motif: { at: number; deg: number }[] = [], tempo = 96, callIn = 3, choruses = 0, mood = 60;
  const R = Math.random; // cosmetic only: sound never feeds back into the sim
  const pickOne = <T>(a: T[]) => a[Math.floor(R() * a.length)];

  function env(g: GainNode, t: number, peak: number, attack: number, decay: number) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); }
  function tone(bus: AudioNode, f: number, t: number, dur: number, vol: number, o: { type?: OscillatorType; to?: number; attack?: number; pan?: number; wet?: number; cut?: number } = {}) {
    const c = ctx!, osc = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); osc.type = o.type ?? 'sine'; osc.frequency.setValueAtTime(f, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    env(g, t, vol, o.attack ?? 0.004, dur); p.pan.value = o.pan ?? 0; let tail: AudioNode = osc;
    if (o.cut) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.cut; osc.connect(lp); tail = lp; }
    tail.connect(g); g.connect(p); p.connect(bus); if (o.wet) { const s = c.createGain(); s.gain.value = o.wet; p.connect(s); s.connect(wet); }
    osc.start(t); osc.stop(t + (o.attack ?? 0) + dur + 0.05); return osc;
  }
  function hiss(bus: AudioNode, t: number, dur: number, vol: number, freq: number, q = 1, pan = 0, to = 0) {
    const c = ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); f.Q.value = q;
    env(g, t, vol, 0.005, dur); p.pan.value = pan; s.connect(f); f.connect(g); g.connect(p); p.connect(bus); s.start(t, R()); s.stop(t + dur + 0.05);
  }
  // Vibraphone: a fundamental, a quiet fourth harmonic that dies fast, and motor tremolo.
  function vibes(m: number, t: number, vol: number, pan = 0.2) {
    const c = ctx!, trem = c.createGain(), lfo = c.createOscillator(), depth = c.createGain(); trem.gain.value = 0.8; lfo.frequency.value = 5.2; depth.gain.value = 0.2; lfo.connect(depth); depth.connect(trem.gain); trem.connect(musicBus); lfo.start(t); lfo.stop(t + 2.6);
    tone(trem, hz(m), t, 2.2, vol, { pan, wet: 0.5 }); tone(trem, hz(m) * 4, t, 0.25, vol * 0.18, { pan });
  }
  const bass = (m: number, t: number, len: number) => { tone(musicBus, hz(m), t, len, 0.26, { type: 'triangle', cut: 420, attack: 0.012 }); hiss(musicBus, t, 0.03, 0.02, 900); };
  const bongo = (t: number, hi: boolean, v: number) => tone(musicBus, hi ? 330 : 215, t, 0.14, v, { to: hi ? 270 : 170, pan: hi ? -0.35 : -0.15, wet: 0.15 });

  function newChorus() {
    changes = pickOne(CHANGES); if (choruses++ % 2 === 0) key = 53 + Math.floor(R() * 8); tempo = 84 + mood * 0.24 + R() * 8;
    // A motif is three to five onsets over two bars, on chord degrees that mostly move by step.
    let d = 2 + Math.floor(R() * 3); motif = []; let at = R() < 0.5 ? 0 : 0.5;
    while (at < 7 && motif.length < 5) { motif.push({ at, deg: d }); at += pickOne([0.5, 1, 1.5, 1.5, 2]); d = Math.max(0, Math.min(6, d + pickOne([-2, -1, -1, 1, 1, 2]))); }
  }
  function playBeat(b: number, t: number) {
    const spb = 60 / tempo, bar = Math.floor(b / 4) % 16, inBar = b % 4; if (b % 64 === 0) newChorus();
    const [rootOff, colour] = changes[Math.floor(bar / 1) % 4], notes = CHORD[colour], root = key + rootOff, sw = 0.62;
    if (inBar === 0) { bass(root - 24, t, spb * 1.4); if (R() < 0.8) for (const n of notes.slice(1, 4)) tone(musicBus, hz(root + n - 12), t + 0.01 * n / 4, spb * 3, 0.022, { type: 'triangle', cut: 1100, attack: 0.08, pan: -0.25, wet: 0.4 }); }
    if (inBar === 2) bass(root - 24 + (R() < 0.7 ? 7 : 12), t, spb * 0.9); if (inBar === 3 && R() < 0.4) bass(root - 24 + 10, t + spb * sw, spb * 0.3);
    hiss(musicBus, t, 0.05, 0.022, 6800, 0.8, 0.4); hiss(musicBus, t + spb * sw, 0.04, 0.012, 7600, 0.8, 0.4);
    if (inBar === 1 || inBar === 3) bongo(t, true, 0.07); if (R() < 0.55) bongo(t + spb * sw, false, 0.06); if (inBar === 3 && R() < 0.5) bongo(t + spb * 0.8, true, 0.045);
    // Eight bars of tune, four of answer, four of rest, so it stays background.
    const pos = b % 8, section = Math.floor(bar / 4);
    if (section !== 3) for (const n of motif) if (Math.floor(n.at) === pos) { const deg = section === 2 ? 6 - n.deg : n.deg, oct = Math.floor(deg / 5); if (R() < 0.9) vibes(root + notes[deg % 5] + 12 * oct + (section === 1 && R() < 0.3 ? 12 : 0), t + (n.at % 1 ? spb * sw : 0), 0.085 + R() * 0.02); }
    if (section === 3 && inBar === 0 && R() < 0.35) for (let i = 0; i < 4; i++) tone(musicBus, 1500 + R() * 900, t + 0.13 * i, 0.09, 0.012, { to: 2300 + R() * 700, pan: 0.7, wet: 0.7 }); // a bird somewhere
  }

  function voice(v: Voice, vol: number, pan: number, size = 1) {
    const t = ctx!.currentTime + 0.01, b = fxBus, k = 1 / Math.max(0.5, Math.min(2, size));
    if (v === 'roar') { tone(b, 130 * k, t, 1.3, vol, { type: 'sawtooth', to: 62 * k, attack: 0.18, cut: 620, pan, wet: 0.5 }); hiss(b, t, 1.1, vol * 0.5, 380, 1.5, pan, 180); }
    else if (v === 'growl') { for (let i = 0; i < 9; i++) tone(b, (92 + R() * 12) * k, t + i * 0.055, 0.07, vol * 0.7, { type: 'sawtooth', cut: 480, pan, wet: 0.3 }); }
    else if (v === 'low') { tone(b, 88 * k, t, 0.9, vol, { type: 'triangle', to: 70 * k, attack: 0.14, pan, wet: 0.5 }); tone(b, 176 * k, t, 0.7, vol * 0.3, { type: 'triangle', to: 138 * k, attack: 0.14, pan }); }
    else if (v === 'bellow') { tone(b, 240 * k, t, 0.35, vol * 0.5, { type: 'sawtooth', to: 520 * k, attack: 0.05, cut: 1500, pan, wet: 0.6 }); tone(b, 520 * k, t + 0.33, 0.6, vol * 0.45, { type: 'sawtooth', to: 300 * k, attack: 0.02, cut: 1400, pan, wet: 0.6 }); }
    else if (v === 'bark') for (let i = 0; i < 3; i++) { tone(b, 420, t + i * 0.2, 0.1, vol * 0.5, { type: 'square', to: 260, cut: 1200, pan, wet: 0.4 }); hiss(b, t + i * 0.2, 0.07, vol * 0.3, 900, 1.5, pan); }
    else if (v === 'honk') for (let i = 0; i < 2; i++) tone(b, 310 + i * 40, t + i * 0.19, 0.13, vol * 0.45, { type: 'square', to: 280, cut: 1300, pan, wet: 0.4 });
    else if (v === 'chirp') for (let i = 0; i < 4; i++) tone(b, 1300 + R() * 300, t + i * 0.1, 0.06, vol * 0.35, { to: 2100, pan, wet: 0.5 });
    else if (v === 'whistle') { tone(b, 900, t, 0.5, vol * 0.3, { to: 1500, attack: 0.05, pan, wet: 0.7 }); tone(b, 1500, t + 0.48, 0.5, vol * 0.25, { to: 1050, attack: 0.03, pan, wet: 0.7 }); }
    else if (v === 'squeal') { tone(b, 700, t, 0.22, vol * 0.3, { type: 'triangle', to: 1400, pan, wet: 0.5 }); tone(b, 1300, t + 0.2, 0.25, vol * 0.3, { type: 'triangle', to: 820, pan, wet: 0.5 }); }
  }

  const FX: Record<Exclude<Sfx, 'animal'>, (t: number) => void> = {
    click: t => tone(fxBus, 880, t, 0.05, 0.08, { type: 'triangle' }), open: t => { tone(fxBus, 440, t, 0.09, 0.08, { type: 'triangle' }); tone(fxBus, 660, t + 0.05, 0.1, 0.07, { type: 'triangle' }); }, close: t => { tone(fxBus, 560, t, 0.07, 0.07, { type: 'triangle' }); tone(fxBus, 420, t + 0.04, 0.09, 0.06, { type: 'triangle' }); },
    place: t => { tone(fxBus, 150, t, 0.16, 0.3, { to: 80 }); hiss(fxBus, t, 0.09, 0.1, 700); }, path: t => { hiss(fxBus, t, 0.09, 0.14, 1600, 0.7); tone(fxBus, 240, t, 0.05, 0.08); }, fence: t => { tone(fxBus, 520, t, 0.05, 0.12, { type: 'square', to: 380, cut: 1800 }); tone(fxBus, 470, t + 0.08, 0.05, 0.1, { type: 'square', to: 340, cut: 1800 }); },
    plant: t => { hiss(fxBus, t, 0.2, 0.1, 2600, 0.6, 0, 1200); tone(fxBus, 190, t + 0.04, 0.08, 0.12, { to: 130 }); }, demolish: t => { hiss(fxBus, t, 0.35, 0.22, 500, 0.6, 0, 160); tone(fxBus, 110, t, 0.25, 0.25, { to: 50 }); }, deny: t => { tone(fxBus, 196, t, 0.12, 0.12, { type: 'square', cut: 900 }); tone(fxBus, 165, t + 0.1, 0.16, 0.12, { type: 'square', cut: 900 }); },
    cash: t => { tone(fxBus, 1568, t, 0.12, 0.06); tone(fxBus, 2093, t + 0.06, 0.3, 0.06, { wet: 0.3 }); }, good: t => [0, 4, 9].forEach((n, i) => tone(fxBus, hz(72 + n), t + i * 0.09, 0.35, 0.09, { wet: 0.4 })), bad: t => [0, -3, -8].forEach((n, i) => tone(fxBus, hz(60 + n), t + i * 0.13, 0.35, 0.1, { type: 'triangle', wet: 0.4 })),
    birth: t => [0, 7, 4, 11, 14].forEach((n, i) => tone(fxBus, hz(76 + n), t + i * 0.08, 0.5, 0.07, { wet: 0.6 })), alarm: t => { for (let i = 0; i < 4; i++) tone(fxBus, i % 2 ? 620 : 780, t + i * 0.2, 0.19, 0.16, { type: 'square', cut: 1700 }); },
    win: t => [0, 4, 7, 11, 14, 19].forEach((n, i) => tone(fxBus, hz(65 + n), t + i * 0.12, 1.4, 0.1, { wet: 0.6 })), lose: t => [0, -2, -5, -9].forEach((n, i) => tone(fxBus, hz(62 + n), t + i * 0.28, 0.9, 0.12, { type: 'triangle', wet: 0.6 })), unlock: t => [0, 5, 10, 12].forEach((n, i) => tone(fxBus, hz(70 + n), t + i * 0.07, 0.6, 0.08, { wet: 0.5 })),
  };
  const setBus = (g: GainNode | undefined, v: number) => { if (ctx && g) g.gain.setTargetAtTime(v, ctx.currentTime, 0.08); };

  return {
    start() {
      if (ctx) { void ctx.resume().catch(() => {}); return; }
      try { ctx = new AudioContext(); } catch { return; }
      const c = ctx; master = c.createGain(); master.gain.value = 0.9; const comp = c.createDynamicsCompressor(); master.connect(comp); comp.connect(c.destination);
      musicBus = c.createGain(); fxBus = c.createGain(); musicBus.gain.value = musicVol; fxBus.gain.value = fxVol; musicBus.connect(master); fxBus.connect(master);
      noise = c.createBuffer(1, c.sampleRate, c.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; }
      const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * (1 - i / d.length) ** 3.2; }
      wet = c.createConvolver(); wet.buffer = ir; const wg = c.createGain(); wg.gain.value = 0.32; wet.connect(wg); wg.connect(master); nextBeat = c.currentTime + 0.3; beat = 0; void c.resume().catch(() => {});
    },
    play(s, o) {
      if (!ctx || ctx.state !== 'running' || fxVol <= 0) return;
      if (s === 'animal') { const id = o?.species as SpeciesId | undefined; voice((id && VOICE[id]) || 'none', 0.2, o?.pan ?? 0); } else FX[s](ctx.currentTime + 0.005);
    },
    setMusic(v) { musicVol = v; setBus(musicBus, v); }, setEffects(v) { fxVol = v; setBus(fxBus, v); }, music: () => musicVol, effects: () => fxVol,
    update(sim: Sim | null, focus, dt) {
      if (!ctx || ctx.state !== 'running') return; if (sim) mood = sim.state.rating;
      if (nextBeat < ctx.currentTime - 1) nextBeat = ctx.currentTime + 0.1; // tab was asleep
      while (musicVol > 0.001 && nextBeat < ctx.currentTime + 0.2) { playBeat(beat++, nextBeat); nextBeat += 60 / tempo; } if (musicVol <= 0.001) nextBeat = ctx.currentTime + 0.1;
      callIn -= dt; if (sim && callIn <= 0) { callIn = 4 + R() * 9; const near = sim.state.animals.filter(a => VOICE[a.species] && Math.hypot(a.x - focus.x, a.y - focus.y) < focus.zoom * 0.6); if (near.length) { const a = pickOne(near), d = Math.hypot(a.x - focus.x, a.y - focus.y); voice(VOICE[a.species]!, 0.13 / (1 + d / 8) * Math.min(1, 26 / focus.zoom), Math.max(-0.8, Math.min(0.8, (a.x - a.y - focus.x + focus.y) / focus.zoom))); } }
    },
  };
}
