import { guestFace } from '../sim/guest-comfort.ts';
import { angry } from '../sim/guest-feedback.ts';
import { guestSignal } from './guest-signals.ts';
import { residentsByExhibit } from '../sim/care-plan.ts';
import { residentSitter } from './animal-study.ts';
import type { NeedId } from '../sim/herd-plan.ts';
import { awaiting } from './arrival-review.ts';
import { plannedSpecies } from '../sim/adoption.ts';
import { people, watching, inGrounds } from '../sim/admissions.ts';
// The lists that open beside the buttons: animals, guests, exhibits and staff from the bottom bar, the goals, and the messages.
import { h, Binds, fill } from './dom.ts';
import { face, faceFor, icon } from './icons.ts';
import { api } from './simapi.ts';
import { adviceFor, btn, gauge, iconBtn, readyFor, refLink, speciesName, stars } from './parts.ts';
import { goalLink } from './wildlife-goals.ts';
import { count } from '../sim/suitability.ts';
import type { App, ListId } from './app.ts';
import type { Problem } from '../sim/problems.ts';
import type { Animal, Exhibit, GuestGroup, Letter, Message, Ref, Staff } from '../core/types.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';
import { goalText, goalsKey, meanOf, stillToHold } from './hud.ts';
import { offerCard } from './offers.ts';
import { ACT_ON, stampCount, PASSPORT_REWARD } from '../sim/guest-memory.ts';
import { itemOf, lockReason } from './catalogue.ts';
import { spoken } from '../sim/animal-names.ts';
import { NEED_FILTER, POST_LINE, ROLE, cap, cash, dayDate, delta, inline, join, lower, money, months, num, taskWord, teamLoadSays } from './text.ts';
import { teamLoad, workRoles, type WorkRole } from '../core/work-log.ts';

const PAGE = 60;
const HUNGRY = 35;
type Filter<T> = { id: string; name: string; on: (x: T) => boolean };
const ANIMALS: Filter<Animal>[] = [{ id: 'all', name: 'All', on: () => true }, { id: 'named', name: 'Named', on: a => !!a.named }, { id: 'unhappy', name: 'Unhappy', on: a => a.happiness < 50 }, { id: 'habitat', name: 'Poor habitat', on: a => a.suitability < 70 }, { id: 'angry', name: 'Angry', on: a => a.happiness < 30 }, { id: 'hungry', name: 'Hungry', on: a => a.hunger < HUNGRY }, { id: 'sick', name: 'Sick', on: a => !!a.sick }, { id: 'loose', name: 'Escaped', on: a => a.escaped }];
const GUESTS: Filter<GuestGroup>[] = [{ id: 'all', name: 'All', on: () => true }, { id: 'hungry', name: 'Hungry', on: g => watching(g)&&g.hunger<ACT_ON.hunger || g.state==='leave'&&!g.visit?.refused&&g.hunger<14 }, { id: 'thirsty', name: 'Thirsty', on: g => watching(g)&&g.thirst<ACT_ON.thirst || g.state==='leave'&&!g.visit?.refused&&g.thirst<14 }, { id: 'restroom', name: 'Restroom', on: g => watching(g)&&g.bladder<ACT_ON.bladder || g.state==='leave'&&!g.visit?.refused&&g.bladder<14 }, { id: 'tired', name: 'Tired', on: g => watching(g)&&g.energy<ACT_ON.energy || g.state==='leave'&&!g.visit?.refused&&g.energy<14 }, { id: 'angry', name: 'Angry', on: angry }];
const EXHIBITS: Filter<Exhibit>[] = [{ id: 'stars', name: 'Stars', on: () => true }, { id: 'money', name: 'Donations', on: () => true }, { id: 'happy', name: 'Happiness', on: () => true }];
/** What the list of exhibits can be cut down to, beside its orders. */
const CHECKS = [{ id: 'work', name: 'Needs work' }, { id: 'quiet', name: 'No guests last month' }, { id: 'cost', name: 'Costs more than donations' }] as const;
type CheckId = typeof CHECKS[number]['id'];
const NET_NOTE = 'Food, upkeep and anything built there come off the donations. Wages, tickets and your zoo rating are not counted, so a popular exhibit can be worth more than this says.';
const STAFF: Filter<Staff>[] = [{ id: 'all', name: 'All', on: () => true }, ...(['keeper', 'aquarist', 'paleontologist', 'vet', 'groundskeeper', 'educator'] as const).map(r => ({ id: r, name: ROLE[r].name, on: (p: Staff) => p.role === r })), { id: 'free', name: 'No exhibit yet', on: p => !p.assigned.length && p.role !== 'groundskeeper' }];
const MESSAGES: Filter<Message>[] = [{ id: 'all', name: 'All', on: () => true }, { id: 'bad', name: 'Problems', on: m => m.tone === 'bad' }, { id: 'good', name: 'Good news', on: m => m.tone === 'good' }];
const NAMES: Record<ListId, string> = { goals: 'Goals', messages: 'Messages', problems: 'Problems', animals: 'Your animals', guests: 'Your guests', exhibits: 'Your exhibits', staff: 'Your staff' };
const FILTERS: Partial<Record<ListId, { id: string; name: string }[]>> = { animals: ANIMALS, guests: GUESTS, exhibits: EXHIBITS, staff: STAFF, messages: MESSAGES };

