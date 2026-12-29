import { NORMAL_WEIGHT, BREADTHS, readBlend, type Weights, type Breadth } from '../core/plant-mix.ts';
import './mix-balance.css';
import { BOUGHS } from '../core/canopy.ts';
import type { Biome, PropDef, PropId } from '../core/types.ts';
import { PROP_IDS, PROPS } from '../content/index.ts';
import type { App } from './app.ts';
import { h, fill, Binds, segmented } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { icon } from './icons.ts';
import { itemOf } from './catalogue.ts';
import { BIOME, money } from './text.ts';
import { GARDENS, PALETTE_SIZE, SHELF_SIZE, keepMixes, shelf, type GardenMix, type Density } from './planting.ts';
import { LAYOUTS, isLayout } from './planting-layout.ts';

const kinds: Record<PropDef['kind'], string> = {
  tree: 'Trees',
  shrub: 'Shrubs',
  grass: 'Ground cover',
  aquatic: 'Aquatic',
  rock: 'Rocks',
  garden: 'Garden',
};
const site = (d: PropDef) => (d.needs === 'tidal' ? 'Saltwater pond or tank' : d.needs === 'bank' ? (d.salinity==='fresh'?'Land or freshwater pond':'Land or pond') : d.needs === 'water' ? (d.salinity==='fresh'?'Freshwater pond':'Pond') : d.needs === 'tank' ? 'Tank' : d.needs === 'any' ? 'Land or water' : 'Land');
const option = (value: string, label: string) => h('option', { value }, label);

