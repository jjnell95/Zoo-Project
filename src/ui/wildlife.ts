import type { App } from './app.ts';
import { turnLight } from './daylight.ts';
import type { Animal, Ref } from '../core/types.ts';
import { SPECIES } from '../content/species.ts';
import { cameraRoutes } from './camera-routes.ts';
import { fill, h } from './dom.ts';
import { activityPicker, activityVersion } from './activities.ts';
import { icon } from './icons.ts';
import { btn, iconBtn, refPoint } from './parts.ts';
import { habitWord } from '../sim/animal-habits.ts';
import { doing } from './text.ts';

/** An unobstructed, live portrait. Zoom and turns are local to this visit.
 * Pausing or renaming an animal is an ordinary change to the game. */
export class Wildlife {
  private readonly route = h('select',{'aria-label':'Camera route',title:'Choose the animals to visit with the arrows'});
  private readonly position = h('span');
  private readonly switcher = h('div',{class:'wild-route'},this.route,this.position);
  private readonly activities = h('div',{class:'wild-activities'});
  private readonly hint = h('div',{class:'wild-hint',role:'status',hidden:true});
  private activityKey = '';
  private hideHint = 0;
  private readonly line = h('b');
  private readonly species = h('small');
  private readonly caption = h('span');
  private readonly locality = h('span', { class: 'wild-place' });
  private readonly play = iconBtn('pause','Pause',() => this.toggle());
  private readonly prev = iconBtn('left','Previous animal',() => this.step(-1));
  private readonly next = iconBtn('right','Next animal',() => this.step(1));
  private readonly done = btn('Back to zoo',() => this.leave(),{ icon:'close', title:'Back to zoo (Esc)' });
  private id: number | null = null;
  private paused: boolean | null = null;
  private old: Ref | null = null;
  private pointers = new Map<number,[number,number]>();
  private pinch = 0;
  private moved = false;
  readonly panel: HTMLElement;
  get active() { return this.id !== null; }
  constructor(private app: App, private restore: () => void) {
    const view = app.game.view;
    const panel = this.panel = h('section', { class:'wildlife', hidden:true, role:'region', 'aria-label':'Wildlife camera', tabindex:'-1' },
      h('div',{class:'wild-title'}, icon('camera'), 'Wildlife camera',this.locality,
        h('span',{class:'wild-drag'},icon('move'),'Drag to turn and tilt')),
      this.done, this.switcher,
      h('div',{class:'wild-bottom'},
        h('div',{class:'wild-label'}, this.prev,
          h('div',null, this.line,this.species,this.caption), this.next),
        this.activities,this.hint,
        h('div',{class:'wild-controls'},
          this.play, iconBtn('turnLeft','Turn left (Q)',() => view.rotate(-1)),
          iconBtn('turnRight','Turn right (E)',() => view.rotate(1)),
          iconBtn('minus','Zoom out',() => view.zoomBy(.8)),
          iconBtn('plus','Zoom in',() => view.zoomBy(1.25)),
          iconBtn('crosshair','Frame animal (R)',() => this.reframe()),
          iconBtn('light','Change the light (K)',() => turnLight(app)),
          iconBtn('pencil','Name animal',() => this.rename()),
          btn('Postcard',() => app.postcard(this.id ?? undefined),{icon:'camera',title:'Take a postcard (P)'})
        )
      )
    );
    const bar=panel.querySelector<HTMLElement>('.wild-bottom')!;
    const resize=new ResizeObserver(()=>{
      if(!this.active||!panel.clientHeight)return;
      const margin=panel.getBoundingClientRect().bottom-bar.getBoundingClientRect().top;
      view.portraitInset?.(Math.round(100*margin/panel.clientHeight)/100);
    });
    resize.observe(panel);resize.observe(bar);
    this.route.addEventListener('change', () => {
      const a = this.id !== null && this.app.sim().d.byId.animal(this.id);
      if (!a) return;
      const stops = cameraRoutes(this.app.sim(),a).get(this.route.value);
      if (stops?.length && !stops.includes(a)) this.visit(stops[0].id);
      else this.update();
      this.panel.focus({preventScroll:true});
    });
    // Keep photography gestures out of the construction tools underneath.
    panel.querySelector('.wild-controls .btn')?.setAttribute('aria-label','Take a postcard (P)');
    panel.addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault(); view.zoomBy(Math.exp(-Math.max(-160,Math.min(160,e.deltaY))*.0019));
    }, {passive:false});
    const distance = () => {
      const [a,b] = [...this.pointers.values()];
      return a && b ? Math.hypot(a[0]-b[0],a[1]-b[1]) : 0;
    };
    panel.addEventListener('pointerdown', e => {
      if (e.target !== panel || e.button !== 0) return;
      panel.focus({preventScroll:true});
      panel.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId,[e.clientX,e.clientY]);
      this.pinch = distance(); this.moved = this.pointers.size > 1;
    });
    panel.addEventListener('pointermove', e => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      if (this.pointers.size === 1) {
        const dx = e.clientX - p[0], dy = e.clientY - p[1];
        if (!this.moved && dx*dx + dy*dy < 25) return;
        this.pointers.set(e.pointerId,[e.clientX,e.clientY]);
        this.moved = true;
        view.orbit(dx,dy);
      } else {
        this.pointers.set(e.pointerId,[e.clientX,e.clientY]);
        const span = distance();
        if (this.pinch > 4 && span > 4) view.zoomBy(span/this.pinch);
        this.pinch = span;
      }
    });
    panel.addEventListener('pointerup', e => {
      if (!this.pointers.delete(e.pointerId) || this.moved) return;
      const pick = view.pick(e.clientX,e.clientY);
      if (pick.ref?.type === 'animal') this.visit(pick.ref.id);
    });
    panel.addEventListener('lostpointercapture',e => this.pointers.delete(e.pointerId));
    app.root.append(panel);
  }

  visit(id: number) {
    const {app} = this, a = app.sim().d.byId.animal(id);
    if (!a) return;
    if (!this.active) {
      this.route.selectedIndex = 0;
      this.old = app.following();
      app.follow(null); app.tools.set(null);
      // Keep the old windows intact for the return trip.
      app.game.view.select(null);
      app.game.view.showGrid(false);
      app.game.view.setOverlay('none');
      app.game.view.cutaway(false);
      this.panel.hidden = false;
      app.root.classList.add('shooting'); this.panel.focus({preventScroll:true});
    }
    this.id = id;
    this.tip(app.sim().state.planning?'Open the zoo to see the animals move.':app.game.speed()?'':'Press play to watch '+a.name+'.');
    app.game.view.follow({type:'animal',id},true);
    this.update();
  }
  private nearby(a: Animal) {
    const routes = cameraRoutes(this.app.sim(),a);
    const selected = this.route.value;
    const labels = Array.from(routes.keys());
    if (labels.length !== this.route.length || labels.some((label,i) => this.route.options[i].value !== label)) {
      this.route.replaceChildren(...labels.map(label => h('option',{ value:label },label)));
    }
    this.route.value = routes.get(selected)?.includes(a) ? selected : labels[0];
    this.switcher.hidden = routes.size < 2;
    return routes.get(this.route.value)!;
  }
  private step(dir: number) {
    if (this.id == null) return;
    const a = this.app.sim().d.byId.animal(this.id);
    if (!a) return this.leave();
    const group = this.nearby(a), i = group.findIndex(k => k.id === this.id);
    this.visit(group[(i+dir+group.length)%group.length].id);
  }
  private tip(message:string) {
    window.clearTimeout(this.hideHint);
    this.hint.hidden=!message;
    this.hint.textContent=message;
    if(message)this.hideHint=window.setTimeout(()=>this.hint.hidden=true,4100);
  }
  private toggle() {
    if(this.app.sim().state.planning){this.leave();this.app.opening();return;}
    this.tip('');this.app.game.togglePause();this.update();
  }
  private reframe() { if (this.id !== null) this.visit(this.id); }
  private rename() { if (this.id != null) this.app.nameAnimals([this.id]); }
  update() {
    if (this.id == null) return;
    const sim = this.app.sim(), a = sim.d.byId.animal(this.id);
    if (!a) { this.leave(); return; }
    const text = (el: HTMLElement,s: string) => { if (el.textContent !== s) el.textContent = s; };
    text(this.line,a.name); this.line.title = a.name;
    text(this.species,SPECIES[a.species].name);
    text(this.caption,habitWord(sim,a)??doing(a));
    const key=activityVersion(sim,a);
    if(key!==this.activityKey){
      this.activityKey=key;
      const request=activityPicker(this.app,a,message=>this.tip(message));
      fill(this.activities,request);
      this.activities.hidden=!request;
    }
    text(this.locality,sim.d.byId.exhibit(a.exhibit)?.name ?? '');
    const route = this.nearby(a);
    text(this.position, (route.indexOf(a)+1)+' / '+route.length);
    this.prev.disabled = this.next.disabled = route.length <= 1;
    const paused = !this.app.game.speed();
    if (this.paused !== paused) {
      this.paused = paused;
      this.play.replaceChildren(icon(paused ? 'play':'pause'));
      this.play.title = sim.state.planning ? 'Opening day' : paused ? 'Play (Space)' : 'Pause (Space)';
      this.play.setAttribute('aria-label',this.play.title);
    }
  }
  leave(reset = false) {
    if (this.id == null) return;
    const {app} = this, view = app.game.view;
    this.id = null; this.panel.hidden = true;
    this.activityKey='';this.paused=null;this.tip('');fill(this.activities);
    this.pointers.clear(); app.root.classList.remove('shooting');
    view.follow(null);
    if (reset) return;
    this.restore();
    // Selecting a search result jumps to the animal. Taking a picture
    // should leave the previous panels and view where the player left them.
    const selected = app.selected();
    if (selected && refPoint(app.sim(),selected)) view.select(selected);
    else if (selected) app.select(null);
    if (this.old && refPoint(app.sim(),this.old)) app.follow(this.old);
    this.old = null;
    const target = app.root.querySelector<HTMLButtonElement>('.visit-animal') ??
      app.root.querySelector<HTMLButtonElement>('.rd-guide');
    target?.focus({preventScroll:true});
  }
  key(e: KeyboardEvent) {
    if(e.key!=='Escape'&&e.target instanceof HTMLSelectElement)return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab' || e.key === 'Enter') return;
    const view = this.app.game.view;
    e.preventDefault();
    if (e.repeat) return;
    switch(e.code) {
      case 'Escape': this.leave(); break;
      case 'KeyR': this.reframe(); break;
      case 'KeyP': this.app.postcard(this.id ?? undefined); break;
      case 'KeyK': turnLight(this.app, e.shiftKey); break;
      case 'Space': this.toggle(); break;
      case 'KeyQ': view.rotate(-1); break;
      case 'KeyE': view.rotate(1); break;
      case 'ArrowLeft': this.step(-1); break;
      case 'ArrowRight': this.step(1); break;
      default:
        if (e.key === '+' || e.key === '=') view.zoomBy(1.25);
        else if (e.key === '-') view.zoomBy(.8);
    }
  }
}
