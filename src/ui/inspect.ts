// The right-hand panel: whatever the player last pointed at, explained.
import { h, Binds, editable, segmented } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { api } from './simapi.ts';
import { REMEDY, btn, carers, exhibitSize, frontOpen, headcount, iconBtn, meter, refLink, remedies, row, section, speciesName, speciesOf, stepper, tabs, topComplaint } from './parts.ts';
import type { App, Category } from './app.ts';
import type { Animal, Exhibit, GuestGroup, Ref, SpeciesId, Suitability } from '../core/types.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS, PROPS, SPECIES, SPECIES_IDS, TERRAIN } from '../content/index.ts';
import { outline } from './geom.ts';
import { FACING, ROLE, actWord, boldWord, cap, cash, composureWord, groupState, guestCount, happyWord, inline, inbreedingWord, join, mark, money, num, plural, price, roleWord, scoreWord, skillWord, taskWord } from './text.ts';
import { spark } from './chart.ts';
import { CATEGORIES, buildingFacts, buildingGroup, allItems } from './catalogue.ts';
import { pairCard, trailOf, verdict, type Verdict } from './pair.ts';

/** Why the animal feels the crowd the way it does, in one or two sentences. */
export function exposureWords(sources: { distance: number; amount: number }[], flight: number, total: number, cover: number): string {
  const f = Math.max(1, Math.round(flight)), near = sources.filter(s => s.distance <= flight), n = near.length;
  if (!n) return `Nobody is within its flight distance of ${plural(f, 'tile')}.`;
  const closest = Math.min(...near.map(s => s.distance)), who = `${plural(n, 'group')} within its flight distance of ${plural(f, 'tile')}, the nearest ${closest < 1.5 ? 'right against the fence' : `${plural(Math.round(closest), 'tile')} away`}.`;
  if (total < 20) return `${who} ${cover > 0.4 ? 'It is under cover and hardly notices.' : 'It is not bothered yet.'}`;
  return `${who} ${cover < 0.25 ? 'There is nothing to hide behind where it stands.' : cover < 0.5 ? 'What cover it has is thin.' : 'The cover is doing its best.'}`;
}

/** The ring on the ground, in words. */
export function ringWords(name: string, p: { flight: number; sources: { distance: number }[] }): string {
  const n = p.sources.filter(s => s.distance <= p.flight).length;
  return `The dashed ring is ${name}'s flight distance, ${plural(Math.max(1, Math.round(p.flight)), 'tile')}. ${n ? `${plural(n, 'group')} inside it, pressing.` : 'Nobody is inside it.'}`;
}

export class Inspector {
  el: HTMLElement; private b = new Binds(); private ref: Ref | null = null; private tab = ''; private tries: { key: string; list: { id: SpeciesId; s: Suitability; risk: string }[]; queue: SpeciesId[] } = { key: '', list: [], queue: [] };
  constructor(private app: App) { this.el = h('aside', { class: 'inspect', hidden: true, 'aria-label': 'Details' }); }
  current() { return this.ref; }
  open(ref: Ref | null, tab?: string) {
    this.ref = ref; this.tab = tab ?? ''; this.el.hidden = !ref; this.app.root.classList.toggle('has-inspect', !!ref); this.b = new Binds(); this.el.replaceChildren(); this.el.classList.remove('tall'); if (!ref) return;
    const body = ref.type === 'animal' ? this.animal(ref.id) : ref.type === 'exhibit' ? this.exhibit(ref.id) : ref.type === 'building' ? this.building(ref.id) : ref.type === 'guest' ? this.guest(ref.id) : this.staff(ref.id);
    if (!body) { this.app.select(null); return; } this.el.append(...body); this.el.scrollTop = 0;
  }
  update() { if (!this.ref) return; if (!this.alive(this.ref)) { this.app.select(null); return; } this.b.update(); }
  private alive(r: Ref) { const d = this.app.sim().d.byId; return !!(r.type === 'animal' ? d.animal(r.id) : r.type === 'exhibit' ? d.exhibit(r.id) : r.type === 'building' ? d.building(r.id) : r.type === 'guest' ? d.group(r.id) : d.staff(r.id)); }

