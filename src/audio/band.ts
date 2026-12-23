// A small band that plays the tunes of tunes.ts: who has the melody, who strums and who shakes depends on where the zoo is. It plays a tune through with
// changes along the way, then keeps quiet for a while, so that the zoo can be heard and nobody gets tired of it.
import { drum, note, RATE, type Drum, type Tone } from './dsp.ts';
import { chords, melody, PLAYLIST, TUNES, type Chord, type Mood, type Note, type Tune } from './tunes.ts';

/** Steps of half a beat within two bars where a drum falls, with its strength. */
type Beat = Partial<Record<Drum, readonly (readonly [number, number])[]>>;
interface Style { leads: readonly [Tone, Tone]; high: number; chords: { tone: Tone; how: 'strum' | 'roll' | 'oompah' | 'pulse' | 'none'; vol: number }; under?: { tone: Tone; vol: number }; wash: number; bass: number; slow?: number; drums: Beat; waltz?: Beat }
const every = (n: number, of: number, v: number, soft = v): [number, number][] => Array.from({ length: Math.floor(of / n) }, (_, i) => [i * n, i % 2 ? soft : v]);
const STYLE: Record<Mood, Style> = {
  zoo: { leads: ['marimba', 'flute'], high: 0, chords: { tone: 'guitar', how: 'strum', vol: 0.42 }, wash: 0, bass: 0.58, drums: { shaker: every(1, 16, 0.95, 0.55), conga: [[3, 0.5], [6, 0.8], [7, 0.6], [11, 0.5], [14, 0.8]], tumba: [[0, 0.6], [8, 0.55], [15, 0.4]], block: [[4, 0.4], [12, 0.4], [13, 0.25]] }, waltz: { shaker: every(1, 12, 0.5, 0.28), tumba: [[0, 0.6], [6, 0.5]], conga: [[2, 0.45], [4, 0.6], [8, 0.45], [10, 0.6]] } },
  ocean: { leads: ['pan', 'kalimba'], high: 0, chords: { tone: 'kalimba', how: 'roll', vol: 0.4 }, wash: 0.5, bass: 0.52, slow: 0.97, drums: { shaker: every(2, 16, 0.8, 1.1), conga: [[6, 0.42], [7, 0.3], [14, 0.42]], tumba: [[0, 0.42], [8, 0.36]] } },
  snow: { leads: ['bell', 'flute'], high: 12, chords: { tone: 'pizz', how: 'oompah', vol: 0.5 }, wash: 0.42, bass: 0.45, drums: { sleigh: every(2, 16, 0.55, 0.3), click: [[4, 0.22], [12, 0.22]] }, waltz: { sleigh: every(2, 12, 0.6, 0.28) } },
  dino: { leads: ['flute', 'marimba'], high: 0, chords: { tone: 'marimba', how: 'pulse', vol: 0.36 }, under: { tone: 'guitar', vol: 0.24 }, wash: 0.36, bass: 0.6, drums: { tomLow: [[0, 0.7], [3, 0.35], [8, 0.62], [11, 0.32], [14, 0.36]], tom: [[4, 0.65], [6, 0.4], [12, 0.65], [13, 0.4], [15, 0.55]], shaker: every(2, 16, 0.8, 0.5), log: [[2, 0.3], [10, 0.3]] } },
  jungle: { leads: ['kalimba', 'flute'], high: 0, chords: { tone: 'marimba', how: 'pulse', vol: 0.34 }, wash: 0, bass: 0.56, drums: { log: [[0, 0.5], [3, 0.6], [6, 0.5], [11, 0.6], [14, 0.5]], logLow: [[2, 0.5], [8, 0.6], [10, 0.4]], shaker: every(1, 16, 0.8, 0.45), slap: [[4, 0.32], [12, 0.38]] } },
  savanna: { leads: ['marimba', 'kalimba'], high: 0, chords: { tone: 'guitar', how: 'roll', vol: 0.5 }, wash: 0, bass: 0.58, drums: { shaker: every(1, 16, 0.85, 0.48), conga: [[2, 0.5], [3, 0.6], [6, 0.75], [10, 0.5], [14, 0.75], [15, 0.4]], tumba: [[0, 0.6], [7, 0.4], [8, 0.6]], block: [[0, 0.35], [3, 0.35], [6, 0.35], [10, 0.35], [12, 0.35]] } },
};
/** How the parts of a tune follow each other: which part, who leads (2 = both), and how full it is: 1 bare, 2 usual, 3 everybody. */
const PLAN: readonly (readonly ['intro' | 'a' | 'b' | 'rest' | 'end', 0 | 1 | 2, 1 | 2 | 3])[] = [['intro', 0, 1], ['a', 0, 2], ['a', 0, 3], ['b', 1, 2], ['a', 0, 3], ['rest', 0, 2], ['b', 0, 2], ['b', 1, 3], ['a', 2, 3], ['a', 0, 1], ['end', 0, 1]];
interface Part { a: readonly Note[]; c: [Chord, Chord][]; bars: number; lead: number; full: number; kind: string }
const SPREAD = 3;                                             // half tones between the notes that are made. The rest are those played faster or slower

