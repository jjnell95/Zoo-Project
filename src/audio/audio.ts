import type { AudioApi } from '../core/game.ts';
export function createAudio(): AudioApi { return { start() {}, play() {}, setMusic() {}, setEffects() {}, music: () => 0, effects: () => 0, update() {} }; }
