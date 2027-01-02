import type { PlantForm } from './plant-forms.ts';
// The contract. Every module builds against this file. Change it only by adding.
import type { SpeciesId, TerrainId, PathId, BarrierId, PropId, BuildingId, PlaceId } from '../content/ids.ts';
import type { Area, Blueprint, PrintPart } from './blueprint.ts';
export type { SpeciesId, TerrainId, PathId, BarrierId, PropId, BuildingId, PlaceId };

/* ------------------------------------------------------------------ time and space
 * Tile (x,y): integers, x east 0..w-1, y south 0..h-1. Tile centre is (x+.5, y+.5). One tile is about 4 m.
 * Agents use float tile coordinates. three.js world space: X = x, Z = y, Y = up.
 * Ground height lives on vertices, integer levels 0..16, LEVEL_H world units each.
 * Heading: radians, 0 = facing +x (east), PI/2 = facing +y (south). */
export const MAX_GUEST_LIMIT=20000;
export const MAX_SIDE = 256;         // up to 65,536 tile addresses
export const LEVEL_H = 0.5;
export const WATER_DROP = 0.1;       // pond surface below the bank, in tiles
export const TICKS_PER_SEC = 10;      // at 1x speed
export const TICKS_PER_DAY = 20;      // 2 s per day at 1x
export const DAYS_PER_MONTH = 30;     // every month has 30 days. A year at 1x is 12 minutes
export const TICKS_PER_MONTH = TICKS_PER_DAY * DAYS_PER_MONTH; // 600
export const START_YEAR = 1;           // the calendar reads "March, Year 1"
export const DOLLARS = 10;            // the sim counts in tens of dollars. Show money only through src/core/money.ts
export const TANK_DEPTH = 2.2;        // default water column height in a glass tank, world units

/** Rotation in quarter turns clockwise seen from above. 0 = front faces south (+y), 1 = west, 2 = north, 3 = east. */
export type Rot = 0 | 1 | 2 | 3;

export interface World {
  w: number; h: number;
  heights: Uint8Array;        // (w+1)*(h+1) vertex levels
  terrain: Uint8Array;        // w*h index into TERRAIN_IDS
  path: Uint8Array;           // w*h 0 = none, else index+1 into PATH_IDS
  barrier: Uint8Array;        // edgeCount(w,h), 0 = none, else index+1 into BARRIER_IDS (see grid.ts for edge ids)
  barrierCond: Uint8Array;    // edgeCount, 0..100 condition
  litter: Uint8Array;         // w*h 0..255
  owned: Uint8Array;          // w*h 1 = buildable zoo land
  edging?: Uint8Array;        // w*h what runs along the sides of a path, 0 = none, else index+1 into EDGING_IDS. Only to look at, and only there once something has been laid
}

/* ------------------------------------------------------------------ content definitions */
export type Biome = 'savanna' | 'rainforest' | 'temperate' | 'prairie' | 'boreal' | 'alpine' | 'desert' | 'wetland' | 'polar' | 'coast' | 'reef' | 'mesozoic' | 'garden';
export type Track = 'husbandry' | 'design' | 'hospitality' | 'marine' | 'deeptime';
export interface Unlockable { research?: string }   // research node id that unlocks it. Absent = available from the start

export interface TerrainDef { id: TerrainId; name: string; cost: number; color: string; colorB: string; water?: 'fresh' | 'salt'; biomes: Biome[] }
export type EdgingId = 'stone' | 'timber' | 'flowers' | 'hedge' | 'rope' | 'lanterns' | 'flags' | 'lacquer';
export interface EdgingDef { id: EdgingId; name: string; cost: number; hint: string }
export interface PathDef extends Unlockable { id: PathId; name: string; cost: number; color: string; speed: number; appeal: number }

export interface BarrierDef extends Unlockable {
  id: BarrierId; name: string; blurb: string; cost: number;  // per edge
  height: number;        // metres. Animals with species.jump > height can clear it
  strength: number;      // 0..100. Animals with species.force > strength * condition/100 can break it
  climbable: boolean;    // species.climbs animals escape over climbable barriers under 4 m
  view: number;          // 0..1 how well guests see through it
  expose: number;        // 0..1 how much of the guests' presence reaches the animal (moat low, glass medium, rail high)
  decay: number;         // condition lost per month
  tank?: boolean;        // holds water: an enclosure made only of tank barriers is a tank
  sunken?: boolean;      // drawn below ground (moat)
}

export interface PropDef extends Unlockable {
  id: PropId; name: string; cost: number;
  kind: 'tree' | 'shrub' | 'grass' | 'aquatic' | 'rock' | 'garden';
  biomes: Biome[];       // which biomes it suits
  size: 1 | 2;           // 1 = quarter tile, 2 = whole tile
  cover: number;         // 0..1 how much it hides an animal standing on that tile
  shade: number;         // 0..1
  height: number;        // world units, for rendering and sightlines. Over 1.0 blocks sight partly
  appeal: number;        // guest scenery value
  flexible?: boolean;    // marine plants that bend around swimmers
  salinity?: 'fresh' | 'salt'; // submerged aquarium plants default to marine water
  needs?: 'land' | 'bank' | 'water' | 'tank' | 'any' | 'tidal'; // default land. Tidal plants grow in salt ponds and marine tanks.
  relic?: boolean;       // here before the zoo was: never for sale, free to clear, may stay as scenery. Listed in RELIC_IDS, not PROP_IDS
}

export type BuildingRole = 'entrance' | 'house' | 'show' | 'food' | 'drink' | 'restroom' | 'firstaid' | 'shop' | 'ride' | 'teach' | 'view' | 'rest' | 'bin' | 'light' | 'decor' | 'staff' | 'vet' | 'research' | 'paleo' | 'filter' | 'shelter' | 'enrich';
export interface BuildingDef extends Unlockable {
  id: BuildingId; name: string; blurb: string; role: BuildingRole; cost: number; upkeep: number; // upkeep per month
  w: number; d: number;           // footprint in tiles at rot 0 (w along x, d along y). Furniture is 1x1
  height: number;                 // world units
  place: 'grounds' | 'exhibit' | 'tank';  // where it may stand. 'exhibit' = inside any enclosure (or before one is closed), 'tank' = inside a tank
  onPath?: boolean;               // furniture that sits on a path tile without blocking it (bench, bin, lamp, drinking fountain)
  needsPath?: boolean;            // front (entrance side) must touch a path to work
  capacity?: number;              // guests served at once, or animals sheltered (in space units)
  dining?: 'table' | 'takeout' | 'restaurant';   // seats for food bought elsewhere, takeaway meal, or on-site seating
  serveTicks?: number;            // time a guest group spends
  price?: number;                 // default price per guest
  margin?: number;                // share of price that is profit, 0..1
  relief?: Partial<Record<'hunger' | 'thirst' | 'bladder' | 'energy' | 'mood' | 'learning', number>>; // points restored per use
  appeal: number;                 // scenery value
  radius?: number;                // effect radius in tiles (bins, lamps, viewing blind, info booth)
  enrich?: number;                // enrichment points for animals that like it
  likes?: SpeciesId[] | 'all';    // which species benefit (shelter or enrichment)
  shelter?: 'open' | 'den' | 'heated' | 'nest' | 'great' | 'reef'; // shelter kind
  opening?: number;               // largest adult size that can enter
  cover?: number;                 // 0..1 hiding value on its tiles
}

