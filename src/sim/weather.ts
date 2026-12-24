// Local forecasts depend on the park seed and calendar alone. Looking ahead,
// opening a menu or loading a save cannot change tomorrow's weather.
import type { GameState } from '../core/types.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { hash2 } from '../core/rng.ts';

type Calendar = Pick<GameState, 'seed' | 'startMonth' | 'tick' | 'climate'>;
export type Weather = 'clear' | 'hot' | 'rain' | 'snow' | 'cloudy';
export const SPELL = 6 * TICKS_PER_DAY;
const CHANCE = {
  temperate:   { rain: 0.18, heat: 0.24, cloud: 0.19 },
  continental: { rain: 0.15, heat: 0.32, cloud: 0.17 },
  coastal:     { rain: 0.24, heat: 0.14, cloud: 0.24 },
  tropical:    { rain: 0.28, heat: 0.29, cloud: 0.12 },
  arid:        { rain: 0.04, heat: 0.57, cloud: 0.07 },
};

export function weather(st: Calendar, ahead = 0): Weather {
  const slot = Math.floor(st.tick / SPELL) + ahead;
  if (slot < 1) return 'clear';
  const m = ((st.startMonth + Math.floor(slot * SPELL / TICKS_PER_MONTH)) % 12 + 12) % 12;
  const c = st.climate, p = CHANCE[c], winter = m >= 11 || m < 2, summer = m >= 5 && m < 8;
  const heat = c === 'tropical' || summer ? p.heat : c === 'arid' && !winter ? p.heat * 0.5 : 0;
  const wet = p.rain * (c === 'tropical' ? summer ? 1.45 : winter ? 0.55 : 1 : c === 'continental' && winter ? 1.8 : 1);
  const roll = hash2(st.seed, slot, 0x57ea);
  if (roll < wet) {
    if (winter && (c === 'continental' || c === 'temperate' || c === 'coastal' && roll < 0.05)) return 'snow';
    return 'rain';
  }
  if (roll < wet + heat) return 'hot';
  if (roll < wet + heat + p.cloud) return 'cloudy';
  return 'clear';
}