  private head(pic: Element | null, name: HTMLElement, sub: () => string, field = 'sky'): HTMLElement {
    const b = this.b, grow = iconBtn('up', 'Show more', () => { this.el.classList.toggle('tall'); }, 'in-grow');
    return h('header', { class: `in-head f-${field}` }, pic && h('div', { class: 'in-pic' }, pic), h('div', { class: 'in-name' }, name, b.text(h('p'), sub)), h('div', { class: 'in-btns' }, grow, iconBtn('close', 'Close', () => { this.app.sfx('close'); this.app.select(null); })));
  }
  private followBtn(r: Ref) { const x = btn('Follow', () => { const on = this.app.following()?.type === r.type && this.app.following()?.id === r.id; this.app.follow(on ? null : r); this.b.update(); }, { icon: 'crosshair' }); this.b.attr(x, 'aria-pressed', () => String(this.app.following()?.type === r.type && this.app.following()?.id === r.id)); return x; }
  private tabbed(label: string, defs: Parameters<typeof tabs>[2]) { if (!defs.some(d => d.id === this.tab)) this.tab = defs[0].id; return tabs(this.b, label, defs, () => this.tab, id => { this.tab = id; }, 'in-tabs'); }
  /** Straight to the part of the catalogue that answers a complaint. */
  private toDock(c: Category, item?: string) { return btn(c === 'clear' ? item === 'c:paths' ? 'Lift the paving' : item === 'c:props' ? 'Thin the planting' : 'Start clearing' : `Open ${CATEGORIES.find(x => x.id === c)!.name.toLowerCase()}`, () => this.app.dock(c, item, true)); }
  private suit(b: Binds, get: () => Suitability): HTMLElement {
    return h('div', { class: 'suit' }, b.list(h('div'), () => [...get().parts].sort((x, y) => (100 - y.score) * y.weight - (100 - x.score) * x.weight), p => p.key, (g, bb) => {
      const el = h('div', { class: 'suit-row' }, meter(bb, '', () => g().score), bb.show(bb.text(h('p'), () => g().advice), () => !!g().advice && g().score < 75));
      bb.text(el.querySelector('.meter-l')!, () => g().label); return el;
    }));
  }