export type Diet = 'grazer' | 'browser' | 'omnivore' | 'carnivore' | 'piscivore' | 'insectivore' | 'filter';
export type Status = 'LC' | 'NT' | 'VU' | 'EN' | 'CR' | 'EW' | 'EX' | 'DD' | 'NE' | 'MYTH';  // MYTH is reserved for the game's fictional collection.
export interface SpeciesDef extends Unlockable {
  id: SpeciesId; name: string; plural: string; latin: string;
  group: 'land' | 'marine' | 'prehistoric' | 'cryptid';
  cat?: true;                           // of the cat family, big or small, living or extinct: what Big Cat Country keeps
  biome: Biome; range: string;          // plain-English native range
  status: Status; diet: Diet;
  fact: string;                         // one checked, surprising sentence
  designNote: string;                   // one sentence of husbandry or exhibit advice a player can act on
  cost: number;                         // purchase price
  release: number;                      // conservation value when offspring are transferred to a breeding programme
  popularity: number;                   // 0..100 guest draw
  babyAppeal: number;                   // multiplier for young, 1..2.5
  lifespan: number;                     // years in game time (compressed, 6..40)
  maturity: number;                     // years to adulthood (compressed, 0.5..5)
  gestation: number;                    // months (compressed, 1..8)
  litter: [number, number];
  breed: number;                        // 0..1 monthly conception chance for a content pair with no crowding
  size: number;                         // body length in tiles, 0.15..3.5
  space: number;                        // tiles wanted for the first animal
  spaceEach: number;                    // extra tiles per further animal
  groupMin: number; groupMax: number;   // social group
  terrain: Partial<Record<TerrainId, number>>; // ideal mix, sums to 1
  foliage: number;                      // ideal cover per tile 0..1 (average PropDef.cover over exhibit)
  rocks: number;                        // ideal rocks per 10 tiles
  relief: number;                       // ideal elevation range in levels, 0..4
  shelter: ('open' | 'den' | 'heated' | 'nest' | 'great' | 'reef')[]; // acceptable shelter kinds. Empty = none needed
  coldHardy: boolean; heatHardy: boolean;   // false + bad season = needs shelter 'heated' or shade
  water: 'none' | 'drink' | 'swim' | 'aquatic';  // aquatic = lives in a tank
  salinity?: 'fresh' | 'salt';
  flight: number;                       // flight distance in tiles: visitors closer than this stress an animal without cover
  force: number; jump: number; climbs: boolean;  // versus barriers. jump in metres
  danger: number;                       // 0..3 to guests if it gets out
  prey: SpeciesId[] ;                   // species it would hunt if housed together
  mixes: SpeciesId[];                   // species it lives happily alongside
  foodCost: number;                     // per animal per month
  speed: number;                        // tiles per second at a walk, 0.2..1.2. Run is 3x
}

export interface ResearchNode { id: string; name: string; track: Track; tier: 1 | 2 | 3 | 4; cost: number; needs: string[]; blurb: string }

export interface DigSite { id: string; name: string; place: string; age: string; note: string; cost: number; months: number; yields: Partial<Record<SpeciesId, number>>; research?: string } // yields: average DNA/skeleton completeness points per expedition

export type GoalKind = 'served_exhibits' | 'lines' | 'loops' | 'decorated_paths' | 'planted_paths' | 'trail_passports' | 'raised_crossings' | 'glass_crossings' | 'transport_rides' | 'whale_sightings' | 'predator_sightings' | 'glider_rides' | 'ranger_pins' | 'attendance' | 'stations' | 'facilities' | 'exhibits' | 'guests_month' | 'rating' | 'species_count' | 'mixed_exhibits' | 'endangered_species' | 'have_species' | 'animal_happiness' | 'guest_happiness' | 'money' | 'births' | 'exhibit_quality' | 'conservation' | 'no_loan' | 'composure' | 'education';
export interface Goal { kind: GoalKind; target: number; species?: SpeciesId; count?: number; label: string }
export interface ScenarioDef {
  design?: import('../content/zoo-design.ts').ZooDesign;
  id: string; name: string; place: string; brief: string; lesson: string; difficulty: 1 | 2 | 3 | 4 | 5;
  size: [number, number]; seed: number; climate: 'temperate' | 'continental' | 'arid' | 'tropical' | 'coastal';
  money: number; loan: number; startMonth: number; startYear: number; deadlineMonths: number | null; // null = no deadline
  goals: Goal[]; research: string[];     // nodes already done
  only?: SpeciesId[];                    // species allowed (absent = all)
  noBarriers?: BarrierId[];              // barriers banned in this scenario
  needs?: string[];                      // scenario ids to finish first
  view?: { x: number; y: number; span: number; centered?: boolean };   // where the camera opens. Absent = at the gate
  /** Lays out the starting zoo by issuing ordinary commands (cost-free) on a fresh sim. */
  setup?: (z: SetupKit) => void;
}
/** Handed to ScenarioDef.setup. All coordinates are tiles. Everything is free and ignores research. */
export interface SetupKit {
  sim: Sim; w: number; h: number; entrance: { x: number; y: number };
  terrain(x: number, y: number, w: number, h: number, t: TerrainId): void;
  blob(cx: number, cy: number, r: number, t: TerrainId): void;       // wobbly circle
  hill(cx: number, cy: number, r: number, level: number): void;
  path(x0: number, y0: number, x1: number, y1: number, p?: PathId, width?: number): void; // axis-aligned run
  fence(x: number, y: number, w: number, h: number, b: BarrierId): void; // rectangle perimeter
  prop(p: PropId, x: number, y: number, rot?: Rot): void;   // with rot: squared up at full size, so walls and track join. 0 = along x
  row(p: PropId, x0: number, y0: number, x1: number, y1: number, keep?: number): void;   // one to a tile in a straight line, end to end. keep: share left standing, default 1
  scatter(x: number, y: number, w: number, h: number, p: PropId[], perTile: number, where?: (x: number, y: number) => boolean): void;
  building(b: BuildingId, x: number, y: number, rot?: Rot): void;
  animals(s: SpeciesId, x: number, y: number, males: number, females: number, young?: number): void;   // young: this many of theirs, not grown yet
  staff(role: StaffRole, x: number, y: number): void;
  guests(parties: number, x: number, y: number, w: number, h: number): void;   // people who are strolling about in there already when the game opens
  clear(x: number, y: number, w: number, h: number): void;           // take out whatever grows or stands there
  mold(x: number, y: number, w: number, h: number, level: (x: number, y: number, now: number) => number): void;   // set the height of every corner. Water, buildings and anything steeper than a slope can be stay out of it
  paint(x: number, y: number, w: number, h: number, t: (x: number, y: number, level: number) => TerrainId | null): void;   // ground tile by tile, given the height of its middle
  line(points: [number, number][], width: number, t: TerrainId): void;   // a stream or a bank of sand from point to point
  next(x: number, y: number, w: number, h: number): void;            // the neighbor's land: in the picture, not in the deed
  wear(x: number, y: number, w: number, h: number, fences: number, litter: number): void;   // years without a broom: condition left in the fences 0..100, and trash on the paths 0..255
}

