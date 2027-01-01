import { glasshouseBonus } from '../sim/garden-visits.ts';
import { isWatch } from '../core/watch.ts';
import { watchPanel } from './watch-panel.ts';
import { terracePanel } from './terrace.ts';
import { desks,serviceCapacity,queueLimit } from '../sim/guest-report.ts';
import { careNeeds } from '../sim/care-plan.ts';
import { FILTER_REACH } from '../sim/exhibits.ts';
import { exhibitRoom } from '../sim/suitability.ts';
import { frontAccess } from '../sim/paths.ts';
import { aviaryReport } from '../sim/aviary.ts';
import { fixture } from '../sim/furnish.ts';
import { showPanel } from './marine-show.ts';
import { prehistoricSite, published } from '../sim/paleontology.ts';
import { divingAt, diveIssue } from '../sim/diving.ts';
import { homeSpecies } from '../sim/coastal.ts';
// The panel on the right: whatever the player last clicked, in tabs.
import { linkedTo } from '../sim/district.ts';
import { paintable } from '../content/paints.ts';
import { canDesign } from '../content/architecture.ts';
import { h, Binds, editable, segmented, type Child } from './dom.ts';
import { guestFace as moodFace } from '../sim/guest-comfort.ts';
import { guestSignal } from './guest-signals.ts';
import { face, faceFor, icon } from './icons.ts';
import { api } from './simapi.ts';
import { adviceFor, adviceIn, adviceOf, btn, carers, careProgress, mealsLeft, catOf, planFor, planOf, readyFor, exhibitSize, frontOpen, gauge, guestFace, headcount, iconBtn, meter, refLink, row, section, speciesName, stars, stepper, tabs, type Advice } from './parts.ts';
import type { App, Category } from './app.ts';
import type { Animal, Exhibit, GuestGroup, PropId, Ref } from '../core/types.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { BARRIERS, BUILDINGS, PROPS, SPECIES, TERRAIN, BARRIER_IDS, BUILDING_IDS } from '../content/index.ts';
import { outline } from './geom.ts';
import { meanOf } from './hud.ts';
import { RATIONS, rationFor } from '../content/rations.ts';
import { plannedNumber } from '../sim/adoption.ts';
import { habitWord } from '../sim/animal-habits.ts';
import { ROLE, dayDate, actWord, doing, cap, cash, groupState, guestCount, inline, join, lower, money, num, plural, price, roleWord, skillWord, taskWord } from './text.ts';
import { familyPanel } from './animal-family.ts';
import { buildingFacts, itemOf, tabName, type Pic } from './catalogue.ts';
import { feedingPanel } from './talks.ts';
import { animalPlay, itemPlay } from './enrichment.ts';
import { residentSitter } from './animal-study.ts';
import { colorIndex, coatOfAnimal } from '../core/animal-colors.ts';
import { comments } from './comments.ts';
import { buildingColors, dressed, fenceColor, signPanel, tankLighting, waterDepth } from './paint-shop.ts';
import { trophyPanel } from './trophies.ts';
import { habitatChart } from './habitat-chart.ts';
import { passport } from './passport.ts';
import { daySoFar } from './guest-day.ts';
import { viewLine } from '../sim/views.ts';
import { hatches, spoken, youngWord } from '../sim/animal-names.ts';
import { nestingOf } from '../core/nests.ts';
import { motherOf, nestBox, nestHolds } from '../sim/nests.ts';
import { ACT_ON } from '../sim/guest-memory.ts';
import { wasteIn } from '../sim/waste.ts';
import { helpFor, helpSays, mendBelow, type Need } from '../sim/staff-jobs.ts';
import { VIEW_SAYS, type ReadyRow } from '../sim/readiness.ts';
import { count } from '../sim/suitability.ts';
import { layout, type Finding } from '../sim/layout.ts';
import { springWarning } from '../sim/spring-access.ts';

function since(now: number, tick?: number) {
  if (tick == null) return 'No record yet';
  const days = Math.max(0, Math.floor((now - tick) / TICKS_PER_DAY));
  return days ? plural(days, 'day') + ' ago' : 'Today';
}
const CARRY: Record<GuestGroup['carry'], string> = { none: 'Nothing', balloon: 'A balloon', food: 'A snack', souvenir: 'A souvenir' };

const HUNGRY = 15;                                           // fed this little, food comes before every other complaint
/** A picture for each tab that has a cure. Fences get a plain sign and no picture: the one fence a picture could show may be the one that failed. */
const CURE: Partial<Record<Category, Pic>> = { ground: { kind: 'terrain', id: 'savanna' }, plants: { kind: 'prop', id: 'acacia' }, rocks: { kind: 'prop', id: 'boulder' }, shelters: { kind: 'building', id: 'lean_to' }, toys: { kind: 'building', id: 'climbing_frame' }, animals: { kind: 'species', id: 'lion' }, ocean: { kind: 'species', id: 'dolphin' } };
type TabDef = { id: string; name: Child; make: (b: Binds) => Child };

import { staffTrip } from './care-trip.ts';
import { LiveCards } from './live-cards.ts';
export class Inspector {
  el: HTMLElement; private b = new Binds(); private ref: Ref | null = null; private tab = '';
  readonly cards:LiveCards;
  constructor(private app: App) { this.cards=new LiveCards(app);this.el = h('aside', { class: 'inspect wood', hidden: true, tabindex: '-1', 'aria-label': 'Details' }); }
  current() { return this.ref; }
  remember(){
    const ref=this.ref,tab=this.tab,tall=this.el.classList.contains('tall');
    const scroll=[...this.el.querySelectorAll<HTMLElement>('.tab-body')].map(x=>x.scrollTop);
    return ()=>{
      this.app.select(ref&&this.alive(ref)?ref:null,tab);
      this.el.classList.toggle('tall',tall);
      this.el.querySelectorAll<HTMLElement>('.tab-body').forEach((x,i)=>{x.scrollTop=scroll[i]??0;});
    };
  }
  open(ref: Ref | null, tab?: string) {
    const same = !!ref && this.ref?.type === ref.type; this.ref = ref; this.tab = tab ?? (same ? this.tab : ''); this.el.hidden = !ref; this.app.root.classList.toggle('has-inspect', !!ref); this.b = new Binds(); this.el.replaceChildren(); if (!same) this.el.classList.remove('tall'); if (!ref) return;
    const body = ref.type === 'animal' ? this.animal(ref.id) : ref.type === 'exhibit' ? this.exhibit(ref.id) : ref.type === 'building' ? this.building(ref.id) : ref.type === 'guest' ? this.guest(ref.id) : this.staff(ref.id);
    if (!body) { this.app.select(null); return; } this.el.append(...body); this.el.dataset.kind = ref.type;
  }
  update() { this.cards.update();if (!this.ref) return; if (!this.alive(this.ref)) { this.app.select(null); return; } this.b.update(); }
  private alive(r: Ref) { const d = this.app.sim().d.byId; return !!(r.type === 'animal' ? d.animal(r.id) : r.type === 'exhibit' ? d.exhibit(r.id) : r.type === 'building' ? d.building(r.id) : r.type === 'guest' ? d.group(r.id) : d.staff(r.id)); }

  /** The sign on top: a picture, the name, and one line under it. Clicking the name lets the player type another. */
  private head(pic: HTMLElement, name: string | (() => string), sub: () => string, rename?: (v: string) => void): HTMLElement {
    const { b, app } = this, n = typeof name === 'string' ? h('h2', { class: 'sign' }, name) : rename ? editable(b, 'Click to rename', name, rename, 'sign') : b.text(h('h2', { class: 'sign' }), name);
    return h('header', { class: 'head in-head' }, h('span', { class: 'in-pic' }, pic), h('div', { class: 'in-name' }, n, b.text(h('p'), sub)), this.cards.pin(this.ref,b),iconBtn('up', 'Show more', () => { this.el.classList.toggle('tall'); }, 'head-b in-grow'), iconBtn('close', 'Close', () => { app.sfx('close'); app.select(null); }, 'head-b'));
  }
  private tabbed(label: string, defs: TabDef[]) { if (!defs.some(d => d.id === this.tab)) this.tab = defs[0].id; return tabs(this.b, label, defs, () => this.tab, id => { this.turn(id); this.app.sfx('click'); }); }
  /** Ground lit up by the page being left goes dark: nothing on the next one says what it was. */
  private turn(tab: string) { this.tab = tab; this.app.tools.mark([]); }
  private foot(...kids: Child[]) { return h('footer', { class: 'in-foot' }, ...kids); }
  private act(id: Parameters<typeof icon>[0], label: string, title: string, f: () => void) { return h('button', { class: 'act', title, onclick: () => { this.app.sfx('click'); f(); } }, icon(id), h('span', null, label)); }
  private followBtn(r: Ref) { const { app } = this, on = () => app.following()?.type === r.type && app.following()?.id === r.id, x = this.act('crosshair', 'Follow', 'Keep the view on them', () => { app.follow(on() ? null : r); this.b.update(); }); this.b.attr(x, 'aria-pressed', () => String(on())); return x; }
  private liftBtn(r: Ref) { return this.act('hand', 'Pick up', 'Pick up and put down somewhere else. Double-click does the same', () => this.app.tools.lift(r)); }

