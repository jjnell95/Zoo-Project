import { pinniped } from '../sim/coastal.ts';
// The big pages in the middle: the zoo status (rating, money, graphs, awards, advertising, loan), research, and the facts about one animal.
import { h, Binds, cameFrom, isPhone, segmented, fill, type Child } from './dom.ts';
import { fossilSearch } from './fossils.ts';
import { face, icon } from './icons.ts';
import { api } from './simapi.ts';
import { afford, btn, catOf, iconBtn, meter, row, section, speciesName, speciesOf, stepper, tabStrip } from './parts.ts';
import { lineChart } from './chart.ts';
import { favorites, groupWords, researchName, shelterWord } from './catalogue.ts';
import { progressWords } from './award-words.ts';
import { trophyFor } from '../sim/trophies.ts';
import { landscape } from './biome.ts';
import { net } from './hud.ts';
import type { App, BookTab } from './app.ts';
import type { Ledger, LedgerKey, MonthStat, ResearchNode, SpeciesDef, SpeciesId, Track } from '../core/types.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { BARRIERS, BUILDINGS, DIGS, PATHS, PROPS, RESEARCH, SPECIES, SPECIES_IDS } from '../content/index.ts';
import { AWARDS, AWARD_GROUPS, type AwardDef } from '../content/awards.ts';
import type { Look, Progress } from '../sim/awards.ts';
import { spoken } from '../sim/animal-names.ts';
import { BIOME, DIET, LEDGER, LEDGER_ORDER, STATUS, TRACK, cap, dayDate, delta, inline, join, money, monthName, monthShort, months, num, plural, price, ratingWord } from './text.ts';

const TITLES: Record<BookTab, string> = { zoo: 'Zoo status', research: 'Research', species: 'Animal facts' };
type ZooTab = 'overview' | 'money' | 'graphs' | 'awards' | 'ads' | 'loan';
const ZOO: { id: ZooTab; name: string }[] = [{ id: 'overview', name: 'Overview' }, { id: 'money', name: 'Money' }, { id: 'graphs', name: 'Graphs' }, { id: 'awards', name: 'Awards' }, { id: 'ads', name: 'Advertising' }, { id: 'loan', name: 'Loan' }];
const ADS = [{ name: 'None', note: 'People only hear about your zoo from their friends.' }, { name: 'Flyers', note: 'Flyers in stores and schools.' }, { name: 'Radio', note: 'Radio ads all over town.' }, { name: 'Television', note: 'TV ads all over the state.' }];
const PARTS: { key: 'welfare' | 'variety' | 'guests' | 'grounds' | 'mission'; name: string; how: string }[] = [
  { key: 'welfare', name: 'Happy animals', how: 'Give every animal a good exhibit.' }, { key: 'guests', name: 'Happy guests', how: 'Food, drinks, restrooms and benches help.' }, { key: 'variety', name: 'Animal variety', how: 'Adopt more kinds, popular ones most of all.' },
  { key: 'grounds', name: 'Pretty and clean', how: 'Plant flowers and trees. Sweep up trash.' }, { key: 'mission', name: 'Learning', how: 'Hire tour guides. Raise babies for other zoos.' }];
type Graph = { id: string; name: string; of: (m: MonthStat) => number; fmt: (n: number) => string };
const GRAPHS: Graph[] = [{ id: 'money', name: 'Money', of: m => m.money, fmt: money }, { id: 'guests', name: 'Guests', of: m => m.guests, fmt: num }, { id: 'population', name: 'Animal count', of: m => m.population!, fmt: num }, { id: 'births', name: 'Births', of: m => m.births, fmt: num }, { id: 'animals', name: 'Animal happiness', of: m => m.animalHappiness, fmt: num }, { id: 'mood', name: 'Guest happiness', of: m => m.guestHappiness, fmt: num }, { id: 'rating', name: 'Zoo rating', of: m => m.rating, fmt: num }];

/** What a research project opens up, as things with pictures. */
export function unlocks(id: string): { kind: 'species' | 'barrier' | 'building' | 'prop' | 'path'; id: string; name: string }[] {
  const pick = <T extends { id: string; name: string; research?: string }>(kind: 'species' | 'barrier' | 'building' | 'prop' | 'path', t: Record<string, T>) => Object.values(t).filter(d => d.research === id).map(d => ({ kind, id: d.id, name: d.name }));
  return [...pick('species', SPECIES), ...pick('barrier', BARRIERS), ...pick('building', BUILDINGS), ...pick('prop', PROPS), ...pick('path', PATHS)];
}
/** Research points a month at a funding level, labs included. */
export const pointsPerMonth = (budget: number, labs: number) => (api.RESEARCH_POINTS[budget as 0 | 1 | 2 | 3] ?? 0) * (1 + 0.25 * labs);

