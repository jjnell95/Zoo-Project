// All sound is made here, in the browser, from numbers: a small sunny band (band.ts, tunes.ts), the calls of the animals (voices.ts), and the clicks, thuds and jingles below.
import type { AudioApi, Sfx, SoundOptions, WaterCue } from '../core/game.ts';
import { waterSamples } from './water.ts';
import { HOWL_TICKS } from '../core/chorus.ts';
import { grown } from '../sim/animal-memory.ts';
import type { Sim, SpeciesId } from '../core/types.ts';
import { Band } from './band.ts';
import { dice, drum, level, note, Peak, RATE, type Drum, type Tone } from './dsp.ts';
import type { Mood } from './tunes.ts';
import { MUTE, VOICE, verse, voiceOf, voiceStage, type VoiceStage } from './voices.ts';

/** Scenarios with music of their own. Everything else goes by its climate, and most of the world gets the zoo band. */
const SCENE: Record<string, Mood> = { low_tide: 'ocean', shark_cove: 'ocean', long_winter: 'snow', tar_and_ice: 'dino', deep_time: 'dino', rainforest: 'jungle', no_fences: 'savanna', the_pit: 'zoo' };
export function moodOf(s: Pick<Sim['state'], 'scenario' | 'climate'>): Mood { return SCENE[s.scenario] ?? ({ coastal: 'ocean', tropical: 'jungle', arid: 'savanna', continental: 'snow', temperate: 'zoo' } as const)[s.climate] ?? 'zoo'; }

export interface Desk { master: GainNode; music: GainNode; duck: GainNode; fx: GainNode; wet: ConvolverNode }
/** The mixing desk: music and effects each on a fader, a small warm room for both, and a limiter so that nothing ever hurts. */
export function desk(c: BaseAudioContext): Desk {
  const master = c.createGain(), music = c.createGain(), duck = c.createGain(), fx = c.createGain(), wet = c.createConvolver(), back = c.createGain(), lim = c.createDynamicsCompressor(), cut = c.createBiquadFilter();
  lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.18; master.gain.value = 0.9; master.connect(lim); lim.connect(c.destination); music.connect(duck); duck.connect(master); fx.connect(master);
  const n = Math.floor(c.sampleRate * 1.3), ir = c.createBuffer(2, n, c.sampleRate), r = dice(5); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { lp += (r() * 2 - 1 - lp) * (0.75 - 0.5 * (i / n)); d[i] = lp * (1 - i / n) ** 3.4; } }
  wet.buffer = ir; cut.type = 'highpass'; cut.frequency.value = 220; back.gain.value = 0.3; wet.connect(cut); cut.connect(back); back.connect(master); return { master, music, duck, fx, wet };
}

