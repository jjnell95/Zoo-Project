// Two weaker players. The novice rings bare paddocks with paths and mends one thing a month when told to. The exploiter fills the
// place with the smallest pens that will hold anything, spends nothing on comfort, charges what the gate will bear, and takes whatever the post offers.
import type { BarrierId, BuildingId, Command, Exhibit, Sim, SpeciesId } from '../src/core/types.ts';
import { BARRIERS, SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import { fairPrice } from '../src/sim/economy.ts';
import { suitability } from '../src/sim/suitability.ts';
import { Builder, holding, mend } from './bots.ts';
import { answerPost } from './bots-letters.ts';

const cheapest = (s: Sim, id: SpeciesId): BarrierId | undefined => holding(s, [id]).sort((a, b) => BARRIERS[a].cost - BARRIERS[b].cost).find(b => BARRIERS[b].view > 0.3);
export class Novice {
  log: string[] = []; b: Builder;
  constructor(readonly s: Sim, readonly kind: string = 'novice') { this.b = new Builder(s); }
  get st() { return this.s.state; }
  do(c: Command) { return this.s.apply(c); }
  yards() { return this.st.exhibits.filter(e => this.s.d.animalsIn(e.id).length); }
  /** First clear rectangle beside the avenue, going up it. */
  pen(w: number, h: number, ring: number): { x: number; y: number } | null {
    const ex = this.b.ax, ey = this.b.foot;
    for (let y = ey - 2 - h; y >= 3; y--) for (const side of [-1, 1]) for (let k = 0; k < 3; k++) { const x = side < 0 ? ex - (k + 1) * (w + 2 * ring) + ring : ex + 2 + k * (w + 2 * ring) + ring; if (x > 2 && x + w < this.b.w.w - 2 && this.b.box(x, y, w, h).every(t => this.b.free(t) && !this.b.wet(t)) && this.b.box(x - ring, y - ring, w + 2 * ring, h + 2 * ring).every(t => this.b.w.owned[t] && !this.s.d.exhibitAt[t] && !this.s.d.buildingAt[t])) return { x, y }; }
    return null;
  }
  paddock(id: SpeciesId, n: number, w: number, h: number, ringed: boolean): Exhibit | null {
    const fence = cheapest(this.s, id), at = fence && this.pen(w, h, 1);
    if (!fence || !at) return null;
    const { x, y } = at, ey = this.b.foot, b = this.b;
    b.pave(b.box(b.ax, y - 1, 2, Math.max(0, ey - y + 2))); b.do({ type: 'bulldoze', tiles: b.box(x, y, w, h), what: 'props' });
    const walk = ringed ? b.box(x - 1, y - 1, w + 2, h + 2).filter(t => !b.box(x, y, w, h).includes(t)) : [];
    b.pave([...walk, ...b.box(Math.min(b.ax, x), y + h, Math.abs(x - b.ax) + (x > b.ax ? w : 1), 1)]);
    this.do({ type: 'barrier', edges: b.rim(x, y, w, h), barrier: fence });
    const ex = this.s.d.byId.exhibit(this.s.d.exhibitAt[b.at(x + 1, y + 1)]);
    if (ex) for (let i = 0; i < n; i++) this.do({ type: 'buyAnimal', species: id, sex: i ? 'f' : 'm', x: x + 1.5 + (i % (w - 2)), y: y + h / 2 });
    this.log.push(`m${Math.floor(this.st.tick / 600)} ${n} ${id} in ${w}x${h} ${fence} ${ex ? '' : 'FAILED'}`);
    return ex ?? null;
  }
  service(def: BuildingId) { const p = this.b.site(def, { x: this.b.ax, y: this.b.foot + 2 }); if (p) this.do({ type: 'building', def, ...p }); }
  wants(): SpeciesId | undefined {
    const have = new Set(this.st.animals.map(a => a.species)), goals = this.s.scenario.goals.filter(g => g.kind === 'have_species').map(g => g.species!), ok = SPECIES_IDS.filter(id => !have.has(id) && this.s.canBuy(id).ok && SPECIES[id].water !== 'aquatic' && cheapest(this.s, id));
    const price = (id: SpeciesId) => SPECIES[id].cost * (this.kind === 'novice' ? Math.max(2, SPECIES[id].groupMin) : 1) + 500;
    return goals.find(id => ok.includes(id)) ?? ok.filter(id => price(id) < this.st.money - 300).sort((p, q) => (this.kind === 'novice' ? SPECIES[q].popularity - SPECIES[p].popularity : SPECIES[q].popularity / price(q) - SPECIES[p].popularity / price(p)))[0];
  }
  month(): void { if (this.kind === 'novice') this.learn(); else this.squeeze(); }

  private learn(): void {
    answerPost(this.b, false);
    // The animals the brief is about come first: an item or two of the zookeeper's list a month, and another one if one was lost.
    const dear = this.dear();
    if (dear) { for (let k = 0; k < 3 && this.st.money > 600; k++) this.mend(); }
    for (const g of this.s.scenario.goals) if (g.species && g.count) { const l = this.st.animals.filter(a => a.species === g.species && a.exhibit); if (l.length && l.length < g.count && this.st.money > SPECIES[g.species].cost + 400) this.do({ type: 'buyAnimal', species: g.species, sex: l[0].sex === 'm' ? 'f' : 'm', x: l[0].x, y: l[0].y }); }
    const month = this.st.tick / 600, id = dear && month < 1 ? undefined : this.wants();
    if (id && (month % 2 === 0) && SPECIES[id].cost * Math.max(2, SPECIES[id].groupMin) + 600 < this.st.money) this.paddock(id, Math.max(2, SPECIES[id].groupMin), 8, 6, true);
    if (month >= 1) for (const def of ['snack_kiosk', 'restroom'] as const) if (!this.st.buildings.some(b => b.def === def) && this.st.money > 900) this.service(def);
    const yards = this.yards(), keepers = this.st.staff.filter(p => p.role === 'keeper').length;
    if (yards.length > keepers * 4) this.do({ type: 'hire', role: 'keeper', x: this.b.ax, y: this.st.entrance.y - 2 });
    if (this.st.money < 300) this.do({ type: 'loan', amount: 2000 });
    if (month === 3) { this.do({ type: 'research', node: 'souvenirs' }); this.do({ type: 'setResearchBudget', level: 1 }); }
    if (month >= 1 && this.st.money > 500) this.mend();
  }
  /** The exhibit of an animal the goals want happy, until it looks well housed. */
  private dear(): Exhibit | undefined { const named = this.s.scenario.goals.find(g => g.kind === 'animal_happiness' && g.species)?.species; return this.yards().find(q => q.quality < 88 && this.s.d.animalsIn(q.id).some(a => a.species === named)); }
  /** Do what the worst yard's notes say, for one item. */
  private mend(): void {
    const s = this.s, w = this.b.w, e = this.dear() ?? this.yards().sort((a, b) => a.quality - b.quality)[0];
    if (!e) return;
    const a = s.d.animalsIn(e.id)[0];
    for (const p of suitability(s, a).parts.filter(p => p.advice).sort((p, q) => (100 - q.score) * q.weight - (100 - p.score) * p.weight)) if (mend(this.b, e, p.key, 1, p.advice)) return;
    // Only when nothing else is wrong does it occur to them that the crowd is the trouble.
    if (a.composure < 60) this.do({ type: 'prop', items: e.tiles.flatMap(t => [t - w.w, t + w.w, t - 1, t + 1]).filter(q => !s.d.exhibitAt[q] && !w.path[q]).slice(0, 10).map(q => ({ def: 'clipped_hedge', x: q % w.w + 0.5, y: Math.floor(q / w.w) + 0.5 })) });
  }

  private squeeze(): void {
    answerPost(this.b, false);
    this.do({ type: 'setAdmission', price: Math.round(fairPrice(this.s) * 1.25 * 20) / 20 });
    for (let k = 0; k < 4; k++) { const id = this.wants(); if (!id || this.st.money < 1200) break; if (!this.paddock(id, 1, 4, 4, false)) break; }
    const yards = this.yards(), keepers = this.st.staff.filter(p => p.role === 'keeper').length;
    if (yards.length > keepers * 7) this.do({ type: 'hire', role: 'keeper', x: this.b.ax, y: this.st.entrance.y - 2 });
    if (this.st.money < 0) this.do({ type: 'loan', amount: 3000 }); else if (this.st.loan && this.st.money > 3000) this.do({ type: 'loan', amount: -(this.st.money - 2500) });
    if (!this.st.buildings.some(b => b.def === 'restroom') && this.st.money > 900) this.service('restroom');
  }
}
