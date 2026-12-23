// The office: accounts, research and expeditions, the species index, zoo policy and the message log. The top bar is its table of contents.
import { h, Binds, cameFrom, segmented, fill } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { api } from './simapi.ts';
import { afford, btn, iconBtn, loanLine, refLink, row, section, speciesName, speciesOf, stepper, topComplaint } from './parts.ts';
import { lineChart } from './chart.ts';
import { matches, allItems, researchName, shelterWord } from './catalogue.ts';
import type { App, BookTab } from './app.ts';
import type { Animal, LedgerKey, ResearchNode, SpeciesDef, SpeciesId, Track, Ledger } from '../core/types.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { BARRIERS, BUILDINGS, DIGS, PATHS, PROPS, RESEARCH, SPECIES, SPECIES_IDS, TERRAIN } from '../content/index.ts';
import { SEEN_LINE, calmMark, dial, seenMark, standings, trailOf, verdict, type Verdict } from './pair.ts';
import { BIOME, DIET, LEDGER, LEDGER_ORDER, POST_LINE, STATUS, TRACK, cap, composureWord, happyWord, inline, Few, join, lower, mark, money, monthYear, months, num, plural, price, ratingWord } from './text.ts';

/** Every page of the office, in the order the top bar has them. */
export const PAGES: { id: BookTab; name: string; icon: IconId }[] = [{ id: 'reports', name: 'Reports', icon: 'chart' }, { id: 'research', name: 'Research', icon: 'flask' }, { id: 'species', name: 'Species', icon: 'paw' }, { id: 'zoo', name: 'Office', icon: 'ticket' }, { id: 'messages', name: 'Messages', icon: 'bell' }];
const ADS = ['None', 'Handbills', 'Newspaper', 'Radio'];

/** What a research node opens up, as things with portraits. */
export function unlocks(id: string): { kind: 'species' | 'barrier' | 'building' | 'prop' | 'path'; id: string; name: string }[] {
  const pick = <T extends { id: string; name: string; research?: string }>(kind: 'species' | 'barrier' | 'building' | 'prop' | 'path', t: Record<string, T>) => Object.values(t).filter(d => d.research === id).map(d => ({ kind, id: d.id, name: d.name }));
  return [...pick('species', SPECIES), ...pick('barrier', BARRIERS), ...pick('building', BUILDINGS), ...pick('prop', PROPS), ...pick('path', PATHS)];
}
/** Research points a month at a budget level, labs included. */
export const pointsPerMonth = (budget: number, labs: number) => (api.RESEARCH_POINTS[budget as 0 | 1 | 2 | 3] ?? 0) * (1 + 0.25 * labs);

export class Books {
  el: HTMLElement; private tab: BookTab | null = null; private b = new Binds(); private body: HTMLElement; private title = h('h2'); private back: HTMLElement | null = null;
  private report = 'money'; private sp: SpeciesId | null = null; private spGroup = ''; private spQ = ''; private field: Track | 'expeditions' = 'husbandry'; private node = ''; private worst = true;
  constructor(private app: App, private onOpen: (t: BookTab | null) => void) {
    this.body = h('div', { class: 'book-body' });
    this.el = h('section', { class: 'book', hidden: true, role: 'dialog', tabindex: '-1' }, h('header', { class: 'book-head' }, this.title, iconBtn('close', 'Close', () => { app.sfx('close'); this.open(null); }, 'book-x')), this.body);
  }
  current() { return this.tab; }
  open(tab: BookTab | null, arg?: string) {
    const was = this.tab, held = this.el.contains(document.activeElement); if (tab && !was) this.back = cameFrom();
    this.tab = tab; this.el.hidden = !tab; this.app.root.classList.toggle('has-book', !!tab); this.b = new Binds(); this.onOpen(tab);
    if (!tab) { fill(this.body); if (was && held) this.back?.focus({ preventScroll: true }); return; }
    if (tab === 'reports' && arg) this.report = arg;
    if (tab === 'species') this.sp = arg ? arg as SpeciesId : was === 'species' ? null : this.sp;
    if (tab === 'research' && arg) { const n = RESEARCH.find(r => r.id === arg); this.node = n ? arg : ''; this.field = n?.track ?? 'expeditions'; }
    const page = PAGES.find(t => t.id === tab)!; fill(this.title, icon(page.icon), page.name); this.el.setAttribute('aria-label', page.name);
    this.draw(); this.body.scrollTop = 0; if (was !== tab) this.el.focus({ preventScroll: true });
  }
  private draw() { this.b = new Binds(); fill(this.body, this.tab === 'reports' ? this.reports() : this.tab === 'research' ? this.research() : this.tab === 'species' ? this.species() : this.tab === 'zoo' ? this.zoo() : this.messages()); }
  update() { if (this.tab) this.b.update(); }

