// What the zookeeper has to say about an animal or an exhibit: a few plain sentences, the one that would help most first.
import type { Animal, Exhibit, Sim, SpeciesId, SuitabilityPart } from '../core/types.ts';
import { SPECIES, SPECIES_IDS } from '../content/index.ts';
import { holds } from './animal-escape.ts';
import { spoken } from './animal-names.ts';
import { calmAdvice } from './exposure.ts';
import { forecast, gains, suitability } from './suitability.ts';

/** `key` says what it is about, for a picture or a button beside the words: a part of the suitability, or one of the daily needs. */
export interface Tip { key: SuitabilityPart['key'] | 'food' | 'health' | 'dirt' | 'calm' | 'fence' | 'loose' | 'empty' | 'happy'; text: string; gain: number; species?: SpeciesId }
const MOST = 4;
const FINE = 88;                        // a part this good is not worth a word
const WORTH = 0.6;                      // points of happiness, about, below which nobody brings it up

const upper = (t: string) => t[0].toUpperCase() + t.slice(1);
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);

/** Up to four sentences about an animal or an exhibit, what would help most first. When there is nothing to improve there is one, and it says so. */
export function zookeeperSays(s: Sim, ref: { type: 'animal' | 'exhibit'; id: number }): string[] { return zookeeperTips(s, ref).map(t => t.text); }
export function zookeeperTips(s: Sim, ref: { type: 'animal' | 'exhibit'; id: number }): Tip[] {
  const a = ref.type === 'animal' ? s.d.byId.animal(ref.id) : undefined, ex = ref.type === 'exhibit' ? s.d.byId.exhibit(ref.id) : a && s.d.byId.exhibit(a.exhibit);
  if (a && !ex) return [{ key: 'loose', gain: 100, text: `${a.name} is out! ${SPECIES[a.species].danger > 0 ? 'A veterinarian' : 'A zookeeper'} can bring ${a.sex === 'm' ? 'him' : 'her'} back, if there is an exhibit to go to.` }];
  if (!ex) return [];
  const herd = a ? [a] : s.d.animalsIn(ex.id);
  if (!herd.length) return empty(s, ex);
  const by = new Map<SpeciesId, Animal[]>();
  for (const x of herd) { const l = by.get(x.species); if (l) l.push(x); else by.set(x.species, [x]); }
  const tips: Tip[] = [];
  for (const [species, l] of by) { const share = l.length / herd.length; for (const t of about(s, ex, species, l, !!a)) tips.push({ ...t, gain: t.gain * share, species }); }
  // Some things are the same whoever says them.
  if (ex.dirt > 45) tips.push({ key: 'dirt', gain: 0.1 * ex.dirt, text: s.state.staff.some(p => p.role === (ex.tank ? 'aquarist' : 'keeper')) ? `The exhibit needs cleaning. Your ${ex.tank ? 'marine specialists' : 'zookeepers'} need some help.` : `The exhibit needs cleaning. Hire a ${ex.tank ? 'marine specialist' : 'zookeeper'}.` });
  const said = new Set<string>(), out = tips.sort((p, q) => q.gain - p.gain).filter(t => t.gain >= WORTH && !said.has(t.text) && !!said.add(t.text)).slice(0, MOST);
  if (out.length) return out;
  const happy = mean(herd.map(x => x.happiness)), who = a ? a.name : by.size > 1 ? 'Everybody in here' : `The ${spoken(herd[0].species)[herd.length > 1 ? 1 : 0]}`, one = a || by.size > 1 || herd.length === 1;
  return [{ key: 'happy', gain: 0, text: happy >= 70 ? `${who} love${one ? 's' : ''} it here. Nice work!` : `${who} ${one ? 'is' : 'are'} settling in nicely.` }];
}
function about(s: Sim, ex: Exhibit, species: SpeciesId, herd: Animal[], alone: boolean): Tip[] {
  const lead = herd[0], sp = SPECIES[species], fit = suitability(s, lead, FINE), up = gains(fit), out: Tip[] = [], [one, many] = spoken(species);
  const who = alone ? lead.name : `The ${herd.length > 1 ? many : one}`, are = !alone && herd.length > 1 ? 'are' : 'is', feeder = ex.tank ? 'marine specialist' : 'zookeeper', fed = s.state.staff.some(p => p.role === (ex.tank ? 'aquarist' : 'keeper'));
  fit.parts.forEach((p, i) => { if (p.advice) out.push({ key: p.key, text: p.advice, gain: 0.5 * up[i] }); });
  const ill = herd.filter(a => a.sick), hunger = mean(herd.map(a => a.hunger)), calm = mean(herd.map(a => a.composure)), quiet = herd.map(a => calmAdvice(s, a)).find(Boolean);
  if (ill.length) out.push({ key: 'health', gain: 18 + 10 * ill.length / herd.length, text: `${ill[0].name} has ${ill[0].sick}. ${s.state.staff.some(p => p.role === 'vet') ? 'The veterinarian is on the way.' : 'Hire a veterinarian.'}` });
  if (hunger < 40) out.push({ key: 'food', gain: 6 + 0.4 * (40 - hunger), text: fed ? `${who} ${are} hungry. Hire another ${feeder}, or make sure one can get to the gate.` : `${who} ${are} hungry. Hire a ${feeder} to feed ${are === 'are' ? 'them' : lead.sex === 'm' ? 'him' : 'her'}.` });
  if (quiet) out.push({ key: 'calm', gain: 0.12 * (100 - calm) + 0.175 * Math.max(0, 55 - calm), text: quiet });
  const held = holds(s, ex.id, species);
  if (!held.ok) out.push({ key: 'fence', gain: 25, text: `Watch out! ${upper(held.reason)}` });
  if (sp.water === 'aquatic' && !ex.tank) out.push({ key: 'water', gain: 90, text: `${who} ${are} out of the water! Get ${are === 'are' ? 'them' : 'it'} into a tank today.` });
  return out;
}
/** Nobody lives here yet. Say who would feel at home. */
function empty(s: Sim, ex: Exhibit): Tip[] {
  const fits = SPECIES_IDS.filter(id => s.canBuy(id).ok && (SPECIES[id].water === 'aquatic') === ex.tank).map(id => ({ id, fit: forecast(s, ex.id, id) })).filter(x => x.fit.parts.every(p => (p.key !== 'terrain' || p.score >= 60) && (p.key !== 'space' || p.score >= 70)));
  const best = fits.sort((p, q) => q.fit.score - p.fit.score).slice(0, 3).map(x => spoken(x.id)[1]), out: Tip[] = [{ key: 'empty', gain: 2, text: `This ${ex.tank ? 'tank' : 'exhibit'} is empty. Adopt an animal and put it in here.` }];
  if (best.length) out.push({ key: 'terrain', gain: 1, text: `It would make a good home for ${best.length > 1 ? `${best.slice(0, -1).join(', ')} or ${best[best.length - 1]}` : best[0]}.` });
  return out;
}
