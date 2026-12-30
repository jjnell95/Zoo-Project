import { inGrounds, visitorMood } from '../sim/admissions.ts';
// The frame round the picture: the bar along the bottom, the map in the corner, the line of news above the bar, and what floats over the ground.
import { h, Binds, cameFrom, isPhone, reducedMotion, segmented } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { api } from './simapi.ts';
import { btn, centreOf, gauge, iconBtn, stars } from './parts.ts';
import { forecast, SKY } from './forecast.ts';
import { weather } from '../sim/weather.ts';
import { MiniMap } from './minimap.ts';
import { lightCard } from './daylight.ts';
import type { App, ListId, Tone } from './app.ts';
import { SHEET } from './sheet-memory.ts';
import type { Goal, GuestGroup, LedgerKey, OverlayId, Sim } from '../core/types.ts';
import { DAYS_PER_MONTH, TICKS_PER_DAY } from '../core/types.ts';
import { boxOf, clearSpot, grow, meets, spotAt, spotBox, spots, within, type Box, type Spot } from './boxes.ts';
import { MONTHS, OVERLAY, POST_LINE, SEASON, SPEEDS, change, delta, money, monthName, monthYear, num, plural, ratingWord } from './text.ts';
import { accounts } from '../sim/accounts.ts';
import { SPECIES } from '../content/index.ts';

/** Some goals have to last a month. Words for one that has been reached and is still being timed. */
export const stillToHold = (p: { value: number; done: boolean; held?: number }, target: number) => p.done || !p.held ? '' : p.value < target ? `Just under. The count waits at ${plural(p.held, 'day')}.` : `You made it! Keep it up for ${plural(DAYS_PER_MONTH - p.held, 'more day')}.`;
/** Changes when the list has to be written afresh. An old save of the same scenario may ask for other numbers than the zoo it is opened over. */
export const goalsKey = (s: Sim) => [s.state.seed, s.scenario.id, ...s.scenario.goals.map(g => `${g.kind} ${g.target} ${g.count ?? ''} ${g.label}`)].join('|');
export const goalText = (g: Goal, v: number) => g.kind === 'money' ? money(v) : num(v);
/** The month in figures, which the accounts say better. */
const MONTH_LINE = new RegExp(`^(${MONTHS.join('|')}): `);
export const net = (s: Sim) => accounts(s.state.ledger).total;
export const meanOf = <T>(l: readonly T[], f: (x: T) => number) => l.length ? l.reduce((n, x) => n + f(x), 0) / l.length : 0;

export class Hud {
  bar: HTMLElement; corner: HTMLElement; news: HTMLElement; legend: HTMLElement; b: Binds;
  private map: MiniMap; private pop: { el: HTMLElement; from: HTMLElement; back: HTMLElement | null; b: Binds } | null = null; private legendText = h('span', { class: 'legend-t' }); private ramp = h('span', { class: 'ramp' });
  private keep: Keepoff; private float: Floaters; private thoughts: Bubbles; private line: Newsline; unread = 0;

