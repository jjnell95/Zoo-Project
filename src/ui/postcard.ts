// A photograph of the current view, with an optional souvenir border. All the art
// comes from this park and the same model portraits seen in the catalog.
import { SPECIES } from '../content/species.ts';
import { ISLAND_ANIMALS } from '../content/ids.ts';
import { momentOf } from '../core/field-moments.ts';
import { fieldStamp } from './field-stamp.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';
import { columns, sheets, side } from './art/index.ts';
import type { App } from './app.ts';
import { lightRow } from './daylight.ts';
import { Binds, h, type Child } from './dom.ts';
import { icon } from './icons.ts';
import { btn } from './parts.ts';
import { monthYear } from './text.ts';

const colors = ['#24785C', '#BC5439', '#257387', '#AA742C'];
const load = async (src: string) => { const image = new Image(); image.src = src; await image.decode(); return image; };
type Picture = { image: HTMLImageElement; index: number };
/** What turns a grab of the screen into a print: the soft dark corners the wildlife camera shows on screen
 * (`.wildlife` in park.css, which a photo of the canvas alone would lose), and under a border a breath of the
 * card's own warm paper, so that photo and card look like one thing. */
export function finish(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, paper: boolean) {
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (paper) { c.globalCompositeOperation = 'multiply'; c.fillStyle = '#FFF4DC'; c.globalAlpha = .42; c.fillRect(x, y, w, h); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
  // An ellipse through the corners, as the browser draws the gradient on screen.
  c.translate(x + w / 2, y + h / 2); c.scale(w / 2, h / 2);
  const shade = c.createRadialGradient(0, 0, 0, 0, 0, Math.SQRT2);
  shade.addColorStop(.55, 'rgba(14,24,14,0)'); shade.addColorStop(1, 'rgba(14,24,14,' + (paper ? .2 : .17) + ')');
  c.fillStyle = shade; c.fillRect(-1, -1, 2, 2);
  c.restore();
}

export function postcard(app: App, close: () => void, animal?: number): Child {
  const sim = app.sim(), s = sim.state, ref = app.selected();
  const subject = animal === undefined ? null : sim.d.byId.animal(animal);
  const guest = !subject && ref?.type === 'guest' ? sim.d.byId.group(ref.id) : null;
  const date = monthYear(s.startMonth, s.startYear, Math.floor(s.tick / TICKS_PER_MONTH));
  const cap = h('input', { type: 'text', value: subject?.name ?? s.zooName, maxlength: 40, autocomplete: 'off' });
  const blank = h('input', { type: 'checkbox' });
  const moment=subject&&app.fieldStars.has(subject.species)?momentOf(subject.species):undefined;
  const stamp=h('input',{type:'checkbox',checked:!!moment});
  const field = h('label', { class: 'field' }, h('span', null, 'Caption'), cap);
  const canvas = h('canvas', { role: 'img', 'aria-label': 'Your zoo postcard' });
  const note = h('p', { class: 'note', role: 'status' }, 'Taking your photo…');
  const save = btn('Save picture', () => {
    const name = (cap.value.trim() || s.zooName).replace(/[^\p{L}\p{N} .-]/gu, '').trim().slice(0, 48);
    // A wildlife photo keeps its soft corners without the border. A plain view of the zoo is saved as it was taken.
    const link = h('a', { href: blank.checked && !subject ? source : canvas.toDataURL('image/jpeg', blank.checked ? 0.96 : 0.95), download: (name || 'My zoo') + '.jpg' });
    link.click();
  }, { kind: 'main', icon: 'save' });
  save.disabled = true;
  let source = '';
  // Any light will do for a card. The zoo itself stays in the one it is in.
  let light = app.daylight.light;
  // Switching light twice can finish decoding the first picture last.
  let request=0;
  const rows=new Binds(),retake=()=>{
    const job=++request;
    save.disabled=true;
    void prepare(job).catch(()=>{if(job===request)oops();});
  };
  const lights = lightRow(rows, () => light, v => { light = v; rows.update(); app.sfx('click'); retake(); });
  async function prepare(job:number) {
    const shot = app.game.view.snapshot(true, light);
    if (!shot) throw new Error('Empty view');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    const visit = guest?.visit?.stamps?.map(e => e.source) ?? [];
    const star = subject ? subject.species : ref?.type === 'animal' ? sim.d.byId.animal(ref.id)?.species :
      ref?.type === 'building' ? sim.d.byId.building(ref.id)?.def : null;
    const residents = subject ? (subject.exhibit ? sim.d.animalsIn(subject.exhibit) : [subject]) : ref?.type === 'exhibit' ? sim.d.animalsIn(ref.id) : s.animals;
    const ids = visit.length ? visit : [...new Set([star, ...residents.map(a => a.species)].filter(Boolean))];
    const photo = await load(shot);
    const cache = new Map<string, Promise<HTMLImageElement>>();
    const pictures: Picture[] = [];
    for (const id of ids.slice(0, 4)) {
      if (!id) continue;
      const sheet = sheets.species.ids.includes(id) ? sheets.species : sheets.building, index = sheet.ids.indexOf(id);
      if (index < 0) continue;
      if (!cache.has(sheet.src)) cache.set(sheet.src, load(sheet.src));
      pictures.push({ image: await cache.get(sheet.src)!, index });
    }
    if(job!==request)return;
    source=shot;
    function paint() {
      const w = photo.naturalWidth, h = photo.naturalHeight;
      const margin = blank.checked ? 0 : Math.round(w * 0.023), strip = blank.checked ? 0 : Math.round(w * 0.135);
      canvas.width = w + 2 * margin; canvas.height = h + 2 * margin + strip;
      const c = ctx!;
      c.fillStyle = '#FFF5D8'; c.fillRect(0, 0, canvas.width, canvas.height);
      c.drawImage(photo, margin, margin);
      if (margin || subject) finish(c, margin, margin, w, h, !!margin);
      if (!margin) return;
      c.translate(margin, margin);
      const stamped=stamp.checked&&subject&&moment&&pictures.length>0;
      c.strokeStyle = '#6F4A29'; c.lineWidth = w * 0.003; c.strokeRect(0, 0, w, h);
      if(stamped)fieldStamp(c,w,h,pictures[0],moment[1],SPECIES[subject.species].water==='aquatic',
        app.fieldStars.count===ISLAND_ANIMALS.length);
      c.translate(0, h);
      const d = w * 0.107, gap = w * 0.009, width = stamped?w*.643:w - pictures.length * (d + gap) - 2 * gap;
      c.fillStyle = '#21573B'; c.font = '400 ' + (w * 0.059) + 'px "Lilita One", sans-serif';
      c.fillText(cap.value.trim() || s.zooName, gap, strip * 0.58, width);
      c.fillStyle = '#74502F'; c.font = '600 ' + (w * 0.027) + 'px Signika, sans-serif';
      c.fillText((subject ? SPECIES[subject.species].name + ' · ' + s.zooName + ' · ' : guest ? guest.name + ' · ' : '') + date, gap, strip * 0.91, width);
      if(stamped)return;
      pictures.forEach(({ image, index }, i) => {
        c.save(); c.translate(w - (pictures.length - i - 0.5) * (d + gap), strip * 0.58);
        c.rotate(i % 2 ? 0.07 : -0.06);
        c.fillStyle = '#FFFBEB'; c.strokeStyle = colors[i]; c.lineWidth = d * 0.052;
        c.beginPath(); c.arc(0, 0, d * 0.46, 0, Math.PI * 2); c.fill(); c.stroke();
        c.setLineDash([d * 0.045, d * 0.034]); c.lineWidth = d * 0.012;
        c.beginPath(); c.arc(0, 0, d * 0.398, 0, Math.PI * 2); c.stroke();
        c.drawImage(image, index % columns * side, Math.floor(index / columns) * side, side, side, -d * 0.39, -d * 0.39, d * 0.78, d * 0.78);
        c.restore();
      });
    }
    cap.oninput = paint;
    stamp.onchange=paint;
    blank.onchange = () => { stamp.disabled=cap.disabled=blank.checked; paint(); };
    paint(); save.disabled = false;
    note.classList.add('photo-hint');
    note.textContent = visit.length ? 'With stamps from ' + guest!.name + '’s visit.' :
      moment ? 'You earned the “'+moment[1]+'” stamp. Choose Photo only to hide the border.' :
      subject ? 'Save this postcard or choose Photo only for a borderless picture.' :
      'For a different photo, close this window and move the view.';
  }
  function oops() { note.classList.remove('photo-hint');note.textContent = 'The camera could not take a picture. Close this window and try again.'; }
  retake();
  const option=(input:HTMLInputElement,label:string)=>
    h('label',{class:'tick'},input,h('i',null,icon('check')),h('span',null,label));
  return [
    h('div',{class:'print'},canvas),
    h('div',{class:'photo-tools'},field,
      h('div',{class:'photo-edit'},moment&&option(stamp,'Field stamp'),option(blank,'Photo only')),
      h('div',{class:'field photo-light'},h('span',null,'Light'),lights),
      note,h('div',{class:'btns end'},btn('Close',close),save))
  ];
}
