// The build dock: category rail, a shelf of items with live portraits, the particulars of whichever is in hand, and the tool strip.
import { h, Binds, segmented, fill } from './dom.ts';
import { icon } from './icons.ts';
import { btn, iconBtn, speciesOf } from './parts.ts';
import { allItems, CATEGORIES, lockReason, matches, suits, type Item } from './catalogue.ts';
import type { App, Category } from './app.ts';
import { foreCard, type Brush, type ClearWhat, type Sex, type Tool } from './tools.ts';
import type { Ref, SpeciesDef, SpeciesId } from '../core/types.ts';
import { savePrefs } from './prefs.ts';
import { FACING, inline } from './text.ts';

const CLEAR: { v: ClearWhat; name: string; blurb: string }[] = [
  { v: 'all', name: 'Everything', blurb: 'Plants, buildings and paths go. Fences and animals stay.' }, { v: 'props', name: 'Plants', blurb: 'Plants and rocks only.' },
  { v: 'buildings', name: 'Buildings', blurb: 'Half the price comes back.' }, { v: 'paths', name: 'Paths', blurb: 'Lift the paving, keep the ground.' }, { v: 'barriers', name: 'Fences', blurb: 'Click one length, or drag a box around several. Mind what is inside.' },
];

export class Dock {
  b: Binds; el: HTMLElement; cam: HTMLElement; tray: HTMLElement; private cat: Category | null = null; private group = ''; private q = ''; private suitsOn = false; private item: Item | null = null; private peek: Item | null = null;
  private shelf: HTMLElement; private sheet: HTMLElement; private strip: HTMLElement; private hand: HTMLElement; private handSince = 0; private filters: HTMLElement; private search: HTMLInputElement;
  private cards = new Map<string, { el: HTMLElement; b: Binds }>(); private shown = ''; private sheetKey = ''; private stripB = new Binds(); private stripKey = ''; private sheetB = new Binds();