export class Books {
  el: HTMLElement; private tab: BookTab | null = null; private b = new Binds(); private body = h('div', { class: 'paper book-body' }); private strip = h('div', { class: 'tabs', role: 'tablist' }); private title = h('h2', { class: 'sign' }); private back: HTMLElement | null = null;
  private fossilQuery = ''; private sought = '';   // the award whose missing animals were looked up: the page opens there next time
  private zooTab: ZooTab = 'overview'; private graph = 'money'; private field: Track | 'digs' = 'husbandry'; private node = ''; private sp: SpeciesId = 'lion'; private months = '';
  constructor(private app: App, private onOpen: (t: BookTab | null) => void, private onTurn: () => void = () => {}) {   // `onTurn`: another page is showing, or none. The keys that open them show it at once
    this.el = h('section', { class: 'book wood', hidden: true, role: 'dialog', tabindex: '-1' }, h('header', { class: 'head' }, this.title, iconBtn('close', 'Close', () => { app.sfx('close'); this.open(null); }, 'head-b')), this.strip, this.body);
  }
  current() { return this.tab; }
  /** The tab of the zoo status that is showing. */
  page() { return this.tab === 'zoo' ? this.zooTab : null; }
  open(tab: BookTab | null, arg?: string) {
    const was = this.tab, held = this.el.contains(document.activeElement); if (tab && !was) this.back = cameFrom();
    this.fossilQuery = arg?.startsWith('digs:') ? SPECIES[arg.slice(5) as SpeciesId]?.name ?? '' : '';
    this.tab = tab; this.el.hidden = !tab; this.app.root.classList.toggle('has-book', !!tab); this.b = new Binds(); this.onOpen(tab); if (!tab) { fill(this.body); if (was) this.onTurn(); if (was && held) this.back?.focus({ preventScroll: true }); return; }
    if (tab === 'zoo' && arg && ZOO.some(z => z.id === arg)) this.zooTab = arg as ZooTab; if (tab === 'species' && arg) this.sp = arg as SpeciesId; if (tab === 'research' && arg) { const n = RESEARCH.find(r => r.id === arg); this.node = n ? arg : ''; this.field = n?.track ?? 'digs'; }
    this.title.textContent = TITLES[tab]; this.el.setAttribute('aria-label', TITLES[tab]); this.el.dataset.page = tab; const { sought } = this; this.draw(); if (was !== tab) ((sought && this.el.querySelector<HTMLElement>(`[data-award="${sought}"] .btn`)) || this.el).focus({ preventScroll: true });      // back to the button that led away
  }
  private strips<T extends string>(defs: { id: T; name: Child }[], get: () => T, set: (v: T) => void) { this.strip.hidden = false; this.strip.classList.toggle('many', defs.length > 5); fill(this.strip, tabStrip(defs, get, v => { set(v as T); this.app.sfx('click'); this.draw(); })); }
  private draw() {
    this.b = new Binds(); const { b } = this; this.months = String(this.app.sim().state.history.length);
    if (this.tab === 'zoo') { this.strips(ZOO, () => this.zooTab, v => { this.zooTab = v; }); fill(this.body, this.zooTab === 'overview' ? this.overview(b) : this.zooTab === 'money' ? this.money(b) : this.zooTab === 'graphs' ? this.graphs() : this.zooTab === 'awards' ? this.awards(b) : this.zooTab === 'ads' ? this.ads(b) : this.loan(b)); }
    else if (this.tab === 'research') { const S = this.app.sim().state.research; this.strips([...(Object.keys(TRACK) as Track[]).map(t => ({ id: t as Track | 'digs', name: [TRACK[t], h('em', null, `${RESEARCH.filter(r => r.track === t && S.done.includes(r.id)).length}/${RESEARCH.filter(r => r.track === t).length}`)] as Child })), { id: 'digs' as const, name: 'Fossil digs' as Child }], () => this.field, v => { this.field = v; this.node = this.fossilQuery = ''; }); fill(this.body, this.research(b)); }
    else { this.strip.hidden = true; fill(this.body, this.facts(SPECIES[this.sp])); }
    this.body.scrollTop = 0; if (this.node) this.body.querySelector(`[data-node="${this.node}"]`)?.scrollIntoView({ block: 'center' });
    if (this.sought && this.page() === 'awards') { this.body.querySelector(`[data-award="${this.sought}"]`)?.scrollIntoView({ block: 'center' }); this.sought = ''; } this.onTurn();
  }
  update() { if (!this.tab) return; if (this.tab === 'zoo' && (this.zooTab === 'money' || this.zooTab === 'graphs') && this.months !== String(this.app.sim().state.history.length)) { const at = this.body.scrollTop; this.draw(); this.body.scrollTop = at; } this.b.update(); }