export class Band {
  mood: Mood = 'zoo'; private tune: Tune = TUNES.gates; private style = STYLE.zoo; private parts: Part[] = []; private part = 0; private step = 0; private at = 0; private last: Record<string, number> = {};
  private readonly made = new Map<string, AudioBuffer>(); private queue: (() => void)[] = []; private first = true; private strums = 0; private up = 0;
  constructor(private ctx: BaseAudioContext, private out: AudioNode, private wet: AudioNode, private r: () => number = Math.random) {}
  /** Change of scene: whatever is playing is finished at the end of its part. */
  play(m: Mood): void { if (m === this.mood) return; this.mood = m; if (this.parts.length && this.parts[this.part].kind !== 'end') { this.parts.length = this.part + 1; const p = this.parts[this.part]; this.parts.push(this.ending(p)); } else if (!this.parts.length) this.at = Math.min(this.at, this.ctx.currentTime + 2); }
  private ending(p: Part): Part { return { a: [], c: p.c, bars: 1, lead: 0, full: 1, kind: 'end' }; }
  private begin(): void {
    const list = PLAYLIST[this.mood], fresh = list.filter((_, i) => this.last[this.mood] !== i), name = this.last[this.mood] === undefined ? list[0] : fresh[Math.floor(this.r() * fresh.length)] ?? list[0]; this.last[this.mood] = list.indexOf(name);
    const t = this.tune = TUNES[name]; this.style = STYLE[this.mood]; const a = melody(t.a, t.beat), b = melody(t.b, t.beat), mean = t.key + a.reduce((n, m) => n + m.pitch, 0) / a.length; this.up = (mean < 69 ? 12 : 0) + (this.style.high && mean < 78 && mean >= 69 ? 12 : 0); const ac = chords(t.ac), bc = chords(t.bc);
    this.parts = PLAN.map(([kind, lead, full]) => kind === 'a' ? { a, c: ac, bars: 8, lead, full, kind } : kind === 'b' ? { a: b, c: bc, bars: 8, lead, full, kind } : { a: [], c: ac, bars: kind === 'intro' ? 2 : kind === 'rest' ? 4 : 1, lead, full, kind }); this.part = this.step = 0; this.prepare();
  }
  /** Make the sounds of this tune ahead of time, a few a second. */
  private prepare(): void { const s = this.style, k = this.tune.key, want: [Tone, number, number][] = [[s.leads[0], k - 5 + this.up, k + 17 + this.up], [s.leads[1], k - 5 + this.up, k + 17 + this.up], [s.chords.tone, 52, 76], ['bass', 33, 50]]; this.queue = []; for (const [t, a, b] of want) for (let m = a; m <= b; m += SPREAD) this.queue.push(() => { this.buffer(t, m); }); for (const d of Object.keys(s.drums) as Drum[]) this.queue.push(() => { this.beat(d); }); }
  private keep(key: string, make: () => Float32Array): AudioBuffer { let b = this.made.get(key); if (!b) { const d = make(); b = this.ctx.createBuffer(1, d.length, RATE); b.copyToChannel(d as Float32Array<ArrayBuffer>, 0); this.made.set(key, b); } return b; }
  private root = (m: number) => Math.round(m / SPREAD) * SPREAD;
  private buffer(t: Tone, m: number, long = 0): AudioBuffer { const q = this.root(m), l = t === 'flute' ? (long > 1.1 ? 1.6 : long > 0.5 ? 0.85 : 0.36) : t === 'wash' ? 4 : 0; return this.keep(`${t}${q}:${l}`, () => note(t, RATE, 440 * 2 ** ((q - 69) / 12), l || undefined)); }
  private beat(d: Drum): AudioBuffer { return this.keep(d, () => drum(d, RATE)); }
  private sound(b: AudioBuffer, at: number, vol: number, pan: number, wet: number, rate = 1, stop = 0): void {
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; p.pan.value = pan; s.connect(g); g.connect(p); p.connect(this.out); if (wet) { const w = c.createGain(); w.gain.value = wet; p.connect(w); w.connect(this.wet); }
    s.start(Math.max(at, c.currentTime)); if (stop) { g.gain.setValueAtTime(vol, at + stop); g.gain.linearRampToValueAtTime(0, at + stop + 0.09); s.stop(at + stop + 0.12); }
  }
  private tone(t: Tone, m: number, at: number, vol: number, pan: number, wet: number, long = 0, cut = false): void { this.sound(this.buffer(t, m, long), at, vol, pan, wet, 2 ** ((m - this.root(m)) / 12), cut ? long : 0); }
  /** The chord near the middle of the keyboard, turned over so that the hand moves as little as it can. */
  private voicing(c: Chord, key: number): number[] { return c.tones.map(t => { let m = key + c.root + t; while (m > 71) m -= 12; while (m < 57) m += 12; return m; }).sort((a, b) => a - b); }