  /* ---------------------------------------------------------------- animal */
  private animal(id: number): HTMLElement[] | null {
    const app = this.app, sim = app.sim(), A = () => sim.d.byId.animal(id)!, a = A(); if (!a) return null; const sp = SPECIES[a.species], b = this.b, me: Ref = { type: 'animal', id };
    const age = () => { const y = api.ageYears(sim, A()); return y < 1 ? `${Math.max(1, Math.round(y * 12))} months old` : `${plural(Math.floor(y), 'year')} old`; };
    const home = () => sim.d.byId.exhibit(A().exhibit);
    const feeder = sp.water === 'aquatic' ? 'aquarist' : 'keeper', press = () => api.exposureOn(sim, A()), under = () => { const w = sim.state.world, x = Math.floor(A().x), y = Math.floor(A().y); return sim.d.cover[y * w.w + x] ?? 0; };
    const head = this.head(app.portrait('species', a.species), editable(b, 'Rename', () => A().name, name => app.run({ type: 'rename', ref: me, name }), 'title'), () => `${A().sex === 'm' ? 'Male' : 'Female'} ${inline(sp.name)}, ${age()}${api.isAdult(sim, A()) ? '' : ', not yet grown'}`);
    /** Whose job the trouble is, when the zoo has nobody to do it. */
    const wanted = () => { const role = A().sick || A().escaped ? 'vet' : feeder; return sim.state.staff.some(s => s.role === role || (A().escaped && !A().sick && !sp.danger && s.role === 'keeper')) ? '' : role; };
    const alarm = b.show(h('div', { class: 'alarm' }, icon('alert'), h('div', null, b.text(h('span'), () => A().escaped ? `Out of its yard. ${sp.danger > 0 ? 'Send a veterinarian.' : 'A keeper or a veterinarian can walk it home.'}` : A().sick ? `Ill: ${A().sick}. ${sim.state.staff.some(s => s.role === 'vet') ? 'A veterinarian will see to it.' : 'There is no veterinarian on staff.'}` : `Going hungry. ${sim.state.staff.some(s => s.role === feeder) ? `No ${feeder} has got here with food for some time.` : `There is no ${feeder} to bring it food.`}`), b.swap(h('div'), wanted, () => { const role = wanted(); return role ? btn(`Hire ${role === 'aquarist' ? 'an' : 'a'} ${ROLE[role].name.toLowerCase()}`, () => app.dock('staff', `h:${role}`), { icon: 'person' }) : null; }))), () => A().escaped || !!A().sick || A().hunger < HUNGRY);
    const now = (bb: Binds) => [
      h('div', { class: 'pair-big' }, big(bb, 'heart', () => A().happiness, () => happyWord(A().happiness), 'happiness'), big(bb, 'eye', () => A().composure, () => composureWord(A().composure), 'composure')),
      h('div', { class: 'say' }, bb.text(h('b'), () => `${actWord(A().act)}.`), ' ', bb.text(h('span'), () => { const p = press(); return exposureWords(p.sources, p.flight || sp.flight, p.total, under()); }), bb.text(h('span', { class: 'say-advice' }), () => { const adv = api.calmAdvice(sim, A()); return adv && ' ' + adv; }),
        h('div', { class: 'btns say-do' }, bb.show(btn('Show its ring', () => { app.setOverlay('exposure'); app.show(me); this.b.update(); }, { icon: 'eye' }), () => app.overlay() !== 'exposure'), bb.swap(h('span', { class: 'btns' }), () => remedies(api.calmAdvice(sim, A())).join(), () => remedies(api.calmAdvice(sim, A())).map(c => this.toDock(c))))),
      section('Needs', h('div', { class: 'meters' }, meter(bb, 'Fed', () => A().hunger, { ic: 'food' }), meter(bb, 'Rested', () => A().energy, { ic: 'moon' }), meter(bb, 'Company', () => A().social, { ic: 'pair' }), meter(bb, 'Occupied', () => A().stimulation, { ic: 'ball' }), meter(bb, 'Health', () => A().health, { ic: 'cross' }), meter(bb, 'Room to itself', () => 100 - A().exposure, { ic: 'eye' }))),
      bb.swap(h('div'), () => topComplaint(api.suitability(sim, A()))?.advice ?? '', () => { const c = topComplaint(api.suitability(sim, A())); return c && h('div', { class: 'want' }, icon('flag'), h('div', null, h('b', null, `First on its list: ${c.label.toLowerCase()}`), h('p', null, c.advice), h('div', { class: 'btns' }, REMEDY[c.key] && this.toDock(REMEDY[c.key]!), btn('Full list', () => { this.tab = 'home'; this.b.update(); }, { kind: 'quiet' })))); }),
      section('Temperament', row(bb, 'Nature', () => boldWord(A().bold)), row(bb, 'Used to people', () => `${Math.round(A().habit * 100)}%`), A().pregnant ? row(bb, 'Expecting', () => { const m = Math.ceil((A().pregnant - sim.state.tick) / TICKS_PER_MONTH); return A().pregnant ? m <= 1 ? 'Any day' : `In ${plural(m, 'month')}` : 'No longer'; }) : null, A().welfareLog.length > 1 ? h('div', { class: 'spark-row' }, h('span', null, 'Happiness, by month'), spark(A().welfareLog)) : null),
    ];
    const homeTab = (bb: Binds) => { const S = () => api.suitability(sim, A()); return [h('div', { class: 'score-line' }, bb.text(h('strong', { class: 'big' }), () => num(S().score)), h('p', null, bb.text(h('b'), () => `${cap(scoreWord(S().score))} home. `), bb.swap(h('span'), () => home()?.name ?? '', () => home() ? refLink(app, () => ({ type: 'exhibit', id: A().exhibit }), home()!.name) : 'It has no yard at the moment.'))), this.suit(bb, S)]; };
    const family = (bb: Binds) => bb.swap(h('div'), () => sim.state.animals.filter(k => k.sire === id || k.dam === id).map(k => k.id).join() + '|' + [a.sire, a.dam].map(p => !!sim.d.byId.animal(p)).join(), () => {
      const kin = (k: number, role: string) => { const p = k ? sim.d.byId.animal(k) : null; return h('li', null, h('small', null, role), p ? refLink(app, () => ({ type: 'animal', id: k }), [icon(p.sex === 'm' ? 'male' : 'female'), p.name]) : h('span', { class: 'dim' }, k ? 'No longer here' : 'Not on record')); };
      const kids = sim.state.animals.filter(k => k.sire === id || k.dam === id);
      return [h('div', { class: 'tree' }, h('ul', { class: 'tree-up' }, kin(A().sire, 'Father'), kin(A().dam, 'Mother')), h('div', { class: 'tree-me' }, icon(a.sex === 'm' ? 'male' : 'female'), A().name), kids.length ? h('ul', { class: 'tree-down' }, kids.map(k => h('li', null, refLink(app, () => ({ type: 'animal', id: k.id }), [icon(k.sex === 'm' ? 'male' : 'female'), k.name])))) : h('p', { class: 'dim' }, 'No young of its own here.')),
        a.sire || a.dam ? h('p', { class: 'note' }, `${inbreedingWord(A().inbreeding)}. ${A().inbreeding >= 0.06 ? 'Its health and fertility suffer for it. Pair it with newcomers.' : 'Nothing to worry about.'}`) : h('p', { class: 'note' }, 'A founder: it arrived from outside, and is related to nobody here.')];
    });
    const val = () => api.transferValue(sim, A());
    const foot = h('footer', { class: 'in-foot' }, this.followBtn(me), btn('Move', () => app.tools.set({ kind: 'moveAnimal', animal: id }), { icon: 'move' }),
      btn('Transfer', async () => { const v = val(), n = A().name; if (await app.ask({ title: `Send ${n} to another zoo?`, body: `A partner zoo will take ${a.sex === 'm' ? 'him' : 'her'}. The zoo receives ${money(v.fee)} and ${plural(Math.round(v.points), 'conservation point')}. ${n} will not come back.`, yes: `Send ${n}`, no: 'Keep' })) { if (sim.d.byId.animal(id)) app.run({ type: 'transferAnimal', id }, 'good'); } }, { icon: 'truck' }), btn('Card', () => app.book('species', a.species), { icon: 'paw', title: `About ${inline(sp.plural)}` }));
    return [head, alarm, this.tabbed('Animal', [{ id: 'now', name: 'Now', make: now }, { id: 'home', name: 'Home', make: homeTab }, { id: 'family', name: 'Family', make: family }]), foot];
  }

