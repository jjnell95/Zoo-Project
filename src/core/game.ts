import type { Sim, View, ScenarioDef, GameState } from './types.ts';
export type Speed = 0 | 1 | 3 | 8;
export type Sfx = 'click' | 'open' | 'close' | 'place' | 'path' | 'fence' | 'plant' | 'demolish' | 'deny' | 'cash' | 'good' | 'bad' | 'birth' | 'alarm' | 'win' | 'lose' | 'unlock' | 'animal';
export interface AudioApi {
  start(): void;                                 // call from a user gesture
  play(s: Sfx, opts?: { species?: string; pan?: number }): void;
  setMusic(v: number): void; setEffects(v: number): void; music(): number; effects(): number;  // 0..1
  update(sim: Sim | null, focus: { x: number; y: number; zoom: number }, dt: number): void; // ambience follows the camera
}
export interface NewGame { scenario: ScenarioDef; zooName: string; money?: number; size?: [number, number]; seed?: number; climate?: GameState['climate']; freeBuild?: boolean; allResearch?: boolean }
export interface SaveMeta { slot: string; zooName: string; scenario: string; label: string; when: number; thumb?: string; auto: boolean; where: 'browser' | 'account' }
/** What the interface may do besides issuing commands. Implemented in main.ts. */
export interface Game {
  sim: Sim | null; view: View; audio: AudioApi;
  speed(): Speed; setSpeed(s: Speed): void; togglePause(): void;
  start(n: NewGame): void; quitToTitle(): void;
  saves(): Promise<SaveMeta[]>; save(slot?: string): Promise<{ ok: boolean; reason?: string }>; load(slot: string): Promise<{ ok: boolean; reason?: string }>; erase(slot: string): Promise<void>;
  exportCode(): Promise<string>; importCode(code: string): Promise<{ ok: boolean; reason?: string }>;
  download?: (name: string, data: string) => Promise<boolean>;  // set only where the host allows it
  medals(): Record<string, number>;               // scenario id -> best months to finish
  onChange(cb: () => void): () => void;           // sim replaced, speed changed
}
export interface Ui { frame(dt: number): void; simChanged(): void; toast(text: string, tone?: 'good' | 'bad' | 'info'): void }
