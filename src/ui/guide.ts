// A directory and north-up plan of the actual zoo. It is built while the
// clock is stopped, so renames, new residents and closures need no cache.
import type { Ref, Sim, SpeciesId, BuildingId } from '../core/types.ts';
import { fossilGroups, fossilWords } from '../core/prehistory.ts';
import { animalGroups } from '../core/wildlife.ts';
import { CANOPY_BIRDS } from '../core/canopy.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { nearestExhibit } from '../sim/feedings.ts';
import { nextShow, stageFor } from '../sim/shows.ts';
import type { App } from './app.ts';
import { drawGuidePlan } from './minimap.ts';
import { PAINTS } from '../content/paints.ts';
import { TRANSIT } from '../core/transport.ts';
import { connected } from '../sim/paths.ts';
import { fill, h } from './dom.ts';
import { icon } from './icons.ts';
import { centreOf, iconBtn, refPoint } from './parts.ts';
import { habitWord } from '../sim/animal-habits.ts';
import { dayDate, doing, plural } from './text.ts';

type Group = 'Animals' | 'Named' | 'Attractions' | 'Services' | 'Transport';
export interface Stop {
  ref: Ref | {type:'station';id:number;index:number};
  title: string;
  sub: string;
  x: number;
  y: number;
  species?: SpeciesId;
  keywords?: string;
  building?: BuildingId;
  camera?: number;
  group: Group;
  named?: boolean;
  flight?: number;
  score: number;
}
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[-_]/g, ' ');
const order = (a: Stop, b: Stop) => a.title.localeCompare(b.title, 'en') || a.ref.id - b.ref.id;

const keywords = (id: SpeciesId) => {
  const sp = SPECIES[id];
  return [sp.latin, ...animalGroups(sp), ...fossilGroups(sp), fossilWords(sp)].join(' ');
};

// Include destinations big enough to plan a walk around. Listing every
// bench and picnic table makes the large parks difficult to browse.
const plazaOrder: BuildingId[] = [
  'valley_market','cloud_glasshouse','orchid_court','tide_lab','spring_washrooms',
  'butterfly_dome','firefly_glade','tea_garden','quiet_garden',
];
const plazas = new Set(plazaOrder);
const districts = ['Northwest','North','Northeast','West','Central','East','Southwest','South','Southeast'];
function district(p:Point,world:{w:number;h:number}) {
  const band=(v:number,length:number)=>Math.max(0,Math.min(2,Math.floor(v*3/length)));
  return districts[band(p.x,world.w)+3*band(p.y,world.h)];
}