/** Everything that is not music, on one desk. */
export class Effects {
  private readonly made = new Map<string, AudioBuffer>(); private last: Record<string, number> = {}; private run = 0; private beds: { mood: Mood; stop(): void } | null = null;
  constructor(private c: BaseAudioContext, private d: Desk, private r: () => number = Math.random) {}
  private keep(key: string, make: (sr: number) => Float32Array, sr = RATE): AudioBuffer { let b = this.made.get(key); if (!b) { const x = make(sr); b = this.c.createBuffer(1, x.length, sr); b.copyToChannel(x as Float32Array<ArrayBuffer>, 0); this.made.set(key, b); } return b; }
  sound(b: AudioBuffer, at: number, vol: number, o: { pan?: number; wet?: number; rate?: number; cut?: number } = {}): void {
    const c = this.c, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.playbackRate.value = o.rate ?? 1; g.gain.value = vol; p.pan.value = o.pan ?? 0; let x: AudioNode = s; if (o.cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cut; s.connect(f); x = f; }
    x.connect(g); g.connect(p); p.connect(this.d.fx); if (o.wet) { const w = c.createGain(); w.gain.value = o.wet; p.connect(w); w.connect(this.d.wet); } s.start(at);
  }
  private hit(k: Drum, at: number, vol: number, rate = 1, wet = 0.1): void { this.sound(this.keep(k, sr => drum(k, sr)), at, vol, { rate, wet }); }
  private play(t: Tone, m: number, at: number, vol: number, wet = 0.3, pan = 0): void { const q = Math.round(m / 3) * 3; this.sound(this.keep(t + q, sr => note(t, sr, 440 * 2 ** ((q - 69) / 12))), at, vol, { rate: 2 ** ((m - q) / 12), wet, pan }); }
  /** A breath of noise round one pitch: rustling, gravel, dust. */
  private rush(key: string, at: number, vol: number, long: number, f: number, q: number, grain = 0): void { this.sound(this.keep('rush' + key, sr => { const d = new Float32Array(Math.ceil(sr * long)), r = dice(key.length * 7 + Math.round(f)), p = new Peak(sr, q); let g = 1; for (let i = 0; i < d.length; i++) { if (grain && i % Math.floor(sr / grain) === 0) g = r() ** 2 * 1.6; const u = i / d.length; d[i] = p.step(r() * 2 - 1, f * (1 - 0.35 * u)) * g * Math.min(1, u * 14) * (1 - u) ** 1.6; } return level(d, 0.13); }), at, vol, { rate: 0.94 + this.r() * 0.12 }); }
  /** A short clean slide between two pitches. */
  private slide(a: number, b: number, long: number, at: number, vol: number, type: OscillatorType = 'sine'): void { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(a, at); o.frequency.exponentialRampToValueAtTime(b, at + long * 0.8); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.012); g.gain.setValueAtTime(vol, at + long * 0.55); g.gain.linearRampToValueAtTime(0, at + long); o.connect(g); g.connect(this.d.fx); const w = c.createGain(); w.gain.value = 0.35; g.connect(w); w.connect(this.d.wet); o.start(at); o.stop(at + long + 0.02); }
  /** Music steps back while a jingle plays. */
  private hush(at: number, long: number): void { const g = this.d.duck.gain; g.cancelScheduledValues(at); g.setTargetAtTime(0.18, at, 0.06); g.setTargetAtTime(1, at + long, 0.5); }

  private readonly fx: Record<Exclude<Sfx, 'animal'>, (t: number) => void> = {
    click: t => this.hit('click', t, 0.8, 0.96 + this.r() * 0.08, 0), open: t => { this.play('marimba', 72, t, 0.34, 0.15); this.play('marimba', 79, t + 0.055, 0.34, 0.15); }, close: t => { this.play('marimba', 76, t, 0.3, 0.15); this.play('marimba', 69, t + 0.055, 0.3, 0.15); },
    place: t => { this.hit('thump', t, 0.6); this.hit('log', t + 0.008, 0.5, 0.8); this.play('marimba', 67, t + 0.05, 0.3); this.play('marimba', 74, t + 0.1, 0.22); }, path: t => { this.rush('path', t, 1, 0.17, 2100, 1.1, 160); this.hit('block', t, 0.22, 0.6); this.hit('thump', t, 0.16, 1.4); },
    // A post driven in, twice, each time a little differently.
    fence: t => { const k = 0.9 + this.r() * 0.2; for (const [d, v] of [[0, 0.8], [0.13, 0.62]]) { this.hit('thump', t + d, v * 0.6, 1.1 * k); this.hit('log', t + d + 0.004, v * 0.9, 0.8 * k); this.hit('block', t + d, v * 0.3, 0.55 * k); } this.hit('click', t + 0.2, 0.2, 0.7, 0); },
    plant: t => { this.rush('leaves', t, 0.9, 0.3, 4200, 0.9, 70); this.hit('thump', t + 0.05, 0.22, 1.25); this.play('marimba', 74, t + 0.06, 0.12); }, demolish: t => { this.rush('dust', t, 1, 0.45, 1300, 0.8, 90); this.hit('thump', t, 0.6, 0.8); this.hit('block', t + 0.07, 0.4, 0.62); this.hit('block', t + 0.17, 0.3, 0.8); }, deny: t => { this.play('marimba', 55, t, 0.5, 0.1); this.play('marimba', 52, t + 0.11, 0.5, 0.1); },
    // Cha-ching: the drawer, then the bell.
    cash: t => { this.rush('drawer', t, 0.42, 0.07, 3400, 1.6); this.hit('click', t, 0.4, 1.5, 0); for (const [d, m, v] of [[0.075, 95, 0.4], [0.085, 100, 0.34], [0.165, 100, 0.26]]) this.play('bell', m, t + d, v, 0.3); },
    good: t => [72, 76, 79].forEach((m, i) => { this.play('marimba', m, t + i * 0.085, 0.5); if (i === 2) this.play('bell', m + 12, t + i * 0.085, 0.3, 0.5); }), bad: t => [67, 63, 60].forEach((m, i) => this.play('marimba', m, t + i * 0.13, 0.5)),
    birth: t => [72, 76, 79, 84, 83, 79, 84].forEach((m, i) => this.play('kalimba', m, t + [0, 0.14, 0.28, 0.42, 0.62, 0.76, 0.92][i], 0.5, 0.6)), alarm: t => { this.hush(t, 1.2); for (let i = 0; i < 6; i++) { this.play('bell', i % 2 ? 76 : 81, t + i * 0.16, 0.6, 0.2); this.play('marimba', i % 2 ? 64 : 69, t + i * 0.16, 0.55, 0.1); } },
    unlock: t => [67, 72, 76, 79, 84].forEach((m, i) => { this.play('kalimba', m, t + i * 0.07, 0.45, 0.4); this.play('bell', m + 12, t + i * 0.07 + 0.02, 0.18, 0.6); }),
    happy: t => { this.run = t - (this.last.happyRun ?? -9) < 1.6 ? Math.min(5, this.run + 1) : 0; this.last.happyRun = t; const k = 2 ** ([0, 2, 4, 7, 9, 12][this.run] / 12); this.slide(1180 * k, 1760 * k, 0.075, t, 0.085); this.slide(1570 * k, 2350 * k, 0.095, t + 0.095, 0.095); },
    sad: t => { this.slide(620, 470, 0.13, t, 0.12, 'triangle'); this.slide(500, 330, 0.2, t + 0.15, 0.12, 'triangle'); },
    award: t => { this.hush(t, 1.6); for (const [d, m, v] of [[0, 67, 0.7], [0.12, 72, 0.7], [0.24, 76, 0.75], [0.42, 79, 0.7], [0.42, 72, 0.36], [0.42, 64, 0.36]]) { this.play('marimba', m, t + d, v); this.play('bell', m + 12, t + d, v * 0.42, 0.5); } [91, 95, 98, 103].forEach((m, i) => this.play('bell', m, t + 0.56 + i * 0.06, 0.16, 0.7)); this.hit('conga', t, 0.5); this.hit('conga', t + 0.24, 0.5); this.hit('tumba', t + 0.42, 0.5); },
    win: t => { // a fanfare for marimba, bells and guitar, eight beats long
      this.hush(t, 4.2); const q = 0.19, lead: [number, number][] = [[0, 67], [1, 67], [2, 67], [3, 72], [5, 71], [6, 72], [7, 76], [9, 74], [10, 76], [11, 79], [14, 84]]; for (const [b, m] of lead) { this.play('marimba', m, t + b * q, 0.62); this.play('bell', m + 12, t + b * q, 0.26, 0.5); this.play('marimba', m - 5 - (m % 12 === 0 ? 0 : 3), t + b * q, 0.38, 0.3, 0.2); }
      for (const [b, c] of [[0, [55, 59, 62]], [3, [55, 60, 64]], [6, [57, 60, 65]], [9, [55, 59, 65]], [11, [55, 60, 64]], [14, [60, 64, 67, 72]]] as [number, number[]][]) c.forEach((m, i) => this.play('guitar', m, t + b * q + i * 0.016, 0.42, 0.3, -0.25)); for (const [b, m] of [[0, 43], [3, 48], [6, 41], [9, 43], [11, 48], [14, 36]]) this.play('bass', m, t + b * q, 0.5, 0.1);
      for (let b = 0; b < 14; b++) { this.hit('shaker', t + b * q, b % 2 ? 0.35 : 0.6); if (b % 3 === 0) this.hit('tumba', t + b * q, 0.35); if (b > 10) this.hit('conga', t + b * q, 0.5 + 0.1 * (b - 10)); } this.hit('tom', t + 14 * q, 0.5); [91, 96, 100, 103, 108].forEach((m, i) => this.play('bell', m, t + 14.6 * q + i * 0.07, 0.15, 0.8)); },
    lose: t => { this.hush(t, 2.8); [[0, 67], [0.3, 64], [0.6, 62], [0.95, 60]].forEach(([d, m]) => { this.play('marimba', m, t + d, 0.65); this.play('flute', m + 12, t + d, 0.24, 0.5); }); [48, 55, 57, 60].forEach((m, i) => this.play('guitar', m, t + 1.35 + i * 0.03, 0.55)); },
  };
  play1(s: Sfx, o:SoundOptions={}): void {
    const t = this.c.currentTime + 0.005, key = s === 'animal' ? s + o.species : s, gap = s === 'happy' || s === 'sad' ? 0.17 : s === 'fence' || s === 'path' || s === 'plant' ? 0.07 : s === 'animal' ? 0.3 : s === 'cash' ? 0.5 : 0.03; if (t - (this.last[key] ?? -9) < gap) return; this.last[key] = t;
    if (s !== 'animal') { this.fx[s](t); return; } const id = o.species as SpeciesId | undefined; if (!id || !VOICE[id]) return;
    this.call(id, t, o.far ? 0.34 : 0.8, o.pan ?? 0, !!o.far,voiceStage(id,o.sex,o.young));
  }
  /** From afar a call loses its edge and gains the air between. No two are quite the same. */
  call(id: SpeciesId, t: number, vol: number, pan: number, far:boolean,stage:VoiceStage):void {
    this.sound(this.keep('voice-'+id+'-'+stage,sr=>voiceOf(id,sr,stage),22050), t, vol, { pan, wet: far ? 0.9 : 0.25, rate: 0.95 + this.r() * 0.1, cut: far ? 1900 : 0 }); }
  /** A pod can surface together. Limit each part of a leap separately so
   * that a nearby breath never eats the landing sound on fast forward. */
  water(cue:WaterCue,length:number,pan:number,gain:number){
    const now=this.c.currentTime,key='water-'+cue;
    if(now-(this.last[key]??-9)<(cue==='spout'?.54:.23))return;
    this.last[key]=now;
    const size=Math.min(1,Math.max(0,(length-.48)/3));
    const rate=1.27-.49*size+this.r()*.09;
    const sample=this.keep(key,sr=>waterSamples(cue,sr),22050);
    this.sound(sample,now+.004,gain*(.22+.52*size),{pan,rate,wet:.17,cut:gain<.55?2200:0});
  }
  /** A small bird somewhere in the trees. */
  bird(t: number): void { const f = 2100 + this.r() * 1500, n = 2 + Math.floor(this.r() * 4), v = 0.012 + this.r() * 0.012, up = 1 + (this.r() - 0.35) * 0.5; for (let i = 0; i < n; i++) this.slide(f * (1 + 0.05 * i), f * up, 0.06 + this.r() * 0.05, t + i * 0.13, v); }
  /** The sea or the wind, under everything. */
  bed(m: Mood): void {
    if (this.beds?.mood === m) return; this.beds?.stop(); const kind = m === 'ocean' ? [430, 0.5, 0.05, 0.11] : m === 'snow' ? [620, 1.6, 0.022, 0.07] : null; if (!kind) { this.beds = { mood: m, stop() {} }; return; }
    const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), k = c.createGain(); s.buffer = this.keep('noise', sr => { const r = dice(3), d = new Float32Array(sr * 3); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; return d; }); s.loop = true; f.type = 'bandpass'; f.frequency.value = kind[0]; f.Q.value = kind[1];
    g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(kind[2], c.currentTime + 3); o.frequency.value = kind[3]; k.gain.value = kind[2] * 0.7; o.connect(k); k.connect(g.gain); s.connect(f); f.connect(g); g.connect(this.d.fx); s.start(); o.start(); this.beds = { mood: m, stop() { g.gain.setTargetAtTime(0, c.currentTime, 0.4); s.stop(c.currentTime + 2); o.stop(c.currentTime + 2); } };
  }
}

