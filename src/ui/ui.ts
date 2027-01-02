import { tourPassage } from '../sim/gallery-tour.ts';
import { catalogKeys, listKeys, editCommand, shifted, type DeskAction } from './shortcuts.ts';
import { gardenEditor } from './garden-style.ts';
import { walkPassage } from './passage-tour.ts';
import './passage.css';
import './problems.css';
import './sheet-memory.css';
import { passportFor } from './trail-passport.ts';
import { Endings } from './endings.ts';
import { walksMenu } from './walks-menu.ts';
import { birdEditor } from './aviary.ts';
import { passageEditor } from './passage.ts';
import { furnishingEditor } from './furnish.ts';
import { plantExhibit } from './exhibit-garden.ts';
import './guest-manager.css';
import './guest-trails.css';
import { careRounds } from './care-rounds.ts';
import { SHEET, blank, memories, putAway, putBack, type Memory, type SheetId, type LeaveSheet } from './sheet-memory.ts';
import { herdManager } from './herd-manager.ts';
import { unsavedSizes } from './herd-sizes.ts';
import { guestManager } from './guest-manager.ts';
// The interface: builds the frame round the world, routes keys, and refreshes live numbers five times a second.
import './style.css';
import './work-slip.css';
import './emergency.css';
import { EmergencyBanner } from './emergency.ts';
import './title.css';
import './park.css';
import './catalog-filters.css';
import './species-compare.css';
import './paint-shop.css';
import './blueprints.css';
import './workshop.css';
import './plaza.css';
import './exhibit-row.css';
import './exhibit-trial.css';
import './marine-show.css';
import { showEditor, watchShow } from './marine-show.ts';
import { watchExhibit } from './exhibit-trial.ts';
import './build-first.css';
import { feedingSpot } from './feeding-spot.ts';
import { editCourse } from './lure-course.ts';
import { editFence } from './exhibit-fence.ts';
import { resizeExhibit } from './resize-exhibit.ts';
import { editTerrain } from './exhibit-terrain.ts';
import { neighborDialog } from './neighbor-sites.ts';
import { arrivals } from './exhibit-plan.ts';
import { habitatDesigner } from './habitat-designer.ts';
import { ParkView } from './park-view.ts';
import './park-view.css';
import { buildShortcuts } from './build-shortcuts.ts';
import { openingSheet } from './build-first.ts';
import { districts } from './districts.ts';
import { plaza } from './plaza.ts';
import './transport.css';
import './custom-zoo.css';
import { TransportDesk } from './transport.ts';
import { livePark } from './live-park.ts';
import { workshop } from './workshop.ts';
import { animalStudy } from './animal-study.ts';
import { groupCounts } from './group-counts.ts';
import { suggestedGroup, dependents } from '../sim/adoption.ts';
import { SPECIES } from '../content/index.ts';
import './animal-study.css';
import './viewing-path.css';
import { pathPlanner } from './viewing-path.ts';
import { guestWalk } from '../sim/guest-walk.ts';
import { walkTrail } from './guest-walk.ts';
import { newTrail } from './guest-trails.ts';
import { grown } from '../sim/animal-memory.ts';
import type { Game, Ui, NewGame, Sfx } from '../core/game.ts';
import type { Command, OverlayId, Outcome, Ref, ScenarioDef, Sim, SpeciesId } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import type { App, Category, Client, HabitatTarget, PortraitKind } from './app.ts';
import { h, isPhone, reducedMotion } from './dom.ts';
import { icon } from './icons.ts';
import { loadPrefs, savePrefs } from './prefs.ts';
import { Tools, poseable, type Arrow } from './tools.ts';
import { Hud } from './hud.ts';
import { Daylight, SLOW_TURN, turnLight } from './daylight.ts';
import { Dock } from './dock.ts';
import { Lists } from './lists.ts';
import { Watch } from './problems.ts';
import { Wildlife } from './wildlife.ts';
import { FieldStars } from './field-stars.ts';
import { Inspector } from './inspect.ts';
import { Books } from './books.ts';
import { parkGuide } from './guide.ts';
import { Dialogs } from './dialogs.ts';
import { NewExhibit } from './newex.ts';
import { Title } from './title.ts';
import { Coach } from './coach.ts';
import { blueprintSheet } from './blueprint-sheet.ts';
import { printKey } from './print-items.ts';
import { catalogClient, centreOf, iconBtn, refPoint } from './parts.ts';
import { pending } from './offers.ts';
import { boxOf, fitInto, takes, type Box } from './boxes.ts';
import { BUILDINGS } from '../content/index.ts';
import { printed } from './printed.ts';
import { columns, sheets, side } from './art/index.ts';
import { OVERLAY } from './text.ts';

const REFRESH = 0.2, OVERLAYS = Object.keys(OVERLAY) as OverlayId[];

/** One animal cut from its sheet, for the signs beside the exhibits. */
async function headshot(id: SpeciesId): Promise<CanvasImageSource | null> {
  const i = sheets.species.ids.indexOf(id); if (i < 0) return null;
  const img = await printed('species'), c = h('canvas', { width: side, height: side }); c.getContext('2d')?.drawImage(img, (i % columns) * side, Math.floor(i / columns) * side, side, side, 0, 0, side, side); return c;
}
function thumbnail(kind: PortraitKind, id: string, cls: string): HTMLElement | null {
  const sheet = sheets[kind], i = sheet.ids.indexOf(id);
  if (i < 0) return null;
  const image = printed(kind);
  const cell = h('canvas', { width: side, height: side, class: 'por', 'aria-hidden': 'true' });
  const box = h('span', { class: `portrait p-${kind} ${cls}` }, cell);
  void image.then(img => {
    cell.getContext('2d')?.drawImage(img, (i % columns) * side, Math.floor(i / columns) * side, side, side, 0, 0, side, side);
  }).catch(() => cell.replaceWith(icon('paw', 'por-none')));
  return box;
}

