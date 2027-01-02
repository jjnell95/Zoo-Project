import { depthOf } from '../core/tank-depth.ts';
import { FIELD_TOTAL } from '../core/field-moments.ts';
import type { App } from './app.ts';
import { turnLight } from './daylight.ts';
import type { Animal, Ref } from '../core/types.ts';
import { FieldNotes } from './field-notes.ts';
import { SPECIES } from '../content/species.ts';
import { cameraRoutes, SHOWCASE, type WildlifeRoute } from './camera-routes.ts';
import { fill, h } from './dom.ts';
import { activityPicker, activityVersion } from './activities.ts';
import { icon } from './icons.ts';
import { btn, iconBtn, refPoint } from './parts.ts';
import { habitWord } from '../sim/animal-habits.ts';
import { doing } from './text.ts';

const CAMERA_KEYS=new Set(['Escape','KeyF','KeyT','KeyR','KeyP','KeyK','Space','KeyQ','KeyE','ArrowLeft','ArrowRight']);

/** An unobstructed, live portrait. Zoom and turns are local to this visit.
 * Pausing or renaming an animal is an ordinary change to the game. */
export class Wildlife {
  private readonly route = h('select',{'aria-label':'Camera route',title:'Choose the animals to visit with the arrows'});
  private readonly position = h('span');
  private readonly tour = iconBtn('play','Play automatic tour',()=>this.toggleTour(),'wild-auto');
  private readonly progress = h('i',{'aria-hidden':true,class:'wild-time'});
  private readonly read = iconBtn('book','Field notes',()=>this.notesOpen(this.notes.hidden),'wild-book');
  private readonly notes: HTMLElement;
  private readonly journal: FieldNotes;
  private readonly switcher = h('div',{class:'wild-route'},this.route,this.position,this.tour,this.read,this.progress);
  private elapsed=0;
  private auto=false;
  private returnFocus:HTMLElement|null=null;
  private readonly activities = h('div',{class:'wild-activities'});
  private readonly hint = h('div',{class:'wild-hint',role:'status',hidden:true});
  private activityKey = '';
  private hideHint = 0;
  private readonly line = h('b');
  private readonly species = h('small');
  private readonly compactTitle = h('span',{class:'wild-subject'});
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
    this.journal=new FieldNotes(app,()=>{
      this.notesOpen(false);
      this.read.focus({preventScroll:true});
    },id=>{
      this.notesOpen(false);
      this.panel.focus({preventScroll:true});
      this.visit(id);
      app.sfx('click');
    });
    this.notes=this.journal.panel;
    const panel = this.panel = h('section', { class:'wildlife', hidden:true, role:'region', 'aria-label':'Wildlife camera', tabindex:'-1' },
      h('div',{class:'wild-title'}, icon('camera'),h('span',{class:'wild-heading'},'Wildlife camera'),this.compactTitle,this.locality,
        h('span',{class:'wild-drag'},icon('move'),'Drag to turn and tilt')),
      this.done, this.switcher,this.notes,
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
    this.read.append(h('strong',null,'Field notes'));
    this.tour.append(h('strong',null,'Tour'));
    this.read.setAttribute('aria-keyshortcuts','F');
    this.tour.setAttribute('aria-keyshortcuts','T');
    this.prev.setAttribute('aria-keyshortcuts','ArrowLeft');
    this.next.setAttribute('aria-keyshortcuts','ArrowRight');
    this.read.title='Field notes (F)';
    this.tour.title='Play automatic tour (T)';
    this.read.setAttribute('aria-controls',this.notes.id);
    this.read.setAttribute('aria-expanded','false');
    this.tour.setAttribute('aria-pressed','false');
    // Hold a guided tour while the player looks closer or offers a toy.
    this.activities.addEventListener('pointerdown',()=>this.tourOn(false));
    this.activities.addEventListener('change',()=>this.tourOn(false));
    this.activities.addEventListener('click',()=>this.tourOn(false));
    const bar=panel.querySelector<HTMLElement>('.wild-bottom')!;
    const resize=new ResizeObserver(()=>{
      if(!this.active||!panel.clientHeight)return;
      const bottom=panel.getBoundingClientRect().bottom;
      const margin=bottom-bar.getBoundingClientRect().top;
      panel.style.setProperty('--wild-floor',Math.ceil(margin)+'px');
      // On a phone the open notebook takes the bottom bar's place.
      // Keep the subject in the strip of open sky above the page.
      const docked=!this.notes.hidden&&getComputedStyle(this.notes).getPropertyValue('--notes-dock')==='1';
      const reserved=docked?bottom-this.notes.getBoundingClientRect().top:margin;
      view.portraitInset?.(Math.round(100*reserved/panel.clientHeight)/100);
    });
    resize.observe(panel);resize.observe(bar);resize.observe(this.notes);
    this.route.addEventListener('change', () => {
      const a = this.id !== null && this.app.sim().d.byId.animal(this.id);
      if (!a) return;
      this.resetTimer();
      const stops = cameraRoutes(this.app.sim(),a).get(this.route.value);
      if (stops?.length && !stops.includes(a)) this.visit(stops[0].id);
      else this.update();
      this.panel.focus({preventScroll:true});
    });
    // Keep photography gestures out of the construction tools underneath.
    panel.querySelector('.wild-controls .btn')?.setAttribute('aria-label','Take a postcard (P)');
    panel.addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey || (e.target as Element).closest('.wild-notes,select')) return;
      this.tourOn(false);
      e.preventDefault(); view.zoomBy(Math.exp(-Math.max(-160,Math.min(160,e.deltaY))*.0019));
    }, {passive:false});
    const distance = () => {
      const [a,b] = [...this.pointers.values()];
      return a && b ? Math.hypot(a[0]-b[0],a[1]-b[1]) : 0;
    };
    panel.addEventListener('pointerdown', e => {
      if((e.target as Element).closest('.wild-controls'))this.tourOn(false);
      if (e.target !== panel || e.button !== 0) return;
      this.tourOn(false);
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

  spotlight(id?:number,route:WildlifeRoute=SHOWCASE,notes=false){
    const s=this.app.sim(),a=id?s.d.byId.animal(id):s.state.animals.find(a=>a.exhibit&&!a.escaped);
    if(!a){
      this.app.toast('Adopt an animal to start watching wildlife.');
      return;
    }
    const live=cameraRoutes(s,a).get(route);
    const target=id?a:live?.[0]??a;
    this.app.sfx('open');
    this.visit(target.id);
    if(live?.includes(target)){
      this.route.value=route;
      this.update();
    }
    if(notes)this.notesOpen(true);
  }
  private resetTimer(){
    this.elapsed=0;this.progress.style.transform='scaleX(0)';
  }
  private tourOn(on:boolean){
    if(on===this.auto)return;
    this.auto=on;
    this.resetTimer();
    const label=on?'Stop automatic tour':'Play automatic tour';
    this.tour.title=label+' (T)';
    this.tour.setAttribute('aria-label',label);
    this.tour.setAttribute('aria-pressed',String(on));
    this.tour.replaceChildren(icon(on?'pause':'play'),h('strong',null,on?'Stop':'Tour'));
  }
  private toggleTour(){
    if(!this.auto){
      this.notesOpen(false);
      if(!this.app.game.speed()&&!this.app.sim().state.planning)this.toggle();
    }
    this.tourOn(!this.auto);
    this.panel.focus({preventScroll:true});
  }
  private notesOpen(open:boolean){
    if(open)this.tourOn(false);
    this.notes.hidden=!open;
    this.read.setAttribute('aria-expanded',String(open));
    if(open)this.update();
  }
  frame(dt:number){
    if(this.id===null||document.hidden)return;
    const sim=this.app.sim(),a=sim.d.byId.animal(this.id);
    if(!a)return;
    if(!sim.state.planning){
      const name=this.journal.stars.watch(a,sim.state.tick,depthOf(sim,a.exhibit));
      if(name){
        const count=this.journal.stars.count,all=FIELD_TOTAL;
        this.app.sfx(count===all?'award':'good');
        this.tip(count===all?'All '+all+' field stars collected!':name+' · '+count+' / '+all,true);
        this.update();
      }
    }
    if(!this.auto||this.next.disabled||!this.app.game.speed()&&!sim.state.planning)return;
    // This is presentation time. Game speed never shortens the visit.
    this.elapsed+=dt;
    this.progress.style.transform='scaleX('+Math.min(1,this.elapsed/14)+')';
    if(this.elapsed>=14)this.step(1,true);
  }
  visit(id: number) {
    const {app} = this, a = app.sim().d.byId.animal(id);
    if (!a) return;
    if (!this.active) {
      this.returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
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
    this.resetTimer();
    this.notes.scrollTop=0;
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
    this.route.hidden = routes.size < 2;
    return routes.get(this.route.value)!;
  }
  private step(dir: number,automatic=false) {
    if (this.id == null) return;
    if(!automatic)this.tourOn(false);
    const a = this.app.sim().d.byId.animal(this.id);
    if (!a) return this.leave();
    const group = this.nearby(a), i = group.findIndex(k => k.id === this.id);
    this.visit(group[(i+dir+group.length)%group.length].id);
  }
  private tip(message:string,star=false) {
    window.clearTimeout(this.hideHint);
    this.hint.hidden=!message;
    this.hint.classList.toggle('discovery',star);
    fill(this.hint,star&&icon('star'),message);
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
    text(this.compactTitle,SPECIES[a.species].name);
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
    this.read.classList.toggle('starred',this.journal.stars.has(a.species));
    this.journal.show(a,this.route.value,route,this.activities);
    text(this.position, (route.indexOf(a)+1)+' / '+route.length);
    this.tour.disabled=this.prev.disabled = this.next.disabled = route.length <= 1;
    if(this.next.disabled)this.tourOn(false);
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
    this.notesOpen(false);this.journal.reset();this.tourOn(false);
    const back=this.returnFocus;this.returnFocus=null;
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
    const target = back?.matches('button')&&back.offsetWidth?back:app.root.querySelector<HTMLButtonElement>('.visit-animal') ??
      app.root.querySelector<HTMLButtonElement>('.rd-guide');
    target?.focus({preventScroll:true});
  }
  key(e: KeyboardEvent) {
    if(e.key!=='Escape'&&e.target instanceof HTMLSelectElement)return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab' || e.key === 'Enter') return;
    const view = this.app.game.view;
    // The browser keeps its own keys, such as F5 and F11, and Page Down for the field notes.
    if(!CAMERA_KEYS.has(e.code)&&!['+','=','-'].includes(e.key))return;
    e.preventDefault();
    if (e.repeat) return;
    if(['KeyR','KeyP','KeyK','KeyQ','KeyE'].includes(e.code)||['+','=','-'].includes(e.key))this.tourOn(false);
    switch(e.code) {
      case 'Escape': if(!this.notes.hidden){this.notesOpen(false);this.read.focus({preventScroll:true});}else this.leave();break;
      case 'KeyF': this.notesOpen(this.notes.hidden); break;
      case 'KeyT': if(!this.next.disabled)this.toggleTour();break;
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