  constructor(private app: App, openGuide: () => void) {
    const b = this.b = new Binds(() => !!app.game.sim), S = () => app.sim().state, tap = (f: () => void) => () => { app.sfx('click'); f(); };
    const speed = segmented(b, 'Speed', SPEEDS.map((s, i) => ({ v: s.v, text: icon((['pause', 'play', 'fast', 'faster'] as IconId[])[i]), title: `${s.name} (${i ? i : 'Space'})` })), () => app.game.speed(), v => { app.sfx('click'); app.game.setSpeed(v); }, 'speed'); speed.dataset.coach = 'speed';
    const date = h('button', { class: 'cell cell-date', 'aria-haspopup': 'dialog', onclick: (e: MouseEvent) => {
      app.sfx('click');
      this.popover(e.currentTarget as HTMLElement, 'Park forecast', x => forecast(app, x));
    } }, b.text(h('b'), () => { const c = S(), n = api.calendar(app.sim()).monthsElapsed; return monthYear(c.startMonth, c.startYear, n); })), day = h('i', { class: 'day', 'aria-hidden': 'true' }); date.append(day); b.css(day, 'width', () => `${Math.round(((S().tick % (TICKS_PER_DAY * DAYS_PER_MONTH)) / (TICKS_PER_DAY * DAYS_PER_MONTH)) * 100)}%`); b.attr(date, 'title', () => `${SEASON[api.season(app.sim())]}, day ${1 + Math.floor(S().tick / TICKS_PER_DAY) % DAYS_PER_MONTH} · ${SKY[weather(S())]}. Click for forecast`);
    const cash = h('button', { class: 'cell cell-cash', onclick: tap(() => this.bookTab('money')) }, icon('coin', 'cell-i'), b.text(h('b'), () => S().freeBuild ? 'No limit' : money(S().money))); b.cls(cash, 'red', () => !S().freeBuild && S().money < 0); b.attr(cash, 'title', () => `${delta(net(app.sim()))} on the ledger this month. Click for the cash breakdown.`); b.attr(cash, 'aria-pressed', () => String(app.bookPage() === 'money'));
    const open = (id: ListId) => tap(() => app.list(app.listOpen() === id ? null : id)), cell = (id: ListId, ic: IconId, name: string, title: string, count: () => number, mood?: () => number) => {
      const x = h('button', { class: `cell cell-${id}`, title, onclick: open(id) }, icon(ic, 'cell-i'), h('span', { class: 'cell-n' }, name), b.text(h('b'), () => num(count())), mood && b.show(gauge(b, mood), () => count() > 0)); b.attr(x, 'aria-pressed', () => String(app.listOpen() === id)); if (mood) b.attr(x, 'title', () => `${title}. Happiness ${num(mood())} out of 100`); return x; };
    const rate = h('button', { class: 'cell cell-rate', onclick: tap(() => this.bookTab('overview')) }, icon('star', 'gold'), h('span', { class: 'cell-n' }, 'Zoo rating'), b.text(h('b'), () => num(S().rating))); b.attr(rate, 'title', () => `${ratingWord(S().rating)}. Click for the zoo status`); b.attr(rate, 'aria-pressed', () => String(app.bookPage() === 'overview'));
    rate.append(stars(b, () => S().rating / 20));
    date.prepend(b.swap(h('i', { class: 'cell-i sky' }), () => weather(S()), () => icon(weather(S()), 'sky-' + weather(S()))));
    date.append(b.text(h('small', { class: 'day-name' }), () => SEASON[api.season(app.sim())] + ' · Day ' + (1 + Math.floor(S().tick / TICKS_PER_DAY) % DAYS_PER_MONTH)));
    const openZoo=btn('Open zoo',()=>app.opening(),{icon:'play',cls:'plan-open',title:'Choose your budget and goals, then open the gates'});
    this.bar = h('footer', { class: 'bar wood' }, b.show(speed,()=>!S().planning), b.show(openZoo,()=>!!S().planning), date, cash, cell('animals', 'paw', 'Animals', 'Your animals', () => S().animals.length, () => meanOf(S().animals, a => a.happiness)), cell('guests', 'crowd', 'Guests', 'Everyone on site, including groups entering and leaving', () => inGrounds(S()), () => visitorMood(S().guests)??100), cell('exhibits', 'yard', 'Exhibits', 'Your exhibits', () => S().exhibits.length), cell('staff', 'person', 'Staff', 'Your staff', () => S().staff.length), rate);
    /* the corner */
    this.map = new MiniMap(app); const v = app.game.view, eye = iconBtn('eye', 'Map views (O cycles through layers)', e => this.popover(e.currentTarget as HTMLElement, 'What the map shows', x => this.overlayCard(x)), 'rd rd-eye'); eye.dataset.coach = 'overlay'; b.attr(eye, 'aria-pressed', () => String(app.overlay() !== 'none'));
    const sun = iconBtn('light', 'Light (K)', e => this.popover(e.currentTarget as HTMLElement, 'Light', x => lightCard(app, x, () => this.closePop())), 'rd rd-sun'); b.attr(sun, 'title', () => `Light: ${app.daylight.name} (K)`); b.attr(sun, 'aria-pressed', () => String(app.daylight.passing || app.daylight.light !== 'day'));
    this.corner = h('div', { class: 'corner wood', 'data-coach': 'map', role: 'group', 'aria-label': 'Map and view' }, h('div', { class: 'corner-in' }, this.map.el), iconBtn('turnLeft', 'Turn left (Q)', () => { v.rotate(-1); app.tools.nudge(); }, 'rd rd-tl'), iconBtn('turnRight', 'Turn right (E)', () => { v.rotate(1); app.tools.nudge(); }, 'rd rd-tr'), iconBtn('minus', 'Zoom out', () => v.zoomBy(0.8), 'rd rd-bl'), iconBtn('plus', 'Zoom in', () => v.zoomBy(1.25), 'rd rd-br'), eye, sun, iconBtn('map', 'Park guide (Shift M)', openGuide, 'rd rd-guide'), app.watch.badge(b));
    this.line = new Newsline();
    // The way back to a sheet stands with the news, so whatever makes room for one makes room for both.
    const left = () => app.left(), back = h('div', { class: 'back' }, h('button', { class: 'back-b', onclick: () => app.comeBack() }, icon('left'), b.text(h('span'), () => { const id = left(); return id ? `Back to ${SHEET[id]}` : ''; })), iconBtn('close', 'Stay in the park', () => { app.sfx('close'); app.setLeft(null); }, 'line-x'));
    this.news = h('div', { class: 'news' }, this.line.el, b.show(back, () => !!left()));
    this.legend = h('div', { class: 'legend wood', hidden: true, role: 'status' }, this.legendText, this.ramp, iconBtn('close', 'Back to the plain view', () => { app.sfx('close'); app.setOverlay('none'); }, 'sm'));
    this.keep = new Keepoff(app); this.thoughts = new Bubbles(app, this.keep); this.float = new Floaters(app, this.keep, () => this.thoughts.boxes());
    app.root.append(this.float.el, this.thoughts.el, this.legend, this.news, this.bar, this.corner);
  }
  /** The zoo status on this tab. Only the tab that is already showing shuts the page: from any other tab or page, the click goes where it says. */
  private bookTab(tab: string) { if (this.app.bookPage() === tab) this.app.book(null); else this.app.book('zoo', tab); this.b.update(); }
  showOverlay(o: OverlayId) {
    const l = OVERLAY[o]; this.legend.hidden = o === 'none'; if (o === 'none') return; this.legendText.replaceChildren(h('b', null, l.name), h('span', null, l.blurb), ...(l.blocked ? [h('div', { class: 'legend-keys' }, 'Blocked by', l.blocked.map(([c, t]) => h('em', null, h('i', { style: `background:${c}` }), t)))] : []));
    this.ramp.replaceChildren(l.ends![0], h('i', { style: `background:linear-gradient(90deg,${l.ramp!.join()})` }), l.ends![1]);
  }
  toggleMap() { this.app.prefs.map = !this.app.prefs.map; this.app.prefsChanged(); }

