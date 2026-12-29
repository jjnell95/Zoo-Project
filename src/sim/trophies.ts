// Trophies for the awards won, to stand anywhere in the zoo. Each award has one, and a trophy without an award has a blank plaque.
import type { Building, BuildingId, GameState } from '../core/types.ts';
import { AWARDS, type AwardDef } from '../content/awards.ts';

export const isTrophy = (def: BuildingId): def is 'award_trophy' => def === 'award_trophy';
/** Why there is no trophy to be had yet, or nothing. */
export const trophyLock = (s: GameState): string => (s.awards?.length ? '' : 'Win your first award to place a trophy.');
/** The trophy that shows an award, other than `but`. */
export const trophyFor = (s: GameState, award: string, but?: number): Building | undefined => s.buildings.find(b => b.award === award && b.id !== but && isTrophy(b.def));
/** The award on a plaque and when it was won. A name nobody knows, or a prize that was never won, says nothing. */
export function awardOn(s: GameState, b: Pick<Building, 'def' | 'award'>): { award: AwardDef; tick: number } | undefined {
  const won = b.award && isTrophy(b.def) ? s.awards?.find(a => a.id === b.award) : undefined, award = won && AWARDS.find(a => a.id === won.id);
  return won && award && { award, tick: won.tick };
}
/** The awards won, the newest first. */
export const awardsWon = (s: GameState): AwardDef[] => (s.awards ?? []).flatMap(w => AWARDS.find(a => a.id === w.id) ?? []).reverse();
/** The newest that no trophy shows yet. */
export const nextOnShow = (s: GameState): string | undefined => awardsWon(s).find(a => !trophyFor(s, a.id))?.id;
/** May this trophy show this award? Says why not. */
export function awardIssue(s: GameState, award: unknown, but?: number): string {
  const a = AWARDS.find(q => q.id === award);
  return !a || !s.awards?.some(w => w.id === a.id) ? 'You have not won that award yet.' : trophyFor(s, a.id, but) ? `Another trophy shows ${a.name} already.` : '';
}