  /** What the zookeeper would do, each with a way straight to the tab that has the cure. */
  private advice(b: Binds, get: () => Advice[], none: string, staff?: () => void) {
    return b.swap(h('div', { class: 'advice' }), () => get().map(a => a.text).join('|'), () => { const l = get(); return l.length ? l.slice(0, 6).map(a => this.tip(a, staff)) : h('p', { class: 'allgood' }, face(1), h('span', null, none)); });
  }
  /** One sentence and its cure: a shelf of the catalog, or the exhibit's own Staff tab when somebody has to be assigned. */
  private tip(a: Advice, staff?: () => void) {
    return h('div', { class: 'tip-row' }, h('p', null, a.text), a.cat ? this.cure(a.cat, a.item) : a.assign && staff ? h('button', { class: 'cure', title: 'Choose staff for this exhibit', 'aria-label': 'Choose staff for this exhibit', onclick: () => { this.app.sfx('open'); staff(); } }, icon('person')) : null);
  }
  private cure(c: Category, item?: string) {
    const { app } = this, it = item ? itemOf(item) : undefined, shown = it && !('icon' in it.pic) ? it.pic : CURE[c] ?? null;
    return h('button', { class: 'cure', title: `Open ${tabName(c)}`, 'aria-label': `Open ${tabName(c)}`, onclick: () => { app.sfx('open'); app.dock(c, item, !item && c !== 'height'); } }, shown ? app.portrait(shown.kind, shown.id) : icon(c === 'height' ? 'raise' : c === 'barriers' ? 'wall' : c === 'paths' ? 'path' : c === 'staff' ? 'person' : 'paw'));
  }
  private says(b: Binds, get: () => string) { return h('p', { class: 'says' }, h('b', null, 'Your zookeeper says: '), b.text(h('span'), get)); }

  /* ---------------------------------------------------------------- animal */
  private animal(id: number): HTMLElement[] | null {
    const { app, b } = this, sim = app.sim(), A = () => sim.d.byId.animal(id)!, a = A(); if (!a) return null; const sp = SPECIES[a.species], me: Ref = { type: 'animal', id }, home = () => sim.d.byId.exhibit(A().exhibit);
    const age = () => { const y = api.ageYears(sim, A()); return y < 1 ? `${plural(Math.max(1, Math.round(y * 12)), 'month')} old` : `${plural(Math.floor(y), 'year')} old`; };
    const picture=b.swap(h('button',{class:'resident-preview',title:'Preview animal','aria-label':'Preview animal',
      onclick:()=>app.study(a.species,{color:colorIndex(A()),sex:a.sex,young:!api.isAdult(sim,A())})}),
      ()=>residentSitter(sim,A()),()=>app.portrait('species',residentSitter(sim,A())));
    const head = this.head(picture, () => A().name, () => `${sp.name}, ${A().sex === 'm' ? 'male' : 'female'}`, name => app.run({ type: 'rename', ref: me, name }));
    head.querySelector('.in-name')!.append(h('div', { class:'pet-buttons' },
      btn('Name animal', () => app.nameAnimals([id]), { icon:'pencil', cls:'rename-pet' }),
      btn('Close-up', () => app.closeUp(id), { icon:'camera', cls:'rename-pet visit-animal', title:'Open the wildlife camera' })));
    /** The trouble, and who is seeing to it as the staff stand right now: nobody hired, nobody assigned here, busy, coming or at work. */
    const amiss = () => A().escaped || !!A().sick || A().hunger < HUNGRY, need = (): Need => A().escaped ? 'capture' : A().sick ? 'heal' : 'feed', help = () => helpFor(sim, need(), need() === 'feed' ? A().exhibit : id), toStaff = () => app.select({ type: 'exhibit', id: A().exhibit }, 'care');
    const trouble = () => { if (!amiss()) return ''; const what = A().escaped ? `${A().name} got out!` : A().sick ? `${A().name} is sick: ${lower(A().sick!)}.` : `${A().name} is very hungry!`, say = helpSays(sim, need(), need() === 'feed' ? A().exhibit : id, a.sex === 'm' ? 'him' : 'her', help(), true); return say ? `${what} ${say}` : what; };
    const alarm = b.show(h('div', { class: 'alarm' }, icon('alert'), b.text(h('span'), trouble), under(b, trouble, b.swap(h('div'), () => amiss() ? `${need()} ${help().state} ${help().role}` : '', () => { if (!amiss()) return null; const { state, role } = help(); return state === 'none' ? btn(`Hire a ${lower(ROLE[role].name)}`, () => app.dock('staff', `h:${role}`), { icon: 'person' }) : state === 'unassigned' ? btn('Assign', toStaff, { icon: 'person' }) : null; }))), amiss);
    const tips = () => adviceFor(sim, A()), first = () => tips()[0]?.text ?? (A().happiness >= 70 ? `${A().name} is happy here.` : '');
    // Eggs: on the way, then in a nest that can be looked at. The panel of a father who sits on them says so too.
    const mother = () => motherOf(sim, A()), nest = () => { const m = mother(); return m && nestHolds(sim, m) ? m.nest : undefined; };
    const clutch = () => { const m = mother(); if (!m) return ''; const d = Math.ceil((m.pregnant - sim.state.tick) / TICKS_PER_DAY), at = nest() ? 'Eggs in a nest' : 'Eggs on the way'; return d <= 1 ? `${at}, hatching any day now!` : nest() ? `${at}, about ${plural(d, 'day')} left` : `${at}, hatching in about ${plural(d, 'day')}`; };
    const showNest = () => { const n = nest(); if (!n) return; const w = sim.state.world.w; app.sfx('click'); this.el.classList.remove('tall'); app.go(n.tile % w + 0.5, Math.floor(n.tile / w) + 0.5, Math.min(app.game.view.center().zoom, 7.5)); };
    /** What to build for a mother that nests in a hole or a burrow, where there is none. */
    const homeless = () => { const m = A(), n = nestingOf(m.species); return m.pregnant && !m.nest && home() && (n?.place === 'hollow' || n?.place === 'burrow') && !sim.state.buildings.some(q => nestBox(sp, q.def) && sim.d.exhibitAt[q.y * sim.state.world.w + q.x] === m.exhibit) ? BUILDING_IDS.find(q => nestBox(sp, q)) : undefined; };
    const status = (bb: Binds) => [h('div', { class: 'meters' }, meter(bb, 'Happiness', () => A().happiness), meter(bb, 'Fed', () => A().hunger), meter(bb, 'Health', () => A().health), meter(bb, 'Recent fit', () => A().suitability)),
      bb.show(bb.text(h('small',{class:'pg-note'}),()=>{
        const now=api.suitability(sim,A()).score;
        return 'Habitat now '+Math.round(now)+'% · Recent fit adjusts daily. Happiness also depends on care and comfort.';
      }),()=>!!A().exhibit),
      bb.show(btn('Trace care',()=>app.manageCare(A().exhibit),{icon:'map'}),()=>!!A().exhibit&&(!!A().sick||A().hunger<35)),
      this.says(bb, first), animalPlay(app,bb,A),
      h('div', { class: 'facts2' }, row(bb, 'Age', () => `${age()}${api.isAdult(sim, A()) ? '' : `, a ${youngWord(a.species)}`}`), row(bb, 'Right now', () => habitWord(sim, A()) ?? doing(A())), h('div', { class: 'kv' }, h('span', null, 'Lives in'), bb.swap(h('b'), () => home()?.name ?? '', () => home() ? refLink(app, () => ({ type: 'exhibit', id: A().exhibit }), home()!.name) : 'No exhibit')),
        coatOfAnimal(a) ? row(bb, a.species==='peafowl'?'Plumage':'Coat',()=>coatOfAnimal(A())?.name??'') : null,
        row(bb, 'Last meal', () => A().act === 'eat' ? 'Eating now' : since(sim.state.tick, A().ateAt)),
        homeSpecies(a.species,!!home()?.tank).water!=='aquatic'?row(bb,'At feeding time',()=>RATIONS[rationFor(a.species)][0]):null,
        row(bb, 'Last sleep', () => A().act === 'sleep' ? 'Asleep' : since(sim.state.tick, A().sleptAt)),
        bb.show(row(bb, 'Expecting', () => { if (hatches(a.species) && !A().damOfYoung) return clutch(); if (A().damOfYoung) return a.species==='kiwi'?'Incubating a clutch':a.species === 'seahorse' ? 'Carrying eggs in his pouch' : 'Carrying eggs under his tail'; const m = Math.ceil((A().pregnant - sim.state.tick) / TICKS_PER_MONTH); return m <= 1 ? 'A baby any day now!' : `A baby in ${plural(m, 'month')}`; }), () => !!mother()),
        bb.show(btn('Show nest', showNest, { icon: 'crosshair', cls: 'nest-go', title: 'Bring the nest to the middle of the view' }), () => !!nest())),
      bb.swap(h('div'), () => homeless() ?? '', () => { const q = homeless(); return q && this.tip({ key: 'shelter', cat: 'shelters', item: 'u:' + q, text: `${cap(spoken(a.species)[1])} lay their eggs in a ${nestingOf(a.species)!.place === 'burrow' ? 'burrow' : 'hole'}. Build a ${lower(BUILDINGS[q].name)} here and they can nest in it.` }); })];
    const needs = (bb: Binds) => [this.advice(bb, tips, `${A().name} has everything a ${spoken(a.species)[0]} could want.`, toStaff), section('How they feel', h('div', { class: 'meters' }, meter(bb, 'Rested', () => A().energy), meter(bb, 'Company', () => A().social), meter(bb, 'Fun', () => A().stimulation))), section('Habitat now', bb.list(h('div', { class: 'meters' }), () => api.suitability(sim, A()).parts, p => p.key, (g, b2) => meter(b2, g().label, () => g().score)),
      bb.text(h('small',{class:'hp-nature-text'}),()=>api.suitability(sim,A()).parts.find(q=>q.key==='enrichment')?.activities?.join(' · ')??''))];
    const family = (bb: Binds) => familyPanel(app,bb,A);
    const send = async () => { const v = api.transferValue(sim, A()), n = A().name; if (await app.ask({ title: `Send ${n} to another zoo?`, body: `Another zoo will take good care of ${a.sex === 'm' ? 'him' : 'her'} and pays you ${money(v.fee)}. ${n} will not come back.`, yes: `Send ${n}`, no: 'Keep' }) && sim.d.byId.animal(id)) app.run({ type: 'transferAnimal', id }, 'good'); };
    return [head, alarm, ...this.tabbed('Animal', [{ id: 'now', name: 'Status', make: status }, { id: 'needs', name: 'Advice', make: needs }, { id: 'habitat', name: 'Habitat', make: bb => habitatChart(app, bb, A) }, { id: 'family', name: 'Family', make: family },
      { id: 'guests', name: 'Guests', make: bb => section('What guests say', comments(app, bb, 'animal', () => A().comments, 'Guests will talk about ' + A().name + ' when they get a good view.')) }]), this.foot(this.followBtn(me), b.show(this.liftBtn(me), () => !A().escaped), this.act('paw', 'Facts', `All about ${spoken(a.species)[1]}`, () => app.book('species', a.species)), this.act('truck', 'Send away', 'Send to another zoo', () => void send()))];
  }