/* ------------------------------------------------------------------ live state (plain data, saved) */
export interface Prop { wild?: true; form?:PlantForm; id: number; def: PropId; x: number; y: number; rot: number; scale: number } // x,y floats: centre
/** A fitted exterior from the building workshop. Purely visual. A blank
 * sign uses the facility's own name, or the zoo name on the front gate. */
export interface Facade {
  roof: 'gable' | 'thatch' | 'terrace' | 'pagoda' | 'vault' | 'hip';
  walls: 'boards' | 'brick' | 'stucco' | 'stone' | 'logs' | 'bamboo' | 'cedar';
  shade: 'bare' | 'stripes' | 'porch' | 'vine' | 'scallop';
  top: 'bare' | 'flags' | 'clock' | 'cupola' | 'chimney' | 'paw';
  flowers: boolean; lights: boolean; sign: string;
}
export interface Building {
  id: number; def: BuildingId; x: number; y: number; rot: Rot;   // x,y = min corner tile of the rotated footprint
  lines?:{wait:number;count:number;left:number;full:number;price:number};
  linesLast?:Building['lines'];
  price: number; open: boolean; condition: number;               // 0..100
  gallery?: { species: SpeciesId; name: string; tick: number; favorite: boolean }[];
  pins?: number; // junior ranger pins earned at this club
  watch?: { visitors: number; species: SpeciesId; tick: number; display: boolean }; // last sighting and lifetime observer count
  sticks?:number; // branches woven into a lodge by its residents
  inGuide?:true; // publish the schedule so parties can plan a longer walk
  eventDelay?:number; // chosen delay after opening or building a copy
  feeding?: {
    days: 7 | 14 | 30; next: number; until: number; exhibit: number; tile: number;
    animal: number; guide: number; sessions: number; last: number; watched: number;
    deck?:import('./browse-deck.ts').BrowseDeck;
  };
  program?: import('./marine.ts').MarineProgram;  // absent = traditional stadium show
  show?: import('./marine.ts').ShowRun;
  queue: number; used: number; income: number; incomeLast: number; litterLoad: number; // litterLoad: fill of a bin 0..100
  course?: import('./lure.ts').Course;             // offset of the chosen starting tile for a chase lure
  facade?: Facade;                                 // absent = the original model
  paint?: Coat;                                    // absent = the zoo's colors
  award?: string;                                  // the award a trophy stands for. Absent = a blank plaque (src/sim/trophies.ts)
  words?: string;                                  // what the player had written on a sign. Absent = it finds its own (src/sim/signs.ts)
}
/** Cans of paint and ready-made zoo colors: src/content/paints.ts. */
export type PaintId = 'poppy' | 'brick' | 'tangerine' | 'sunflower' | 'cream' | 'leaf' | 'pine' | 'mint' | 'teal' | 'sky' | 'ocean' | 'navy' | 'grape' | 'lilac' | 'rose' | 'cocoa' | 'storm' | 'snow' | 'fir' | 'honey';
export type SchemeId = 'safari' | 'jungle' | 'harbor' | 'fair' | 'candy' | 'autumn' | 'royal' | 'frost' | 'blossom';
/** Main and accent. null follows the zoo's colors, 'own' is how the building came. */
export type Coat = [main: PaintId | 'own' | null, accent: PaintId | 'own' | null];
/** A ready-made scheme, or the player's own main and accent. */
export type ZooColors = SchemeId | [main: PaintId, accent: PaintId];

/** A remark stays attached to what was actually seen, even after the party leaves. */
export interface GuestComment {
  tick: number; guest: number; animal: number; exhibit: number;
  name: string; text: string; tone: -1 | 0 | 1;
}
/** Counts are a request for a future adoption. They do not name,
 * create, or reserve any of the animals already living in the park. */
export interface AnimalGroup {females:number;males:number;youngFemales:number;youngMales:number}
export type GroupPlans=Partial<Record<SpeciesId,AnimalGroup>>;