/** Milliseconds of a frame for drawing them: few, but on a machine that takes long over a frame anyhow a quarter of it, or a shelf would stay blank for seconds. */
const share = (dt: number, least: number) => Math.max(least, Math.min(45, dt * 250));
interface Wanted { img: HTMLImageElement; kind: PortraitKind; id: string; px: number; key: string; print?: Blueprint }
class Portraits {
  private done = new Map<string, string>(); private queue: Wanted[] = []; private seen: IntersectionObserver | null = null; private waiting = new WeakMap<Element, Wanted>();
  constructor(private game: Game) { if (typeof IntersectionObserver !== 'undefined') this.seen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { const w = this.waiting.get(e.target); this.seen!.unobserve(e.target); if (w) this.queue.push(w); } }, { rootMargin: '120px' }); }
  make(kind: PortraitKind, id: string, cls = '', print?: Blueprint): HTMLElement {
    if (!print && !/\bhuge\b/.test(cls)) { const cell = thumbnail(kind, id, cls); if (cell) return cell; }
    const px = /\bhuge\b/.test(cls) ? 480 : 192, key = `${kind}:${id}:${px}`, img = h('img', { class: 'por', alt: '', draggable: 'false' }), box = h('span', { class: `portrait p-${kind} ${cls}` }, img), url = this.done.get(key);
    img.onload = () => img.classList.remove('wait'); img.classList.add('wait');
    if (url) img.src = url; else if (url === '') img.replaceWith(this.stand(kind)); else { const want = { img, kind, id, px, key, print }; if (this.seen) { this.waiting.set(img, want); this.seen.observe(img); } else this.queue.push(want); }
    return box;
  }
  /** A pictogram where no picture can be drawn. */
  private stand(k: PortraitKind) { return icon(k === 'species' ? 'paw' : k === 'prop' ? 'tree' : k === 'staff' ? 'person' : k === 'building' ? 'house' : k === 'barrier' ? 'wall' : 'ground', 'por-none'); }
  pump(ms: number) {
    const end = performance.now() + ms;
    while (this.queue.length && performance.now() < end) {
      // What is on the screen now comes before what was scrolled past or shut away again.
      const at = Math.max(0, this.queue.findIndex(w => w.img.offsetParent)), q = this.queue.splice(at, 1)[0]; let url = this.done.get(q.key);
      if (url == null) { try { url = (q.print ? this.game.view.design(q.print, q.px) : this.game.view.portrait(q.kind, q.id, q.px)) || ''; } catch { url = ''; } this.done.set(q.key, url); if (this.done.size > 700) for (const k of this.done.keys()) if (k.startsWith('staff:guest:') || k.startsWith('terrain:print:')) this.done.delete(k); }
      if (url) q.img.src = url; else q.img.replaceWith(this.stand(q.kind));
    }
  }
}