  constructor(private app: App, overlayPop: (from: HTMLElement) => void, toggleMap: () => void) {
    this.b = new Binds(() => !!app.game.sim);
    const cats = h('nav', { class: 'cats', 'aria-label': 'Build' }, CATEGORIES.map(c => {
      const x = h('button', { class: `cat cat-${c.id}`, 'data-coach': 'cat-' + c.id, onclick: (e: MouseEvent) => { const same = this.cat === c.id, folded = same && !this.tray.hidden && !this.tray.offsetHeight; app.sfx(same && !folded ? 'close' : 'open'); app.root.classList.remove('fold'); if (folded) this.showTray(); else app.dock(same ? null : c.id); if (!e.detail && this.cat && !this.tray.hidden) this.shelf.querySelector<HTMLElement>('.card')?.focus(); }, title: c.name }, icon(c.icon), h('span', { class: 'long' }, c.name), h('span', { class: 'short', 'aria-hidden': 'true' }, c.short));
      this.b.attr(x, 'aria-pressed', () => String(this.cat === c.id)); return x;
    }));
    const undo = iconBtn('undo', 'Undo the last piece of building (Ctrl Z)', () => app.tools.undo());
    this.b.attr(undo, 'aria-disabled', () => String(!app.sim().canUndo())); for (const a of ['title', 'aria-label']) this.b.attr(undo, a, () => `Undo ${app.tools.undoing() || 'the last piece of building'} (Ctrl Z)`);
    const over = iconBtn('layers', 'Overlays (O)', e => overlayPop(e.currentTarget as HTMLElement)); over.dataset.coach = 'overlay'; this.b.attr(over, 'aria-pressed', () => String(app.overlay() !== 'none'));
    const clear = iconBtn('spade', 'Clear', () => { app.sfx('open'); app.dock('clear'); }, 'cam-clear'); clear.dataset.coach = 'cat-clear';
    const map = iconBtn('map', 'Map (M)', () => { app.sfx('click'); toggleMap(); }, 'cam-map'); this.b.attr(map, 'aria-pressed', () => String(app.prefs.map));
    const v = app.game.view;
    this.cam = h('div', { class: 'cam', role: 'group', 'aria-label': 'View' }, undo, clear, over, map, iconBtn('turnLeft', 'Turn the view left (Q)', () => v.rotate(-1)), iconBtn('turnRight', 'Turn the view right (E)', () => v.rotate(1)), iconBtn('minus', 'Zoom out', () => v.zoomBy(0.8), 'cam-zoom'), iconBtn('plus', 'Zoom in', () => v.zoomBy(1.25), 'cam-zoom'));
    this.search = h('input', { type: 'search', placeholder: 'Find', 'aria-label': 'Search the catalog', autocomplete: 'off', spellcheck: 'false', oninput: () => { this.q = this.search.value.trim(); this.fillShelf(); } });
    this.filters = h('div', { class: 'filters', role: 'group', 'aria-label': 'Filter' });
    this.shelf = h('div', { class: 'shelf', role: 'listbox', 'aria-label': 'Items', onkeydown: (e: KeyboardEvent) => this.shelfKey(e) });
    this.shelf.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { this.shelf.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    this.shelf.addEventListener('pointerleave', () => { this.peek = null; this.drawSheet(); });
    this.sheet = h('aside', { class: 'sheet', 'aria-live': 'polite' });
    this.tray = h('div', { class: 'tray', hidden: true }, h('div', { class: 'tray-top' }, this.filters, h('label', { class: 'find' }, icon('search'), this.search), iconBtn('close', 'Close the catalog', () => { app.sfx('close'); app.dock(null); }, 'tray-x')), h('div', { class: 'tray-main' }, this.sheet, this.shelf));
    this.strip = h('div', { class: 'strip-tool', hidden: true, role: 'toolbar', 'aria-label': 'Tool' });
    this.hand = h('div', { class: 'strip hand', hidden: true }, h('div', { class: 'strip-main' }, h('span', { class: 'strip-ic t-info' }, icon('move')), h('span', { class: 'strip-t', role: 'status' })), iconBtn('close', 'Dismiss', () => this.learned(), 'strip-x'));
    this.el = h('footer', { class: 'dock' }, this.hand, this.strip, this.tray, h('div', { class: 'dock-bar' }, cats, this.cam));
    app.tools.onChange(() => { this.syncTool(); });
  }
  category() { return this.cat; }
  /** Bring the catalog back. A phone has no room for it beside a tool, so there the tool goes back on the shelf. */
  private showTray() { this.app.root.classList.remove('fold'); if (!this.tray.offsetHeight) this.app.tools.set(null); }
  open(cat: Category | null, itemKey?: string, suited = false) {
    const same = cat === this.cat; if (!same) { this.group = ''; this.q = this.search.value = ''; this.suitsOn = false; this.peek = null; }
    this.cat = cat; this.tray.hidden = !cat || cat === 'clear'; this.app.root.classList.toggle('dock-open', !!cat && cat !== 'clear');
    if (!cat) { this.item = null; this.app.tools.set(null); }
    else if (cat === 'clear') { this.item = null; if (itemKey) this.app.tools.setOpts({ clear: itemKey.slice(2) as ClearWhat }); this.app.tools.set({ kind: 'clear' }); }
    else {
      if (!same) { const on = this.app.selected(), at = on?.type === 'exhibit' ? this.app.sim().d.byId.exhibit(on.id) : undefined; if (cat === 'animals' && at?.tank) this.group = 'marine'; this.item = null; this.app.tools.set(null); if (window.matchMedia('(min-width: 720px)').matches) setTimeout(() => this.shelf.scrollTo({ left: 0 })); }
      if (suited) { this.suitsOn = !!this.client(); this.group = ''; }
      this.shown = ''; this.fillFilters(); this.fillShelf(); if (itemKey) { const it = allItems().find(i => i.key === itemKey); if (it) this.pickItem(it); }
    }
    this.sheetKey = ''; this.drawSheet(); this.b.update();
  }
  /** The species the player is working for: whatever is selected, or lives in the selected yard. */
  private client(): SpeciesDef | null {
    const s = this.app.sim(), r: Ref | null = this.app.selected(); if (!r) return null;
    let id: SpeciesId | undefined; if (r.type === 'animal') id = s.d.byId.animal(r.id)?.species; else if (r.type === 'exhibit') id = s.d.animalsIn(r.id)[0]?.species;
    return id ? speciesOf(id) ?? null : null;
  }
  private fillFilters() {
    const c = CATEGORIES.find(x => x.id === this.cat); if (!c) return;
    const chip = (name: string, on: () => boolean, set: () => void) => { const x = h('button', { class: 'chip', 'aria-pressed': String(on()), onclick: () => { set(); this.app.sfx('click'); this.fillFilters(); this.fillShelf(); } }, name); return x; };
    const who = this.client(), kids: HTMLElement[] = [];
    const groups = c.groups;
    if (groups.length) kids.push(chip('All', () => !this.group && !this.suitsOn, () => { this.group = ''; this.suitsOn = false; }));
    if (who && this.cat !== 'animals' && this.cat !== 'staff' && this.cat !== 'paths') { if (!groups.length) kids.push(chip('All', () => !this.suitsOn, () => { this.suitsOn = false; })); kids.push(chip(`Suits ${inline(who.name)}`, () => this.suitsOn, () => { this.suitsOn = !this.suitsOn; this.group = ''; })); }
    for (const [id, name] of groups) kids.push(chip(name, () => this.group === id, () => { this.group = this.group === id ? '' : id; this.suitsOn = false; }));
    this.filters.dataset.hint = kids.length ? '' : '1'; fill(this.filters, kids.length ? kids : h('p', null, HINT[c.id])); this.filters.dataset.who = who?.id ?? '';
  }
  private visible(): Item[] {
    const sim = this.app.sim(), who = this.suitsOn ? this.client() : null;
    let list = allItems(); const only = sim.scenario.only;
    if (this.q) list = list.filter(i => matches(i, this.q));
    else { list = list.filter(i => i.cat === this.cat); if (this.group) list = list.filter(i => i.groups.includes(this.group)); if (who) list = list.filter(i => suits(i, who)); }
    if (only) list = list.filter(i => !i.species || only.includes(i.species));
    return list.map((i, n) => ({ i, n, lock: lockReason(sim, i) ? 1 : 0 })).sort((a, b) => a.lock - b.lock || a.n - b.n).map(x => x.i);
  }
  private card(it: Item) {
    let c = this.cards.get(it.key); if (c) return c;
    const b = new Binds(), app = this.app, el = h('button', { class: `card card-${it.cat}`, role: 'option', 'data-coach': 'item-' + it.key, onclick: (e: MouseEvent) => this.tap(it, !e.detail), onpointerenter: (e: PointerEvent) => { if (e.pointerType === 'mouse') { this.peek = it; this.drawSheet(); } }, onfocus: () => { this.peek = it; this.drawSheet(); } },
      h('span', { class: 'pic' }, 'icon' in it.pic ? icon(it.pic.icon) : app.portrait(it.pic.kind, it.pic.id), icon('lock', 'pic-lock')), h('span', { class: 'card-n' }, it.name), h('span', { class: 'card-c' }, it.cost));
    b.cls(el, 'locked', () => !!lockReason(app.sim(), it)); b.cls(el, 'dear', () => it.price > 0 && !app.sim().state.freeBuild && app.sim().state.money < it.price);
    b.attr(el, 'aria-selected', () => String(this.item?.key === it.key)); b.attr(el, 'aria-label', () => `${it.name}, ${it.cost}${lockReason(app.sim(), it) ? ', locked' : ''}`);
    c = { el, b }; this.cards.set(it.key, c); return c;
  }
  private fillShelf() {
    const list = this.visible(), key = list.map(i => i.key).join(); if (key === this.shown) return; this.shown = key;
    fill(this.shelf, list.length ? list.map(i => this.card(i).el) : h('p', { class: 'empty' }, this.q ? `Nothing in the catalog is called "${this.q}".` : 'Nothing here suits. Try another filter.'));
    this.shelf.scrollLeft = 0; for (const i of list) this.card(i).b.update();
  }
  /** `byKey`: a click that no pointer made. */
  private tap(it: Item, byKey: boolean) { if (this.item?.key === it.key && this.app.tools.tool) { this.app.sfx('close'); this.app.tools.set(null); return; } this.pickItem(it, byKey); }
  private pickItem(it: Item, byKey = false) {
    const lock = lockReason(this.app.sim(), it); this.item = it; this.peek = null;
    if (lock) { this.app.sfx('deny'); this.app.tools.set(null); this.item = it; this.drawSheet(); this.app.root.classList.add('show-sheet'); return; }
    this.app.root.classList.remove('show-sheet'); this.app.sfx(it.species ? 'animal' : 'click', it.species ? { species: it.species } : undefined); this.app.tools.set(it.tool); this.drawSheet();
    const at = document.activeElement; if (at instanceof HTMLElement && at.matches('.card')) at.blur(); if (byKey) this.app.tools.step(null);   // the arrows are for the ground now
  }
  private shelfKey(e: KeyboardEvent) { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; const c = [...this.shelf.querySelectorAll<HTMLElement>('.card')], i = c.indexOf(document.activeElement as HTMLElement); if (i < 0) return; e.preventDefault(); e.stopPropagation(); c[(i + d + c.length) % c.length].focus(); }

  private drawSheet() {
    const it = this.peek ?? this.item, lock = it ? lockReason(this.app.sim(), it) : '', key = `${this.cat}|${it?.key ?? ''}|${lock}`; if (key === this.sheetKey) return; this.sheetKey = key; this.sheetB = new Binds();
    const c = CATEGORIES.find(x => x.id === this.cat);
    if (!it) { fill(this.sheet, h('h2', null, c?.name ?? ''), h('p', { class: 'dim' }, this.cat ? this.filters.dataset.hint ? 'Pick one to read about it.' : HINT[this.cat] : '')); return; }
    fill(this.sheet, h('div', { class: 'sheet-head' }, h('h2', null, it.name), h('b', { class: 'cost' }, it.cost)), h('div', null, h('p', null, it.blurb), (lock || it.species) && h('div', { class: 'sheet-more' }, lock && h('div', { class: 'lock' }, icon('lock'), h('span', null, lock), it.research && !this.app.sim().unlocked({ research: it.research }) && btn('Open research', () => this.app.book('research', it.research), { kind: 'plain' })),
      it.species && btn('Read its card', () => this.app.book('species', it.species), { kind: 'quiet', icon: 'paw' }))), h('ul', null, it.facts.map(f => h('li', null, f))));
  }

  /* ---- tool strip ---- */
  /** With a tool in hand a drag no longer moves the view. That is said once, over the tool strip, until it is dismissed or done, or the tool has been put away after time enough to read it. */
  private drawHand() {
    const { tools: T, prefs } = this.app, out = !!T.tool; if (prefs.handTip) return;
    if (out && this.hand.hidden) { this.handSince = performance.now(); this.hand.hidden = false; this.app.root.classList.add('has-hand'); }
    if (T.shifted || (!out && !this.hand.hidden && performance.now() - this.handSince > 6000)) { this.learned(); return; } if (!out) { this.putHand(); return; }
    const text = T.byKey() ? 'The arrow keys move the tool now. W, A, S and D still move the view.' : T.touch ? 'One finger works the tool now. Two fingers move the view.' : 'A drag works the tool now. To move the view, hold Space and drag, or drag with the right button.', t = this.hand.querySelector('.strip-t')!; if (t.textContent !== text) t.textContent = text;
  }
  private putHand() { this.hand.hidden = true; this.app.root.classList.remove('has-hand'); }
  private learned() { this.app.prefs.handTip = true; savePrefs(this.app.prefs); this.putHand(); }
  private syncTool() {
    const t = this.app.tools.tool, it = t && allItems().find(i => JSON.stringify(i.tool) === JSON.stringify(t));
    if (!t && this.cat === 'clear') { this.cat = null; this.app.root.classList.remove('dock-open'); }
    this.item = it ?? (t ? null : this.item && lockReason(this.app.sim(), this.item) ? this.item : null);
    this.drawStrip(t); this.drawHand(); this.drawSheet(); this.refreshCards(); this.b.update();
  }
  private title(t: Tool): string { const s = this.app.sim(); return t.kind === 'clear' ? 'Clear' : t.kind === 'gate' ? 'Move the gate' : t.kind === 'moveAnimal' ? `Move ${s.d.byId.animal(t.animal)?.name ?? 'animal'}` : t.kind === 'moveStaff' ? `Send ${s.d.byId.staff(t.staff)?.name ?? 'staff'}` : allItems().find(i => JSON.stringify(i.tool) === JSON.stringify(t.kind === 'building' ? { kind: t.kind, id: t.id } : t))?.name ?? ''; }
  private drawStrip(t: Tool | null) {
    const T = this.app.tools, key = t ? `${JSON.stringify(t)}|${T.waiting()}` : ''; this.strip.hidden = !t; if (key === this.stripKey) { this.stripB.update(); return; } this.stripKey = key; if (!t) { fill(this.strip); return; }
    const b = this.stripB = new Binds(), o = T.opts, kids: (HTMLElement | null)[] = [];
    const brushes = <B extends Brush>(v: B[], get: () => B, set: (x: B) => void) => segmented(b, 'Brush size', v.map(x => ({ v: x, text: x === 'yard' ? 'Whole yard' : x === 'rect' ? 'Box' : String(x), title: x === 'yard' ? 'Cover the yard you click in' : x === 'rect' ? 'Drag a box and fill it' : `${x} by ${x} tiles` })), get, set);
    if (t.kind === 'barrier') kids.push(segmented(b, 'How to draw', [{ v: 'run' as const, text: [icon('line'), 'Line'] }, { v: 'yard' as const, text: [icon('yard'), 'Whole yard'] }], () => o.barrier, v => T.setOpts({ barrier: v })), b.text(h('span', { class: 'tip' }), () => o.barrier === 'yard' ? 'Drag from corner to corner. The fence closes itself.' : 'Drag along the tile edges. It turns one corner.'));
    if (t.kind === 'terrain') kids.push(brushes<Brush>(['yard', 1, 2, 3, 5, 'rect'], () => o.brush, x => T.setOpts({ brush: x, brushSet: true })), b.text(h('span', { class: 'tip' }), () => o.brush === 'yard' ? 'Click inside a yard to cover all of it.' : 'Drag to paint.'));
    if (t.kind === 'sculpt') kids.push(segmented(b, 'What to do', [{ v: 'raise' as const, text: icon('raise'), title: 'Raise' }, { v: 'lower' as const, text: icon('lower'), title: 'Lower' }, { v: 'level' as const, text: icon('flat'), title: 'Level' }], () => t.op, v => T.set({ kind: 'sculpt', op: v })), brushes<typeof o.dig>([1, 2, 3, 5, 'rect'], () => o.dig, x => T.setOpts({ dig: x })));
    if (t.kind === 'path') kids.push(segmented(b, 'Width', ([1, 2, 3] as const).map(v => ({ v, text: String(v), title: `${v} wide` })), () => o.pathWidth, v => T.setOpts({ pathWidth: v })), h('span', { class: 'tip' }, 'Drag to lay a run. It turns one corner.'));
    if (t.kind === 'prop') { kids.push(segmented(b, 'Planting', [{ v: false, text: 'One by one' }, { v: true, text: [icon('scatter'), 'Scatter'] }], () => o.scatter, v => T.setOpts({ scatter: v })), b.show(segmented(b, 'Scatter size', ([3, 5, 7] as const).map(v => ({ v, text: String(v), title: `${v} by ${v} tiles` })), () => o.scatterBrush, v => T.setOpts({ scatterBrush: v })), () => o.scatter)); }
    if (t.kind === 'building') kids.push(btn('Turn', () => T.rotate(1), { icon: 'turnRight', title: 'Turn it (R)' }), b.text(h('span', { class: 'tip' }), () => `Its front faces ${FACING[o.rot]}.`));
    if (t.kind === 'animal') kids.push(segmented(b, 'Sex', [{ v: 'm' as Sex, text: [icon('male'), 'Male'] }, { v: 'f' as Sex, text: [icon('female'), 'Female'] }, { v: 'pair' as Sex, text: [icon('pair'), 'Pair'] }], () => o.sex, v => T.setOpts({ sex: v })), h('span', { class: 'tip' }, 'Point at a yard to see how it would suit. The dealer takes no returns.'));
    if (t.kind === 'clear') kids.push(segmented(b, 'What to clear', CLEAR.map(c => ({ v: c.v, text: c.name, title: c.blurb })), () => o.clear, v => T.setOpts({ clear: v })), b.text(h('span', { class: 'tip' }), () => CLEAR.find(c => c.v === o.clear)!.blurb));
    if (t.kind === 'gate') kids.push(h('span', { class: 'tip' }, 'Click a length of this yard\'s fence.')); if (t.kind === 'moveAnimal') kids.push(h('span', { class: 'tip' }, 'Click the yard it should go to.')); if (t.kind === 'moveStaff' || t.kind === 'staff') kids.push(h('span', { class: 'tip' }, 'Click where they should stand.'));
    const it = allItems().find(i => JSON.stringify(i.tool) === JSON.stringify(t));
    fill(this.strip, h('div', { class: 'tool-id' }, it && !('icon' in it.pic) ? this.app.portrait(it.pic.kind, it.pic.id, 'tool-pic') : null, h('b', null, this.title(t)), it && h('small', null, it.cost)), it && !T.waiting() && h('p', { class: 'tool-about' }, it.blurb), h('div', { class: 'tool-opts' }, kids),
      T.waiting() && this.confirmBox(b), h('div', { class: 'tool-end' }, iconBtn('undo', 'Undo', () => this.app.tools.undo(), 'tool-undo'), this.cat && this.cat !== 'clear' && btn('Catalog', () => { this.app.sfx('open'); this.showTray(); }, { icon: 'up', cls: 'tool-more' }), btn('Done', () => { this.app.sfx('close'); T.set(null); }, { title: 'Put the tool away (Escape)', cls: 'tool-done' })));
  }
  /** On a touch screen: the same reading the cursor tag gives, and a button to say yes. */
  private confirmBox(b: Binds): HTMLElement {
    const r = () => this.app.tools.readout, yes = btn('Place it here', () => { this.app.tools.commit(); }, { kind: 'main', cls: 'place' });
    b.attr(yes, 'aria-disabled', () => String(!r().ready));
    return h('div', { class: 'confirm' }, h('div', { class: 'confirm-t' }, b.text(h('b'), () => `${r().note}. ${r().cost}`), b.text(h('small'), () => r().bad || r().warn || (r().forecast ? '' : 'Tap elsewhere to move it.')), b.swap(h('div'), () => JSON.stringify(r().bad ? null : r().forecast), () => !r().bad && r().forecast ? foreCard(r().forecast!) : null)), yes);
  }
  private refreshCards() { for (const k of this.shown.split(',')) this.cards.get(k)?.b.update(); }
  update() {
    this.b.update(); this.drawHand(); if (!this.cat) { if (this.app.tools.tool) this.drawStrip(this.app.tools.tool); return; }
    this.drawStrip(this.app.tools.tool); this.sheetB.update(); this.refreshCards(); this.drawSheet();
    if (!this.tray.hidden && (this.client()?.id ?? '') !== this.filters.dataset.who && !this.filters.matches(':hover')) this.fillFilters();
  }
  reset() { this.cards.clear(); this.shown = ''; this.sheetKey = ''; this.open(null); }
}
const HINT: Record<Category, string> = {
  barriers: 'Close a loop and it becomes a yard, with a service gate and a name. What the fence lets through decides how much the animal feels the crowd.',
  ground: 'Each species asks for its own mix of ground. Water counts too.', paths: 'Visitors walk on paths and nowhere else. Where a path runs is where people stand and look.',
  plants: 'Cover is where an animal goes to be left alone. Plant the back of a yard and leave the front open.', buildings: 'The front has to touch a path. Benches, bins and lamps stand on one.',
  animals: 'Pick a species, then point at a yard. You will see how it would suit before you pay.', staff: 'Nobody gets fed without a keeper.', clear: '',
};
