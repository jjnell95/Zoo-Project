import { TANK_DEPTHS, DEPTH_NAME, tankDepth } from '../core/tank-depth.ts';
// Paint and colors: the swatches, the scheme cards of the Colors tab, the brush, and the same swatches in the panels of a building, a sign and an exhibit.
import { FILTERS, TANK_LIGHTS } from '../core/tank-light.ts';
import { h, Binds, editable, isPhone, type Child } from './dom.ts';
import { icon } from './icons.ts';
import { btn, section } from './parts.ts';
import type { App } from './app.ts';
import type { Building, Coat, Exhibit, PaintId, SchemeId } from '../core/types.ts';
import { BARRIER_IDS } from '../content/index.ts';
import { PAINTS, PAINT_IDS, SCHEMES, SCHEME_IDS, coatOf, hasAccent, paintable, stainable, zooCoat } from '../content/paints.ts';
import { isSign, MOST_WORDS, signFace } from '../sim/signs.ts';
import { isTrophy } from '../sim/trophies.ts';
import { metalOf } from '../content/awards.ts';
import { outline } from './geom.ts';

type Pick = Coat[0];
const paint = (id: PaintId | null | undefined) => `--paint:${id ? PAINTS[id].hex : 'transparent'}`;
/** A row of paint cans, one of them open. `plain` is what no paint at all is called, `zoo` adds a chip for the zoo's own color. */
export function swatches(b: Binds, label: string, get: () => Pick, set: (v: Pick) => void, o: { plain?: string; zoo?: () => PaintId | null; none?: 'own' | null } = {}): HTMLElement {
  const none = o.none === undefined ? 'own' : o.none, name = b.text(h('span', { class: 'paint-name' }), () => { const v = get(); return v && v !== 'own' ? PAINTS[v].name : v === none ? o.plain ?? 'As built' : 'Zoo colors'; });
  const chip = (v: Pick, title: string, cls: string, style?: string, ...kids: Child[]) => { const x = h('button', { class: `can ${cls}`, style, title, 'aria-label': title, onclick: () => { set(v); b.update(); } }, ...kids); return b.attr(x, 'aria-pressed', () => String(get() === v)); };
  const zoo = o.zoo && chip(null, 'Same as the zoo', 'can-zoo', undefined, icon('zoo')); if (zoo) b.attr(zoo, 'style', () => paint(o.zoo!()));
  const cans = h('div', { class: 'cans' }, zoo, chip(none, o.plain ?? 'As built', 'can-own', undefined, icon('undo')), PAINT_IDS.map(id => chip(id, PAINTS[id].name, '', paint(id))));
  // Where the row slides, open it at the can in use.
  setTimeout(() => { const on = cans.querySelector<HTMLElement>('[aria-pressed=true]'); if (on && cans.scrollWidth > cans.clientWidth) cans.scrollLeft = on.offsetLeft - cans.offsetLeft - cans.clientWidth / 2; });
  return h('div', { class: 'paint-row', role: 'group', 'aria-label': label }, h('p', { class: 'paint-head' }, h('b', null, label), name), cans);
}
/** Main color and accent. The accent stays away where there is nothing to use it on. */
export function coatRows(app: App, b: Binds, get: () => Coat, set: (c: Coat) => void, def?: Building['def']): HTMLElement[] {
  const zoo = (i: 0 | 1) => () => def ? zooCoat(app.sim().state.colors, def)[i] : null, row = (i: 0 | 1) => swatches(b, i ? 'Accent' : 'Main color', () => get()[i], v => { const c: Coat = [...get()]; c[i] = v; set(c); }, { zoo: zoo(i) });
  return !def || hasAccent(def) ? [row(0), row(1)] : [row(0)];
}
/** Three little awnings in the colors of a scheme. */
const awnings = (pairs: readonly (readonly [PaintId, PaintId])[]) => h('span', { class: 'awnings', 'aria-hidden': 'true' }, pairs.map(([a, c]) => h('i', { style: `--paint:${PAINTS[a].hex};--trim:${PAINTS[c].hex}` })));