export class Lists {
  private query = '';
  private search = h('input', { type: 'search', maxlength: 80, autocomplete: 'off', spellcheck: 'false' });
  private searchBar = h('label', { class: 'roster-search' }, icon('search'), this.search);
  private limit = PAGE; private checks = new Set<CheckId>(); private low = new Set<string>();      // the orders that show the lowest first
  el: HTMLElement; private id: ListId | null = null; private by: Partial<Record<ListId, string>> = {}; private b = new Binds(); private title = h('h2', { class: 'sign' }); private chips = h('div', { class: 'filters', role: 'tablist', 'aria-label': 'Show' }); private body = h('div', { class: 'list-body' });
  constructor(private app: App) { this.el = h('section', { class: 'panel list wood', hidden: true, role: 'region' }, h('header', { class: 'head' }, this.title, iconBtn('close', 'Close', () => { app.sfx('close'); app.list(null); }, 'head-b')), h('div', { class: 'paper' }, this.chips, this.searchBar, this.body));
    this.search.addEventListener('input', () => {
      this.query = this.search.value.trim().toLowerCase();
      this.limit = PAGE; this.b.update(); this.body.scrollTop = 0;
    });
  }
  current() { return this.id; }
  remember(){
    const id=this.id,filter=id?this.by[id]:undefined,query=this.search.value,limit=this.limit,top=this.body.scrollTop;
    return ()=>{
      this.app.list(id,filter);
      if(!id)return;
      this.search.value=query;this.query=query.trim().toLowerCase();this.limit=limit;
      this.b.update();this.body.scrollTop=top;
    };
  }
  open(id: ListId | null, filter?: string) {
    if (id !== this.id) { this.query = this.search.value = ''; if (id === 'messages') this.by.messages = 'all'; }      // a letter that waits for an answer must not be filtered away
    this.limit = PAGE;
    this.id = id; this.el.hidden = !id; this.app.root.classList.toggle('list-open', !!id); this.b = new Binds(); if (!id) { fill(this.body); return; }
    if (filter) this.by[id] = filter; this.title.textContent = NAMES[id]; this.el.setAttribute('aria-label', NAMES[id]); this.el.dataset.list = id; const defs = FILTERS[id]; this.chips.hidden = !defs; this.by[id] ??= defs?.[0].id;
    this.searchBar.hidden = !defs || id === 'messages';
    const label = id === 'animals' || id === 'exhibits' ? 'Find by name or species' : id === 'guests' ? 'Find by name or thought' : 'Find by name, job or exhibit';
    this.search.placeholder = label; this.search.setAttribute('aria-label', label);
    if (defs) fill(this.chips, defs.map(d => { const x = h('button', { class: 'chip-f', role: 'tab', onclick: () => { this.app.sfx('click'); this.open(id, d.id); } }, d.name, id !== 'exhibits' && id !== 'messages' && d.id !== 'all' ? this.b.text(h('em'), () => { const n = this.count(id, d.id); return n ? num(n) : ''; }) : null); x.setAttribute('aria-selected', String(this.by[id] === d.id)); return x; }));
    fill(this.body, id === 'goals' ? this.goals(this.b) : id === 'messages' ? this.messages(this.b) : id === 'problems' ? this.problems(this.b) : id === 'animals' ? this.animals(this.b) : id === 'guests' ? this.guests(this.b) : id === 'exhibits' ? this.exhibits(this.b) : this.staff(this.b)); this.body.scrollTop = 0; if (id === 'problems') this.b.update();      // now that the rows are on the screen, they can say who is coming
  }
  update() { if (this.id) this.b.update(); }
  private count(id: ListId, f: string): number { const s = this.app.sim().state; return id === 'animals' ? s.animals.filter(ANIMALS.find(x => x.id === f)!.on).length : id === 'guests' ? s.guests.filter(GUESTS.find(x => x.id === f)!.on).reduce((n, g) => n + people(g), 0) : id === 'staff' ? s.staff.filter(STAFF.find(x => x.id === f)!.on).length : 0; }
  private row(b: Binds, ref: () => Ref, pic: HTMLElement, name: () => string, note: () => string, ...end: (HTMLElement | null)[]): HTMLElement {
    const x = refLink(this.app, ref, [h('span', { class: 'row-pic' }, pic), h('span', { class: 'row-t' }, b.text(h('b'), name), b.text(h('small'), note)), ...end], 'row'); b.attr(x, 'aria-current', () => { const s = this.app.selected(), r = ref(); return s?.type === r.type && s.id === r.id ? 'true' : null; }); return x;
  }

