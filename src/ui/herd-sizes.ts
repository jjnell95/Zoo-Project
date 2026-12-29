import type { Sim, SpeciesId, StandingPlan } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { inline, spoken } from '../sim/animal-names.ts';
import { quoteGroup } from '../sim/herd-plan.ts';
import { MOST, extras, extrasOf, gapsOf, herds, relatedness, suggestSizes, type Extras, type Gap, type Herd, type Size } from '../sim/population.ts';
import type { App } from './app.ts';
import { fill, h, type Child } from './dom.ts';
import { icon } from './icons.ts';
import { btn, catOf, iconBtn, speciesName } from './parts.ts';
import { join, money, num, plural } from './text.ts';

const PAGE = 60;
/** Changes a player has made and not saved, by exhibit and species. They wait there if the sheet is closed. null: no size any more. */
const drafts = new WeakMap<Sim, Map<string, Size>>();
const keyOf = (q: { exhibit: number; species: SpeciesId }) => `${q.exhibit},${q.species}`;
export const unsavedSizes = (s: Sim): boolean => !!drafts.get(s)?.size;

const GAPS: Record<Gap, string> = {
  empty: 'No animals left.', male: 'No male.', female: 'No female.', old: 'All of them are too old to breed.',
  late: 'All of them are getting old, and at this size there is no room for young. Raise the size or move one out.',
  full: 'This herd has no room for young until it is below this size.',
  litter: 'There is no room for a full litter at this size, so they breed only late in life and may go over it for a while.',
};
/** Those that say how things are and ask for nothing. */
const calm = (g: Gap) => g === 'litter' || g === 'full';
export const relatedWord = (k: number) => k < 0.005 ? 'Not related' : k < 0.06 ? 'Distant relatives' : k < 0.2 ? 'Close relatives' : 'As close as brothers and sisters';

export interface SizesPlace { show: Show; exhibit: number; text: string; limit: number }
export interface SizesDesk {
  tools: HTMLElement; body: HTMLElement; bar: HTMLElement; exhibit: number; say(text: string): void;
  /** Where the page was when the sheet was left. It is written down here as well. */
  kept?: Partial<SizesPlace>;
  /** Leave the sheet for an exhibit. */
  visit(exhibit: number, then?: () => void): void;
  /** Go through these on the page of animals. */
  choose(ids: number[]): void;
}
interface Row { herd: Herd; key: string; name: string; where: string; related: string }
type Show = 'all' | 'look' | 'unset' | 'send' | 'changed';