  /* ---------------------------------------------------------------- exhibit */
  private exhibit(id: number): HTMLElement[] | null {
    const app = this.app, sim = app.sim(), E = () => sim.d.byId.exhibit(id)!, e = E(); if (!e) return null; const b = this.b, me: Ref = { type: 'exhibit', id };
    const people = () => headcount(sim.d.animalsIn(id));
    const face = b.swap(h('span', { class: 'face' }), () => people()[0]?.species ?? '', () => { const f = people()[0]; return f ? app.portrait('species', f.species) : icon(e.tank ? 'wave' : 'wall', 'big-ic'); });
    const head = this.head(face, editable(b, 'Rename', () => E().name, name => app.run({ type: 'rename', ref: me, name }), 'title'), () => `${E().tank ? 'Tank' : 'Yard'} of ${exhibitSize(E())}`, e.tank ? 'sea' : 'sky');
    const care = () => { const c = carers(sim, E()), job = E().tank ? 'aquarist' : 'keeper'; return c.named.length ? join(c.named.map(s => s.name)) : c.roaming.length ? `${plural(c.roaming.length, job)} on rounds` : 'Nobody'; };
    const leak = () => { for (const p of people()) { const r = api.holds(sim, id, p.species); if (!r.ok) return `${r.reason} Put up something stronger.`; } return ''; };
    /** Calm against seen, what holds the lower one back, and one thing to do about it. */
    const standing = (bb: Binds) => {
      let v: Verdict | null = null; bb.add(() => { v = verdict(sim, E(), trailOf(sim, id)); });
      return bb.show(h('div', { class: 'stand' }, pairCard(bb, sim, id), h('div', { class: 'say' }, bb.text(h('span'), () => v?.why ?? ''), ' ', bb.text(h('span', { class: 'say-advice' }), () => v?.tip ?? ''), bb.swap(h('div', { class: 'btns say-do' }), () => `${v?.cat}|${v?.item}`, () => v?.cat ? this.toDock(v.cat, v.item) : null))), () => !!v);
    };
    const now = (bb: Binds) => [standing(bb),
      section('Residents', bb.list(h('div', { class: 'res' }), people, p => p.species, (g, b2) => {
        const mean = (f: (x: Animal) => number) => { const l = g().animals; return l.reduce((n, x) => n + f(x), 0) / Math.max(1, l.length); };
        const open = h('details', { class: 'res-sp' }, h('summary', null, app.portrait('species', g().species), h('span', { class: 'res-n' }, b2.text(h('b'), () => `${g().animals.length} ${inline(speciesName(g().species, g().animals.length))}`), b2.text(h('small'), () => `${happyWord(mean(x => x.happiness))}, ${composureWord(mean(x => x.composure)).toLowerCase()}`)), b2.text(b2.attr(h('strong', { class: 'score' }), 'class', () => `score m-${mark(mean(x => x.happiness))}`), () => num(mean(x => x.happiness)))),
          b2.list(h('div', { class: 'res-list' }), () => g().animals, x => x.id, (an, b3) => { const r = refLink(app, () => ({ type: 'animal', id: an().id }), [icon(an().sex === 'm' ? 'male' : 'female'), b3.text(h('span'), () => an().name), b3.text(h('em'), () => an().sick ? 'Ill' : an().escaped ? 'Loose' : api.isAdult(sim, an()) ? '' : 'Young'), b3.text(h('b'), () => num(an().happiness))]); return r; }));
        return open;
      }, e.tank ? 'Nothing swims here yet.' : 'Nobody lives here yet. "Try a species" shows who would like it.')),
      h('div', { class: 'meters' }, bb.show(meter(bb, 'Quality', () => E().quality, { ic: 'star' }), () => people().length > 0), meter(bb, 'Clean', () => 100 - E().dirt, { ic: 'spade' }), E().tank ? meter(bb, 'Water', () => E().waterQuality, { ic: 'drop' }) : null),
      section('Upkeep', row(bb, 'Food on hand', () => plural(Math.floor(E().food), 'meal')), h('div', { class: 'kv' }, h('span', null, 'Looked after by'), bb.text(h('b', { class: 'wrap' }), care)), bb.show(h('div', { class: 'btns hire' }, btn(`Hire ${e.tank ? 'an aquarist' : 'a keeper'}`, () => app.dock('staff', e.tank ? 'h:aquarist' : 'h:keeper'), { icon: 'person' })), () => { const c = carers(sim, E()); return !c.named.length && !c.roaming.length; }),
        E().tank ? row(bb, 'Filtered by', () => api.filtered(sim, E()) ? 'Filtration plant' : 'Nothing within 12 tiles') : null,
        E().tank ? bb.show(h('div', { class: 'btns hire' }, btn('Build a filtration plant', () => app.dock('buildings', 'u:filtration_plant'), { icon: 'house' })), () => !api.filtered(sim, E())) : null,
        E().tank ? h('div', { class: 'kv' }, h('span', null, 'Water type'), segmented(bb, 'Water type', [{ v: 'fresh' as const, text: 'Fresh' }, { v: 'salt' as const, text: 'Salt' }], () => E().salinity, v => app.run({ type: 'setSalinity', exhibit: id, salinity: v }, 'click'))) : null,
        bb.show(bb.text(h('p', { class: 'note bad' }), () => leak()), () => !!leak())),
      section('Visitors', row(bb, 'Watching this month', () => num(E().viewers)), row(bb, 'Watching last month', () => num(E().viewersLast)), row(bb, 'Donations this month', () => cash(E().donations)), row(bb, 'Places to stand and look', () => { const n = api.viewSpots(sim, id).length; return n ? plural(n, 'path tile') : 'None. Lay a path beside it'; })),
    ];
    const what = (bb: Binds) => [h('p', { class: 'note' }, 'How each species you can buy would score here today, best first.'), bb.list(h('div', { class: 'tries' }), () => this.forecasts(id), t => t.id, (g, b2) => {
      const it = allItems().find(i => i.species === g().id)!;
      return h('button', { class: 'try', onclick: () => app.dock('animals', it.key) }, app.portrait('species', g().id), h('span', null, h('b', null, speciesName(g().id, 2)), b2.cls(b2.text(h('small'), () => g().risk || topComplaint(g().s)?.advice || 'Nothing to complain about.'), 'warn', () => !!g().risk)), b2.text(b2.attr(h('strong', { class: 'score' }), 'class', () => `score m-${mark(g().s.score)}`), () => num(g().s.score)));
    }, 'Nothing you can buy lives in a place like this.')];
    const build = (bb: Binds) => [this.makeup(bb, E)];
    const foot = h('footer', { class: 'in-foot' }, btn('Go there', () => app.show(me), { icon: 'crosshair' }), btn('Move gate', () => app.tools.set({ kind: 'gate', exhibit: id }), { icon: 'gate' }), btn('Plant it', () => app.dock('plants', undefined, true), { icon: 'tree' }));
    return [head, this.tabbed('Yard', [{ id: 'now', name: 'Now', make: now }, { id: 'try', name: 'Try a species', make: what }, { id: 'make', name: 'What is in it', make: build }]), foot];
  }
  /** Score a few species per refresh so opening the tab never stalls the game. */
  private forecasts(id: number) {
    const sim = this.app.sim(), ex = sim.d.byId.exhibit(id)!, v = sim.d.versions, t = this.tries, key = [id, v.terrain, v.props, v.buildings, v.exhibits, v.barriers, sim.d.animalsIn(id).length].join();
    if (key !== t.key) { t.key = key; t.list = []; t.queue = SPECIES_IDS.filter(s => { const d = SPECIES[s]; return d && (d.water === 'aquatic') === ex.tank && sim.canBuy(s).ok; }); }
    for (const s of t.queue.splice(0, 8)) { const have = sim.d.animalsIn(id).filter(a => a.species === s).length; t.list.push({ id: s, s: api.forecast(sim, id, s, have + Math.max(1, SPECIES[s].groupMin - have)), risk: api.holds(sim, id, s).reason }); }
    return [...t.list].sort((a, b) => b.s.score - a.s.score).slice(0, 14);
  }
  private makeup(bb: Binds, E: () => Exhibit): HTMLElement {
    const sim = this.app.sim(), w = sim.state.world, v = () => { const d = sim.d.versions; return [d.terrain, d.props, d.barriers, d.buildings].join(); };
    return bb.swap(h('div'), v, () => {
      const ground = new Map<number, number>(), plants = new Map<string, number>(), walls = new Map<number, { n: number; c: number }>(), fits = new Map<string, number>(); let cover = 0;
      for (const t of E().tiles) { ground.set(w.terrain[t], (ground.get(w.terrain[t]) ?? 0) + 1); cover += sim.d.cover[t]; for (const p of sim.d.propsAt.get(t) ?? []) plants.set(p.def, (plants.get(p.def) ?? 0) + 1); }
      for (const e of outline(w, E().tiles)) { const k = w.barrier[e]; if (!k) continue; const x = walls.get(k) ?? { n: 0, c: 0 }; x.n++; x.c += w.barrierCond[e]; walls.set(k, x); }
      for (const x of sim.state.buildings) if (sim.d.exhibitAt[x.y * w.w + x.x] === E().id) fits.set(x.def, (fits.get(x.def) ?? 0) + 1);
      const T = Object.values(TERRAIN), n = E().tiles.length || 1, line = (name: string, val: string) => h('div', { class: 'kv' }, h('span', null, name), h('b', null, val)), list = (m: Map<string, number>, f: (k: string) => string, none: string) => m.size ? [...m].sort((a, c) => c[1] - a[1]).map(([k, c]) => line(f(k), num(c))) : [h('p', { class: 'dim' }, none)];
      return [section('Ground', h('div', { class: 'mix', 'aria-hidden': 'true' }, [...ground].sort((a, c) => c[1] - a[1]).map(([k, c]) => h('i', { style: `width:${(c / n) * 100}%;background:${T[k].color}` }))), [...ground].sort((a, c) => c[1] - a[1]).map(([k, c]) => line(T[k].name, `${Math.round((c / n) * 100)}%`))),
        section('Fence', [...walls].map(([k, x]) => line(`${BARRIERS[BARRIER_IDS[k - 1]].name}, ${plural(x.n, 'length')}`, `${Math.round(x.c / x.n)}% sound`))),
        section('Plants and rocks', line('Average cover', `${Math.round((cover / n) * 100)}%`), list(plants, k => PROPS[k as keyof typeof PROPS].name, 'Bare ground. There is nowhere to hide.')), section('Shelter and enrichment', list(fits, k => BUILDINGS[k as keyof typeof BUILDINGS].name, 'Nothing yet.'))];
    });
  }