  /* ---------------------------------------------------------------- reports */
  private reports() {
    const defs = [{ v: 'money', text: 'Money' }, { v: 'attendance', text: 'Attendance' }, { v: 'guests', text: 'Opinions' }, { v: 'yards', text: 'Yards' }, { v: 'animals', text: 'Animals' }];
    return [segmented(this.b, 'Report', defs, () => this.report, v => { this.report = v; this.body.scrollTop = 0; }, 'seg-big'), this.b.swap(h('div', { class: 'report' }), () => `${this.report}|${this.app.sim().state.history.length}`, b => this.report === 'money' ? this.moneyReport(b) : this.report === 'attendance' ? this.attendance(b) : this.report === 'guests' ? this.opinions(b) : this.report === 'yards' ? this.yards(b) : this.welfare(b))];
  }
  /** Width for a chart in the units its lettering is drawn in, which grow with the page. */
  private wide() { const k = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1; return Math.round(Math.min(1092, Math.max(340, this.body.clientWidth / k - (this.body.clientWidth < 560 ? 32 : 48)))); }
  private labels() { const s = this.app.sim().state; return s.history.map(m => monthYear(s.startMonth, s.startYear, m.month)); }
  private moneyReport(b: Binds) {
    const s = this.app.sim().state, hist = s.history, cols = hist.slice(-6);
    const total = (l: Ledger) => Object.values(l).reduce((n, v) => n + (v ?? 0), 0), nowTotal = () => total(s.ledger);
    const keys = () => LEDGER_ORDER.filter(k => cols.some(c => Math.abs(c.ledger[k] ?? 0) >= 0.5) || Math.abs(s.ledger[k] ?? 0) >= 0.5), cell = (v: number) => h('td', { class: v < -0.5 ? 'neg' : '' }, Math.abs(v) < 0.5 ? h('span', { class: 'nil' }, '0') : num(v).replace('-', '\u2212'));
    const line = (b: Binds, k: LedgerKey) => h('tr', null, h('th', { scope: 'row' }, LEDGER[k]), cols.map(c => cell(c.ledger[k] ?? 0)), b.text(b.cls(h('td', { class: 'now' }), 'neg', () => (s.ledger[k] ?? 0) < -0.5), () => num(s.ledger[k] ?? 0).replace('-', '\u2212')));
    const heads = cols.map(c => { const [m, y] = monthYear(s.startMonth, s.startYear, c.month).split(' '); return h('th', { scope: 'col' }, m.slice(0, 3), h('small', null, y)); });
    return [h('h2', null, 'Cash at month-end'), lineChart({ title: 'Cash at month-end', values: hist.slice(-36).map(m => m.money), labels: this.labels().slice(-36), fmt: money, wide: this.wide() }),
      h('h2', null, 'The books'), b.swap(h('div'), () => keys().join(), b => !keys().length ? h('p', { class: 'empty' }, 'Nothing has been earned or spent yet.') : h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Ledger by month, in dollars' }, h('table', { class: 'ledger' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Dollars'), heads, h('th', { scope: 'col', class: 'now' }, 'So far', h('small', null, 'this month')))),
        h('tbody', null, keys().map(k => line(b, k))), h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Net'), cols.map(c => cell(total(c.ledger))), b.text(b.cls(h('td', { class: 'now' }), 'neg', () => nowTotal() < -0.5), () => num(nowTotal()).replace('-', '\u2212')))))))];
  }
  private attendance(b: Binds) {
    const sim = this.app.sim(), s = sim.state;
    return [h('div', { class: 'facts' }, fact(b, () => num(s.counters.guestsThisMonth), 'visitors so far this month'), fact(b, () => num(s.counters.guestsLastMonth), 'visitors last month'), fact(b, () => num(s.counters.guestsTotal), 'visitors since opening'), fact(b, () => (Math.round(api.arrivalRate(sim) * 10) / 10).toFixed(1), 'parties arriving a day')),
      h('h2', null, 'Visitors a month'), lineChart({ title: 'Visitors a month', values: s.history.slice(-36).map(m => m.guests), labels: this.labels().slice(-36), fmt: num, wide: this.wide() }),
      h('h2', null, 'What brings them'), h('div', { class: 'notes' }, h('p', null, b.text(h('span'), () => `The zoo is rated ${num(s.rating)}, ${ratingWord(s.rating).toLowerCase()}. `), 'A good name brings people, and so does every new species they can see.'), h('p', null, b.text(h('span'), () => { const f = api.fairPrice(sim); return s.admission > f * 1.1 ? `At ${price(s.admission)} the gate is steeper than the ${price(f)} people think fair, and some turn around.` : `Admission is ${price(s.admission)}. People think ${price(f)} would be fair.`; }), ' ', btn('Change it', () => this.open('zoo'), { kind: 'quiet' })),
        b.show(h('p', null, b.text(h('span'), () => { const all = standings(sim), poor = all.filter(y => y.pair.seen != null && y.pair.seen < SEEN_LINE).length; return poor ? `${poor === all.length ? (poor === 1 ? 'The one yard with animals in it is' : 'All the yards are') : `${Few(poor)} of ${plural(all.length, 'yard')} ${poor === 1 ? 'is' : 'are'}`} hard to see into, and animals that nobody gets a good look at bring few people.` : 'Visitors get a good look at every yard they have been to.'; }), ' ', btn('Compare the yards', () => { this.report = 'yards'; this.body.scrollTop = 0; this.b.update(); }, { kind: 'quiet' })), () => sim.state.animals.length > 0))];
  }
  private opinions(b: Binds) {
    let said: ReturnType<typeof api.opinion> = [], top = 1; b.add(() => { said = api.opinion(this.app.sim()); top = Math.max(1, ...said.map(o => o.count)); });
    const list = (some: () => typeof said, none: string) => b.list(h('div', { class: 'ops' }), some, o => o.text, (g, bb) => { const bar = h('i'); bb.attr(bar, 'class', () => g().tone < 0 ? 'm-bad' : ''); bb.css(bar, 'width', () => `${Math.round((g().count / top) * 100)}%`); return h('div', { class: 'op' }, bb.swap(h('span', { class: 'op-ic' }), () => String(g().tone), () => h('i', { class: `t-${g().tone > 0 ? 'good' : g().tone < 0 ? 'bad' : 'info'}`, title: g().tone > 0 ? 'Praise' : g().tone < 0 ? 'Complaint' : 'Remark' }, icon(g().tone > 0 ? 'heart' : g().tone < 0 ? 'alert' : 'info'))), h('span', { class: 'op-t' }, g().text), bb.text(h('b'), () => plural(g().count, 'party', 'parties')), h('span', { class: 'bar' }, bar)); }, none);
    return [h('h2', null, 'What people complain about'), list(() => said.filter(o => o.tone < 0).slice(0, 8), 'No complaints worth writing down.'), h('h2', null, 'What else they say'), list(() => said.filter(o => o.tone >= 0).slice(0, 8), 'Nobody has said anything yet. Open the gate and lay a path to something worth seeing.')];
  }
  /** Every yard on one piece of ground, calm against seen, and what holds each one back. */
  private yards(b: Binds) {
    const { app } = this, sim = app.sim(); let list: ReturnType<typeof standings> = []; b.add(() => { list = standings(sim); });
    const tag = (id: number) => String(list.findIndex(y => y.e.id === id) + 1), go = (id: number) => app.show({ type: 'exhibit', id });
    return b.swap(h('div'), () => String(!!list.length), bb => !list.length ? h('p', { class: 'empty' }, 'There are no animals yet, so there is nothing to compare.') : [h('h2', null, 'Calm against seen'), h('div', { class: 'yards' },
      h('div', { class: 'yards-map' }, dial(bb, () => list.map(y => ({ id: y.e.id, pair: y.pair, tag: tag(y.e.id) })), undefined, go), h('p', { class: 'note' }, 'Left is calm and unseen. Right is seen and frightened. A yard on the yellow ground, up at the back, loses nothing to either.')),
      h('div', null, h('div', { class: 'yard-row yard-h' }, h('span', null, 'Yard'), h('span', null, 'Calm'), h('span', null, 'Seen'), h('span', null, 'Quality')), bb.list(h('div'), () => list, y => y.e.id, (g, b2) => {
        let v: Verdict | null = null; b2.add(() => { v = verdict(sim, g().e, trailOf(sim, g().e.id)); }); const id = g().e.id, score = (get: () => number | null, mk: (n: number) => string) => b2.text(b2.attr(h('strong'), 'class', () => { const n = get(); return `score m-${n == null ? 'none' : mk(n)}`; }), () => { const n = get(); return n == null ? '?' : num(n); });
        return refLink(app, () => ({ type: 'exhibit', id }), [b2.text(h('i'), () => tag(id)), h('span', null, b2.text(h('b'), () => g().e.name), b2.text(h('small'), () => `${cap(g().who)}. ${v?.why ?? ''}`), b2.text(h('small', { class: 'tip-t' }), () => v?.tip ?? '')), score(() => g().pair.calm, calmMark), score(() => g().pair.seen, seenMark), score(() => g().e.quality, mark)], 'yard-row');
      })))]);
  }
  private welfare(b: Binds) {
    const sim = this.app.sim(), dirs = [{ v: true, text: 'Worst first' }, { v: false, text: 'Best first' }], why = (a: Animal) => a.escaped ? 'Out of its yard.' : a.sick ? `Ill: ${a.sick}.` : a.hunger < 35 ? sim.state.staff.some(p => p.role === (SPECIES[a.species].water === 'aquatic' ? 'aquarist' : 'keeper')) ? 'Hungry. The round is not getting this far often enough.' : `Hungry, and there is no ${SPECIES[a.species].water === 'aquatic' ? 'aquarist' : 'keeper'} to bring food.` : a.composure < 55 ? 'The crowd is too close and there is not enough cover.' : topComplaint(api.suitability(sim, a))?.advice || 'Nothing to complain about.';
    const list = () => [...sim.state.animals].sort((x, y) => (x.happiness - y.happiness) * (this.worst ? 1 : -1)).slice(0, 80);
    const mean = (f: (a: Animal) => number) => { const l = sim.state.animals; return l.length ? l.reduce((n, a) => n + f(a), 0) / l.length : 0; };
    return [b.show(h('div', { class: 'facts' }, fact(b, () => num(sim.state.animals.length), 'animals'), fact(b, () => num(mean(a => a.happiness)), 'average happiness'), fact(b, () => num(mean(a => a.composure)), 'average composure'), fact(b, () => num(sim.state.counters.births), 'births')), () => sim.state.animals.length > 0),
      h('div', { class: 'h-row' }, h('h2', null, 'Every animal, and the reason'), segmented(b, 'Order', dirs, () => this.worst, v => { this.worst = v; })),
      b.list(h('div', { class: 'wel' }), list, a => a.id, (g, bb) => refLink(this.app, () => ({ type: 'animal', id: g().id }), [this.app.portrait('species', g().species), h('span', { class: 'wel-t' }, bb.text(h('b'), () => `${g().name}, ${inline(speciesName(g().species))}`), bb.text(h('small'), () => why(g()))), h('span', { class: 'wel-s' }, bb.text(h('span'), () => `${happyWord(g().happiness)}, ${composureWord(g().composure).toLowerCase()}`)), bb.text(bb.attr(h('strong'), 'class', () => `score m-${mark(g().happiness)}`), () => num(g().happiness))], 'wel-row'), 'There are no animals yet.')];
  }

  /* ---------------------------------------------------------------- research */
  private research() {
    const { app, b } = this, sim = app.sim(), R = () => sim.state.research, labs = () => sim.state.buildings.filter(x => x.def === 'research_lab').length;
    const nodeState = (n: ResearchNode) => R().done.includes(n.id) ? 'done' : R().active === n.id ? 'active' : R().queue.includes(n.id) ? 'queued' : n.needs.every(x => R().done.includes(x)) ? 'open' : 'later';
    const left = (id: string) => { const n = RESEARCH.find(r => r.id === id)!, p = pointsPerMonth(R().budget, labs()); if (!p) return 'Stopped. There is no budget'; const m = Math.ceil((n.cost - (R().active === id ? R().progress : 0)) / p); return `${months(Math.max(1, m))} to go`; };
    const active = b.swap(h('div', { class: 'res-now' }), () => `${R().active}|${R().queue.join()}`, bb => {
      const n = RESEARCH.find(r => r.id === R().active), q = R().queue.filter(x => x !== R().active);
      return [n ? h('div', { class: 'res-active' }, h('b', null, n.name), bb.text(h('span'), () => left(n.id)), meterBar(bb, () => (R().progress / n.cost) * 100), btn('Stop', () => app.run({ type: 'research', node: null }, 'close'), { kind: 'quiet' })) : h('div', { class: 'res-active none' }, h('b', null, 'The laboratory is idle'), h('span', null, 'Pick something below to study.')), q.length ? h('p', { class: 'res-queue' }, h('span', null, 'Next: '), join(q.map(researchName), 'then')) : null];
    });
    const budget = h('div', { class: 'res-budget' }, h('span', { class: 'lab' }, 'Monthly budget'), segmented(b, 'Monthly budget', api.RESEARCH_COST.map((c, i) => ({ v: i as 0 | 1 | 2 | 3, text: money(c) })), () => R().budget, v => app.run({ type: 'setResearchBudget', level: v }, 'click')), b.text(h('small'), () => `${num(pointsPerMonth(R().budget, labs()))} points a month${labs() ? ` with ${plural(labs(), 'laboratory', 'laboratories')}` : '. A research lab adds a quarter'}.`));
    const tracks = Object.keys(TRACK) as Track[];
    const card = (n: ResearchNode, bb: Binds) => {
      const un = unlocks(n.id), st = () => nodeState(n);
      const el = h('article', { class: 'node', 'data-node': n.id }, h('div', { class: 'node-h' }, h('h3', null, n.name), bb.swap(h('span', { class: 'node-s' }), st, () => { const k = st(); return k === 'done' ? [icon('check'), 'Known'] : k === 'active' ? 'Under study' : k === 'queued' ? 'In the queue' : `${n.cost} points`; })), h('p', null, n.blurb),
        un.length ? h('div', { class: 'pics' }, un.map(u => h('span', { class: 'pic-s', title: u.name }, app.portrait(u.kind, u.id), h('span', { class: 'sr' }, u.name)))) : null, un.length ? h('small', { class: 'node-un' }, `${cap(join(un.map(u => inline(u.name))))}.`) : null,
        bb.swap(h('div', { class: 'node-foot' }), st, () => { const k = st(), miss = n.needs.filter(x => !R().done.includes(x)).map(researchName); return k === 'done' || k === 'active' ? null : [h('small', null, miss.length ? `Needs ${join(miss)}.` : ''), btn(k === 'queued' ? 'Study now' : miss.length ? 'Work toward it' : 'Study this', () => { app.run({ type: 'research', node: n.id }, 'click'); if (!R().budget) app.toast('Nothing happens without a budget. Set one at the top of the page.'); this.b.update(); }, { kind: k === 'open' ? 'main' : 'plain' })]; }));
      bb.attr(el, 'class', () => `node n-${st()}${this.node === n.id ? ' n-hit' : ''}`); return el;
    };
    const tree = b.swap(h('div', { class: 'tree-grid' }), () => this.field, bb => this.field === 'expeditions' ? this.expeditions(bb) : [1, 2, 3, 4].map(t => { const l = RESEARCH.filter(r => r.track === this.field && r.tier === t); return l.length ? h('div', { class: 'tier' }, h('span', { class: 'tier-n' }, ['', 'First', 'Second', 'Third', 'Fourth'][t]), l.map(n => card(n, bb))) : null; }));
    const away = () => { const n = sim.state.expeditions.length; return n ? `${n} out` : ''; };
    const pickTrack = segmented(b, 'Field', [...tracks.map(t => ({ v: t as Track | 'expeditions', text: [TRACK[t], h('em', null, `${RESEARCH.filter(r => r.track === t && R().done.includes(r.id)).length}/${RESEARCH.filter(r => r.track === t).length}`)] })), { v: 'expeditions' as const, text: ['Expeditions', b.text(h('em'), away)] }], () => this.field, v => { this.field = v; this.node = ''; }, 'seg-big');
    if (this.node) setTimeout(() => this.body.querySelector(`[data-node="${this.node}"]`)?.scrollIntoView({ block: 'center' }));
    return [h('div', { class: 'res-top' }, active, budget), pickTrack, tree];
  }

  /* ---------------------------------------------------------------- species */
  private species() {
    if (this.sp && speciesOf(this.sp)) return this.speciesCard(SPECIES[this.sp]);
    const { app, b } = this, sim = app.sim(), groups = [{ v: '', text: 'All' }, { v: 'land', text: 'On land' }, { v: 'marine', text: 'In the sea' }, { v: 'prehistoric', text: 'Out of time' }, { v: 'here', text: 'In this zoo' }];
    const have = (id: SpeciesId) => sim.state.animals.filter(a => a.species === id).length;
    const list = () => SPECIES_IDS.filter(id => { const s = SPECIES[id]; if (!s) return false; if (this.spGroup === 'here' ? !have(id) : this.spGroup && s.group !== this.spGroup) return false; return !this.spQ || matches(allItems().find(i => i.species === id)!, this.spQ); });
    const find = h('input', { type: 'search', placeholder: 'Name or habitat', 'aria-label': 'Search species', value: this.spQ, autocomplete: 'off', spellcheck: 'false', oninput: () => { this.spQ = find.value.trim(); b.update(); } });
    return [h('div', { class: 'h-row' }, segmented(b, 'Show', groups, () => this.spGroup, v => { this.spGroup = v; }, 'seg-big'), h('label', { class: 'find' }, icon('search'), find)), b.list(h('div', { class: 'index' }), list, id => id, (g, bb) => {
      const id = g(), s = SPECIES[id], ok = () => sim.canBuy(id).ok, el = h('button', { class: 'idx', onclick: () => { app.sfx('animal', { species: id }); this.sp = id; this.draw(); this.body.scrollTop = 0; } }, app.portrait('species', id), h('b', null, s.name), bb.text(h('small'), () => have(id) ? `${have(id)} here` : ok() ? money(s.cost) : s.research && !sim.unlocked(s) ? 'Not yet studied' : 'Out of reach'));
      bb.cls(el, 'off', () => !ok() && !have(id)); return el;
    }, 'No species by that name.')];
  }
  private speciesCard(s: SpeciesDef) {
    const { app, b } = this, sim = app.sim(), have = () => sim.state.animals.filter(a => a.species === s.id), can = () => sim.canBuy(s.id), order = SPECIES_IDS.filter(i => SPECIES[i]), at = order.indexOf(s.id), step = (d: number) => { this.sp = order[(at + d + order.length) % order.length]; this.draw(); this.body.scrollTop = 0; };
    const mix = Object.entries(s.terrain).sort((x, y) => (y[1] ?? 0) - (x[1] ?? 0)) as [keyof typeof TERRAIN, number][], dig = DIGS.filter(d => d.yields[s.id]), line = (l: string, v: string) => h('div', { class: 'kv' }, h('span', null, l), h('b', { class: 'wrap' }, v));
    const amount = (n: number, w: [string, string, string, string]) => w[n >= 0.6 ? 3 : n >= 0.35 ? 2 : n >= 0.12 ? 1 : 0], toys = Object.values(BUILDINGS).filter(d => d.enrich && Array.isArray(d.likes) && d.likes.includes(s.id)).map(d => d.name.toLowerCase());
    return h('div', { class: 'spc' }, h('div', { class: 'spc-nav' }, btn('All species', () => { this.sp = null; this.draw(); }, { icon: 'left', kind: 'quiet' }), h('span', null, iconBtn('left', 'Previous species', () => step(-1)), iconBtn('right', 'Next species', () => step(1)))),
      h('div', { class: `spc-hero f-${s.group === 'marine' ? 'sea' : s.group === 'prehistoric' ? 'clay' : 'sky'}` }, app.portrait('species', s.id, 'big'), h('div', null, h('h2', null, s.name), h('p', { class: 'latin' }, s.latin), h('p', { class: `status s-${s.status}` }, STATUS[s.status])), h('p', { class: 'fact' }, s.fact)),
      h('div', { class: 'spc-cols' }, h('div', null, h('div', { class: 'want' }, icon('pencil'), h('div', null, h('b', null, 'Design note'), h('p', null, s.designNote))),
        b.swap(h('div', { class: 'spc-buy' }), () => `${can().ok}|${can().reason}|${have().length}`, () => { const c = can(); return [have().length ? h('p', null, `${plural(have().length, 'of them', 'of them')} live here.`) : null, c.ok ? btn(`Bring some in, ${money(s.cost)} each`, () => { this.open(null); app.dock('animals', 'a:' + s.id); }, { kind: 'main', icon: 'paw' }) : h('div', { class: 'lock' }, icon('lock'), h('span', null, c.reason ?? 'Not available yet.'), s.research && !sim.unlocked(s) ? btn(`Research ${lower(researchName(s.research))}`, () => this.open('research', s.research), {}) : dig.length ? btn('Expeditions', () => this.open('research', 'expeditions'), {}) : null)]; })),
        h('div', null, section('In the wild', line('Range', s.range), line('Habitat', BIOME[s.biome]), line('Eats', DIET[s.diet]), line('Lives', `About ${plural(s.lifespan, 'year')} in this zoo's calendar`)),
          section('In a yard', line('Ground', join(mix.map(([k, v]) => `${Math.round(v * 100)}% ${TERRAIN[k].name.toLowerCase()}`))), line('Planting', amount(s.foliage, ['Next to none', 'A little', 'Plenty', 'Dense'])), line('Rocks', amount(s.rocks / 3, ['None needed', 'A few', 'Several', 'Rocky'])), line('Space', `${plural(s.space, 'tile')}, then ${s.spaceEach} each`), line('Company', s.groupMax <= 1 ? 'Lives alone' : `${s.groupMin} to ${s.groupMax} together`), line('Shelter', s.shelter.length ? cap(join(s.shelter.map(shelterWord), 'or')) : 'None needed'), line('Weather', s.coldHardy && s.heatHardy ? 'Takes heat and cold' : s.coldHardy ? 'Takes cold, needs shade in summer' : s.heatHardy ? 'Takes heat, needs warmth in winter' : 'Needs warmth in winter and shade in summer'), line('Flight distance', plural(Math.round(s.flight), 'tile')), toys.length ? line('Enjoys', cap(join(toys))) : null, s.mixes.length ? line('Gets along with', cap(join(s.mixes.map(m => inline(speciesName(m, 2)))))) : null),
          section('For the zoo', line('Price', money(s.cost)), line('Feed', `${money(s.foodCost)} a month each`), line('Draw', s.popularity >= 80 ? 'People cross the state for it' : s.popularity >= 55 ? 'A strong draw' : s.popularity >= 30 ? 'Well liked' : 'An acquired taste'), dig.length ? line('Fossils', join(dig.map(d => d.name))) : null))));
  }

  /* ---------------------------------------------------------------- expeditions */
  private expeditions(b: Binds) {
    const { app } = this, sim = app.sim(), S = () => sim.state, lab = () => S().buildings.some(x => x.def === 'paleo_lab');
    const lost = SPECIES_IDS.filter(id => DIGS.some(d => d.yields[id])), asked = sim.scenario.goals.flatMap(g => g.species ?? []), wanted = (d: (typeof DIGS)[number]) => Number(asked.some(id => d.yields[id]));   // what the board asked for heads the list
    return [b.swap(h('div'), () => String(lab()), () => lab() ? null : h('div', { class: 'want' }, icon('bone'), h('div', null, h('b', null, 'Nowhere to open the crates'), h('p', null, `Expeditions report to a Deep Time laboratory. ${sim.unlocked({ research: 'fieldwork' }) ? 'Build one and they can start.' : 'Research Fieldwork, then build one.'}`)), sim.unlocked({ research: 'fieldwork' }) ? btn('Build it', () => { this.open(null); app.dock('buildings', 'u:paleo_lab'); }) : btn('Research it', () => this.open('research', 'fieldwork')))),
      h('h2', null, 'How complete the specimens are'), h('div', { class: 'fossils' }, [...asked.filter(id => lost.includes(id)), ...lost.filter(id => !asked.includes(id))].map(id => { const v = () => S().fossils[id] ?? 0; return h('button', { class: 'fossil', onclick: () => this.open('species', id) }, app.portrait('species', id), h('span', null, h('b', null, speciesName(id)), meterBar(b, v), b.text(h('small'), () => v() >= 100 ? 'Complete' : `${Math.round(v())}%`))); })),
      h('h2', null, 'Where to dig'), h('div', { class: 'digs' }, [...DIGS].sort((x, y) => wanted(y) - wanted(x)).map(d => {
        const out = () => S().expeditions.find(e => e.site === d.id), open = () => !d.research || sim.unlocked({ research: d.research });
        const el = h('article', { class: 'dig' }, h('div', { class: 'dig-t' }, h('h3', null, d.name), h('p', { class: 'dim' }, `${d.place}. ${d.age}.`), h('p', null, d.note), h('div', { class: 'pics' }, (Object.entries(d.yields) as [SpeciesId, number][]).map(([id, n]) => h('span', { class: 'pic-chip still' }, app.portrait('species', id), `${speciesName(id)}, about ${n}%`)))),
          b.swap(h('div', { class: 'dig-f' }), () => `${!!out()}|${open()}|${lab()}|${afford(sim, d.cost)}|${sim.preview({ type: 'expedition', site: d.id }).ok}`, bb => { const e = out(); if (e) return [bb.text(h('b'), () => { const x = out(); return x ? `Back in ${plural(Math.max(1, Math.ceil((x.endsAt - S().tick) / TICKS_PER_DAY)), 'day')}` : 'Back'; }), h('small', null, 'The party is in the field.')]; const p = sim.preview({ type: 'expedition', site: d.id }), go = btn('Send a party', () => { app.run({ type: 'expedition', site: d.id }, 'good'); b.update(); }, { kind: 'main', icon: 'crate' }); if (!p.ok) go.setAttribute('aria-disabled', 'true'); const price = h('b', null, `${money(d.cost)}, ${months(d.months)}`); return d.research && !open() ? [price, btn('Open research', () => this.open('research', d.research)), h('small', null, `Needs ${researchName(d.research)}.`)] : [price, go, h('small', null, p.ok ? '' : p.reason ?? '')]; }));
        b.cls(el, 'off', () => !open()); return el;
      }))];
  }

  /* ---------------------------------------------------------------- the office itself */
  private zoo() {
    const { app, b } = this, sim = app.sim(), S = () => sim.state, setAd = (v: number) => app.run({ type: 'setAdmission', price: Math.max(0, Math.round(v * 20) / 20) }, 'click');
    const amount = 1000;
    return [h('div', { class: 'office' }, h('div', null,
      section('Admission', h('div', { class: 'price-row' }, stepper(b, 'Admission', () => price(S().admission), () => setAd(S().admission - 0.05), () => setAd(S().admission + 0.05)), b.text(h('p'), () => { const f = api.fairPrice(sim), r = S().admission / Math.max(0.05, f); return r > 1.35 ? 'Far too much. The street outside is full of people reading the sign and leaving.' : r > 1.1 ? 'On the steep side. Some will turn around at the gate.' : r < 0.8 ? 'Cheap. You could ask for more without hearing about it.' : 'About right.'; })), h('div', { class: 'fair' }, h('span', null, 'What people would call fair'), b.text(h('b'), () => price(api.fairPrice(sim))), btn('Use it', () => setAd(api.fairPrice(sim)), { kind: 'quiet' })), h('p', { class: 'note' }, 'It rises with the rating and with every species you add.')),
      section('Bank loan', b.text(h('p'), () => S().loanLimit ? `${loanLine(sim)}. Interest is taken monthly.` : 'The bank has not offered this zoo a loan.'), h('div', { class: 'btns' }, b.attr(btn(`Borrow ${money(amount)}`, () => app.run({ type: 'loan', amount: Math.min(amount, S().loanLimit - S().loan) || amount }, 'cash'), { icon: 'plus' }), 'aria-disabled', () => String(S().loan >= S().loanLimit)), b.attr(btn(`Repay ${money(amount)}`, () => app.run({ type: 'loan', amount: -(Math.min(amount, S().loan) || amount) }, 'cash'), { icon: 'minus' }), 'aria-disabled', () => String(S().loan <= 0 || S().money <= 0)))),
      section('Advertising', segmented(b, 'Advertising', ADS.map((name, i) => ({ v: i as 0 | 1 | 2 | 3, text: name })), () => S().marketing, v => app.run({ type: 'setMarketing', level: v }, 'click')), b.text(h('p', { class: 'note' }), () => { const m = S().marketing; return m ? `${money(api.MARKETING_COST[m])} a month. Brings in about ${Math.round((api.MARKETING_PULL[m] - 1) * 100)}% more visitors.` : 'Word of mouth only. It is free, and it is slow.'; }))),
      h('div', null, section('The zoo', h('label', { class: 'field' }, h('span', null, 'Name on the gate'), (() => { const i = h('input', { type: 'text', maxlength: 32, value: S().zooName, autocomplete: 'off', onchange: () => { const v = i.value.trim(); if (v) app.run({ type: 'rename', ref: 'zoo', name: v }, 'click'); else i.value = S().zooName; } }); return i; })()), row(b, 'Climate', () => cap(S().climate)), row(b, 'Conservation points', () => num(S().conservation)), row(b, 'Animals sent to other zoos', () => num(S().counters.transfers)), row(b, 'Donations, all time', () => money(S().counters.donations))),
      section('Staff', b.list(h('div', { class: 'staff-l' }), () => S().staff, p => p.id, (g, bb) => refLink(app, () => ({ type: 'staff', id: g().id }), [app.portrait('staff', g().role), h('span', null, bb.text(h('b'), () => g().name), h('small', null, cap(g().role))), bb.text(h('span'), () => `${money(g().wage)} a month`)], 'staff-row'), 'Nobody works here yet.'), h('div', { class: 'btns' }, btn('Hire somebody', () => { this.open(null); app.dock('staff'); }, { icon: 'person' })), row(b, 'Wages a month', () => money(S().staff.reduce((n, p) => n + p.wage, 0)), 'sum'))))];
  }
  private messages() {
    const { app, b } = this, s = app.sim().state;
    return [app.postLog(b), b.show(h('h2', null, 'Everything else'), () => !!s.letters?.length), b.list(h('div', { class: 'log' }), () => s.messages.filter(m => !POST_LINE.test(m.text)).slice(-120).reverse(), m => m.id, g => { const m = g(), when = Math.floor(m.tick / TICKS_PER_MONTH), kids = [h('i', { class: `t-${m.tone}` }, icon(m.tone === 'good' ? 'star' : m.tone === 'bad' ? 'alert' : 'info')), h('span', null, m.text), h('small', null, monthYear(s.startMonth, s.startYear, when))]; return m.ref ? refLink(app, () => m.ref!, kids, 'log-row') : m.at ? h('button', { class: 'ref log-row', onclick: () => app.go(m.at!.x, m.at!.y) }, kids) : h('div', { class: 'log-row' }, kids); }, 'Nothing to report.')];
  }
}
const fact = (b: Binds, get: () => string, label: string) => h('div', { class: 'fact-n' }, b.text(h('strong'), get), h('span', null, label));
const meterBar = (b: Binds, get: () => number) => { const i = h('i'); b.css(i, 'width', () => `${Math.max(0, Math.min(100, get()))}%`); return h('span', { class: 'bar' }, i); };