  /** Write out what is to be heard up to `until`. */
  fill(until: number): void {
    const now = this.ctx.currentTime; if (this.queue.length) this.queue.shift()!(); if (this.at < now - 0.5) this.at = now + (this.first ? 0.25 : 0.1); this.first = false;
    while (this.at < until) {
      if (!this.parts.length) this.begin(); const p = this.parts[this.part], t = this.tune, tick = 30 / (t.tempo * (this.style.slow ?? 1)); this.bar(p, this.step, tick); this.at += tick;
      if (++this.step >= p.bars * t.beat) { this.step = 0; if (++this.part >= this.parts.length) { this.parts = []; this.at += 14 + this.r() * 16; } }
    }
  }
  private bar(p: Part, i: number, tick: number): void {
    const { tune: t, style: s, r } = this, B = t.beat, n = i % B, bar = Math.floor(i / B), half = n < B / 2 ? 0 : 1, c = p.c[bar % p.c.length][half], late = i % 2 ? t.swing * tick : 0, at = this.at + late, hum = () => (r() - 0.5) * 0.012, key = t.key, root = key + c.root, low = root - 12 * Math.ceil((root - 47) / 12);
    if (p.kind === 'end') { if (i) return; const last = this.voicing({ root: 0, tones: [0, 4, 7] }, key); last.forEach((m, q) => this.tone(s.chords.tone === 'pizz' ? 'bell' : s.chords.tone, m, at + q * 0.05, 0.5, -0.2 + q * 0.2, 0.5)); this.tone('bass', key - 12 * Math.ceil((key - 47) / 12), at, s.bass, 0, 0.1); this.tone(s.leads[0], key + 12 + (this.up ? this.up - 12 : 0) + (key < 60 ? 12 : 0), at + 0.16, 0.55, 0.1, 0.5); return; }
    // The tune. A second voice joins a third or so below when everybody plays.
    for (const m of p.a) if (m.at === i) {
      const who = p.lead === 2 ? 0 : p.lead, lead = s.leads[who], long = m.long * tick, v = (n === 0 ? 1 : n % 2 ? 0.8 : 0.9) * (0.92 + r() * 0.12), oct = this.up; this.tone(lead, key + m.pitch + oct, at + hum(), v * (lead === 'flute' ? 0.72 : 0.95), who ? 0.22 : -0.08, 0.42, long, lead === 'flute');
      if (p.lead === 2 && m.long > 1) this.tone(s.leads[1], key + m.pitch + this.up + (this.up < 12 ? 12 : 0), at + hum(), 0.34, 0.3, 0.6, long, s.leads[1] === 'flute');
      if (p.full === 3 && n % 2 === 0) { const under = c.tones.map(q => c.root + q).flatMap(q => [q - 12, q, q + 12]).filter(q => q < m.pitch - 2 && q > m.pitch - 10).pop(); if (under !== undefined) this.tone(lead === 'flute' ? s.leads[0] : lead, key + under + oct, at + hum(), 0.4 * v, 0.24, 0.4); }
    }
    // Bass on the one, its fifth on the three, and a step towards the next bar now and then.
    if (n === 0) this.tone('bass', low, at, s.bass, 0, 0.06); else if (B === 8 && n === 4) this.tone('bass', p.c[bar % p.c.length][1] !== p.c[bar % p.c.length][0] ? low : low + (low + 7 > 50 ? -5 : 7), at, s.bass * 0.8, 0, 0.06); else if (B === 8 && n === 7 && p.full > 1 && r() < 0.35) this.tone('bass', low + 2 + (r() < 0.5 ? 2 : 0), at, s.bass * 0.5, 0, 0.06);
    const V = this.voicing(c, key), k = s.chords, hit = (m: number, d: number, v: number, pan = -0.32) => this.tone(k.tone, m, at + d + hum() * 0.5, v * k.vol * (p.full === 1 ? 0.8 : 1), pan, 0.3);
    if (k.how === 'strum') { const v = [0.9, 0, 0.75, 0.6, 0, 0.7, 0.85, 0.5][n % 8]; if (v && !(p.full === 1 && n % 2)) { const down = n % 4 !== 1 && n % 2 === 0; this.strums++; (down ? V : [...V].reverse()).forEach((m, q) => hit(m, q * 0.014, v * (0.9 + 0.2 * r()))); } }
    else if (k.how === 'roll') { const up = [0, 1, 2, 1, 0, 2, 1, 2][n % 8]; if (p.full > 1 || n % 2 === 0) hit(V[(up + (bar % 2)) % V.length] + (n % 8 === 5 ? 12 : 0), 0, n % 2 ? 0.7 : 0.9, -0.36 + 0.1 * up); }
    else if (k.how === 'oompah') { if (n % 2 === 0 && n % (B === 6 ? 6 : 4)) V.forEach(m => hit(m, 0, 0.62)); }
    else if (k.how === 'pulse') { const v = [0.9, 0.5, 0.6, 0.85, 0.5, 0.6, 0.85, 0.5][n % 8]; if (p.full > 1 || n % 3 === 0) hit(V[[0, 2, 1, 2, 0, 1, 2, 1][n % 8] % V.length], 0, v, -0.3); }
    if (s.under && n % 4 === 0 && p.full > 1) V.forEach((m, q) => this.tone(s.under!.tone, m, at + q * 0.02, s.under!.vol, 0.34, 0.3));
    if (s.wash && n === 0 && bar % 2 === 0) for (const [q, m] of V.slice(0, 3).entries()) this.tone('wash', m, this.at, s.wash * 0.42, q * 0.4 - 0.4, 0.7);
    const beats = B === 6 ? s.waltz ?? STYLE.zoo.waltz! : s.drums, two = i % (B * 2), thin = p.kind === 'intro' || p.full === 1; for (const d of Object.keys(beats) as Drum[]) for (const [q, v] of beats[d]!) if (q === two && !(thin && d !== 'shaker' && d !== 'sleigh' && d !== 'tomLow' && (p.kind !== 'intro' || bar < 1))) this.sound(this.beat(d), at + hum(), v * (0.85 + 0.3 * r()) * 0.62, d === 'shaker' || d === 'sleigh' ? 0.4 : d === 'block' || d === 'log' || d === 'slap' ? 0.28 : -0.24, 0.12);
    if (p.kind === 'rest' && bar === 3 && n >= B - 3) this.sound(this.beat(this.mood === 'dino' ? 'tom' : this.mood === 'jungle' ? 'log' : this.mood === 'snow' ? 'click' : 'conga'), at, 0.4 + 0.08 * n, -0.2, 0.2);
  }
}
