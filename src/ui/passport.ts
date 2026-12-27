import { trailCard } from './trail-report.ts';
// The stamps are keepsakes from this particular trip. A dolphin sighting and a visit to the
// butterfly dome leave their own pictures. The shadow on a missing stamp suggests a stop.
import type { BuildingId, GuestGroup, SpeciesId } from '../core/types.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { PASSPORT_REWARD, STAMPS, stampCount, type Stamp } from '../sim/guest-memory.ts';
import type { App } from './app.ts';
import { h, type Binds } from './dom.ts';
import { icon } from './icons.ts';
import { itemOf } from './catalogue.ts';
import { btn, section } from './parts.ts';

const stops: Record<Stamp, [title: string, example: SpeciesId | BuildingId]> = {
  land: ['Land', 'giraffe'], marine: ['Ocean', 'dolphin'], prehistoric: ['Prehistoric', 'triceratops'],
  meal: ['Food & drink', 'pizza_stand'], ride: ['Ride or show', 'ferris_wheel'], discovery: ['Discovery', 'butterfly_dome'], gift: ['Souvenir', 'gift_shop'],
};

export function passport(app: App, b: Binds, guest: () => GuestGroup) {
  return b.swap(h('div', { class: 'passport' }), () => {
    const c=guest().trail;
    return [stampCount(guest()),c?.id,c?.next,c?.state,c?.stops[0]].join(':');
  }, () => {
    const n = stampCount(guest()), earned = guest().visit?.stamps ?? [], badge = n >= PASSPORT_REWARD;
    const title = n === STAMPS.length ? 'All seven stamps!' : badge ? 'Explorer badge earned!' : 'Zoo passport';
    const tip = badge ? 'The explorer badge gave this group a happiness boost.' : 'Three different stamps earn an explorer badge and a happiness boost.';
    const c=guest().trail;
    return [
      c&&trailCard(app,c),
      h('div', { class: 'pass-title' }, icon('ticket'), h('b', null, title), h('strong', null, n + ' / ' + STAMPS.length)),
      h('div', { class: 'stamps' }, STAMPS.map(mark => {
        const got = earned.find(e => e.mark === mark), [name, example] = stops[mark], id = got?.source ?? example;
        const animal = Object.hasOwn(SPECIES, id), what = animal ? SPECIES[id as SpeciesId].name : BUILDINGS[id as BuildingId].name;
        const destination = itemOf((animal ? 'a:' : 'u:') + id);
        const go = () => {
          if (animal) app.book('species', id);
          else if (destination) app.dock(destination.cat, destination.key);
        };
        return h('button', { class: 'stamp' + (got ? ' earned' : ''), title: got ? name + ' · ' + what : 'Try ' + what,
          'aria-label': name + (got ? ' stamp earned at ' + what : ' stamp missing. Try ' + what), onclick: go },
          h('span', null, app.portrait(animal ? 'species' : 'building', id), got ? icon('check') : null), h('b', null, name));
      }), h('div', { class: 'stamp reward' + (badge ? ' earned' : '') }, h('span', null, icon('trophy')), h('b', null, 'Explorer'))),
      h('p', { class: 'note' }, tip),
      btn('Make a postcard', () => app.postcard(), { icon: 'camera', title: 'Take a photo with stamps from this visit' }),
      earned.length ? section('Highlights', h('ol', { class: 'pass-stops' }, earned.map(e => h('li', null,
        Object.hasOwn(SPECIES, e.source) ? SPECIES[e.source as SpeciesId].name : BUILDINGS[e.source as BuildingId].name)))) : null,
    ];
  });
}
