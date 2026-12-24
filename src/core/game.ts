import type { Sim, View, ScenarioDef, GameState } from './types.ts';
import { TICKS_PER_SEC } from './types.ts';
export type Speed = 0 | 1 | 3 | 8;
/** Keep the zoo on time through a short rendering stall. Never ask it to
 * catch up for an entire loading screen or a tab left in the background. */
export function frameTicks(seconds: number, speed: Speed) {
  const elapsed = seconds >= .5 ? .1 : Math.max(0, Math.min(.25, seconds));
  return elapsed * TICKS_PER_SEC * speed;
}
export type Sfx = 'click' | 'open' | 'close' | 'place' | 'path' | 'fence' | 'plant' | 'demolish' | 'deny' | 'cash' | 'good' | 'bad' | 'birth' | 'alarm' | 'win' | 'lose' | 'unlock' | 'animal' | 'happy' | 'sad' | 'award';
export interface AudioApi {
  start(): void;                                 // call from a user gesture
  play(s: Sfx, opts?: { species?: string; pan?: number; far?: boolean }): void;
  setMusic(v: number): void; setEffects(v: number): void; music(): number; effects(): number;  // 0..1
  update(sim: Sim | null, focus: { x: number; y: number; zoom: number }, dt: number): void; // ambience follows the camera
}
export interface NewGame { scenario: ScenarioDef; zooName: string; money?: number; size?: [number, number]; seed?: number; climate?: GameState['climate']; freeBuild?: boolean; allResearch?: boolean }
/** Upper bound on a decoded park, also checked while decompressing portable saves. */
export const MAX_SAVE_CHARS = 24_000_000;
export interface SaveMeta { slot: string; zooName: string; scenario: string; label: string; when: number; thumb?: string; auto: boolean; where: 'browser' | 'account' }
/** The living picture behind the title page: the game's own animals round the sign. */
export interface Front {
  show(on: boolean): void; animate(live: boolean): void; canAnimate(): boolean; ready(): boolean;                   // ready: it is on the screen, and the still picture can go
  point(clientX: number, clientY: number): void;               // heads turn after the pointer
  poke(clientX: number, clientY: number): string | null;       // touch an animal. It answers, and its species comes back
}
/** What the interface may do besides issuing commands. Implemented in main.ts. */
export interface Game {
  sim: Sim | null; view: View; audio: AudioApi; front?: Front;
  speed(): Speed; setSpeed(s: Speed): void; togglePause(): void;
  start(n: NewGame): void; quitToTitle(): void;
  saves(): Promise<SaveMeta[]>; save(slot?: string): Promise<{ ok: boolean; reason?: string }>; load(slot: string): Promise<{ ok: boolean; reason?: string }>; erase(slot: string): Promise<void>;
  exportCode(): Promise<string>; importCode(code: string): Promise<{ ok: boolean; reason?: string }>;
  download?: (name: string, data: string) => Promise<boolean>;  // set only where the host allows it
  medals(): Record<string, number>;               // scenario id -> best months to finish
  onChange(cb: () => void): () => void;           // sim replaced, speed changed
}
export interface Ui { frame(dt: number): void; simChanged(): void; loaded(): void; toast(text: string, tone?: 'good' | 'bad' | 'info'): void }