  private matches(...values: (string | undefined)[]) {
    return !this.query || values.some(value => value?.toLowerCase().includes(this.query));
  }

  private browse<T>(b: Binds, all: () => T[], key: (v: T) => string | number, row: (get: () => T, binds: Binds) => HTMLElement, empty: string) {
    let total = 0;
    const list = b.list(h('div', { class: 'rows' }), () => {
      const found = all(); total = found.length;
      return found.slice(0, this.limit);
    }, key, row);
    const more = btn(b.text(h('span'), () => 'Show ' + num(Math.min(PAGE, Math.max(0, total - this.limit))) + ' more'), () => {
      const first = this.limit;
      this.limit += PAGE; b.update();
      if (list.children[first] instanceof HTMLElement) (list.children[first] as HTMLElement).focus({ preventScroll: true });
    }, { cls: 'roster-more' });
    const none = b.text(h('p', { class: 'empty' }), () => this.query ? 'No matches in this list.' : empty);
    return [list, b.show(more, () => total > this.limit), b.show(none, () => !total)];
  }

  private careButton() {
    return btn('Care rounds', () => this.app.manageCare(), { icon: 'heart', kind: 'main', cls: 'gm-open' });
  }
  private animals(b: Binds) {
    const { app } = this, S = () => app.sim().state, f = ANIMALS.find(x => x.id === this.by.animals)!, all = () => S().animals.filter(a => f.on(a) && (!this.query || this.matches(a.name, speciesName(a.species), speciesName(a.species, 2), app.sim().d.byId.exhibit(a.exhibit)?.name))).sort((x, y) => x.happiness - y.happiness);
    const why = (a: Animal) => a.escaped ? 'Out of the exhibit!' : a.sick ? `Sick: ${lower(a.sick)}` : a.hunger < HUNGRY ? 'Hungry' : a.happiness >= 70 ? speciesName(a.species) : adviceFor(app.sim(), a)[0]?.text ?? speciesName(a.species);
    const manage = btn('Manage animals', () => app.manageAnimals(f.id === 'all' ? undefined : f.id === 'angry' ? 'unhappy' : f.id as NeedId), { icon: 'paw', kind: 'main', cls: 'gm-open' });
    return [manage, this.careButton(), this.browse(b, all, a => a.id, (g, bb) => this.row(bb, () => ({ type: 'animal', id: g().id }), bb.swap(h('span',{class:'row-p'}),()=>residentSitter(app.sim(),g()),()=>app.portrait('species',residentSitter(app.sim(),g()))), () => g().name, () => this.query ? speciesName(g().species) : why(g()), moodOf(bb, () => g().happiness)), f.id === 'all' ? 'No animals yet. Press Adopt to bring in the first ones.' : 'None right now. Good job!')];
  }
  private guests(b: Binds) {
    const { app } = this, S = () => app.sim().state, f = GUESTS.find(x => x.id === this.by.guests)!, all = () => S().guests.filter(g => f.on(g) && (!this.query||this.matches(g.name,g.thought,guestSignal(g,S().tick)))).sort((x, y) => x.mood - y.mood);
    const remedies: Record<string, string[]> = {
      hungry: ['snack_kiosk', 'orchard_cart', 'picnic_table', 'steppe_kitchen', 'cedar_terrace', 'valley_market', 'rainforest_cafe'], thirsty: ['refill_station', 'lemonade', 'soda_fountain', 'drinking_fountain', 'spring_washrooms'],
      restroom: ['restroom', 'family_room', 'trail_lodge', 'spring_washrooms'], tired: ['bench', 'quiet_garden', 'orchid_court', 'forest_table', 'gazebo', 'picnic_table'],

    };
    const choices = (remedies[f.id] ?? []).map(id => itemOf('u:' + id)!).filter(it => !lockReason(app.sim(), it));
    const help = choices.length ? h('div', { class: 'guest-help' }, h('b', null, 'Build nearby'),
      choices.map(i => h('button', { title: i.name, 'aria-label': 'Build ' + i.name, onclick: () => app.dock(i.cat, i.key) },
        app.portrait('building', i.key.slice(2)), h('span', null, i.name)))) : null;
    const count = b.text(h('small'), () => `${S().guests.filter(g => stampCount(g) >= PASSPORT_REWARD).length} of ${S().guests.length} groups earned an explorer badge`);
    const explorer = h('div', { class: 'guest-count' }, icon('trophy'), h('div',null,count,b.text(h('small',{class:'gm-size'}),()=>num(inGrounds(S()))+' people on site. On busy days, one group can represent several families.')));
    const service={hungry:'hunger',thirsty:'thirst',restroom:'bladder',tired:'energy'} as const;
    const need=service[f.id as keyof typeof service],manage=btn('Manage guests',()=>app.manageGuests(need&&'map',need),{icon:'map',kind:'main',cls:'gm-open'});
    const office=btn('Park office',()=>app.manageGuests('office'),{icon:'chart',title:'Attendance and staff workload (Shift + P)'});
    const mood=btn('Guest mood',()=>app.manageGuests('mood'),{icon:'heart',kind:f.id==='angry'?'main':undefined});
    return [h('div',{class:'po-open'},manage,office),mood, f.id === 'all' ? explorer : help, this.browse(b, all, g => g.id, (g, bb) => this.row(bb, () => ({ type: 'guest', id: g().id }), bb.swap(h('span', { class: 'row-p row-f' }), () => String(guestFace(g())), () => face(guestFace(g()))), () => g().name+((g().visit?.parties??1)>1?' · '+people(g())+' guests':''), () => guestSignal(g(),S().tick)||g().thought||'Enjoying the day', gauge(bb, () => g().mood, 'row-g')), f.id === 'all' ? 'Nobody is here yet. Guests come once there is something to see.' : 'Nobody right now. Good job!')];
  }
  private exhibits(b: Binds) {
    const { app } = this, sim = app.sim(), by = this.by.exhibits!, free = !!sim.state.freeBuild, low = this.low.has(by);
    const checks = CHECKS.filter(c => !free || c.id !== 'cost'), on = checks.filter(c => this.checks.has(c.id)).map(c => c.id);
    // Reuse the same groups for sorting, search, arrivals and visible rows.
    let herds: Map<number, Animal[]>;
    const empty: Animal[] = [], liveIn = (e: Exhibit) => herds.get(e.id) ?? empty;
    const moods = new Map<number, number>();
    b.add(() => { herds = residentsByExhibit(sim.state.animals); moods.clear(); });
    const joy = (e: Exhibit) => {
      if (!moods.has(e.id)) moods.set(e.id, meanOf(liveIn(e), a => a.happiness));
      return moods.get(e.id)!;
    };
    const got = (e: Exhibit) => e.donations + e.donationsLast, worth = (e: Exhibit) => by === 'money' ? got(e) : by === 'happy' ? (liveIn(e).length ? joy(e) : -1) : (e.stars ?? 0) * 1e6 + e.viewers + e.viewersLast;
    // An exhibit that is not ready for its animals says so here, and its row opens the list of what it still needs.
    const ready = (e: Exhibit) => readyFor(sim, e.id, liveIn(e).length), left = (e: Exhibit) => ready(e)?.left ?? 0;
    const todo = (e: Exhibit) => { const r = ready(e), n = r?.left ?? 0; return n ? `To do: ${r!.rows.find(x => !x.done)!.ask}${n > 1 ? ` and ${count(n - 1)} more ${n === 2 ? 'thing' : 'things'}` : ''}` : ''; };
    // Going over all of them takes longer than one row, so the answer holds for a second.
    let read = -Infinity, open = new Set<number>();
    const needsWork = (e: Exhibit) => { const t = performance.now(); if (t - read >= 1000) { read = t; open = new Set(sim.state.exhibits.filter(left).map(x => x.id)); } return open.has(e.id); };
    // One that was closed in only this month has no last month to speak of.
    const old = (e: Exhibit) => (e.built ?? 0) < sim.state.tick - sim.state.tick % TICKS_PER_MONTH, net = (e: Exhibit) => e.donationsLast - (e.spentLast ?? 0);
    const CHECK: Record<CheckId, (e: Exhibit) => boolean> = { work: needsWork, quiet: e => old(e) && !e.viewersLast, cost: e => net(e) < 0 };
    const order = (x: Exhibit, y: Exhibit) => { const a = worth(x), b = worth(y); return low && a >= 0 && b >= 0 ? a - b : b - a; };      // an empty exhibit has no happiness, and comes last either way
    const who = (e: Exhibit) => {
      const live=[...new Set(liveIn(e).map(a=>a.species))],pending=awaiting(sim,e,liveIn(e));
      const base=live.length?cap(join(live.slice(0,3).map(s=>spoken(s)[1]))):'';
      const next=pending.length?'Planned for '+join(pending.map(id=>spoken(id)[1])):'';
      return [base,next].filter(Boolean).join('. ')||'Empty';
    };
    const matches=(e:Exhibit)=>!this.query||this.matches(e.name)||
      plannedSpecies(e).some(id=>this.matches(speciesName(id),speciesName(id,2)))||
      liveIn(e).some(a=>this.matches(a.name,speciesName(a.species),speciesName(a.species,2)));
    const shown=(e:Exhibit)=>matches(e)&&on.every(id=>CHECK[id](e));
    const waiting=()=>sim.state.exhibits.filter(e=>shown(e)&&awaiting(sim,e,liveIn(e)).length);
    const review=btn(b.text(h('span'),()=>`Review arrivals · ${num(waiting().length)}`),()=>{
      const ids=waiting().map(e=>e.id);
      if(ids.length)app.arrivals(ids[0],ids,true);
    },{icon:'paw',cls:'roster-arrivals',title:'Review planned animals for the exhibits in this list'});
    const portrait=(e:Exhibit)=>{
      const a=liveIn(e)[0];
      return a?residentSitter(sim,a):plannedSpecies(e)[0];
    };
    const flip = <T>(set: Set<T>, v: T, name: string) => { const x = h('button', { class: 'chip-f', 'aria-pressed': String(set.has(v)), onclick: () => { app.sfx('click'); if (!set.delete(v)) set.add(v); this.open('exhibits'); } }, name); return x; };
    return [h('div', { class: 'filters', role: 'group', 'aria-label': 'Narrow the list' }, flip(this.low, by, 'Lowest first'), checks.map(c => flip(this.checks, c.id, c.name))), on.includes('cost') && h('p', { class: 'note' }, NET_NOTE),
      this.careButton(),b.show(review,()=>waiting().length>0),this.browse(b, () => sim.state.exhibits.filter(shown).sort(order), e => e.id, (g, bb) => {
      const pic=bb.swap(h('span',{class:'row-p'}),()=>portrait(g())??'',()=>{
        const id=portrait(g());
        return id?app.portrait('species',id):icon(g().tank?'wave':'yard','pic-ic');
      });
      const x = this.row(bb, () => ({ type: 'exhibit', id: g().id }), pic, () => g().name, () => who(g()), by === 'money' ? h('span', { class: 'row-e', title: 'Donations this month and last month together. The list is in this order.' }, bb.text(h('b'), () => cash(got(g()))), h('small', null, 'two months')) : by === 'happy' ? bb.show(moodOf(bb, () => joy(g())), () => liveIn(g()).length > 0) : g().stars != null ? stars(bb, () => g().stars ?? 0) : h('span', { class: 'row-e' }, bb.text(h('b'), () => num(g().viewers)), h('small', null, 'guests this month')));
      x.classList.add('row-wide'); x.children[1].append(bb.show(bb.text(h('small', { class: 'row-todo' }), () => todo(g())), () => left(g()) > 0));
      if (!free) { const money = bb.text(h('b'), () => delta(net(g()))); x.append(bb.show(h('small', { class: 'row-net', title: NET_NOTE }, h('span', null, 'Donations less running cost last month'), bb.cls(money, 'minus', () => net(g()) < 0)), () => old(g()))); }
      x.addEventListener('click', () => { if (left(g())) app.select({ type: 'exhibit', id: g().id }, 'good'); }); return x;
    }, on.length ? 'No exhibits like that right now.' : 'No exhibits yet. Press Build and draw a fence that goes all the way around.')];
  }
  private staff(b: Binds) {
    const { app } = this, sim = app.sim(), f = STAFF.find(x => x.id === this.by.staff)!, at = (p: Staff) => { const l = p.assigned.map(id => sim.d.byId.exhibit(id)?.name).filter((x): x is string => !!x); return l.length ? join(l.slice(0, 2)) : taskWord(p); };
    // One team at a time: how much of last month it spent on calls, before anybody is hired or let go.
    const team = (workRoles as readonly string[]).includes(f.id) ? f.id as WorkRole : undefined;
    const load = team && b.show(b.text(h('p', { class: 'sc-load' }), () => { const t = teamLoad(sim.state, team); return t ? teamLoadSays(t) : ''; }), () => !!teamLoad(sim.state, team));
    if (load && team) for (const k of ['light', 'stretched'] as const) b.cls(load, k, () => teamLoad(sim.state, team)?.load === k);
    return [this.careButton(), load, this.browse(b, () => sim.state.staff.filter(p => f.on(p) && (!this.query || this.matches(p.name, ROLE[p.role].name, at(p), ...p.assigned.map(id => sim.d.byId.exhibit(id)?.name)))), p => p.id, (g, bb) => this.row(bb, () => ({ type: 'staff', id: g().id }), app.portrait('staff', g().role), () => g().name, () => `${ROLE[g().role].name}. ${at(g())}`, bb.text(h('span', { class: 'row-e' }), () => money(g().wage))), f.id === 'all' ? 'Nobody works here yet.' : 'Nobody here.'), h('div', { class: 'list-foot' }, b.text(h('span'), () => `Wages: ${money(sim.state.staff.reduce((n, p) => n + p.wage, 0))} a month`), btn('Hire', () => app.dock('staff'), { icon: 'person' }))];
  }

