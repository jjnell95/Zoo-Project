import { Comparison } from './species-compare.ts';
import type { Dialogs } from './dialogs.ts';
import { CatalogCursor } from './catalog-cursor.ts';
import { affordable, facetNames, inScope, queryItems, type CatalogQuery, type Facets } from './catalog-query.ts';
import { facetSheet } from './catalog-facets.ts';
import { deskHint, modKey } from './shortcuts.ts';
import { plantForms } from './plant-forms.ts';
import { RIDGES, FINISHES } from '../sim/mountains.ts';
// The left side: four big picture buttons, the small ones under them, and the catalog panel they open. With a tool in hand and no room
// for the panel (a phone), or for a tool that came from somewhere else, a card at the foot of the picture says what it does.
import { canDesign } from '../content/architecture.ts';
import { h, Binds, isPhone, segmented, fill } from './dom.ts';
import { face, icon } from './icons.ts';
import { btn, guestFace, iconBtn, refPoint, speciesName, speciesOf, tabStrip } from './parts.ts';
import { PANELS, TABS, allItems, departments, everyItem, fans, favorites, itemOf, itemOfTool, lockReason, opinionOn, panelOf, suits, tabName, type Item, type Pic } from './catalogue.ts';
import type { App, Category, PanelId } from './app.ts';
import { foreCard, PLANT_SIZES, poseable, type Brush, type ClearWhat, type Sex, type Tool } from './tools.ts';
import { PATH_MODES } from './path-draw.ts';
import { BENDS } from './curve.ts';
import { BRUSH_SHAPES } from './brush-shape.ts';
import { PaintShop, coatRows } from './paint-shop.ts';
import { LANDSCAPES } from '../content/wilds.ts';
import { landscapeMix } from './planting.ts';
import { BUILDINGS, EDGINGS, EDGING_IDS, SPECIES } from '../content/index.ts';
import type { EdgingId } from '../core/types.ts';
import { codeCard, joinFences, printOptions, shelfOf, SHELVES } from './print-options.ts';
import { BIOME, money } from './text.ts';
import { canAdoptFamily, familySize, groupSize } from '../sim/adoption.ts';
import { groupWords } from './group-counts.ts';
import { dimensions, starterGroup } from '../sim/habitats.ts';
import { colorsFor } from '../core/animal-colors.ts';
import { sitter } from './animal-study.ts';
import { careCard } from './care-preview.ts';
import { spoken } from '../sim/animal-names.ts';
import { CatalogPicks } from './picks.ts';
import { AWARDS, type AwardDef } from '../content/awards.ts';
import { progressWords } from './award-words.ts';
import { awardPicker } from './trophies.ts';
import { isTrophy } from '../sim/trophies.ts';
import { api } from './simapi.ts';

const CLEAR: { v: ClearWhat; name: string; pic: Item['pic']; blurb: string }[] = [
  { v: 'all', name: 'Everything', pic: { icon: 'trash' }, blurb: 'Plants, paths and buildings go. Fences and animals stay.' }, { v: 'props', name: 'Plants and rocks', pic: { kind: 'prop', id: 'acacia' }, blurb: 'Trees, plants and rocks only.' },
  { v: 'buildings', name: 'Buildings', pic: { kind: 'building', id: 'snack_kiosk' }, blurb: 'You get half the price back.' }, { v: 'paths', name: 'Paths', pic: { kind: 'path', id: 'brick' }, blurb: 'Takes up paths and leaves everything else.' }, { v: 'barriers', name: 'Fences', pic: { kind: 'barrier', id: 'chain_link' }, blurb: 'Click one piece, or drag a box around several. Watch the animals!' },
];
const BIG: Record<PanelId, { pics: Pic[]; title: string }> = {
  build: { pics: [{ kind: 'prop', id: 'acacia' }, { kind: 'barrier', id: 'heavy_timber' }], title: 'Fences, paths, plants and land' }, adopt: { pics: [{ kind: 'species', id: 'lion' }], title: 'Animals, shelters and toys' },
  buildings: { pics: [{ kind: 'building', id: 'snack_kiosk' }], title: 'Food, shops, restrooms and scenery' }, staff: { pics: [{ kind: 'staff', id: 'keeper' }], title: 'Zookeepers and other helpers' },
};
const HOTKEYS = { build: 'B', adopt: 'L', buildings: 'H', staff: 'N' };
/** Shortcuts to the most frequently switched tabs, also available from the regular catalog. */
const QUICK: [Category, string, string, Pic][] = [
  ['barriers', 'Fence', 'B', { kind: 'barrier', id: 'split_rail' }],
  ['paths', 'Path', 'Y', { kind: 'path', id: 'brick' }],
  ['ground', 'Land', 'T', { kind: 'terrain', id: 'meadow' }],
  ['plants', 'Trees', 'J', { kind: 'prop', id: 'oak' }],
  ['ocean', 'Marine', 'U', { kind: 'species', id: 'dolphin' }],
  ['dinos', 'Dinos', 'I', { kind: 'species', id: 'triceratops' }],
];
/** Where the player was in one tab of the catalog: the search, the two filters, how far down the list they were and what they had picked. */
type Place = { scope: string; facets: Facets; cursor: string; q: string; group: string; sort: string; scroll: number; item: string | null; folded: boolean };
const picOf = (app: App, p: Item['pic'], cls = '') => 'icon' in p ? icon(p.icon, 'pic-ic') : p.by ? h('span', { class: 'pic-group' }, [...p.by, p].map(q => app.portrait(q.kind, q.id))) : app.portrait(p.kind, p.id, cls);

/** The picture of an item: a blueprint shows the design itself. */
const showOf = (app: App, it: Item, cls = '') => it.print ? app.design(it.print, cls) : picOf(app, it.pic, cls);

export class Dock {
  side: HTMLElement; panel: HTMLElement; card: HTMLElement; smalls: HTMLElement;
  private b: Binds; private cat: Category | null = null; private last: Partial<Record<PanelId, Category>> = {}; private item: Item | null = null; private peek: Item | null = null; private likedOnly = false; private q = '';
  private mem: Partial<Record<Category, Place>> = {}; private kept: Item | null = null; private at = 0;   // each tab's place, what was in hand when it was left, and how far down its list is now
  private picks = new CatalogPicks();
  private findButton = iconBtn('search', 'Find something', () => this.finding(this.find.hidden), 'head-b head-find');
  private shop: PaintShop;   // what the Colors tab holds in place of a list
  private compare: Comparison;
  private cursor: CatalogCursor;
  private facets: Facets = {};
  private facetStamp = '';
  private scope = h('select', { 'aria-label':'Search scope', onchange:()=>this.fillGrid() },
    h('option',{value:'all'},'All tabs'), h('option',{value:'wildlife'},'All wildlife'),
    ...TABS.filter(t => t.id !== 'colors').map(t=>h('option',{value:t.id},t.name)));
  private counts = h('span',{class:'cq-count',role:'status','aria-live':'polite'});
  private active = h('span',{class:'cq-active'});
  private advanced = iconBtn('sliders','More filters',()=>facetSheet(this.app,this.dialogs,this.facets,
    draft => this.visible(draft).length, draft => { this.facets = draft; this.facetStamp = ''; this.fillGrid(); }), 'cq-more');
  private group = h('select', { 'aria-label': 'Filter catalog', onchange: () => {
    this.app.sfx('click');
    if (!this.q && this.cat === 'ocean' && this.group.value === 'Ancient seas') {
      this.group.value = '';   // the ocean tab has no such cards of its own to come back to
      this.app.dock('dinos');
      // An explicit shortcut takes precedence over this tab's saved search.
      if (!this.find.hidden) this.finding(false);
      this.facets = {}; this.group.value = 'Ancient seas';
    }
    this.fillGrid();
  } });
  private sort = h('select', { 'aria-label': 'Sort catalog', onchange: () => this.fillGrid() },
    h('option', { value: '' }, 'Default'), h('option', { value: 'abc' }, 'A to Z'), h('option', { value: 'price' }, 'Price'));
  private again = btn('Reset', () => this.clearQuery(), { cls: 'unfilter', title: 'Show everything in the usual order' });
  private projects = h('div',{class:'projects',hidden:true},
    btn('Workshop',()=>this.app.workshop(),{icon:'house',title:deskHint('workshop'),cls:'open-workshop'}),
    btn('Exhibit walk',()=>this.app.habitat(undefined,undefined,'walk'),{icon:'paw',title:deskHint('walk'),cls:'open-walk'}),
    btn('Path gardens',()=>this.app.pathGardens(),{icon:'leaf',title:'Plant the edges of one walk or the whole park',cls:'open-gardens'}),
    btn('Plazas',()=>this.app.plaza(),{icon:'grid',title:deskHint('plaza'),cls:'open-plaza'}),
    btn('Transport',()=>this.app.transport(),{icon:'train',title:deskHint('transport'),cls:'open-transport'}));
  private filters = h('div', { class: 'departments cq', hidden: true },
    h('div',{class:'cq-choices'},this.group, this.sort, this.advanced),
    h('div',{class:'cq-row'},this.scope,this.counts,this.again),this.active);
  /** The award whose missing animals fill the list, whatever tab they are sold under. */
  private wanted: AwardDef | undefined;
  private lacks = h('div', { class: 'found lacks', hidden: true }); private lacksB = new Binds();
  private title = h('h2', { class: 'sign' }); private strip = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Kind' }); private likes = h('div', { class: 'likes-bar' }); private grid: HTMLElement; private det = h('aside', { class: 'det', 'aria-live': 'polite' }); private search: HTMLInputElement; private find: HTMLElement;
  private cards = new Map<string, { el: HTMLElement; b: Binds; print?: Item['print'] }>(); private shown = ''; private detKey = ''; private detB = new Binds(); private cardKey = ''; private cardB = new Binds(); private likesKey = '';