export function mixEditor(app: App, first: PropId, close: () => void) {
  const T = app.tools,
    sim = app.sim(),
    active = T.opts.garden;
  let ids: PropId[] = active ? [...active.ids] : [first],
    density: Density = active?.density ?? 'natural',
    width = T.opts.scatterBrush,
    layout = active?.layout;
  let weights:Weights={...active?.blend?.weights};
  let breadth:Breadth=active?.blend?.breadth??100;
  let balance=false;
  let saved = shelf();
  const b = new Binds(),
    unlocked = (id: PropId) => sim.unlocked(PROPS[id]);
  const note = h('p', { class: 'mix-note', role: 'status' });
  const library = h('select', { 'aria-label': 'Mix library', onchange: load });
  const name = h('input', {
    type: 'text',
    placeholder: 'Name this mix',
    maxlength: 32,
    'aria-label': 'Mix name',
    value: active?.name ?? '',
    oninput: () => {
      library.value = '';
      trash.disabled = savedAt() < 0;
    },
  });
  const save = btn('Save', saveMix, { icon: 'save', title: 'Keep this mix in this browser' });
  const trash = iconBtn('trash', 'Delete saved mix', deleteMix, 'sm');
  const tray = h('div', { class: 'mix-tray', role: 'group', 'aria-label': 'Chosen types' });
  const status = h('span', { class: 'mix-count' });
  const clear = btn(
    'Clear',
    () => {
      ids = [];weights={};breadth=100;balance=false;
      refresh();
    },
    { kind: 'quiet', cls: 'mix-clear' },
  );
  const search = h('input', {
    type: 'search',
    'aria-label': 'Find a plant or rock',
    placeholder: 'Search',
    autocomplete: 'off',
    oninput: list,
  });
  const kind = h(
    'select',
    { 'aria-label': 'Type of planting', onchange: list },
    option('', 'All types'),
    option('perch', 'Perches'),
    Object.entries(kinds).map(([id, label]) => option(id, label)),
  );
  const habitat = h(
    'select',
    { 'aria-label': 'Habitat', onchange: list },
    option('', 'Habitat'),
    Object.entries(BIOME).map(([id, label]) => option(id, label)),
  );
  const grid = h('div', { class: 'mix-grid', role: 'group', 'aria-label': 'Available plants and rocks' });
  const tuning=h('div',{class:'mix-tuning',hidden:true});
  const tune=btn('Balance',()=>{
    balance=!balance;refresh();
    if(balance)tuning.scrollTop=0;
  },{cls:'mix-tune',title:'Change planting weights and drift breadth'});
  function controls(){
    tune.textContent=balance?'Plants':'Balance';
    tune.disabled=!ids.length;
    tune.setAttribute('aria-pressed',String(balance));
    grid.hidden=balance;tuning.hidden=!balance;
    for(const control of [search,kind,habitat])control.hidden=balance;
    intro.hidden=!balance;
    if(!balance)return;
    const widths=['Fine','Small','Natural','Broad','Sweeping'];
    const across=h('select',{'aria-label':'Drift breadth',disabled:!layout,
      onchange:()=>{breadth=BREADTHS[across.selectedIndex];sync();}},
      BREADTHS.map((n,i)=>option(String(n),widths[i]+' · '+n+'%')));
    across.value=String(breadth);
    const share=new Map<PropId,HTMLElement>();
    const row=(id:PropId)=>{
      const d=PROPS[id];
      const thumb=app.portrait('prop',id);
      const slider=h('input',{type:'range',min:1,max:9,value:(weights[id]??NORMAL_WEIGHT),
        'aria-label':d.name+' weight',oninput:()=>{weights[id]=slider.valueAsNumber;sync();}});
      const value=h('output');share.set(id,value);
      return h('label',{class:'mix-weight'},thumb,h('span',null,h('b',null,d.name),slider),value);
    };
    function sync(){
      for(const [id,line] of share)line.textContent='×'+(weights[id]??NORMAL_WEIGHT);
      note.textContent='The mix changes on your next stroke. Existing planting stays in place.';
    }
    const reset=btn('Reset',()=>{weights={};breadth=100;refresh();tuning.querySelector('button')?.focus();},
      {title:'Return to equal weights and natural breadth'});
    fill(tuning,h('div',{class:'mix-breadth'},h('label',null,'Drift breadth',across),reset),
      h('p',null,layout?'Larger drifts group plants over more tiles. Brush width and plant spacing stay the same.':
        'Even scatters without drifts. Select a different layout below to group your plants.'),
      h('div',{class:'mix-weights'},ids.map(row)),h('p',null,
        'Higher weights favor a type where it fits. Paths, roots, water, spacing and cover still limit the result.'));
    sync();
  }
  const intro=h('b',{class:'mix-intro'},'Balance your mix');
  const cards = new Map<PropId, HTMLButtonElement>();
  const brush = segmented<Density>(
    b,
    'Planting density',
    [
      { v: 'light', text: 'Light' },
      { v: 'natural', text: 'Natural' },
      { v: 'lush', text: 'Lush' },
    ],
    () => density,
    (v) => {
      density = v;
      refresh();
    },
  );
  const size = segmented<GardenMix['width']>(
    b,
    'Brush size',
    [3, 5, 7].map((v) => ({ v: v as GardenMix['width'], text: v + ' × ' + v })),
    () => width,
    (v) => {
      width = v;
      refresh();
    },
  );
  const plan = h(
    'select',
    {
      'aria-label': 'Layout',
      onchange: () => {
        layout = isLayout(plan.value) ? plan.value : undefined;
        refresh();
      },
    },
    option('', 'Even'),
    Object.entries(LAYOUTS).map(([id, { name }]) => option(id, name)),
  );
  const use = btn(
    'Use mix',
    () => {
      if (!ids.length) return;
      const item = itemOf('r:' + ids[0]);
      if (!item) return;
      const garden = recipe();
      close();
      app.dock(item.cat, item.key);
      T.setOpts({ scatter: true, mix: true, scatterBrush: width, garden });
      app.sfx('click');
    },
    { kind: 'main', icon: 'check' },
  );
  function recipe(): GardenMix {
    const blend=readBlend({v:1,breadth,weights},ids);
    return { ids: [...ids], density, width,...(blend?{blend}:{}), name: name.value.trim().slice(0, 32) || 'Custom mix', ...(layout ? { layout } : {}) };
  }
  function redrawLibrary(selected = '') {
    fill(
      library,
      option('', 'Mix library'),
      saved.length
        ? h(
            'optgroup',
            { label: 'Saved in this browser' },
            saved.map((m, i) => option('s' + i, m.name)),
          )
        : null,
      h(
        'optgroup',
        { label: 'Starter mixes' },
        GARDENS.map((m, i) => option('g' + i, m.name)),
      ),
    );
    library.value = selected;
  }
  function load() {
    const value = library.value;
    if (!value) return;
    const m = (value[0] === 's' ? saved : GARDENS)[Number(value.slice(1))];
    if (!m) return;
    ids = m.ids.filter(unlocked);
    name.value = m.name;
    density = m.density;
    width = m.width;
    layout = m.layout;
    weights={...m.blend?.weights};breadth=m.blend?.breadth??100;
    if(!ids.length)balance=false;
    kind.value = habitat.value = search.value = '';
    list();
    if (ids.length < m.ids.length) note.textContent = 'Some types need research. Only available types are on the brush.';
  }
  const savedAt = () => saved.findIndex((m) => m.name.toLowerCase() === name.value.trim().toLowerCase());
  async function saveMix() {
    if (!name.value.trim()) {
      note.textContent = 'Give your mix a name to save it.';
      name.focus();
      return;
    }
    const i = savedAt();
    if (i < 0 && saved.length >= SHELF_SIZE) {
      note.textContent = 'Your library is full. Delete or replace a saved mix first.';
      return;
    }
    const entry = recipe();
    if (
      i >= 0 &&
      !(await app.ask({ title: 'Replace saved mix?', body: 'Replace “' + saved[i].name + '” with the current selection?', yes: 'Replace' }))
    )
      return;
    const next = [entry, ...saved.filter((_, n) => n !== i)];
    if (!keepMixes(next)) {
      note.textContent = 'This browser could not save the mix. You can still plant it.';
      return;
    }
    saved = next;
    redrawLibrary('s0');
    refresh();
    note.textContent = 'Saved in this browser. Open the mix library to use it again.';
    app.sfx('good');
  }
  async function deleteMix() {
    const i = savedAt();
    if (
      i < 0 ||
      !(await app.ask({
        title: 'Delete saved mix?',
        body: 'Remove “' + saved[i].name + '” from this browser? Existing gardens stay in place.',
        yes: 'Delete',
        danger: true,
      }))
    )
      return;
    const next = saved.filter((_, n) => n !== i);
    if (!keepMixes(next)) {
      note.textContent = 'This browser could not change your mix library.';
      return;
    }
    saved = next;
    redrawLibrary();
    refresh();
    note.textContent = 'Removed from the library.';
  }
  function change(id: PropId) {
    if (ids.includes(id)){
      ids = ids.filter((k) => id !== k);delete weights[id];
      if(!ids.length)balance=false;
    }
    else if (ids.length < PALETTE_SIZE) ids.push(id);
    else {
      note.textContent = 'Your mix is full. Remove a type to make room.';
      return;
    }
    app.sfx('click');
    refresh();
  }
  function refresh() {
    status.textContent = ids.length + ' / ' + PALETTE_SIZE;
    clear.disabled = use.disabled = save.disabled = !ids.length;
    trash.disabled = savedAt() < 0;
    fill(
      tray,
      Array.from({ length: PALETTE_SIZE }, (_, i) => {
        const id = ids[i];
        if (!id) return h('span', { class: 'mix-slot empty', 'aria-hidden': 'true' }, icon('plus'));
        const d = PROPS[id];
        return h(
          'button',
          { class: 'mix-slot', title: 'Remove ' + d.name, 'aria-label': 'Remove ' + d.name, onclick: () => change(id) },
          app.portrait('prop', id),
          icon('close'),
          h('span', null, d.name),
        );
      }),
    );
    for (const [id, el] of cards) el.setAttribute('aria-pressed', String(ids.includes(id)));
    plan.value = layout ?? '';
    plan.title = layout ? LAYOUTS[layout].hint : 'Scatter the same amount everywhere.';
    note.textContent =
      ids.length === 0 ? 'Pick up to six types or load a starter mix.' : layout ? LAYOUTS[layout].hint : 'Each type grows where it fits. One Undo removes the whole stroke.';
    b.update();controls();
  }
  function list() {
    const term = search.value.trim().toLowerCase();
    const shown = PROP_IDS.filter((id) => {
      const d = PROPS[id];
      return (
        unlocked(id) &&
        (!kind.value || kind.value === d.kind || (kind.value === 'perch' && !!BOUGHS[id])) &&
        (!habitat.value || d.biomes.includes(habitat.value as Biome)) &&
        (!term || (d.name + ' ' + site(d) + (BOUGHS[id] ? ' perches' : '')).toLowerCase().includes(term))
      );
    });
    fill(
      grid,
      shown.length
        ? shown.map((id) => {
            const previous = cards.get(id);
            if (previous) return previous;
            const d = PROPS[id],
              where = site(d);
            const el = h(
              'button',
              {
                class: 'mix-tile',
                title: [d.name, where, money(d.cost), d.biomes.map((k) => BIOME[k]).join(', ')].join(' · '),
                'data-plant': id,
                onclick: () => change(id),
              },
              app.portrait('prop', id),
              icon('check'),
              h('b', null, d.name),
              h('small', null, where + ' · ' + money(d.cost)),
            );
            cards.set(id, el);
            return el;
          })
        : h('p', { class: 'empty' }, 'No available types match these filters.'),
    );
    grid.scrollTop = 0;
    refresh();
  }
  redrawLibrary();
  list();
  return h(
    'div',
    { class: 'mix-editor' },
    h('div', { class: 'mix-storage' }, library, name, save, trash),
    h('div', { class: 'mix-choice' }, tray, h('div', { class: 'mix-tally' }, status, clear)),
    h('div', { class: 'mix-filter' }, search, kind, habitat, intro, tune),
    grid,tuning,
    h('div', { class: 'mix-brush' }, h('div', null, h('b', null, 'Density'), brush), h('div', null, h('b', null, 'Width'), size), h('div', null, h('b', null, 'Layout'), plan)),
    h('div', { class: 'mix-footer' }, note, btn('Cancel', close), use),
  );
}