/** The size a herd is to keep. Extras are only sent to other zoos where the player said so, and otherwise listed. */
export interface StandingPlan { keep: number; extra: 'send' | 'ask' }
export interface Exhibit {
  fieldNote?: { tick:number; author:string; animal:number; species:SpeciesId; name:string; act:AnimalAct };
  comments?: GuestComment[];
  id: number; name: string; tiles: number[];       // tile indices
  gate: number;                                    // edge id of the service gate, -1 if none
  gateManual: boolean;
  tankDepth?:import('./tank-depth.ts').TankDepth;
  tankLight?:import('./tank-light.ts').TankLight;
  tank: boolean; salinity: 'fresh' | 'salt'; waterQuality: number; // 0..100, tanks and ponds
  food: number;                                    // meals on hand, 0..
  feedingSpot?: number;                            // preferred tile, even if temporarily blocked
  foodAt: number;                                  // tile index where keepers leave food
  dirt: number;                                    // 0..100
  donations: number; donationsLast: number; viewers: number; viewersLast: number;
  gallery?:import('./gallery.ts').Gallery;
  aviary?:import('./aviary.ts').Aviary;
  viewPlan?:import('./visiting.ts').ViewPlan;
  watchingLast?:import('./visiting.ts').ViewingRecord;
  watching?:import('./visiting.ts').ViewingRecord; // completed visits and crowding this month
  quality: number;                                 // 0..100 averaged suitability of residents, or of nothing = 0
  stars?: number;                                  // 0..5 in halves: how popular it is with guests
  built?: number; spent?: number; spentLast?: number;   // tick it was closed. What it cost this month and last (feed, plants, repairs, toys)
  standing?: Partial<Record<SpeciesId, StandingPlan>>;   // how many of each to keep here. A kind that is not in it has no size set
  groups?:GroupPlans;                             // explicit counts take precedence over the family preset
  family?: true;                                  // include a dependent young in eligible groups
  community?: SpeciesId[];                         // optional plan for two or three compatible groups, separate from live residents
  intended?: SpeciesId;                            // whom the player means to keep here. Says something only while nobody lives here
  stain?: PaintId;                                 // what its fence is painted in. Absent = as it was built
}

export type AnimalAct = 'fly' | 'perch' | 'idle' | 'walk' | 'run' | 'eat' | 'drink' | 'fish' | 'sleep' | 'hide' | 'pace' | 'swim' | 'play' | 'social' | 'sit' | 'enrich' | 'court' | 'show' | 'roar' | 'roll' | 'groom' | 'rear' | 'climb' | 'swing';
export interface Animal {
  breedWith?: number;                             // absent = automatic, 0 = paused, otherwise an exclusive partner
  colors?: import('./animal-colors.ts').ColorGenes;  // inherited coat or plumage
  named?: boolean;                               // player chose this name
  comments?: GuestComment[];
  offeredUntil?: number;
  ateAt?: number; sleptAt?: number;
  id: number; species: SpeciesId; name: string; sex: 'm' | 'f';
  born: number;                                    // tick of birth
  sire: number; dam: number;                       // 0 = unknown parent
  adoptedYoung?: true;                            // arrived with a parent, born elsewhere
  inbreeding: number;                              // 0..0.5 coefficient
  bold: number;                                    // 0..1 temperament. Bold animals tolerate closer guests
  habit: number;                                   // 0..1 habituation, grows slowly with calm exposure
  exhibit: number;                                 // exhibit id, 0 = loose or homeless
  x: number; y: number; z: number;                 // z = height above ground (swimming depth offset in tanks: 0 floor .. TANK_DEPTH surface)
  px: number; py: number; pz: number;              // last tick, for interpolation
  heading: number;
  flight?: { x: number; y: number; z: number; start: number; tree: number; circle?:number; hover?:true }; // takeoff, tick and destination tree (zero for ground)
  act: AnimalAct; actUntil: number;                // tick
  tx: number; ty: number; tz: number;              // current movement target
  hunger: number; energy: number; composure: number; social: number; stimulation: number; health: number; // 0..100, 100 is good
  happiness: number;                               // 0..100 smoothed
  suitability: number;                             // 0..100
  exposure: number;                                // current visitor pressure 0..100, for the overlay and the inspector
  sick: string | null; pregnant: number;           // tick due, 0 = not
  sireOfYoung: number;
  mateColors?: import('./animal-colors.ts').ColorGenes; // inherited even if the mate leaves before delivery
  damOfYoung?: number;                            // the mother when the father broods the eggs
  escaped: boolean; sedated: number;               // tick until
  welfareLog: number[];                            // last 24 monthly happiness averages
}

export type GuestKind = 'adult' | 'child' | 'senior';
export interface GuestMember { kind: GuestKind; look: number }  // look: seed for colours
/** A stop stands on a path tile. A line runs both ways, calling at each
 * stop in order and turning at the ends. The timetable comes from the game clock. */
export type TransportKind = 'monorail' | 'gondola';
export type StationRoof = 'pavilion' | 'lodge' | 'canopy' | 'market';
export type Frequency = 'quiet' | 'frequent';
/** Optional bend on the track from this platform to the following one. */
export interface Stop { tile: number; name: string; bend?:number }
export interface LinePlan { kind: TransportKind; name: string; color: PaintId; stops: Stop[]; open: boolean; loop?: boolean; roof?: StationRoof; frequency?: Frequency }
export interface TransitLine extends LinePlan { id: number; started: number; riders: number }
export interface Journey { line: number; from: number; to: number; car: number; since: number; arrive: number }
export interface GuestGroup {
  trail?:import('./trails.ts').TrailCard;
  journey?: Journey;                                  // car -1 while waiting on the platform
  comments?: GuestComment[];
  id: number; name: string; members: GuestMember[];
  x: number; y: number; px: number; py: number; heading: number;
  state: 'arrive' | 'walk' | 'view' | 'use' | 'rest' | 'wander' | 'flee' | 'leave';
  until: number;                                   // tick the current state ends
  goal: { type: 'exhibit' | 'building' | 'exit' | 'none'; id: number; tile: number };
  path: number[];                                  // remaining path tiles, next first
  hunger: number; thirst: number; bladder: number; energy: number; mood: number; learning: number; // 0..100, 100 is good
  money: number; spent: number;
  loves: SpeciesId[];                              // favourites
  seen: SpeciesId[]; visited: number[];            // species seen, exhibit ids visited
  thought: string; thoughtTone: -1 | 0 | 1; carry: 'none' | 'balloon' | 'food' | 'souvenir';
  arrived: number;
}

export type StaffRole = 'keeper' | 'aquarist' | 'paleontologist' | 'vet' | 'groundskeeper' | 'educator';
export interface Staff {
  patrol?: {stops:number[];reach:number;next:number};
  id: number; role: StaffRole; name: string; wage: number; hired: number; skill: number;   // skill 0..1
  x: number; y: number; px: number; py: number; heading: number;
  assigned: number[];                              // exhibit ids, empty = roams where needed
  task: { type: 'none' | 'feed' | 'clean' | 'heal' | 'repair' | 'sweep' | 'empty' | 'talk' | 'capture' | 'filter' | 'dive' | 'prepare' | 'observe' | 'patrol'; id: number; tile: number };
  state: 'idle' | 'walk' | 'work'; until: number; path: number[];
  done: number;                                    // tasks completed this month
}