  /* ---- problems ---- */
  private problems(b: Binds) {
    const { app } = this, { watch } = app, sim = app.sim();
    const shown = (x: HTMLElement) => { const r = x.getBoundingClientRect(), all = this.body.getBoundingClientRect(); return r.height > 0 && r.bottom > all.top && r.top < all.bottom; };
    const pic = (p: Problem) => p.species ? app.portrait('species', p.species) : p.cause === 'cut' ? app.portrait('building', sim.d.byId.building(p.job.id)?.def ?? '') : icon('wall', 'pic-ic');
    return [this.browse(b, () => watch.now(), p => p.key, (g, bb) => {
      let say = ''; const x = h('button', { class: 'row row-problem', onclick: () => watch.visit(g()) });
      x.append(h('span', { class: 'row-pic' }, bb.swap(h('span', { class: 'row-p' }), () => g().species ?? '', () => pic(g()))),
        h('span', { class: 'row-t' }, bb.text(h('b'), () => g().text), bb.text(h('small'), () => say = watch.help(g(), () => shown(x)) ?? say)), bb.text(h('span', { class: 'row-e' }), () => g().urgent ? 'Urgent' : 'Soon'));
      bb.cls(x, 'urgent', () => g().urgent); bb.attr(x, 'aria-current', () => watch.current() === g().key ? 'true' : null); return x;
    }, 'Nothing needs you right now. Good job!'), h('div', { class: 'list-foot' }, h('span', null, 'Cleaning and space are in Care rounds.'), btn('Care rounds', () => app.manageCare(), { icon: 'heart' }))];
  }