  /* ---------------------------------------------------------------- building */
  private building(id: number): HTMLElement[] | null {
    const app = this.app, sim = app.sim(), B = () => sim.d.byId.building(id)!, x = B(); if (!x) return null; const d = BUILDINGS[x.def], b = this.b, sells = d.price != null;
    const set = (v: number) => app.run({ type: 'setPrice', building: id, price: Math.max(0, Math.round(v * 20) / 20) }, 'click');
    const group = buildingGroup(d), front = x.def === 'entrance';
    const body = h('div', { class: 'tab-body' }, h('p', { class: 'note' }, d.blurb),
      sells ? section('Price', h('div', { class: 'price-row' }, stepper(b, 'Price', () => price(B().price), () => set(B().price - 0.05), () => set(B().price + 0.05)), b.text(h('small'), () => B().price > d.price! * 1.3 ? 'Too high. People will say so.' : B().price > d.price! * 1.08 ? 'A little high.' : B().price < d.price! * 0.8 ? 'A bargain.' : 'About what people expect.'))) : null,
      section(sells ? 'Takings' : 'Working', sells ? [row(b, 'This month', () => cash(B().income)), row(b, 'Last month', () => cash(B().incomeLast))] : null, d.capacity && !d.shelter ? row(b, 'Served since it opened', () => plural(B().used, 'person', 'people')) : null, d.serveTicks ? row(b, 'Waiting now', () => B().queue ? plural(B().queue, 'party', 'parties') : 'Nobody') : null, d.upkeep ? row(b, 'Costs to run', () => `${money(d.upkeep)} a month`) : null, d.role === 'bin' ? meter(b, 'Room left', () => 100 - B().litterLoad, { ic: 'bin' }) : null, meter(b, 'Repair', () => B().condition, { ic: 'wrench' })),
      group === 'shelter' || group === 'enrich' ? section('About it', buildingFacts(d).slice(1).map(f => h('p', { class: 'note' }, f))) : null,
      front ? section('Admission', h('p', { class: 'note' }, 'The ticket price is set in the office.'), btn('Set admission', () => app.book('zoo'), { icon: 'ticket' })) : null);
    const doorBtn = d.serveTicks || sells ? btn('', () => { app.run({ type: 'setOpen', building: id, open: !B().open }, 'click'); b.update(); }, { icon: 'gate' }) : null;
    if (doorBtn) doorBtn.append(b.text(h('span'), () => B().open ? 'Close it' : 'Open it'));
    const foot = front ? null : h('footer', { class: 'in-foot' }, doorBtn, btn('Move', () => app.tools.set({ kind: 'building', id: x.def, move: id }), { icon: 'move' }), btn('Remove', async () => { const back = -sim.preview({ type: 'removeBuilding', id }).cost; if (await app.ask({ title: `Remove the ${d.name.toLowerCase()}?`, body: back > 0 ? `${money(back)} comes back for materials.` : 'Nothing comes back for it.', yes: 'Remove it', danger: true })) app.run({ type: 'removeBuilding', id }, 'demolish'); }, { icon: 'bin' }));
    const shut = b.show(h('div', { class: 'alarm' }, icon('alert'), h('span', null, `Nobody can use it. Its front faces ${FACING[x.rot]}, and no path touches it there.`)), () => !frontOpen(sim, B()));
    return [this.head(app.portrait('building', x.def), h('h2', { class: 'title' }, d.name), () => `${roleWord[d.role]}${B().open ? '' : ', closed'}`), shut, h('div', { class: 'in-body' }, body), ...(foot ? [foot] : [])];
  }