  /* ---------------------------------------------------------------- exhibit */
  private exhibit(id: number): HTMLElement[] | null {
    const { app, b } = this, sim = app.sim(), E = () => sim.d.byId.exhibit(id)!, e = E(); if (!e) return null; const me: Ref = { type: 'exhibit', id }, people = () => headcount(sim.d.animalsIn(id)), living = () => sim.d.animalsIn(id), job = e.tank ? 'aquarist' : 'keeper';
    const subject=()=>people()[0]?.animals[0];
    const pic=b.swap(h('span',{class:'row-p'}),()=>{
      const a=subject();
      return a?residentSitter(sim,a):'';
    },()=>{
      const a=subject();
      return a?app.portrait('species',residentSitter(sim,a)):icon(e.tank?'wave':'yard','pic-ic');
    });
    const head = this.head(pic, () => E().name, () => `${e.tank ? 'Tank' : 'Exhibit'}, ${exhibitSize(E())}`, name => app.run({ type: 'rename', ref: me, name }));
    const care = () => { const c = carers(sim, E()); return c.named.length ? join(c.named.map(s => s.name)) : c.roaming.length ? `Any ${lower(ROLE[job].name)}` : 'Nobody!'; }, uncared = () => { const c = carers(sim, E()); return !c.named.length && !c.roaming.length; };
    const leak = () => { for (const p of people()) { const r = api.holds(sim, id, p.species); if (!r.ok) return r.reason; } return ''; };
    const ready = () => readyFor(sim, id), idle = () => uncared() && carers(sim, E()).hired > 0, toStaff = () => { this.turn('care'); b.update(); };      // there are people with the job, and all of them are kept to other exhibits
    const assessConcern = () => {
      const gap = leak();
      if(gap)return {action:'wall',text:gap};
      const yard=E(),needs=careNeeds(sim,yard,living());
      const short=needs.hungry&&needs.empty?needs.low!.name+' is '+Math.round(needs.low!.hunger)+'% full. No meal available. ':
        needs.foul?'Water quality '+Math.floor(yard.waterQuality)+'% · Below 55%. ':'';
      if(uncared())return {action:idle()?'assign':'hire',
        text:short+((short&&needs.foul&&!idle())?'Hire a marine biologist to clean the tank.':
          ready()?.rows.find(r=>r.key==='carer')?.text??'')};
      if(yard.tank&&!api.filtered(sim,yard))return {action:'filter',text:short+'Build a water filter within '+FILTER_REACH+' tiles.'};
      if(short)return {action:'route',text:short+(needs.foul?'Filter in range. Check the cleaning route.':'Check the feeding route.')};
      return {action:'',text:''};
    };
    let last:ReturnType<typeof assessConcern>|undefined,stamp='';
    const concern=()=>{
      const now=sim.state.tick+'-'+sim.edits;
      if(!last||stamp!==now){last=assessConcern();stamp=now;}
      return last;
    };
    const warn=()=>concern().text;
    const alarm = b.show(h('div',{class:'alarm'},icon('alert'),b.text(h('span'),warn),
      under(b,warn,b.swap(h('div'),()=>concern().action,()=>{
        switch(concern().action){
          case 'wall': return btn('Fences',()=>app.dock('barriers',undefined,true),{icon:'wall'});
          case 'assign': return btn('Assign',toStaff,{icon:'person'});
          case 'hire': return btn('Hire',()=>app.dock('staff','h:'+job),{icon:'person'});
          case 'filter': return btn('Build one',()=>app.dock('buildings','u:filtration_plant'),{icon:'house'});
          case 'route': return btn('Care map',()=>app.manageCare(id),{icon:'map'});
          default: return h('span');
        }
      }))),()=>living().length>0&&!!concern().action);
    let fenceVersion = -1, fence: number[] = [];
    const weakest = () => {
      if (fenceVersion !== sim.d.versions.barriers) {
        fence = outline(sim.state.world, E().tiles);
        fenceVersion = sim.d.versions.barriers;
      }
      return fence.reduce((worst, edge) => Math.min(worst, sim.state.world.barrierCond[edge]), 100);
    };
    const by = (type: 'clean' | 'repair', on: (task: number) => boolean) => { const p = sim.state.staff.find(q => q.task.type === type && on(q.task.id)); return p ? `, ${p.name.split(' ')[0]} is ${p.state === 'work' ? 'on it' : 'on the way'}` : ''; };
    const careLine = (need: 'feed' | 'clean') => {
      const status = careProgress(sim, E(), need, true);
      const amount = need === 'feed' ? mealsLeft(E(), true) : Math.round(100 - E().dirt) + '%';
      return status ? amount + ' · ' + status : amount;
    };
    const heaps = () => wasteIn(sim, id).length, muck = () => `${heaps()} to clear${by('clean', task => task === id)}`;
    const worn = () => {
      weakest();
      const condition = sim.state.world.barrierCond;
      return fence.filter(edge => condition[edge] < 100 && condition[edge] < mendBelow(sim, edge)).length;
    };
    const mending = () => `${plural(worn(), 'worn section')}${by('repair', edge => fence.includes(edge))}`;
    const now = (bb: Binds) => [bb.show(h('div', { class: 'star-line' }, stars(bb, () => E().stars ?? 0), bb.text(h('span'), () => starWord(E().stars ?? 0))), () => E().stars != null && living().length > 0),
      bb.show(h('div', { class: 'care-stock' }, row(bb, 'Food', () => careLine('feed')), row(bb, e.tank?'Tank floor':'Clean', () => careLine('clean')),
        e.tank?row(bb,'Water',()=>Math.floor(E().waterQuality)+'% · '+(api.filtered(sim,E())?'Filtered':'No filter')):null), () => living().length > 0),
      bb.show(bb.text(h('small',{class:'pg-note'}),()=>{
        const size=E().tiles.length,required=exhibitRoom(sim,E(),living(),false).now;
        return 'Area · '+size+' tiles / '+required+' needed now'+(required>size?' · Short by '+(required-size):'');
      }),()=>living().length>0),
      h('div',{class:'habitat-actions'},
        btn('Grow exhibit',()=>app.resizeExhibit(id),{icon:'expand',title:'Preview growth or shift a path'}),
        btn('Link exhibits',()=>app.viewingPath(id),{icon:'path',title:'Plan a boardwalk between habitats'}),
        !e.tank&&bb.show(btn('Canopy walk',()=>app.canopy(id),{icon:'tree',title:'Build or change a raised boardwalk through this habitat'}),()=>!E().aviary||!!E().aviary?.raised),
        !e.tank&&bb.show(btn('Walk inside',()=>app.enterGallery(id),{icon:'eye',kind:'main'}),()=>!!E().aviary)),
      e.tank&&bb.show(btn('Walk underwater',()=>app.enterGallery(id),{icon:'wave',title:'Follow a swimmer from inside the gallery (Shift I)'}),()=>!!E().gallery),
      e.tank&&waterDepth(app,bb,E),
      e.tank&&tankLighting(app,bb,E),
      bb.show(btn('Trace care',()=>app.manageCare(id),{icon:'map'}),()=>living().length>0),
      bb.show(btn('Manage these animals', () => app.manageAnimals('all', id), { icon: 'paw' }), () => living().length > 0),
      bb.show(bb.text(h('small',{class:'pg-note'}),()=>{
        if(!E().aviary)return '';
        const r=aviaryReport(sim,E());
        return (E().aviary?.raised?'Canopy walk · ':'Bird walk · ')+r.here+'/'+r.capacity+' inside · '+r.summary;
      }),()=>!!E().aviary),
      h('div',{class:'ex-management'},
        bb.show(btn('Group plan',()=>app.arrivals(id),{icon:'paw',kind:'main'}),()=>!!(E().community||E().groups||E().family)),
        btn('Edit terrain',()=>app.editTerrain(id),{icon:'brush'}),
        btn('Furnish exhibit',()=>app.furnish(id),{icon:'house',title:'Add, move or exchange shelters and enrichment'}),
        btn('Plant exhibit',()=>app.plantExhibit(id),{icon:'tree',title:'Add planting around the animals and furnishings'}),
        !e.tank&&bb.show(btn('Walk-through aviary',()=>app.passage(id),{icon:'crowd',title:'Build a boardwalk through an exhibit with suitable birds'}),()=>!E().aviary?.raised),
        e.tank&&btn('Aquarium passage',()=>app.passage(id),{icon:'crowd',title:'Let guests walk under the water and through adjoining tanks'}),
        btn(e.tank?'Tank walls':'Edit fence',()=>app.editFence(id),{icon:'wall'}),
        btn('Viewing path',()=>app.viewingPath(id),{icon:'path',title:'Follow the fence and link nearby exhibits'}),
        btn('Feeding spot',()=>app.feedingSpot(id),{icon:'food'}),
        btn('Resize exhibit',()=>app.resizeExhibit(id),{icon:'expand',title:'Claim unused ground or move a shared wall'}),
        btn('Build next door',()=>app.neighbor(id),{icon:'plus',title:'Compare sites along this fence or across a viewing path'}),
        btn('Fill a gap',()=>app.neighbor(id,true),{icon:'map',title:'Draw on spare land and compare groups that fit (Shift + B)'}),
        e.tank&&bb.swap(h('div',{class:'dive-action'}),()=>{
          const diver=sim.state.staff.find(p=>divingAt(p,id));
          return diver?String(diver.id)+Boolean(diver.dive):diveIssue(sim,E())||
            (sim.state.staff.some(p=>p.role==='aquarist')?'available':'hire');
        },()=>{
          const diver=sim.state.staff.find(p=>divingAt(p,id)),issue=diveIssue(sim,E());
          if(diver)return btn(diver.dive?'Watch diver':'Find biologist',()=>{const ref={type:'staff',id:diver.id} as const;app.show(ref);app.follow(ref);},{icon:'crosshair',kind:'main'});
          if(issue)return h('small',null,issue);
          if(!sim.state.staff.some(p=>p.role==='aquarist'))return btn('Hire biologist',()=>app.dock('staff','h:aquarist'),{icon:'wave'});
          return btn('Send diver',()=>app.run({type:'dive',exhibit:id}),{icon:'wave',title:'Check the water and clean the tank on a dive.'});
        })),
      bb.show(h('div',{class:'note'},
        h('b',null,'Field notes'),bb.text(h('p'),()=>{
          const note=E().fieldNote,who=sim.state.staff.find(p=>p.task.type==='observe'&&p.task.id===id);
          if(note)return dayDate(sim.state,note.tick)+' · '+note.author+'\n'+note.name+' ('+speciesName(note.species)+') · '+actWord(note.act,note.species)+'. '+(published(sim,E())?'Guests learn more from this observation.':'Previous observation.');
          if(who)return who.name+(who.state==='walk'?' is on the way.':' is studying the animals.');
          return living().length?'A paleontologist needs a path with a clear view to observe the animals.':'Paleontologists can study this exhibit once the animals arrive.';
        }),bb.show(btn('Hire paleontologist',()=>app.dock('staff','h:paleontologist'),{icon:'bone'}),()=>!sim.state.staff.some(p=>p.role==='paleontologist'))),
        ()=>prehistoricSite(sim,E())),
      section('Who lives here', bb.list(h('div', { class: 'res' }), people, p => p.species, (g, b2) => { const mean = () => meanOf(g().animals, x => x.happiness); return h('details', { class: 'res-sp' }, h('summary', null, app.portrait('species', g().species), h('span', { class: 'res-n' }, b2.text(h('b'), () => `${g().animals.length} ${spoken(g().species)[g().animals.length === 1 ? 0 : 1]}`), gauge(b2, mean)), b2.swap(h('span', { class: 'row-m' }), () => String(faceFor(mean())), () => face(faceFor(mean())))),
        b2.list(h('div', { class: 'res-list' }), () => g().animals, x => x.id, (an, b3) => refLink(app, () => ({ type: 'animal', id: an().id }), [icon(an().sex === 'm' ? 'male' : 'female'), b3.text(h('span'), () => an().name), b3.text(h('em'), () => an().sick ? 'Sick' : an().escaped ? 'Out!' : api.isAdult(sim, an()) ? '' : 'Baby'), gauge(b3, () => an().happiness)]))); }, 'Nobody lives here yet. Adopt some animals!')),
      h('div', { class: 'two-months' }, h('span'), h('small', null, 'This month'), h('small', null, 'Last month'), h('span', null, 'Donations'), bb.text(h('b', { class: 'plus' }), () => cash(E().donations)), bb.text(h('b', { class: 'plus' }), () => cash(E().donationsLast)), E().spent != null && [h('span', null, 'Upkeep'), bb.text(h('b'), () => cash(Math.abs(E().spent ?? 0))), bb.text(h('b'), () => cash(Math.abs(E().spentLast ?? 0)))], h('span', null, 'Guests'), bb.text(h('b'), () => num(E().viewers)), bb.text(h('b'), () => num(E().viewersLast))),
      h('div', { class: 'facts2' },
        row(bb, 'Built', () => dayDate(sim.state, E().built ?? 0)),
        row(bb, ROLE[job].name, care),
        meter(bb, e.tank ? 'Weakest wall' : 'Weakest fence', weakest),
        bb.show(row(bb, 'Repairs', mending), () => worn() > 0)),
      bb.show(h('p', { class: 'note warn' }, 'Repair worn sections by drawing over them with the same fence, or hire a maintenance worker.'), () => weakest() < 40),
      h('div', { class: 'btns' }, btn('Adopt animals', () => app.dock(e.tank ? 'ocean' : people()[0] ? catOf(SPECIES[people()[0].species]) : 'animals'), { kind: 'main', icon: 'paw' }), btn('Assign staff', toStaff, { icon: 'person' })), fenceColor(app, bb, E)];
    const good = (bb: Binds) => [this.ready(bb, id, toStaff), bb.show(meter(bb, 'Recent fit', () => E().quality), () => living().length > 0), meter(bb, 'Clean', () => 100 - E().dirt), bb.show(row(bb, 'Droppings', muck), () => heaps() > 0), E().tank ? meter(bb, 'Clear water', () => E().waterQuality) : null, E().tank ? h('div', { class: 'kv' }, h('span', null, 'Water'), segmented(bb, 'Water', [{ v: 'fresh' as const, text: 'Fresh' }, { v: 'salt' as const, text: 'Salt' }], () => E().salinity, v => app.run({ type: 'setSalinity', exhibit: id, salinity: v }, 'click'))) : null,
      section('Your zookeeper recommends', bb.swap(h('div'), () => String(living().length > 0), b2 => living().length ? this.advice(b2, () => adviceIn(sim, id), 'This exhibit is just right. Well done!', toStaff) : h('p', { class: 'dim' }, 'When animals live here, I will tell you what they would like.'))), this.layout(bb, id), section('What is in it', this.makeup(bb, E))];
    // A path beside the fence only counts when guests can walk to it from the front gate. Looked at again when a path or a fence changes.
    const seen = () => ready()?.rows.find(r => r.key === 'viewing');
    // Where the best spot is, or what spoils it. Animals move, so it is asked again once a day and not at every refresh.
    let lineAt = '', line = ''; const best = () => { const k = `${sim.edits} ${Math.floor(sim.state.tick / TICKS_PER_DAY)}`; if (k !== lineAt) { lineAt = k; line = viewLine(sim, id); } return line; }, showing = () => app.overlay() === 'views';
    const views = (bb: Binds) => { const x = h('button', { class: 'btn btn-plain', title: 'Color the paths by how well guests can see (O)', onclick: () => { app.setOverlay(showing() ? 'none' : 'views'); app.sfx('click'); b.update(); } }, icon('eye'), bb.text(h('span'), () => showing() ? 'Hide views' : 'Show views')); bb.attr(x, 'aria-pressed', () => String(showing())); return h('div', { class: 'btns' }, x); };
    const view = (bb: Binds) => [bb.show(bb.text(h('p', { class: 'note warn' }), () => seen()?.text ?? VIEW_SAYS.none), () => seen()?.done === false),
      bb.show(bb.text(h('p', { class: 'note' }), best), () => seen()?.done !== false && !!best()), views(bb),
      h('div',{class:'btns'},btn('Viewing path',()=>app.viewingPath(id),{icon:'path'}),
        btn('Manage visits',()=>app.manageGuests('exhibits',undefined,id),{icon:'crowd'})),
      section('What guests say', comments(app, bb, 'exhibit', () => E().comments, 'Nobody has said anything yet.'))];
    const care2 = (bb: Binds) => { const all = () => sim.state.staff.filter(p => p.role === job || p.role === 'vet' || p.role === 'educator'); return [h('p', { class: 'note' }, 'Check staff to assign them here. Staff with no assignments help throughout the zoo.'), bb.list(h('div', { class: 'ticks' }), all, p => p.id, (p, b2) => tick(b2, () => p().name, () => ROLE[p().role].name, () => p().assigned.includes(id), on => { app.run({ type: 'assign', staff: p().id, exhibits: on ? [...p().assigned, id] : p().assigned.filter(x => x !== id) }, 'click'); b.update(); }), 'There is nobody to assign yet.'), h('div', { class: 'btns' }, btn('Hire', () => app.dock('staff', 'h:' + job), { icon: 'person' }))]; };
    return [head, alarm, ...this.tabbed('Exhibit', [{ id: 'now', name: 'Exhibit', make: now }, { id: 'good', name: 'Advice', make: good }, { id: 'guests', name: 'Guests', make: view }, { id: 'care', name: 'Staff', make: care2 }]),
      this.foot(this.act('crosshair', 'Go there', 'Bring it to the middle of the view', () => app.show(me)), this.act('gate', 'Move gate', 'Zookeepers go in through the gate', () => app.tools.set({ kind: 'gate', exhibit: id })), this.act('copy', 'Copy', 'Take a copy of it to build again. Animals stay here', () => app.tools.copyExhibit(id)), this.act('pencil', 'Rename', 'Give it another name', () => this.el.querySelector<HTMLElement>('.name-edit')?.click()))];
  }
  /** Ready for animals? What an exhibit still needs before somebody moves in, each row with its cure, at the top of the advice. The same facts as the sentences under it.
   *  For an empty exhibit it has to know who is coming: the animal the habitat was built for, the one in the player's hand, or one picked here from those it would suit. */
  private ready(b: Binds, id: number, staff: () => void): HTMLElement {
    const { app } = this, sim = app.sim(), tank = !!sim.d.byId.exhibit(id)?.tank;
    // Who would feel at home asks every species, so it is only worked out again when the exhibit changes.
    let fitsAt = '', fits: Advice[] = [];
    const suits = () => { const d = sim.d.versions, k = [d.terrain, d.props, d.barriers, d.buildings, d.exhibits, sim.state.research.done.length].join(); if (k !== fitsAt) { fitsAt = k; fits = adviceIn(sim, id).filter(a => a.key !== 'empty'); } return fits; };
    const key = () => {
      const t = app.tools.tool, empty = !sim.d.animalsIn(id).length;
      if (empty && !planOf(sim, id) && t?.kind === 'animal' && (homeSpecies(t.id,tank).water === 'aquatic') === tank) planFor(sim, id, t.id);
      const r = readyFor(sim, id); return r ? `${r.species.join()} ${r.planned} ${r.rows.map(x => x.text).join('|')} ${r.species.length ? '' : suits().map(a => a.text).join('|')}` : '';
    };
    return b.swap(h('section', { class: 'sec ready' }), key, () => {
      const r = readyFor(sim, id); if (!r) return null;
      const many = join(r.species.map(s => spoken(s)[1])), rows = h('div', { class: 'advice', role: 'list' }, [...r.rows.filter(x => !x.done), ...r.rows.filter(x => x.done)].map(x => this.check(x, tank, staff)));   // what is still to do first: on a phone only four rows show
      if (!r.species.length) {
        const l = suits(), pick = l.flatMap(a => a.fits ?? []), other = btn('Other animals', () => { app.sfx('open'); app.dock(tank ? 'ocean' : 'animals'); }, { icon: 'paw' });
        return [h('h3', null, 'Ready for animals?'), h('p', { class: 'note' }, pick.length ? 'Who will live here? Pick one, and I will check the list for them.' : 'Pick an animal to adopt, and I will check the list for it.'),
          h('div', { class: 'btns', style: 'margin:.375rem 0 .5rem' }, pick.map(s => h('button', { class: 'chip', title: `Plan for ${spoken(s)[1]}`, 'aria-label': `Plan for ${spoken(s)[1]}`, onclick: () => { app.sfx('click'); planFor(sim, id, s); b.update(); } }, app.portrait('species', s))), other),
          l.filter(a => !a.fits).map(a => this.tip(a, staff)), rows];
      }
      if (!r.planned && r.ready) return [h('h3', null, 'Ready for animals'), h('p', { class: 'allgood' }, face(1), h('span', null, `Everything ${many} need is here.`))];
      const sp = r.species[0], ex = sim.d.byId.exhibit(id)!, detailed = ex.community || ex.groups || ex.family;
      const planned = r.planned && detailed ? join(r.species.map(id => {
        const n = plannedNumber(id, ex.groups);
        return n + ' ' + spoken(id)[n === 1 ? 0 : 1];
      })) : many;
      const change = r.planned ? btn('Change', async () => {
        if (detailed && !await app.ask({ title: 'Replace this group plan?', body: `This clears the plan for ${planned}. The enclosure and furnishings stay in place.`, yes: 'Clear plan', no: 'Keep plan' })) return;
        app.sfx('click');
        if (app.tools.tool?.kind === 'animal') app.tools.set(null);
        planFor(sim, id, null); b.update();
      }, { kind: 'quiet', title: 'Plan for another animal' }) : null;
      const adopt = r.planned ? h('div', { class: 'btns', style: 'margin-top:.5rem' }, btn(detailed ? 'Group plan' : `Adopt ${many}`, () => {
        app.sfx('open');
        if (detailed) app.arrivals(id); else app.dock(catOf(SPECIES[sp]), 'a:' + sp);
      }, { kind: r.ready ? 'main' : 'plain', icon: 'paw' }), change) : null;
      return [h('h3', null, r.planned ? `Ready for ${planned}?` : 'Ready for animals?'), h('p', { class: 'note', style: 'margin-bottom:.375rem' }, r.ready ? 'Yes! Everything on the list is done.' : r.left === 1 ? 'Nearly. One thing is still to do.' : `Not yet. ${cap(count(r.left))} things are still to do.`), rows, adopt];
    });
  }
  /** One row of that list: a box that is checked or not, what it is about, and the button that cures it when it is not done. */
  private check(r: ReadyRow, tank: boolean, staff: () => void): HTMLElement {
    const mark = h('div', { class: 'tick', style: 'cursor:default;min-height:1.5rem', role: 'listitem', 'aria-label': `${r.label}: ${r.done ? 'done' : 'to do'}. ${r.text}` }, checkBox(r.done));
    if (r.done) { mark.append(h('span', null, r.label, ' ', h('small', { style: 'font-weight:400;color:var(--soft)' }, r.text))); return mark; }
    const a = adviceOf(r.tip!, tank); mark.append(h('span', null, r.label), h('p', { style: 'grid-column:2' }, r.text));
    return h('div', { class: 'tip-row' }, mark, a.cat ? this.cure(a.cat, a.item) : a.assign ? h('button', { class: 'cure', title: 'Choose staff for this exhibit', 'aria-label': 'Choose staff for this exhibit', onclick: () => { this.app.sfx('open'); staff(); } }, icon('person')) : null);
  }
  /** What gets in their way, with the affected tiles highlighted on request. */
  private layout(b: Binds, id: number): HTMLElement {
    const { app } = this, sim = app.sim(), found = () => layout(sim, id), key = (f: Finding) => f.text + f.tiles.join(), lit = (f: Finding) => app.tools.marked.join() === f.tiles.join();
    return b.swap(h('div'), () => found().map(key).join('|'), b2 => {
      app.tools.mark([]);                  // the ground has changed under what was shown
      return found().length ? section('Layout', h('div', { class: 'advice' }, found().map(f => {
        const show = btn('Show me', () => { app.sfx('click'); if (lit(f)) app.tools.mark([]); else this.point(f.tiles); b.update(); }, { icon: 'crosshair', title: 'Show it on the ground. Escape puts it away' });
        return h('div', { class: 'tip-row spot' }, h('p', null, f.text), b2.attr(show, 'aria-pressed', () => String(lit(f))));
      }))) : null;
    });
  }
  /** Light up some ground and bring it into view. */
  private point(tiles: number[]) {
    const { app } = this, w = app.sim().state.world.w, mid = (l: number[]) => (Math.min(...l) + Math.max(...l) + 1) / 2;
    app.tools.set(null); app.tools.mark(tiles); app.go(mid(tiles.map(t => t % w)), mid(tiles.map(t => (t / w) | 0)));
  }
  private makeup(bb: Binds, E: () => Exhibit): HTMLElement {
    const sim = this.app.sim(), w = sim.state.world, v = () => { const d = sim.d.versions; return [d.terrain, d.props, d.barriers, d.buildings].join(); }, { app } = this;
    return bb.swap(h('div', { class: 'made' }), v, () => {
      const ground = new Map<number, number>(), things = new Map<string, { kind: 'prop' | 'building' | 'barrier'; id: string; name: string; n: number }>(), add = (kind: 'prop' | 'building' | 'barrier', id: string, name: string) => { const k = kind + id, x = things.get(k); if (x) x.n++; else things.set(k, { kind, id, name, n: 1 }); };
      for (const e of outline(w, E().tiles)) if (w.barrier[e]) { const id = BARRIER_IDS[w.barrier[e] - 1]; add('barrier', id, BARRIERS[id].name); }
      for (const t of E().tiles) { ground.set(w.terrain[t], (ground.get(w.terrain[t]) ?? 0) + 1); for (const p of sim.d.propsAt.get(t) ?? []) add('prop', p.def, PROPS[p.def].name); }
      for (const x of sim.state.buildings) if (sim.d.exhibitAt[x.y * w.w + x.x] === E().id) add('building', x.def, BUILDINGS[x.def].name);
      const T = Object.values(TERRAIN), n = E().tiles.length || 1; return [h('div', { class: 'mix' }, [...ground].sort((a, c) => c[1] - a[1]).map(([k, c]) => h('i', { style: `width:${(c / n) * 100}%;background:${T[k].color}`, title: `${T[k].name}, ${Math.round((c / n) * 100)}%` }))), h('div', { class: 'chips' }, [...things.values()].slice(0, 24).map(x => {
        const label=x.name+', '+x.n,face=app.portrait(x.kind,x.id),count=x.n>1&&h('em',null,num(x.n));
        if(x.kind==='prop'&&!PROPS[x.id as PropId].relic)return h('button',{class:'chip',title:'Edit '+label,
          'aria-label':'Edit '+label,onclick:()=>app.editPlants(E().id,x.id as PropId)},face,count);
        return h('span',{class:'chip',title:label},face,count);
      }))];
    });
  }