export type LedgerKey = 'admissions' | 'food' | 'shops' | 'rides' | 'donations' | 'grants' | 'transfers' | 'construction' | 'animals' | 'wages' | 'feed' | 'upkeep' | 'research' | 'expeditions' | 'interest' | 'marketing' | 'land' | 'refunds' | 'loan';
export type Ledger = Partial<Record<LedgerKey, number>>;   // income positive, costs negative
export interface MonthStat { month: number; population?: number; explorerBadges?: number; money: number; guests: number; rating: number; animalHappiness: number; guestHappiness: number; composure: number; income: number; expense: number; ledger: Ledger; births: number; deaths: number }

export type GuestNeed = 'hunger' | 'thirst' | 'bladder' | 'energy';
export interface Message { need?: GuestNeed; desk?: 'herds'; id: number; tick: number; tone: 'good' | 'bad' | 'info'; text: string; at?: { x: number; y: number }; ref?: Ref }
export type Ref = { type: 'animal' | 'exhibit' | 'building' | 'guest' | 'staff'; id: number };

/** Something the post brought: an offer, or a dated request, that the player may take or leave. Never required to win. */
export interface Letter {
  id: number; kind: string; from: string; title: string; body: string;   // from: who signs it. body: two or three plain sentences
  sent: number; expires: number;                   // ticks. An unanswered letter lapses at `expires`
  yes: string; no: string; gain: string;           // the two answers, and what taking it brings and costs, in words
  state: 'open' | 'taken' | 'done' | 'failed' | 'declined' | 'lapsed';
  task?: { label: string; due: number; progress: number };   // what counts, by when (tick), and how far along 0..1. For a request, or an offer of animals that was taken and waits for a yard
  at?: { x: number; y: number }; ref?: Ref; data?: Record<string, number | string>;
}

export interface Expedition { id: number; site: string; endsAt: number; preparedBy?: string }

export interface OpeningView { x:number; y:number; span:number; rot:number }
export interface GameState {
  /** A playable custom layout can be assembled at tick zero and opened more than once. */
  planning?: true;
  openingPlan?: string;
  /** The view chosen for this custom park, also used when loading its saved game. */
  openingView?: OpeningView;
  design?: import('../content/zoo-design.ts').ZooDesign;
  version: 1; scenario: string; zooName: string; rng: number; seed: number; nextId: number;
  tick: number;                                    // since start. Calendar offset in startMonth/startYear
  startMonth: number; startYear: number; climate: ScenarioDef['climate'];
  world: World;
  props: Prop[]; buildings: Building[]; exhibits: Exhibit[]; animals: Animal[]; guests: GuestGroup[]; staff: Staff[];
  entrance: { x: number; y: number };              // path tile just inside the gate
  money: number; loan: number; loanLimit: number;
  trails?:import('./trails.ts').Trail[];
  guestSurvey?:import('../sim/guest-feedback.ts').GuestSurvey;
  workLog?:import('./work-log.ts').WorkLog;
  reliefPosts?:true;            // idle rovers spread out without restricting who can respond
  explorerMaps?:'some'|'many';  // optional suggested first stops at the front gate
  guestLimit?:number;            // people on site including parties on the way to the gate
  growth?:{ target:number; limit:number; steady:number }; // optional gate plan, separate from manual settings
  crowd?:'busy'|'packed';        // more families out on the paths at once than the usual number (admissions.ts)
  admission: number; marketing: 0 | 1 | 2 | 3;
  ledger: Ledger; history: MonthStat[];
  research: { done: string[]; active: string | null; progress: number; budget: 0 | 1 | 2 | 3; queue: string[] };
  fossils: Partial<Record<SpeciesId, number>>;     // 0..100 completeness. 100 unlocks purchase
  expeditions: Expedition[];
  rating: number;                                  // 0..100
  ratingParts: { welfare: number; variety: number; guests: number; grounds: number; mission: number }; // each 0..100
  conservation: number;                            // cumulative points
  counters: { birthsBySpecies?: Partial<Record<SpeciesId,number>>; explorerBadges?: number; rides?: number; whaleSightings?: number; predatorSightings?: number; gliderRides?: number; rangerPins?: number; trailPassports?: number; raisedCrossings?: number; glassCrossings?: number; guestsTotal: number; guestsThisMonth: number; guestsLastMonth: number; births: number; deaths: number; escapes: number; transfers: number; donations: number };
  goalsDone: boolean[]; outcome: 'playing' | 'won' | 'lost' | 'continued';
  messages: Message[];
  transport?: TransitLine[];                         // absent until a route is built
  awards?: { id: string; tick: number; size?: number }[];   // won, oldest first. Defined in src/content/awards.ts. `size`: how many a whole group had on that day
  letters?: Letter[];                              // newest last. Absent in saves from before the post came
  sandbox: boolean;                                // free play: no goals
  freeBuild: boolean;                              // money never runs out
  districts?:import('./district.ts').District[];
  colors?: ZooColors;                              // what every building wears that has no paint of its own. Absent = as they were built
}

/* ------------------------------------------------------------------ commands */
export type HabitatStyle = 'box' | 'natural' | 'reserve';
export interface HabitatCommand {
  type: 'habitat'; join?:boolean; species: SpeciesId; x: number; y: number; style: HabitatStyle; variation: number; rot?: Rot; filter?: boolean; boxWidth?: number;
}
/** A ready-made corner for guests, built in one go. x,y is the north-west tile of what it covers once turned. */
export interface PlaceCommand { type: 'place'; place: PlaceId; x: number; y: number; rot: Rot }
/** Set a blueprint down with its north-west corner at x, y, once mirrored and turned. */
export interface StampCommand { type: 'stamp'; join?:boolean; print: Blueprint; x: number; y: number; rot: Rot; flip?: boolean }
/** Pick up a part of the zoo and set it down elsewhere, in one go. */
export interface ShiftCommand { type: 'shift'; join?:boolean; from: Area; part: PrintPart; x: number; y: number; rot: Rot; flip?: boolean }
export interface MountainSpec {
  rise: number; // peak above the normal starting level
  profile: 'ridge' | 'rolling' | 'mesa';
  finish: 'alpine' | 'granite' | 'canyon' | 'keep';
}

