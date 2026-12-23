// What the parts of the interface know about each other.
import type { Sim, Ref, Command, Outcome, OverlayId, View } from '../core/types.ts';
import type { Game, Sfx } from '../core/game.ts';
import type { Prefs } from './prefs.ts';
import type { Tools } from './tools.ts';
import type { Binds } from './dom.ts';

export type Category = 'barriers' | 'ground' | 'paths' | 'plants' | 'buildings' | 'animals' | 'staff' | 'clear';
export type BookTab = 'reports' | 'research' | 'species' | 'zoo' | 'messages';
export type Tone = 'good' | 'bad' | 'info';
export type PortraitKind = Parameters<View['portrait']>[0];
export interface Question { title: string; body: string; yes: string; no?: string; danger?: boolean }
export interface App {
  game: Game; root: HTMLElement; prefs: Prefs; tools: Tools;
  /** The running zoo. Only in-play panels call this. */
  sim(): Sim;
  playing(): boolean;
  sfx(s: Sfx, opts?: { species?: string }): void;
  toast(text: string, tone?: Tone, go?: () => void, ms?: number): void;
  ask(q: Question): Promise<boolean>;
  /** Apply a command, make the right noise, and say why if it is refused. */
  run(cmd: Command, sfx?: Sfx): Outcome;
  selected(): Ref | null; select(ref: Ref | null, tab?: string): void;
  /** Select and bring into view. */
  show(ref: Ref): void;
  go(x: number, y: number): void;
  follow(ref: Ref | null): void; following(): Ref | null;
  /** Open a page of the office. `arg` picks a part of it: a report, a species, a research node, or 'expeditions' under research. */
  book(tab: BookTab | null, arg?: string): void; bookOpen(): BookTab | null;
  /** `suits` narrows the shelf to what suits the animal or yard that is selected. */
  dock(cat: Category | null, item?: string, suits?: boolean): void; dockOpen(): Category | null;
  overlay(): OverlayId; setOverlay(o: OverlayId): void;
  portrait(kind: PortraitKind, id: string, cls?: string): HTMLElement;
  /** Open a letter from the post. */
  letter(id: number): void; postLog(b: Binds): HTMLElement;
  menu(): void; saveDialog(mode: 'save' | 'load'): void; settings(): void; help(): void;
  prefsChanged(): void;
  touch(): boolean;
}