  /* ---------------------------------------------------------------- building */
  private building(id: number): HTMLElement[] | null {
    const { app, b } = this, sim = app.sim(), B = () => sim.d.byId.building(id)!, x = B(); if (!x) return null; const d = BUILDINGS[x.def], sells = d.price != null, front = x.def === 'entrance', inside = !!d.shelter || !!d.enrich;
    const set = (v: number) => app.run({ type: 'setPrice', building: id, price: Math.max(0, Math.round(v * 40) / 40) }, 'click');
    const warning = () => springWarning(sim, B());
    const shut = x.def === 'hot_spring'
      ? b.show(h('div', { class: 'alarm' }, icon('alert'), b.text(h('span'), warning)), () => !!warning())
      : b.show(h('div', { class: 'alarm' }, icon('alert'), b.text(h('span'),()=>frontAccess(sim,B()).reason), h('div', null, btn('Paths', () => app.dock('paths'), { icon: 'path' }))), () => !frontOpen(sim, B()));
    const service=d.serveTicks&&!inside?b.text(h('small',{class:'pg-note'}),()=>{
      const q=desks(sim).get(id);if(!q)return '';
      const cap=serviceCapacity(q.service),limit=queueLimit(q.service);
      const live=!B().open?'Closed':q.isolated?'No route':q.busy?'Full or reserved':q.parties>=cap?'At capacity':'Connected';
      const losses=B().lines;
      return live+' · '+q.parties+'/'+cap+' groups inside'+(limit?' · '+q.queue+'/'+limit+' in line':'')+
        (q.coming?' · '+q.coming+' walking here':'')+
        (losses?.full?' · '+losses.full+' turned away this month':'')+
        (losses?.price?' · '+losses.price+' left without buying this month':'');
    }):undefined;
    const body = h('div', { class: 'paper tab-body only' },service,
      service&&btn('Check facility',()=>app.manageGuests('facilities',undefined,id),{icon:'chart'}),
      x.def==='cedar_terrace'?terracePanel(app,b,B):null,
      isWatch(x.def)?watchPanel(app,b,B):null,
      h('p', null, d.blurb),
      x.def==='cloud_glasshouse'?b.text(h('small',{class:'pg-note'}),()=>{
        const n=glasshouseBonus(sim,B());
        return n+'/6 plant kinds nearby · +'+2*n+' learning · +'+n+' mood per visit';
      }):null,
      x.def==='ranger_club' ? h('div',{class:'field-trip'},
        btn('Play ranger quiz',()=>app.fieldTrip(id),{icon:'paw',kind:'main'}),
        b.text(h('small'),()=>num(B().pins??0)+' pins earned')) : null,
      x.def==='wildlife_studio' ? h('div',{class:'field-trip'},
        btn('Open gallery',()=>app.fieldTrip(id),{icon:'camera',kind:'main'}),
        b.text(h('small'),()=>plural(B().gallery?.length??0,'print')+' on display')) : null,
      paintable(x.def)?h('div',{class:'edit-shop'},btn('District palette',()=>app.districts({building:id}),{icon:'brush'}),
        b.text(h('small'),()=>{
          const d=linkedTo(sim.state,id);
          return d?d.name+(d.held.includes(id)?' · Local design':''):'Link designs';
        })):null,
      canDesign(x.def) ? h('div',{class:'edit-shop'},btn('Remodel',()=>app.workshop(x.def,id),{icon:'house',title:'Edit in the building workshop'}),b.text(h('b'),()=>B().facade?.sign||'')) : null,
      d.role==='show'?showPanel(app,b,B):null,
      inside&&b.swap(h('div',{class:'fit-existing'}),()=>String(sim.d.versions.exhibits),()=>{
        const e=sim.d.byId.exhibit(sim.d.exhibitAt[B().x+B().y*sim.state.world.w]);
        return e&&fixture(x.def,e.tank)?btn('Move or replace',()=>app.furnish(e.id,id),{icon:'move'}):null;
      }),
      itemPlay(app,b,B), signPanel(app, b, B), trophyPanel(app, b, B), x.def === 'encounter' ? feedingPanel(app, b, B) : null,
      sells ? section('Price', h('div', { class: 'price-row' }, stepper(b, 'Price', () => price(B().price), () => set(B().price - 0.025), () => set(B().price + 0.025)), b.swap(h('span', { class: 'price-say' }), () => priceWord(B().price / d.price!), () => { const w = priceWord(B().price / d.price!); return [face(w === HIGH ? -1 : w === STEEP ? 0 : 1), h('small', null, w)]; }))) : null,
      h('div', { class: 'facts2' }, sells ? [row(b, 'Earned this month', () => price(B().income)), row(b, 'Earned last month', () => price(B().incomeLast))] : null, d.capacity && !inside ? row(b, 'Guests served', () => num(B().used)) : null,  d.serveTicks && !inside ? row(b, 'Waiting in line', () => B().queue ? num(B().queue) : 'Nobody') : null, d.upkeep ? row(b, 'Upkeep', () => `${money(d.upkeep)} a month`) : null),
      d.role === 'bin' ? meter(b, 'Room left', () => 100 - B().litterLoad) : null, front ? null : meter(b, 'Condition', () => B().condition), inside ? buildingFacts(d).slice(1, 2).map(f => h('p', { class: 'note' }, f)) : null,
      front ? [h('div', { class: 'facts2' }, row(b, 'Guests this month', () => num(sim.state.counters.guestsThisMonth)), row(b, 'Guests last month', () => num(sim.state.counters.guestsLastMonth)), row(b, 'Admission price', () => price(sim.state.admission))), h('div', { class: 'btns' }, btn('Manage guests',()=>app.manageGuests('gate'),{icon:'crowd'}),btn('Change the price', () => app.book('zoo', 'overview'), { icon: 'ticket' }))] : null, buildingColors(app, b, B));
    const sell = async () => { const back = -sim.preview({ type: 'removeBuilding', id }).cost; if (await app.ask({ title: `Sell the ${lower(d.name)}?`, body: back > 0 ? `You get ${money(back)} back.` : 'You get nothing back for it.', yes: 'Sell it', no: 'Keep it', danger: true })) app.run({ type: 'removeBuilding', id }, 'demolish'); };
    const door = d.serveTicks && !inside ? this.act('gate', '', 'Open or close', () => { app.run({ type: 'setOpen', building: id, open: !B().open }, 'click'); b.update(); }) : null; if (door) b.text(door.querySelector('span')!, () => B().open ? 'Close' : 'Open');
    return [this.head(dressed(app, b, B), d.name, () => `${roleWord[d.role]}${B().open ? '' : ', closed'}`), shut, body, front ? this.foot(this.act('crosshair', 'Go there', 'Bring it to the middle of the view', () => app.show({ type: 'building', id }))) : this.foot(door, this.act('move', 'Move', 'Put it somewhere else', () => app.tools.set({ kind: 'building', id: x.def, move: id })), this.act('coin', 'Sell', 'Take it down and get some money back', () => void sell()))];
  }