export type Command =
  | HabitatCommand
  | PlaceCommand
  | StampCommand
  | ShiftCommand
  | { type: 'terrain'; tiles: number[]; terrain: TerrainId; soils?: TerrainId[] }
  | { type: 'sculpt'; tiles: number[]; op: 'mountain'; shape: MountainSpec }
  | { type: 'sculpt'; tiles: number[]; op: 'raise' | 'lower' | 'level' | 'smooth'; level?: number }
  | { type: 'path'; tiles: number[]; path: PathId | null; edging?: EdgingId | null; borderOnly?: boolean }   // without edging, what runs along a path already stays
  | { type: 'barrier'; edges: number[]; barrier: BarrierId | null }
  | { type:'divideExhibit'; exhibit:number; spare:number[]; barrier:BarrierId; species?:SpeciesId; adults?:number }
  /** Move a boundary in one edit. A tile in the neighbouring exhibit
   * identifies the other side even if redo has assigned a new ID. */
  | { type:'resizeExhibit'; exhibit:number; next?:number; take:number[]; give:number[]; slide?:boolean; match?:boolean }
  | { type: 'exhibitFence'; exhibit:number; edges:number[]; materials:BarrierId[] }
  | { type:'stylePlants'; exhibit:number; items:{def:PropId;x:number;y:number;form?:PlantForm;rot?:number;scale?:number}[] }
  | { type: 'prop'; garden?:true; items: { form?:PlantForm; def: PropId; x: number; y: number; rot?: number; scale?: number }[] }   // no rot or scale: nature decides
  | { type:'furnish'; exhibit:number; from?:number; def:BuildingId; x:number; y:number; rot:Rot; clear?:boolean }
  | import('./garden-walk.ts').WalkOrder
  | { type:'guestFacilities'; def:BuildingId; need:GuestNeed|'litter'; spots:{x:number;y:number;rot:Rot}[]; clear?:boolean }
  | { type: 'building'; from?: number; def: BuildingId; x: number; y: number; rot: Rot; paint?: Coat; words?: string; facade?: Facade; award?: string }   // from: move this one here, in one step
  | { type: 'transport'; plan: LinePlan; id?: number }  // create, extend or change an existing line
  | { type: 'removeLine'; id: number }
  | { type: 'renovate'; building: number; facade: Facade | null; coat: Coat | null }
  | import('./district.ts').DistrictOrder
  | { type: 'paint'; building: number; coat: Coat | null }           // free, and one step of undo, as are the three below. null: the zoo's colors
  | { type: 'zooColors'; colors: ZooColors | null }                  // null: everything as it was built
  | { type: 'stain'; exhibit: number; stain: PaintId | null }        // the whole fence of an exhibit
  | { type: 'marineProgram'; building: number; program: import('./marine.ts').MarineProgram | null }
  | { type: 'callShow'; building: number }
  | { type: 'signWords'; building: number; words: string }           // '' lets the sign find its own words again
  | { type: 'showAward'; building: number; award: string | null }    // the award on a trophy. null: a blank plaque
  | { type: 'bulldoze'; tiles: number[]; what?: 'all' | 'props' | 'buildings' | 'paths' }  // default all. Never touches animals or barriers
  | { type: 'removeBuilding'; id: number }
  | { type: 'feedingSpot'; exhibit:number; tile:number|null }
  | { type:'turnCurrent'; building:number; rot:Rot }
  | { type: 'lureCourse'; building:number; course:import('./lure.ts').Course|null }
  | { type: 'moveGate'; exhibit: number; edge: number }
  | { type: 'buyAnimal'; species: SpeciesId; sex: 'm' | 'f'; group?: boolean; family?: boolean; composition?:AnimalGroup; color?: number; x: number; y: number }
  | { type: 'adoptPlans'; exhibits: { id:number; colors?:Partial<Record<SpeciesId,number>> }[] }
  | { type: 'moveAnimal'; id: number; x: number; y: number }
  | { type: 'breeding'; id: number; partner: number | 'pause' | 'auto' }
  | { type: 'animalActivity'; id: number; key: string }
  | { type: 'invite'; id: number; building: number; activity?:'sticks' }
  | { type: 'transferAnimal'; id: number }           // send to a partner programme: earns conservation points and a fee
  | { type: 'dive'; exhibit: number }
  | { type: 'hire'; role: StaffRole; x: number; y: number }
  | { type: 'fire'; id: number }
  | { type:'pathPatrol'; staff:number; stops:number[]; reach:number }
  | { type:'cleanPath'; tile:number; job:'empty'|'sweep' }
  | { type: 'assign'; staff: number; exhibits: number[] }
  | { type: 'moveStaff'; id: number; x: number; y: number }
  | { type: 'moveGuest'; id: number; x: number; y: number }   // picked up and put down, anywhere. Yes, there too
  | { type: 'rename'; ref: Ref | 'zoo'; name: string }
  | { type: 'planGroup'; exhibit: number; species: SpeciesId; composition: AnimalGroup }
  | { type: 'standingPlan'; herds: { exhibit: number; species: SpeciesId; plan: StandingPlan | null }[] }   // herd sizes in any number of exhibits, one step of undo. null: no size
  | { type: 'planFor'; exhibit: number; species: SpeciesId | null }   // whom an empty exhibit is for. Nothing is built, and undo passes over it
  | { type: 'answerLetter'; id: number; accept: boolean }
  | { type:'trail'; id?:number; plan:import('./trails.ts').TrailPlan|null }
  | { type:'reliefPosts'; enabled:boolean }
  | { type:'explorerMaps'; offer:'off'|'some'|'many' }
  | { type:'growth'; target:number }
  | { type:'guestLimit'; limit:number }
  | { type:'crowd'; size:'usual'|'busy'|'packed' }
  | { type:'aviary'; exhibit:number; route:import('./aviary.ts').Aviary|null }
  | { type:'gallery'; exhibit:number; gallery:import('./gallery.ts').Gallery|null; clear?:boolean }
  | { type:'viewPlan'; exhibit:number; plan:import('./visiting.ts').ViewPlan }
  | { type: 'setAdmission'; price: number }
  | { type: 'setPrice'; building: number; price: number }
  | { type:'featureEvent'; building:number; on:boolean }
  | { type:'eventDates'; dates:import('./events.ts').Booking[] }
  | { type:'staffTalk'; building:number; staff:number } // zero hires a guide at this station
  | { type:'browseDeck'; building:number; mode:'open'|'talk'|'cancel' }
  | { type: 'talkInterval'; building: number; days: 7 | 14 | 30 }
  | { type: 'setOpen'; building: number; open: boolean }
  | { type: 'tankDepth'; exhibit:number; depth:import('./tank-depth.ts').TankDepth }
  | { type: 'tankLight'; exhibit:number; light:import('./tank-light.ts').TankLight|null }
  | { type: 'setSalinity'; exhibit: number; salinity: 'fresh' | 'salt' }
  | { type: 'setMarketing'; level: 0 | 1 | 2 | 3 }
  | { type: 'setResearchBudget'; level: 0 | 1 | 2 | 3 }
  | { type: 'research'; node: string | null }        // make active (also queues prerequisites)
  | { type: 'expedition'; site: string }
  | { type: 'loan'; amount: number }                 // positive borrows, negative repays
  | { type: 'continue' };                            // play on after winning or losing

