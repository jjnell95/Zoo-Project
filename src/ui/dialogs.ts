import { includedParks } from './included-parks.ts';
import { commandHelp } from './shortcuts.ts';
import { tabName } from './catalogue.ts';
import { monthsPlayed } from '../sim/goals.ts';
import { expansionSizes } from '../sim/expand.ts';
import { expansionPanel } from './expand.ts';
// Everything that stops the zoo while it is open: options, saves, settings, help, questions, and the last page of a scenario.
import { h, Binds, cameFrom, segmented, fill, type Child } from './dom.ts';
import { canMakePlan } from '../sim/remix.ts';
import { pathGardens } from './path-gardens.ts';
import { mixEditor } from './mix-editor.ts';
import { nameSheet } from './naming.ts';
import { rangerClub } from './ranger-club.ts';
import { wildlifePrints } from './wildlife-prints.ts';
import { fieldAlbum, fieldPass } from './field-album.ts';
import './field-club.css';
import { postcard } from './postcard.ts';
import { downloadText } from './design-file.ts';
import { readZooFile, zooFilename } from '../saves.ts';
import { openTour, parkLandscape, parks, type Park } from './parks.ts';
import type { ZooDesign } from '../content/zoo-design.ts';
import { icon } from './icons.ts';
import { api } from './simapi.ts';
import { btn, iconBtn } from './parts.ts';
import type { App, Question } from './app.ts';
import { lightRow, setLight } from './daylight.ts';
import type { SaveMeta, Speed } from '../core/game.ts';
import { DIFFICULTY, SCENARIOS } from '../content/index.ts';
import { fact, paws, shotFor, shotOf } from './shots.ts';
import type { ScenarioDef, PropId } from '../core/types.ts';
import { nextUp } from './order.ts';
import { ago, monthYear, months, num, money, plural } from './text.ts';

const SLOTS = 6, slotId = (i: number) => `slot-${i + 1}`;
const scenarioName = (id: string) => id==='custom'?'Custom zoo':SCENARIOS.find(s => s.id === id)?.name ?? 'Freeform';

export class Dialogs {
  private stack: { el: HTMLElement; back: HTMLElement | null; close: () => void; locked: boolean; live: boolean; report:boolean }[] = []; private held: Speed | null = null;
  constructor(private app: App) {}
  open() { return this.stack.length > 0; }
  reportOpen(){return this.stack.some(s=>s.report);}