  /* ---------------------------------------------------------------- zoo status */
  private overview(b: Binds) {
    const { app } = this, sim = app.sim(), S = () => sim.state, setAd = (v: number) => app.run({ type: 'setAdmission', price: Math.max(0, Math.round(v * 40) / 40) }, 'click'), fair = () => api.fairPrice(sim), ratio = () => S().admission / Math.max(0.05, fair()), tone = () => ratio() > 1.35 ? -1 : ratio() > 1.1 ? 0 : 1;
    const name = h('input', { type: 'text', maxlength: 32, value: S().zooName, autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Name of your zoo', onchange: () => { const v = name.value.trim(); if (v) app.run({ type: 'rename', ref: 'zoo', name: v }, 'click'); else name.value = S().zooName; } });
    const big = (get: () => string, label: string) => h('div', { class: 'big-n' }, b.text(h('strong'), get), h('span', null, label));
    return h('div', { class: 'cols' }, h('div', null, h('label', { class: 'field' }, h('span', null, 'Name of your zoo'), name),
      section('Admission price', h('div', { class: 'price-row' }, stepper(b, 'Admission price', () => price(S().admission), () => setAd(S().admission - 0.05), () => setAd(S().admission + 0.05)), b.swap(h('span', { class: 'price-say' }), () => String(tone()), () => [face(tone() as -1 | 0 | 1), h('small', null, tone() < 0 ? 'Too expensive. Many guests turn around.' : tone() < 1 ? 'A bit expensive for some guests.' : 'Guests think this is fair.')])), h('div', { class: 'fair' }, b.text(h('span'), () => `Guests would pay about ${price(fair())}.`), btn('Use that', () => setAd(fair())))),
      btn('Manage guests',()=>app.manageGuests('gate'),{icon:'crowd',cls:'gm-open'}),
      h('div', { class: 'bigs-n' }, big(() => num(S().animals.length), 'animals'), big(() => num(new Set(S().animals.map(a => a.species)).size), 'kinds'), big(() => num(S().counters.guestsThisMonth), 'guests this month'), big(() => num(S().counters.births), 'babies born'))),
    h('div', null, h('div', { class: 'rate-top' }, icon('star', 'gold'), b.text(h('strong'), () => num(S().rating)), h('div', null, h('b', null, 'Zoo rating'), b.text(h('small'), () => ratingWord(S().rating)))), PARTS.map(p => h('div', { class: 'rate-part' }, meter(b, p.name, () => S().ratingParts[p.key]), h('small', null, p.how)))), h('div', { class: 'span2' }, section('What guests are saying', b.list(h('div', { class: 'said two' }), () => api.opinion(sim).slice(0, 6), o => o.text, g => h('p', { class: `bub b${g().tone}` }, g().text), 'Nobody has said anything yet.'))));
  }
  private wide() { const k = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1; return Math.round(Math.min(900, Math.max(320, this.body.clientWidth / k - 40))); }
  private money(b: Binds) {
    const s = this.app.sim().state, cols = s.history.slice(isPhone() ? -2 : -4), total = (l: Ledger) => Object.values(l).reduce((n, v) => n + (v ?? 0), 0);
    const keys = LEDGER_ORDER.filter(k => cols.some(c => Math.abs(c.ledger[k] ?? 0) >= 0.05) || Math.abs(s.ledger[k] ?? 0) >= 0.05), inc = keys.filter(k => ((s.ledger[k] ?? 0) + cols.reduce((n, c) => n + (c.ledger[k] ?? 0), 0)) >= 0), out = keys.filter(k => !inc.includes(k)), cell = (v: number) => h('td', { class: v < 0 ? 'neg' : v > 0 ? 'pos' : 'nil' }, v ? money(v) : '0');
    const line = (k: LedgerKey) => h('tr', null, h('th', { scope: 'row' }, LEDGER[k]), cols.map(c => cell(c.ledger[k] ?? 0)), b.text(b.attr(h('td'), 'class', () => `now ${Math.abs(s.ledger[k] ?? 0) < 0.05 ? 'nil' : (s.ledger[k] ?? 0) < 0 ? 'neg' : 'pos'}`), () => money(s.ledger[k] ?? 0)));
    const sum = (name: string, ks: LedgerKey[]) => ks.length ? [h('tr', { class: 'grp' }, h('th', { scope: 'rowgroup', colspan: cols.length + 2 }, name)), ks.map(line)] : null;
    return [h('div', { class: 'money-top' }, h('div', null, h('small', null, 'Cash'), b.text(h('strong'), () => s.freeBuild ? 'No limit' : money(s.money))), h('div', null, h('small', null, 'This month so far'), b.text(b.attr(h('strong'), 'class', () => net(this.app.sim()) < 0 ? 'neg' : 'pos'), () => delta(net(this.app.sim()))))),
      keys.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'ledger' }, h('thead', null, h('tr', null, h('th', null, ''), cols.map(c => h('th', { scope: 'col' }, monthName(s.startMonth + c.month).slice(0, 3))), h('th', { scope: 'col', class: 'now' }, 'Now'))), h('tbody', null, sum('Income', inc), sum('Expenses', out)), h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Total'), cols.map(c => cell(total(c.ledger))), b.text(b.attr(h('td'), 'class', () => `now ${total(s.ledger) < 0 ? 'neg' : 'pos'}`), () => money(total(s.ledger))))))) : h('p', { class: 'empty' }, 'You have not earned or spent anything yet.')];
  }
  private graphs() {
    const s = this.app.sim().state, g = GRAPHS.find(x => x.id === this.graph)!;
    // Older saves start counting residents at their next month end.
    const hist = s.history.slice(-36).filter(m=>g.id!=='population'||Number.isSafeInteger(m.population));
    return [segmented(this.b, 'Graph', GRAPHS.map(x => ({ v: x.id, text: x.name })), () => this.graph, v => { this.graph = v; this.draw(); }, 'seg-wrap'), lineChart({ title: g.name, values: hist.map(g.of), labels: hist.map(m => monthShort(s.startMonth, s.startYear, m.month)), fmt: g.fmt, wide: this.wide() })];
  }
  private awards(b: Binds) {
    const { app } = this, S = () => app.sim().state, won = (id: string) => S().awards?.find(a => a.id === id), count = (l: readonly AwardDef[]) => l.filter(a => won(a.id)).length;
    let z: Look, all = new Map<string, Progress>(); b.add(() => { z = api.lookAt(S()); all = new Map(AWARDS.map(a => [a.id, api.progressOf(z, a.id)])); });      // looked at once for the whole page
    const card = (a: AwardDef) => {
      const p = () => all.get(a.id)!, only = app.sim().scenario.only, lacking = () => won(a.id) || api.reached(p()) || !p().from ? null : api.missingFor(z, a.id), offered = () => (lacking() ?? []).filter(id => !only || only.includes(id));
      const stand = () => trophyFor(S(), a.id)?.id, state = () => won(a.id) ? `won${stand() ?? ''}` : api.reached(p()) ? 'due' : offered().length ? 'some' : lacking()?.length ? 'none' : '';
      return b.cls(h('article', { class: 'award', 'data-award': a.id }, icon('trophy'), b.swap(h('div'), state, bb => {
        const at = won(a.id), k = state(); if (at) return [h('b', null, a.name), h('p', null, a.text), h('div', { class: 'award-foot' }, h('small', null, `Won on ${dayDate(S(), at.tick)}${at.size ? `, with all ${at.size}` : ''}`), this.trophy(a, stand()))];
        return [h('b', null, a.name), h('p', null, a.text), h('div', { class: 'award-way' }, bb.text(h('span'), () => progressWords(a, p())), h('span', { class: 'gauge', 'aria-hidden': 'true' }, bb.css(h('i', { class: 'm-good' }), 'width', () => `${Math.floor(Math.min(1, p().value / p().target) * 100)}%`))),
          h('div', { class: 'award-foot' }, h('small', null, k === 'due' ? 'Earned. Prizes come a few days apart.' : k === 'none' ? 'The rest are not offered in this scenario.' : `Prize: ${money(a.cash)}`),
            k === 'some' ? h('button', { class: 'btn btn-plain', 'aria-label': `Show missing animals for ${a.name}`, onclick: () => { app.sfx('open'); const id = offered()[0]; if (id) { this.sought = a.id; app.dock(catOf(SPECIES[id]), 'w:' + a.id); } } }, icon('paw'), h('span', null, 'Show missing')) : null)];
      })), 'won', () => !!won(a.id));
    };
    return [b.text(h('p', { class: 'note' }), () => `You have won ${count(AWARDS)} of ${AWARDS.length} awards.`), AWARD_GROUPS.map(g => { const l = AWARDS.filter(a => a.group === g.id); return section([g.name, b.text(h('em', { class: 'award-n' }), () => `${count(l)} of ${l.length}`)], h('div', { class: 'awards' }, l.map(card))); })];
  }
  /** From the page to the trophy, or to a place for one. */
  private trophy(a: AwardDef, stand?: number) {
    const { app } = this, on = (panel: string) => app.root.querySelector<HTMLElement>(`${panel}:not([hidden])`)?.focus({ preventScroll: true }), go = stand ? () => { app.book(null); app.show({ type: 'building', id: stand }, Math.min(app.game.view.center().zoom, 9)); on('.inspect'); } : () => { app.sfx('open'); app.dock('scenery', 'u:award_trophy'); app.tools.setOpts({ award: a.id }); on('.panel:not(.list)'); };
    return h('button', { class: 'btn btn-plain', 'aria-label': `${stand ? 'Show the trophy' : 'Place a trophy'} for ${a.name}`, onclick: go }, icon('trophy'), h('span', null, stand ? 'Show trophy' : 'Place trophy'));
  }
  private ads(b: Binds) {
    const { app } = this, S = () => app.sim().state;
    return [h('p', null, 'Ads bring more guests through the gate. You pay every month.'), h('div', { class: 'picks' }, ADS.map((a, i) => { const lv = i as 0 | 1 | 2 | 3, x = h('button', { class: 'pick', onclick: () => { app.run({ type: 'setMarketing', level: lv }, 'click'); b.update(); } }, h('i', { 'aria-hidden': 'true' }), h('span', null, h('b', null, a.name), h('small', null, a.note)), h('span', { class: 'pick-e' }, h('b', null, i ? `${money(api.MARKETING_COST[lv])} a month` : 'Free'), i ? h('small', null, `About ${Math.round((api.MARKETING_PULL[lv] - 1) * 100)}% more guests`) : null)); b.attr(x, 'aria-pressed', () => String(S().marketing === lv)); return x; }))];
  }
  private loan(b: Binds) {
    const { app } = this, S = () => app.sim().state, step = 1000;
    return [h('div', { class: 'money-top' }, h('div', null, h('small', null, 'You owe the bank'), b.text(h('strong'), () => money(S().loan))), h('div', null, h('small', null, 'You can borrow up to'), b.text(h('strong'), () => money(S().loanLimit)))), h('span', { class: 'gauge wide' }, b.css(h('i', { class: 'm-fair' }), 'width', () => `${S().loanLimit ? Math.min(100, Math.round((S().loan / S().loanLimit) * 100)) : 0}%`)),
      h('p', { class: 'note' }, 'The bank takes interest every month until you pay it back.'), h('div', { class: 'btns' }, b.attr(btn(`Borrow ${money(step)}`, () => app.run({ type: 'loan', amount: Math.min(step, S().loanLimit - S().loan) || step }, 'cash'), { icon: 'plus', kind: 'main' }), 'aria-disabled', () => String(S().loan >= S().loanLimit)), b.attr(btn(`Pay back ${money(step)}`, () => app.run({ type: 'loan', amount: -(Math.min(step, S().loan) || step) }, 'cash'), { icon: 'minus' }), 'aria-disabled', () => String(S().loan <= 0 || S().money <= 0)))];
  }

  /* ---------------------------------------------------------------- research */
  private research(b: Binds) {
    const { app } = this, sim = app.sim(), R = () => sim.state.research, labs = () => sim.state.buildings.filter(x => x.def === 'research_lab').length;
    const left = (id: string) => { const n = RESEARCH.find(r => r.id === id)!, p = pointsPerMonth(R().budget, labs()); return p ? `${months(Math.max(1, Math.ceil((n.cost - (R().active === id ? R().progress : 0)) / p)))} left` : 'Stopped. Give it some money first'; };
    const now = b.swap(h('div', { class: 'res-now' }), () => `${R().active}|${R().queue.join()}`, bb => { const n = RESEARCH.find(r => r.id === R().active), q = R().queue.filter(x => x !== R().active); return [icon('flask'), n ? h('div', null, h('b', null, n.name), bb.text(h('small'), () => left(n.id)), h('span', { class: 'gauge' }, bb.css(h('i', { class: 'm-good' }), 'width', () => `${Math.min(100, Math.round((R().progress / n.cost) * 100))}%`)), q.length ? h('small', null, `Next: ${join(q.map(researchName))}`) : null) : h('div', null, h('b', null, 'Nothing right now'), h('small', null, R().done.length >= RESEARCH.length ? 'Everything is done. Well done!' : 'Pick a project below.')), n && btn('Stop', () => app.run({ type: 'research', node: null }, 'close'))]; });
    const slide = h('input', { type: 'range', min: 0, max: 3, step: 1, value: R().budget, 'aria-label': 'Money for research', oninput: () => { app.run({ type: 'setResearchBudget', level: Number(slide.value) as 0 | 1 | 2 | 3 }, 'click'); b.update(); } }); b.add(() => { if (Number(slide.value) !== R().budget) slide.value = String(R().budget); });
    const fund = h('div', { class: 'res-fund' }, h('div', { class: 'kv' }, h('span', null, 'Money for research'), b.text(h('b'), () => R().budget ? `${money(api.RESEARCH_COST[R().budget])} a month` : 'None')), h('div', { class: 'range' }, h('span', { 'aria-hidden': 'true' }, [0, 1, 2, 3].map(() => h('i'))), slide), b.text(h('small'), () => labs() ? labs() > 1 ? `Your ${labs()} research labs make it faster.` : 'Your research lab makes it faster.' : 'A research lab makes it faster.'));
    return [h('div', { class: 'res-top' }, now, fund), this.field === 'digs' ? this.digs(b) : h('div', { class: 'nodes' }, RESEARCH.filter(r => r.track === this.field).sort((x, y) => x.tier - y.tier).map(n => this.project(n, b, left)))];
  }
  private project(n: ResearchNode, b: Binds, left: (id: string) => string) {
    const { app } = this, R = () => app.sim().state.research, st = () => R().done.includes(n.id) ? 'done' : R().active === n.id ? 'active' : R().queue.includes(n.id) ? 'queued' : n.needs.every(x => R().done.includes(x)) ? 'open' : 'later', un = unlocks(n.id);
    const el = h('article', { 'data-node': n.id }, h('header', null, h('h3', null, n.name), b.swap(h('span', { class: 'node-s' }), st, bb => st() === 'done' ? [icon('check'), 'Done'] : st() === 'active' ? bb.text(h('span'), () => left(n.id)) : st() === 'queued' ? 'Up next' : bb.text(h('span'), () => { const p = pointsPerMonth(R().budget, app.sim().state.buildings.filter(x => x.def === 'research_lab').length); return `About ${months(Math.max(1, Math.ceil(n.cost / (p || pointsPerMonth(1, 0)))))}`; }))), h('p', null, n.blurb),
      un.length ? h('div', { class: 'chips' }, un.map(u => h('span', { class: 'chip', title: u.name }, app.portrait(u.kind, u.id), h('span', { class: 'sr' }, u.name)))) : null,
      b.swap(h('footer'), st, () => { const k = st(), miss = n.needs.filter(x => !R().done.includes(x)).map(researchName); return k === 'done' || k === 'active' ? null : [btn(k === 'queued' ? 'Do this now' : 'Start', () => { app.run({ type: 'research', node: n.id }, 'click'); if (!R().budget) { app.run({ type: 'setResearchBudget', level: 1 }); app.toast(`Research now gets ${money(api.RESEARCH_COST[1])} a month. You can change that at the top of the page.`); } this.b.update(); }, { kind: k === 'open' ? 'main' : 'plain' }), miss.length ? h('small', null, `First: ${join(miss)}`) : null]; }));
    b.attr(el, 'class', () => `node n-${st()} ${this.node === n.id ? 'n-hit' : ''}`); return el;
  }
  private digs(b: Binds) {
    const { app } = this, sim = app.sim(), S = () => sim.state, lab = () => S().buildings.some(x => x.def === 'paleo_lab' && x.open);
    const asked = new Set(sim.scenario.goals.flatMap(g => g.species ?? []));
    const wanted = (d: (typeof DIGS)[number]) => Number([...asked].some(id => d.yields[id]));
    const labStatus = b.swap(h('div'), () => `${lab()}${sim.unlocked({ research: 'fieldwork' })}`, () => lab() ? null : h('div', { class: 'callout' }, icon('bone'), h('p', null, sim.unlocked({ research: 'fieldwork' }) ? `Build and open a ${inline(BUILDINGS.paleo_lab.name)} first. That is where the fossils go.` : `Research ${researchName('fieldwork')} first, then you can send people to dig for fossils.`), sim.unlocked({ research: 'fieldwork' }) ? btn('Build it', () => { this.open(null); app.dock('buildings', 'u:paleo_lab'); }, { kind: 'main' }) : btn('Research it', () => this.open('research', 'fieldwork'), { kind: 'main' })));
    const search = h('input', { type: 'search', value: this.fossilQuery, 'aria-label': 'Search fossils', placeholder: 'Find a species, site or period' });
    const count = h('span', { role: 'status' });
    const clear = btn('Clear', () => { search.value = ''; update(); search.focus(); });
    const cards = new Map<SpeciesId, HTMLElement>(), rows = new Map<string, HTMLElement>();
    for (const id of [...fossilSearch('').species].sort((a, b) => Number(asked.has(b)) - Number(asked.has(a)) || speciesName(a).localeCompare(speciesName(b), 'en'))) {
      const v = () => S().fossils[id] ?? 0;
      cards.set(id, h('button', { class: 'fossil', title: speciesName(id), onclick: () => this.open('species', id) },
        app.portrait('species', id), h('b', null, speciesName(id)),
        h('span', { class: 'gauge' }, b.css(h('i', { class: 'm-good' }), 'width', () => `${Math.min(100, Math.round(v()))}%`)),
        b.text(h('small'), () => v() >= 100 ? 'Ready!' : `${Math.round(v())}%`)));
    }
    for (const d of [...DIGS].sort((x, y) => wanted(y) - wanted(x))) {
      const out = () => S().expeditions.find(e => e.site === d.id), open = () => !d.research || sim.unlocked({ research: d.research });
      const chips = (Object.entries(d.yields) as [SpeciesId, number][]).map(([id, n]) =>
        h('button', { class: 'chip', title: `${speciesName(id)}, about ${n}% each time`, 'aria-label': `${speciesName(id)}, about ${n}%`,
          onclick: () => this.open('species', id) }, app.portrait('species', id), h('em', null, `${n}%`)));
      const actions = b.swap(h('div', { class: 'dig-f' }), () => `${!!out()}|${open()}|${lab()}|${afford(sim, d.cost)}|${sim.preview({ type: 'expedition', site: d.id }).ok}`, bb => { if (out()) return [bb.text(h('b'), () => { const x = out(); return x ? `Back in ${plural(Math.max(1, Math.ceil((x.endsAt - S().tick) / TICKS_PER_DAY)), 'day')}${x.preparedBy?' · +25% from '+x.preparedBy:''}` : 'Back'; })]; const p = sim.preview({ type: 'expedition', site: d.id }), go = btn('Send a team', () => { app.run({ type: 'expedition', site: d.id }, 'good'); b.update(); }, { kind: 'main' }); if (!p.ok) go.setAttribute('aria-disabled', 'true'); const cost = h('b', null, `${money(d.cost)}, ${months(d.months)}`); return !open() ? [cost, btn('Research', () => this.open('research', d.research)), h('small', null, `First: ${researchName(d.research!)}`)] : [cost, go, h('small', null, p.ok ? '' : p.reason ?? '')]; });
      const el = h('article', { class: 'dig' },
        h('div', null, h('h3', null, d.name), h('p', { class: 'dim' }, `${d.place}. ${d.age}.`),
          h('p', { class: 'dig-note' }, d.note), h('div', { class: 'chips' }, chips)), actions);
      b.cls(el, 'off', () => !open());
      rows.set(d.id, el);
    }
    const found = section('Fossils found', h('div', { class: 'fossils' }, [...cards.values()]));
    const where = section('Where to dig', h('div', { class: 'digs' }, [...rows.values()]));
    function update() {
      const { species, sites } = fossilSearch(search.value);
      for (const [id, el] of cards) el.hidden = !species.has(id);
      for (const [id, el] of rows) el.hidden = !sites.has(id);
      count.textContent = sites.size ? `${species.size} species · ${plural(sites.size, 'site')}` : 'No matching fossils';
      clear.hidden = !search.value;
      where.hidden = found.hidden = !sites.size;
    }
    search.addEventListener('input', update);
    update();
    const fieldwork=b.show(h('div',{class:'callout'},icon('bone'),h('p',null,'A paleontologist can prepare samples at the lab to recover 25% more fossil material per dig.'),
      btn('Hire scientist',()=>{this.open(null);app.dock('staff','h:paleontologist');})),()=>lab()&&!S().staff.some(p=>p.role==='paleontologist'));
    return [labStatus, fieldwork, h('div', { class: 'dig-search' }, search, clear, count), found, where];
  }

  /* ---------------------------------------------------------------- animal facts */
  private facts(s: SpeciesDef) {
    const { app, b } = this, sim = app.sim(), order = SPECIES_IDS.filter(i => speciesOf(i)?.group === s.group), at = order.indexOf(s.id), step = (d: number) => { this.sp = order[(at + d + order.length) % order.length]; app.sfx('animal', { species: this.sp }); this.draw(); };
    const amount = (n: number, w: [string, string, string, string]) => w[n >= 0.55 ? 3 : n >= 0.3 ? 2 : n >= 0.08 ? 1 : 0], fav = favorites(sim, s), can = () => sim.canBuy(s.id), dig = DIGS.some(d => d.yields[s.id]);
    const line = (l: string, v: string) => h('div', { class: 'kv' }, h('span', null, l), h('b', null, v));
    return h('div', { class: 'fx' }, h('div', { class: 'fx-hero' }, landscape(s.biome), app.portrait('species', s.id, 'huge'), iconBtn('left', 'The one before', () => step(-1), 'sm fx-l'), iconBtn('right', 'The next one', () => step(1), 'sm fx-r')),
      h('div', { class: 'fx-name' }, h('div', null, h('h2', null, s.name), h('p', { class: 'latin' }, s.latin)), h('span', { class: `status s-${s.status}` }, STATUS[s.status])),
      h('p', { class: 'fx-fact' }, h('b', null, s.group==='cryptid'?'The legend. ':'Did you know? '), s.fact),
      h('div', { class: 'cols' }, h('div', null, section(s.group==='cryptid'?'In the stories':'In the wild', line('Home', BIOME[s.biome]), line(s.group==='cryptid'?'Told in':'Lives in', s.range), line('Eats', DIET[s.diet]), line('Family', groupWords(s))), section('Guests', h('div', { class: 'meters' }, meter(b, 'Popularity', () => s.popularity, { word: () => s.popularity >= 80 ? 'Superstar' : s.popularity >= 55 ? 'Big favorite' : s.popularity >= 30 ? 'Well liked' : 'Not so famous' })))),
        h('div', null, section('In your zoo', h('div', { class: 'chips' }, fav.map(f => h('button', { class: 'chip', title: f.name, 'aria-label': f.name, onclick: () => app.dock(f.cat, f.key) }, 'icon' in f.pic ? icon(f.pic.icon) : app.portrait(f.pic.kind, f.pic.id)))),
          line('Space', `${plural(s.space, 'tile')}${s.spaceEach ? `, ${s.spaceEach} more each` : ''}`), line('Plants', amount(s.foliage, ['Hardly any', 'A few', 'Plenty', 'Lots'])), pinniped(s.id)?line('Water','Saltwater pool and beach, or a deep tank'):s.water === 'aquatic' ? line('Water', `${s.salinity === 'fresh' ? 'Freshwater' : 'Saltwater'} tank`) : s.water === 'swim' ? line('Water', 'A pool to swim in') : s.water === 'drink' ? line('Water', 'A little to drink') : null, line('Shelter', s.shelter.length ? cap(join(s.shelter.map(shelterWord), 'or')) : 'Does not need one'), s.mixes.length ? line('Good neighbors', cap(join(s.mixes.slice(0, 4).map(m => spoken(m)[1])))) : null, line('Food', `${money(s.foodCost)} a month each`)))),
      h('div', { class: 'callout' }, icon('info'), h('p', null, h('b', null, 'Zookeeper tip. '), s.designNote)),
      b.swap(h('div', { class: 'fx-go' }), () => `${can().ok}|${can().reason}|${sim.state.animals.filter(a => a.species === s.id).length}`, () => { const c = can(), n = sim.state.animals.filter(a => a.species === s.id).length; return [h('span', null, n ? `You have ${n}.` : 'You have none yet.'), c.ok ? btn(`Adopt for ${money(s.cost)}`, () => app.dock(catOf(s), 'a:' + s.id), { kind: 'main', icon: 'paw' }) : [h('span', { class: 'locked-t' }, icon('lock'), c.reason ?? 'Not available yet.'), s.research && !sim.unlocked(s) ? btn('Research', () => this.open('research', s.research), { icon: 'flask' }) : dig ? btn('Fossil digs', () => this.open('research', 'digs:' + s.id), { icon: 'bone' }) : null]]; }));
  }
}