/** What the Colors tab shows: a scheme for the whole zoo on top, the brush for a single building below it. */
export class PaintShop {
  private b = new Binds(); private brush = new Binds();
  constructor(private app: App) {}
  update() { this.b.update(); this.brush.update(); }
  schemes(): HTMLElement {
    const { app } = this, b = this.b = new Binds(), now = () => app.sim().state.colors, own = () => { const c = now(); return Array.isArray(c) ? c : null; };
    const card = (name: string, title: string, art: Child, on: () => boolean, go: () => void, cls = '') => { const x = h('button', { class: 'scheme' + cls, title, onclick: () => { if (!on()) go(); this.update(); } }, art, h('span', null, name)); return b.attr(x, 'aria-pressed', () => String(on())); };
    const wear = (colors: SchemeId | [PaintId, PaintId] | null) => app.run({ type: 'zooColors', colors }, 'click');
    const mine = b.swap(h('span', { class: 'awnings', 'aria-hidden': 'true' }), () => String(own() ?? 'ocean,sunflower'), () => { const [a, c] = own() ?? ['ocean', 'sunflower'] as const; return [0, 1, 2].map(() => h('i', { style: `--paint:${PAINTS[a].hex};--trim:${PAINTS[c].hex}` })); });
    const mix = b.show(h('div', { class: 'own-colors' }, ([0, 1] as const).map(i => { const set = (v: Pick) => { const c = own(); if (!c || !v || v === 'own' || c[i] === v) return; const next: [PaintId, PaintId] = [...c]; next[i] = v; wear(next); }; const row = swatches(b, i ? 'Accent' : 'Main color', () => own()?.[i] ?? null, set); row.querySelector('.can-own')!.remove(); return row; })), () => !!own());
    return h('div', { class: 'paint-shop' }, h('p', { class: 'paint-say' }, h('b', null, 'Zoo colors'), ' Every building wears them, except those you paint yourself.'),
      h('div', { class: 'schemes' }, card('As built', 'Every building in the colors it came in', h('span', { class: 'awnings as-built', 'aria-hidden': 'true' }, h('i', { style: '--paint:#E0382B;--trim:#FFC933' }), h('i', { style: '--paint:#2C84D0;--trim:#FDF0D0' }), h('i', { style: '--paint:#8557C0;--trim:#FFC933' })), () => !now(), () => wear(null)),
        SCHEME_IDS.map(id => card(SCHEMES[id].name, SCHEMES[id].blurb, awnings(SCHEMES[id].pairs), () => now() === id, () => wear(id))),
        card('Your own', 'Choose two colors for the whole zoo', mine, () => !!own(), () => { wear(['ocean', 'sunflower']); this.update(); mix.scrollIntoView?.({ block: 'nearest' }); }, ' wide')),
      mix);
  }
  /** The brush. With a mouse a color takes it in hand at once. On a phone the button does, because the ground has to come into view first. */
  tool(): Child[] {
    const { app } = this, b = this.brush = new Binds(), T = app.tools, on = () => T.tool?.kind === 'paint', arm = () => { if (!on()) T.set({ kind: 'paint' }); };
    const go = btn('Paint a building', () => { app.sfx('click'); if (on()) T.set(null); else { arm(); if (isPhone()) app.root.classList.add('fold'); T.setOpts({}); } }, { icon: 'brush', cls: 'paint-go', title: 'Then click a building or the fence of an exhibit' }); b.attr(go, 'aria-pressed', () => String(on()));
    return [...coatRows(app, b, () => T.opts.coat, coat => { app.sfx('click'); T.setOpts({ coat }); if (!isPhone()) arm(); }), go,
      h('p', { class: 'paint-tip' }, app.touch() ? 'Tap a building, or a fence to paint it all around. Free, and you can always undo.' : 'Click a building, or a fence to paint it all around. Alt+click copies its colors. Free, and you can always undo.')];
  }
}