  /* ---- goals ---- */
  private goals(b: Binds) {
    const { app } = this, S = () => app.sim().state;
    return b.swap(h('div', { class: 'goals' }), () => goalsKey(app.sim()), bb => {
      const s = app.sim(), c = s.scenario; if (S().sandbox || !c.goals.length) return h('p', { class: 'empty' }, 'This is freeform play. There are no goals: build any zoo you like.');
      const left = () => { const d = c.deadlineMonths; return d == null ? 'Take all the time you need.' : `${months(Math.max(0, d - api.calendar(app.sim()).monthsElapsed))} left.`; };
      return [h('div', { class: 'goals-top' }, h('b', null, c.name), bb.text(h('span'), left)), h('ol', null, c.goals.map((g, i) => {
        // Only a goal to have animals counts heads. For the others `count` is how many it takes before the average means anything.
        const aim = g.kind === 'have_species' ? g.count ?? g.target : g.target;
        const p = () => api.goalProgress(app.sim(), g);
        const staged=!!c.design?.staged, locked=()=>staged && i>0 && !S().goalsDone[i-1];
        const done = () => !!S().goalsDone[i] || (!staged && p().done), share = () => { const v = p(); return v.done ? 100 : g.kind === 'no_loan' ? (S().loanLimit ? 100 - (S().loan / Math.max(1, c.loan || S().loanLimit)) * 100 : 0) : (v.value / Math.max(1, aim)) * 100; };
        const row=h('div',{class:'goal-row'},
          h('span',{class:'gauge'},bb.css(h('i',{class:'m-good'}),'width',()=>Math.max(0,Math.min(100,Math.round(share())))+'%')),
          bb.text(h('em'),()=>g.kind==='no_loan'?(S().loan>0?money(S().loan)+' owed':'Paid off'):
            goalText(g,p().value)+' of '+goalText(g,aim)));
        const tip=()=>locked()?'Opens after stage '+i:
          staged && !done() && p().done?'Ready for the daily check':stillToHold(p(),g.target);
        const help=c.design&&goalLink(app,g,bb);
        const li=h('li',null,h('span',{class:'goal-box'},icon('check'),staged&&icon('lock')),
          h('div',null,h('b',null,g.label),bb.show(row,()=>!locked()),
            bb.show(bb.text(h('small'),tip),()=>!!tip()),
            help&&bb.show(help,()=>!done()&&!locked())));
        bb.cls(li,'done',done);
        bb.cls(li,'upcoming',locked);
        bb.cls(li,'current-stage',()=>staged&&!locked()&&!done());
        return li;
      })), h('p', { class: 'note' }, c.brief)];
    });
  }

