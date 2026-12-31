// A party's day so far, newest last: what they did, and what did not work out. Each line leads to the exhibit or the building while it still stands.
import type { BuildingId, GuestGroup, Ref, SpeciesId } from '../core/types.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { spoken, withA } from '../sim/animal-names.ts';
import { failed, type Did, type Moment } from '../sim/guest-day.ts';
import type { App } from './app.ts';
import { h, type Binds } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { section } from './parts.ts';

const PIC: Partial<Record<Did, IconId>> = { saw: 'paw', talk: 'chat', feeding: 'food', show: 'star', ride: 'ticket', visit: 'house', food: 'food', drink: 'drop', gift: 'gift', badge: 'trophy', passport: 'trophy' };
const NEEDED: Record<string, Record<string, string>> = {
  bladder: { none: 'Found no restroom', line: 'Needed a restroom, but the line was too long', price: 'Could not pay for a restroom', far: 'The nearest restroom was too far away', '': 'Did not get to a restroom' },
  hunger: { none: 'Found nothing to eat', line: 'Wanted food, but the line was too long', price: 'Wanted food, but it cost too much', far: 'The nearest food was too far away', '': 'Stayed hungry' },
  thirst: { none: 'Found nothing to drink', line: 'Wanted a drink, but the line was too long', price: 'Wanted a drink, but it cost too much', far: 'The nearest drink was too far away', '': 'Stayed thirsty' },
  energy: { none: 'Found nowhere to sit', line: 'Wanted to sit, but every seat was taken', price: 'Could not pay for a seat', far: 'The nearest seat was too far away', '': 'Did not get to sit down' },
};
const GOT: Partial<Record<BuildingId, string>> = {
  valley_market:'Had lunch at the market', spring_washrooms:'Stopped for a refill', orchid_court:'Rested among the orchids',
  cloud_glasshouse:'Walked through the glasshouse', tide_lab:'Matched wildlife to the shore',
  cedar_terrace:'Ate on the cedar terrace', wildlife_studio:'Chose a wildlife print', ranger_club:'Played the ranger quiz', steppe_kitchen:'Shared a plate of empanadas',
  whale_watch:'Joined a whale watch',predator_hide:'Looked for predators',manta_gliders:'Rode the manta gliders',coconut_cafe:'Shared fruit bowls and cold coconut water',
  balloon_safari: 'Rode in a balloon', panda_buns: 'Picked up warm panda buns',
  track_lab: 'Matched animal tracks', firefly_glade: 'Rested with the fireflies',
  refill_station:'Refilled a bottle', orchard_cart:'Picked up fresh fruit', trail_lodge:'Stopped at the trailhead',
  coral_nursery:'Learned how a reef grows', fossil_gallery:'Saw the fossil collection', quiet_garden:'Rested by the lily pool',
  forest_table:'Stopped for a picnic', mist_arch:'Cooled off in the mist',
  balloon_cart: 'Got a balloon', umbrella_cart: 'Got an umbrella', safari_hats: 'Got a safari hat', sponsor: 'Helped sponsor an animal', photo_booth: 'Took a photo together', face_paint: 'Got a face painted',
  playground: 'Had fun playing', splash_pad: 'Had fun splashing', info_booth: 'Asked for directions',
};
/** One line in plain words. The place it happened is named beside it. */
export function dayLine([did, , , of, n, why]: Moment): string {
  const kind = Object.hasOwn(SPECIES, of) ? spoken(of as SpeciesId) : null, many = kind?.[1] ?? 'animals', often = n < 2 ? '' : n === 2 ? ', twice' : `, ${n} times`;
  switch (did) {
    case 'saw': return `Saw ${many}${n < 2 ? '' : ` and ${n === 2 ? 'one other kind of animal' : `${n - 1} other kinds of animals`}`}`;
    case 'nosee': return (why === 'empty' ? 'Found no animals here' : why === 'path' ? `Found no path to see the ${many}` : `Could not see the ${many}${{ far: ', too far away', plants: ', plants in the way', building: ', a building in the way', fence: ' through the fence', hiding: ', they were hiding' }[why] ?? ''}`) + often;
    case 'talk': return 'Listened to a tour guide';
    case 'feeding': return (why === 'fed' ? `Watched the ${many} being fed` : 'Went to a feeding talk') + often;
    case 'show': return 'Watched a show' + often;
    case 'ride': return (GOT[of as BuildingId] ?? 'Went on a ride') + often;
    case 'visit': return (GOT[of as BuildingId] ?? 'Went in for a look') + often;
    case 'food': return (GOT[of as BuildingId] ?? 'Got something to eat') + often;
    case 'drink': return (GOT[of as BuildingId] ?? 'Got something to drink') + often;
    case 'gift': return (GOT[of as BuildingId] ?? 'Got a souvenir') + often;
    case 'table': return (GOT[of as BuildingId] ?? 'Sat down at a table') + often;
    case 'bench': return (GOT[of as BuildingId] ?? 'Sat down for a rest') + often;
    case 'badge': return 'Earned the explorer badge';
    case 'passport': return 'Filled the whole zoo passport';
    case 'line': return 'The line was too long' + often;
    case 'need': return (NEEDED[of]?.[why] ?? 'Missed something they needed') + often;
    case 'scare': return `Was scared by ${withA(kind?.[0] ?? 'animal')}${often}`;
  }
}
const PLACES: readonly Did[] = ['saw', 'nosee', 'talk', 'feeding', 'scare'];

export function daySoFar(app: App, b: Binds, guest: () => GuestGroup) {
  const sim = app.sim(), by = sim.d.byId, day = () => guest().visit?.day ?? [];
  /** Where it was, if that is still there. */
  const place = ([did, , id, of]: Moment): { ref: Ref; name: string } | null => {
    if (!id) return null;
    if (PLACES.includes(did)) { const e = by.exhibit(id); return e ? { ref: { type: 'exhibit', id }, name: e.name } : null; }
    const x = by.building(id); return x && (did === 'need' || x.def === of) ? { ref: { type: 'building', id }, name: BUILDINGS[x.def].name } : null;
  };
  return section('Their day so far', b.list(h('div', { class: 'day' }), day, m => m.join('|'), (get, bb) => {
    const m = get(), bad = failed(m[0]), text = dayLine(m);
    return bb.swap(h('div', { class: 'day-i' + (bad ? ' bad' : '') }), () => place(m)?.name ?? '', () => {
      const at = place(m), says = [icon(bad ? 'alert' : PIC[m[0]] ?? 'check'), h('span', null, h('b', null, text), at ? h('small', null, at.name) : null)];
      return at ? h('button', { class: 'day-go', title: `Show ${at.name}`, 'aria-label': `${text}. Show ${at.name}`, onclick: () => app.show(at.ref) }, says, icon('right', 'day-r')) : h('div', { class: 'day-go' }, says);
    });
  }, 'They have only just come in.'));
}