/** Colors of one building, in its panel. Every pick is one step of undo. */
export function buildingColors(app: App, b: Binds, B: () => Building): HTMLElement | null {
  const id = B().id, { def } = B(); if (!paintable(def)) return null;
  return section('Colors', coatRows(app, b, () => B().paint ?? [null, null], coat => app.run({ type: 'paint', building: id, coat }, 'click'), def));
}
/** The picture of a building in the paint it wears. */
export const dressed = (app: App, b: Binds, B: () => Building) => { const key = () => { if (isTrophy(B().def)) return `${B().def}:${metalOf(B().award)}`; const [m, a] = coatOf(app.sim().state, B()); return B().def + (m || a ? `:${m ?? '-'}:${a ?? '-'}` : ''); }; return b.swap(h('span', { class: 'dressed' }), ()=>key()+JSON.stringify(B().facade??null), () => B().facade ? h('img',{class:'portrait',alt:'',src:app.game.view.workshop(B(),.14,128)}) : app.portrait('building', key())); };
/** The words on a sign: typed over like any name, and given back to the sign with one button. */
export function signPanel(app: App, b: Binds, B: () => Building): HTMLElement | null {
  const { id, def } = B(); if (!isSign(def)) return null; const say = () => { const f = signFace(app.sim(), B()); return f.over ? `${f.over} ${f.text}` : f.text; };
  const words = editable(b, 'Click to write on the sign', say, v => app.run({ type: 'signWords', building: id, words: v }, 'click'), 'sign-words', MOST_WORDS);
  return section('What it says', words, h('p', { class: 'note' }, def === 'exhibit_sign' ? 'Up to 28 letters. Left alone, it shows the name of the nearest exhibit.' : 'Up to 28 letters. Left alone, it welcomes guests to your zoo.'),
    b.show(btn(def === 'exhibit_sign' ? 'Use the exhibit’s name' : 'Use the zoo’s name', () => app.run({ type: 'signWords', building: id, words: '' }, 'click'), { icon: 'undo' }), () => !!B().words));
}
/** Paint for the fence of an exhibit, where it has one that takes paint. */
export function fenceColor(app: App, b: Binds, E: () => Exhibit): HTMLElement {
  const sim = app.sim(), id = E().id; let at = -1, takes = false;
  const can = () => { if (at !== sim.d.versions.barriers) { at = sim.d.versions.barriers; const w = sim.state.world; takes = outline(w, E().tiles).some(e => w.barrier[e] && stainable(BARRIER_IDS[w.barrier[e] - 1])); } return takes; };
  return b.show(section('Fence color', swatches(b, 'Paint', () => E().stain ?? null, v => app.run({ type: 'stain', exhibit: id, stain: v === 'own' ? null : v }, 'click'), { none: null, plain: 'As built' })), can);
}

export function waterDepth(app:App,b:Binds,get:()=>Exhibit){
  const label='Water depth';
  return h('div',{class:'paint-row',role:'group','aria-label':label},
    h('p',{class:'paint-head'},h('b',null,label),
      b.text(h('span',{class:'paint-name'}),()=>tankDepth(get())+' tiles')),
    h('div',{class:'water-depth'},TANK_DEPTHS.map(depth=>{
      const name=DEPTH_NAME[depth],title=name+' · '+depth+' tiles deep';
      const button=h('button',{title,'aria-label':title,style:'--fill:'+depth*18+'%',
        onclick:()=>{
          if(tankDepth(get())!==depth)app.run({type:'tankDepth',exhibit:get().id,depth},'click');
          b.update();
        }},h('span',{'aria-hidden':'true'}),name);
      return b.attr(button,'aria-pressed',()=>String(tankDepth(get())===depth));
    })),
    h('p',{class:'paint-tip'},'Raise the glass and waterline for longer dives above a viewing gallery.'));
}

/** Cosmetic light filters. Water quality remains visible through all five. */
export function tankLighting(app:App,b:Binds,get:()=>Exhibit){
  const label='Aquarium lighting';
  const chosen=b.text(h('span',{class:'paint-name'}),()=>{
    const key=get().tankLight;
    return key?FILTERS[key].name:'Natural';
  });
  return h('div',{class:'paint-row',role:'group','aria-label':label},
    h('p',{class:'paint-head'},h('b',null,label),chosen),
    h('div',{class:'cans'},[null,...TANK_LIGHTS].map(light=>{
      const title=light?FILTERS[light].name:'Natural lighting';
      const swatch=h('button',{title,'aria-label':title,class:'can'+(light?'':' can-own'),
        style:light?'--paint:'+FILTERS[light].swatch:undefined,
        onclick:()=>{
          if((get().tankLight??null)!==light)app.run({type:'tankLight',exhibit:get().id,light},'click');
          b.update();
        }},!light&&icon('undo'));
      return b.attr(swatch,'aria-pressed',()=>String((get().tankLight??null)===light));
    })));
}
