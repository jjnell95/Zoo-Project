import type { Game, Ui } from '../core/game.ts';
export function createUi(_root: HTMLElement, _game: Game): Ui { return { frame() {}, simChanged() {}, toast() {} }; }
