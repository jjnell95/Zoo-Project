// The game's own tunes, written down by hand. One bar is `beat` tokens, each half a beat long: a step of the scale (1 to 7, ' an octave up, , an octave down, # and b as usual),
// - to hold the note, . for silence. Chords are written the usual way, one a bar, or two with a slash between them.
export type Mood = 'zoo' | 'ocean' | 'snow' | 'dino' | 'jungle' | 'savanna';
export interface Tune { name: string; key: number; tempo: number; swing: number; beat: 6 | 8; a: string; ac: string; b: string; bc: string }
export const TUNES: Record<string, Tune> = {
  gates: { name: 'Open the gates', key: 60, tempo: 112, swing: 0.12, beat: 8,
    ac: 'I | IV | I | V | I | IV | V7 | I', a: "5 . 3 5 . 6 5 . | 6 . 4 6 . 1' 6 . | 5 . 3 5 . 1' 7 6 | 5 - - . 2 3 4 . | 5 . 3 5 . 6 5 . | 6 . 4 6 . 1' 2' . | 3' . 2' 7 . 5 6 7 | 1' - - . . . . .",
    bc: 'vi | iii | IV | I | vi | II7 | IV | V7', b: "3' . 1' 3' . 2' 1' . | 7 . 5 7 - - . . | 6 . 1' 6 . 5 4 . | 5 - - . 3 4 5 . | 3' . 1' 3' . 2' 1' . | 2' . 1' 6 . #4 6 . | 1' . 6 4 . 5 6 1' | 2' - - . 5 . . ." },
  giraffe: { name: 'Slow giraffe', key: 55, tempo: 92, swing: 0.24, beat: 8,
    ac: 'I | vi | ii | V7 | I | vi | ii/V7 | I', a: "3 - 5 . 6 - 5 . | 3 - 1 . 6, - - . | 2 - 4 . 5 - 4 . | 2 - 7, . 5, - - . | 3 - 5 . 6 - 1' . | 7 - 5 . 3 - - . | 2 . 4 . 3 . 2 . | 1 - - - . . . .",
    bc: 'IV | I | IV | I | ii | iii | IV | V7', b: "4 . 6 1' - . 6 . | 5 . 3 1 - . . . | 4 . 6 1' - . 2' . | 1' - 5 - - . . . | 2 . 4 6 - . 4 . | 3 . 5 7 - . 5 . | 6 . 5 4 . 6 1' . | 7 - 5 - 4 - 2 ." },
  parade: { name: 'Penguin parade', key: 65, tempo: 122, swing: 0, beat: 8,
    ac: 'I | I | V7 | V7 | V7 | V7 | I | I', a: "1 . 3 . 5 . 3 . | 1' . 7 6 5 . . . | 2 . 4 . 7 . 4 . | 6 . 5 4 2 . . . | 2 . 4 . 7 . 2' . | 4' . 3' 2' 7 . 5 . | 1' . 5 . 6 7 1' . | 5 . 3 . 1 . . .",
    bc: 'IV | IV | I | I | II7 | II7 | V | V7', b: "6 . 6 5 4 . 6 . | 1' . 6 . 4 . . . | 5 . 5 4 3 . 5 . | 1' . 5 . 3 . . . | 6 . 6 5 #4 . 6 . | 2' . 1' . 6 . #4 . | 5 . 6 . 7 . 1' . | 2' . 7 . 5 . . ." },
  sunrise: { name: 'Sunrise on the plains', key: 62, tempo: 104, swing: 0.08, beat: 8,
    ac: 'I | IV | V | I | I | IV | V | I', a: "1 . 3 5 . 5 6 5 | 4 . 6 1' . 6 . . | 5 . 7 2' . 1' 7 6 | 5 . 3 . . . . . | 3' . 2' 1' . 6 5 . | 6 . 1' 4 . 6 5 . | 7, . 2 5 . 4 3 2 | 1 - - . . . . .",
    bc: 'IV | V | I | vi | IV | V | I | V7', b: "6 6 . 6 . 5 4 . | 7 7 . 7 . 6 5 . | 1' 1' . 1' . 7 5 . | 6 - - . . . 5 . | 4 . 6 . 1' . 6 . | 5 . 7 . 2' . 7 . | 3' - 2' 1' - 5 6 . | 5 - - . . . . ." },
  lagoon: { name: 'Blue lagoon', key: 60, tempo: 86, swing: 0.1, beat: 8,
    ac: 'Imaj7 | IVmaj7 | Imaj7 | IVmaj7 | vi | iii | IVmaj7 | V', a: "5 - - 3 - - 2 1 | 6, - - - - . . . | 1 - 2 3 - - 5 - | 6 - - - 5 . . . | 1' - - 6 - - 5 3 | 5 - - - - . 3 2 | 1 - - 2 - - 3 5 | 2 - - - - . . .",
    bc: 'ii | V | Imaj7 | vi | ii | V | IVmaj7 | Imaj7', b: "4 - - 6 - - 1' - | 7 - - 5 - - . . | 3' - - 2' - 1' 7 - | 6 - - - . . 5 6 | 4 - - 6 - - 2' - | 1' - 7 - 5 - . . | 6 - 5 - 3 - 2 - | 3 - - - - . . ." },
  shells: { name: 'Counting shells', key: 65, tempo: 100, swing: 0.14, beat: 8,
    ac: 'I | V | IV | I | I | V | IV/V | I', a: "3' . 1' . 5 . 6 1' | 2' . 7 . 5 . . . | 1' . 6 . 4 . 5 6 | 5 . 3 . . . . . | 3' . 1' . 5 . 6 1' | 2' . 7 . 5 . 7 . | 6 . 1' . 2' . 7 . | 1' - - . . . . .",
    bc: 'vi | IV | I | V | vi | IV | V | V7', b: "6 - 1' . 3' - 1' . | 4 - 6 . 1' - . . | 5 - 1' . 3' - 1' . | 2' - - . 7 5 . . | 6 - 1' . 3' - 1' . | 4' - 3' . 1' - 6 . | 5 . 7 . 2' . 4' . | 2' - - . . . . ." },
  snowfall: { name: 'First snow', key: 67, tempo: 116, swing: 0, beat: 6,
    ac: 'I | iii | IV | I | vi | ii | V | V7', a: "5 - 3 - 1 - | 7 - - - 5 - | 6 - 1' - 6 - | 5 - - - . . | 6 - 5 - 3 - | 4 - - 3 2 - | 2 - 3 - 4 - | 5 - - - . .",
    bc: 'IV | V | iii | vi | ii | V7 | I | I', b: "1' - 7 - 6 - | 2' - 1' - 7 - | 7 - 5 - 3 - | 6 - - - . . | 4 - 6 - 2' - | 7 - 6 - 4 - | 3 - 2 - 5, - | 1 - - - . ." },
  icicles: { name: 'Icicles', key: 62, tempo: 104, swing: 0, beat: 8,
    ac: 'I | V | vi | iii | IV | I | ii | V', a: "1' . 5 . 3 . 5 . | 7 . 5 . 2 . 5 . | 6 . 3 . 1 . 3 . | 5 - - . 3 . . . | 4 . 6 . 1' . 6 . | 5 . 3 . 1' . . . | 2' . 1' . 6 . 4 . | 5 - - - . . . .",
    bc: 'IV | IV | I | I | ii | ii | V | V7', b: "6 - - 5 6 - 1' - | 4 - - - . . . . | 5 - - 3 5 - 1' - | 3 - - - . . . . | 4 - - 2 4 - 6 - | 2' - 1' - 6 - . . | 7 - 5 - 2' - 7 - | 5 - - - . . . ." },
  footsteps: { name: 'Big footsteps', key: 50, tempo: 94, swing: 0, beat: 8,
    ac: 'I | bVII | IV | I | I | bVII | IV | I', a: "1 - - 5 - - 4 3 | 2 - - - b7, - . . | 4 - - 1' - - b7 6 | 5 - - - - . . . | 1' - - 5 - - 6 b7 | 1' - 2' - b7 - 5 . | 6 - 5 4 - 3 2 - | 1 - - - - . . .",
    bc: 'vi | IV | I | V | vi | IV | bVII | V', b: "3' - - 2' 1' - 6 - | 1' - - 6 - - 4 - | 5 - - 6 1' - 3' - | 2' - - - - . . . | 3' - - 2' 1' - 6 - | 4' - - 3' 1' - 6 - | b7 - 1' - 2' - 4' - | 2' - - - . . . ." },
  egg: { name: 'What hatched', key: 57, tempo: 108, swing: 0.06, beat: 8,
    ac: 'I | I | bVII | bVII | IV | IV | I | V', a: "1 . 1 3 . 5 . 3 | 5 . . . 6 . 5 . | b7, . b7, 2 . 4 . 2 | 4 . . . 5 . 4 . | 4 . 4 6 . 1' . 6 | 1' . . . b7 . 6 . | 5 . 3 . 1 . 2 . | 5, - - . . . . .",
    bc: 'ii | IV | I | I | ii | IV | V | V7', b: "2 - 4 - 6 - 4 . | 6 - 1' - 6 - . . | 5 - 3 - 5 - 1' . | 3' - - - . . . . | 2' - 1' - 6 - 4 . | 6 - 1' - 4' - . . | 2' - 7 - 5 - 7 . | 2' - - - . . . ." },
  vines: { name: 'Vine swing', key: 57, tempo: 106, swing: 0.16, beat: 8,
    ac: 'I | I | IV | IV | I | I | V | I', a: "3 . 5 . . 6 5 3 | 1 . 2 . 3 . . . | 4 . 6 . . 1' 6 4 | 6 . 5 . 4 . . . | 3 . 5 . . 6 5 3 | 1' . 7 . 5 . . . | 2 . 4 . 7, . 2 . | 1 - - . . . . .",
    bc: 'IV | I | IV | I | vi | ii | IV | V', b: "1' . 1' 6 . 4 . . | 5 . 5 3 . 1 . . | 1' . 1' 6 . 4 . 6 | 5 - - . . . . . | 6 . 6 5 . 3 . . | 4 . 4 6 . 2' . . | 1' . 6 . 4 . 6 . | 5 - 6 - 7 - . ." },
};
/** What is played where. The first one of a mood opens it. */
export const PLAYLIST: Record<Mood, readonly string[]> = { zoo: ['gates', 'giraffe', 'parade', 'sunrise'], ocean: ['lagoon', 'shells', 'giraffe'], snow: ['snowfall', 'icicles', 'parade'], dino: ['footsteps', 'egg'], jungle: ['vines', 'giraffe', 'gates'], savanna: ['sunrise', 'gates', 'vines'] };

