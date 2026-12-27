import { homeSpecies } from './coastal.ts';
// What the zookeeper has to say about an animal or an exhibit: a few plain sentences, the one that would help most first.
import type { Animal, Exhibit, Sim, SpeciesId, StaffRole, SuitabilityPart } from '../core/types.ts';
import { PROPS, SPECIES, SPECIES_IDS } from '../content/index.ts';
import { topOf } from '../core/browse.ts';
import { browseWish } from './animal-browse.ts';
import { holds } from './animal-escape.ts';
import { grown } from './animal-memory.ts';
import { inline, spoken, withA } from './animal-names.ts';
import { calmAdvice } from './exposure.ts';
import { hasFilter } from './exhibits.ts';
import { helpFor, helpSays, type Need } from './staff-jobs.ts';
import { forecast, gains, groupForecast, plannedCounts, suitability } from './suitability.ts';

/** `key` says what it is about, for a picture or a button beside the words: a part of the suitability, or one of the daily needs.
 *  `cure` is set when the answer is to hire somebody with the job in `role`, to assign one of those there are to this exhibit, to build a water filter, or to open a building that is closed. 'view' is about where guests stand. `fits` are the species an empty exhibit would suit, best first. */
export interface Tip { key: SuitabilityPart['key'] | 'food' | 'health' | 'dirt' | 'calm' | 'fence' | 'loose' | 'empty' | 'happy' | 'view'; text: string; gain: number; species?: SpeciesId; cure?: 'hire' | 'assign' | 'filter' | 'open'; role?: StaffRole; fits?: SpeciesId[] }
const MOST = 4;
export const FINE = 88;                 // a part this good is not worth a word
const WORTH = 0.6;                      // points of happiness, about, below which nobody brings it up

const upper = (t: string) => t[0].toUpperCase() + t.slice(1);
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
/** The trouble, then who is seeing to it as the staff stand this minute, and whether hiring or assigning is the cure. */
function staffed(s: Sim, trouble: string, need: Need, id: number, them?: string): Pick<Tip, 'text' | 'cure' | 'role'> {
  const h = helpFor(s, need, id), say = helpSays(s, need, id, them, h), hire = h.state === 'none' || (h.state === 'busy' && need !== 'heal' && need !== 'capture');
  return { text: say ? `${trouble} ${say}` : trouble, role: h.role, cure: hire ? 'hire' : h.state === 'unassigned' ? 'assign' : undefined };
}
const LOW = 50;                         // a need below this is worth a word when nothing else is
/** The need that is lowest among these animals, in a word, or '' when none of them is low. Only what the game keeps count of. */
export function lowest(herd: readonly Animal[]): string {
  const needs: [string, number][] = [['hungry', mean(herd.map(a => a.hunger))], ['tired', mean(herd.map(a => a.energy))], ['not feeling well', mean(herd.map(a => a.health))], ['nervous', mean(herd.map(a => a.composure))], ['bored', mean(herd.map(a => a.stimulation))]];
  const worst = needs.reduce((p, q) => (q[1] < p[1] ? q : p));
  return worst[1] < LOW ? worst[0] : '';
}