/** A size for every herd, what to do with those over it, and what a herd lacks. Nothing changes until it is saved, and the foot of the sheet says first who would leave. */
export function herdSizes(app: App, d: SizesDesk): () => void {
  const s = app.sim(), draft = drafts.get(s) ?? new Map<string, Size>(); drafts.set(s, draft);
  const over = new Map<string, Extras['animals']>(); let rows: Row[] = [], waiting: number[] = [], show: Show = d.kept?.show ?? 'all', exhibit = d.kept?.exhibit ?? d.exhibit, text = d.kept?.text ?? '', limit = d.kept?.limit ?? PAGE, opened = !!d.kept?.show, shown: HTMLOptionElement[] = [];

  function read() {
    over.clear(); waiting = extras(s, 'ask').flatMap(x => x.animals.map(a => a.id));
    rows = herds(s).map(herd => ({ herd, key: keyOf({ exhibit: herd.exhibit.id, species: herd.species }), name: speciesName(herd.species, 2), where: herd.exhibit.name,
      related: count(herd) > 1 ? relatedWord(relatedness(s, herd.exhibit.id, herd.species)) : '' })).sort((a, b) => a.name.localeCompare(b.name) || a.where.localeCompare(b.where));
    // The zoo may have moved on since these were set.
    const here = new Map(rows.map(r => [r.key, r])); for (const [k, q] of draft) { const r = here.get(k); if (!r || same(q.plan, r.herd.plan)) draft.delete(k); }
  }
  const count = (x: Herd) => x.young + x.adults + x.old;
  const same = (a?: StandingPlan | null, b?: StandingPlan | null) => a?.keep === b?.keep && a?.extra === b?.extra;
  const planOf = (r: Row): StandingPlan | undefined => { const q = draft.get(r.key); return q ? q.plan ?? undefined : r.herd.plan; };
  /** Who would leave if the month ended now. The clock stands still, so it is worked out once for each size. */
  function going(x: Herd, keep: number) {
    const k = `${x.exhibit.id},${x.species},${keep}`; if (!over.has(k)) over.set(k, extrasOf(s, x.exhibit, x.species, keep)); return over.get(k)!;
  }
  const gaps = (r: Row) => gapsOf(s, r.herd.exhibit, r.herd.species, planOf(r)?.keep);
  const looks = (r: Row) => { const p = planOf(r); return !!p && (count(r.herd) > p.keep || gaps(r).some(g => !calm(g))); };
  const SHOW: Record<Show, [string, (r: Row) => boolean]> = {
    all: ['All herds', () => true], look: ['Needs a look', looks], unset: ['No size yet', r => !planOf(r)], send: ['Sending extras', r => planOf(r)?.extra === 'send'], changed: ['Not saved', r => draft.has(r.key)],
  };
  const matches = (r: Row) => (!exhibit || r.herd.exhibit.id === exhibit) && (!text || `${r.name} ${speciesName(r.herd.species)} ${r.where}`.toLowerCase().includes(text));

  /** "4 zebras from Long Meadow and 2 lions from Pride Rock" */
  const from = (l: { herd: Herd; n: number }[]) => { const t = l.map(({ herd: x, n }) => `${num(n)} ${spoken(x.species)[n === 1 ? 0 : 1]} from ${x.exhibit.name}`); return join(t.length > 5 ? [...t.slice(0, 4), `${num(l.slice(4).reduce((n, x) => n + x.n, 0))} more from other herds`] : t); };
  const byHerd = (list: readonly Size[]) => list.flatMap(q => { const r = rows.find(x => x.key === keyOf(q))!, l = q.plan ? going(r.herd, q.plan.keep) : []; return l.length ? [{ herd: r.herd, n: l.length, ids: l.map(a => a.id), send: q.plan!.extra === 'send' }] : []; }).sort((a, b) => b.n - a.n);
  /** What sending comes to, in full, before anybody agrees to it. */
  function leaving(list: readonly Size[]): string {
    const l = byHerd(list).filter(x => x.send), n = l.reduce((a, x) => a + x.n, 0), rule = 'Later, other animals born here leave when they are grown and their herd is over its size. They do not come back. Animals you named, adopted or paired always stay.';
    if (!n) return `Nobody would leave this month. ${rule}`;
    const o = quoteGroup(s, l.flatMap(x => x.ids)), points = Math.round(o.points);
    return `As things stand, ${plural(n, 'animal')} would leave at the end of this month: ${from(l)}. Other zoos pay about ${money(o.fee)}${points ? `, and you earn about ${plural(points, 'conservation point')}` : ''}. ${rule}`;
  }

  function tools() {
    const search = h('input', { type: 'search', maxlength: 60, placeholder: 'Find by species or exhibit', 'aria-label': 'Find a herd by species or exhibit', autocomplete: 'off', spellcheck: 'false' }); search.value = text;
    search.addEventListener('input', () => { text = search.value.trim().toLowerCase(); limit = PAGE; list(); });
    const pick = (label: string, opts: [string, string][], now: string, set: (v: string) => void) => {
      const el = h('select', { 'aria-label': label }, opts.map(([value, name]) => h('option', { value }, name))); el.value = now; el.onchange = () => { set(el.value); limit = PAGE; d.say(''); list(); }; return el;
    };
    const homes = new Map(rows.map(r => [String(r.herd.exhibit.id), r.where]));
    if (exhibit && !homes.has(String(exhibit))) exhibit = 0;
    const which = pick('Show', (Object.keys(SHOW) as Show[]).map(id => [id, SHOW[id][0]]), show, v => { show = v as Show; }); shown = [...which.children] as HTMLOptionElement[];
    fill(d.tools, search, which,
      pick('Exhibit', [['0', 'Every exhibit'], ...[...homes].sort((a, b) => a[1].localeCompare(b[1]))], String(exhibit), v => { exhibit = Number(v); }));
  }
  const counts = () => { const near = rows.filter(matches); (Object.keys(SHOW) as Show[]).forEach((id, i) => { shown[i].textContent = `${SHOW[id][0]} (${num(near.filter(SHOW[id][1]).length)})`; }); };

  function change(r: Row, plan: StandingPlan | null, el: HTMLElement) {
    if (same(plan, r.herd.plan)) draft.delete(r.key); else draft.set(r.key, { exhibit: r.herd.exhibit.id, species: r.herd.species, plan });
    d.say(''); fillRow(r, el); counts(); foot(); app.sfx('click');
  }
  function fillRow(r: Row, el: HTMLElement) {
    const x = r.herd, n = count(x), plan = planOf(r), who = `${inline(r.name)} in ${r.where}`, changed = draft.has(r.key), said: Child[] = [];
    if (plan) {
      const spare = n - plan.keep, go = spare > 0 ? going(x, plan.keep) : [];
      if (spare > 0) {
        const line = `${num(spare)} over this size. `;
        said.push(!go.length ? h('p', null, `${line}None of them can go yet.`) : plan.extra === 'send' ? h('p', { class: 'hs-leave' }, icon('truck'), `${plural(go.length, 'animal')} ${changed ? 'would' : 'will'} leave at the end of this month.`) :
          h('div', { class: 'hs-gap' }, h('span', null, `${line}${num(go.length)} could go to other zoos.`), !changed && btn('Choose who goes', () => d.choose(go.map(a => a.id)), { icon: 'truck', title: `Choose which ${who} go` })));
      }
      const l = gaps(r), wants = l.filter(g => !calm(g));
      if (wants.length) said.push(h('div', { class: 'hs-gap' }, h('span', null, icon('alert'), wants.map(g => GAPS[g]).join(' ')), wants.some(g => g !== 'late') && btn('Adopt', () => adopt(x, l), { icon: 'paw', title: `Adopt more ${who}` })));
      if (!wants.length) for (const g of l) said.push(h('p', null, GAPS[g]));
    }
    el.classList.toggle('changed', changed);
    const facts = n ? `${[x.young && `${num(x.young)} young`, x.adults && plural(x.adults, 'adult'), x.old && `${num(x.old)} old`].filter(Boolean).join(', ')}${x.expecting ? ` · ${num(x.expecting)} expecting` : ''}` : 'Nobody lives here now';
    // At either end the key under the finger goes dead, and the focus moves to the other one and not to the way out.
    const step = (by: number) => { const keep = plan!.keep + by, on = el.contains(document.activeElement); change(r, { keep, extra: plan!.extra }, el); if (on && (keep <= 1 || keep >= MOST)) el.querySelector<HTMLElement>('.stepper button:enabled')?.focus({ preventScroll: true }); }, extra = (v: StandingPlan['extra'], name: string, title: string) => {
      const b = h('button', { title, 'aria-label': `${name}: extra ${who}`, onclick: () => change(r, { keep: plan!.keep, extra: v }, el) }, name); b.setAttribute('aria-pressed', String(plan!.extra === v)); return b; };
    const less = plan && iconBtn('minus', `Lower the size for ${who}`, () => step(-1), 'sm'), more = plan && iconBtn('plus', `Raise the size for ${who}`, () => step(1), 'sm');
    if (less) less.disabled = plan!.keep <= 1; if (more) more.disabled = plan!.keep >= MOST;
    const set = () => {
      const q = suggestSizes(s).find(q => keyOf(q) === r.key)?.plan ?? { keep: r.herd.plan?.keep ?? Math.max(1, SPECIES[x.species].groupMin), extra: 'ask' as const };
      change(r, { keep: q.keep, extra: 'ask' }, el); el.querySelector<HTMLElement>('.stepper output + button')?.focus({ preventScroll: true });
    };
    fill(el, h('span', { class: 'hs-pic' }, app.portrait('species', x.species)),
      h('div', { class: 'hm-who' }, h('b', null, r.name), changed && h('em', null, ' Not saved'), h('small', null, h('button', { class: 'gm-list-link', title: `Go to ${r.where}`, onclick: () => d.visit(x.exhibit.id) }, r.where)), h('small', null, facts), r.related && h('small', null, r.related)),
      plan ? h('div', { class: 'hs-set' }, h('div', { class: 'stepper', role: 'group', 'aria-label': `Size for ${who}` }, less!, h('output', { 'aria-live': 'polite' }, h('small', null, 'Size '), num(plan.keep)), more!, iconBtn('close', `No size for ${who}`, () => { change(r, null, el); el.querySelector<HTMLElement>('.hs-new')?.focus({ preventScroll: true }); }, 'sm')),
        h('div', { class: 'hs-extra', role: 'group', 'aria-label': `Extra ${who}` }, h('small', null, 'Extras'), h('div', { class: 'seg' }, extra('ask', 'Ask me', 'List them for me. Nobody leaves until I send them.'), extra('send', 'Send', 'Send them to other zoos at the end of each month.')))) :
        h('div', { class: 'hs-set' }, (() => { const b = btn('Set a size', set, { icon: 'plus', cls: 'hs-new' }); b.setAttribute('aria-label', `Set a size for ${who}`); return b; })()),
      said.length > 0 && h('div', { class: 'hs-said' }, said));
  }
  /** Nothing is bought here: the catalog opens on the animal, and the player places it. */
  function adopt(x: Herd, l: Gap[]) {
    d.visit(x.exhibit.id, () => {
      app.dock(catOf(SPECIES[x.species]), 'a:' + x.species); app.tools.setOpts({ group: false, ...(l.includes('male') ? { sex: 'm' } : l.includes('female') ? { sex: 'f' } : {}) });
    });
  }

  function list() {
    const found = rows.filter(r => matches(r) && SHOW[show][1](r));
    counts(); if (d.kept) Object.assign(d.kept, { show, exhibit, text, limit });
    fill(d.body, waiting.length > 0 && h('div', { class: 'hs-note' }, h('span', null, `${plural(waiting.length, 'animal is', 'animals are')} over the sizes you set and could go to other zoos. They stay until you send them.`), btn('Choose who goes', () => d.choose(waiting), { icon: 'truck' })),
      h('p', null, 'A herd with a size stops breeding before it grows past it. Extras are the grown animals born here that are over the size. A herd with no size carries on as before.'),
      found.length ? h('div', { class: 'hm-rows hs-rows' }, found.slice(0, limit).map(r => { const el = h('div', { class: 'hm-row hs-row', role: 'group', 'aria-label': `${r.name}, ${r.where}` }); fillRow(r, el); return el; })) :
        h('p', { class: 'empty' }, rows.length ? 'No herds match. Try another filter.' : 'No animals yet. Press Adopt to bring in the first ones.'),
      found.length > limit && btn(`Show ${num(Math.min(PAGE, found.length - limit))} more`, () => { const at = limit; limit += PAGE; list(); d.body.querySelectorAll<HTMLElement>('.hs-row')[at]?.querySelector<HTMLElement>('button')?.focus(); }, { cls: 'roster-more' }));
    foot();
  }

  function foot() {
    const list = [...draft.values()], unset = rows.filter(r => !r.herd.plan).length;
    if (!list.length) {
      const send = rows.filter(r => r.herd.plan?.extra === 'send').length;
      fill(d.bar, h('div', null, h('b', null, `${num(rows.length - unset)} of ${plural(rows.length, 'herd')} ${rows.length - unset === 1 ? 'has' : 'have'} a size`), h('small', { class: 'hs-foot' }, send ? `${plural(send, 'herd')} ${send === 1 ? 'sends' : 'send'} extras to other zoos each month.` : 'No herd sends animals away by itself.')),
        h('div', { class: 'gm-acts' }, unset > 0 && btn('Suggest sizes for all', () => suggest(), { icon: 'star', kind: 'main' }))); return;
    }
    const n = byHerd(list).filter(x => x.send).reduce((a, x) => a + x.n, 0), sends = list.some(q => q.plan?.extra === 'send');
    fill(d.bar, h('div', { role: 'status' }, h('b', null, `${plural(list.length, 'change')} not saved`), h('small', { class: n ? 'hm-unseen' : 'hs-foot' }, n ? `${plural(n, 'animal')} would leave at the end of this month.` : sends ? 'Nobody would leave this month. Extras would go later.' : 'These changes send nobody away.')),
      h('div', { class: 'gm-acts' }, btn('Save sizes', () => void save(), { icon: 'check', kind: 'main' }), btn('Drop changes', () => { draft.clear(); d.say('Your changes are gone.'); draw(); }, { icon: 'undo' })));
  }

  async function save() {
    const list = [...draft.values()];
    // Asked whenever a herd would send more than it did.
    const more = list.filter(q => { const was = rows.find(r => r.key === keyOf(q))!.herd.plan; return q.plan?.extra === 'send' && !(was?.extra === 'send' && was.keep <= q.plan.keep); });
    if (more.length && !await app.ask({ title: `Let ${more.length === 1 ? 'this herd' : `these ${num(more.length)} herds`} send extras away?`, body: leaving(more), yes: 'Save and send extras', no: 'Go back', danger: true })) return;
    apply(list, plural(list.length, 'change') + ' saved.');
  }
  function apply(herdsToo: Size[], done: string) {
    const o = app.run({ type: 'standingPlan', herds: herdsToo }, 'good');
    if (o.ok) draft.clear();
    draw(); d.say(o.ok ? done : o.reason ?? 'The sizes could not be set.');
  }

  /** Every herd with no size gets one, after a look at what it means. Asking is always the choice it opens on. */
  function suggest(extra: StandingPlan['extra'] = 'ask') {
    d.say(''); d.tools.hidden = true;
    const offers = suggestSizes(s), said = h('div', { class: 'gm-detail hs-means', role: 'status' }), acts = h('div', { class: 'gm-acts' });
    const all = offers.map(q => { const { herd } = rows.find(r => r.key === keyOf(q))!; return { q, herd, now: count(herd), go: going(herd, q.plan!.keep).length, stop: gapsOf(s, herd.exhibit, herd.species, q.plan!.keep).some(g => g === 'full' || g === 'late') }; }).sort((a, b) => b.go - a.go), spare = all.reduce((n, x) => n + x.go, 0), stop = all.filter(x => x.stop).length;
    const draw2 = () => {
      const list = offers.map(q => ({ ...q, plan: { keep: q.plan!.keep, extra } })), send = extra === 'send';
      fill(said, send ? [h('b', { class: 'hs-leave' }, icon('truck'), spare ? `${plural(spare, 'animal')} would leave your zoo` : 'Animals would leave your zoo later'), h('p', null, leaving(list))] :
        [h('b', null, icon('check'), 'Nobody leaves your zoo'), h('p', null, spare ? `${plural(spare, 'animal is', 'animals are')} over these sizes and could go. You get a list at the end of the month, and they stay until you send them.` : 'If a herd goes over its size later, you get a list. Everybody stays until you send them.')]);
      fill(acts, btn(`Set ${plural(offers.length, 'size')}${send ? ' and send extras' : ''}`, () => apply(list, `${plural(list.length, 'herd')} now ${list.length === 1 ? 'has' : 'have'} a size.${send ? ' Extras leave at the end of each month. Undo takes the sizes back, but not animals that have left.' : ' Nobody is sent away.'}`), { icon: 'check', kind: send ? 'warn' : 'main' }), btn('Cancel', () => draw()));
    };
    const choice = (v: StandingPlan['extra'], name: string, note: string) => { const r = h('input', { type: 'radio', name: 'hs-extra', value: v }); r.checked = v === extra; r.onchange = () => { extra = v; draw2(); }; return h('label', null, r, h('span', null, h('b', null, name), h('small', null, note))); };
    fill(d.body, h('div', { class: 'hm-count' }, h('b', null, `Sizes for ${plural(offers.length, 'herd')}`), btn('Back to the herds', () => draw(), { icon: 'left' })),
      h('p', null, `These sizes fit how each species likes to live and the room it has. Herds stop breeding before they grow past them. ${stop ? `${plural(stop, 'herd has', 'herds have')} no room for young until there are fewer animals or you raise the size. ` : ''}Sizes you have set already stay as they are.`),
      h('div', { class: 'hs-choice', role: 'radiogroup', 'aria-label': 'What happens to extra animals' }, choice('ask', 'Ask me about extras', 'You decide who goes.'), choice('send', 'Send extras to other zoos', 'They leave by themselves at the end of each month.')), said,
      h('div', { class: 'hs-offers' }, all.map(({ q, herd: x, now, go }) => h('div', null, h('span', null, h('b', null, speciesName(x.species, 2)), h('small', null, x.exhibit.name)), h('span', null, h('b', null, `Size ${num(q.plan!.keep)}`), h('small', null, `${num(now)} now${go ? `, ${num(go)} extra` : ''}`))))));
    draw2(); fill(d.bar, acts); d.body.querySelector<HTMLInputElement>('input:checked')?.focus({ preventScroll: true });
  }

  function draw() { d.tools.hidden = false; read(); if (show !== 'all' && !rows.some(SHOW[show][1])) show = 'all'; tools(); list(); }
  /** The first look is at what the player ought to see, if there is anything. */
  return () => { if (!opened) { opened = true; if (!exhibit) show = 'look'; } draw(); };
}