  /** Show a modal sheet. Returns its closer. Only the live map can run the clock. Sheets opened on top of it pause normally. `before` has a last look at the sheet while it still stands. */
  show(title: string, make: (close: () => void) => Child, o: { cls?: string; onClose?: () => void; before?: (box: HTMLElement) => void; locked?: boolean; live?: boolean; report?:boolean } = {}): () => void {
    const game = this.app.game; if (!o.live && this.app.playing() && this.held == null) { this.held = game.speed(); if (this.held) game.setSpeed(0); }
    let gone = false; const back = cameFrom();
    const close = () => { if (gone) return; gone = true; o.before?.(box); this.stack = this.stack.filter(s => s.el !== veil); veil.remove(); if (!this.stack.some(sheet => !sheet.live) && this.held != null) { if (this.app.playing()) game.setSpeed(this.held); this.held = null; } (back?.getClientRects().length === 0 ? this.app.root.querySelector<HTMLElement>('.bar button') : back)?.focus({ preventScroll: true }); o.onClose?.(); };      // the button that opened it may be gone by now, as the way back to a sheet is
    const body = h('div', { class: 'modal-body paper' }), head = h('header', { class: 'head' }, h('h2', { class: 'sign', id: 'mt' + this.stack.length }, title), !o.locked && iconBtn('close', 'Close', () => { this.app.sfx('close'); close(); }, 'head-b'));
    const box = h('div', { class: `modal wood ${o.cls ?? ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'mt' + this.stack.length, tabindex: '-1' }, head, body), veil = h('div', { class: 'veil', onpointerdown: (e: PointerEvent) => { if (e.target === veil && !o.locked) close(); } }, box);
    veil.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = [...box.querySelectorAll<HTMLElement>('button,input,select,textarea,[tabindex="0"]')].filter(x => x.offsetParent && !(x as HTMLButtonElement).disabled); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === box)) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); } });
    this.stack.push({ el: veil, back, close, locked: !!o.locked, live: !!o.live, report:!!o.report }); this.app.root.append(veil); fill(body, make(close)); (box.querySelector<HTMLElement>('[data-first]') ?? box).focus({ preventScroll: true });
    return close;
  }
  /** Escape. True when there was something to close. */
  back(): boolean { const t = this.stack[this.stack.length - 1]; if (!t) return false; if (!t.locked) { this.app.sfx('close'); t.close(); } return true; }
  closeAll() { for (const s of [...this.stack].reverse()) s.close(); }
  /** Forget the speed to go back to: the zoo underneath has been replaced. */
  release() { this.held = null; }

  pathGardens() {
    this.show('Path gardens', close => pathGardens(this.app,close), {cls:'pg-dialog'});
  }
  plantMix(id: PropId) {
    this.app.sfx('open');
    this.show('Planting mix', close => mixEditor(this.app, id, close), { cls: 'plant-mix' });
  }

  nameAnimals(ids: readonly number[], onClose?: () => void) {
    const animals = this.app.sim().state.animals.filter(a => ids.includes(a.id));
    if (!animals.length) { this.app.toast('These animals have left the zoo.', 'info'); return; }
    this.show(animals.length === 1 ? 'Name animal' : 'Name animals', close => nameSheet(this.app, animals, close), { cls: 'names', onClose });
  }

  ask(q: Question): Promise<boolean> {
    return new Promise(res => { let said = false; const close = this.show(q.title, () => [h('p', null, q.body), h('div', { class: 'btns end' }, btn(q.no ?? 'Cancel', () => close(), { kind: 'plain' }), btn(q.yes, () => { said = true; close(); }, { kind: q.danger ? 'warn' : 'main' }))], { cls: 'small', onClose: () => res(said) }); });
  }
  menu(toTitle: (next?: ScenarioDef) => void) {
    const { app } = this, item = (ic: Parameters<typeof icon>[0], name: string, f: () => void) => h('button', { class: 'menu-i', onclick: () => { app.sfx('click'); f(); } }, icon(ic), h('span', null, name));
    const close = this.show('Options', () => h('div', { class: 'menu-l' }, item('play', 'Back to the zoo', () => close()), item('save', 'Save', () => this.saves('save')), item('into', 'Load', () => this.saves('load')), item('camera', 'Make a postcard', () => this.postcard()), item('sliders', 'Settings', () => this.settings()), item('ask', 'How to play', () => this.help()), app.sim().scenario.goals.length || app.sim().scenario.design?.brief ? item('flag', 'About this scenario', () => this.brief()) : null,
      !!expansionSizes(app.sim().state).length && item('map','Expand zoo',()=>{
        this.show('Expand zoo',close=>expansionPanel(app,close,()=>{this.release();this.closeAll();}),{cls:'small'});
      }),
      canMakePlan(app.sim().state) && item('house','Make a scenario',()=>this.scenarioCopy()),
      app.sim().state.planning && item('play','Opening rules',()=>{close();app.opening();}),
      app.sim().state.openingPlan && item('brush','Edit opening park',async()=>{
        if(await this.ask({title:'Return to your opening park?',body:'Build another version with the original animals, buildings and transport. Your current game keeps its own autosave.',yes:'Edit park',no:'Stay'}))
          this.replay();
      }),
      app.sim().scenario.design && !app.sim().state.openingPlan && !app.sim().state.planning && item('brush','Edit starting design',async()=>{
        if(await this.ask({title:'Edit the starting design?',body:'Return to the original map and goals. Starting it again creates a separate zoo. Save this game first if you want to keep your progress.',yes:'Open designer',no:'Stay'})){
          this.closeAll();toTitle(app.sim().scenario);
        }
      }),
      item('out', 'Main menu', async () => { if (await this.ask({ title: 'Go to the main menu?', body: 'Your zoo is saved. Press Continue on the main menu to come back to it.', yes: 'Main menu', no: 'Stay' })) { this.closeAll(); toTitle(); } })), { cls: 'small menu' });
  }
  private scenarioCopy(){
    const app=this.app,s=app.sim().state;
    this.show('Make a scenario',close=>{
      const name=h('input',{type:'text',value:s.zooName.slice(0,32),maxlength:32,autocomplete:'off','aria-label':'Scenario name'});
      const animals=h('input',{type:'checkbox'}), staff=h('input',{type:'checkbox'});
      const residents=s.animals.filter(a=>a.exhibit&&!a.escaped).length;
      animals.checked=!!residents;animals.disabled=!residents;
      staff.checked=!!s.staff.length;staff.disabled=!s.staff.length;
      const panel=h('div',{class:'od-copy'});
      const note=h('small',{role:'status'});
      const save=btn('Save scenario',async()=>{
        save.disabled=true;note.textContent='Saving a new building plan…';
        const {slot,reason}=await app.game.saveScenario({name:name.value,animals:animals.checked,staff:staff.checked});
        if(!slot){note.textContent=reason??'Check the name and try again.';save.disabled=false;app.sfx('deny');return;}
        if(!panel.isConnected)return;
        app.sfx('good');
        const edit=btn('Edit copy',async()=>{
          edit.disabled=true;
          const result=await app.game.load(slot,'edit',false,()=>panel.isConnected);
          if(!result.ok){note.textContent=result.reason??'Check your saves.';edit.disabled=false;return;}
          this.release();this.closeAll();app.sfx('open');
          app.toast('Edit the park, then choose Open zoo to set its goals.');
        },{kind:'main',icon:'brush'});
        note.textContent=reason??'Find it in Custom zoo → My designs or Load game.';
        fill(panel,h('b',null,reason?'Your plan is ready':'Saved in My designs'),note,
          h('p',null,'Edit the copy to build for free and change the rules. Your current zoo keeps its own save.'),
          h('div',{class:'btns end'},btn('Keep playing',()=>this.closeAll()),edit));
      },{kind:'main',icon:'save'});
      fill(panel,h('p',null,'Save a separate copy of the park as a starting layout. Keep the land, buildings, paths and routes.'),
        h('label',{class:'od-newname'},'Scenario name',name),
        h('label',null,animals,'Keep housed animals ('+residents+')'),
        h('label',null,staff,'Keep staff ('+s.staff.length+')'),
        h('p',null,'The copy starts on day one with clean habitats and fresh accounts. Choose its goals and budget before opening.'),
        note,h('div',{class:'btns end'},btn('Cancel',close),save));
      return panel;
    },{cls:'small'});
  }
  private replay(){
    this.release();this.closeAll();
    const reason=this.app.game.playPlan(true);
    if(reason)this.app.toast(reason,'bad');
    else this.app.toast('Your opening park is ready to edit.','good');
  }
  fieldTrip(id: number) {
    const b=this.app.sim().d.byId.building(id);
    if(!b)return;
    this.app.sfx('open');
    if(b.def==='ranger_club')this.show('Junior ranger club',close=>rangerClub(this.app,close),{cls:'rc-dialog'});
    if(b.def==='wildlife_studio')this.show('Wildlife studio',()=>wildlifePrints(this.app,b),{cls:'wide wp-dialog'});
  }
  postcard(animal?: number) {
    this.app.sfx('click');
    this.show('Zoo postcard', close => postcard(this.app, close, animal), { cls: 'wide keepsake' });
  }
  brief() {
    const { app } = this, s = app.sim().scenario, fresh = !app.sim().state.tick, pic = shotFor(s), done = app.sim().state.goalsDone;
    this.show(s.name, close => [pic && h('figure', { class: 'big-shot' }, pic), s.design ? h('p',{class:'pick-line'},icon('brush'),h('b',null,'Custom zoo'),h('span',null,s.size.join(' × ')+' tiles')) : s.goals.length ? h('p', { class: 'pick-line' }, paws(s.difficulty), h('b', null, DIFFICULTY[s.difficulty]), h('span', null, s.place)) : null, h('p', { class: 'lead' }, s.brief),
      s.goals.length ? [h('h3', null, s.design?.staged?'Finish the stages in order':'Goals'), h('ul', { class: 'brief-goals' }, s.goals.map((g, i) => h('li', { class: done[i] ? 'met' : '' }, icon(done[i] ? 'check' : 'flag'), h('span', null, g.label)))), h('div', { class: 'pick-facts' }, fact('coin', 'You start with', app.sim().state.freeBuild?'Unlimited funds':money(s.money)), s.loan ? fact('ticket', 'You owe', money(s.loan)) : null, fact('calendar', 'Time', s.deadlineMonths ? months(s.deadlineMonths) : 'No limit'))] : null,
      h('div', { class: 'btns end' }, btn(fresh && !app.sim().state.planning ? 'Open the zoo' : 'Back to the zoo', close, { kind: 'main', cls: 'go' }))], { cls: 'brief' });
  }

  /** Every tour is a fresh copy. When a park carries its original
   * drawing, the same card also opens the landscape or the full plan. */
  tours(loaded: () => void, design:(d:ZooDesign)=>void) {
    const { app } = this;
    this.show('Zoo tours', close => {
      const note = h('p', { class: 'form-note', role: 'status' }, 'Each visit starts a fresh copy with unlimited funds. Save it to keep your changes.');
      const grid = h('div',{class:'tour-choices'});
      const album=fieldPass(app,()=>{
        app.sfx('open');
        this.show('Must-see animals',back=>fieldAlbum(app,()=>{back();close();},loaded),{cls:'field-album'});
      });
      const busy=(value:boolean)=>{
        album.disabled=value;
        grid.querySelectorAll('button').forEach(b=>b.disabled=value);
      };
      const open=async(p:Park,mode:'visit'|'edit'|'land'|'challenge')=>{
        busy(true);
        note.textContent = 'Opening '+p.name+'…';
        app.sfx('open');
        try {
          if(mode==='land'){
            const map=await parkLandscape(p);
            if(grid.isConnected){close();design(map);}
            return;
          }
          const opened=await openTour(app,p,mode,()=>grid.isConnected,loaded,close);
          if(opened&&mode==='challenge')this.brief();
        }catch(e){
          busy(false);
          note.textContent=e instanceof Error?e.message:'That zoo could not be opened.';
        }
      };
      for(const p of parks){
        const visit=h('button',{class:'tour-choice',onclick:()=>open(p,'visit')},
          h('img',{class:'tour-picture',alt:'',src:p.photo}),
          h('b',null,p.name),h('strong',null,p.animals+' animals · '+p.species+' species'),
          h('span',null,p.description),h('span',{class:'tour-go'},icon('play'),'Visit zoo'));
        grid.append(p.design?h('div',{class:'tour-feature'},visit,
          h('div',{class:p.challenge?'tour-build tour-modes':'tour-build'},
            p.challenge&&btn('Play '+p.challenge.title,()=>open(p,'challenge'),{icon:'star',kind:'main'}),
            p.challenge&&h('small',null,'Four stages, unlimited funds and no time limit.'),
            btn('Build on this map',()=>open(p,'land'),{icon:'brush',kind:'main'}),
            h('small',null,'Edit the landscape and paths. Choose your own animals.'),
            btn('Edit this zoo',()=>open(p,'edit'),{icon:'house'}),
            h('small',null,'Keep the exhibits and animals. Build with the clock stopped.'))):visit);
      }
      return [album,grid,note];
    }, { cls: 'tours' });
  }

  /* ---- saves ---- */
  saves(mode: 'save' | 'load', loaded?: (mapFirst?: boolean) => void, updateContinue?: (saves: SaveMeta[]) => void) {
    const { app } = this, game = app.game;
    const close = this.show(mode === 'save' ? 'Save game' : 'Load game', () => {
      const list = h('div', { class: 'slots' }, h('p', { class: 'empty' }, 'Looking for your zoos.')), codeBox = h('div', { class: 'code' }), note = h('p', { class: 'form-note', role: 'status' });
      const line = (m: SaveMeta | undefined, slot: string, n: string) => {
        const main = h('button', { class: `slot ${m ? '' : 'slot-none'}`, onclick: async () => {
          if (mode === 'load') { if (m) await load((live,current) => game.load(slot, undefined, live, current)); return; }
          if (m && !await this.ask({ title: `Replace ${m.zooName}?`, body: `Slot ${n} holds ${m.zooName}, ${m.label}.`, yes: 'Replace it' })) return;
          const r = await game.save(slot); app.sfx(r.ok ? 'good' : 'deny'); note.textContent = r.ok ? `Saved in slot ${n}.` : r.reason ?? 'It could not be saved here.'; await draw();
        } }, m?.thumb ? h('img', { src: m.thumb, alt: '' }) : (m && shotFor({ id: m.scenario, name: '', place: '' })) ?? h('span', { class: 'slot-n' }, n || icon('paw')), h('span', null, h('b', null, m ? m.zooName : 'Empty'), h('small', null, m ? `${scenarioName(m.scenario)}, ${m.label}` : 'Save here')), m && h('small', { class: 'slot-w' }, ago(m.when, Date.now()), m.where === 'temporary' ? h('i', { class: 'slot-temp' }, 'This tab only') : m.where === 'account' ? h('i', null, 'In your account') : null));
        return h('div', { class: 'slot-row' }, main, m && iconBtn('bin', `Delete ${m.zooName}, ${m.label}`, async () => { if (await this.ask({ title: `Delete ${m.zooName}?`, body: `${m.label}. You cannot get it back.`, yes: 'Delete it', danger: true })) { await game.erase(slot); app.sfx('demolish'); await draw(); } }));
      };
      const draw = async () => {
        let all: SaveMeta[] = []; try { all = await game.saves(); updateContinue?.(all); } catch { note.textContent = 'Saved zoos could not be read in this browser.'; }
        const auto = all.filter(s => s.auto), other = mode === 'save' ? [] : all.filter(s => !s.auto && !/^slot-[1-6]$/.test(s.slot));
        const slots = Array.from({ length: SLOTS }, (_, i) => ({ m: all.find(s => s.slot === slotId(i)), n: String(i + 1) })).filter(s => mode === 'save' || s.m).map(s => line(s.m, slotId(Number(s.n) - 1), s.n));
        fill(list, mode === 'load' && !all.length ? h('p', { class: 'empty' }, 'No zoos are saved in this browser yet.') : null, mode === 'load' && auto.length ? [h('h3', null, 'Saved automatically'), auto.map(m => line(m, m.slot, ''))] : null, slots.length || other.length ? h('h3', null, mode === 'load' ? 'Saved by you' : 'Pick a slot') : null, slots, other.map(m => line(m, m.slot, '')));
      };
      const included=mode==='load'?includedParks():[];
      const onMap = h('input',{ type: 'checkbox', checked:false, 'aria-label': 'Start on live map' });
      // Selection, file reading and decompression are separate awaits.
      // A later choice wins even while a previous file is still being read.
      let choice = 0;
      const load = async (f: (live: boolean, current: () => boolean) => Promise<{ ok: boolean; reason?: string }>, id = ++choice) => {
        const current = () => id === choice && note.isConnected;
        const live = onMap.checked;
        note.textContent = 'Opening your zoo.';
        const r = await f(live, current);
        if (!r.ok && !current()) return;
        if (!r.ok) { app.sfx('deny'); note.textContent = r.reason ?? 'That could not be opened.'; return; }
        const mapFirst = live && !game.sim?.state.planning;
        this.release(); loaded?.(mapFirst); this.closeAll();
        if (mapFirst && app.playing()) app.livePark();
        else app.sfx('open');
      };
      const picker = h('input', { type: 'file', accept: '.txt,text/plain', hidden: true, 'aria-label': 'Choose a zoo file' });
      picker.addEventListener('change', async () => {
        const file = picker.files?.[0];
        picker.value = '';
        if (!file) return;
        const id = ++choice;
        try {
          const code = await readZooFile(file);
          if (id === choice && picker.isConnected) await load((live,current) => game.importCode(code, undefined, live, current), id);
        } catch (e) {
          if (id !== choice || !picker.isConnected) return;
          app.sfx('deny');
          note.textContent = e instanceof Error ? e.message : 'This file could not be read.';
        }
      });
      const download = btn('Download zoo', async () => {
        const name = zooFilename(app.sim().state.zooName);
        download.disabled = true;
        note.textContent = 'Packing your zoo.';
        try {
          const code = await game.exportCode();
          if (!code || !download.isConnected) throw new Error();
          await downloadText(game,name,code);
          note.textContent = 'Check your downloads for ' + name + '.';
        } catch { note.textContent = 'The file could not be saved here. Try Export as a code.'; }
        finally { download.disabled = false; }
      }, { icon: 'save' });
      const area = h('textarea', { rows: 4, 'aria-label': 'Zoo code', spellcheck: 'false', placeholder: 'Paste your code here. It begins with MM1.' });
      const importer = () => fill(codeBox, h('p', null, 'A zoo code holds a whole zoo as text. Paste one to open it.'), area, h('div', { class: 'btns' }, btn('Open this code', () => { const v = area.value.trim(); if (v) void load((live,current) => game.importCode(v, undefined, live, current)); else note.textContent = 'Paste a code first.'; }, { kind: 'main' })));
      const exporter = async () => { fill(codeBox, h('p', null, 'Packing your zoo.')); let code = ''; try { code = await game.exportCode(); } catch { /* reported below */ } if (!code) { fill(codeBox, h('p', null, 'This zoo could not be packed.')); return; } const out = h('textarea', { rows: 4, readonly: true, 'aria-label': 'Zoo code', spellcheck: 'false', onfocus: () => out.select() }); out.value = code;
        fill(codeBox, h('p', null, 'Copy all of this and keep it somewhere safe. It opens in any browser.'), out, h('div', { class: 'btns' }, btn('Copy', async () => { out.focus(); out.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* refused: ask the clipboard itself */ } if (!ok) try { await navigator.clipboard.writeText(code); ok = true; } catch { /* the text stays selected */ } note.textContent = ok ? 'Copied.' : 'Selected. Copy it with your keyboard.'; }, { kind: 'main' }))); codeBox.scrollIntoView({ block: 'nearest' }); };
      void draw();
      const keep=mode==='save' && app.sim().state.planning && btn('Save to My designs',async event=>{
        const control=event.currentTarget as HTMLButtonElement;
        control.disabled=true;note.textContent='Saving a new building plan…';
        try{
          const result=await game.save('plan-'+Date.now().toString(36));
          note.textContent=result.ok?'Saved a copy in Custom zoo → My designs.':result.reason??'Try Download zoo.';
          app.sfx(result.ok?'good':'deny');
          control.disabled=result.ok;
        }catch{control.disabled=false;note.textContent='This plan could not be saved. Try Download zoo.';}
      },{icon:'book',kind:'main'});
      const buttons = mode === 'save'
        ? [download, btn('Export as a code', () => void exporter(), { icon: 'out' })]
        : [picker, btn('Open zoo file', () => picker.click(), { icon: 'into', kind:'main' }), btn('Open a zoo code', importer, { icon: 'ticket' })];
      const samples = mode === 'load' && parks.map(p => h('button', {
        class: 'slot sample-zoo', onclick: () => void load((live,current) => game.importCode(p.code, undefined, live, current)),
      }, h('img', { src: p.photo, alt: '', loading:'lazy' }),
      h('span', null, h('b', null, p.name), h('small', null, `${p.animals} animals · ${p.species} species`),
        h('small', null, `${p.size} × ${p.size} tiles`)), icon('play')));
      if (mode === 'load') return [
        h('div',{class:'load-entry'},
          h('div', { class: 'btns' }, buttons),
          h('label',{class:'tick'},onMap,h('i',{'aria-hidden':'true'},icon('check')),
            h('span',null,h('b',null,'Start on live map'),h('small',null,'Open in 2D for a faster start.')))),
        codeBox,note,included.length>0&&h('section',{class:'included'},h('h3',null,'Start a fresh copy'),
          h('div',{class:'load-parks'},included.map(p=>h('button',{
            class:'slot sample-zoo',onclick:()=>void load((live,current)=>game.importCode(p.code,undefined,live,current)),
          },p.photo?h('img',{src:p.photo,alt:''}):h('span',{class:'slot-n'},icon('paw')),
            h('span',null,h('b',null,p.label),h('small',null,p.description)),icon('play')))),
          h('small',null,'These starting parks are included in this file. Choose a saved zoo below to resume your progress.')),
        list, h('h3',null,'Bonus parks'), h('div',{class:'load-parks'},samples),
      ];
      return [keep, list, note, h('div', { class: 'btns' }, buttons), codeBox];
    }, { cls: 'wide' }); void close;
  }

  /* ---- settings ---- */
  settings() {
    const { app } = this, p = app.prefs, b = new Binds();
    const rate=app.playing()?app.game.view.frameRate?.():undefined;
    const slide = (name: string, get: () => number, set: (v: number) => void) => { const out = h('output', null, `${Math.round(get() * 100)}%`), i = h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(get() * 100), oninput: () => { set(Number(i.value) / 100); out.textContent = `${i.value}%`; app.prefsChanged(); }, onchange: () => app.sfx('click') }); return h('label', { class: 'field range' }, h('span', null, name), i, out); };
    const flip = (name: string, note: string, get: () => boolean, set: (v: boolean) => void) => { const i = h('input', { type: 'checkbox', onchange: () => { set(i.checked); app.prefsChanged(); app.sfx('click'); } }); i.checked = get(); return h('label', { class: 'tick' }, i, h('i', { 'aria-hidden': 'true' }, icon('check')), h('span', null, name), h('small', null, note)); };
    this.show(app.playing() ? 'Settings' : 'Options', () => h('div', { class: 'settings' }, slide('Music', () => p.music, v => { p.music = v; }), slide('Effects', () => p.effects, v => { p.effects = v; }),
      h('div', { class: 'field' }, h('span', null, 'Picture quality'), segmented(b, 'Picture quality', [{ v: 'auto' as const, text: 'Auto' }, { v: 'high' as const, text: 'Best' }, { v: 'low' as const, text: 'Fast' }, { v: 'crowd' as const, text: 'Crowds' }], () => p.quality, v => { p.quality = v; app.prefsChanged(); })),
      app.playing()&&h('small',{class:'recent-fps'},rate?
        'Last '+Math.round(rate.seconds)+' s of play · '+(rate.crowd?'Crowds 3D':'Standard 3D')+' · '+rate.fps.toFixed(1)+' FPS':
        'Play in 3D for a few seconds to see the frame rate here.'),
      h('small',null,'Crowds keeps a busy park in 3D with simpler lighting and scenery. Wildlife close-ups still use the detailed models.'),
      h('div', { class: 'field' }, h('span', null, 'Light'), lightRow(b, () => app.daylight.light, v => setLight(app, v))),
      h('div', { class: 'field' }, h('span', null, 'Text size'), segmented(b, 'Text size', [{ v: 'normal' as const, text: 'Normal' }, { v: 'large' as const, text: 'Large' }], () => p.size, v => { p.size = v; app.prefsChanged(); })),
      flip('Quiet news', 'Show warnings and replies to your actions. Read routine news in Messages.', () => p.quietNews, v => { p.quietNews = v; }),
      flip('Speech bubbles', 'Now and then you hear what guests are saying.', () => p.thoughts, v => { p.thoughts = v; }), flip('Tutorial', 'Tips along the way in the first scenario.', () => !p.coachDone, v => { p.coachDone = !v; }), flip('Less motion', 'Nothing slides or bounces.', () => p.still, v => { p.still = v; b.update(); })), { cls: 'small' });
  }

  /* ---- help ---- */
  help() {
    const { app } = this, k = (keys: string, what: string) => h('div', { class: 'key' }, h('span', null, keys.split(' ').map(x => h('kbd', null, x))), h('span', null, what));
    const step = (kind: Parameters<App['portrait']>[0], id: string, name: string, text: string) => h('div', { class: 'how' }, h('span', { class: 'how-p' }, app.portrait(kind, id)), h('div', null, h('b', null, name), h('p', null, text)));
    this.show('How to play', () => [h('div', { class: 'hows' },
      step('building', 'entrance', 'Start your own zoo', 'Choose Custom zoo at the title. Draw your landscape and routes. Choose Build first for free construction with time stopped. Open zoo lets you set goals, save the plan and open the gates.'),
      step('barrier', 'chain_link', 'Build an exhibit', 'Press Build and drag a fence from corner to corner. When it goes all the way around, you have an exhibit.'),
      step('species', 'zebra', 'Design a habitat', 'Choose Habitats and use Draw shape for a custom outline. Pick the fences, plant the exhibit and add a viewing path. Preview the group, place the habitat and click inside to adopt.'),
      step('species', 'giraffe', 'Adopt animals', 'Choose a male, a female or a group and place them inside the exhibit. A green face means they like it.'),
      step('species', 'right_whale', 'Collect field stars', 'Choose Zoo tours, then Must-see animals. Pick a portrait and invite an activity in Field notes. Watch it happen to earn a star. In a zoo, select the gold binoculars to start a wildlife tour.'),
      step('species', 'macaw', 'Name an animal', 'Select an animal and choose Name animal. Find it again under Named in the park guide. The camera opens a close-up.'),
      step('prop', 'acacia', 'Make it feel like home', 'Paint terrain and add rocks, shelter and toys. Under Trees, pick a plant and choose Custom to save a mix of up to six types.'),
      step('path', 'sunburst', 'Connect a path', 'Join the gate to your shops and viewing paths. Connect can plan a route for you.'),
      step('staff', 'keeper', 'Hire staff', 'Zookeepers feed animals and clean exhibits. Vets treat sickness. Maintenance crews clear paths and repair fences.'),
      step('building', 'keeper_station', 'Check the park', 'Open Care rounds for food and cleaning. In Park office you can limit crowds or let attendance grow gradually.')),
      h('details', { class: 'more-help' }, h('summary', null, 'Design tools, marine life and guest activities'), h('div', { class: 'hows' },
      step('species', 'mallard', 'Follow paths', 'Press Shift Y to start an exhibit walk. Add groups and choose Follow paths. Mark land along an existing walk. Choose Fill area to grow into corners or select an animal and pin a tile for it. The preview shows available and required space.'),
      step('species', 'zebra', 'Fill a gap', 'Choose an exhibit and Fill a gap, or press Shift B. Use Zoo map to find spare land along a path. Draw a box, choose a group in What fits? and check the shared panels before building.'),
      step('path', 'sunburst', 'Connect a path', 'Under Paths, pick a surface and choose Connect. Tap a shop, exhibit or station for a route to the gate, or drag between two places. Use Boardwalk to cross water.'),
      step('building', 'fountain', 'Build a plaza', 'Use Workshop to style a shop or the entrance. Choose Plazas to lay out paths, gardens, seats and shops together. Save the design as a blueprint.'),
      step('path', 'boardwalk', 'Run transport', 'Choose Transport, pick a monorail or gondola and place at least two stations. Connect one to the gate. For a transfer, place a stop of another line beside it. Select a line to ride it or build a station plaza.'),
      step('path', 'paw_stones', 'Check the journey', 'In Transport, press M or use Network map to draw from above. Choose Plan trip on a line and tap a destination to see walks, transfers and rides. Select a step to inspect it.'),
      step('species', 'lemur', 'Build by a station', 'Use the paw beside a stop to design a habitat. Give it a viewing path. Choose Find sites to compare walks and prices, then build and adopt the animals.'),
      step('building', 'gift_shop', 'Save a starting park', 'In Custom and Freeform games, Options → Make a scenario copies your current layout, with your choice of animals and staff. Find the new plan under Custom zoo → My designs.'),
      step('species', 'dolphin', 'Build a tank', 'Use aquarium glass all the way around. Put a water filter beside it and hire a marine biologist.'),
      step('building', 'whale_watch', 'Plan a wildlife stop', 'Set the telescopes facing whales or turn a Predator hide toward a hunter. Connect the door to a path. Watch the sightings counter to find a clear view.'),
      step('prop', 'rainbow_gum', 'Plant an island', 'Under Terrain, choose a surface, then Mix landscape and Emerald canopy. Select Plant mix to add matching trees. Try Coral windows under Foliage and Aquarium lighting in the tank panel.'),
      step('building', 'gazebo', 'Use blueprints', 'Press Copy and drag a box around any part of your zoo to build it again. Under Blueprints there are examples to start from.'),
      step('building', 'carousel', 'Pick your colors', 'Open Colors under Buildings. Dress the whole zoo at once, or paint a single building or fence.'),
      step('building', 'gift_shop', 'Collect stamps', 'Pick a guest and open Passport. Guests earn an explorer badge at three different stops. Look for missing stamps to plan your next attraction.'),
      step('building', 'ferris_wheel', 'Watch the day pass', 'Press the sun key by the map to pick a light. Choose Passing day and it changes by itself while you play, from a misty morning to an evening of glowing lamps. This only changes how your zoo looks.'),
      step('building', 'photo_booth', 'Make a postcard', 'Frame your favorite view and choose Make a postcard in Options or in a guest’s passport. You can save the picture on your device.'))),
      app.touch() || matchMedia('(pointer: coarse)').matches ? h('div', { class: 'keys' }, h('h3', null, 'Handy controls'), k('Drag', 'Move around, or draw with the tool in hand'), k('Two\u00a0fingers', 'Move and zoom, any time'), k('Tap', 'Look at something')) :
      h('div', { class: 'keys' }, h('h3', null, 'Handy controls'), k('Drag', 'Move around'), k('Wheel', 'Zoom in and out'), k('Q E', 'Turn the view'), k('Space', 'Pause'), k('1 2 3', 'Speed'), k('Right-click', 'Put the tool away'), k('Double-click', 'Pick up an animal or a person'), k('Space Drag', 'Move around with a tool in hand'), k('Arrows Enter', 'Move the tool, and use it'), k('R', 'Turn what is in hand, or bend a curved path'), k('F', 'Flip a blueprint, or shuffle a habitat'), k('Alt Click', 'Pick up another like it, or its paint'),
        k('/', 'Search the catalog'), k('Home End', 'First or last catalog item'), k('Enter Space', 'Select a catalog item'), k('Enter', 'On the selected item, move to the map'),
        k('X', 'Clear things away'), k('C', 'Copy part of the zoo'), k('K', 'Change the light, or end a passing day'), k('G V', 'Grid, cutaway view'), k('M O', 'Map, colored views'), k('P', 'Make a postcard'), k('Esc', 'Close or cancel'),
        ...commandHelp(tabName).map(([keys, text]) => k(keys, text)))], { cls: 'wide helped' });
  }

  /* ---- the end of a scenario ---- */
  outcome(won: boolean, toTitle: (next?: ScenarioDef) => void) {
    const app = this.app, sim = app.sim(), s = sim.state, c = sim.scenario, took = api.calendar(sim).monthsElapsed, next = won && !c.design ? nextUp(app.game.medals(), c.id) : undefined, late = !won && c.deadlineMonths != null && took >= c.deadlineMonths, met = s.goalsDone.filter(Boolean).length;
    const photo = won ? app.game.view.snapshot() : '', line = (n: string, w: string) => h('div', { class: 'big-n' }, h('strong', null, n), h('span', null, w));
    const leave = (to?: ScenarioDef) => { close(); toTitle(to); }, on = () => { app.run({ type: 'continue' }, 'open'); close(); };
    const cheer = () => [h('div', { class: 'party', 'aria-hidden': 'true' }, Array.from({ length: 26 }, () => h('i'))), photo && h('figure', { class: 'photo' }, h('img', { src: photo, alt: '' }), h('figcaption', null, `${s.zooName}, ${monthYear(s.startMonth, s.startYear, took)}`), h('span', { class: 'rosette' }, icon('star'))),
      h('p', { class: 'lead cheer' }, `You finished ${c.name} in ${months(monthsPlayed(sim))}. ${c.design?'You reached every goal in your custom zoo.':next ? 'Your guests are cheering!' : 'That was the last one. You are a true zoo director!'}`)];
    const pity = () => [h('figure', { class: 'big-shot gray' }, shotFor(c)), h('p', { class: 'lead' }, late ? `Time is up, and ${met ? `${plural(c.goals.length - met, 'goal')} ${c.goals.length - met === 1 ? 'is' : 'are'} still not done` : 'the goals are not done yet'}. It was a good try!` : 'The zoo has run out of money, and the bank will not lend any more.'),
      h('ul', { class: 'brief-goals' }, c.goals.map((g, i) => h('li', { class: s.goalsDone[i] ? 'met' : '' }, icon(s.goalsDone[i] ? 'check' : 'flag'), h('span', null, g.label))))];
    const close = this.show(won ? 'You did it!' : late ? 'Out of time' : 'Out of money', () => [won ? cheer() : pity(),
      h('div', { class: 'bigs-n' }, line(num(s.counters.guestsTotal), 'guests'), line(num(s.rating), 'zoo rating'), line(num(s.animals.length), 'animals'), line(s.freeBuild?'Unlimited':money(s.money), 'cash')),
      next ? h('button', { class: 'next-up', onclick: () => leave(next) }, shotOf(next.id), h('span', null, h('small', null, 'Next scenario'), h('b', null, next.name), paws(next.difficulty)), icon('play')) : null,
      won ? null : h('p', { class: 'dim' }, 'You can keep playing this zoo, but the scenario will not count.'),
      h('div', { class: 'btns end' }, btn('Main menu', () => leave()), btn('Keep playing', on, { kind: won && !next ? 'main' : 'plain' }), c.design ? btn('Edit and replay',()=>s.openingPlan?this.replay():leave(c),{kind:won?'plain':'main',icon:'brush'}) : !won && btn('Try again', () => leave(SCENARIOS.find(x => x.id === c.id)), { kind: 'main' }))], { cls: `outcome ${won ? 'won' : 'lost'}`, locked: true });
  }
}