/** Up to four sentences about an animal or an exhibit, what would help most first. When there is nothing to improve there is one, and it says so. A wish for leaves to eat may come after it. */
export function zookeeperSays(s: Sim, ref: { type: 'animal' | 'exhibit'; id: number }): string[] { return zookeeperTips(s, ref).map(t => t.text); }
export function zookeeperTips(s: Sim, ref: { type: 'animal' | 'exhibit'; id: number }): Tip[] {
  const a = ref.type === 'animal' ? s.d.byId.animal(ref.id) : undefined, ex = ref.type === 'exhibit' ? s.d.byId.exhibit(ref.id) : a && s.d.byId.exhibit(a.exhibit);
  if (a && !ex) return [{ key: 'loose', gain: 100, ...staffed(s, `${a.name} is out!`, 'capture', a.id) }];
  if (!ex) return [];
  const herd = a ? [a] : s.d.animalsIn(ex.id);
  if (!herd.length) return empty(s, ex);
  const by = new Map<SpeciesId, Animal[]>();
  for (const x of herd) { const l = by.get(x.species); if (l) l.push(x); else by.set(x.species, [x]); }
  const tips: Tip[] = [];
  for (const [species, l] of by) { const share = l.length / herd.length; for (const t of about(s, ex, species, l, !!a)) tips.push({ ...t, gain: t.gain * share, species }); }
  // Some things are the same whoever says them.
  if (ex.dirt > 45) tips.push({ key: 'dirt', gain: 0.1 * ex.dirt, ...staffed(s, 'The exhibit needs cleaning.', 'clean', ex.id) });
  const said = new Set<string>(), out = tips.sort((p, q) => q.gain - p.gain).filter(t => t.gain >= WORTH && !said.has(t.text) && !!said.add(t.text)).slice(0, MOST), wish = treat(s, by);
  if (out.length) return out.length < MOST ? [...out, ...wish] : out;
  const happy = mean(herd.map(x => x.happiness)), who = a ? a.name : by.size > 1 ? 'Everybody in here' : `The ${spoken(herd[0].species)[herd.length > 1 ? 1 : 0]}`, one = a || by.size > 1 || herd.length === 1;
  if (happy >= 70) return [{ key: 'happy', gain: 0, text: `${who} love${one ? 's' : ''} it here. Nice work!` }, ...wish];
  // Nothing to fix, and not happy yet. Say what is known and no more: a need that is low, or that they only just came.
  const low = lowest(herd), fresh = herd.some(x => !x.welfareLog.length), is = one ? 'is' : 'are';
  return [{ key: 'happy', gain: 0, text: low ? `${who} ${is} ${low}.` : fresh ? `${who} ${is} ${happy >= 50 ? 'settling in nicely' : 'still settling in'}.` : happy >= 50 ? `${who} ${is} doing all right.` : `${who} ${is} still a little unhappy.` }];
}
/** Leaf eaters with nothing in here at the height of their mouths. It costs them nothing, so it comes after everything that does. */
function treat(s: Sim, by: Map<SpeciesId, Animal[]>): Tip[] {
  for (const [species, l] of by) {
    const a = l.find(x => grown(s, x)), plant = a && browseWish(s, a); if (!plant) continue;
    const many = spoken(species)[1]; return [{ key: 'foliage', gain: 0, species, text: `${upper(many)} like to eat from ${topOf(species) > 1.3 && PROPS[plant].kind === 'tree' ? 'treetops' : PROPS[plant].kind === 'tree' ? 'trees' : 'bushes'}. Plant ${withA(inline(PROPS[plant].name))} with room to stand beside it.` }];
  }
  return [];
}
function about(s: Sim, ex: Exhibit, species: SpeciesId, herd: Animal[], alone: boolean): Tip[] {
  const lead = herd[0], sp = homeSpecies(species,ex.tank), fit = suitability(s, lead, FINE), up = gains(fit), out: Tip[] = [], [one, many] = spoken(species);
  const who = alone ? lead.name : `The ${herd.length > 1 ? many : one}`, are = !alone && herd.length > 1 ? 'are' : 'is';
  // Cloudy water in a tank is cured by a filter or by somebody to look after it, never by new ground.
  const wet = (): Pick<Tip, 'cure' | 'role'> => { if (!hasFilter(s, ex)) return { cure: 'filter' }; const h = helpFor(s, 'filter', ex.id); return h.state === 'none' ? { cure: 'hire', role: h.role } : h.state === 'unassigned' ? { cure: 'assign', role: h.role } : {}; };
  fit.parts.forEach((p, i) => { if (p.advice) out.push({ key: p.key, text: p.advice, gain: 0.5 * up[i], ...(p.key === 'water' && ex.tank && sp.water === 'aquatic' && (!sp.salinity || ex.salinity === sp.salinity) ? wet() : null) }); });
  const ill = herd.filter(a => a.sick), hunger = mean(herd.map(a => a.hunger)), calm = mean(herd.map(a => a.composure)), quiet = herd.map(a => calmAdvice(s, a)).find(Boolean);
  if (ill.length) out.push({ key: 'health', gain: 18 + 10 * ill.length / herd.length, ...staffed(s, `${ill[0].name} has ${ill[0].sick}.`, 'heal', ill[0].id) });
  if (hunger < 40) out.push({ key: 'food', gain: 6 + 0.4 * (40 - hunger), ...staffed(s, `${who} ${are} hungry.`, 'feed', ex.id, are === 'are' ? 'them' : lead.sex === 'm' ? 'him' : 'her') });
  if (quiet) out.push({ key: 'calm', gain: 0.12 * (100 - calm) + 0.175 * Math.max(0, 55 - calm), text: quiet });
  const held = holds(s, ex.id, species);
  if (!held.ok) out.push({ key: 'fence', gain: 25, text: `Watch out! ${upper(held.reason)}` });
  if (sp.water === 'aquatic' && !ex.tank) out.push({ key: 'water', gain: 90, text: `${who} ${are} out of the water! Get ${are === 'are' ? 'them' : 'it'} into a tank today.` });
  return out;
}
/** Only recommend alternative animals when nobody has been chosen yet. */
function empty(s: Sim, ex: Exhibit): Tip[] {
  const counts=plannedCounts(ex);
  if(counts.size){
    const tips:Tip[]=[];
    for(const [species,fit] of groupForecast(s,ex,counts,!!ex.family,FINE)){
      const held=holds(s,ex.id,species),up=gains(fit);
      if(!held.ok)tips.push({key:'fence',species,gain:25,text:`Watch out! ${upper(held.reason)}`});
      fit.parts.forEach((p,i)=>{
        if(p.advice)tips.push({key:p.key,text:p.advice,species,gain:up[i]});
      });
    }
    return tips.sort((a,b)=>b.gain-a.gain).filter((t,i,l)=>l.findIndex(q=>q.text===t.text)===i).slice(0,MOST);
  }
  const fits = SPECIES_IDS.filter(id => SPECIES[id].group!=='cryptid'&&s.canBuy(id).ok && (homeSpecies(id,ex.tank).water === 'aquatic') === ex.tank).map(id => ({ id, fit: forecast(s, ex.id, id) })).filter(x => x.fit.parts.every(p => (p.key !== 'terrain' || p.score >= 60) && (p.key !== 'space' || p.score >= 70)));
  // Only those the fence would keep in. A good home that the animal walks out of is no home.
  const safe = fits.sort((p, q) => q.fit.score - p.fit.score).filter(x => holds(s, ex.id, x.id).ok).slice(0, 3).map(x => x.id), best = safe.map(id => spoken(id)[1]), out: Tip[] = [{ key: 'empty', gain: 2, text: `This ${ex.tank ? 'tank' : 'exhibit'} is empty. Adopt an animal and put it in here.` }];
  if (best.length) out.push({ key: 'terrain', gain: 1, fits: safe, text: `It would make a good home for ${best.length > 1 ? `${best.slice(0, -1).join(', ')} or ${best[best.length - 1]}` : best[0]}.` });
  else if (fits.length) out.push({ key: 'fence', gain: 1, text: 'The fence would not hold any animal that likes this ground. Build a stronger one.' });
  return out;
}