  /* ---- popovers ---- */
  popover(from: HTMLElement, title: string, make: (b: Binds) => HTMLElement) {
    if (this.pop?.from === from) return this.closePop();
    this.closePop(); const back = cameFrom(), b = new Binds(), el = h('div', { class: 'pop wood', role: 'dialog', 'aria-label': title, tabindex: '-1' }, h('h2', { class: 'sign' }, title), make(b)); this.app.root.append(el);
    const r = from.getBoundingClientRect(), up = r.top > innerHeight / 2, w = el.offsetWidth, map = from.closest('.corner')?.getBoundingClientRect();
    // From a key on the map it stands beside the map, where there is room: above it, it would lie on the desk.
    if (map && map.right + 6 + w + 8 <= innerWidth) { el.style.left = `${map.right + 6}px`; el.style.bottom = `${innerHeight - map.bottom}px`; }
    else { el.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`; if (up) el.style.bottom = `${innerHeight - r.top + 6}px`; else el.style.top = `${r.bottom + 6}px`; el.style.maxHeight = `${(up ? r.top : innerHeight - r.bottom) - 14}px`; }   // no taller than the room it has: its list scrolls, and its title stays on the screen
    this.pop = { el, from, back, b }; from.setAttribute('aria-expanded', 'true'); el.focus({ preventScroll: true }); setTimeout(() => addEventListener('pointerdown', this.away, true));
  }
  private away = (e: Event) => { if (this.pop && !this.pop.el.contains(e.target as Node) && !this.pop.from.contains(e.target as Node)) this.closePop(); };
  closePop(): boolean { const p = this.pop; if (!p) return false; const had = p.el.contains(document.activeElement); p.el.remove(); p.from.setAttribute('aria-expanded', 'false'); this.pop = null; removeEventListener('pointerdown', this.away, true); if (had) p.back?.focus({ preventScroll: true }); return true; }
  private overlayCard(b: Binds): HTMLElement {
    const live=!this.app.sim().state.planning && h('button',{
      class:'over over-live', 'aria-label':'Live map', 'aria-keyshortcuts':'Shift+U',
      onclick:()=>this.app.livePark()
    },icon('map'),h('span',null,h('b',null,'Live map · Shift + U'),h('small',null,'Run a busy zoo in 2D. Follow staff and guests.')));
    const layers=(Object.keys(OVERLAY) as OverlayId[]).map(id=>{
      const o=OVERLAY[id];
      const button=h('button',{class:'over','data-coach':'over-'+id,onclick:()=>{
        this.app.setOverlay(id);this.app.sfx('click');this.closePop();
      }},h('i',{style:o.ramp?`background:linear-gradient(135deg,${o.ramp.join()})`:'background:linear-gradient(135deg,#7FB84A,#5E9E38)'}),
        h('span',null,h('b',null,o.name),h('small',null,o.blurb)));
      b.attr(button,'aria-pressed',()=>String(this.app.overlay()===id));
      return button;
    });
    return h('div',{class:'paper overs'},live,layers);
  }

  /* ---- news ---- */
  private onMap = false;
  /** The live map reports its own numbers. Avoid projecting invisible
   * price tags and speech bubbles, or queuing months of routine news.
   * Warnings, replies, the unread count and Messages still work. */
  onLiveMap(open: boolean) {
    this.onMap = open;
    if (open) { this.float.clear(); this.thoughts.clear(); }
    this.quietNews(this.app.prefs.quietNews);
  }
  toast(text: string, tone: Tone = 'info', go?: () => void, ms = 6500) { this.line.say({ text, tone, go, ms, mine: true }); }
  /** Listen to a fresh sim. Returns the unsubscriber. */
  attach(sim: Sim): () => void {
    this.unread = 0; this.line.clear(); this.closePop(); this.float.clear(); this.thoughts.clear(); const { app } = this;
    const offs = [
      sim.on('message', m => {
        if (app.listOpen() !== 'messages') this.unread++; if (MONTH_LINE.test(m.text)) return;
        const go = m.desk ? () => app.manageAnimals('all', 0, 'sizes') : m.need ? () => app.manageGuests('map',m.need!) : POST_LINE.test(m.text) ? () => app.list('messages') : m.ref ? () => app.show(m.ref!) : m.at ? () => app.go(m.at!.x, m.at!.y) : /^Your zoo won an award/.test(m.text) ? () => app.book('zoo', 'awards') : /^Tickets are/.test(m.text) ? () => app.book('zoo', 'overview') : /research/i.test(m.text) ? () => app.book('research') : undefined; this.line.say({ text: m.text, tone: m.tone, go, ms: 8000 });
      }),
      sim.on('money', e => { if (!this.onMap && !sim.state.freeBuild && e.x != null && e.y != null && !ROUTINE.has(e.key)) this.float.add(e.delta, e.x, e.y); }),
      sim.on('thought', e => { if (!this.onMap && app.prefs.thoughts) this.thoughts.offer(e.group, e.text, e.tone); }),
      sim.on('month', m => {
        if (sim.state.freeBuild) {
          this.line.say({ text: `${monthName(sim.state.startMonth + m.month)} is over! ${plural(m.guests, 'guest')} visited. ${plural(m.explorerBadges ?? 0, 'explorer badge')} earned.`, tone: 'info', go: () => app.list('guests'), ms: 6000 });
          return;
        }
        const sums=accounts(m.ledger),up=sums.operating;
        this.line.say({ text: `${monthName(sim.state.startMonth + m.month)} · ${plural(m.guests,'guest')} · Operations ${delta(up)} · Overall ${delta(sums.total)}. View accounts.`, tone: up >= 0 ? 'good' : 'info', go: () => app.book('zoo', 'money'), ms: 8000 }); }),
    ];
    return () => { for (const f of offs) f(); };
  }
  quietNews(on: boolean) { this.line.quietNews(this.onMap || on); }
  clear() { this.line.clear(); }
  // Read the panels together on the next frame, after the browser has
  // laid out the counters. Never force a layout between two HUD writes.
  private measurements=true;
  update() {
    this.b.update(); this.pop?.b.update();
    this.measurements=true;
  }
  frame(dt: number) {
    if (this.measurements) {
      this.keep.look();
      if (this.corner.offsetWidth) this.map.draw(this.app.sim());
      this.measurements=false;
    }
    this.line.frame(dt); this.float.frame(dt); this.thoughts.frame(dt); }
}

/** One line of news at a time. What the player has just done is answered at once. News from the zoo waits its turn, and everything can be read again in the list. */
interface News { text: string; tone: Tone; go?: () => void; ms: number; mine?: boolean }
const essential = (n: News) => n.mine || n.tone === 'bad';
const READ = 5;                                              // seconds that are enough to read a line when another is waiting
export class Newsline {
  el = h('div', { class: 'news-line', role: 'status', 'aria-live': 'polite' }); private now: (News & { left: number; shown: number }) | null = null; private wait: News[] = []; private held = false; private look = 0; private unseen = false;
  constructor() { this.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.held = true; }); this.el.addEventListener('pointerleave', () => { this.held = false; }); }
  private quiet = false;
  /** Leave the message log and unread count alone. An answer to the
   * player's last action or a warning always gets through. */
  quietNews(on: boolean) {
    this.quiet = on;
    if (!on) return;
    this.wait = this.wait.filter(essential);
    if (this.now && !essential(this.now)) this.next();
  }
  say(n: News) {
    if (this.quiet && !essential(n)) return;
    const now = this.now; if (now?.text === n.text) { now.left = n.ms / 1000; return; }
    if (n.mine || !now || (n.tone === 'bad' && !now.mine)) {
      this.wait = this.wait.filter(w => w.text !== n.text);
      // Bad news that was pushed aside before it could be read comes back next.
      if (now && now.tone === 'bad' && !now.mine && now.shown < READ) this.wait.unshift(now);
      this.put(n);
    } else if (!this.wait.some(w => w.text === n.text)) this.wait.push(n);
    // A full queue loses its oldest small talk first. Bad news only goes when there is far too much of it.
    while (this.wait.length > 4) { const i = this.wait.findIndex(w => w.tone !== 'bad'); if (i >= 0) this.wait.splice(i, 1); else if (this.wait.length > 8) this.wait.pop(); else break; }
  }
  private put(n: News) {
    this.now = { ...n, left: n.ms / 1000, shown: 0 }; const kids = [icon(n.tone === 'good' ? 'star' : n.tone === 'bad' ? 'alert' : 'chat'), h('span', { class: 'news-t' }, n.text)];
    this.el.replaceChildren(h('div', { class: `line t-${n.tone}` }, n.go ? h('button', { class: 'line-m', title: 'Show me', onclick: () => { const go = n.go!; this.next(); go(); } }, kids, icon('right', 'line-go')) : h('div', { class: 'line-m' }, kids), iconBtn('close', 'Dismiss', () => this.next(), 'line-x')));
  }
  private next() { const n = this.wait.shift(); if (n) this.put(n); else { this.now = null; this.el.replaceChildren(); } }
  /** A line behind a page or a panel waits there: nobody has read it. Asking the browser takes a layout, so not at every frame. */
  frame(dt: number) {
    const n = this.now; if (!n || this.held) return;
    if ((this.look -= dt) <= 0) { this.look = 0.2; this.unseen = this.el.offsetWidth === 0; }
    if (this.unseen) return;
    n.left -= dt; n.shown += dt; if (n.left <= 0 || (this.wait.length && n.shown > (n.mine ? 3.5 : READ))) this.next();
  }
  clear() { this.now = null; this.wait = []; this.el.replaceChildren(); }
}

/** Bills that come round by themselves. They are in the accounts, and over the animals they would only be in the way. */
const ROUTINE = new Set<LedgerKey>(['feed', 'upkeep']);
const RISE = 34;                                             // pixels a slip climbs in its life
const PANELS = '.side,.panel,.corner,.watch,.bar,.emergency:not([hidden]),.inspect,.news .line,.news>.back,.legend,.book,.pop,.toolcard,.newex,.coach,.build-shortcuts,.view-actions,.place-name:not([hidden])';

/** What everything that floats keeps off: the animals first, then the panels. */
class Keepoff {
  page: Box = { l: 0, t: 0, r: 0, b: 0 }; panels: Box[] = [];
  // Reuse the panel measurement for every sale in a tick. Querying the
  // root font size after each new sum forces a synchronous browser layout.
  phone = false;
  constructor(private app: App) {}
  /** Panels move only when the player does something, so a few looks a second will do. */
  look() { const { root } = this.app; this.phone = isPhone(); this.page = grow(boxOf(root.getBoundingClientRect()), -6); this.panels = [...root.querySelectorAll(PANELS)].map(e => e.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0).map(r => grow(boxOf(r), 4)); }
  /** Every animal near enough to this spot on the ground to be hidden by something beside it. From far off they are drawn larger than life. */
  animals(x: number, y: number, by = 0): Box[] {
    const v = this.app.game.view, px = Math.max(1,this.page.r - this.page.l + 12) / v.center().zoom, far = 300 / px + 3, want = Math.min(1.7, 45 / (px * (devicePixelRatio || 1)));
    return this.app.sim().state.animals.filter(a => Math.abs(a.x - x) < far && Math.abs(a.y - y) < far).map(a => {
      const sp = SPECIES[a.species], k = sp.size < want ? Math.min(1.7, Math.sqrt(want / sp.size)) : 1, tall = (sp.id === 'giraffe' ? 3.4 : sp.water === 'aquatic' ? sp.size * 0.4 : sp.size * (sp.size > 1.6 ? 1.3 : 1.9) + 0.45) * k * 0.82 * px, half = sp.size * 0.75 * k * px, p = v.project(a.x, a.y, a.z || 0);
      return grow({ l: p.x - half, r: p.x + half, t: p.y - tall, b: p.y + half * 0.35 }, by);
    });
  }
}

/** Little sums that rise off the tills. A few at a time: takings close together on the screen are added into one. */
export class Floaters {
  el = h('div', { class: 'floaters', 'aria-hidden': 'true' }); private pool: { el: HTMLElement; x: number; y: number; dx: number; dy: number; w: number; t: number; age: number; sum: number; on: boolean }[] = [];
  constructor(private app: App, private keep: Keepoff, private others: () => Box[]) { for (let i = 0; i < 3; i++) { const el = h('span', { hidden: true }); this.el.append(el); this.pool.push({ el, x: 0, y: 0, dx: 0, dy: 0, w: 0, t: 0, age: 0, sum: 0, on: false }); } }
  add(d: number, x: number, y: number) {
    if (Math.abs(d) < 0.05) return;
    const at = (px: number, py: number) => this.app.game.view.project(px, py, 1.2), here = at(x, y);
    if (here.x < this.keep.page.l-90 || here.x > this.keep.page.r+90 || here.y < this.keep.page.t-90 || here.y > this.keep.page.b+90) return;
    const pool = this.keep.phone ? this.pool.slice(0, 2) : this.pool;
    const way = (p: { x: number; y: number }) => { const q = at(p.x, p.y); return Math.max(Math.abs(q.x - here.x) / 90, Math.abs(q.y - here.y) / 44); };
    const same = pool.filter(p => p.on && p.sum > 0 === d > 0).map(p => ({ p, far: way(p) })).sort((a, b) => a.far - b.far)[0], free = pool.find(p => !p.on);
    if (same && same.far < 1 && same.p.t < 1 && same.p.age < 2.5) { const { p } = same; p.sum += d; p.t = Math.min(p.t, 0.35); p.el.textContent = change(p.sum); return; }
    // With every slip in use, a bigger sum takes the place of the smallest. Small change goes without.
    const spot = free ?? pool.reduce((a, b) => Math.abs(b.sum) < Math.abs(a.sum) ? b : a); if (!free && Math.abs(spot.sum) >= Math.abs(d)) return;
    const text = change(d), w = text.length * 8.5 + 10, full = [...this.keep.animals(x, y, 6), ...this.keep.panels, ...this.others()];
    const off = [[0, 0], [0, 66], [-w - 12, 24], [w + 12, 24]].find(([dx, dy]) => { const b = this.box(here, dx, dy, w, RISE); return within(b, this.keep.page) && !full.some(f => meets(b, f)); }); if (!off) return;
    Object.assign(spot, { x, y, dx: off[0], dy: off[1], w, t: 0, age: 0, sum: d, on: true }); spot.el.textContent = text; spot.el.className = d > 0 ? 'in' : 'out'; spot.el.hidden = false;
  }
  /** Where a slip is, `lift` pixels up, with all the room it still has to rise through. */
  private box(p: { x: number; y: number }, dx: number, dy: number, w: number, rise: number, lift = 0): Box { const l = p.x + dx - w / 2, y = p.y + dy - lift; return { l, r: l + w, t: y - 9 - rise, b: y + 9 }; }
  frame(dt: number) {
    const life = 1.5;
    for (const p of this.pool) {
      if (!p.on) continue; p.t += dt; p.age += dt; const k = p.t / life, q = this.app.game.view.project(p.x, p.y, 1.2), lift = reducedMotion() ? 0 : RISE * (1 - (1 - k) ** 2), b = this.box(q, p.dx, p.dy, p.w, 0, lift);
      if (k > 1 || [...this.others(), ...this.keep.panels, ...this.keep.animals(p.x, p.y)].some(a => meets(a, b))) { p.on = false; p.el.hidden = true; continue; }
      p.el.style.transform = `translate(${(q.x + p.dx).toFixed(1)}px,${(q.y + p.dy - lift).toFixed(1)}px) translate(-50%,-50%)`; p.el.style.opacity = String(k > 0.7 ? (1 - k) / 0.3 : 1);
    }
  }
  clear() { for (const p of this.pool) { p.on = false; p.el.hidden = true; } }
}
/** Now and then you overhear somebody. Two at most, one on a phone, and never the same party twice running. */
class Bubbles {
  el = h('div', { class: 'bubbles', 'aria-hidden': 'true' }); private live: { el: HTMLElement; group: number; t: number; w: number; h: number; spot: Spot; moved: boolean }[] = []; private wait = 2; private last = -1;
  constructor(private app: App, private keep: Keepoff) {}
  offer(group: number, text: string, tone: -1 | 0 | 1) {
    if (this.wait > 0 || this.live.length >= (this.keep.phone ? 1 : 2) || group === this.last || !text || this.app.tools.tool) return; const g = this.app.sim().d.byId.group(group); if (!g) return;
    // Ignore groups clearly outside the view before measuring any text.
    const here = this.app.game.view.project(g.x, g.y, 0.8), p = this.keep.page;
    if (here.x < p.l-90 || here.x > p.r+90 || here.y < p.t-90 || here.y > p.b+90) return;
    const el = h('button', { class: `bubble b${tone}`, tabindex: '-1', onclick: () => this.app.show({ type: 'guest', id: group }) }, h('span', null, text)); this.el.append(el);
    const w = el.offsetWidth, hh = el.offsetHeight, spot = this.find(g, w, hh); if (!spot) { el.remove(); this.wait = 0.5; return; }
    this.live.push({ el, group, t: 0, w, h: hh, spot, moved: false }); this.last = group; this.wait = 3.5; this.put(el, spot);
  }
  /** Head and feet of a party on the screen. */
  private ends(g: { x: number; y: number }) { const v = this.app.game.view; return [v.project(g.x, g.y, 0.8), v.project(g.x, g.y)] as const; }
  /** A place to say it where all of it can be read, and no animal is behind it. It leans away from the exhibit they are looking at. */
  private find(g: GuestGroup, w: number, hh: number, me = -1): Spot | null {
    const e = g.goal.type === 'exhibit' ? this.app.sim().d.byId.exhibit(g.goal.id) : undefined, c = e && centreOf(this.app.sim(), e), [head, foot] = this.ends(g);
    return clearSpot(spots(head, foot, w, hh, c && this.app.game.view.project(c.x, c.y)), w, hh, this.keep.page, [...this.keep.animals(g.x, g.y, 10), ...this.keep.panels, ...this.boxes(me).map(b => grow(b, 6))]);
  }
  private put(el: HTMLElement, s: Spot) { el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`; if(el.dataset.side!==s.side)el.dataset.side = s.side; el.style.setProperty('--tail', `${Math.round(s.tail)}px`); }
  /** People walk and so do animals. A remark that is in the way moves over once, and after that it has been said. */
  frame(dt: number) {
    this.wait -= dt; if (!this.live.length) return;
    this.live = this.live.filter(l => {
      l.t += dt; const g = this.app.game.sim?.d.byId.group(l.group), gone = () => { l.el.remove(); return false; }; if (!g || l.t > 4.5) return gone();
      const s = spotAt(l.spot.side, l.spot.slide, ...this.ends(g), l.w, l.h), b = spotBox(s, l.w, l.h); l.spot = s;
      if (!within(b, this.keep.page) || [...this.keep.animals(g.x, g.y), ...this.keep.panels].some(f => meets(f, b))) { const to = l.moved ? null : this.find(g, l.w, l.h, l.group); if (!to) return gone(); l.spot = to; l.moved = true; }
      this.put(l.el, l.spot); return true;
    });
  }
  boxes(but = -1): Box[] { return this.live.filter(l => l.group !== but).map(l => spotBox(l.spot, l.w, l.h)); }
  clear() { for (const l of this.live) l.el.remove(); this.live = []; }
}