export function createUi(root: HTMLElement, game: Game): Ui {
  game.view.heads?.(headshot);
  const prefs = loadPrefs(), portraits = new Portraits(game), keys = new Set<string>(), world = h('div', { class: 'world' });
  let playing = false, wanted = false, overlay: OverlayId = 'none', following: Ref | null = null, grid = false, faded = false, clock = 0, detach: (() => void) | null = null, bound: Sim | null = null;
  let resume: Category | null = null;                        // the tab of the catalog a page was opened from. Its Close button and Escape lead back there; going anywhere else forgets it
  let memory = memories(), left: SheetId | null = null;       // what the big sheets remember of this zoo, and the one the player left to look at something
  root.classList.add('mm'); root.append(world);
  /** One of the big sheets. `make` gets the way out that leaves a way back. */
  let returnToPark:(()=>void)|undefined;
  function sheet(id: SheetId, make: (away: LeaveSheet) => HTMLElement, onClose?: () => void) {
    keys.clear(); hud.closePop(); app.sfx('open'); app.setLeft(null); const m: Memory<unknown, unknown> = memory[id];
    const view=game.view.rememberView(),selection=inspect.remember(),list=lists.remember(),layer=overlay,chase=following;
    const origin=live, park=game.sim;
    dialogs.show(SHEET[id], close => make(destination => {
      const spot=origin?.place();
      close();
      if(destination && origin)return;
      origin?.close();
      app.setLeft(id);
      returnToPark=()=>{
        if(app.tools.tool)app.tools.set(null);
        app.follow(null);app.setOverlay(layer);list();selection();view();
        if(chase&&refPoint(app.sim(),chase))app.follow(chase);
        if(spot && game.sim===park){
          app.livePark();
          live?.resume(spot);
        }
      };
    }), { report:true,cls: { care: 'care-rounds', animals: 'herd-manager', guests: 'guest-manager' }[id], before: box => putAway(m, box), onClose:()=>{
      if(origin && origin===live && game.sim===park)origin.resume();
      if(!origin&&game.sim===park)clock=REFRESH;
      onClose?.();
    } });
  }

  let live: ReturnType<typeof livePark> | undefined;
  let space = false;                                         // Space is down
  let keyed = false;                                         // what has the focus was reached with the keyboard. Asked when it gets it: any key pressed later makes a button that was only clicked look just the same

  const app: App = {
    fieldStars:new FieldStars(),
    game, root, prefs, daylight: new Daylight(prefs), tools: null as unknown as Tools, watch: null as unknown as Watch,
    sim: () => { if (!game.sim) throw new Error('No zoo is open.'); return game.sim; }, playing: () => playing && !!game.sim,
    sfx: (s: Sfx, o) => game.audio.play(s, o), toast: (t, tone, go, ms) => hud.toast(t, tone, go, ms), ask: q => dialogs.ask(q), nameAnimals: ids => dialogs.nameAnimals(ids, refresh),
    transport(id) { app.setLeft(null); keys.clear(); hud.closePop(); transport.open(id); },
    livePark() {
      if (live || app.sim().state.planning || dialogs.open() || transport.active || wildlife.active) return;
      keys.clear(); hud.closePop(); app.setLeft(null); app.sfx('open');
      dialogs.show('Live park map', close => {
        live = livePark(app, close);
        hud.onLiveMap(true);
        return live.el;
      }, { cls: 'live-park', live: true, onClose: () => { live = undefined; hud.onLiveMap(false); clock = REFRESH; } });
    },
    opening() { if(app.sim().state.planning){app.sfx('open');dialogs.show('Opening day',close=>openingSheet(app,close),{cls:'opening-day'});} },
    districts(seed) { app.setLeft(null); app.sfx('open'); dialogs.show('District palettes',close=>districts(app,close,seed),{cls:'districts'}); },
    plaza(station) { app.setLeft(null); app.sfx('open'); dialogs.show('Plaza designer',close=>plaza(app,close,station),{cls:'plaza'}); },
    left:()=>left,setLeft(id){left=id;if(!id)returnToPark=undefined;if(playing&&game.sim)hud.update();},
    comeBack(){
      const id=left;if(!id)return;
      const spot=memory[id];returnToPark?.();returnToPark=undefined;
      if(id==='care')openCare();else if(id==='animals')openAnimals();else openGuests();
      putBack(spot,[...root.querySelectorAll<HTMLElement>('.veil>.modal')].at(-1)!);
    },
    manageCare(exhibit){memory.care=blank(memory.care.look);if(exhibit)memory.care.spot.exhibit=exhibit;openCare();},
    manageAnimals(need,exhibit,tab){
      memory.animals=blank(need||exhibit||tab?{}:memory.animals.look);
      openAnimals(need,exhibit,tab);
    },
    manageGuests(page,need,exhibit){
      memory.guests=blank(page?{}:memory.guests.look);
      openGuests(page,need,exhibit);
    },
    editShow(id){
      app.sfx('open');
      dialogs.show('Marine show',close=>showEditor(app,id,close),{cls:'marine-editor'});
    },
    rehearse(model){
      let leave:undefined|(()=>void);
      dialogs.show('Rehearsal',close=>{
        const visitor=watchShow(app,model,close);
        leave=visitor.leave;
        root.classList.add('trial');
        return visitor.el;
      },{cls:'exhibit-trial',onClose:()=>{root.classList.remove('trial');leave?.();}});
    },
    testExhibit(trial,light,pin){
      let leave:undefined|(()=>void);
      dialogs.show('Habitat test',close=>{
        const visitor=watchExhibit(app,trial,light,close,pin);
        leave=visitor.leave;
        root.classList.add('trial');
        return visitor.el;
      },{cls:'exhibit-trial',onClose:()=>{
        root.classList.remove('trial');
        leave?.();
      }});
    },
    feedingSpot(id,back){app.sfx('open');dialogs.show('Feeding spot',close=>feedingSpot(app,id,close),{cls:'plaza habitat-designer meal-place',onClose:andBack(back)});},
    editCourse(id){app.sfx('open');dialogs.show('Set chase course',close=>editCourse(app,id,close),{cls:'plaza habitat-designer edit-course'});},
    editFence(id){app.sfx('open');dialogs.show(app.sim().d.byId.exhibit(id)?.tank?'Tank walls':'Edit exhibit fence',close=>editFence(app,id,close),{cls:'plaza habitat-designer edit-fence'});},
    viewingPath(id){
      app.sfx('open');
      dialogs.show('Viewing path',close=>pathPlanner(app,id,close),{cls:'plaza viewing-path'});
    },
    planTrail(ids){
      memory.guests=blank();
      memory.guests.spot.trail={plan:{...newTrail(app.sim().state.trails??[]),stops:ids,markers:'paw'},mode:'edit',previous:false};
      openGuests('trails');
    },
    walkAsGuest(stops,order,onStop,startIndex){
      const model=guestWalk(app.sim(),stops,order);
      if(!model)return false;
      let leave:undefined|(()=>void);
      dialogs.show('Walk as guest',close=>{
        const visitor=walkTrail(app,model,close,onStop,startIndex);
        leave=visitor.leave;
        root.classList.add('trial');
        return visitor.el;
      },{cls:'exhibit-trial',onClose:()=>{root.classList.remove('trial');leave?.();}});
      return true;
    },
    openWalks(){
      app.sfx('open');
      dialogs.show('Trail passport',close=>walksMenu(app,close),{cls:'guest-walks'});
    },
    canopy(id){
      app.sfx('open');
      dialogs.show('Canopy walk',close=>birdEditor(app,id,close,true),{cls:'plaza habitat-designer glass-editor'});
    },
    enterGallery(id){
      const s=app.sim(),w=s.state.world,{x,y}=game.view.center();
      let near=Infinity;
      if(id===undefined)for(const e of s.state.exhibits){
        const walk=e.gallery??e.aviary;
        if(!walk)continue;
        const {from,to}=walk;
        const cx=(from%w.w+to%w.w+1)/2,cy=(Math.floor(from/w.w)+Math.floor(to/w.w)+1)/2;
        const d=Math.hypot(x-cx,y-cy);
        if(d<near){near=d;id=e.id;}
      }
      const tour=id!==undefined&&tourPassage(s,id);
      if(tour&&id!==undefined){keys.clear();hud.closePop();app.tourPassage(tour,true);passportFor(s).stamp(id);}
      else app.toast('Build a canopy walk or aquarium passage to step inside an exhibit.');
    },
    tourPassage(model,direct){
      let leave:undefined|(()=>void);
      dialogs.show(model.route.stops[0].e.aviary?'Boardwalk tour':'Aquarium walkthrough',close=>{
        const visitor=walkPassage(app,model,close,direct);
        leave=visitor.leave;
        root.classList.add('trial');
        return visitor.el;
      },{cls:'exhibit-trial',onClose:()=>{root.classList.remove('trial');leave?.();}});
    },
    passage(id,align){
      app.sfx('open');
      if(app.sim().d.byId.exhibit(id)?.aviary?.raised){app.canopy(id);return;}
      const glass=app.sim().d.byId.exhibit(id)?.tank;
      dialogs.show(glass?'Aquarium passage':'Walk-through aviary',
        close=>glass?passageEditor(app,id,close,align):birdEditor(app,id,close),{cls:'plaza habitat-designer glass-editor'});
    },
    furnish(id,building){app.sfx('open');dialogs.show('Furnish exhibit',close=>furnishingEditor(app,id,close,building),{cls:'plaza habitat-designer edit-terrain'});},
    editPlants(id,kind,saved){app.sfx('open');dialogs.show('Edit plants',close=>gardenEditor(app,id,close,kind,saved),{cls:'plaza habitat-designer edit-terrain'});},
    plantExhibit(id){app.sfx('open');dialogs.show('Plant exhibit',close=>plantExhibit(app,id,close),{cls:'plaza habitat-designer edit-terrain'});},
    resizeExhibit(id,back){app.sfx('open');dialogs.show('Resize exhibit',close=>resizeExhibit(app,id,close),{cls:'plaza habitat-designer edit-size',onClose:andBack(back)});},
    editTerrain(id){app.sfx('open');dialogs.show('Edit exhibit terrain',close=>editTerrain(app,id,close),{cls:'plaza habitat-designer edit-terrain'});},
    neighbor(id,findSpace){
      const e=app.sim().d.byId.exhibit(id);
      if(!e)return;
      const target:HabitatTarget={name:e.name,nextTo:id,preview(draft,adopt){
        app.tools.set(null);app.follow(null);app.select(null);app.dock(null);
        const start=game.view.center();
        let stay=false;
        dialogs.show('Build next door',close=>neighborDialog(app,id,draft,adopt,()=>{
          close();app.habitat(undefined,target);
        },()=>{stay=true;close();},offCentre),{cls:'next-door',onClose:()=>{
          game.view.setGhost(null);
          if(!stay&&app.playing())game.view.focus(start.x,start.y,start.zoom);
        }});
      }};
      app.habitat(undefined,target,findSpace);
    },
    arrivals(id,ids,review){app.setLeft(null);app.sfx('open');dialogs.show('Group plan',close=>arrivals(app,id,close,ids,review),{cls:'group-plan'});},
    habitat(species,target,findSpace) { app.setLeft(null); app.sfx('open'); dialogs.show('Habitat designer',close=>habitatDesigner(app,close,species,target,undefined,findSpace),{cls:'plaza habitat-designer'}); },
    chooseGroup(id){
      const T=app.tools;
      let composition=T.opts.composition??suggestedGroup(id,T.opts.family);
      app.sfx('open');
      dialogs.show('Edit group',close=>groupCounts(app,id,{initial:composition,color:T.opts.animalColor,
        change:g=>{composition=g;},
        done:()=>{
          close();
          T.setOpts({composition,group:true,family:!!dependents(composition)});
        }}),{cls:'group-plan'});
    },
    study(id,options){app.sfx('open');dialogs.show(SPECIES[id].name,close=>animalStudy(app,close,id,options),{cls:'animal-study'});},
    workshop(id, edit) { app.setLeft(null); app.sfx('open'); dialogs.show('Building workshop',close=>workshop(app,close,id,edit),{cls:'workshop'}); },
    pathGardens: () => dialogs.pathGardens(),
    plantMix: id => dialogs.plantMix(id), blueprint: what => blueprintSheet(app, dialogs, what), design: (print, cls) => portraits.make('terrain', `print:${printKey(print)}:${JSON.stringify(app.sim().state.colors ?? '')}`, cls, print),
    run(cmd: Command, sfx?: Sfx): Outcome {
      // The stamps are filed under the zoo's name, so find them before it changes.
      const book = cmd.type === 'rename' && cmd.ref === 'zoo' ? passportFor(app.sim()) : null, o = app.tools.order(cmd);
      if (o.ok) { book?.rename(app.sim().state); if (sfx) app.sfx(sfx); } else { app.sfx('deny'); app.toast(o.reason ?? 'You cannot do that here.', 'bad'); } return o;
    },
    selected: () => inspect.current(),
    select(ref, tab) { app.tools.mark([]); if (following && (!ref || ref.type !== following.type || ref.id !== following.id)) app.follow(null); inspect.open(ref, tab); game.view.select(ref); if (ref?.type === 'animal') { const a = app.sim().d.byId.animal(ref.id); if (a) app.sfx('animal',{species:a.species,sex:a.sex,young:!grown(app.sim(),a)}); } dock.update(); if (ref) uncover(ref); },
    show(ref, span, tab) { const p = refPoint(app.sim(), ref); if (isPhone()) { resume = null; books.open(null); lists.open(null); if (dock.category()) dock.open(null); } app.select(ref, tab); if (p) aim(p.x, p.y, span); },
    go(x, y, span) { if (isPhone()) { resume = null; books.open(null); lists.open(null); } app.follow(null); aim(x, y, span); },
    closeUp(id) { keys.clear(); hud.closePop(); wildlife.visit(id); },
    spotlight(id,route,notes) {
      if(live||transport.active||dialogs.open())return;
      keys.clear();hud.closePop();wildlife.spotlight(id,route,notes);
    },
    follow(ref) { if (!ref && !following) return; following = ref; game.view.follow(ref,(ref?.type==='staff'&&game.sim?.d.byId.staff(ref.id)?.role==='aquarist')||
      (ref?.type==='building'&&game.sim?.d.byId.building(ref.id)?.def==='show_stadium')); root.classList.toggle('following', !!ref); }, following: () => following,
    book: (t, a, back) => { hud.closePop(); const from = back ? dock.category() : null; resume = t && from !== 'clear' ? from : null; if (t) { app.tools.mark([]); if (dock.category()) dock.open(null); lists.open(null); newex.close(); } books.open(t, a); }, bookOpen: () => books.current(), bookPage: () => books.page(),
    dock: (c, item, liked) => { const was = room(); if (c) { resume = null; books.open(null); lists.open(null); if (c === 'animals' || c === 'ocean' || c === 'dinos') newex.close(); } dock.open(c, item, liked); if (c && inspect.current() && !following) uncover(inspect.current()!, was); }, dockOpen: () => dock.category(),
    list: (id, f) => { hud.closePop(); if (id) { app.tools.mark([]); resume = null; books.open(null); if (dock.category()) dock.open(null); } lists.open(id, f); if (id === 'messages') hud.unread = 0; dock.update(); }, listOpen: () => lists.current(),
    client, closed: id => newex.open(id), naming: () => !newex.el.hidden, fit,
    overlay: () => overlay, setOverlay(o) { overlay = o; game.view.setOverlay(o); root.dataset.overlay = o; hud.showOverlay(o); },
    fieldTrip: id => dialogs.fieldTrip(id),
    portrait: (k, id, cls) => portraits.make(k, id, cls), menu: () => dialogs.menu(toTitle), postcard: id => dialogs.postcard(id), saveDialog: m => dialogs.saves(m, loaded), settings: () => dialogs.settings(), help: () => dialogs.help(),
    prefsChanged() { savePrefs(prefs); applyPrefs(); if (playing && game.sim && !prefs.coachDone && !coach.active()) coach.start(game.sim); }, touch: () => app.tools.touch,
  };
  const openCare=()=>sheet('care',away=>careRounds(app,away,memory.care));
  const openGuests=(...a:Parameters<App['manageGuests']>)=>sheet('guests',away=>guestManager(app,away,memory.guests,...a));
  const openAnimals=(...a:Parameters<App['manageAnimals']>)=>sheet('animals',away=>herdManager(app,away,memory.animals,...a),()=>{
    if(app.playing()&&unsavedSizes(app.sim()))app.toast('Your new herd sizes are not saved yet.','info',()=>app.manageAnimals('all',0,'sizes'));
  });
  /** A small job done from a big sheet ends on that sheet, unless the player has moved on. */
  const andBack=(back?:boolean)=>back?()=>{if(playing&&!app.tools.tool&&!dialogs.open())app.comeBack();}:undefined;
  /** Whose tastes the catalog shows: the exhibit the pointer was last in, unless something has been selected since. With nobody in it yet, those it is being made ready for. */
  function client(): Client | null {
    const sim = app.sim(), of = (id: number) => catalogClient(sim, id), r = inspect.current();
    if (r?.type === 'animal') { const a = sim.d.byId.animal(r.id); if (a) return (a.exhibit && of(a.exhibit)) || { species: [a.species], exhibit: 0 }; } if (r?.type === 'exhibit') { const c = of(r.id); if (c) return c; }
    return app.tools.over ? of(app.tools.over) : null;
  }
  /** What is left of the picture between the panels. */
  function room(): Box {
    const all = boxOf(world.getBoundingClientRect()), out = { ...all }, W = all.r - all.l;
    for (const e of [dock.side, dock.panel, lists.el, inspect.el, hud.bar, dock.card]) {
      const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      // A sheet or a bar goes right across. The catalog of a phone on its side can take two thirds and still stands at the left.
      if (r.width > W * 0.9 || e === dock.card) { if (r.top + r.bottom < all.t + all.b) out.t = Math.max(out.t, r.bottom); else out.b = Math.min(out.b, r.top); } else if (r.left + r.right < all.l + all.r) out.l = Math.max(out.l, r.right); else out.r = Math.min(out.r, r.left);
    }
    return out;
  }
  /** Bring a spot to the middle of what the panels leave free. */
  function aim(x: number, y: number, zoom?: number) { const all = boxOf(world.getBoundingClientRect()), r = room(); offCentre(x, y, (all.l + all.r - r.l - r.r) / 2, (all.t + all.b - r.t - r.b) / 2, zoom); }
  /** A first look at `look`, or as near to it as the panels allow: slide the picture, and step back if that is not enough, until the gate and what there is to see stand clear of them. */
  function openOn(look: { x: number; y: number; zoom: number }) {
    const s = app.sim(), v = game.view, now = v.center(), c = v.project(look.x, look.y), all = world.getBoundingClientRect(), mid = { x: (all.left + all.right) / 2, y: (all.top + all.bottom) / 2 }, k = now.zoom / look.zoom;
    /** What a spot would come to on the screen, were `look` in the middle of it. */
    const at = (x: number, y: number, up = 0) => { const p = v.project(x, y, up); return { x: mid.x + (p.x - c.x) * k, y: mid.y + (p.y - c.y) * k }; };
    const round = (pts: { x: number; y: number }[]): Box => ({ l: Math.min(...pts.map(p => p.x)), t: Math.min(...pts.map(p => p.y)), r: Math.max(...pts.map(p => p.x)), b: Math.max(...pts.map(p => p.y)) });
    const g = s.state.buildings.find(b => BUILDINGS[b.def].role === 'entrance'), e = s.state.entrance, d = g && BUILDINGS[g.def], gx = g?.x ?? e.x - 1, gy = g?.y ?? e.y, w = d?.w ?? 3, hh = d?.d ?? 1, gate = [[0, 0], [w, 0], [0, hh], [w, hh]].flatMap(([a, b]) => [at(gx + a, gy + b), at(gx + a, gy + b, (d?.height ?? 1.8) + 0.4)]);
    const near = s.state.exhibits.filter(x => s.d.animalsIn(x.id).length).map(x => ({ x, c: centreOf(s, x) })).sort((a, b) => Math.hypot(a.c.x - look.x, a.c.y - look.y) - Math.hypot(b.c.x - look.x, b.c.y - look.y))[0]?.x, W = s.state.world.w;
    const first = [at(look.x - 2, look.y - 2, 1), at(look.x + 2, look.y + 2), at(look.x - 2, look.y + 2), at(look.x + 2, look.y - 2)], pen = near ? near.tiles.flatMap(t => [at(t % W, Math.floor(t / W) + 1), at(t % W + 1, Math.floor(t / W)), at(t % W, Math.floor(t / W)), at(t % W + 1, Math.floor(t / W) + 1)]) : [];
    const r = room(), space = { l: r.l + 10, t: r.t + 10, r: r.r - 10, b: r.b - 10 }, small = isPhone();
    // A phone has no room for the gate as well: the animals come first.
    let fit = fitInto(round(small ? [...first, ...pen] : [...gate, ...first, ...pen]), space, mid); if (fit.scale < 0.9) fit = fitInto(round(small ? [...first, ...pen] : [...gate, ...first]), space, mid, 0.85);
    offCentre(look.x, look.y, -fit.dx, -fit.dy, look.zoom / fit.scale);
  }
  /** Have a box of tiles in the clear, moving as little as possible. */
  function fit(q: { x: number; y: number; w: number; h: number }, beside = false) {
    const v = game.view, all = boxOf(world.getBoundingClientRect()), mid = { x: (all.l + all.r) / 2, y: (all.t + all.b) / 2 }, r = room(), card = coach.el.getBoundingClientRect(), small = isPhone(), c = { x: q.x + q.w / 2, y: q.y + q.h / 2 }, p = v.project(c.x, c.y);
    const tall = card.height ? card.bottom + (small ? 24 : 0) : r.t;
    if (all.b - all.t < 480) { r.l = dock.side.getBoundingClientRect().right; r.t = all.t; r.b = hud.bar.getBoundingClientRect().top - (beside ? 135 : 0); if (card.height) r.r = Math.min(r.r, card.left); }   // a phone on its side: the card stands at the right
    else if (small) { r.t = Math.max(hud.bar.getBoundingClientRect().bottom, tall); r.b = dock.side.getBoundingClientRect().top - (beside ? 200 : 0); }   // the sheets come and go, and the card for the tool stays
    else { r.t = Math.max(r.t, tall); if (beside) r.l = Math.max(r.l, all.l + dock.side.getBoundingClientRect().width + (1.5 * parseFloat(getComputedStyle(document.documentElement).fontSize)) + (parseFloat(getComputedStyle(dock.panel).width) || 340)); }
    const pts = [[0, 0], [q.w, 0], [0, q.h], [q.w, q.h]].map(([a, b]) => v.project(q.x + a, q.y + b)), box = { l: Math.min(...pts.map(o => o.x)), t: Math.min(...pts.map(o => o.y)), r: Math.max(...pts.map(o => o.x)), b: Math.max(...pts.map(o => o.y)) };
    const f = fitInto(box, { l: r.l + 12, t: r.t + 12, r: r.r - 12, b: r.b - 12 }, mid, 0.25); if (f.scale > 0.995 && Math.hypot(f.dx, f.dy) < 1) return;
    app.follow(null); offCentre(c.x, c.y, -((p.x - mid.x) * f.scale + f.dx), -((p.y - mid.y) * f.scale + f.dy), v.center().zoom / f.scale);
  }
  /** A panel must not lie on top of the thing it is about. With `was`, the room there was before a panel opened, only if that is what covers it:
   *  a player who has moved on to work elsewhere is not fetched back. */
  function uncover(ref: Ref, was?: Box) {
    const p = refPoint(app.sim(), ref);
    if (!p || following || !playing) return;
    const v = game.view, s = v.project(p.x, p.y), r = room();
    if (was && !takes(was, r, s)) return;
    const body = ref.type === 'animal' && v.animalBounds(ref.id);
    if (body && r.r - r.l > 70 && r.b - r.t > 70) {
      // Leave air around the silhouette. Only pan as far as the panel requires.
      const all = boxOf(world.getBoundingClientRect()), mid = { x: (all.l + all.r) / 2, y: (all.t + all.b) / 2 };
      const f = fitInto(body, { l: r.l + 26, r: r.r - 26, t: r.t + 26, b: r.b - 26 }, mid, .33);
      if (f.scale < .995 || Math.hypot(f.dx, f.dy) > 1)
        offCentre(p.x, p.y, (mid.x - s.x) * f.scale - f.dx, (mid.y - s.y) * f.scale - f.dy, v.center().zoom / f.scale);
      return;
    }
    if (s.x < r.l + 12 || s.x > r.r - 12 || s.y < r.t + 12 || s.y > r.b - 8) aim(p.x, p.y);
  }
  /** Glide until the spot sits this many pixels left of and above the middle of the picture. */
  function offCentre(x: number, y: number, px: number, py: number, zoom?: number) {
    const v = game.view, k = zoom ? zoom / v.center().zoom : 1, dx = px * k, dy = py * k, o = v.project(x, y), a = v.project(x + 1, y), b = v.project(x, y + 1), ux = a.x - o.x, uy = a.y - o.y, wx = b.x - o.x, wy = b.y - o.y, det = ux * wy - wx * uy;
    if (Math.abs(det) < 1e-6) v.focus(x, y, zoom); else v.focus(x + (dx * wy - dy * wx) / det, y + (dy * ux - dx * uy) / det, zoom);
  }
  app.tools = new Tools(app, world); app.watch = new Watch(app);
  function openGuide() {
    app.setLeft(null); keys.clear(); hud.closePop(); app.sfx('open');
    dialogs.show('Park guide', close => parkGuide(app, close), { cls: 'park-guide' });
  }
  const hud = new Hud(app, openGuide);
  const emergency = new EmergencyBanner(app); root.append(emergency.el);
  /** A small square button that opens something, and shows when it is open. Its name is on a plaque of its own (park.css), so the slow one of the browser is not wanted. */
  const small = (id: Parameters<typeof icon>[0], label: string, open: () => boolean, f: () => void, coachId?: string) => { const x = iconBtn(id, label, () => { app.sfx(open() ? 'close' : 'open'); f(); }, 'sm'); x.removeAttribute('title'); hud.b.attr(x, 'aria-pressed', () => String(open())); if (coachId) x.dataset.coach = coachId; x.append(h('span', { class: 'sm-t' }, label.replace(/ \(.*| status$|^Your |^How to play$/g, m => m.startsWith('How') ? 'Help' : '').replace(/^./, c => c.toUpperCase()))); return x; };
  const lab = small('flask', 'Research', () => books.current() === 'research', () => app.book(books.current() === 'research' ? null : 'research')), mail = small('chat', 'Messages', () => lists.current() === 'messages', () => app.list(lists.current() === 'messages' ? null : 'messages')), goals = small('flag', 'Goals', () => lists.current() === 'goals', () => app.list(lists.current() === 'goals' ? null : 'goals'), 'goals');
  const badge = (on: HTMLElement, text: () => string) => { const e = hud.b.text(h('em', { class: 'badge' }), text); hud.b.show(e, () => !!text()); on.append(e); return e; };
  badge(mail, () => { const n = pending(app.sim()).filter(l => l.state === 'open').length; return n ? '!' : hud.unread ? (hud.unread > 9 ? '9+' : String(hud.unread)) : ''; }); hud.b.cls(badge(goals, () => { const s = app.sim(), all = s.scenario.goals.length; return s.state.sandbox || !all ? '' : `${s.state.goalsDone.filter(Boolean).length}/${all}`; }), 'met', () => app.sim().state.goalsDone.every(Boolean));
  const only = (cls: string, x: HTMLElement) => { x.classList.add(cls); return x; };
  function toggleGrid() { game.view.showGrid(grid = !grid); hud.b.update(); }
  function toggleCutaway() { game.view.cutaway(faded = !faded); hud.b.update(); }
  const aids = [
    small('grid', 'Show building grid (G)', () => grid, toggleGrid),
    small('cutaway', 'See through tall things (V)', () => faded, toggleCutaway),
    small('camera', 'Postcard (P)', () => false, () => app.postcard()),
    small('save', 'Save game (Ctrl S)', () => false, () => app.saveDialog('save')),
  ].map(x => only('desk-aid', x));
  // Three groups after Undo and Clear: the picture (grid, cutaway), the zoo (status, goals, research, messages) and the game (postcard, save, help, options). `lead` opens a group where the desk is two keys wide.
  const dialogs = new Dialogs(app);
  const dock = new Dock(app, dialogs, [aids[0], aids[1], only('lead', small('zoo', 'Zoo status', () => books.current() === 'zoo', () => app.book(books.current() === 'zoo' ? null : 'zoo'))), only('lead', goals), lab, mail, only('phone-only', small('yard', 'Exhibits', () => lists.current() === 'exhibits', () => app.list('exhibits'))), only('phone-only', small('person', 'Your staff', () => lists.current() === 'staff', () => app.list('staff'))), only('map-only', small('map', 'Map (M)', () => prefs.map, () => hud.toggleMap())), only('lead', aids[2]), only('lead', aids[3]), small('ask', 'How to play', () => false, () => app.help()), small('sliders', 'Options', () => false, () => app.menu())]);
  const lists = new Lists(app), inspect = new Inspector(app), books = new Books(app, t => { const c = resume; if (!t && c) { root.classList.remove('fold'); app.dock(c); } }, () => hud.b.update()), coach = new Coach(app), newex = new NewExhibit(app), title = new Title(app, dialogs, begin, loaded);
  world.after(coach.marks); root.append(dock.side, dock.panel, lists.el, inspect.el, inspect.cards.el, books.el, newex.el, coach.el, dock.card, title.el);

  const showBuildTools=buildShortcuts(app);
  const parkView=new ParkView(app,()=>dock.searchAll());
  const transport=new TransportDesk(app,()=>{
    game.view.setOverlay(overlay); game.view.showGrid(grid); game.view.cutaway(faded);
  },offCentre);
  const wildlife = new Wildlife(app, () => {
    game.view.setOverlay(overlay); game.view.showGrid(grid); game.view.cutaway(faded);
  });

  function applyPrefs() { hud.quietNews(prefs.quietNews); game.audio.setMusic(prefs.music); game.audio.setEffects(prefs.effects); game.view.quality(prefs.quality); game.view.light(app.daylight.light, prefs.still); document.documentElement.classList.toggle('mm-still', prefs.still); document.documentElement.classList.toggle('mm-large', prefs.size === 'large'); root.classList.toggle('map-on', prefs.map); }
  /** The tutorial opens on a zoo that is alive. So does a scenario that has just been read about on the title page: nobody falls for a zoo that stands still. Otherwise the brief comes first, and closing it starts the clock. */
  function begin(n: NewGame, read = false) {
    wanted = true; dialogs.release(); game.start(n);
    const s = app.sim(), e = s.state.entrance, at = s.scenario.view ?? { x: e.x + 2, y: e.y - 8, span: 24 };
    const zoom = at.span * Math.min(1, Math.max(0.66, root.clientWidth / 900));
    if (s.scenario.view?.centered) game.view.focus(at.x + 0.5, at.y + 0.5, zoom);
    else openOn({ x: at.x + 0.5, y: at.y + 0.5, zoom });
    if(s.state.planning) hud.toast('Build for free. Choose Open zoo when the park is ready.', 'info',undefined,6500);
    else if (coach.active()) game.setSpeed(1); else if (read) { game.setSpeed(1); hud.toast(`Welcome to ${n.zooName}! Need time to think? Press pause and build as long as you like.`, 'info', undefined, 9000); } else if (n.scenario.goals.length) dialogs.brief();
  }
  function loaded(mapFirst = false) {
    if (!playing) { wanted = true; ui.simChanged(); }
    if (!mapFirst && !game.speed()) hud.toast(game.sim?.state.planning ? 'Your building plan is open. Choose Open zoo when ready.' : 'Welcome back! Press play when you are ready.');
  }
  function toTitle(next?: ScenarioDef) { game.quitToTitle(); enter(false, next); }
  /** Where to look first: from the gate towards the nearest exhibit, or over the empty ground beside the path. */
  function opening(s: Sim) {
    const e = s.state.entrance, near = s.state.exhibits.map(x => centreOf(s, x)).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
    return near ? { x: (e.x + 2 * near.x) / 3, y: (e.y + 2 * near.y) / 3 } : isPhone() ? { x: e.x - 1.5, y: e.y - 4.5 } : { x: e.x - 3, y: e.y - 8 };
  }
  function enter(play: boolean, next?: ScenarioDef) {
    live?.close(); transport.leave(true); wildlife.leave(true);
    if (faded) game.view.cutaway(faded = false);
    playing = play; left = null; root.classList.toggle('playing', play); app.tools.reset(); dock.reset(); lists.open(null); newex.close(); hud.closePop(); app.setOverlay('none'); following = null; root.classList.remove('following', 'more-open', 'fold'); game.view.follow(null); inspect.open(null); resume = null; if (books.current()) books.open(null); if (game.sim) game.view.select(null); keys.clear();
    showBuildTools(play);parkView.reset();
    if (play) title.hide(); else { coach.stop(); hud.clear(); title.show(next); }
  }
  const endings = new Endings(s => game.sim === s && playing, won => { live?.close(); dialogs.outcome(won, toTitle); });
  /** A sim arrives from the title page (wanted), or replaces the one being played. Anything else is scenery behind the title. */
  const ui: Ui = {
    get coversPark() { return !!live || transport.mapVisible || dialogs.reportOpen(); },
    get liveMap() { return live; },
    simChanged() {
      if (bound !== game.sim) { detach?.(); detach = null; bound = game.sim; memory = memories(); left = null; returnToPark=undefined;inspect.cards.reset(); if (bound) { const s = bound, off = [hud.attach(s), emergency.attach(s), s.on('outcome', e => { if (playing) { live?.close(); transport.leave(true); wildlife.leave(); app.setOverlay('none'); app.tools.set(null); app.select(null); } endings.after(s, e.outcome === 'won'); })]; detach = () => { for (const f of off) f(); }; } }
      if (!game.sim) { if (playing) enter(false); return; }
      if (wanted || playing) {
        wanted = false; enter(true); dialogs.release(); coach.start(game.sim); refresh();
        // The camera in a custom park already has the exact opening angle.
        if (!game.sim.state.openingView) {
          const p = opening(game.sim), zoom = Math.min(30, Math.max(14, root.clientWidth / 26));
          if (isPhone()) openOn({ ...p, zoom }); else aim(p.x, p.y, zoom);
        }
        coach.look(); endings.reopened(game.sim);
      }
    },
    toast: (t, tone) => hud.toast(t, tone), loaded,
    frame(dt,elapsed=dt) {
      if (!playing || !game.sim) { title.frame(dt); portraits.pump(share(dt, 6)); return; }
      // The wildlife camera keeps the light it was opened in. Tank tours and trials hold up this frame, and postcards the clock.
      const turned = game.speed() && !wildlife.active ? app.daylight.frame(dt) : null; if (turned) game.view.light(turned, false, SLOW_TURN);
      // These paused reports own their previews and updates. Leave
      // the background at the last completed frame until dismissal.
      if(dialogs.reportOpen()){
        portraits.pump(share(dt,5));return;
      }
      if (live) { live.frame(dt); return; }
      if (transport.active) { transport.frame(dt); clock+=dt; if(clock>=REFRESH){clock=0;transport.update();}return; }
      if (!wildlife.active) { pan(dt); app.tools.frame(dt); }
      // Keep guided visits on real time even when a slow renderer caps
      // animation steps. A resumed tab never skips an entire animal.
      else if (!dialogs.open()) wildlife.frame(Math.min(2,elapsed));
      hud.frame(dt); emergency.frame(dt); parkView.frame(dt); newex.frame(dt); coach.frame(dt); portraits.pump(share(dt, 5)); clock += dt; if (clock >= REFRESH) { clock = 0; refresh(); }
    },
  };
  function refresh() { if(transport.active) {transport.update();return;} if (wildlife.active) { wildlife.update(); return; } hud.update(); emergency.update(); dock.update(); lists.update(); inspect.update(); books.update(); coach.update(); }
  function pan(dt: number) { if (!keys.size) return; const s = 900 * dt, x = (keys.has('l') ? 1 : 0) - (keys.has('r') ? 1 : 0), y = (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0); if (x || y) { app.follow(null); game.view.pan(x * s, y * s); app.tools.nudge(); } }

  /* ---- keys ---- */
  const desk: Record<DeskAction, () => void> = {
    workshop: () => app.workshop(), plaza: () => app.plaza(), transport: () => app.transport(),
    habitat: () => app.habitat(), walk: () => app.habitat(undefined, undefined, 'walk'),
    gap: () => app.habitat(undefined, undefined, true), office: () => app.manageGuests('office'),
    live: () => { if (!app.sim().state.planning) app.livePark(); },
    next: () => { app.watch.next(); refresh(); }, guide: () => openGuide(), spotlight: () => app.spotlight(), underwater: () => app.enterGallery(),
    colors: () => { app.dock(dock.category() === 'colors' ? null : 'colors'); app.sfx('click'); },
    zoo: () => { app.book(books.current() === 'zoo' ? null : 'zoo'); app.sfx('click'); },
  };
  const MOVE: Record<string, string> = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd' };
  const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.matches('input:not([type=checkbox]):not([type=range]),textarea,select') || t.isContentEditable);
  addEventListener('keydown', e => {
    if(transport.active && !dialogs.open()) {transport.key(e);return;}
    if (wildlife.active && !dialogs.open()) { wildlife.key(e); return; }
    if(parkView.clearView&&!dialogs.open()){
      if(e.key==='Escape'||e.code==='F2'){e.preventDefault();if(!e.repeat)parkView.clear(false);return;}
      // The view controls, pause and pan still work with the desk hidden.
      if(e.ctrlKey||e.altKey||e.metaKey||(!MOVE[e.code]&&!['KeyQ','KeyE','KeyK','Space'].includes(e.code)&&!['+','=','-',',','.'].includes(e.key)))return;
    }
    if (e.key === 'Escape') { if (typing(e.target) && !dialogs.open()) { e.preventDefault(); (e.target as HTMLElement).blur(); return; } if (dialogs.back() || (!playing && title.back()) || hud.closePop()) e.preventDefault(); else if (playing) { e.preventDefault(); if (app.tools.cancel()) return; if (root.classList.contains('more-open')) root.classList.remove('more-open'); else if (newex.close()) return; else if (books.current()) books.open(null); else if (lists.current()) app.list(null); else if (dock.category()) app.dock(null); else if (inspect.current()) app.select(null); else if (left) app.setLeft(null); else if (overlay !== 'none') app.setOverlay('none'); else app.menu(); } return; }
    if (typing(e.target) || !playing || dialogs.open()) return;
    const onButton = keyed && document.activeElement instanceof HTMLElement && document.activeElement.matches('button,summary,input');
    const edit = editCommand(e);
    if (edit) {
      if (['copy','move','paste'].includes(edit) && String(getSelection() ?? '')) return;
      e.preventDefault();
      if (e.repeat) return;
      switch (edit) {
        case 'undo': app.tools.undo(); break;
        case 'redo': app.tools.redo(); break;
        case 'save': app.saveDialog('save'); break;
        case 'paste': if (!app.tools.again()) app.dock('blueprints'); break;
        default: app.dock('blueprints', edit === 'move' ? 'bc:move' : 'bc:copy');
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.shiftKey) {
      const list = listKeys[e.code], action = shifted.get(e.code);
      if (list || action) {
        e.preventDefault();
        if (e.repeat) return;
        if (action) desk[action]();
        else { app.list(lists.current() === list ? null : list); app.sfx('click'); }
        return;
      }
    }
    // With a tool in hand the arrows are for the ground, also from the key that was pressed last: a paint can or a brush size has no use for them. Enter belongs to that key until then.
    if (app.tools.tool && !(onButton && document.activeElement!.matches('input:not([type=checkbox])'))) { const a = e.code.startsWith('Arrow') ? MOVE[e.code] as Arrow : null; if (a ? app.tools.step(a, e.shiftKey ? 5 : 1) : !onButton && e.key === 'Enter' && !e.repeat && app.tools.press()) { if (onButton) (document.activeElement as HTMLElement).blur(); e.preventDefault(); return; } }
    const m = MOVE[e.code]; if (m && !(onButton && e.code.startsWith('Arrow'))) { keys.add(m); if (e.code.startsWith('Arrow')) e.preventDefault(); return; }
    // Space pauses when it comes up, unless it was held down to drag the view.
    if (e.code === 'Space') { if (onButton) return; e.preventDefault(); if (!e.repeat) { space = true; app.tools.grip(true); } return; }
    if (e.repeat) return;
    const v = game.view;
    if(e.code==='F2'){e.preventDefault();parkView.clear(true);}
    else if(e.code==='KeyZ'){e.preventDefault();parkView.toggleNames();}
    else if (e.key === '?' || e.key === 'F1') { e.preventDefault(); app.help(); }
    else if (e.key === '/') { e.preventDefault(); dock.searchAll(); }
    else if (catalogKeys[e.code]) { const cat = catalogKeys[e.code]; app.dock(dock.category() === cat ? null : cat); app.sfx('click'); }
    else if (e.code === 'KeyP') app.postcard();
    else if (e.code === 'KeyQ' || e.key === ',') { v.rotate(-1); app.tools.nudge(); } else if (e.code === 'KeyE' || e.key === '.') { v.rotate(1); app.tools.nudge(); }
    else if (e.code === 'KeyR' && (app.tools.tool?.kind === 'building' || app.tools.tool?.kind === 'place' || app.tools.bends() || app.tools.tool?.kind === 'stamp' || app.tools.opts.habitat || poseable(app.tools.tool, app.tools.opts))) app.tools.rotate(e.shiftKey ? -1 : 1);
    else if (e.code === 'KeyC') { const on = app.tools.tool?.kind === 'copy'; app.sfx(on ? 'close' : 'open'); app.dock(on ? null : 'blueprints', 'bc:copy'); }
    else if (e.code === 'KeyF' && app.tools.tool?.kind === 'stamp') app.tools.flip();
    else if (e.code === 'KeyF' && app.tools.opts.habitat) app.tools.setOpts({ variation: app.tools.opts.variation + 1 });
    else if(app.sim().state.planning && ['Digit1','Digit2','Digit3'].includes(e.code)) app.opening();
    else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') { game.setSpeed(e.code === 'Digit1' ? 1 : e.code === 'Digit2' ? 3 : 8); refresh(); }
    else if (e.code === 'KeyX' || e.key === 'Delete') app.dock(dock.category() === 'clear' ? null : 'clear');
    else if (e.code === 'KeyG') { toggleGrid(); app.sfx('click'); }
    else if (e.code === 'KeyV') { toggleCutaway(); app.sfx('click'); }
    else if (e.code === 'KeyM') { e.preventDefault(); if (!e.repeat) { hud.toggleMap(); } }
    else if (e.code === 'KeyO') { app.setOverlay(OVERLAYS[(OVERLAYS.indexOf(overlay) + (e.shiftKey ? OVERLAYS.length - 1 : 1)) % OVERLAYS.length]); app.sfx('click'); refresh(); }
    else if (e.code === 'KeyK') { turnLight(app, e.shiftKey); refresh(); }
    else if (e.key === '+' || e.key === '=') v.zoomBy(1.25); else if (e.key === '-') v.zoomBy(0.8);
  });
  addEventListener('keyup', e => {
    const m = MOVE[e.code]; if (m) keys.delete(m);
    if (e.code === 'Space' && space) { e.preventDefault(); space = false; if (!app.tools.grip(false) && playing && !dialogs.open()) { if(app.sim().state.planning)app.opening();else game.togglePause(); refresh(); } }
  });
  document.addEventListener('focusin', e => { keyed = e.target instanceof HTMLElement && e.target.matches(':focus-visible'); });
  addEventListener('blur', () => { keys.clear(); space = false; app.tools.grip(false); });
  root.addEventListener('pointerdown', e => { app.tools.touch = e.pointerType === 'touch'; }, true);
  root.addEventListener('focusin', e => { if (!(e.target instanceof HTMLElement) || reducedMotion()) return; if (e.target.matches('.it:focus-visible')) e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  root.addEventListener('contextmenu', e => { if (!typing(e.target)) e.preventDefault(); });
  game.onChange(() => { if (playing && game.sim) hud.update(); });

  applyPrefs(); title.show();
  return ui;
}