  /* ---------------------------------------------------------------- guests */
  private guest(id: number): HTMLElement[] | null {
    const { app, b } = this, sim = app.sim(), G = () => sim.d.byId.group(id)!, g = G(); if (!g) return null; const me: Ref = { type: 'guest', id };
    const activity = () => {
      const party = G(), goal = party.goal;
      const j=party.journey, vehicle=j && sim.state.transport?.find(l=>l.id===j.line);
      if(j && vehicle) {
        const stop=vehicle.stops.find(p=>p.tile===j.to);
        return (j.car<0?'Waiting for ':'Riding ')+vehicle.name+(stop?' to '+stop.name:'');
      }
      const building = goal.type === 'building' && sim.d.byId.building(goal.id);
      if (building) {
        const where = BUILDINGS[building.def].name;
        if (party.visit?.line) return 'In line at ' + where;
        if (party.state === 'use' || party.state === 'rest') return where;
        return 'Going to ' + where;
      }
      if (goal.type === 'exhibit') {
        const yard = sim.d.byId.exhibit(goal.id);
        if(yard&&party.visit?.aviary)return ({enter:'Walking into ',watch:yard.aviary?.raised?'Watching from above in ':'Birdwatching in ',exit:'Leaving ',return:'Turning back in '}[party.visit.aviary])+yard.name;
        if (yard) return (party.state === 'view' ? 'Watching ' : 'Going to ') + yard.name;
      }
      return groupState[party.state];
    };
    const kinds = (k: GuestGroup['members'][number]['kind']) => g.members.filter(m => m.kind === k).length, who = [kinds('adult') && plural(kinds('adult'), 'adult'), kinds('child') && plural(kinds('child'), 'child', 'children'), kinds('senior') && plural(kinds('senior'), 'grandparent')].filter((s): s is string => !!s);
    const status = (bb: Binds) => [h('div', { class: 'bub-line' }, bb.swap(h('span'), () => String(moodFace(G())), () => face(moodFace(G()))), bb.attr(bb.text(h('p', { class: 'bub' }), () => guestSignal(G(),sim.state.tick)||G().thought||'Arriving at the zoo'), 'class', () => 'bub b'+(guestSignal(G(),sim.state.tick)?-1:G().thoughtTone))),
      h('div', { class: 'meters' }, meter(bb, 'Happiness', () => G().mood), meter(bb, 'Fed', () => G().hunger), meter(bb, 'Refreshed', () => G().thirst), meter(bb, 'Restroom', () => G().bladder, { word: () => G().bladder < ACT_ON.bladder ? 'Now' : G().bladder < 70 ? 'Soon' : 'No need' }), meter(bb, 'Energy', () => G().energy)),
      h('div', { class: 'facts2' }, row(bb, 'Right now', activity),
        btn('Guest mood',()=>app.manageGuests('mood',undefined,G().id),{icon:'chart'}),
        row(bb, 'Arrived', () => dayDate(sim.state, G().arrived, true)),
        row(bb, 'Time in zoo', () => plural(Math.floor(Math.max(0, sim.state.tick - G().arrived) / TICKS_PER_DAY) + 1, 'day')),
        row(bb, 'Carrying', () => join([G().carry !== 'none' && !(G().visit?.portrait && G().carry==='souvenir') ? CARRY[G().carry] : '', G().visit?.portrait ? speciesName(G().visit!.portrait!)+' print' : '', G().visit?.ranger ? 'Junior ranger pin' : '', G().visit?.sunhat ? 'Safari hat' : '', G().visit?.umbrella ? 'Umbrella' : '', G().visit?.bottle ? 'Water bottle' : '', (G().visit?.cooledUntil??0)>sim.state.tick ? 'Cooling off' : ''].filter(Boolean)) || CARRY.none), row(bb, 'Money spent', () => cash(G().spent)), row(bb, 'Money left', () => cash(G().money)))];
    const likes = (bb: Binds) => [section(g.loves.length > 1 ? 'Favorite animals' : 'Favorite animal', g.loves.length ? h('div', { class: 'favs' }, g.loves.map(s => h('button', { class: 'fav', onclick: () => app.book('species', s) }, app.portrait('species', s), h('b', null, speciesName(s, 2)), sim.state.animals.some(a => a.species === s) ? face(1) : h('small', null, 'Not in your zoo')))) : h('p', { class: 'dim' }, 'They like them all!')),
      section('Seen so far', bb.list(h('div', { class: 'chips' }), () => G().seen, s => s, get => h('button', { class: 'chip', title: speciesName(get(), 2), onclick: () => app.book('species', get()) }, app.portrait('species', get())), 'Nothing yet.')), meter(bb, 'Learned', () => G().learning)];
    return [this.head(app.portrait('staff', guestFace(g)), g.name, () => g.members.length > 1 ? cap(join(who)) : guestCount(1)), ...this.tabbed('Guests', [{ id: 'now', name: 'Status', make: status }, { id: 'likes', name: 'Animals', make: likes },
      { id: 'thoughts', name: 'Thoughts', make: bb => comments(app, bb, 'guest', () => G().comments, 'No comments yet. Follow along to hear what they think.') }, { id: 'passport', name: 'Passport', make: bb => [passport(app, bb, G), daySoFar(app, bb, G)] }]), this.foot(this.followBtn(me), this.liftBtn(me))];
  }