export function createAudio(): AudioApi {
  let ctx: AudioContext | null = null, d: Desk | null = null, band: Band | null = null, fx: Effects | null = null, musicVol = 0.5, fxVol = 0.7, birdIn = 4, callIn = 6, scan = 0; const heard = new Map<number, number>(); let lastCall = -9, lastPack = -9, park:Sim|null = null;
  const R = Math.random;                                     // cosmetic only: sound never feeds back into the sim
  /** Faders as people hear them: halfway sounds about half as loud. */
  const fader = (v: number) => v ** 1.6 * 1.5, set = (g: GainNode | undefined, v: number) => { if (ctx && g) g.gain.setTargetAtTime(fader(v), ctx.currentTime, 0.08); };
  const awake = () => !!ctx && ctx.state === 'running';
  // A page nobody is looking at keeps quiet.
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
  return {
    start() {
      if (ctx) { if (ctx.state !== 'running') void ctx.resume().catch(() => {}); return; } try { ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
      d = desk(ctx); d.music.gain.value = fader(musicVol); d.fx.gain.value = fader(fxVol); band = new Band(ctx, d.music, d.wet); fx = new Effects(ctx, d); void ctx.resume().catch(() => {});
    },
    play(s, o) { if (awake() && fxVol > 0) fx!.play1(s, o); },
    water(cue,length,pan,gain){if(awake()&&fxVol>0)fx!.water(cue,length,pan,gain);},
    setMusic(v) { musicVol = v; set(d?.music, v); }, setEffects(v) { fxVol = v; set(d?.fx, v); }, music: () => musicVol, effects: () => fxVol,
    update(sim: Sim | null, focus, dt) {
      if (!awake()) return; const now = ctx!.currentTime, mood = sim ? moodOf(sim.state) : 'zoo'; band!.play(mood); if (musicVol > 0.001) band!.fill(now + 0.3);
      if (fxVol <= 0) return; fx!.bed(sim ? mood : 'zoo'); if ((birdIn -= dt) <= 0) { birdIn = mood === 'snow' ? 14 + R() * 20 : 5 + R() * 11; fx!.bird(now + 0.02); }
      if (!sim) { park=null; return; } const dist = (a: { x: number; y: number }) => Math.hypot(a.x - focus.x, a.y - focus.y), side = (a: { x: number; y: number }) => Math.max(-0.8, Math.min(0.8, (a.x - focus.x + a.y - focus.y) / focus.zoom)), size = (a: { x: number; y: number }) => (0.42 / (1 + dist(a) / 9)) * Math.min(1, 26 / focus.zoom);
      // Whoever is seen to roar is heard to roar. The others call now and then.
      // A test may have the same ids and clock as the last one.
      if(park!==sim){heard.clear();lastCall=lastPack=-9;park=sim;}
      if ((scan += dt) > 0.12) {
        scan=0;
        for(const a of sim.state.animals){
          const singing=a.plan==='observe'&&a.act==='enrich'&&(a.species==='jackalope'||a.species==='yeti');
          if((a.act!=='roar'&&!singing)||MUTE.has(a.species))continue;
          const pack=a.plan==='chorus';
          if(dist(a)>(pack?Math.max(8,focus.zoom*.62):focus.zoom*.62))continue;
          const part=verse(a,now);
          if(heard.get(a.id)===part)continue;
          if(pack){
            // Let it take a breath. A second voice can overlap the first,
            // with the pack kept below the level of a single close call.
            const t=sim.state.tick+HOWL_TICKS-a.actUntil;
            if(t<6)continue;
            if(t>17){heard.set(a.id,part);continue;}
            if(now-lastPack<.29)continue;
            lastPack=now;
          }else if(now-lastCall<(a.species==='siamang'?.9:2.2)){
            heard.set(a.id,part);continue;
          }
          heard.set(a.id,part);
          lastCall=now;
          callIn=Math.max(callIn,5);
          fx!.call(a.species,now+.02,size(a)*(pack?1.08:1.5),side(a),focus.zoom>20,voiceStage(a.species,a.sex,!grown(sim,a)));
          break;
        }
        if(heard.size>400)heard.clear();
      }
      if ((callIn -= dt) <= 0) { callIn = 9 + R() * 14; const near = sim.state.animals.filter(a => dist(a) < focus.zoom * 0.8 && a.act !== 'sleep' && !MUTE.has(a.species)); if (near.length) { const a = near[Math.floor(R() * near.length)]; lastCall = now; fx!.call(a.species, now + 0.02, size(a) * 0.8, side(a), true,voiceStage(a.species,a.sex,!grown(sim,a))); } }
    },
  };
}