/** Gross work and offsetting credit in simulation currency. Clearing a
 * footprint is free. Counts here are objects, never a second charge. */
export interface BuildParts { grading?: number; credit?: number; relocation?: number; cleared?: number }
export interface SiteIssue { at: number; reason: string }
export interface Outcome { ok: boolean; cost: number; parts?: BuildParts; accepted?: number[]; declined?: SiteIssue[]; reason?: string; created?: number[]; bad?: number[]; planting?: Omit<Prop, 'id'>[]; spots?: { x: number; y: number }[]; earth?: [number, number][]; soils?: [number,TerrainId][] } // cost > 0 is spending. earth: corners of the ground that move, and to what level. reason: why not, or when ok a caution, or what will happen. bad: tiles or edges that failed validation

export interface SimEvents {
  terrain: { tiles: number[] };                    // terrain type, height, path or ownership changed
  barriers: { edges: number[]; wearOnly?: true };  // a knock leaves the fence line intact
  props: { added: Prop[]; removed: Prop[] };
  buildings: { added: Building[]; removed: Building[] };
  exhibits: { ids: number[] };                     // created, changed shape or removed
  message: Message;
  money: { delta: number; key: LedgerKey; x?: number; y?: number };   // for floating numbers
  thought: { group: number; tone: -1 | 0 | 1; text: string };
  birth: { animal: number }; death: { animal: number; name: string; species: SpeciesId; cause: string; x: number; y: number };
  escape: { animal: number }; month: MonthStat; goal: { index: number }; outcome: { outcome: 'won' | 'lost' };
  reaction: { animals: number[]; tone: -1 | 0 | 1 };   // something was just placed in or taken from their exhibit: green face, no face, red face. The view draws them, the audio may chirp
  award: { id: string };
  letter: { id: number; state: Letter['state'] };  // arrived, answered, finished or lapsed
  unlock: { node: string }; expedition: { site: string; found: Partial<Record<SpeciesId, number>> };
}

/** Values recomputed from state, never saved. */
export interface Derived {
  exhibitAt: Int32Array;            // per tile, exhibit id or 0
  buildingAt: Int32Array;           // per tile, building id or 0 (includes onPath furniture)
  propsAt: Map<number, Prop[]>;     // by tile index
  cover: Float32Array;              // per tile 0..1 from props and shelters
  tall: Float32Array;               // per tile 0..1 how much it blocks a line of sight
  scenery: Float32Array;            // per tile smoothed appeal
  exposure: Float32Array;           // per tile 0..1 visitor pressure an average animal standing here would feel (overlay)
  versions: { terrain: number; paths: number; barriers: number; props: number; buildings: number; exhibits: number };
  byId: { exhibit(id: number): Exhibit | undefined; animal(id: number): Animal | undefined; building(id: number): Building | undefined; group(id: number): GuestGroup | undefined; staff(id: number): Staff | undefined };
  animalsIn(exhibit: number): Animal[];
}

export interface Sim {
  /** Successful commands and undos since load, independent of the simulation clock. */
  readonly edits: number;
  state: GameState; d: Derived; scenario: ScenarioDef;
  step(): void;                                       // advance one tick
  apply(cmd: Command): Outcome;
  preview(cmd: Command): Outcome;                     // validity and cost, no mutation
  undo(): Outcome; canUndo(): boolean;                // last construction command
  lastEdit(): unknown;                                // the step undo would take back: another one after a command means it can be undone
  redo(): Outcome; canRedo(): boolean;                // the last one that was undone, until something else is built
  unlocked(u: Unlockable): boolean;                   // research gate
  /** Does this species like (1), not mind (0) or dislike (-1) such a thing in its exhibit? Used by the catalog, the ghost and the faces.
   *  With `exhibit` (an id) it answers for one more of them in there as it is now, so the tenth tree can be one too many. */
  liking(species: SpeciesId, what: { prop: PropId } | { building: BuildingId } | { terrain: TerrainId } | { barrier: BarrierId }, exhibit?: number): -1 | 0 | 1;
  canBuy(species: SpeciesId): { ok: boolean; reason?: string };
  on<K extends keyof SimEvents>(k: K, cb: (e: SimEvents[K]) => void): () => void;
  emit<K extends keyof SimEvents>(k: K, e: SimEvents[K]): void;
  /** Book money. Positive = income. Emits 'money'. */
  book(key: LedgerKey, amount: number, x?: number, y?: number): void;
  say(tone: Message['tone'], text: string, at?: { x: number; y: number }, ref?: Ref, need?: GuestNeed, desk?: Message['desk']): void;
  id(): number;                                       // next entity id
}

/* ------------------------------------------------------------------ analysis results shown in the UI */
export interface SuitabilityPart { key: 'terrain' | 'foliage' | 'rocks' | 'relief' | 'space' | 'water' | 'shelter' | 'social' | 'company' | 'climate' | 'enrichment'; activities?:string[]; label: string; score: number; weight: number; advice: string } // score 0..100. advice: '' when fine
export interface Suitability { score: number; parts: SuitabilityPart[] }
export interface Sighting { animal: Animal; clarity: number; distance: number }  // clarity 0..1

/* ------------------------------------------------------------------ renderer */
/** What light the zoo is shown in. Only for show: nothing in the sim depends on it. */
export type LightId = 'day' | 'golden' | 'evening' | 'misty';
/** A live subject placed on a read-only terrain preview. Coordinates
 * are relative to the turned enclosure, never included in a blueprint. */