export function directory(s: Sim) {
  const { state: st } = s;
  const places: Stop[] = [],
    individuals: Stop[] = [];
  for (const e of st.exhibits) {
    const residents = s.d.animalsIn(e.id);
    const main = residents.reduce<(typeof residents)[number] | undefined>(
      (a, b) => (!a || SPECIES[b.species].popularity > SPECIES[a.species].popularity ? b : a),
      undefined,
    );
    const kinds = new Set(residents.map((a) => SPECIES[a.species].name));
    places.push({
      ...centreOf(s, e),
      ref: { type: 'exhibit', id: e.id },
      title: e.name,
      group: 'Animals',
      sub: residents.length ? plural(residents.length, 'animal') + ' · ' + [...kinds].join(', ') : 'Empty exhibit',
      species: main?.species,
      keywords: [...new Set(residents.map(a => a.species))].map(keywords).join(' '),
      camera: main?.id,
      score: main ? SPECIES[main.species].popularity : 0,
    });
  }
  for (const a of st.animals) {
    const bird = CANOPY_BIRDS.has(a.species);
    individuals.push({
      x: a.x,
      y: a.y,
      ref: { type: 'animal', id: a.id },
      group: 'Named',
      named: !!a.named,
      title: a.name,
      sub: SPECIES[a.species].name + ' · ' + (habitWord(s, a) ?? doing(a)),
      keywords: keywords(a.species),
      flight: bird ? (a.act === 'fly' ? 3 : a.act === 'perch' ? 2 : 1) : 0,
      camera: a.id,
      species: a.species,
      score: a.named ? 110 : 0,
    });
  }
  for (const b of st.buildings) {
    const def = BUILDINGS[b.def],
      { role } = def;
    const feature = b.def === 'encounter' || role === 'show';
    const plaza = plazas.has(b.def);
    const ride = (plaza && role === 'rest') || ['entrance', 'ride', 'house', 'show', 'teach', 'view'].includes(role);
    if (!ride && !['food', 'drink', 'restroom', 'firstaid', 'shop', 'staff', 'vet', 'research', 'paleo'].includes(role)) continue;
    const ref: Ref = { type: 'building', id: b.id };
    const site = role === 'show' ? stageFor(s, b) : feature ? s.d.byId.exhibit(nearestExhibit(s, b)) : null;
    const when = b.feeding || b.show;
    const date=role==='show'?nextShow(s,b):when?.next;
    const next = when?.until ? 'In progress' : date ? dayDate(st,date,true) : role==='show'?'On demand':'';
    const detail = feature
      ? [site?.name || 'No exhibit in reach', next].filter(Boolean).join(' · ')
      : role === 'entrance'
        ? st.zooName
        : b.queue
          ? b.queue + ' in line'
          : 'Open';
    const point = refPoint(s, ref)!;
    places.push({
      ...point,
      ref,
      group: ride ? 'Attractions' : 'Services',
      building: b.def,
      title: b.show?.bill?.title || b.program?.title || b.facade?.sign || def.name,
      sub: (plaza ? district(point,st.world)+' · ' : '') + (b.facade?.sign ? def.name+' · ' : '') + (b.open ? detail : 'Closed'),
      keywords: plaza ? 'plaza' : undefined,
      score: !b.open ? 0 : role === 'entrance' ? 160 : feature ? 145 : ride ? 68 : 0,
    });
  }
  for(const line of st.transport??[]) {
    for(const [index,{name,tile}] of line.stops.entries()) {
      const status=!line.open?'Closed':!connected(s,tile)?'Needs path':TRANSIT[line.kind].name;
      places.push({
        ref:{type:'station',id:line.id,index},group:'Transport',
        x:tile%st.world.w+.5,y:Math.floor(tile/st.world.w)+.5,
        title:name,sub:line.name+' · '+status,score:line.open?80:0,
        keywords:['transport','station',TRANSIT[line.kind].name,PAINTS[line.color].name].join(' '),
      });
    }
  }
  // Spread the highlights across the plan, giving shows, talks and each
  // branch of the collection a chance before filling from popular stops.
  const ranked = places.filter((p) => p.score).sort((a, b) => b.score - a.score || order(a, b));
  const spacing = Math.min(st.world.w, st.world.h) * 0.105;
  const highlights: Stop[] = [];
  const offer = (p: Stop) => {
    if (highlights.length < 14 && !highlights.some((a) => Math.hypot(a.x - p.x, a.y - p.y) < spacing)) highlights.push(p);
  };
  for (const p of ranked) if (p.score >= 145) offer(p);
  for (const group of ['land', 'marine', 'prehistoric', 'cryptid'] as const) {
    for (const p of ranked)
      if (p.species && SPECIES[p.species].group === group) {
        const count = highlights.length;
        offer(p);
        if (count !== highlights.length) break;
      }
  }
  while (highlights.length < 14) {
    let best: Stop | undefined,
      top = 0;
    for (const p of ranked) {
      const distance = Math.min(...highlights.map((a) => Math.hypot(a.x - p.x, a.y - p.y)));
      if (distance < spacing) continue;
      const weight = p.score + Math.min(4, distance / spacing) * 19;
      if (weight > top) {
        top = weight;
        best = p;
      }
    }
    if (!best) break;
    highlights.push(best);
  }
  places.sort(order);
  // Show the first of each kind before a row of identical destinations.
  const byKind = new Map<BuildingId,Stop[]>();
  for (const p of places) if (p.building && plazas.has(p.building)) {
    const group=byKind.get(p.building);
    if (group) group.push(p);
    else byKind.set(p.building,[p]);
  }
  const gardens:Stop[]=[];
  for (let i=0,more=true;more;i++) {
    more=false;
    for (const id of plazaOrder) {
      const stop=byKind.get(id)?.[i];
      if (stop) {gardens.push(stop);more=true;}
    }
  }
  // Resolve trail IDs once while the clock is stopped. Missing exhibits
  // should leave a gap in the numbering, not point to a different stop.
  const exhibits = new Map(places.flatMap(p=>p.ref.type==='exhibit' ? [[p.ref.id,p] as const] : []));
  const trails = (st.trails??[]).map(t=>({
    name:fold(t.name),
    stops:t.stops.flatMap((id,i)=>{
      const stop=exhibits.get(id);
      return stop ? [{...stop,sub:'Stop '+(i+1)+' · '+t.name+' · '+stop.sub}] : [];
    }),
  }));
  return { places, individuals: individuals.sort(order), highlights, gardens, trails };
}
type Tab = Group | 'Highlights' | 'Flight' | 'Plazas';
export function searchStops(book: ReturnType<typeof directory>, tab: Tab, text: string): Stop[] {
  const q = fold(text.trim());
  if (!q) {
    if (tab === 'Highlights') return book.highlights;
    if (tab === 'Plazas') return book.gardens;
    if (tab === 'Flight') return book.individuals.filter((a) => a.flight).sort((a, b) => b.flight! - a.flight! || order(a, b));
    if (tab === 'Transport') return book.places.filter(p=>p.group===tab).sort((a,b)=>
      a.ref.id-b.ref.id || (a.ref.type==='station' && b.ref.type==='station'?a.ref.index-b.ref.index:0));
    if (tab === 'Named') return book.individuals.filter((a) => a.named);
    return book.places.filter((p) => p.group === tab);
  }
  const words = q.split(/\s+/);
  const matches = (s: string) => {
    const value = fold(s);
    return words.every((w) => value.includes(w));
  };
  // A specific name jumps directly to that animal. A species query shows
  // the whole exhibit, followed by the individual members of the family.
  const named: Stop[] = [],
    rest: Stop[] = [];
  for (const p of book.individuals) {
    if (matches(p.title)) named.push(p);
    else if (matches(p.title + ' ' + p.sub + ' ' + (p.keywords ?? ''))) rest.push(p);
  }
  const trail=book.trails.filter(t=>t.name===q).flatMap(t=>t.stops);
  const onTrail=trail.length ? new Set(trail.map(p=>p.ref.id)) : null;
  return [
    ...named.sort((a, b) => Number(fold(b.title) === q) - Number(fold(a.title) === q) || b.score - a.score),
    ...trail,
    ...book.places.filter((p) => (!onTrail||p.ref.type!=='exhibit'||!onTrail.has(p.ref.id)) && matches(p.title + ' ' + p.sub + ' ' + (p.keywords ?? ''))),
    ...rest,
  ];
}