  /* ---------------------------------------------------------------- staff */
  private staff(id: number): HTMLElement[] | null {
    const { app, b } = this, sim = app.sim(), P = () => sim.d.byId.staff(id)!, p = P(); if (!p) return null; const me: Ref = { type: 'staff', id }, picks = p.role !== 'groundskeeper', role = ROLE[p.role];
    const where = () => { const t = P().task, ex = t.id && (t.type === 'feed' || t.type === 'clean' || t.type === 'talk' || t.type === 'filter'||t.type==='dive'||t.type==='observe') ? sim.d.byId.exhibit(t.id) : null, an = t.type === 'heal' || t.type === 'capture' ? sim.d.byId.animal(t.id) : null; return ex ? ` at ${ex.name}` : an ? `: ${an.name}` : ''; };
    // Keep checked exhibits at the top when the staff card opens. Keep
    // that order during edits so a second click can undo the first.
    const initial = new Set(p.assigned);
    const mine = () => {
      const choices = sim.state.exhibits.filter(e => p.role === 'aquarist' ? e.tank : p.role === 'keeper' ? !e.tank : p.role==='paleontologist' ? prehistoricSite(sim,e) : true);
      return initial.size ? choices.sort((a,b) => Number(initial.has(b.id)) - Number(initial.has(a.id))) : choices;
    };
    const now = (bb: Binds) => [bb.text(h('p',{class:'note'}),()=>staffTrip(sim,P())), h('p', null, role.blurb), h('div', { class: 'facts2' }, row(bb, 'Right now', () => `${P().dive?'Diving · ':''}${taskWord(P())}${where()}`), row(bb, 'Wage', () => `${money(P().wage)} a month`), row(bb, 'Skill', () => skillWord(P().skill)), row(bb, 'Jobs done this month', () => num(P().done)), row(bb, 'Works here', () => { const m = Math.floor((sim.state.tick - P().hired) / TICKS_PER_MONTH); return m < 1 ? 'New this month' : plural(m, 'month'); })),
      picks ? bb.show(h('p', { class: 'note' }, 'Goes wherever help is needed. You can pick exhibits for them under Exhibits.'), () => !P().assigned.length) :
        [bb.text(h('small'),()=>P().patrol?plural(P().patrol!.stops.length,'patrol stop')+' · '+P().patrol!.reach+' steps to each side':P().assigned.length?'Cleans paths near '+plural(P().assigned.length,'exhibit')+'.':'Cleans paths throughout the park.'),
          bb.show(btn('Cover the whole park',()=>{app.run({type:'assign',staff:id,exhibits:[]},'click');b.update();},{icon:'person'}),()=>P().assigned.length>0),
          btn('Path patrol',()=>app.manageGuests('clean',undefined,id),{icon:'map'})]];
    const route = (bb: Binds) => [bb.text(h('p', { class: 'note' }), () => p.role==='paleontologist' ? 'Choose prehistoric exhibits for observation. Leave all unchecked to cover the whole park. Lab work continues during digs.' : P().assigned.length ? 'Uncheck all exhibits to let this worker roam.' : 'Covers the whole park. Check an exhibit to assign this worker.'), bb.list(h('div', { class: 'ticks' }), mine, e => e.id, (e, b2) => tick(b2, () => e().name, () => { const n = sim.d.animalsIn(e().id).length; return n ? plural(n, 'animal') : 'Empty'; }, () => P().assigned.includes(e().id), on => { app.run({ type: 'assign', staff: id, exhibits: on ? [...P().assigned, e().id] : P().assigned.filter(x => x !== e().id) }, 'click'); b.update(); }), p.role === 'aquarist' ? 'There are no tanks yet.' : 'There are no exhibits yet.')];
    const fire = async () => { if (await app.ask({ title: `Let ${P().name} go?`, body: `${role.name}, ${lower(skillWord(P().skill))}. Somebody new has to learn the job from the start.`, yes: 'Let them go', no: 'Keep', danger: true })) app.run({ type: 'fire', id }, 'close'); };
    return [this.head(app.portrait('staff', p.role), () => P().name, () => role.name, name => app.run({ type: 'rename', ref: me, name })), ...this.tabbed('Staff', [{ id: 'now', name: 'Job', make: now }, ...(picks ? [{ id: 'route', name: 'Exhibits', make: route }] : [])]), this.foot(this.followBtn(me), this.liftBtn(me), this.act('out', 'Let go', 'They stop working here', () => void fire()))];
  }
}
/** Put an alarm's button on a line of its own when the words beside it would wrap to more than two lines, as they do in the narrow panel on a desk. On a phone the panel is wide enough to keep most buttons beside the words. */
const under = <T extends HTMLElement>(b: Binds, text: () => string, box: T): T => b.css(box, 'grid-column', () => { const wide = box.parentElement?.clientWidth || 285, perLine = Math.max(8, (wide - 135) / 7.2); return text().length > 2.2 * perLine ? '2 / -1' : ''; });
const HIGH = 'Too expensive', STEEP = 'A bit expensive', FAIR = 'A fair price', CHEAP = 'A bargain';
const priceWord = (r: number) => r > 1.3 ? HIGH : r > 1.08 ? STEEP : r < 0.8 ? CHEAP : FAIR;
const starWord = (n: number) => n >= 4.5 ? 'Guests adore it' : n >= 3.5 ? 'Guests love it' : n >= 2.5 ? 'Guests like it' : n >= 1.5 ? 'It could be better' : 'Guests are not impressed';
/** The box of a list that is checked off, with or without its check. */
const checkBox = (done: boolean) => { const c = icon('check'); c.style.opacity = done ? '1' : '0'; return h('i', { 'aria-hidden': 'true' }, c); };
function tick(b: Binds, name: () => string, note: () => string, on: () => boolean, set: (v: boolean) => void): HTMLElement {
  const box = h('input', { type: 'checkbox', onchange: () => set(box.checked) }); b.add(() => { if (box.checked !== on()) box.checked = on(); }); return h('label', { class: 'tick' }, box, h('i', { 'aria-hidden': 'true' }, icon('check')), b.text(h('span'), name), b.text(h('small'), note));
}