  /* ---- messages ---- */
  private messages(b: Binds) {
    const { app } = this, s = app.sim().state, f = MESSAGES.find(x => x.id === this.by.messages)!, when = (m: Message) => { const now = Math.floor(s.tick / TICKS_PER_MONTH), at = Math.floor(m.tick / TICKS_PER_MONTH); return dayDate(s, m.tick, now - at < 6); };
    type Entry = { key: string; tick: number; m?: Message; l?: Letter };
    const all = (): Entry[] => { const news = s.messages.filter(m => !POST_LINE.test(m.text) && f.on(m)).slice(-80).map(m => ({ key: 'm' + m.id, tick: m.tick, m })); if (f.id !== 'all') return news.reverse(); const old = (s.letters ?? []).filter(l => l.state !== 'open' && l.state !== 'taken'), open = (s.letters ?? []).filter(l => l.state === 'open' || l.state === 'taken'); return [...open.map(l => ({ key: 'l' + l.id, tick: Infinity, l })), ...[...old.slice(-8).map(l => ({ key: 'l' + l.id, tick: l.sent, l })), ...news].sort((x, y) => y.tick - x.tick)]; };
    const now = () => app.watch.now().length, live = btn(b.text(h('span'), () => `${cap(count(now()))} ${now() === 1 ? 'thing needs' : 'things need'} a look now`), () => app.list('problems'), { icon: 'alert', cls: 'gm-open' });
    return [f.id === 'bad' && b.show(live, () => now() > 0), b.list(h('div', { class: 'log' }), all, e => e.key, (g, bb) => { const { m, l } = g(); if (l) return offerCard(app, () => g().l!, bb);
      const kids = [icon(m!.tone === 'good' ? 'star' : m!.tone === 'bad' ? 'alert' : 'chat'), h('span', null, m!.text), h('small', null, when(m!))], cls = `msg t-${m!.tone}`; return m!.desk ? h('button', { class: `ref ${cls}`, onclick: () => app.manageAnimals('all', 0, 'sizes') }, kids) : m!.need ? h('button', { class: `ref ${cls}`, onclick: () => app.list('guests', NEED_FILTER[m!.need!]) }, kids) : m!.ref ? refLink(app, () => m!.ref!, kids, cls) : m!.at ? h('button', { class: `ref ${cls}`, onclick: () => app.go(m!.at!.x, m!.at!.y) }, kids) : h('div', { class: cls }, kids); }, f.id === 'bad' ? 'No bad news. Good job!' : f.id === 'good' ? 'No good news yet.' : 'No messages yet. News about your zoo shows up here.')];
  }
}
const moodOf = (b: Binds, get: () => number) => { const spot = h('span', { class: 'row-m' }), bar = gauge(b, get); let was = 9; b.add(() => { const f = faceFor(get()); if (f !== was) { was = f; spot.replaceChildren(face(f), bar); } }); b.attr(spot, 'title', () => `Happiness ${num(get())} out of 100`); return spot; };