export interface ModelResident {
  id:SpeciesId; x:number; z:number; male:boolean; young:boolean; angle:number; color:number; swimHeight?:number;
}
export type ModelLight = Exclude<LightId,'misty'>;
/** Pixel coordinates in the actual cropped, orthographic design image. */
export interface ModelProjection {
  width:number; height:number;
  point(x:number,y:number,up:number):[number,number];
}
export interface AnimalStudy {
  species:SpeciesId; sex:'m'|'f'; stage:'adult'|'young'|'family'; color?:number;
}
export type OverlayId = 'none' | 'exposure' | 'cover' | 'quality' | 'views' | 'litter' | 'scenery' | 'barriers';
export type Pick = { line?: number; tile: { x: number; y: number } | null; fx: number; fy: number; edge: number; ref: Ref | null }; // fx,fy float tile coords. edge = nearest edge id
export type Ghost =
  | { kind: 'habitat'; reuse?:number[]; change?:number[]; fence?: BarrierId; ok: boolean; tiles: number[]; colors: string[]; heights?: Uint8Array; plants: Omit<Prop, 'id'>[];
      structures: { def: BuildingId; x: number; y: number; rot: Rot }[]; bad?: number[];
      joins?: { x: number; y: number; rot: Rot; open: boolean }[] }   // where a path should come in: the tile outside, and the way out to it
  | { kind: 'tiles'; tiles: number[]; bad?: number[]; cut?: number[]; color?: string; colors?: string[]; flow?: PathId | 'patch'; frame?: Area }   // flow: draw the outline a path or a rounded patch will have. cut: path guests could not reach. frame: the box being drawn
  | { kind: 'edges'; edges: number[]; bad?: number[]; kept?:number[]; barrier: BarrierId | null }
  | { kind: 'building'; def: BuildingId; x: number; y: number; rot: Rot; ok: boolean; paint?: Coat; facade?: Facade; award?: string;
      sight?: number; // animal visible from a proposed watch deck or hide
      ropes?: { x0: number; y0: number; h0: number; x1: number; y1: number; h1: number }[] }   // where a climbing pole would tie itself to others
  | { kind: 'paint'; building?: number; coat?: Coat; exhibit?: number; stain?: PaintId | null; ok: boolean }   // a coat tried on before it is applied
  | { kind: 'prop'; def: PropId; bad?:number[]; items: { form?:PlantForm; x: number; y: number; def?: PropId; rot?: number; scale?: number }[]; ok: boolean }
  | { kind: 'animal'; species: SpeciesId; sex?: 'm'|'f'; family?: boolean; composition?:AnimalGroup; x: number; y: number; ok: boolean; spots?: { x: number; y: number }[] }
  | { kind: 'staff'; role: StaffRole; x: number; y: number; ok: boolean }
  | { kind: 'stamp'; reuse?:number[]; change?:number[]; print: Blueprint; x: number; y: number; ok: boolean; earth?: [number, number][]; bad?: number[]; from?: number[] };   // print: as it will lie. from: the tiles that are being picked up
/** Guest eye in a sealed tank passage. Angles are in radians. */
export interface PassageEye {
  outdoors?:boolean;
  x:number; y:number; across:boolean; height:number; yaw:number; pitch:number; fov:number;
}
export interface View {
  thumbnail?():string;
  frameRate?():{crowd:boolean; seconds:number; fps:number}|undefined;
  passageEye?(eye:PassageEye):void;
  passageAnimal?(cx:number,cy:number):number|undefined;
  setSim(sim: Sim, opening?: { x: number; y: number; span: number; rot?: number }, mapFirst?: boolean): void;
  frame(dt: number, alpha: number, paused?: boolean, covered?: boolean): void; // dt real seconds, alpha 0..1 between last two ticks
  resize(): void;
  pick(clientX: number, clientY: number): Pick;
  pan(dxPx: number, dyPx: number): void; zoomBy(factor: number, clientX?: number, clientY?: number): void; rotate(dir: 1 | -1): void;
  /** Continuous turn and tilt in the wildlife camera. */
  orbit(dxPx: number, dyPx: number): void;
  /** `rot` counts only for the first picture of a park. */
  focus(x: number, y: number, zoom?: number, rot?: number): void; follow(ref: Ref | null, closeUp?: boolean): void;
  portraitInset?(fraction: number): void;
  vehicle(kind: TransportKind, color: PaintId): string;
  station(kind: TransportKind, color: PaintId, roof?: StationRoof): string;
  previewLine(plan: LinePlan | null, id?: number): void;
  /** A planning-only clock lets a designer test a line without opening the gates. */
  rideLine(id: number | null, car?: number, previewTick?: number): void;
  setGhost(g: Ghost | null): void; setOverlay(o: OverlayId): void; select(ref: Ref | null): void;
  showGrid(on: boolean): void;
  cutaway(on: boolean): void;                      // fade tall scenery and buildings for construction
  /** PNG data URL of a content model, cached. */
  portrait(kind: 'species' | 'prop' | 'building' | 'barrier' | 'staff' | 'path' | 'terrain', id: string, px?: number): string;
  /** Where the pictures of animals on signs come from, for whoever has them ready made. null: draw one live. */
  heads?(from: (species: SpeciesId) => Promise<CanvasImageSource | null>): void;
  /** The same of a whole blueprint, as a little model of it. */
  study(model:AnimalStudy,turn:number,px?:number,light?:ModelLight,redraw?:()=>void):string;
  design(print: Blueprint, px?: number, station?: number, residents?: boolean | ModelResident[], light?: ModelLight, map?:(project:ModelProjection)=>void, plant?:{index:number;close:boolean}): string;
  workshop(b: { def: BuildingId; facade?: Facade; paint?: Coat }, turn: number, px?: number, light?: ModelLight): string;
  stationPoint?(id:number,index:number):{x:number;y:number}|undefined;
  project(x: number, y: number, up?: number): { x: number; y: number };  // world tile coords to client px
  /** Projected selection bounds of a visible animal, in client pixels. */
  animalBounds(id: number): { l: number; r: number; t: number; b: number } | null;
  center(): { x: number; y: number; zoom: number; rot: number };
  rememberView(): () => void;
  /** The light the zoo is shown in. It eases over unless `atOnce`, in so many `seconds` if they are given. */
  light(mood: LightId, atOnce?: boolean, seconds?: number): void;
  snapshot(fullSize?: boolean, light?: LightId): string;  // JPEG data URL of the view, without placement guides. `light`: a mood for this picture alone
  readonly softwareGraphics?:boolean;
  quality(q: 'auto' | 'low' | 'high' | 'crowd'): void;
}