interface Point {
  x: number;
  y: number;
}
/** Numbered pins can point at an entire family sharing a tiny patch of
 * ground. Find a clear spot nearby and connect it back to the animal. */
export function spreadPins(sites: Point[], gap: number): Point[] {
  const out: Point[] = [];
  for (const p of sites) {
    let spot = p;
    for (let i = 0; i < 800; i++) {
      const radius = 0.24 * gap * Math.sqrt(i),
        angle = 2.399963 * i;
      const x = Math.max(1, Math.min(99, p.x + radius * Math.cos(angle)));
      const y = Math.max(1, Math.min(99, p.y + radius * Math.sin(angle)));
      if (!out.some((o) => (o.x - x) ** 2 + (o.y - y) ** 2 < gap * gap)) {
        spot = { x, y };
        break;
      }
    }
    out.push(spot);
  }
  return out;
}

export function parkGuide(app: App, close: () => void) {
  const s = app.sim(),
    w = s.state.world,
    book = directory(s);
  let tab: Tab = 'Highlights';
  const query = h('input', {
    type: 'search',
    placeholder: 'Find names, trails or places',
    'aria-label': 'Search the zoo',
    autocomplete: 'off',
    'data-first': !app.touch() && innerWidth > 690,
  });
  const plan = h('canvas', { 'aria-label': 'North-up map of the zoo' });
  drawGuidePlan(s, plan);
  const pins = h('div', { class: 'guide-pins' });
  const chart = h('div', { class: 'guide-chart' }, plan, pins);
  chart.style.aspectRatio = w.w + ' / ' + w.h;
  const pos = (el: HTMLElement, x: number, y: number) => {
    el.style.left = (100 * x) / w.w + '%';
    el.style.top = (100 * y) / w.h + '%';
  };
  const you = h('i', { class: 'guide-here', title: 'Current view' }),
    at = app.game.view.center();
  pos(you, at.x, at.y);
  chart.insertBefore(you, pins);
  const directoryList = h('div', { class: 'guide-list', role: 'list' });
  const status = h('small', { role: 'status' });
  const tabs: Tab[] = ['Highlights', 'Animals', 'Named', 'Attractions', 'Services'];
  if (book.gardens.length) tabs.push('Plazas');
  if (s.state.transport?.length) tabs.push('Transport');
  if (book.individuals.some((a) => a.flight)) tabs.splice(2, 0, 'Flight');
  const buttons = tabs.map((t) =>
    h(
      'button',
      {
        onclick: () => {
          query.value = '';
          tab = t;
          app.sfx('click');
          update();
        },
      },
      t,
    ),
  );
  const leave = () => {
    close();
    app.sfx('open');
    app.tools.set(null);
    app.follow(null);
    if (app.dockOpen()) app.dock(null);
    if (app.bookOpen()) app.book(null);
    if (app.listOpen()) app.list(null);
  };
  plan.addEventListener('click', (e) => {
    const r = plan.getBoundingClientRect();
    const x = ((e.clientX - r.left) * w.w) / r.width,
      y = ((e.clientY - r.top) * w.h) / r.height;
    leave();
    app.select(null);
    app.go(x, y);
  });
  const jump = (p: Stop) => {
    const e = p.ref.type === 'exhibit' && s.d.byId.exhibit(p.ref.id);
    const span = e ? Math.min(30, Math.max(13, Math.sqrt(e.tiles.length) * 2.15)) : p.ref.type === 'animal' ? 9 : 14;
    leave();
    if(p.ref.type==='station'){
      app.select(null);app.game.view.focus(p.x,p.y,11);
    }else app.show(p.ref, span);
  };
  const tip=h('div',{class:'guide-tip'});
  function update() {
    fill(tip,icon('map'),'Choose a pin or a place to go there.',
      tab==='Transport'?icon('train'):icon('camera'),tab==='Transport'?'Manage a line.':'Open a close-up.');
    const results = searchStops(book, tab, query.value);
    const numbered = results.length <= 18;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(!query.value.trim() && tab === tabs[i])));
    status.textContent = plural(results.length, 'result');
    const marks: HTMLElement[] = [];
    const points = results.map((p) => ({ x: (100 * p.x) / w.w, y: (100 * p.y) / w.h }));
    const spots = numbered ? spreadPins(points, innerWidth <= 690 || innerHeight < 570 ? 10.5 : 7.9) : points;
    const rows = results.map((p, i) => {
      const n = String(i + 1);
      const jumpTo = () => jump(p);
      const line=p.ref.type==='station'?s.state.transport?.find(l=>l.id===p.ref.id):undefined;
      const photo = line ? h('img',{alt:'',src:app.game.view.vehicle(line.kind,line.color)}) : p.species ? app.portrait('species', p.species) : p.building ? app.portrait('building', p.building) : icon('paw');
      const main = h(
        'button',
        { class: 'guide-go', onclick: jumpTo, title: p.title + ' · ' + p.sub },
        photo,
        h('span', null, h('b', null, p.title), h('small', null, p.sub)),
      );
      const camera = line ?
        iconBtn('train','Manage '+line.name+' at '+p.title,()=>{leave();app.transport(line.id);},'guide-camera') :
        !!p.camera &&
        iconBtn(
          'camera',
          'Close-up of ' + p.title,
          () => {
            close();
            app.sfx('open');
            app.closeUp(p.camera!);
          },
          'guide-camera',
        );
      const pin = h(
        'button',
        { class: 'guide-pin', title: p.title, tabindex: '-1', 'aria-label': 'Visit ' + p.title, onclick: jumpTo },
        numbered ? n : '',
      );
      const { x, y } = points[i],
        spot = spots[i];
      const dx = spot.x - x,
        dy = spot.y - y;
      if (Math.hypot(dx, dy) > 1) {
        const trace = h('i', { class: 'guide-trace' });
        trace.style.left = x + '%';
        trace.style.top = y + '%';
        trace.style.width = Math.hypot(dx, dy) + '%';
        trace.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
        marks.push(trace);
      }
      pin.style.left = spot.x + '%';
      pin.style.top = spot.y + '%';
      marks.push(pin);
      const row = h('div', { class: 'guide-row', role: 'listitem' }, numbered && h('span', { class: 'guide-number' }, n), main, camera);
      pin.dataset.group = row.dataset.group = p.group;
      if(line) for(const el of [row,pin]) el.style.setProperty('--route',PAINTS[line.color].hex);
      const active = (on: boolean) => {
        row.classList.toggle('highlight', on);
        pin.classList.toggle('highlight', on);
      };
      row.onpointerenter = () => active(true);
      row.onpointerleave = () => active(false);
      row.addEventListener('focusin', () => active(true));
      row.addEventListener('focusout', () => active(false));
      pin.onpointermove = (e) => {
        if (e.pointerType === 'touch' || pin.classList.contains('highlight')) return;
        active(true);
        row.scrollIntoView({ block: 'nearest' });
      };
      pin.onpointerleave = () => active(false);
      return row;
    });
    if (!rows.length)
      rows.push(
        h(
          'div',
          { class: 'empty' },
          query.value.trim()
            ? 'No matches. Try a shorter name.'
            : tab === 'Named'
              ? 'Select an animal and choose Name animal. Animals you name will appear here.'
              : 'No places in this category yet.',
        ),
      );
    pins.classList.toggle('numbered', numbered);
    fill(pins, marks);
    fill(directoryList, rows);
    directoryList.scrollTop = 0;
    query.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing && results[0]) {
        e.preventDefault();
        jump(results[0]);
      }
    };
  }
  query.addEventListener('input', update);
  update();
  return [
    h('div', { class: 'guide-search' }, icon('search'), query, status),
    h('div', { class: 'guide-tabs', role: 'group', 'aria-label': 'Show on the map' }, ...buttons),
    h('div', { class: 'guide-body' }, h('div', { class: 'guide-frame' }, chart), directoryList),
    tip,
  ];
}