const STEPS = [0, 2, 4, 5, 7, 9, 11], ROMAN: Record<string, number> = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
export interface Note { at: number; long: number; pitch: number }                  // at and long in tokens, pitch in half tones over the key
export function melody(text: string, beat: number): Note[] {
  const out: Note[] = []; text.split('|').forEach((bar, b) => { const t = bar.trim().split(/\s+/); if (t.length !== beat) throw new Error(`Bar ${b + 1} has ${t.length} tokens: ${bar}`);
    t.forEach((x, i) => { const at = b * beat + i, last = out[out.length - 1]; if (x === '.') return; if (x === '-') { if (last && last.at + last.long === at) last.long++; return; } const m = /^([#b]?)([1-7])([',]*)$/.exec(x); if (!m) throw new Error('Not a note: ' + x); out.push({ at, long: 1, pitch: STEPS[Number(m[2]) - 1] + (m[1] === '#' ? 1 : m[1] === 'b' ? -1 : 0) + [...m[3]].reduce((n, c) => n + (c === "'" ? 12 : -12), 0) }); }); }); return out;
}
export interface Chord { root: number; tones: number[] }
export function chord(text: string): Chord {
  const m = /^(b?)([IViv]+)(maj7|7)?$/.exec(text.trim()); if (!m) throw new Error('Not a chord: ' + text); const root = (ROMAN[m[2].toUpperCase()] - (m[1] ? 1 : 0) + 12) % 12, minor = m[2] === m[2].toLowerCase(); return { root, tones: [0, minor ? 3 : 4, 7, ...(m[3] === 'maj7' ? [11] : m[3] === '7' ? [10] : [])] };
}
/** Chords bar by bar, each bar's one or two spread over its halves. */
export const chords = (text: string): [Chord, Chord][] => text.split('|').map(b => { const [x, y = x] = b.split('/'); return [chord(x), chord(y)]; });
