// What the parts of the interface know about each other.
import type { Sim, Ref, Command, Outcome, OverlayId, PropId, BuildingId, SpeciesId, View } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import type { Game, Sfx, SoundOptions } from '../core/game.ts';
import type { Daylight } from './daylight.ts';
import type { Prefs } from './prefs.ts';
import type { Tools } from './tools.ts';
import type { Watch } from './problems.ts';
import type { SheetId } from './sheet-memory.ts';

/** The four big buttons. */
export type PanelId = 'build' | 'adopt' | 'buildings' | 'staff';
/** Every tab behind them, and the one thing that has none: clearing. 'animals' is the Land tab. */
export type Category = 'barriers' | 'paths' | 'plants' | 'rocks' | 'ground' | 'height' | 'animals' | 'ocean' | 'dinos' | 'shelters' | 'toys' | 'buildings' | 'food' | 'scenery' | 'places' | 'colors' | 'staff' | 'clear' | 'blueprints';
/** What else opens beside the buttons: the lists of the bottom bar, the goals, the messages and the problems. */
export type ListId = 'goals' | 'messages' | 'problems' | 'animals' | 'guests' | 'exhibits' | 'staff';
/** The big pages in the middle: zoo status, research, and the facts about one animal. */
export type BookTab = 'zoo' | 'research' | 'species';
export type Tone = 'good' | 'bad' | 'info';
export type PortraitKind = Parameters<View['portrait']>[0];
export interface Question { title: string; body: string; yes: string; no?: string; danger?: boolean }
/** The animals the player is working for, so that the catalog can say what they like. */
export interface Client { species: SpeciesId[]; exhibit: number }

export interface HabitatTarget { name:string; nextTo?:number; preview(print:Blueprint,adopt:boolean):void }
export interface App {
  fieldStars:import('./field-stars.ts').FieldStars;
  game: Game; root: HTMLElement; prefs: Prefs; daylight: Daylight; tools: Tools; watch: Watch;
  /** The running zoo. Only in-play panels call this. */
  sim(): Sim;
  playing(): boolean;
  sfx(s:Sfx,opts?:SoundOptions):void;
  /** One line above the bottom bar. With `go`, clicking it does something. */
  toast(text: string, tone?: Tone, go?: () => void, ms?: number): void;
  ask(q: Question): Promise<boolean>;
  nameAnimals(ids: readonly number[]): void;
  chooseGroup(species:SpeciesId):void;
  study(species:SpeciesId,options?:import('./animal-study.ts').StudyOptions):void;
  plantMix(id: PropId): void;
  pathGardens():void;
  transport(id?: number): void;
  livePark(): void;
  plaza(station?: number): void;
  districts(seed?: import('./districts.ts').DistrictSeed):void;
  habitat(species?:SpeciesId,target?:HabitatTarget,findSpace?:boolean|'walk'):void;
  neighbor(exhibit:number,findSpace?:boolean):void;
  arrivals(exhibit:number,otherExhibits?:number[],review?:boolean):void;
  editTerrain(exhibit:number):void;
  /** With `back`, shutting it leads back to the sheet it was opened from. */
  resizeExhibit(exhibit:number,back?:boolean):void;
  plantExhibit(exhibit:number):void;
  editPlants(exhibit:number,kind?:PropId,saved?:()=>void):void;
  passage(exhibit:number,align?:number):void;
  canopy(exhibit:number):void;
  openWalks():void;
  enterGallery(id?:number):void;
  tourPassage(model:import('../sim/gallery-tour.ts').PassageTour,direct?:boolean):void;
  furnish(exhibit:number,building?:number):void;
  editFence(exhibit:number):void;
  viewingPath(exhibit:number):void;
  walkAsGuest(stops:import('../sim/guest-walk.ts').WalkStop[],order?:import('../sim/guest-walk.ts').WalkOrder,onStop?:(id:number)=>boolean,startIndex?:number):boolean;
  planTrail(ids:number[]):void;
  editCourse(building:number):void;
  editShow(building:number):void;
  /** The big sheets. Opened for something in particular they start there, and otherwise with the filters they were last used with. */
  manageCare(exhibit?:number):void;
  manageAnimals(need?:import('../sim/herd-plan.ts').NeedId,exhibit?:number,tab?:import('./herd-manager.ts').HerdTab):void;
  manageGuests(page?:import('./guest-manager.ts').GuestPage,need?:import('../core/types.ts').GuestNeed,exhibit?:number):void;
  /** The big sheet the player left to look at something, if the way back is still on offer. */
  left(): SheetId | null; setLeft(id: SheetId | null): void;
  /** Open it again, as it was. */
  comeBack(): void;
  rehearse(model:import('../sim/rehearsal.ts').Rehearsal):void;
  feedingSpot(exhibit:number,back?:boolean):void;
  testExhibit(trial:import('../sim/exhibit-trial.ts').ExhibitTrial,light:import('../core/types.ts').ModelLight,pin:(tile:number)=>void):void;
  opening():void;
  workshop(id?: BuildingId, edit?: number): void;
  /** The sheets of the blueprint library: name and keep one, hand it on, or read one from a code or a file. */
  blueprint(what: 'keep' | 'share' | 'open' | 'drop'): void;
  /** A picture of a whole design. */
  design(print: Blueprint, cls?: string): HTMLElement;
  /** Apply a command, make the right noise, and say why if it is refused. */
  run(cmd: Command, sfx?: Sfx): Outcome;
  selected(): Ref | null; select(ref: Ref | null, tab?: string): void;
  /** Select and bring into view. */
  show(ref: Ref, span?: number, tab?: string): void;
  go(x: number, y: number, span?: number): void;
  closeUp(id: number): void;
  spotlight(id?:number,route?:import('./camera-routes.ts').WildlifeRoute,notes?:boolean):void;
  follow(ref: Ref | null): void; following(): Ref | null;
  /** Open a big page. `arg` picks a part of it: a tab of the zoo status, a species, a research node, or 'digs' under research. With `back`, shutting the page returns to the tab of the catalog it was opened from. */
  book(tab: BookTab | null, arg?: string, back?: boolean): void; bookOpen(): BookTab | null;
  /** The tab of the zoo status that is showing, if that page is open. */
  bookPage(): string | null;
  /** Open a tab of the catalog, with an item in hand if one is named. `liked` shows only what the animals of `client` like. 'w:' and the id of an award in place of an item lists the animals still wanted for it. */
  dock(cat: Category | null, item?: string, liked?: boolean): void; dockOpen(): Category | null;
  /** Open one of the lists, on one of its filters. */
  list(id: ListId | null, filter?: string): void; listOpen(): ListId | null;
  /** The animals of the exhibit under the pointer or of the thing that is selected. */
  client(): Client | null;
  /** A fence has just been closed: say so, and offer to name it. */
  closed(exhibit: number): void;
  /** The box that asks for that name is open. */
  naming(): boolean;
  /** Slide the picture, and step back if need be, until this box of tiles lies clear of the panels. `beside` leaves room for the catalog too. */
  fit(tiles: { x: number; y: number; w: number; h: number }, beside?: boolean): void;
  overlay(): OverlayId; setOverlay(o: OverlayId): void;
  portrait(kind: PortraitKind, id: string, cls?: string): HTMLElement;
  fieldTrip(building: number): void;
  menu(): void; postcard(animal?: number): void; saveDialog(mode: 'save' | 'load'): void; settings(): void; help(): void;
  prefsChanged(): void;
  touch(): boolean;
}