  /* ---------------------------------------------------------------- visitors */
  private guest(id: number): HTMLElement[] | null {
    const app = this.app, sim = app.sim(), G = () => sim.d.byId.group(id)!, g = G(); if (!g) return null; const b = this.b;
    const kinds = (k: GuestGroup['members'][number]['kind']) => g.members.filter(m => m.kind === k).length, who = [kinds('adult') && plural(kinds('adult'), 'adult'), kinds('child') && plural(kinds('child'), 'child', 'children'), kinds('senior') && plural(kinds('senior'), 'senior')].filter((s): s is string => !!s);
    const body = h('div', { class: 'tab-body' }, h('blockquote', { class: 'thought' }, b.text(h('p'), () => G().thought || 'Taking it all in.')),
      h('div', { class: 'meters' }, meter(b, 'Mood', () => G().mood, { ic: 'heart' }), meter(b, 'Appetite', () => G().hunger, { ic: 'food', word: () => need(G().hunger, ['Full', 'Fine', 'Hungry', 'Famished']) }), meter(b, 'Thirst', () => G().thirst, { ic: 'drop', word: () => need(G().thirst, ['Refreshed', 'Fine', 'Thirsty', 'Parched']) }), meter(b, 'Restroom', () => G().bladder, { ic: 'house', word: () => need(G().bladder, ['Not yet', 'Not yet', 'Soon', 'At once']) }), meter(b, 'Legs', () => G().energy, { ic: 'moon', word: () => need(G().energy, ['Fresh', 'Fine', 'Tiring', 'Worn out']) }), meter(b, 'Learned', () => G().learning, { ic: 'book' })),
      section('Their day', row(b, 'Doing', () => groupState[G().state]), row(b, 'Spent so far', () => cash(G().spent)), row(b, 'Left to spend', () => cash(G().money))),
      section('Came to see', g.loves.length ? h('div', { class: 'pics' }, g.loves.map(s => h('button', { class: 'pic-chip', onclick: () => app.book('species', s) }, app.portrait('species', s), speciesName(s, 2)))) : h('p', { class: 'dim' }, 'No favorites. They like everything.')),
      section('Seen so far', b.list(h('div', { class: 'pics' }), () => G().seen, s => s, get => h('button', { class: 'pic-chip', onclick: () => app.book('species', get()) }, app.portrait('species', get()), speciesName(get(), 2)), 'Nothing yet.')));
    return [this.head(icon('crowd', 'big-ic'), h('h2', { class: 'title' }, g.name), () => `${guestCount(g.members.length)}: ${join(who)}`, 'citron'), h('div', { class: 'in-body' }, body), h('footer', { class: 'in-foot' }, this.followBtn({ type: 'guest', id }))];
  }