  constructor(private app: App, private dialogs: Dialogs, extra: HTMLElement[]) {
    this.compare = new Comparison(app,dialogs);
    const b = this.b = new Binds(() => !!app.game.sim); this.shop = new PaintShop(app);
    const bigs = PANELS.map(p => {
      const x = h('button', { class: `big big-${p.id}`, title: BIG[p.id].title + ' (' + HOTKEYS[p.id] + ')', onclick: () => { if (this.trayOpen() && this.cat && panelOf(this.cat)?.id === p.id) { this.finding(false); app.sfx('click'); return; } const open = !!this.cat && panelOf(this.cat)?.id === p.id && !this.panel.hidden && this.panel.offsetHeight > 0; app.sfx(open ? 'close' : 'open'); if (open) app.dock(null); else { app.root.classList.remove('fold'); app.dock(this.last[p.id] ?? p.tabs[0].id); } } },
        h('span', { class: 'big-pic' }, BIG[p.id].pics.map(q => app.portrait(q.kind, q.id))), h('b', null, p.name));
      b.attr(x, 'aria-pressed', () => String(!!this.cat && !this.trayOpen() && panelOf(this.cat)?.id === p.id));
      b.attr(x, 'data-coach', () => this.cat && panelOf(this.cat)?.id === p.id ? `panel-${p.id}` : p.tabs.map(t => 'cat-' + t.id).join(' ')); return x;
    });
    const undo = iconBtn('undo', `Undo (${modKey()} Z)`, () => app.tools.undo(), 'sm'); b.attr(undo, 'aria-disabled', () => String(!app.tools.invoice && !app.sim().canUndo())); b.attr(undo, 'aria-label', () => { const u = app.tools.undoing(); return u ? `Undo ${u} (${modKey()} Z)` : `Undo (${modKey()} Z)`; }); undo.removeAttribute('title');
    const redo = iconBtn('redo', `Redo (${modKey()} Y)`, () => app.tools.redo(), 'sm'); b.attr(redo, 'aria-disabled', () => String(!app.tools.canRedo())); b.attr(redo, 'aria-label', () => { const u = app.tools.redoing(); return u ? `Put back ${u} (${modKey()} Y)` : `Redo (${modKey()} Y)`; }); redo.removeAttribute('title');
    const copying = () => { const t = app.tools.tool; return t?.kind === 'copy' || t?.kind === 'stamp'; }, copy = iconBtn('copy', 'Copy part of the zoo (C)', () => { const on = app.tools.tool?.kind === 'copy'; app.sfx(on ? 'close' : 'open'); app.dock(on ? null : 'blueprints', 'bc:copy'); }, 'sm'); copy.removeAttribute('title'); b.attr(copy, 'aria-pressed', () => String(copying()));
    const clear = iconBtn('trash', 'Clear things away (X)', () => { const on = this.cat === 'clear'; app.sfx(on ? 'close' : 'open'); app.dock(on ? null : 'clear'); }, 'sm key-clear'); clear.dataset.coach = 'cat-clear'; clear.removeAttribute('title'); b.attr(clear, 'aria-pressed', () => String(this.cat === 'clear'));
    this.smalls = h('div', { class: 'smalls' }, undo, redo, copy, clear, extra); undo.append(h('span', { class: 'sm-t' }, 'Undo')); clear.append(h('span', { class: 'sm-t' }, 'Clear')); redo.append(h('span', { class: 'sm-t' }, 'Redo')); copy.append(h('span', { class: 'sm-t' }, 'Copy'));
    const more = h('button', { class: 'big big-more', title: 'More', onclick: () => { app.sfx('click'); app.root.classList.toggle('more-open'); } }, h('span', { class: 'big-pic' }, icon('more')), h('b', null, 'More')); b.attr(more, 'aria-expanded', () => String(app.root.classList.contains('more-open')));
    const quick = h('div', { class: 'quick', role: 'group', 'aria-label': 'Catalog shortcuts' }, QUICK.map(([cat, name, key, pic]) => {
      const title = (TABS.find(t => t.id === cat)?.name ?? name) + ' (' + key + ')';
      const x = h('button', { title, 'aria-label': title, 'aria-keyshortcuts': key, 'data-section': cat,
        onclick: () => { app.sfx('click'); app.dock(this.cat === cat ? null : cat); } },
        app.portrait(pic.kind, pic.id), h('span', null, name));
      b.attr(x, 'aria-pressed', () => String(this.cat === cat)); return x;
    }));
    const plate = h('button', { class: 'park-plate', title: 'Zoo status and admissions', onclick: () => { app.sfx('click'); app.book(app.bookOpen() === 'zoo' ? null : 'zoo'); } },
      b.text(h('span'), () => app.sim().state.zooName));
    this.side = h('nav', { class: 'side wood', 'aria-label': 'Build and manage' }, plate, h('div', { class: 'bigs' }, bigs, more), quick, this.smalls);
    this.smalls.addEventListener('click', () => app.root.classList.remove('more-open'));
    // The name of the small key under the pointer or the keyboard, on one plaque under the desk.
    const name = h('span', { class: 'sm-name', 'aria-hidden': 'true' }), say = (e: Event) => { const k = (e.target as HTMLElement).closest('.sm'); if (k) { name.textContent = k.getAttribute('aria-label'); name.classList.add('on'); } }, hush = () => name.classList.remove('on'); this.side.append(name);
    this.smalls.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') say(e); }); this.smalls.addEventListener('pointerleave', hush);
    this.smalls.addEventListener('focusin', e => { if ((e.target as HTMLElement).matches(':focus-visible')) say(e); }); this.smalls.addEventListener('focusout', hush);

    this.search = h('input', { type: 'search', placeholder: 'Search all tabs', 'aria-label': 'Find something', autocomplete: 'off', spellcheck: 'false', oninput: () => { this.q = this.search.value.trim(); this.fillGrid(); this.b.update(); } });
    this.search.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); this.finding(false); } });
    this.find = h('label', { class: 'find', hidden: true }, icon('search'), this.search);
    this.findButton.append(icon('left', 'catalog-back'));
    b.attr(this.findButton, 'aria-expanded', () => String(!this.find.hidden));
    const label = () => this.find.hidden ? 'Find something' : 'Back to this tab';
    b.attr(this.findButton, 'aria-label', label); b.attr(this.findButton, 'title', label);
    this.grid = h('div', { class: 'grid', role: 'listbox', 'aria-label': 'Things to pick', tabindex:'-1' });
    this.cursor = new CatalogCursor(this.grid);
    this.search.addEventListener('keydown', e => {
      if (e.key !== 'ArrowDown' && e.key !== 'Enter') return;
      const first = this.grid.querySelector<HTMLElement>('.it[tabindex="0"]');
      if (first) { e.preventDefault(); e.stopPropagation(); first.focus(); }
    });
    this.grid.addEventListener('pointerleave', () => { if (this.peek) { this.peek = null; this.drawDet(); } });
    // The card beside the list goes when the keyboard moves on, unless it moved into the card.
    this.grid.addEventListener('focusout', e => { const to = e.relatedTarget as Node | null; if (this.peek && !this.grid.matches(':hover') && !(to && (this.grid.contains(to) || this.det.contains(to)))) { this.peek = null; this.drawDet(); } });
    this.det.addEventListener('focusout', e => { const to = e.relatedTarget as Node | null; if (this.peek && !(to && (this.grid.contains(to) || this.det.contains(to)))) { this.peek = null; this.drawDet(); } });
    this.grid.addEventListener('scroll', () => { if (this.grid.offsetHeight) this.at = this.grid.scrollTop; }, { passive: true });
    this.panel = h('section', { class: 'panel wood', hidden: true, role: 'region', 'aria-label': 'Catalog', tabindex: '-1' }, h('header', { class: 'head' }, this.title, this.find, this.findButton, iconBtn('close', 'Close', () => { app.sfx('close'); app.dock(null); }, 'head-b')),
      this.strip, h('div', { class: 'paper' }, h('div', { class: 'grid-top' }, this.projects, this.filters, this.lacks, this.likes), this.grid, this.det, this.tip));
    this.card = h('div', { class: 'toolcard wood', hidden: true, role: 'toolbar', 'aria-label': 'Tool' });
    app.tools.onChange(() => this.syncTool());
  }
  category() { return this.cat; }
  searchAll() {
    if (!this.cat || this.cat === 'clear') this.app.dock('animals');
    this.finding(true); this.search.select();
  }
  private finding(on: boolean) {
    if (on) this.want(undefined);
    this.find.hidden = !on; this.title.hidden = on;
    if (on) this.search.focus();
    else {
      this.q = this.search.value = '';
      this.scope.value = 'all';
      if (document.activeElement === this.search) this.findButton.focus();
    }
    this.fillGrid(); this.b.update();
  }
  private trayOpen() { return !this.find.hidden && !this.q; }
  private pin(it: Item, binds: Binds) {
    const button = iconBtn('star', '', () => {
      const on = this.picks.toggle(it.key);
      this.app.sfx(on ? 'open' : 'close');
      this.app.toast(on ? it.name + ' pinned. Open Find to use it again.' : it.name + ' unpinned.');
      this.refresh(); this.detB.update(); this.cardB.update();
      if (this.trayOpen()) { this.shown = '?'; this.fillGrid(); }
    }, 'catalog-pin');
    const label = () => (this.picks.has(it.key) ? 'Unpin ' : 'Pin ') + it.name;
    binds.attr(button, 'aria-label', label);
    binds.attr(button, 'title', label);
    binds.attr(button, 'aria-pressed', () => String(this.picks.has(it.key)));
    return button;
  }

  private want(a: AwardDef | undefined) {
    if (a !== this.wanted) this.shown = '?'; this.wanted = a; this.lacks.hidden = !a; const b = this.lacksB = new Binds(); if (!a) { fill(this.lacks); return; }
    const { app } = this;
    fill(this.lacks, h('span', { role: 'status' }, h('b', null, `Missing for ${a.name}`), b.text(h('small'), () => progressWords(a, api.progressOf(api.lookAt(app.sim().state), a.id)))),
      btn('Awards', () => { app.sfx('click'); app.book('zoo', 'awards', true); }, { cls: 'unfilter', icon: 'trophy', title: 'Back to the awards' }), btn('Show all', () => { app.sfx('click'); this.want(undefined); this.fillGrid(); this.b.update(); }, { cls: 'unfilter', title: 'Show the whole tab again' }));
  }
  open(cat: Category | null, itemKey?: string, liked = false) {
    const { app } = this, same = cat === this.cat, panel = cat && panelOf(cat), top = this.grid.offsetHeight ? this.grid.scrollTop : this.at, it = itemKey && cat !== 'clear' ? itemOf(itemKey) : undefined;
    // Every tab keeps its place. A folded sheet has lost its own scrolling, so the last one seen counts.
    if (!same && this.cat && this.cat !== 'clear') this.mem[this.cat] = { cursor:this.cursor.key, facets:this.facets, scope:this.scope.value, q: this.q, group: this.group.value, sort: this.sort.value, scroll: top, item: (this.item ?? this.kept)?.key ?? null, folded: !this.grid.offsetHeight };
    const was = !same && cat ? this.mem[cat] : undefined;
    if (!same) {
      this.cursor.key = was?.cursor ?? ''; this.facets = was?.facets ?? {}; this.scope.value = was?.scope ?? 'all';
      this.facetStamp = ''; this.filterSource = '';
    }
    if (it || liked || itemKey?.startsWith('w:')) this.facets = {};
    if (!same) { this.peek = null; this.item = this.kept = null; this.q = this.search.value = ''; this.find.hidden = true; this.title.hidden = false; this.panel.classList.remove('tray-open'); if (!liked) this.likedOnly = false; }
    if (cat && panel && this.cat && panelOf(this.cat)?.id !== panel.id) this.likedOnly = liked;
    const award = itemKey?.startsWith('w:') ? AWARDS.find(a => a.id === itemKey.slice(2)) : undefined; this.want(award); if (award) app.root.classList.remove('fold');
    const nursery=cat==='plants'||cat==='scenery';
    this.projects.hidden = !(nursery || cat === 'buildings' || cat === 'food' || cat === 'places' || cat === 'paths');
    this.projects.querySelector<HTMLElement>('.open-gardens')!.hidden=!nursery&&cat!=='paths';
    this.projects.querySelector<HTMLElement>('.open-workshop')!.hidden=cat==='paths'||nursery;
    for(const x of this.projects.querySelectorAll<HTMLElement>('.open-plaza,.open-transport'))x.hidden=nursery;
    this.projects.querySelector<HTMLElement>('.open-walk')!.hidden=cat!=='paths';
    this.cat = cat; if (!same) this.held = this.tall = this.det.style.minHeight = ''; this.panel.hidden = !cat; app.root.classList.toggle('dock-open', !!cat); app.root.classList.remove('more-open'); this.panel.dataset.cat = cat ?? '';
    if (!cat) app.tools.set(null);
    else if (cat === 'clear') { if (itemKey) app.tools.setOpts({ clear: itemKey.slice(2) as ClearWhat }); this.drawClear(); app.tools.set({ kind: 'clear' }); }
    else {
      this.last[panel!.id] = cat; if (!same) app.tools.set(null); if (this.item?.print && !itemOf(this.item.key)) this.item = null;   // thrown out of the library
      if (liked) this.likedOnly = !!app.client();
      // Something asked for by name has to be in the list: then the search and a filter that leaves it out give way.
      let group = same ? this.group.value : was?.group ?? ''; if (it) { if (!this.find.hidden) this.finding(false); if (group && !departments(it).includes(group)) group = ''; } else if (was?.q) { this.q = this.search.value = was.q; this.find.hidden = false; this.title.hidden = true; }
      const before = this.shown; this.title.textContent = panel!.title; this.panel.setAttribute('aria-label', panel!.title); this.drawTabs(); this.drawFilters(group, same ? this.sort.value : was?.sort ?? ''); this.shown = '?'; this.likesKey = '?'; this.fillLikes(); this.fillGrid();
      // A remembered item shows its details without arming the placement tool.
      // Its plaque takes room from the grid, so lay it out before scrolling.
      if (!it && was?.item && (this.kept = itemOf(was.item) ?? null)) { this.refresh(); this.drawDet(); }
      this.grid.scrollTop = this.at = same ? this.shown === before ? top : 0 : was?.scroll ?? 0;
      if (it) this.pick(it);
      const reveal = it ?? (was?.folded ? this.kept : null);
      if (reveal) this.cards.get(reveal.key)?.el.scrollIntoView({ block: 'nearest' });
    }
    this.detKey = ''; if (cat !== 'clear') this.drawDet(); else this.aside(); if (cat && cat !== 'clear' && !this.item) this.steady(); this.b.update(); this.drawCard(); if (award) this.panel.focus({ preventScroll: true });
  }
  private drawTabs() {
    const p = panelOf(this.cat!)!; this.strip.hidden = p.tabs.length < 2; this.strip.classList.toggle('many', p.tabs.length > 5); this.strip.classList.toggle('wordy', p.tabs.reduce((n, t) => n + t.name.length, 0) > 40);
    fill(this.strip, tabStrip(p.tabs, () => this.cat!, id => { this.app.sfx('click'); this.app.dock(id as Category); }, t => ({ 'data-coach': 'cat-' + t })));
  }

  /* ---- what the animals nearby think of it ---- */
  private fillLikes() {
    const { app } = this, c = app.client(), good = c && this.cat && !['staff', 'paths', 'height', 'buildings', 'food', 'scenery', 'places', 'colors', 'blueprints', 'animals', 'ocean', 'dinos'].includes(this.cat), home = good ? app.sim().d.byId.exhibit(c.exhibit) : undefined, key = good ? [c.species.join(), this.likedOnly, home?.id, home?.name].join() : ''; if (key === this.likesKey) return; this.likesKey = key;
    if (!good) { this.likes.hidden = true; if (this.likedOnly) { this.likedOnly = false; this.fillGrid(); } fill(this.likes); return; }
    const who = c.species.length > 1 ? 'animals' : spoken(c.species[0])[1], box = h('input', { type: 'checkbox', onchange: () => { this.likedOnly = box.checked; app.sfx('click'); this.fillGrid(); this.likesKey = ''; } }); box.checked = this.likedOnly;
    this.likes.hidden = false; fill(this.likes,
      // Whose tastes these are, and where they live: the pointer may have passed over another exhibit since.
      home && h('div', { class: 'likes-for' }, h('span', { title: home.name }, 'For ', h('b', null, home.name)), iconBtn('crosshair', `Show ${home.name}`, () => { app.sfx('click'); const p = refPoint(app.sim(), { type: 'exhibit', id: home.id }); if (p) app.go(p.x, p.y); }, 'sm')),
      h('label', { class: 'tick' }, box, h('i', { 'aria-hidden': 'true' }, icon('check')), h('span', null, this.cat === 'barriers' ? `Only fences that hold my ${who}` : `Show what my ${who} like`)));
  }
  private felt = new Map<string, -1 | 0 | 1>(); private feltFor = '';
  /** Which face an item wears for the animals the player is working for. Asked again only once something has been built or somebody has moved in. */
  private opinion(it: Item): -1 | 0 | 1 {
    const sim = this.app.sim(), c = this.app.client(); if (!c) return 0;
    const v = sim.d.versions, now = [sim.edits, c.exhibit, c.species.join(), c.exhibit ? sim.d.animalsIn(c.exhibit).length : 0, v.terrain, v.props, v.buildings, v.barriers, v.exhibits].join('|'); if (now !== this.feltFor) { this.feltFor = now; this.felt.clear(); }
    let o = this.felt.get(it.key); if (o == null) this.felt.set(it.key, o = opinionOn(sim, it, c.species, c.exhibit)); return o;
  }
  private clearQuery() {
    this.app.sfx('click');
    this.group.value = this.sort.value = '';
    this.facets = {}; this.likedOnly = false; this.likesKey = '?';
    this.finding(false);
    this.fillLikes();
    (this.group.hidden ? this.sort : this.group).focus();
  }

  private query(facets = this.facets): CatalogQuery {
    return { scope: this.q ? this.scope.value as CatalogQuery['scope'] : this.cat!,
      text:this.q, department:this.group.value, sort:this.sort.value, facets };
  }

  private filterSource = '';
  private drawFilters(group = this.group.value, sort = this.sort.value) {
    const sim = this.app.sim(), scope = this.query().scope;
    const source = [scope, !!this.q, sim.scenario.id].join('/');
    if (this.filterSource !== source) {
      this.filterSource = source;
      const list = allItems().filter(i => inScope(i,scope,sim));
      const sections = new Map<string,number>();
      for (const i of list) for (const tag of new Set(departments(i))) sections.set(tag,(sections.get(tag) ?? 0)+1);
      fill(this.group,h('option',{value:''},'All types'),
        [...sections].filter(([, n]) => n < list.length).map(([tag,n])=>h('option',{value:tag},tag+' ('+n+')')));
      // The historic Ocean shortcut only navigates between tabs in browse mode.
      if (!this.q && this.cat === 'ocean') {
        const count = allItems().filter(i=>inScope(i,'dinos',sim) && departments(i).includes('Ancient seas')).length;
        if (count) this.group.append(h('option',{value:'Ancient seas'},'Ancient seas ('+count+')'));
      }
    }
    this.group.value = [...this.group.options].some(o=>o.value===group) ? group : '';
    this.group.hidden = this.group.options.length < 2;
    this.sort.value = sort;
    this.scope.hidden = !this.q;
    this.filters.hidden = !!this.wanted;
  }

  private summary(count: number) {
    const q = this.query(), extra = facetNames(q.facets,this.app.sim());
    const label = extra.join(' · ');
    const visible = count + (count === 1 ? ' result' : ' results');
    if (this.counts.textContent !== visible) this.counts.textContent = visible;
    this.counts.setAttribute('aria-label', [visible, q.scope==='all' ? 'All tabs' : q.scope==='wildlife' ? 'All wildlife' : tabName(q.scope),
      q.text, q.department, q.sort && this.sort.selectedOptions[0]?.textContent, label].filter(Boolean).join(', '));
    this.advanced.classList.toggle('active',!!extra.length);
    this.advanced.title = extra.length ? 'Filters · '+label : 'More filters';
    this.active.hidden = !label;
    if (this.active.textContent !== label) this.active.textContent = label;
    this.again.hidden = !(q.text || q.department || q.sort || label || this.likedOnly);
  }

  private visible(facets = this.facets): Item[] {
    if (this.trayOpen()) return this.traySections().flatMap(s => s.items);
    const sim = this.app.sim(), c = this.likedOnly ? this.app.client() : null;
    let list: Item[];
    if (this.wanted) {
      const ids = new Set(api.missingFor(api.lookAt(sim.state),this.wanted.id));
      list = everyItem().filter(i=>i.species && inScope(i,'all',sim) && (ids.has(i.species)||i.key===this.item?.key));
    } else {
      const likes = c ? (i:Item) => i.tool.kind === 'barrier' ? c.species.every(s=>suits(sim,i,SPECIES[s])) : this.opinion(i)>0 : undefined;
      list = queryItems(everyItem(),sim,this.query(facets),key=>this.picks.has(key),likes);
      if (this.sort.value) return list;
    }
    return list.map((i,n)=>({ i,n,lock:lockReason(sim,i)?1:0,on:this.q||this.wanted?0:shelfOf(i.key) }))
      .sort((a,b)=>a.on-b.on || a.lock-b.lock || a.n-b.n).map(x=>x.i);
  }
  private cardOf(it: Item) {
    let c = this.cards.get(it.key); if (c && c.print === it.print) return c; const b = new Binds(), app = this.app, big = it.cat === 'staff';
    const el = h('button', { class: `it it-${it.cat} ${big ? 'it-wide' : ''}`, role: 'option', 'data-key': it.key, tabindex:'-1', title: big ? undefined : it.name, 'data-coach': 'item-' + it.key, onclick: (e: MouseEvent) => this.tap(it, !e.detail), onpointerenter: (e: PointerEvent) => { if (e.pointerType === 'mouse' && !this.item && !isPhone()) { this.steady(); this.peek = it; this.drawDet(); } }, onfocus: (e: FocusEvent) => { if ((e.target as HTMLElement).matches(':focus-visible')) { this.peek = it; this.drawDet(); } } },
      h('span', { class: 'it-pic' }, showOf(app, it)), big ? h('span', { class: 'it-t' }, h('b', null, it.name), h('small', null, it.blurb), h('em', null, it.cost)) : [
        h('span', { class: 'it-label' + (it.name.length > 18 || /\S{13}/.test(it.name) ? ' long' : '') }, it.name),
        b.text(h('span', { class: 'it-c' }), () => lockReason(app.sim(), it) ? 'Locked' : it.price ? money(it.price) : it.cost),
      ]);
    b.add((() => { let was: string | null = null; const spot = h('span', { class: 'it-face' }); el.append(spot); return () => { const lock = !!lockReason(app.sim(), it), v = lock ? 0 : this.opinion(it), k = lock ? 'lock' : v ? `${v}` : ''; if (k === was) return; was = k; spot.replaceChildren(...(lock ? [icon('lock')] : v ? [face(v)] : [])); spot.className = `it-face ${lock ? 'is-lock' : ''}`; }; })());
    b.cls(el, 'pinned', () => this.picks.has(it.key));
    b.cls(el, 'locked', () => !!lockReason(app.sim(), it)); b.cls(el, 'dear', () => !affordable(app.sim(), it));
    b.attr(el, 'aria-selected', () => String(this.item?.key === it.key)); b.cls(el, 'kept', () => !this.item && this.kept?.key === it.key); b.attr(el, 'aria-label', () => { const v = this.opinion(it), lock = lockReason(app.sim(),it); return `${it.name}, ${it.cost}${this.picks.has(it.key) ? ', pinned' : ''}${lock ? ', locked. '+lock : ''}${!affordable(app.sim(),it) ? ', above budget' : ''}${v > 0 ? ', your animals like it' : v < 0 ? ', your animals do not like it' : ''}`; });
    c = { el, b, print: it.print }; this.cards.set(it.key, c); return c;   // a blueprint that has been renamed is another drawing
  }
  private traySections() {
    const only = this.app.sim().scenario.only;
    return this.picks.sections(everyItem().filter(i => !only || !i.species || only.includes(i.species)));
  }
  private fillTray() {
    const groups = this.traySections(), items = groups.flatMap(s => s.items);
    this.filters.hidden = true;
    this.grid.setAttribute('role', 'listbox');
    this.grid.setAttribute('aria-label', 'Pinned and recent items');
    this.grid.classList.remove('wide');
    this.grid.classList.toggle('unlimited', !!this.app.sim().state.freeBuild);
    const key = items.map(i => i.key).join();
    if (key === this.shown) return;
    this.shown = key;
    this.cursor.show(groups.flatMap(s => [
      h('h3', { class: 'shelf-name picks-heading','aria-hidden':'true' }, icon(s.title === 'Pinned' ? 'star' : s.title === 'Recently picked' ? 'undo' : 'brush'), s.title),
      ...s.items.map(i => this.cardOf(i).el)
    ]), this.item?.key, this.search);
    this.refresh();
    this.peek = null; this.drawDet();
  }
  private fillGrid() {
    if (!this.cat || this.cat === 'clear') return;
    const tray = this.trayOpen();
    if (tray !== this.panel.classList.contains('tray-open')) {
      this.panel.classList.toggle('tray-open', tray);
      this.shown = '?'; this.detKey = ''; this.held = this.tall = this.det.style.minHeight = '';
    }
    if (tray) { this.fillTray(); return; }
    // Paint cans are keys to press and not a list to choose from.
    const listed = this.cat !== 'colors' || !!this.q; this.grid.setAttribute('role', listed ? 'listbox' : 'group'); this.grid.setAttribute('aria-label', listed ? 'Things to pick' : 'Zoo colors');
    if (this.cat === 'colors' && !this.q) { this.filters.hidden = true; if (this.shown !== 'colors') { this.shown = 'colors'; this.grid.classList.remove('wide'); fill(this.grid, this.shop.schemes()); this.detKey = ''; } this.drawDet(); return; }
    this.drawFilters();
    this.grid.classList.toggle('unlimited', !!this.app.sim().state.freeBuild);
    const list = this.visible(), key = list.map(i=>i.key).join() || 'empty:' + this.q;
    this.summary(list.length);
    const shelves = !this.q && !this.wanted && !this.sort.value;
    if (key === this.shown && list.length && this.grid.dataset.shelves === String(shelves)) return;
    this.grid.dataset.shelves = String(shelves);
    this.shown = key; this.grid.classList.toggle('wide', this.cat === 'staff' && !this.q);
    const nodes: Element[] = [];
    for (const [k,it] of list.entries()) {
      if (shelves && shelfOf(it.key) !== (k ? shelfOf(list[k-1].key) : 0))
        nodes.push(h('h3',{class:'shelf-name','aria-hidden':'true'},SHELVES[shelfOf(it.key)]));
      const card = this.cardOf(it);
      card.b.update();
      nodes.push(card.el);
      if (!this.q && it.key==='bc:move') nodes.push(codeCard(this.app));
    }
    if(!list.length) {
      const award = this.wanted;
      const criteria = [this.q && '“'+this.q+'”', this.group.value, ...facetNames(this.facets,this.app.sim()),this.likedOnly && 'animal preferences'].filter(Boolean);
      nodes.push(h('p',{class:'empty',role:'status'},award ?
        api.reached(api.progressOf(api.lookAt(this.app.sim().state),award.id)) ? 'They all live here now. The award is on its way.' : 'The rest are not offered in this scenario.' :
        criteria.length ? 'No results for ' + criteria.join(' · ') + '. Use Reset to show the whole tab.' : 'No items available in this scenario.'));
    }
    this.peek = null;
    this.cursor.show(nodes, this.item?.key, this.again.hidden ? this.findButton : this.again);
    this.drawDet();
  }
  /** What a tab is for, under its list, while the details of a card are shown beside the panel. */
  private tip = h('aside', { class: 'det det-none det-tip', hidden: true });
  /** With a mouse and room for it, the details float beside the list, and the list has the whole panel. */
  private floats(): boolean { return this.cat !== 'clear' && !isPhone() && innerWidth >= 900 && innerHeight >= 560 && typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches && !(this.cat === 'colors' && !this.q); }
  private aside(): void {
    const { det, tip } = this, float = this.floats() && !this.item && !this.kept, on = float && !!this.peek; tip.hidden = !float || this.cat === 'clear'; det.hidden = float && !on; det.classList.toggle('det-aside', on);
    if (float && tip.textContent !== this.tipText()) fill(tip, h('p', null, this.tipText()));
    if (!on) { det.style.left = det.style.top = ''; return; }
    const card = this.cards.get(this.peek!.key)?.el.getBoundingClientRect?.(), panel = this.panel.getBoundingClientRect(); if (!card) return;
    det.style.left = `${panel.right + 8}px`; det.style.top = `${Math.max(8, Math.min(card.top - 12, innerHeight - det.offsetHeight - 76))}px`;
  }
  private tipText() { return this.trayOpen() ? 'Pick an item, then press the star to pin it here. Type to search all tabs.' : TABS.find(x => x.id === this.cat)?.hint ?? ''; }
  private held = ''; private tall = '';
  /** Before the pointer stops at a card, make the plaque as tall as it will get. Were it to grow then, it would push the list up from under the pointer and
   *  lie over the very card it describes. The thing with the longest words stands for all of them. */
  private steady() {
    const key = [this.shown.length, this.cat, this.q, innerWidth, innerHeight, document.documentElement.className, this.group.value, !!this.kept].join('|'); if (key === this.held) return; this.held = key; const { det } = this, was = this.peek, sim = this.app.sim(); this.tall = det.style.minHeight = ''; if (isPhone() || (this.floats() && !this.kept) || (this.cat === 'colors' && !this.q)) return;
    const all = this.visible(), words = (i:Item) => i.name.length*2+i.blurb.length+(i.facts[0]?.length??0);
    const long = (l:Item[]) => l.reduce<Item|null>((a,i)=>(!a||words(i)>words(a)?i:a),null);
    let top = det.offsetHeight || 0; for (const it of [all[0] ?? null, long(all), long(all.filter(i => lockReason(sim, i))), long(all.filter(i => i.species || !i.price))]) if (it) { this.peek = it; this.detKey = ''; this.drawDet(); top = Math.max(top, det.offsetHeight || 0); }
    this.peek = was; if (top) this.tall = `${top}px`; this.detKey = ''; this.drawDet();
  }
  private tap(it: Item, byKey: boolean) {
    if (this.item?.key===it.key && this.app.tools.tool && !this.app.tools.planning) {
      if (byKey) {
        (document.activeElement as HTMLElement)?.blur();
        this.app.tools.step(null);
      } else { this.app.sfx('close'); this.app.tools.set(null); }
      return;
    }
    this.pick(it,byKey);
  }
  private pick(it: Item, byKey = false) {
    this.cursor.select(it.key);
    const { app } = this, lock = lockReason(app.sim(), it); this.item = it; this.peek = this.kept = null;
    if (lock) { app.sfx('deny'); app.tools.set(null); if (it.tool.kind === 'stamp') app.tools.see(it.tool.id); this.item = it; this.drawDet(); this.refresh(); return; }
    this.picks.picked(it.key);
    app.sfx(it.species ? 'animal' : 'click', it.species ? { species: it.species } : undefined); app.tools.set(it.tool); this.drawDet(); this.cards.get(it.key)?.el.scrollIntoView?.({ block: 'nearest' }); if (isPhone()) { app.root.classList.add('fold'); this.drawCard(); }
    const at = document.activeElement;
    if (at instanceof HTMLElement && at.matches('.it') && (!byKey || isPhone())) at.blur();
    if (byKey && isPhone()) app.tools.step(null);
  }

  /* ---- the chosen thing ---- */
  private drawDet() { this.fillDet(); this.aside(); }
  private fillDet() {
    if (this.cat === 'colors' && this.find.hidden) { if (this.detKey !== 'colors') { this.detKey = 'colors'; this.det.className = 'det det-paint'; fill(this.det, this.shop.tool()); } return; }
    if (this.cat === 'clear') return; const { app } = this, sim = app.sim(), it = this.peek ?? this.item ?? (this.kept && this.cards.get(this.kept.key)?.el.isConnected ? this.kept : null), lock = it ? lockReason(sim, it) : '', key = `${this.cat}|${it?.key ?? ''}|${lock}|${it && this.item?.key === it.key}|${app.tools.opts.habitat}|${app.tools.opts.animalColor}|${JSON.stringify(app.tools.opts.composition)}|${app.tools.opts.style}|${app.tools.opts.turn}|${app.tools.opts.target?.species}|${app.tools.opts.landscape?.name}|${JSON.stringify(app.tools.opts.garden)}|${app.tools.planning}|${!!app.tools.invoice}|${!!app.tools.opts.finish}|${app.tools.tool?.kind === 'stamp' ? app.tools.hand?.part : ''}`; if (key === this.detKey) return; this.detKey = key; const b = this.detB = new Binds(); this.det.style.minHeight = this.item ? '' : this.tall;
    if (!it) { const t = TABS.find(x => x.id === this.cat); this.det.className = 'det det-none'; fill(this.det, this.trayOpen() ? h('p', { class: 'picks-hint' }, icon('star'), 'Pick an item, then press the star to pin it here. Type to search all tabs.') : h('p', null, t?.hint ?? '')); return; }
    this.det.className = `det det-${it.cat}`;
    const sp = it.species ? speciesOf(it.species) : undefined, pics = sp ? favorites(sim, sp).map(f => chip(app, f.pic, f.name, () => app.dock(f.cat, f.key))) : it.cat === 'scenery' || it.cat === 'height' || it.cat === 'paths' || it.cat === 'staff' || it.cat === 'food' || it.cat === 'buildings' || it.cat === 'blueprints' ? [] : fans(sim, it).map(id => chip(app, { kind: 'species', id }, speciesName(id, 2), () => app.book('species', id, true)));
    const designing = it === this.item && sp && app.tools.opts.habitat;
    const garden = it === this.item && it.tool.kind === 'prop' ? app.tools.opts.garden : undefined;
    const landscape = it === this.item && it.tool.kind === 'terrain' ? app.tools.opts.landscape : undefined;
    const plantCount = garden ? garden.ids.length + (garden.ids.length === 1 ? ' type' : ' types') + ' · ' + garden.density : '';
    const opts = (!lock || it.print) && this.item?.key === it.key ? this.options(it.tool, b) : [];
    const adopting=sp && this.item?.key===it.key && !lock && !designing;
    const current=adopting?app.tools.opts.animalColor:undefined;
    const g=adopting?app.tools.opts.composition:undefined;
    const pose=()=>g?(app.tools.opts.family?g.youngFemales:g.females)?'f':'m':app.tools.opts.group?'m':app.tools.opts.sex;
    const animalButtons=sp?h('div',{class:'adopt-info'},
      btn('Preview animal',()=>app.study(sp.id,adopting?{
        color:current,sex:pose(),family:app.tools.opts.family,
        group:g?groupSize(g):app.tools.opts.group?starterGroup(sp):1,
        choose:color=>app.tools.setOpts({animalColor:color})
      }:undefined),{icon:'eye',cls:'preview-animal'}),
      this.compare.button(sp.id),
      btn('Animal facts', () => app.book('species', sp.id, true), { kind: 'main', cls: 'det-facts' })):null;
    const picture=sp && adopting ?
      [b.swap(h('span',{class:'adopt-portrait'}),()=>app.tools.opts.family?'young':app.tools.opts.group?'m':app.tools.opts.sex,()=>
        app.portrait('species',sitter(sp.id,pose(),!!app.tools.opts.family,current))),
        current!==undefined&&h('small',{class:'chosen-color'},colorsFor(sp.id)[current]?.name)] : showOf(app,it,it.print?'huge':'');
    fill(this.det, h('div', { class: `det-pic bg-${it.cat}` }, landscape ? h('div', { class: 'land-mosaic' }, [...landscape.banks, landscape.pond].map(id => app.portrait('terrain',id))) : picture, (this.item?.key === it.key || this.kept?.key === it.key) && this.pin(it, b)), h('div', { class: 'det-t' }, h('h3', null, landscape?.name ?? garden?.name ?? it.name), sp && h('i', { class: 'det-latin' }, sp.latin), h('p', { class: 'det-c' }, h('b', null, landscape ? 'Landscape brush' : plantCount || it.cost), sp && h('span', null, BIOME[sp.biome])), h('p', { class: 'det-b' }, landscape ? landscape.hint : garden ? app.tools.opts.pathGarden ? 'Drag along existing paths. Plant only on empty banks.' : 'Drag to plant. The price follows the brush.' : it === this.item && app.tools.planning ? 'Mix terrain types, then apply the plan. Leaving the tool discards it.' : it === this.item && app.tools.opts.target ? 'Point where you want this ground. The brush replaces surplus tiles only.' : designing ? 'Build on open ground, then adopt the animals. You can edit every part.' : sp ? it.facts[0] : `${it.blurb} ${it.facts[0] ?? ''}`)),
      lock ? h('div', { class: 'det-lock' }, icon('lock'), h('span', null, lock), it.research && !sim.unlocked({ research: it.research }) ? btn('Research', () => app.book('research', it.research, true), { icon: 'flask' }) : sp?.group === 'prehistoric' ? btn('Fossils', () => app.book('research', 'digs:' + sp.id, true), { icon: 'bone' }) : null) : null,
      pics.length && !designing && !garden && !landscape ? h('div', { class: 'det-likes' }, h('b', null, sp ? 'Likes' : it.cat === 'barriers' ? 'Holds' : 'For'), h('div', { class: 'chips' }, pics)) : null,
      opts.length ? h('div', { class: 'det-opts' }, opts) : null, animalButtons);
  }
  private drawClear() {
    const { app } = this, b = this.detB = new Binds(), o = app.tools.opts; this.title.textContent = 'Clear things away'; this.panel.setAttribute('aria-label', this.title.textContent); this.strip.hidden = true; this.filters.hidden = this.likes.hidden = true; this.likesKey = '?'; this.shown = this.detKey = 'clear'; this.finding(false); this.grid.classList.add('wide'); this.det.className = 'det det-none';
    this.grid.setAttribute('role','listbox');
    this.grid.setAttribute('aria-label','Clear things away');
    this.cursor.show(CLEAR.map(c => { const x = h('button', { class: 'it it-wide it-clear', role: 'option', 'data-key':'clear:'+c.v, tabindex:'-1', onclick: () => { app.sfx('click'); app.tools.setOpts({ clear: c.v }); if (app.tools.tool?.kind !== 'clear') app.tools.set({ kind: 'clear' }); if (isPhone()) app.root.classList.add('fold'); this.detB.update(); } }, h('span', { class: 'it-pic' }, picOf(app, c.pic)), h('span', { class: 'it-t' }, h('b', null, c.name), h('small', null, c.blurb))); b.attr(x, 'aria-selected', () => String(o.clear === c.v)); return x; }), 'clear:'+o.clear);
    fill(this.det, h('p', null, 'Click a spot, or drag a box around what should go. You can always undo.'));
  }

  /* ---- how to use what is in hand ---- */
  private options(t: Tool, b: Binds, compact=false): HTMLElement[] {
    const T = this.app.tools, o = T.opts, out: HTMLElement[] = [], sizes = <B extends Brush>(v: B[], get: () => B, set: (x: B) => void) => segmented(b, 'Brush size', v.map(x => ({ v: x, text: x === 'yard' ? 'Fill exhibit' : x === 'rect' ? 'Box' : h('i', { class: `dot dot-${x}` }), title: x === 'yard' ? 'One click fills the whole exhibit' : x === 'rect' ? 'Drag a box and fill it' : `${x} by ${x} tiles` })), get, set);
    const shapes = segmented(b, 'Brush shape', BRUSH_SHAPES.map(s => ({ v: s.v, text: s.name, title: s.title })), () => o.shape, v => T.setOpts({ shape: v }));
    if (t.kind === 'barrier') out.push(segmented<typeof o.barrier>(b, 'How to draw the fence', [
      { v: 'yard', text: [icon('yard'), 'Box'], title: 'Box · Drag from corner to corner' },
      { v: 'run', text: [icon('line'), 'Line'], title: 'Line · Drag along the edges of the tiles' },
      { v: 'round', text: [icon('round'), 'Round'], title: 'Round · Drag from corner to corner for a circle or oval' },
      { v: 'curve', text: [icon('curve'), 'Curve'], title: 'Curve · Drag a bend between two posts' },
    ], () => o.barrier, v => T.setOpts({ barrier: v }), 'path-mode'));
    if (t.kind === 'terrain' && o.target) {
      const sp = SPECIES[o.target.species];
      out.push(h('div', { class: 'target-paint' }, icon('crosshair'), h('b', null, 'Match ' + sp.name),
        btn('Free paint', () => T.setOpts({ target: undefined, brush: 1, brushSet: true }))));
    } else if (t.kind === 'terrain') {
      const pick = h('select', { 'aria-label': 'Landscape brush', title: 'Paint a landscape or a single terrain' },
        h('option', { value: '' }, o.landscape ? 'Single terrain' : 'Mix landscape…'),
        LANDSCAPES.map(l => h('option', { value: l.name }, l.name)));
      pick.value = o.landscape?.name ?? '';
      pick.onchange = () => {
        const landscape = LANDSCAPES.find(l => l.name === pick.value);
        T.setOpts({ landscape, ...(landscape ? { brush: 'rect', brushSet: true } : {}) });
        this.app.sfx('click');
      };
      const land = o.landscape;
      out.push(h('div', { class: 'land-picker' }, pick, land && !T.invoice && btn('Plant mix', () => {
        const garden = landscapeMix(land);
        this.app.dock('plants', 'r:' + garden.ids[0]);
        T.setOpts({ scatter: true, mix: true, scatterBrush: garden.width, garden });
      }, { icon: 'leaf', title: 'Switch to matching plants' })));
      out.push(sizes<Brush>(['yard', 1, 2, 3, 4, 5, 'rect'], () => o.brush, x => T.setOpts({ brush: x, brushSet: true })), b.show(shapes, () => o.brush !== 'yard'));
      if (T.invoice) {
        out.push(h('div', { class: 'paint-bill' },
          iconBtn('undo', 'Undo last brushstroke', () => T.undo(), 'sm'),
          iconBtn('close', 'Discard plan', () => T.discardPaint(), 'sm'),
          btn(b.text(h('span'), () => 'Apply · ' + T.invoice), () => T.applyPaint(), { kind: 'main', icon: 'check' })));
      } else out.push(segmented(b, 'Terrain plan', [
        { v: 'now', text: 'Paint now', title: 'Pay for each stroke as you paint' },
        { v: 'plan', text: 'Plan first', title: 'Try several materials before you pay. Escape discards the plan.' }
      ], () => T.planning ? 'plan' : 'now', v => T.startPaint(v === 'plan')));
    }
    if(t.kind==='sculpt'&&t.op==='mountain'){
      const m=o.mountain;
      const finish=h('select',{'aria-label':'Mountain surface'},Object.entries(FINISHES).map(([value,label])=>h('option',{value},label)));
      finish.value=m.finish;
      finish.onchange=()=>T.setOpts({mountain:{...o.mountain,finish:finish.value as keyof typeof FINISHES}});
      out.push(segmented(b,'Mountain shape',(Object.keys(RIDGES) as (keyof typeof RIDGES)[]).map(v=>({v,text:RIDGES[v]})),
        ()=>o.mountain.profile,profile=>T.setOpts({mountain:{...o.mountain,profile}})),
        segmented(b,'Peak height',[4,7,10,14].map(v=>({v,text:'+'+v,title:v+' levels above the plain'})),
          ()=>o.mountain.rise,rise=>T.setOpts({mountain:{...o.mountain,rise}})),
        h('label',{class:'land-picker'},'Surface',finish));
    }else if (t.kind === 'sculpt') out.push(sizes<typeof o.dig>([1, 2, 3, 4, 5, 'rect'], () => o.dig, x => T.setOpts({ dig: x })), shapes);
    if (t.kind === 'path') out.push(segmented<typeof o.pathMode>(b, 'How to draw the path', [
      ...PATH_MODES.map(m => ({v:m.v,text:[icon(m.ic),m.name],title:m.title})),
      {v:'link',text:[icon('path'),'Connect'],title:'Tap to join the entrance network or drag between two places. Keeps existing paths and trees.'},
    ], () => o.pathMode, v => T.setOpts({ pathMode: v }), 'path-mode'));
    if (t.kind === 'path') out.push(b.show(segmented(b, 'Width', ([1, 2, 3] as const).map(v => ({ v, text: h('i', { class: `dot dot-${v}` }), title: `${v} wide` })), () => o.pathWidth, v => T.setOpts({ pathWidth: v })), () => o.pathMode !== 'link' && o.pathMode !== 'plaza' && o.pathMode !== 'round'));
    if(t.kind==='path')out.push(b.show(h('small',{class:'connect-tip'},'Tap an exhibit, shop or tile to join the gate. Drag between two places.'),()=>o.pathMode==='link'));
    if (t.kind === 'path' || t.kind === 'barrier') out.push(b.show(segmented(b, 'Bend', BENDS.map(v => ({ v: v.v, text: v.name, title: v.title + ' (R)' })), () => o.bend, v => T.setOpts({ bend: v })), () => T.bends()));
    if (t.kind==='path') {
      // Phones and short touch screens share a single border selector.
      // CSS picks the layout again when text size or orientation changes.
      const select=h('select',{'aria-label':'Path brush and border',class:'trim-pick'},
        h('option',{value:'keep'},'Pave · Keep border'),
        [false,true].map(only=>h('optgroup',{label:only?'Borders only':'Lay paving'},
          (['',...EDGING_IDS] as const).map(id=>h('option',{value:(only?'trim:':'lay:')+id},
            (only?'Border · ':'Pave · ')+(id?EDGINGS[id].name:'None'))))));
      select.onchange=()=>{
        const [mode,id]=select.value.split(':');
        T.setOpts({borderOnly:mode==='trim',edging:mode==='keep'?undefined:id as EdgingId||null});
      };
      b.add(()=>{ select.value=o.edging===undefined?'keep':(o.borderOnly?'trim:':'lay:')+(o.edging??''); });
      out.push(select);
    }
    if (t.kind === 'path' && !compact) out.push(segmented(b, 'Path brush', [
      {v:'lay',text:'Pave',title:'Lay paving and an optional border'},
      {v:'trim',text:'Borders only',title:'Change borders on existing paths without replacing the paving'},
    ],()=>o.borderOnly?'trim':'lay',v=>T.setOpts({borderOnly:v==='trim',...(v==='trim' && o.edging===undefined?{edging:'lanterns'}:{})}), 'path-brush'));
    if (t.kind === 'path' && !compact) out.push(segmented<EdgingId | '' | 'keep'>(b, 'Border', [
      { v: 'keep', text: 'Keep', title: 'Leave existing borders alone when paving' },
      { v: '', text: 'None', title: 'Use a plain edge or remove an existing border' }, ...EDGING_IDS.map(id => ({ v: id, text: EDGINGS[id].name, title: `${EDGINGS[id].hint}, ${money(EDGINGS[id].cost)} a tile` }))], () => o.edging === undefined?'keep':o.edging ?? '', v => T.setOpts(v==='keep'?{edging:undefined,borderOnly:false}:{edging:v||null}), 'path-edge'));
    if (t.kind === 'prop') {
      const garden = o.garden;
      out.push(segmented(b, 'Planting', [
        { v: 'single', text: 'Single' }, { v: 'scatter', text: [icon('scatter'), 'Scatter'] },
        { v: 'mix', text: 'Mix', title: 'Scatter a variety from the same habitat' },
        { v: 'custom', text: o.pathGarden?'Gardens':garden ? 'Edit mix' : 'Custom', title: 'Choose up to six plants and rocks' },
      ], () => o.scatter ? o.mix ? o.garden ? 'custom' : 'mix' : 'scatter' : 'single',
      v => v === 'custom' ? o.pathGarden ? this.app.pathGardens() : this.app.plantMix(t.id) : T.setOpts({ scatter: v !== 'single', mix: v === 'mix', garden: undefined }), 'plant-mode'));
      out.push(b.show(segmented(b, 'Scatter size', ([3, 5, 7] as const).map(v => ({ v, text: h('i', { class: `dot dot-${v}` }), title: `${v} by ${v} tiles` })), () => o.scatterBrush, v => T.setOpts({ scatterBrush: v })), () => o.scatter), b.show(shapes, () => o.scatter));
      if (t.id !== 'clipped_hedge') {
        const forms=plantForms(this.app,t.id,plantForm=>T.setOpts({plantForm}));
        out.push(b.show(forms.el,()=>!o.scatter||!o.mix));
        b.add(()=>forms.select(o.plantForm));
        out.push(b.show(h('div', { class: 'habitat-style' }, btn('Turn', () => T.rotate(1), { icon: 'turnRight', title: 'Turn it (R)' }),
          segmented(b, 'Angle', [{ v: true, text: 'Vary angle', title: 'Let each one face its own way' }], () => o.plantRot == null, () => T.setOpts({ plantRot: undefined }))), () => poseable(t, o)));
        out.push(b.show(h('div', { class: 'habitat-style' }, segmented(b, 'Size', [
          { v: PLANT_SIZES.small, text: 'Small' }, { v: PLANT_SIZES.medium, text: 'Medium' }, { v: PLANT_SIZES.large, text: 'Large' }, { v: 0, text: 'Vary size', title: 'Let each one grow to its own size' },
        ] as { v: number; text: string; title?: string }[], () => o.plantScale ?? 0, v => T.setOpts({ plantScale: v || undefined }))), () => poseable(t, o)));
      }
      if (garden) out.push(h('button', { class:'mix-chips', title: garden.name + ' · ' + garden.density, 'aria-label': 'Edit ' + garden.name, onclick:()=>o.pathGarden?this.app.pathGardens():this.app.plantMix(t.id) },
        garden.ids.map(id => this.app.portrait('prop',id)), icon('pencil')));
    }
    if (t.kind === 'paint') out.push(...coatRows(this.app, b, () => o.coat, coat => { this.app.sfx('click'); T.setOpts({ coat }); }));
    if (t.kind === 'building' && canDesign(t.id) && !t.move) out.push(btn(o.facade ? 'Edit design' : 'Customize',()=>this.app.workshop(t.id),{icon:'house'}));
    if (t.kind === 'building' && !o.facade && o.finish) out.push(btn('Drop the copied paint', () => T.setOpts({ finish: undefined }), { icon: 'brush', title: 'Build it in the zoo’s colors instead' }));
    if (t.kind === 'building' && isTrophy(t.id) && !t.move) out.push(awardPicker(this.app, b, () => T.award(), award => { this.app.sfx('click'); T.setOpts({ award }); }));
    if (t.kind === 'copy' || t.kind === 'stamp') out.push(...printOptions(this.app, t, b));
    if (t.kind === 'building' || t.kind === 'place') out.push(btn('Turn', () => T.rotate(1), { icon: 'turnRight', title: 'Turn it (R)' }));
    if (t.kind === 'animal') {
      out.push(segmented(b, 'Animal tools', [
        { v: false, text: [icon('paw'), 'Adopt'], title: 'Adopt an animal' },
        { v: true, text: [icon('tree'), 'Build habitat'], title: 'Build habitat' },
      ], () => o.habitat, v => T.setOpts({ habitat: v }), 'habitat-mode'));
      if (o.habitat) {
        out.push(btn('Habitat designer',()=>this.app.habitat(t.id),{icon:'brush',title:'Customize this enclosure (Shift + L)'}));
        const styles = segmented(b, 'Habitat size', (['box', 'natural', 'reserve'] as const).map(v => {
          const { width, depth } = dimensions(SPECIES[t.id], v, o.boxWidth);
          return { v, text: v === 'box' ? 'Box' : v === 'natural' ? 'Natural' : 'Reserve', title: (o.turn % 2 ? depth + ' × ' + width : width + ' × ' + depth) + ' tiles' };
        }), () => o.style, style => T.setOpts({ style }));
        out.push(h('div', { class: 'habitat-style' }, styles, iconBtn('turnRight', 'Turn habitat (R)', () => T.rotate(), 'sm'), btn('Shuffle', () => T.setOpts({ variation: o.variation + 1 }), { title: 'Try a different layout (F)' })));
        out.push(joinFences(this.app,b));
        if (o.style === 'box') {
          const dims = () => dimensions(SPECIES[t.id], 'box', o.boxWidth);
          const slider = h('input', { type: 'range', min: 5, max: 24, step: 1, value: dims().width, 'aria-label': 'Box width',
            oninput: () => T.setOpts({ boxWidth: Number(slider.value) }) });
          const size = () => { const { width, depth } = dims(); return o.turn % 2 ? depth + ' × ' + width : width + ' × ' + depth; };
          b.attr(slider, 'aria-valuetext', () => size() + ' tiles');
          out.push(h('label', { class: 'box-width', title: 'Stretch the box. The other side adjusts to fit your animals.' },
            'Width', slider, b.text(h('b'), size)));
        }
        if (SPECIES[t.id].water === 'aquatic' && this.app.sim().unlocked(BUILDINGS.filtration_plant)) {
          const box = h('input', { type: 'checkbox', onchange: () => T.setOpts({ filter: box.checked }) });
          b.add(() => { box.checked = o.filter; });
          out.push(h('label', { class: 'tick' }, box, h('i', null, icon('check')),
            h('span', null, 'Add a water filter if needed')));
        }
      } else {
        const sp = SPECIES[t.id], n = starterGroup(sp), families=canAdoptFamily(t.id);
        out.push(segmented<Sex | 'group' | 'family' | 'custom'>(b, 'Adopt individually or as a group', [
          { v: 'm', text: [icon('male'), 'Male'] }, { v: 'f', text: [icon('female'), 'Female'] },
          ...(n > 1 ? [{ v: 'group' as const, text: n === 2 ? 'Pair' : `Group of ${n}`, title: `Adopt ${n} together for ${money(n * sp.cost)}` }] : []),
          ...(families?[{v:'family' as const,text:'Family',title:familySize(t.id,n)+' · '+money(n*sp.cost)}]:[]),
        ], () => o.composition?'custom':o.family?'family':o.group?'group':o.sex, v => v==='custom'?null:T.setOpts(v==='group'||v==='family'?
          {group:true,family:v==='family'}:{group:false,sex:v,sexSet:true}),families?'sexes with-family':'sexes'));
        const total=b.text(h('small',{class:'adopt-total'}),()=>{
          const g=o.composition;
          return (g?groupWords(t.id,g):o.family?familySize(t.id,n):n+' adults')+
            (this.app.sim().state.freeBuild?'':' · '+money((g?groupSize(g):n)*sp.cost));
        });
        b.add(()=>{total.hidden=!o.group;});
        out.push(total);
        const ask = h('input', { type: 'checkbox', onchange: () => T.setOpts({ nameOnAdoption: ask.checked }) });
        b.add(() => { ask.checked = !!o.nameOnAdoption; });
        const edit=btn('Edit group',()=>this.app.chooseGroup(t.id),{icon:'paw',cls:'adopt-edit'});
        b.attr(edit,'aria-pressed',()=>String(!!o.composition));
        out.push(h('div',{class:'adopt-setup'},n>1&&edit,
          h('label', { class: 'tick name-adopt' }, ask, h('i', null, icon('check')), h('span', null, 'Name on adoption'))));
      }
    }
    if (t.kind === 'clear') out.push(segmented(b, 'What to clear', CLEAR.map(c => ({ v: c.v, text: c.v === 'props' ? 'Plants' : c.name })), () => o.clear, v => T.setOpts({ clear: v })));
    return out;
  }
  private nameOf(t: Tool): string {
    if (t.kind === 'terrain' && this.app.tools.opts.landscape) return this.app.tools.opts.landscape.name;
    if (t.kind === 'prop' && this.app.tools.opts.garden) return this.app.tools.opts.garden.name;
    const d = this.app.sim().d.byId; return t.kind === 'clear' ? `Clear ${CLEAR.find(c => c.v === this.app.tools.opts.clear)!.name.toLowerCase()}` : t.kind === 'gate' ? 'Move the gate' : t.kind === 'moveAnimal' ? d.animal(t.animal)?.name ?? '' : t.kind === 'moveStaff' ? d.staff(t.staff)?.name ?? '' : t.kind === 'moveGuest' ? d.group(t.guest)?.name ?? '' : itemOfTool(t)?.name ?? ''; }
  private how(t: Tool): string { const tap = this.app.touch() ? 'Tap' : 'Click'; return t.kind === 'paint' ? `${tap} a building or a fence.` : t.kind === 'animal' && this.app.tools.opts.habitat ? `${tap} open ground to build a habitat.` : t.kind === 'gate' ? `${tap} a piece of this exhibit's fence.` : t.kind === 'moveAnimal' ? `${tap} inside an exhibit to put it down.` : t.kind === 'moveStaff' || t.kind === 'moveGuest' ? `${tap} where they should go.` : t.kind === 'copy' ? 'Drag a box, or ' + tap.toLowerCase() + ' an exhibit.' : t.kind === 'stamp' ? `${tap} where it should go.` : t.kind === 'building' || t.kind === 'place' ? `${tap} where it should stand.` : t.kind === 'animal' ? `${tap} inside an exhibit.` : t.kind === 'barrier' ? this.app.tools.bends() ? 'Drag a bend between two posts.' : 'Drag from corner to corner.' : t.kind === 'staff' ? `${tap} where they should start.` : 'Drag to draw.'; }
  /** The card at the foot of the picture: wanted when the panel is not there to say it, or a finger has to confirm. */
  private drawCard() {
    const T = this.app.tools, t = T.tool, folded = !!t && this.app.root.classList.contains('fold') && isPhone(), from = t && !(t.kind === 'building' && t.move) ? itemOfTool(t) : undefined, want = !!t && (T.waiting() || folded || !(this.cat && (from || t.kind === 'clear'))), key = want ? `${JSON.stringify(t)}|${T.waiting()}|${folded}|${T.opts.clear}|${T.opts.barrier}|${T.opts.habitat}|${T.opts.style}|${T.opts.turn}|${T.opts.target?.species}|${T.opts.landscape?.name}|${JSON.stringify(T.opts.garden)}|${T.planning}|${!!T.invoice}|${!!T.opts.finish}` : '';
    if (key === this.cardKey) { this.cardB.update(); return; } this.card.hidden = !want; this.app.root.classList.toggle('has-card', want); this.cardKey = key; const b = this.cardB = new Binds(); if (!want) { fill(this.card); return; }
    const d = this.app.sim().d.byId, who: Pic | null = t.kind === 'moveAnimal' ? { kind: 'species', id: d.animal(t.animal)?.species ?? '' } : t.kind === 'moveStaff' ? { kind: 'staff', id: d.staff(t.staff)?.role ?? '' } : t.kind === 'moveGuest' ? { kind: 'staff', id: guestFace(d.group(t.guest)) } : null, pic: Item['pic'] = who ?? itemOfTool(t)?.pic ?? { icon: t.kind === 'gate' ? 'gate' : 'trash' }, r = () => T.readout;
    const yes = btn(t.kind === 'animal' ? (T.opts.habitat ? 'Build' : 'Adopt') : t.kind === 'staff' ? 'Hire' : 'Put it here', () => T.commit(), { kind: 'main', cls: 'yes', icon: 'check' }); b.attr(yes, 'aria-disabled', () => String(!r().ready));
    fill(this.card, h('div', { class: 'tc' }, h('div', { class: `tc-pic bg-${from?.cat ?? 'animals'}` }, from?.print ? this.app.design(from.print) : picOf(this.app, pic), from && folded && this.pin(from, b)), h('div', { class: 'tc-t' }, h('b', null, this.nameOf(t)), T.waiting() ? b.text(h('span'), () => [r().cost, r().bad || r().warn].filter(Boolean).join('. ') || r().note) : h('span', null, t.kind === 'terrain' && T.opts.landscape ? T.opts.landscape.hint : t.kind === 'prop' && T.opts.garden ? T.opts.garden.ids.length + (T.opts.garden.ids.length === 1 ? ' type' : ' types') + ' · ' + T.opts.garden.density : from && !T.waiting() ? `${from.cost}. ${this.how(t)}` : this.how(t))),
      T.waiting() ? b.swap(h('div', { class: 'tc-fore' }), () => JSON.stringify(r().bad ? null : r().forecast??r().care), () => {
        const {bad,forecast,care,warn}=r();
        return bad ? null : forecast ? foreCard(forecast,!!warn) : care ? careCard(this.app,care) : null;
      }) : null, folded ? h('div', { class: 'tc-opts' }, this.options(t, b, true)) : null,
      h('div', { class: 'tc-b' }, T.waiting() && yes, folded && t.kind === 'animal' && this.compare.button(t.id), folded && t.kind === 'animal' && iconBtn('info', 'Animal facts', () => this.app.book('species', t.id, true), 'sm'), folded && iconBtn('undo', 'Undo', () => T.undo(), 'sm'), folded && this.cat && btn('More', () => { this.app.sfx('open'); if (!T.planning) T.set(null); this.app.root.classList.remove('fold'); this.grid.scrollTop = this.at; this.drawCard(); }, { icon: 'left', title: 'Back to the list' }), btn(T.invoice ? 'Discard' : 'Done', () => { this.app.sfx('close'); T.set(null); if (folded) this.app.dock(null); }, { title: 'Put it away (Escape)' }))));
  }
  private syncTool() {
    const t = this.app.tools.tool, it = t && !(t.kind === 'building' && t.move) ? itemOfTool(t) : undefined;
    if (!t && this.cat === 'clear') { this.cat = null; this.panel.hidden = true; this.app.root.classList.remove('dock-open'); }
    this.item = it ?? (t ? null : this.item && lockReason(this.app.sim(), this.item) ? this.item : null); if (t) this.kept = null;
    if (this.cat && this.cat !== 'clear') this.drawDet(); if (this.cat === 'colors') this.shop.update(); this.detB.update(); this.refresh(); this.b.update(); this.drawCard();
  }
  private shouldQuery() {
    if (this.wanted || this.likedOnly) return true;
    const f = this.facets;
    if (!(f.exhibit || f.affordable || f.unlocked)) return false;
    const sim = this.app.sim(), s=sim.state;
    const stamp = [sim.edits, f.affordable && s.money, (f.exhibit || f.unlocked) && Math.floor(s.tick / 20)].join('/');
    if (stamp === this.facetStamp) return false;
    this.facetStamp = stamp;
    return true;
  }
  private refresh() { for (const k of this.shown.split(',')) this.cards.get(k)?.b.update(); }
  update() { this.b.update(); this.drawCard(); if (!this.cat) return; if (this.cat === 'colors') this.shop.update(); this.detB.update(); if (this.cat === 'clear') return; this.fillLikes(); this.lacksB.update(); if (!this.grid.matches(':hover') && this.shouldQuery()) this.fillGrid(); this.refresh(); this.drawDet(); }
  reset() { this.compare.clear(); this.cards.clear(); this.last = {}; this.shown = ''; this.detKey = ''; this.open(null); this.mem = {}; this.kept = null; this.at = 0; this.group.value = this.sort.value = ''; }
}
const chip = (app: App, p: Item['pic'], name: string, go: () => void): HTMLElement => h('button', { class: 'chip', title: name, 'aria-label': name, onclick: () => { app.sfx('click'); go(); } }, picOf(app, p));
