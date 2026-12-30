import type { GameState } from './core/types.ts';
import { writeState } from './sim/save-write.ts';

// One immutable snapshot per worker. Storage and slot ordering stay with
// the game, including any final save when the player leaves the park.
self.onmessage = ({ data }: MessageEvent<GameState>) => {
  try { self.postMessage(writeState(data)); }
  catch { self.postMessage(null); }
};