  /* ---------------------------------------------------------------- staff */
  private staff(id: number): HTMLElement[] | null {
    const app = this.app, sim = app.sim(), P = () => sim.d.byId.staff(id)!, p = P(); if (!p) return null; const b = this.b, me: Ref = { type: 'staff', id }, picks = p.role === 'keeper' || p.role === 'aquarist' || p.role === 'vet' || p.role === 'educator';
    const where = () => { const t = P().task, ex = t.id && (t.type === 'feed' || t.type === 'clean' || t.type === 'talk' || t.type === 'filter') ? sim.d.byId.exhibit(t.id) : null, an = t.type === 'heal' || t.type === 'capture' ? sim.d.byId.animal(t.id) : null; return ex ? ` at ${ex.name}` : an ? `: ${an.name}` : ''; };
    const mine = () => sim.state.exhibits.filter(e => p.role === 'aquarist' ? e.tank : p.role === 'keeper' ? !e.tank : true);
    const body = h('div', { class: 'tab-body' }, h('div', { class: 'say' }, b.text(h('b'), () => `${taskWord(P().task.type)}${where()}.`)),
      section('On the job', row(b, 'Skill', () => skillWord(P().skill)), row(b, 'Jobs done this month', () => num(P().done)), row(b, 'Wage', () => `${money(P().wage)} a month`), row(b, 'With the zoo', () => { const m = Math.floor((sim.state.tick - P().hired) / TICKS_PER_MONTH); return m < 1 ? 'New this month' : plural(m, 'month'); })),
      picks ? section('Looks after', b.text(h('p', { class: 'note' }), () => P().assigned.length ? 'Only the yards checked below.' : 'Goes wherever the need is greatest. Check yards to keep them to a route.'),
        b.list(h('div', { class: 'ticks' }), mine, e => e.id, (e, bb) => { const box = h('input', { type: 'checkbox', onchange: () => { const cur = new Set(P().assigned); if (cur.has(e().id)) cur.delete(e().id); else cur.add(e().id); app.run({ type: 'assign', staff: id, exhibits: [...cur] }, 'click'); b.update(); } }); bb.add(() => { const on = P().assigned.includes(e().id); if (box.checked !== on) box.checked = on; }); return h('label', { class: 'tick' }, box, h('i', { 'aria-hidden': 'true' }, icon('check')), bb.text(h('span'), () => e().name), bb.text(h('small'), () => { const n = sim.d.animalsIn(e().id).length; return n ? plural(n, 'animal') : 'Empty'; })); }, p.role === 'aquarist' ? 'There are no tanks yet.' : 'There are no yards yet.')) : null);
    return [this.head(app.portrait('staff', p.role), editable(b, 'Rename', () => P().name, name => app.run({ type: 'rename', ref: me, name }), 'title'), () => ROLE[p.role].name, 'citron'), h('div', { class: 'in-body' }, body),
      h('footer', { class: 'in-foot' }, this.followBtn(me), btn('Send to', () => app.tools.set({ kind: 'moveStaff', staff: id }), { icon: 'move' }), btn('Let go', async () => { if (await app.ask({ title: `Let ${P().name} go?`, body: `${ROLE[p.role].name}. ${skillWord(P().skill)}. A replacement starts from the beginning.`, yes: 'Let them go', no: 'Keep', danger: true })) app.run({ type: 'fire', id }, 'close'); }, { icon: 'out' }))];
  }
}
const HUNGRY = 15;                                           // fed this little, food comes before every other complaint
const need = (n: number, w: [string, string, string, string]) => w[n >= 75 ? 0 : n >= 45 ? 1 : n >= 20 ? 2 : 3];
const big = (b: Binds, ic: IconId, get: () => number, word: () => string, name: string) => h('div', { class: 'big-stat' }, b.attr(h('span', { class: 'big-num' }, icon(ic), b.text(h('strong'), () => num(get()))), 'class', () => `big-num m-${mark(get())}`), b.text(h('b'), word), h('small', null, name));
