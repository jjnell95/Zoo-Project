// Small settings kept in this browser. Everything works without storage, it just forgets.
import type { LightId } from '../core/types.ts';
import { isLight } from './daylight.ts';
export interface Prefs { music: number; effects: number; quality: 'auto' | 'low' | 'high' | 'crowd'; thoughts: boolean; quietNews: boolean; still: boolean; size: 'normal' | 'large'; coachDone: boolean; map: boolean; goals: boolean; handTip: boolean; compactBuild?: boolean; placeNames?: 'auto'|'on'|'off'; brush: string; light: LightId; /** The light changes by itself (daylight.ts). */ passing: boolean }
const KEY = 'mm-prefs';
const roomy = () => typeof innerWidth === 'undefined' || (innerWidth >= 720 && innerHeight >= 480);
const base = (): Prefs => ({ music: 0.5, effects: 0.7, quality: 'auto', thoughts: true, quietNews: false, still: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, size: 'normal', coachDone: false, map: roomy(), goals: roomy(), handTip: false, placeNames:'auto', compactBuild: false, brush: 'square', light: 'day', passing: false });
export function loadPrefs(): Prefs {
  const p = base();
  try { const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>; for (const k of Object.keys(p)) if (typeof raw[k] === typeof (p as unknown as Record<string, unknown>)[k]) (p as unknown as Record<string, unknown>)[k] = raw[k]; } catch { /* private window */ }
  if (!isLight(p.light)) p.light = 'day';
  return p;
}
export function savePrefs(p: Prefs) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private window */ } }
