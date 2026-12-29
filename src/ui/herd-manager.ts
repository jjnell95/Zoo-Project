import type { Animal, SpeciesId } from '../core/types.ts';
import { spoken } from '../sim/animal-names.ts';
import { NEEDS, SORTS, findAnimals, leftBehind, moveGroup, placesFor, quoteGroup, sendGroup, setBreeding, type NeedId, type Place, type Query, type Result, type SortId } from '../sim/herd-plan.ts';
import { residentSitter } from './animal-study.ts';
import type { App } from './app.ts';
import { fill, h, type Child } from './dom.ts';
import { icon } from './icons.ts';
import { btn, speciesName } from './parts.ts';
import type { HerdMemory } from './sheet-memory.ts';
import { herdSizes } from './herd-sizes.ts';
import { api } from './simapi.ts';
import { join, lower, mark, money, num, plural } from './text.ts';
import './herd-manager.css';

const PAGE = 60;
export type HerdTab = 'animals' | 'sizes';
const some = (l: string[], most = 3) => l.length > most ? [...l.slice(0, most), `And ${l.length - most} more.`] : l;

/** The whole collection at one desk: find the animals, tick them, and do one thing for all of them. The clock stands still meanwhile. `away` shuts it and leaves a way back to it. */
export function herdManager(app: App, away: () => void, m: HerdMemory, need?: NeedId, exhibit = 0, tab?: HerdTab) {
  const s = app.sim(), st = s.state, q: Query = m.spot.q ?? { need: need ?? m.look.need ?? 'all', sort: m.look.sort ?? 'happiness', species: '', exhibit, text: '' }, chosen = new Set([...m.spot.chosen ?? []].filter(id => s.d.byId.animal(id)));
  let limit = m.spot.limit ?? PAGE, only = m.spot.only ?? null, now: HerdTab = 'animals', target: Place | undefined, shown: HTMLOptionElement[] = [];
  const kept = m.spot.sizes ?? {}; m.keep = () => { m.look = { need: q.need, sort: q.sort }; m.spot = { q, chosen, only, limit, tab: now, sizes: kept }; };
  if (q.exhibit && !s.d.byId.exhibit(q.exhibit)) q.exhibit = 0; if (!m.spot.q && !need && !findAnimals(s, q).length) q.need = 'all';      // last time's filter, and nobody it is for
  const status = h('div', { role: 'status', class: 'cr-status' }), tools = h('div', { class: 'hm-tools' }), body = h('div'), bar = h('div', { class: 'hm-bar' });
  const find = (o: Partial<Query> = {}) => { const l = findAnimals(s, { ...q, ...o }); return only ? l.filter(a => only!.has(a.id)) : l; };   // `only`: those a herd has too many of
  const group = () => [...chosen].map(id => s.d.byId.animal(id)).filter((a): a is Animal => !!a);
  const say = (text: string) => { status.textContent = text; };
  const told = (r: Result, did: string) => { app.sfx(r.done ? 'good' : 'deny'); say([r.done ? did : '', ...some([...new Set(r.refused)])].filter(Boolean).join(' ')); };
  const visit = (a: Animal) => { away(); app.show({ type: 'animal', id: a.id }); };

  const pick = <T extends string>(label: string, opts: [T, string][], now: T, set: (v: T) => void) => {
    const el = h('select', { 'aria-label': label }, opts.map(([value, name]) => h('option', { value, selected: value === now }, name)));
    el.value = now; el.onchange = () => { set(el.value as T); limit = PAGE; say(''); list(); }; return el;
  };
  const search = h('input', { type: 'search', maxlength: 60, placeholder: 'Find by name, species or exhibit', 'aria-label': 'Find by name, species or exhibit', autocomplete: 'off', spellcheck: 'false' });
  search.value = q.text;
  search.addEventListener('input', () => { q.text = search.value; limit = PAGE; say(''); list(); });
  function filters() {
    const kinds = [...new Set(st.animals.map(a => a.species))].sort((a, b) => speciesName(a, 2).localeCompare(speciesName(b, 2))), needs = Object.keys(NEEDS) as NeedId[];
    if (q.species && !kinds.includes(q.species)) q.species = '';
    const show = pick('Show', needs.map(id => [id, NEEDS[id].name]), q.need, v => { q.need = v; }); shown = [...show.children] as HTMLOptionElement[];
    fill(tools, search, show,
      pick<SpeciesId | ''>('Species', [['', 'Every species'], ...kinds.map((id): [SpeciesId, string] => [id, speciesName(id, 2)])], q.species, v => { q.species = v; }),
      pick('Exhibit', [['0', 'Every exhibit'], ...st.exhibits.filter(e => s.d.animalsIn(e.id).length || e.id === q.exhibit).map((e): [string, string] => [String(e.id), e.name]).sort((a, b) => a[1].localeCompare(b[1]))], String(q.exhibit), v => { q.exhibit = Number(v); }),
      pick('Sort by', (Object.keys(SORTS) as SortId[]).map(id => [id, SORTS[id].name]), q.sort, v => { q.sort = v; }));
  }

  const age = (a: Animal) => { const y = api.ageYears(s, a); return y < 1 ? plural(Math.max(1, Math.round(y * 12)), 'month') : plural(Math.floor(y), 'year'); };
  const facts = (a: Animal) => [speciesName(a.species), a.sex === 'm' ? 'male' : 'female', age(a)].join(' · ');
  const state = (a: Animal) => a.escaped ? 'Escaped' : a.sick ? `Sick: ${lower(a.sick)}` : a.hunger < 35 ? 'Hungry' : a.pregnant ? 'Expecting' : a.breedWith === 0 ? 'Breeding paused' : a.breedWith ? 'Exclusive pair' : '';
  const score = (label: string, v: number) => h('span', { class: `hm-score m-${mark(v)}`, title: label }, h('small', null, label), h('b', null, `${Math.round(v)}%`));

  function list() {
    tools.hidden = false; if (only && !st.animals.some(a => only!.has(a.id))) only = null;
    // Counted among the animals the other filters leave.
    (Object.keys(NEEDS) as NeedId[]).forEach((id, i) => { shown[i].textContent = `${NEEDS[id].name} (${num(find({ need: id }).length)})`; });
    const found = find(), rows = found.slice(0, limit), all = found.length > 0 && found.every(a => chosen.has(a.id));
    const every = btn(all ? 'Clear these' : `Select all ${num(found.length)}`, () => { for (const a of found) if (all) chosen.delete(a.id); else chosen.add(a.id); say(''); list(); }, { icon: 'check' });
    every.disabled = !found.length;
    fill(body, only && h('div', { class: 'hs-note' }, h('span', null, 'These animals are over the herd sizes you set and could go to other zoos. They stay until you choose Send away.'), btn('Show every animal', () => { only = null; limit = PAGE; say(''); list(); })),
      h('div', { class: 'hm-count' }, h('b', null, plural(found.length, 'animal')), every),
      found.length ? h('div', { class: 'hm-rows' }, rows.map(a => {
        const tick = h('input', { type: 'checkbox', checked: chosen.has(a.id), 'aria-label': `Select ${a.name}` }), row = h('div', { class: 'hm-row' });
        tick.checked = chosen.has(a.id); tick.onchange = () => { if (tick.checked) chosen.add(a.id); else chosen.delete(a.id); say(''); act(); };
        const note = state(a), home = s.d.byId.exhibit(a.exhibit)?.name ?? 'No exhibit';
        row.append(h('label', null, tick, app.portrait('species', residentSitter(s, a))),
          h('div', { class: 'hm-who' }, h('button', { class: 'gm-list-link', title: `Go to ${a.name}`, onclick: () => visit(a) }, a.name), h('small', null, facts(a)), h('small', null, home, note && h('em', null, ` · ${note}`))),
          h('div', { class: 'hm-scores' }, score('Happy', a.happiness), score('Fed', a.hunger), score('Health', a.health), score('Habitat', a.suitability)));
        return row;
      })) : h('p', { class: 'empty' }, st.animals.length ? 'No animals match. Try another filter.' : 'No animals yet. Press Adopt to bring in the first ones.'),
      found.length > limit && btn(`Show ${num(Math.min(PAGE, found.length - limit))} more`, () => { const from = limit; limit += PAGE; list(); body.querySelectorAll<HTMLElement>('.hm-row input')[from]?.focus(); }, { cls: 'roster-more' }));
    act();
  }
  function act() {
    const g = group(), n = g.length;
    if (!n) { fill(bar, h('p', null, 'Tick the animals you want to look after together.')); return; }
    // What is ticked stays ticked under another filter. Nobody goes anywhere unseen.
    const seen = new Set(find().slice(0, limit)), unseen = g.filter(a => !seen.has(a)).length;
    const free = g.filter(a => a.breedWith !== 0).length, paused = n - free;
    const move = btn('Move', () => places(), { icon: 'hand', kind: 'main' }); move.disabled = g.some(a => a.escaped); if (move.disabled) move.title = 'Your staff have to catch the escaped animals first.';
    const stop = btn('Pause breeding', () => { const r = setBreeding(s, g.map(a => a.id), 'pause'); told(r, 'Breeding is paused. Animals already expecting will still have their young.'); filters(); list(); }, { icon: 'pause' }); stop.disabled = !free;
    const go = btn('Resume breeding', () => { const r = setBreeding(s, g.map(a => a.id), 'auto'); told(r, `Breeding is automatic again for ${plural(r.done, 'animal')}.`); filters(); list(); }, { icon: 'play' }); go.disabled = !paused;
    fill(bar, h('div', null, h('b', null, `${num(n)} selected`), unseen > 0 && h('small', { class: 'hm-unseen' }, `${num(unseen)} not in view`)), h('div', { class: 'gm-acts' }, move, stop, go, btn('Send away', () => void send(), { icon: 'truck' }), btn('Clear', () => { chosen.clear(); say(''); list(); })));
  }

  function places() {
    say(''); tools.hidden = true;
    const g = group(), options = placesFor(s, g); target = options.find(p => p === target) ?? options[0];
    const draw = () => {
      const p = target, trouble = p && [...p.danger, ...p.warnings];
      fill(body, h('div', { class: 'hm-count' }, h('b', null, `Move ${g.length === 1 ? g[0].name : plural(g.length, 'animal')}`), btn('Back to the list', () => list(), { icon: 'left' })),
        !p ? h('p', { class: 'empty' }, 'No exhibit can take all of them. Choose fewer kinds of animals, or build a new exhibit.') : [
          h('div', { class: 'hm-places', role: 'radiogroup', 'aria-label': 'New home' }, options.map(o => {
            const b = h('button', { role: 'radio', class: 'hm-place', onclick: () => { target = o; draw(); } }, h('b', null, o.exhibit.name), h('small', null, `${s.d.animalsIn(o.exhibit.id).length ? plural(s.d.animalsIn(o.exhibit.id).length, 'animal') + ' there' : 'Empty'} · ${o.need} of ${plural(o.exhibit.tiles.length, 'tile')}`),
              h('span', { class: `hm-score m-${o.danger.length ? 'bad' : o.warnings.length ? 'fair' : mark(o.score)}` }, o.danger.length ? 'Not safe' : o.warnings.length ? 'With care' : `${Math.round(o.score)}% fit`));
            b.setAttribute('aria-checked', String(o === p)); return b;
          })),
          h('div', { class: 'gm-detail' }, trouble!.length ? some(trouble!, 5).map(t => h('p', { class: 'hm-warn' }, icon('alert'), t)) : h('p', null, 'They will get along here, and there is room.'), some(leftBehind(s, g, p.exhibit.id)).map(t => h('p', null, t)))]);
      const go = btn(p ? `Move to ${p.exhibit.name}` : 'Move', async () => {
        if (!p) return;
        if (p.danger.length && !await app.ask({ title: `Move them to ${p.exhibit.name} anyway?`, body: some(p.danger, 4).join(' '), yes: 'Move them', no: 'Go back', danger: true })) return;
        const r = moveGroup(s, g.map(a => a.id), p.exhibit.id); told(r, `${plural(r.done, 'animal')} moved to ${p.exhibit.name}.`); if (r.done) app.tools.stays('To undo that move, move the animals back.'); chosen.clear(); target = undefined; filters(); list();
      }, { icon: 'check', kind: 'main' }); go.disabled = !p;
      fill(bar, h('div', { class: 'gm-acts' }, go, btn('Cancel', () => list())));
    };
    draw();
  }

  async function send() {
    const g = group(), o = quoteGroup(s, g.map(a => a.id)), why = some([...new Set(o.staying.map(x => x.why))]);
    if (!o.going.length) { app.sfx('deny'); say(why.join(' ')); return; }
    const n = o.going.length, who = n === 1 ? o.going[0].name : plural(n, 'animal'), lines: Child[] = [
      `Other zoos will take good care of them and pay you ${money(o.fee)}${o.points ? `, and you earn ${num(Math.round(o.points))} conservation points` : ''}. They will not come back.`,
      o.last.length ? ` You will have no ${join(o.last.map(id => spoken(id)[1]))} left.` : '', ...some(leftBehind(s, o.going)).map(t => ' ' + t), why.length ? ` ${plural(o.staying.length, 'animal')} will stay. ${why.join(' ')}` : ''];
    if (!await app.ask({ title: `Send ${who} away?`, body: (n > 1 ? `${join(o.going.length > 6 ? [...o.going.slice(0, 5).map(a => a.name), `${n - 5} more`] : o.going.map(a => a.name))}. ` : '') + lines.join(''), yes: `Send ${who}`, no: 'Keep them', danger: true })) return;
    const r = sendGroup(s, o.going.map(a => a.id)); for (const a of o.going) chosen.delete(a.id);
    told(r, `${plural(r.done, 'animal')} went to new homes for ${money(o.fee)}.`); if (r.done) app.tools.stays(n === 1 ? `${who} has moved to another zoo.` : `${plural(r.done, 'animal')} have moved to other zoos.`); filters(); list();
  }

  const sizes = herdSizes(app, { tools, body, bar, say, exhibit, kept, visit: (id, then) => { away(); app.show({ type: 'exhibit', id }); then?.(); },
    choose(ids) { only = new Set(ids); chosen.clear(); for (const id of ids) chosen.add(id); Object.assign(q, { need: 'all', species: '', exhibit: 0, text: search.value = '' }); limit = PAGE; show('animals'); } });
  const pages: [HerdTab, HTMLButtonElement][] = [['animals', h('button', { onclick: () => { only = null; show('animals'); } }, icon('paw'), 'Animals')], ['sizes', h('button', { onclick: () => show('sizes') }, icon('family'), 'Herd sizes')]];
  function show(id: HerdTab) {
    now = id;
    for (const [t, b] of pages) b.setAttribute('aria-pressed', String(t === id));
    say(''); tools.hidden = false; tools.classList.toggle('hs-tools', id === 'sizes');
    if (id === 'sizes') sizes(); else { filters(); list(); }
  }
  show(tab ?? m.spot.tab ?? 'animals');
  return h('div', { class: 'gm-sheet hm-sheet' }, h('div', { class: 'gm-tabs' }, pages.map(p => p[1])), tools, body, h('div', { class: 'hm-foot' }, status, bar));
}
