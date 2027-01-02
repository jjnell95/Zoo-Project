import { tankDepth, depthOf, depthAt } from '../core/tank-depth.ts';
import { activeToy } from '../core/enrichment.ts';
import { penguin } from '../core/dive.ts';
import { Galleries } from './view-gallery.ts';
import { Inlays } from './view-trails.ts';
import { walkSky } from './view-walk-sky.ts';
import { clamAt } from '../core/clams.ts';
import { pinniped } from '../sim/coastal.ts';
import { branchTree } from '../sim/lodge.ts';
import { isSwan } from '../core/waterfowl.ts';
import { PROPS } from '../content/props.ts';
import { fruitSource } from '../sim/orchard.ts';
import { divePose } from '../sim/diving.ts';
// The world view: owns the renderer, the camera and one World per loaded game. Reads the sim, never writes to it.
import { pavingMap } from './district-paving.ts';
import * as THREE from 'three';
import type { PassageEye, View, Sim, Ref, Pick, Ghost, OverlayId, SpeciesId, LightId } from '../core/types.ts';
import { CANOPY_BIRDS } from '../core/canopy.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { SPECIES } from '../content/species.ts';
import { BARRIER_IDS } from '../content/ids.ts';
import { sideBreach, breachWake } from '../core/breach.ts';
import { clamp, edgeTiles, footprint, groundY, inside, lerp } from '../core/grid.ts';
import { fullPatternSize, patterned, patternTexture } from './view-pattern.ts';
import { AnimalRenderer } from './animals.ts';
import type { AudioApi } from '../core/game.ts';
import { PeopleRenderer } from './people.ts';
import { HOME_SPAN, Rig, PortraitSight } from './view-camera.ts';
import { Shade, monthFloat } from './view-shade.ts';
import { setHaze } from './view-haze.ts';
import { Ground } from './view-ground.ts';
import { TransitView } from './view-transit.ts';
import { Water, ORDER } from './view-water.ts';
import { Backdrop } from './view-backdrop.ts';
import { Culler } from './view-batch.ts';
import { Herd } from './view-herd.ts';
import { Brink } from './view-brink.ts';
import { Barriers, Houses, Plants, Stuff, buildingSpot, type Sightline } from './view-objects.ts';
import { ledgeAt } from '../core/ledge.ts';
import { Marks } from './view-marks.ts';
import { Signs, type HeadShot } from './view-signs.ts';
import { Ropes, perchView, swingView } from './view-ropes.ts';
import { treetops } from '../sim/treetops.ts';
import { billing } from './view-stars.ts';
import { arena } from '../sim/shows.ts';
import { shellAt } from '../core/otter.ts';
import { Effects } from './view-effects.ts';
import { Faces } from './view-faces.ts';
import { Outskirts, wilds } from './view-outskirts.ts';
import { Blobs } from './view-blobs.ts';
import { snap } from './view-sheet.ts';
import { FrameDemand, FrameRate, Pace, parkDensity, sharpness, type Step } from './view-pace.ts';
import { rememberUnpack } from './gl-memory.ts';
import { Studio } from './view-portrait.ts';
import { leavesFor } from '../sim/animal-browse.ts';
import { weather } from '../sim/weather.ts';
import { WeatherView } from './view-weather.ts';
import { Sun, KEY, fillLights } from './view-light.ts';
import { Springs } from './view-springs.ts';
import { Mood } from './view-mood.ts';
import { Lamps } from './view-lamps.ts';
import { Motes } from './view-motes.ts';
import { WildBirds } from './view-birds.ts';
import { APRON, FRESH_TANK, SALT_TANK, commonLevel, levelY, soilY } from './view-relief.ts';
import { Edgings } from './view-edging.ts';
import { Nests } from './view-nests.ts';
import { inGrounds } from '../sim/admissions.ts';
import { ParkPass } from './raster/park.ts';
import { alsoCarved, carve, carved, carveInline, carvePark, wanted } from './view-lite.ts';
import { enterTank, hitBox, hitGround, nearestEdge, type Beam } from './view-pick.ts';

const MOAT = BARRIER_IDS.indexOf('moat') + 1, OPEN: ReadonlySet<string> = new Set(['whale_watch','predator_hide','manta_gliders','balloon_safari', 'track_lab', 'firefly_glade', 'forest_table','quiet_garden','swan_lake', 'bee_flight', 'koi', 'tea_garden', 'picnic_pavilion', 'flower_arch', 'pan_mine', 'encounter', 'high_walk','cedar_terrace','cedar_hide', 'overlook_deck', 'tree_house', 'wildlife_express', 'petting_farm', 'amphitheater', 'carousel', 'turtle_twirl', 'splash_pad', 'ferris_wheel', 'playground', 'fossil_pit', 'touch_pool', 'butterfly_dome', 'gazebo', 'fountain', 'entrance', 'climbing_frame', 'mud_wallow', 'nest_platform', 'lean_to']);
/** Everything drawn for one game. Thrown away whole when another is loaded. */
export class Stage {
  park?:ParkPass|null;
  quick=false;
  private priorSpan=0;
  private prepareTurn=0;
  /** Work only between frames, and never block an active gesture on
   * offscreen models. Keep each slice bounded by one costly new shape. */
  prepareNearby(){
    if(!this.quick||this.rig.moving||this.zooming||this.touring)return;
    const until=performance.now()+1.4, c=this.cull, margin=Math.max(11,this.rig.span*.45);
    const n=this.prepareTurn++%7;
    if(n===1)this.animals.prepare(this.sim,(x,z)=>c.sees(x,0,z,margin));
    else if(n===3||n===6)this.houses.prepare(c,margin,until);
    else this.plants.prepare(this.sim,c,margin,until);
  }
  zooming=false;
  zoomMargin=1;
  touring=false;
  outdoorSky?:ReturnType<typeof walkSky>;
  readonly scene = new THREE.Scene(); readonly shade = new Shade(); readonly stuff = new Stuff(this.shade); readonly rig: Rig; readonly cull = new Culler();
  readonly transit: TransitView;
  readonly galleries:Galleries;
  readonly inlays:Inlays;
  readonly ground: Ground; readonly water: Water; readonly plants: Plants; readonly barriers: Barriers; readonly edgings: Edgings; readonly outskirts: Outskirts; readonly houses: Houses; readonly signs: Signs; readonly ropes: Ropes; readonly herd: Herd; readonly brink: Brink; readonly nests: Nests; readonly animals: AnimalRenderer; readonly people: PeopleRenderer; readonly marks: Marks; readonly effects: Effects; readonly faces: Faces; readonly sun: Sun; readonly springs: Springs; readonly underfoot: Blobs; readonly standing: Blobs;
  private readonly offs: (() => void)[] = []; private landTiles: Set<number> | 'all' | null = 'all'; private readonly turf = new Set<number>(); private fences = true; private rooms = true; private roomAt: Int32Array; private tankAt: Uint8Array; private seen = { terrain: -1, paths: -1, barriers: -1, exhibits: -1, buildings:-1, edits:-1 };
  readonly sky: WeatherView;
  /** The light the zoo is shown in, the lamps that go on with it, and what flies about in it. */
  readonly mood: Mood; readonly lamps: Lamps; private readonly motes: Motes; readonly birds: WildBirds; private readonly afar = new THREE.Color();
  backdrop?: Backdrop;
  private slow = 0; private border = 0; private month = -9; private lastTick = -1; private idle = 1; time = 0; hover: Sightline | null = null;
  /** Device pixels per CSS pixel. */
  private previous: {x:number; y:number; span:number; rot:number} | null = null;
  private framed = '';
  /** The camera comes back to exactly the same park view when the player
   * has finished looking, even if they turned it or switched animals. */
  closeUp(on: boolean) {
    const r = this.rig;
    if (on && !this.previous) this.previous = { x:r.x, y:r.y, span:r.span, rot:r.rot };
    r.close = on;
    if(!on)r.inset=0;
    if (!on && this.previous) {
      const p = this.previous;
      r.place(p.x,p.y,p.span,p.rot);
      this.previous = null;
    }
    this.framed = '';
  }
  dense = 1; cutaway = false; shadows = true; private stood = '';
  /** A still is being taken: the wildlife camera shows what stands in its way whole or not at all. */
  print = false;
  constructor(readonly sim: Sim, still: boolean, picture: HeadShot = async () => null, readonly wake = () => {}) {
    const w = sim.state.world; this.rig = new Rig(w.w, w.h, levelY(commonLevel(w))); this.rig.still = still; this.roomAt = new Int32Array(w.w * w.h); this.tankAt = new Uint8Array(w.w * w.h);
    this.shade.u.uLamp.value.set(KEY.x, KEY.z).normalize(); this.shade.u.uWind.value = still ? 0 : 1; if (still) this.shade.clouds = 0.08; this.shade.under(-APRON - 2, -APRON - 2, w.w + APRON * 2 + 4, w.h + APRON * 2 + 4); this.shade.season(sim.state);
    this.scene.matrixWorldAutoUpdate = true; this.scene.background = this.afar; const lights = fillLights(this.scene); this.sun = new Sun(this.scene);
    this.sky = new WeatherView(this.scene, this.sun.light, lights.sky, this.shade); this.mood = new Mood(this.shade.mood, { ...lights, clear: this.sky.clear, aim: d => this.sun.aim(d), haze: this.shade.u.uHaze.value });
    this.transit = new TransitView(this.scene, this.shade, sim);
    this.ground = new Ground(this.scene, this.shade, sim); this.water = new Water(this.scene, this.shade, this.ground); this.plants = new Plants(this.scene, this.stuff, this.ground, wilds(sim)); this.outskirts = new Outskirts(this.scene, this.stuff, this.ground, sim); this.springs = new Springs(this.scene, this.shade, ORDER.pond); this.barriers = new Barriers(this.scene, this.stuff, this.ground); this.edgings = new Edgings(this.scene, this.stuff, this.ground); this.houses = new Houses(this.scene, this.stuff, this.ground); this.signs = new Signs(this.scene, this.shade, this.houses, picture, wake); this.ropes = new Ropes(this.scene, this.stuff);
    this.galleries=new Galleries(this.scene,this.shade);
    this.inlays=new Inlays(this.scene,this.shade,this.ground);
    this.herd = new Herd(this.scene, this.shade); this.nests = new Nests(this.scene, this.stuff, this.ground); this.brink = new Brink(sim, () => this.ground.relief, a => this.nests.roost(sim, a)); this.animals = new AnimalRenderer(this.herd.pen, this.ground.relief, this.shade); this.people = new PeopleRenderer(this.scene, this.shade, (x, y) => this.ground.footing(x, y)); this.underfoot = new Blobs(this.scene, this.shade.u, this.shade.u); this.standing = new Blobs(this.scene, this.shade.u, this.shade.u); this.marks = new Marks(this.scene, this.ground, this.animals, this.people, this.brink); this.effects = new Effects(this.scene); this.effects.calm = still; this.faces = new Faces(this.scene, this.animals); this.faces.still = still;
    this.lamps = new Lamps(this.scene, sim, this.shade.mood, this.shade.u.uTime, this.outskirts.lamps, this.edgings.lights, this.transit); this.motes = new Motes(this.scene, sim, this.shade.u.uTime); this.birds = new WildBirds(this.scene, this.shade, sim, (x, z) => this.ground.footing(x, z));
    this.barriers.onMend = (x, y, z) => this.effects.dust(x, y, z, 0.7, 0.7);
    this.offs.push(
      sim.on('terrain', e => this.land(e.tiles)),
      sim.on('barriers', e => {
        // A shove can change the panel without changing the boundary.
        // Only structural changes need paths, tanks and houses rebuilt.
        if (e.wearOnly) { this.barriers.checkWear(); return; }
        this.fences = true;
        for (const x of e.edges) this.cut(x);
      }),
      sim.on('exhibits', () => { this.rooms = this.fences = true; }),
      sim.on('buildings', e => { for (const b of e.added.concat(e.removed)) { const [fw, fd] = footprint(BUILDINGS[b.def], b.rot); for (let j = 0; j < fd; j++) for (let i = 0; i < fw; i++) this.turf.add((b.y + j) * w.w + b.x + i); this.birds.startle(b.x + fw / 2, b.y + fd / 2); }
        for (const b of e.added) { const s = buildingSpot(sim, b.def, b.x, b.y, b.rot); this.effects.dust(s.x, s.low, s.z, s.w, s.d); } }),
      sim.on('reaction', e => this.faces.react(e)), sim.on('thought', e => { if (e.tone > 0 && sim.d.byId.group(e.group)?.state === 'view' && Math.random() < 0.3) this.faces.tell(e.group, 'heart'); }),
      sim.on('birth', e => { const a = sim.d.byId.animal(e.animal); if (a) this.effects.confetti(a.x, groundY(w, a.x, a.y) + a.z, a.y); }),
    );
  }
  /** How much of a picture this machine can afford. */
  afford(s: Step, map: number): void { this.cull.plain = s.plain; this.shadows = s.shadows; this.sun.set(s.shadows, Math.min(map, s.map ?? map), s.bare, s.stale); this.shade.u.uPlain.value = s.shadows ? 0 : 1; this.mood.plain(!s.shadows); this.stood = ''; }
  /** Static contact shade at the feet of plants, moving patches below the animals. */
  private patches(): void {
    const b = this.underfoot, bare = !this.shadows; b.begin(); this.animals.ground(b, bare ? 0.55 : 0.4, this.sim.state.world, !bare, this.rig.close); if (bare) {
      this.people.ground(b, 0.42);
      this.transit.shadows(b,this.shade.mood.uSunward.value);
    }
    this.birds.shadows(b, this.shade.mood.uSunward.value);
    b.end();
    const v = this.sim.d.versions, key = `${v.props}.${v.buildings}.${v.terrain}.${v.exhibits}.${v.barriers}`;
    this.ground.canopy.update(this.sim.state, key + '.' + this.transit.lightVersion, this.shade.mood.uSunward.value, bare, () => this.transit.layouts());
    // Instance submission still costs work for a patch behind the camera.
    // Use the same padded frame as the models. Keep the whole set for the
    // independent wildlife lens, whose projection differs from the map.
    const c=this.touring || this.rig.close ? undefined : this.cull;
    const visible=key+'.'+(c?.version??'lens');
    if (visible===this.stood) return;
    this.stood=visible;
    this.standing.begin();
    this.plants.shadows(this.standing,bare,c);
    this.houses.shadows(this.standing,c);
    this.standing.end();
  }
  private land(tiles: number[]): void { if (this.landTiles === 'all') return; const s = this.landTiles ?? new Set<number>(); this.landTiles = s; for (const t of tiles) s.add(t); }
  /** A moat edge that comes or goes digs up the soil on both sides. */
  private cut(e: number): void { if (this.sim.state.world.barrier[e] !== MOAT && this.barriers.type(e) !== MOAT) return; for (const t of edgeTiles(this.sim.state.world, e)) if (t >= 0) this.land([t]); }
  /** Compare enclosures with what was last drawn. Ground only changes shape round moats and in tanks, and what grows on a tank floor depends on the water. */
  private rezone(): void {
    const { state, d } = this.sim, w = state.world, moats = w.barrier.includes(MOAT), tank = new Uint8Array(w.w * w.h); for (const e of state.exhibits) if (e.tank) for (const i of e.tiles) tank[i] = e.salinity === 'salt' ? SALT_TANK : FRESH_TANK;
    for (let i = 0; i < tank.length; i++) { if (tank[i] !== this.tankAt[i] || (moats && d.exhibitAt[i] !== this.roomAt[i])) this.land([i]); }
    this.roomAt.set(d.exhibitAt); this.tankAt = tank;
  }
  private lastPalette?:import('../core/district.ts').District[];
  private refresh(): void {
    const { sim } = this, v = sim.d.versions, s = this.seen;
    if(this.lastPalette!==sim.state.districts||v.paths!==s.paths&&this.lastPalette){
      this.lastPalette=sim.state.districts;
      const r=this.ground.relief,before=r.paving,after=r.paving=pavingMap(sim.state);
      const changed:number[]=[];
      for(let i=0,n=sim.state.world.path.length;i<n;i++){
        if((before?.[i]??0)!==(after?.[i]??0))changed.push(i);
      }
      if(changed.length)this.ground.touch(changed,1);
    }
    // Loading and undo may replace state without a matching event, so versions have the last word.
    if ((v.terrain !== s.terrain || v.paths !== s.paths) && !this.landTiles) this.landTiles = 'all';
    if (v.barriers !== s.barriers) this.fences = true; if (v.exhibits !== s.exhibits) this.rooms = this.fences = true;
    s.terrain = v.terrain; s.paths = v.paths; s.barriers = v.barriers; s.exhibits = v.exhibits;
    if (this.rooms) this.rezone();
    const land = this.landTiles;
    if (land || this.rooms) this.ground.readTiles(sim);
    else this.ground.updateWoodland(sim);
    // A path bends with whatever comes to lie, or stand, beside it.
    const bent = land || this.fences || this.turf.size ? this.ground.reline() : [];
    if (land) { const list = land === 'all' ? null : [...land]; this.ground.touch(list); this.water.buildPonds(list); }
    // Grass does not grow through floors: a new building only thins the tufts under it.
    if (this.turf.size) { this.ground.touch([...this.turf], 0); this.turf.clear(); }
    if (land || this.rooms || bent?.length || this.fences) this.water.buildTanks(sim);
    if(!this.quick){this.plants.sync(sim);this.houses.sync(sim);}
    if(land)this.plants.reseat(sim,land==='all'?null:this.spread(land));
    if(bent?.length)this.plants.reseat(sim,new Set(bent));
    if(land||bent?.length||this.fences)this.houses.reseat(sim);
    this.ropes.sync(sim);
    const ports=(this.fences||land||this.rooms)&&this.galleries.sync(sim);
    if(this.fences||ports)this.barriers.sync(sim,this.galleries.ports);
    if (land || bent?.length) this.barriers.refit(sim);
    this.landTiles = null; this.fences = this.rooms = false;
    s.buildings=v.buildings;s.edits=sim.edits;
  }
  private spread(t: Set<number>): Set<number> { const w = this.sim.state.world, o = new Set<number>(); for (const i of t) { const x = i % w.w, y = (i / w.w) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inside(w, x + a, y + b)) o.add((y + b) * w.w + x + a); } return o; }
  /** Use the same footprints we drew, including the exact kerb setback
   * of each bin and bench. Between an edit and the next frame the new
   * simulation layout takes precedence over the old rendered positions. */
  pickBuilding(b: Beam, limit: number, wet: number, floor: number) {
    const {sim,seen}=this,v=sim.d.versions;
    const ready=seen.edits===sim.edits&&seen.buildings===v.buildings&&seen.terrain===v.terrain&&
      seen.paths===v.paths&&seen.exhibits===v.exhibits&&seen.barriers===v.barriers;
    const sx=Math.abs(b.dz)*.5,sz=Math.abs(b.dx)*.5;
    let hit: {id:number;t:number;open:boolean}|null=null,near=floor;
    for(const h of sim.state.buildings){
      const D=BUILDINGS[h.def];
      if(!D)continue;
      const drawn=ready?this.houses.get(h.id):undefined;
      const p=drawn?.spot??buildingSpot(sim,h.def,h.x,h.y,h.rot);
      // Project onto the axis normal to the beam in plan. Only the
      // narrow strip under the cursor needs the exact 3D intersection.
      if(Math.abs((p.x-b.ox)*b.dz-(p.z-b.oz)*b.dx)>p.w*sx+p.d*sz+.00001)continue;
      const m=D.onPath?.08:.04;
      const t=hitBox(b,p.x-p.w/2+m,p.low,p.z-p.d/2+m,p.x+p.w/2-m,p.y+D.height*.92,p.z+p.d/2-m);
      if(t<0||t>=near)continue;
      // Through the water, allow only furniture on this tank's floor.
      if(t>=limit&&(!wet||sim.d.exhibitAt[h.x+h.y*sim.state.world.w]!==wet))continue;
      near=t;hit={id:h.id,t,open:D.onPath||OPEN.has(h.def)};
    }
    return hit;
  }
  /** Where an entity is right now, between ticks. */
  where(ref: Ref, alpha: number): Sightline | null {
    const { sim } = this, w = sim.state.world, b = sim.d.byId;
    if (ref.type === 'exhibit') { const e = b.exhibit(ref.id); if (!e || !e.tiles.length) return null; let x = 0, y = 0; for (const i of e.tiles) { x += i % w.w; y += (i / w.w) | 0; } x = x / e.tiles.length + 0.5; y = y / e.tiles.length + 0.5; return { x, y: groundY(w, x, y), z: y }; }
    if (ref.type === 'building') { const h = b.building(ref.id); if (!h) return null; const s = buildingSpot(sim, h.def, h.x, h.y, h.rot); return { x: s.x, y: s.y, z: s.z }; }
    const p = ref.type === 'animal' ? b.animal(ref.id) : ref.type === 'guest' ? b.group(ref.id) : b.staff(ref.id); if (!p) return null;
    if('dive' in p&&p.dive?.tiles.length){
      const d=divePose(w,p.dive,sim.state.tick-1+alpha,depthAt(sim,p.dive.tiles[0]));
      return {x:d.x,y:groundY(w,d.x,d.y)+d.depth-.21,z:d.y};
    }
    if ('journey' in p && p.journey && p.journey.car >= 0) {
      const seat=this.transit.seat(p.journey.line, p.journey.car);
      if(seat) return seat;
    }
    const star = 'pz' in p ? this.animals.away(p.id) : null; if (star) return star;
    let [x, z] = 'pz' in p ? this.brink.at(p, alpha) : [lerp(p.px, p.x, alpha), lerp(p.py, p.y, alpha)];
    const lines = this.ground.relief.flow?.fences;
    if (lines && ref.type === 'staff') [x, z] = lines.at(x, z);
    return { x, y: groundY(w, x, z) + ('pz' in p ? this.brink.height(p,alpha) : 0), z };
  }
  frame(dt: number, alpha: number, ghost: Ghost | null, follow: Ref | null): void {
    const { sim, rig } = this; this.time += rig.still ? dt * 0.35 : dt; this.shade.u.uTime.value = this.time % 6000; this.shade.drift(dt);
    this.idle = sim.state.tick === this.lastTick ? this.idle + dt : 0; this.lastTick = sim.state.tick; const running = this.idle < 0.35;
    this.refresh();
    this.transit.frame(alpha, rig.close || (this.cutaway && !this.transit.ride),true);
    const drawn = this.brink.update(alpha,dt);
    let sight: PortraitSight | undefined;
    const at = follow && this.where(follow, alpha);
    const watched = follow?.type === 'animal' && sim.d.byId.animal(follow.id);
    const worker=follow?.type==='staff'?sim.d.byId.staff(follow.id):undefined;
    const venue=follow?.type==='building'?sim.d.byId.building(follow.id):undefined;
    if(at&&venue?.def==='show_stadium'&&rig.close){
      const w=venue.show;
      const tank=w?.bill?.stage==='tank' && sim.d.byId.exhibit(w.tank);
      const ring=tank && arena(sim,venue,tank);
      const turn=venue.rot*Math.PI/2+Math.PI/2;
      const spot=ring ? {x:ring.x, up:groundY(sim.state.world,ring.x,ring.y)+tankDepth(tank||undefined)-.21, y:ring.y} :
        {x:at.x+.28*Math.cos(turn), up:at.y+.78, y:at.z+.28*Math.sin(turn)};
      const frame='show/'+venue.id+'/'+(tank?tank.id:0)+'/'+rig.width+'/'+rig.height;
      if(frame!==this.framed){
        rig.audience(spot,(ring?Math.atan2(at.z-ring.y,at.x-ring.x):turn)-.32,!!ring);
        this.framed=frame;
      }
      rig.activity('',0,0,0,0);
      sight=new PortraitSight(rig.toEye,spot.x,spot.up-.7,spot.y,ring?1.85:3.05,1.92,false,this.print);
      if(!ring)sight.venue=sight.audience=venue.id;
      rig.follow(spot);
    }else if(at&&worker&&rig.close){
      const spot={x:at.x,up:at.y+.23,y:at.z};
      const frame='staff/'+worker.id+'/'+rig.width+'/'+rig.height;
      if(frame!==this.framed){
        rig.portrait(spot,1.43,.76,worker.heading);
        this.framed=frame;
      }
      rig.activity('',0,0,0,0);
      sight=new PortraitSight(rig.toEye,spot.x,spot.up-.29,spot.y,.43,.58,false,this.print);
      rig.follow(spot);
    }else if (at && watched) {
      const f = this.animals.framing(sim,watched);
      const spot = { x:at.x+f.dx, up:at.y+f.rise, y:at.z+f.dz };
      if (rig.close) {
        const puzzle=watched.species==='tufted_capuchin'&&activeToy(sim,watched)==='puzzle_feeder';
        const orchard=watched.plan==='fruit'&&watched.act==='eat'?fruitSource(sim,watched):undefined;
        const sticks=watched.plan==='sticks'?watched.gather:undefined;
        const cutting=sticks?.stage==='gnaw'?branchTree(sim,watched):undefined;
        const lodge=sticks?.lodge?sim.d.byId.building(sticks.lodge):undefined;
        const bringing=lodge&&(sticks?.stage==='carry'||sticks?.stage==='weave');
        const meal = cutting??orchard??leavesFor(sim, watched), frame = watched.id + '/' + rig.width + '/' + rig.height + '/' + rig.inset;
        if (frame !== this.framed) {
          rig.portrait(spot,f.length,f.height,this.framed ? undefined : f.heading,f.tucked,f.wingspan,!!meal);
          this.framed = frame;
        } else rig.frameWings(f.wingspan);
        let length=f.length,height=f.height;
        const mateId=watched.familyWith||watched.displayWith||watched.groomWith||watched.station?.peer||watched.raft?.peer;
        const partner=mateId&&sim.d.byId.animal(mateId);
        const both=partner&&(partner.familyWith===watched.id||partner.displayWith===watched.id)
          &&partner.act===watched.act&&(watched.act==='court'||watched.act==='social')
          &&partner.species===watched.species&&partner.exhibit===watched.exhibit;
        const served=partner&&partner.station?.peer===watched.id&&partner.act==='groom'&&watched.act==='groom'&&partner.exhibit===watched.exhibit;
        const grooming=partner&&partner.groomWith===watched.id&&(watched.act==='groom'&&partner.act==='sit'||watched.act==='sit'&&partner.act==='groom');
        const rafting=partner&&partner.raft?.peer===watched.id&&watched.raft&&partner.act==='social'&&watched.act==='social';
        const other=partner&&(both||served||grooming||rafting)&&this.where({type:'animal',id:partner.id},alpha);
        const shelterId=watched.haven?.site??sim.d.buildingAt[Math.floor(watched.y)*sim.state.world.w+Math.floor(watched.x)];
        const place=shelterId?sim.d.byId.building(shelterId):undefined;
        const den=place&&BUILDINGS[place.def].shelter?place:undefined;
        if(den&&watched.plan==='shelter'&&rig.automaticFrame){
          const d=BUILDINGS[den.def],width=clamp(d.w*.831,length*1.104,Math.max(1.53,length*1.67));
          spot.up+=Math.min(.271,d.height*.123);
          rig.activity('den-'+den.id,(den.rot+1)*Math.PI*.5,.382,width,Math.max(height,d.height*.381));
        }else if(bringing&&lodge&&rig.automaticFrame){
          const dx=lodge.x+1-at.x,dy=lodge.y+1-at.z,dist=Math.hypot(dx,dy);
          const reveal=clamp((3.22-dist)*.591,0,1);
          spot.x+=dx*.264*reveal;spot.y+=dy*.264*reveal;
          spot.up+=.342*reveal;
          rig.activity('lodge'+lodge.id,(lodge.rot+1)*Math.PI*.5,1.054,Math.max(length*1.36,2.37*reveal),height+.51*reveal);
        }else if(watched.brood?.start&&rig.automaticFrame){
          const line=watched.brood;
          let left=at.x,right=left,near=at.z,far=near;
          let size=f.length;
          for(const q of sim.d.animalsIn(watched.exhibit)){
            if(q.brood?.mother!==line.mother)continue;
            const p=this.where({type:'animal',id:q.id},alpha);
            if(!p)continue;
            if(q.id===line.mother){
              const adult=this.animals.framing(sim,q);
              size=adult.length;height=adult.height;spot.up=p.y+adult.rise;
            }
            left=Math.min(left,p.x);right=Math.max(right,p.x);
            near=Math.min(near,p.z);far=Math.max(far,p.z);
          }
          spot.x=(left+right)*.5;spot.y=(near+far)*.5;
          length=size*1.22+Math.hypot(right-left,far-near);
          const across=line.heading+(line.length*.5+line.behind)*line.curve*.82;
          rig.activity('brood'+line.mother,across,Math.PI*.5,length,Math.max(.236*length,height));
        }else if(watched.plan==='current'&&watched.current&&rig.automaticFrame&&watched.act==='enrich'){
          const run=watched.current,loop=run.method==='loop';
          // Watch the turning circle side-on. The centre of the loop
          // stays steady instead of leading the animal into a rise.
          const pull=loop?.77:run.method==='filter'?.245:.311;
          spot.x+=(watched.tx-spot.x)*pull;spot.y+=(watched.ty-spot.y)*pull;
          const mid=groundY(sim.state.world,watched.tx,watched.ty)+watched.tz+(loop?.432:run.method==='rise'?.271:.058);
          spot.up+=(mid-spot.up)*pull;
          length=Math.max(f.length*(loop?1.16:1.138),loop?2.18:1.52);
          height=Math.max(f.height,loop?1.219:Math.min(1.316,length*.5));
          rig.activity('current'+run.at,run.heading,loop?1.093:1.143,length,height);
        }else if(watched.plan==='shoal'&&rig.automaticFrame){
          // Frame the local shoal, excluding stragglers as they gather.
          // The selected fish keeps some weight when on the outside.
          const reach=clamp(f.length*4,2.6,5.7);
          let dx=0,dy=0,dz=0,mass=1.7,spread=0;
          for(const b of sim.d.animalsIn(watched.exhibit)){
            if(b===watched||b.species!==watched.species||b.plan!=='shoal')continue;
            const p=this.where({type:'animal',id:b.id},alpha);
            if(!p)continue;
            const u=p.x-at.x,v=p.z-at.z,w=p.y-at.y;
            const r=Math.hypot(u,v,w);
            const weight=clamp((reach-r)*2/reach,0,1);
            mass+=weight;dx+=u*weight;dy+=v*weight;dz+=w*weight;
            spread+=weight*r*r;
          }
          spot.x+=dx/mass;spot.y+=dy/mass;spot.up+=dz/mass;
          length=f.length+Math.min(reach,Math.max(1.77,2.47*Math.sqrt(spread/mass)));
          height=Math.max(f.height,.223*length);
          rig.activity('school',watched.heading,1.338,length,height);
        }else if(puzzle&&rig.automaticFrame){
          const dx=watched.tx-at.x,dy=watched.ty-at.z;
          spot.x=at.x+dx*.40;spot.y=at.z+dy*.40;
          spot.up=at.y+.258;
          length=Math.max(1.316,Math.hypot(dx,dy)+.79);height=.704;
          rig.activity('barrel',Math.atan2(dy,dx),1.65,length,height);
        }else if(watched.plan==='forage'&&watched.species==='archerfish'&&watched.act==='enrich'&&rig.automaticFrame){
          const dx=watched.tx-at.x,dy=watched.ty-at.z;
          spot.up=groundY(sim.state.world,at.x,at.z)+depthOf(sim,watched.exhibit)+.035;
          spot.x+=dx*.365;spot.y+=dy*.365;
          length=1.385;height=.913;
          rig.activity('hunt',Math.atan2(dy,dx),1.46,length,height);
        }else if(watched.plan==='forage'&&watched.act==='enrich'&&rig.automaticFrame){
          const dx=watched.tx-at.x,dy=watched.ty-at.z;
          const catchPose=shellAt(watched,sim.state.tick-1+alpha);
          spot.x+=dx*.194;spot.y+=dy*.194;
          const clam=clamAt(watched,sim.state.tick-1+alpha);
          if(clam){
            spot.up-=f.length*.066*clam.down;
            length=f.length*1.02;height=Math.max(f.height,f.length*.509);
            rig.activity('clams',watched.biteHeading??watched.heading,1.247,length,height);
          }else if(catchPose){
            // Follow the shell from the stony bed to the paws in the air.
            spot.up+=f.length*(-.099+.174*catchPose.climb);
            length=f.length*1.09;height=Math.max(f.height,f.length*(.542+.176*catchPose.lift));
            rig.activity('shellfish',watched.biteHeading??watched.heading,1.07,length,height);
          }else{
            spot.up-=f.length*.114;
            length=f.length*1.228;height=Math.max(f.height,f.length*.644);
            rig.activity('forage',Math.atan2(dy,dx),1.285,length,height);
          }
        }else if(watched.plan==='breach'&&rig.automaticFrame){
          const surface=groundY(sim.state.world,at.x,at.z)+depthOf(sim,watched.exhibit);
          const whale=sideBreach(watched.species);
          spot.up+=(surface-spot.up)*.46+(whale?f.length*.094:0);
          length=f.length*(whale?1.18:1.36);
          height=Math.max(1.156,f.length*(whale?.94:1.04));
          rig.activity('breach',Math.atan2(watched.ty-at.z,watched.tx-at.x),1.31,length,height);
        }else if(rafting&&other&&rig.automaticFrame){
          const group=watched.raft!;
          spot.x=(at.x+other.x)*.5;spot.y=(at.z+other.z)*.5;
          spot.up=groundY(sim.state.world,at.x,at.z)+depthOf(sim,watched.exhibit)+.052;
          length=Math.max(f.length,this.animals.framing(sim,partner).length)*1.15;
          height=length*.54;
          rig.activity('otter-'+Math.min(watched.id,partner.id),group.heading+(group.role==='companion'?0:1.24),
            group.role==='companion'?.88:0,length,height);
        }else if(served&&other&&rig.automaticFrame){
          const dx=other.x-at.x,dy=other.z-at.z;
          const g=this.animals.framing(sim,partner);
          length=Math.max(f.length,g.length)*1.28+Math.hypot(dx,dy);
          height=Math.max(f.height,g.height)+.18;
          spot.x+=dx*.48;spot.y+=dy*.48;spot.up+=(other.y-at.y)*.48;
          const client=watched.species==='cleaner_wrasse'?partner:watched;
          rig.activity('wrasse'+partner.id,client.heading+partner.station!.side*.848,0,length,height);
        }else if((both||grooming)&&other){
          const g=this.animals.framing(sim,partner),dx=other.x-at.x,dy=other.z-at.z;
          const leap=watched.act==='court'&&!isSwan(watched.species)?.21:0;
          const base=Math.min(at.y+f.rise-f.height*.5,other.y+g.rise-g.height*.5);
          height=Math.max(at.y+f.rise+f.height*.5,other.y+g.rise+g.height*.5)-base+leap;
          length=Math.hypot(dx,dy)+.61*(g.length+f.length);
          spot.x=(other.x+at.x)*.5;spot.y=(other.z+at.z)*.5;spot.up=base+height*.51;
          rig.activity('pair'+partner.id,Math.atan2(dy,dx),1.407,length,height);
        }else if(watched.act==='swing'&&watched.aloft?.to){
          const {at:from,to}=watched.aloft;
          rig.activity('swing'+from+'/'+to,()=>swingView(treetops(sim),from,to,rig.yaw,Math.asin(rig.toEye.y),f.height),0,length,height);
        }else if(watched.aloft?.way==='deck'){
          rig.activity('deck'+watched.aloft.at,()=>perchView(treetops(sim),spot,rig.yaw,watched.heading),0,0,0);
        }else if(orchard&&rig.automaticFrame){
          // Keep the trunk and the fall in the shot. The tree can still
          // fade if a manual orbit puts it between the animal and eye.
          const dx=orchard.x-at.x,dy=orchard.y-at.z;
          spot.x+=dx*.233;spot.y+=dy*.233;
          const crown=PROPS[orchard.def].height*orchard.scale;
          const lift=clamp(crown*.35-height*.326,-height*.112,height*.256);
          spot.up+=lift;
          length=Math.max(length*1.103,length*.653+Math.hypot(dx,dy));
          height+=Math.max(lift*1.73,0);
          rig.activity('orchard'+orchard.id,Math.atan2(dy,dx),1.855,length,height);
        }else if(meal){
          // A walk can turn into browsing after the camera has opened.
          // Look past the shoulder so the feeding tree stays in the shot.
          const dx=meal.x-at.x,dy=meal.y-at.z;
          spot.x+=dx*.13;spot.y+=dy*.13;
          rig.activity('browse'+watched.exhibit,Math.atan2(dy,dx),1.78,length,height);
        }else if(watched.ledge?.start&&watched.plan==='perch'){
          const l=watched.ledge,m=ledgeAt(l,sim.state.tick-1+alpha);
          const run=Math.hypot(l.x-l.fromX,l.y-l.fromY),heading=Math.atan2(l.fromY-l.y,l.fromX-l.x);
          const rest=m.rest;
          const w=sim.state.world,foot=groundY(w,l.fromX,l.fromY),top=groundY(w,l.x,l.y)+l.top;
          const start=(l.cave?.91:.53)+foot+f.height*.51;
          spot.x=(l.x+l.fromX)*.5+(l.x-l.fromX)*.5*rest;
          spot.y=(l.y+l.fromY)*.5+(l.y-l.fromY)*.5*rest;
          spot.up=start+(top+f.height*.298-start)*rest;
          height=f.height+(l.cave?1.58:.975)*(1-rest);
          length=f.length+run*(1-rest*.82);
          rig.activity('ledge'+l.stone,heading,1.427,length,height);
        }else if(watched.act==='eat'&&watched.plan==='feed'&&!watched.aloft&&!sim.d.byId.exhibit(watched.exhibit)?.tank){
          const heading=Math.atan2(watched.ty-at.z,watched.tx-at.x);
          const forward=f.length*(f.seated?.007:.082);
          spot.x+=Math.cos(heading)*forward;spot.y+=Math.sin(heading)*forward;
          spot.up+=f.height*(f.seated?.046:-.126);length=f.length*1.14;
          rig.activity('supper',heading,1.36,length,height);
        }else if(watched.act==='swim'&&penguin(watched.species)){
          const heading=watched.plan==='dive'?Math.atan2(watched.ty-at.z,watched.tx-at.x):watched.heading;
          height=f.length*.93;length=f.length*1.51;
          spot.x+=Math.cos(heading)*f.length*.046;spot.y+=Math.sin(heading)*f.length*.046;
          rig.activity(watched.plan==='dive'?'plunge':'paddle',heading,1.24,length,height);
        }else if((watched.plan==='haul'||watched.plan==='dip')&&pinniped(watched.species)){
          const bearing=()=>Math.hypot(watched.ty-at.z,watched.tx-at.x)>.23?
            Math.atan2(watched.ty-at.z,watched.tx-at.x):watched.heading;
          length*=1.092;
          rig.activity(watched.plan,bearing,1.31,length,height);
        }else if(watched.lure&&watched.lure.release>=0){
          const [dx,dy]=watched.lure.course,heading=Math.atan2(-dy,-dx);
          const p=watched.lure.caught<0?1:clamp(1-(sim.state.tick-watched.lure.caught)/8,0,1);
          const forward=f.length*(.144+.402*p);
          spot.x+=Math.cos(heading)*forward;spot.y+=Math.sin(heading)*forward;
          spot.up-=f.height*.103;
          length=f.length*(1.28+1.09*p);
          rig.activity('lure',heading,1.42,length,height);
        }else if(f.sniff){
          const heading=watched.heading;
          spot.x-=Math.cos(heading)*f.length*.192;
          spot.y-=Math.sin(heading)*f.length*.192;
          rig.activity('scent',heading,.937,length,height);
        }else if(watched.plan==='chorus'){
          rig.activity('howl',watched.heading,1.14,length,height);
        }else if(watched.act==='fish'&&watched.plan==='bank'){
          const heading=Math.atan2(watched.ty-at.z,watched.tx-at.x);
          spot.x+=Math.cos(heading)*f.length*.102;spot.y+=Math.sin(heading)*f.length*.102;
          spot.up-=f.height*.092;length=f.length*1.13;
          rig.activity('fishing',heading,1.26,length,height);
        }else if(watched.act==='enrich'&&watched.plan==='dig'){
          rig.activity('soil',watched.heading,1.21,0,0);
        }else if(watched.act==='court'&&(watched.species==='wild_turkey'||watched.species==='peafowl')){
          rig.activity('fan',watched.heading,.42,f.length*1.29,height);
        }else rig.activity('',0,0,0,0);
        const up = watched.aloft, net = up && treetops(sim), posts = net ? [...net.stops.values()].filter(p => p.exhibit === watched.exhibit) : [], post = net && net.stops.get(up.at);
        sight = new PortraitSight(rig.toEye, spot.x, spot.up - height * .5, spot.y, Math.max(.25, length * .53), height, CANOPY_BIRDS.has(watched.species) || !!post && post.tree, this.print);
        const dip=clamAt(watched,sim.state.tick-1+alpha);
        const depth=dip?.down??f.dive;
        if(depth&&!sim.d.byId.exhibit(watched.exhibit)?.tank){
          const bird=penguin(watched.species)&&watched.plan==='dive';
          const x=dip?watched.tx:bird?at.x+f.dx:at.x,z=dip?watched.ty:bird?at.z+f.dz:at.z;
          const y=soilY(sim.state.world,x,z,this.ground.relief);
          sight.dive={x,y,z,span:Math.max(.547,f.length*.881),depth};
        }
        if(rafting&&other){
          sight.swimmer={x:(at.x+other.x)*.5,z:(at.z+other.z)*.5,
            up:groundY(sim.state.world,at.x,at.z)+depthOf(sim,watched.exhibit),heading:watched.raft!.heading,
            length:Math.max(f.length,this.animals.framing(sim,partner).length),
            spread:Math.hypot(at.x-other.x,at.z-other.z)*.5};
        }else if(watched.act!=='show'&&watched.z>depthOf(sim,watched.exhibit)-.38*f.length-.15)
          sight.swimmer={x:at.x,z:at.z,up:at.y+f.rise,length:f.length,heading:f.heading,
            wake:breachWake(watched,sim.state.tick-1+alpha,lerp(watched.pz,watched.z,alpha)-depthOf(sim,watched.exhibit))};
        if(puzzle&&watched.invitedTo)sight.venue=watched.invitedTo;
        if(watched.plan==='current'&&watched.current)sight.venue=watched.current.at;
        if(watched.act==='show')sight.venue=sim.state.buildings.find(b=>b.show?.bill?.stage!=='tank' && b.show?.performers.includes(watched.id))?.id;
        if(den)sight.den=den.id;
        if(bringing&&lodge){
          // Only cut a window if a manual orbit puts the den between
          // the subject and the viewer. Keep a clear view of the roof.
          const facing=(lodge.rot+1)*Math.PI*.5;
          if(Math.cos(rig.yaw-facing)<-.08)sight.den=lodge.id;
          else sight.venue=lodge.id;
        }
        if(cutting)sight.ledge=cutting;
        sight.meal = meal; sight.posts = posts;
        if(watched.ledge?.start)sight.ledge=watched.ledge;
        else if(watched.act==='sit'&&(watched.plan==='branch'||watched.plan==='perch'))
          sight.ledge={x:watched.tx,y:watched.ty};
      }
      rig.follow(spot);
    } else rig.follow(at ? { x:at.x, up:at.y+.2, y:at.z } : this.transit.follow());
    rig.update(dt);
    const animalDots=this.touring?Math.max(640,rig.width/3):rig.width/rig.span;
    const plantPixels=(this.touring?240:animalDots)*this.dense;
    this.zooming=this.quick&&this.priorSpan>0&&Math.abs(this.priorSpan-rig.span)>1e-5;
    // During an outward gesture, fit one wider stationary view in advance.
    // On release always request the exact final camera, even when paused.
    this.zoomMargin=this.zooming&&rig.span>this.priorSpan?(this.park?.zoomMargin()??1):1;
    if(this.zooming)this.wake();
    this.priorSpan=rig.span;
    this.cull.update(rig,plantPixels,this.shadows,this.zoomMargin,this.zooming);
    if(this.quick){
      this.plants.sync(sim,false,this.cull);
      this.houses.sync(sim,false,this.cull);
    }
    if(this.quick && plantPixels<92) {this.cull.far=true; this.cull.level=2;}
    this.shade.u.uWind.value = rig.still || this.cull.level > 1 ? 0 : 1;      // nobody sees a leaf stir from far off
    const clip=this.shadows||this.touring||rig.close?undefined:this.cull;
    this.transit.commit(clip);
    // Wildlife close-ups use the same orthographic rig as the park. The
    // shells and glass cast no shadows. Only the walk inside a passage
    // has an independent perspective camera looking down its length.
    this.galleries.commit(this.touring?undefined:this.cull);
    setHaze(this.shade.u, rig, sight && watched ? { x:sight.x, z:sight.z, half:sight.halfWidth, wet:!!sim.d.byId.exhibit(watched.exhibit)?.tank } : null);
    this.mood.frame(rig.still ? 9 : dt); this.mood.view(rig, this.ground.u.uOverOn.value, sight && watched && !sim.d.byId.exhibit(watched.exhibit)?.tank ? sight : null); this.sky.frame(weather(sim.state), rig, dt, this.time, this.dense, running);
    this.shade.u.uWet.value = this.sky.wet! * (1 - this.ground.u.uOverOn.value);      // an information layer is read on dry ground
    const m = monthFloat(sim.state,this.quick);
    this.shade.season(sim.state,m); this.mood.horizon(this.shade.field, this.afar, this.shade.u.uSnow.value);
    if (Math.abs(m - this.month) > 0.2) { this.month = m; this.ground.repaint(); }
    if ((this.slow += dt) > 2) { this.slow = 0; this.ground.readTiles(sim); }
    carvePark(this.quick ? (rig.moving ? 0 : 1) : wanted() ? (rig.moving ? 5 : 10) : rig.moving ? 2 : 4); this.ground.update(this.cull); if (this.border !== this.ground.border) { this.border = this.ground.border; this.outskirts.build(); } // Small screens and adaptive render scales can have fewer device
    // pixels per tile even when a whole reed bed is visible in the park.
    this.ground.detail(this.cull.level > 1 && rig.width / rig.span < 36);
    this.ground.cover.update(this.ground.relief, sight?.x ?? rig.x, sight?.z ?? rig.y, plantPixels);
    this.water.reflections.u.uRain.value = this.ground.u.uRain.value = this.sky.rain;
    this.water.tint(sim, sight && watched ? watched.exhibit : worker?.dive?worker.task.id:0, sight); this.plants.turn(sim,90,this.quick); this.barriers.weather(sim, dt, running, !this.quick || this.marks.wantsWear || this.shade.u.uWear.value > .5);
    const sel = this.marks.selected, looks: Sightline[] = []; if (ghost && ghost.kind !== 'paint' && this.hover) looks.push(this.hover); if (sel && sel.type !== 'exhibit' && sel.type !== 'building') { const s = this.where(sel, alpha); if (s) looks.push(s); }
    const trial = ghost?.kind === 'paint' ? ghost : null; this.houses.dress(sim, trial); this.barriers.dress(sim, trial);
    // In Crowds, open a sightline in one paint. Repainting all the
    // stationary park for each step of a leaf fade can stall selection.
    this.houses.tick(sim, dt, running, looks, rig.toEye, this.cutaway, sight, this.quick);
    this.inlays.sync(sim);
    this.signs.frame(sim, dt, this.cull, this.transit); this.barriers.clear(sight); { const m = this.shade.u.uMonthMix.value; this.springs.frame(sim, m.x, m.z, this.shade.u.uSnow.value, this.cull.level, rig.still); }
    this.animals.roofSeen=this.houses.roofSeen;
    this.people.onStage??=id=>this.animals.away(id);
    billing(sim, this.animals.cast); this.animals.net = treetops(sim);
    // The orthographic rig follows the lens only to stream the nearby
    // scenery. Never apply the distant map's size boost under the glass.
    this.animals.sync(drawn,alpha,this.time,dt,animalDots,this.cull);
    if (!rig.moving && !this.touring && !this.quick) { const t = performance.now(); this.animals.prepare(sim); alsoCarved(performance.now() - t); }
    if(!this.quick)this.herd.gather(this.cull.level,animalDots*this.dense/this.cull.plain,this.shadows);
    this.people.parkPass=this.quick;
    this.people.sync(sim, alpha, this.time, this.cull, this.houses.rideAngle, worker?undefined:sight); this.birds.frame(dt, rig, running, this.mood.now.dusk); this.patches();
    this.animals.brushPlants(this.shade.brush,sight?.x??rig.x,sight?.z??rig.y,running?dt:0,watched?watched.id:undefined);
    this.water.wakes.clear();
    if(sight&&watched)this.animals.bowWaves(sim.state.world,watched,sim.d.animalsIn(watched.exhibit),this.water.wakes);
    if(sight?.meal&&watched)sight.brow=this.animals.brow(watched.id);
    this.plants.clear(looks, rig.toEye, dt, this.cutaway, sight, this.quick);
    this.plants.commit(this.cull); this.barriers.commit(this.cull); this.edgings.sync(sim); this.edgings.commit(this.cull); this.houses.commit(this.cull); this.nests.frame(sim, dt, running, rig.still, this.cull);
    this.ropes.commit(this.cull, rig.width * this.dense / rig.span,
      sight && watched && watched.aloft && (watched.aloft.way==='rope'||watched.act==='swing') ? {
        from:watched.aloft.at, to:watched.aloft.to, eye:rig.toEye, height:sight.height, herd:sim.d.animalsIn(watched.exhibit),
      } : undefined);
    this.outskirts.frame(dt, running, rig.still, this.cull);
    this.shade.u.uWear.value += ((this.marks.wantsWear ? 1 : 0) - this.shade.u.uWear.value) * (1 - Math.exp(-dt * 12)); if (this.shade.u.uWear.value < 0.01) this.shade.u.uWear.value = 0;
    this.marks.frame(sim, alpha, this.time, dt, rig.span, running); this.effects.frame(sim, alpha, dt, rig, running); this.faces.frame(sim, alpha, dt, rig, this.dense, running); this.sun.fit(rig, running, dt);
    const dots = rig.width * this.dense / rig.span; this.lamps.frame(this.mood.lit, dots, dt, rig.still, this.houses.rideAngle, this.houses.restyled); const awake = 1 - Math.min(1, this.shade.u.uSnow.value * 2); this.motes.frame(this.mood.now.flies * awake, this.mood.now.pollen * awake, dots, dt);      // nothing flies over snow
  }
  dispose(): void {
    this.park?.dispose(); this.backdrop?.dispose(); this.outdoorSky?.dispose();
    for (const f of this.offs) f(); for (const p of [this.transit, this.galleries, this.inlays, this.springs, this.marks, this.effects, this.faces, this.sky, this.animals, this.herd, this.people, this.signs, this.houses, this.ropes, this.outskirts, this.barriers, this.edgings, this.nests, this.plants, this.water, this.ground, this.sun, this.underfoot, this.standing, this.lamps, this.motes, this.birds, this.stuff, this.shade]) p.dispose(); this.scene.clear();
  }
}

/** For tests and tuning: three's own tally of draw calls, triangles and live GPU objects, the scene, and a way to hold the picture at one step however long frames take (-1 lets go). */
export interface Bench { hidePark():void; parkStats():ParkPass["stats"]|undefined; borrow(): View & Bench; release():void; gl: THREE.WebGLRenderer; info: THREE.WebGLRenderer['info']; scene(): THREE.Scene | null; herdDetail(): ReturnType<Herd['detail']> | undefined; hold(step: number): Step }
function softwareGL(chip:WebGL2RenderingContext){
  const info=chip.getExtension('WEBGL_debug_renderer_info');
  return !!info&&/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(String(chip.getParameter(info.UNMASKED_RENDERER_WEBGL)));
}

/** The browser fixes multisampling when it creates the drawing buffer.
 * Check a 1px scratch context before requesting the real one. Preserve
 * AA on hardware, unrecognised adapters, and explicit Best launches. */
function defaultAA(canvas:HTMLCanvasElement){
  const test=canvas.ownerDocument?.createElement('canvas');
  if(!test)return true;
  test.width=test.height=1;
  let gl:WebGL2RenderingContext|null=null;
  try{
    gl=test.getContext('webgl2',{powerPreference:'high-performance'});
    return !gl||!softwareGL(gl);
  }catch{return true;}
  finally{gl?.getExtension('WEBGL_lose_context')?.loseContext();}
}

export function createView(canvas: HTMLCanvasElement, shared?: THREE.WebGLRenderer, best=false,water?:AudioApi['water']): View & Bench {
  let gl: THREE.WebGLRenderer; try { gl = shared ?? new THREE.WebGLRenderer({ canvas, antialias: best||defaultAA(canvas), powerPreference: 'high-performance' }); } catch { throw new Error('The zoo is drawn with WebGL 2, and this browser does not offer it. Turn on hardware acceleration in the browser settings, or try another browser.'); }
  if (!shared) rememberUnpack(gl.getContext() as WebGL2RenderingContext, canvas);
  const chip = gl.getContext() as WebGL2RenderingContext, media = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches, coarse = media('(pointer: coarse)'), still = media('(prefers-reduced-motion: reduce)');
  // Software WebGL can spend several seconds compiling and drawing the first
  // shadow maps. Start with the lighter shaders there. Best remains available.
  const software = softwareGL(chip);
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.info.autoReset = false; gl.setClearColor('#BFE3EA'); gl.debug.checkShaderErrors = false;  // asking for the log stalls the first use of every shader
  let stage: Stage | null = null, studio: Studio | null = null, quality: 'auto' | 'high' | 'low' | 'crowd' = 'auto', pace = new Pace(1, !software), overlay: OverlayId = 'none', mood: LightId = 'day', grid = false, ghost: Ghost | null = null, chase: Ref | null = null, last = 1, width = 1, height = 1, came = NaN, spent = 0, held = false, probe: WebGLSync | null = null, glance = 0;
  const v = new THREE.Vector3(), ray = new THREE.Ray();
  const demand = new FrameDemand();
  // Automatic starts with the park sheet. Upgrade once for a wildlife
  // close-up, keep it across pans, and let a new park start small again.
  const coats = (close: boolean, redraw?: () => void) => {
    const full = quality === 'high' || (quality === 'auto' && close);
    const before = patternTexture.uniforms.uPlate.value;
    void patternTexture.select(full && gl.capabilities.maxTextureSize >= fullPatternSize).then(() => {
      if (before === patternTexture.uniforms.uPlate.value) return;
      demand.wake();
      if (patternTexture.detailed) redraw?.();
    });
  };
  const closePattern = () => stage?.rig.close && chase?.type === 'animal' &&
    patterned(stage.sim.d.byId.animal(chase.id)?.species);
  let firstFrame = false;
  /** Device pixels to a CSS pixel when `fresh` last looked. */
  let ratioSeen = 0;
  let screenRect:DOMRect|undefined;
  const resize = () => {
    screenRect=undefined;
    demand.wake();
    width = Math.max(1, canvas.clientWidth); height = Math.max(1, canvas.clientHeight);
    // A close-up has a smaller draw list, so keep the detail in fur and leaves.
    const ratio = stage?.rig.close ? Math.max(pace.now.dots, Math.min(1, 1920 / Math.max(width, height))) : stage?.quick ? parkDensity(width,height,pace.now.dots) : pace.now.dots;
    gl.setPixelRatio(ratio); gl.setSize(width, height, false);
    if (stage) { stage.dense = ratio; stage.rig.resize(width, height); }
  };
  /** Start again from what this device should manage, or put into effect a change of pace. */
  const fresh = () => { ratioSeen = window.devicePixelRatio || 1; pace = new Pace(sharpness({ ratio: ratioSeen, coarse, width: window.innerWidth, height: window.innerHeight }), quality === 'high' || (quality === 'auto' && !software)); if ((quality === 'auto' && software) || quality==='crowd') pace.least(); suit(); }, suit = () => {
    const step=pace.now;
    stage?.afford(stage.quick?{...step,plain:Math.max(115,step.plain),shadows:false,bare:true}:step, coarse ? 1024 : 2048);
    resize();
  };
  const local = (x: number, y: number): [number, number] => { const r = canvas.getBoundingClientRect(); return [((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2]; };
  const screen = (x: number, up: number, y: number) => { const r = screenRect??=canvas.getBoundingClientRect(); v.set(x, up, y).project(stage!.rig.camera); return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height }; };
  const beam = (nx: number, ny: number): Beam => { const r = stage!.rig, hw = r.span / 2, hh = hw / r.aspect; v.copy(r.camera.position).addScaledVector(r.right, nx * hw).addScaledVector(r.up, ny * hh); ray.origin.copy(v); ray.direction.copy(r.toEye).negate(); return { ox: v.x, oy: v.y, oz: v.z, dx: ray.direction.x, dy: ray.direction.y, dz: ray.direction.z }; };
  /** When nothing is hit squarely, take the closest creature within a fingertip. */
  const nearby = (nx: number, ny: number): Ref | null => {
    const s = stage!, st = s.sim.state, w = st.world, px = width / s.rig.span; let best: Ref | null = null, near = 1;
    const test = (type: Ref['type'], id: number, x: number, up: number, y: number, body: number) => { v.set(x, up, y).project(s.rig.camera); const reach = Math.max(11, Math.min(26, body * px * 0.5)), k = Math.hypot((v.x - nx) * width, (v.y - ny) * height) / 2 / reach; if (k < near) { near = k; best = { type, id }; } };
    for (const a of st.animals) { const [x, y] = s.brink.at(a, last), z = SPECIES[a.species]?.size ?? 0.6; test('animal', a.id, x, groundY(w, x, y) + s.brink.height(a,last) + z * 0.3, y, z); }
    for (const n of s.nests.spots()) test('animal', n.id, n.x, n.y + n.r * 0.2, n.z, n.r * 2);
    for (const g of st.guests) { if (g.journey && g.journey.car>=0) continue; const x = lerp(g.px, g.x, last), y = lerp(g.py, g.y, last); test('guest', g.id, x, groundY(w, x, y) + 0.3, y, 0.42); }
    for (const p of st.staff) { const at = s.where({ type: 'staff', id: p.id }, last)!; test('staff', p.id, at.x, at.y + 0.3, at.z, 0.42); }
    return best;
  };
  // Only stationary management views on a software renderer. Moving
  // ghosts stay live over the captured scene. A cutaway, close-up,
  // recolouring preview or photograph always redraws the actual park.
  let glass:THREE.PerspectiveCamera|undefined;
  const draw = (dt: number, paused = false) => {
    const s = stage!, { scene, rig, ground } = s;
    const w = canvas.width, h = canvas.height;
    // three.js sends changed buffers and bones to the chip once for each number in this count, and it gives the lamp's pass the number the next picture begins with. A picture after one that drew the shadow map would be drawn from the buffers of the one before: a frame, or a still that has just put its fades right.
    gl.info.render.frame++;
    if(glass){
      s.park?.hide();
      s.outdoorSky?.update(s.mood.now);
      s.water.overview(false);
      glass.aspect=w/h;glass.updateProjectionMatrix();glass.updateMatrixWorld();
      ground.show(gl,glass,w,h,dt,true);
      gl.render(scene,glass);
      return;
    }
    snap(rig.camera, w, h);
    const direct=s.quick;
    if (s.quick && s.park && dt>0) {
      try { s.park.render(gl,w,h,!s.marks.previewModels); return; }
      catch (error) {
        console.warn('Returning to WebGL park view',error);
        s.park.dispose(); s.park=null; s.quick=false; suit();
      }
    }
    if(!direct)s.park?.hide();
    // Still photographs and the fallback renderer use the merged animal mesh.
    if(direct)s.herd.gather(s.cull.level,s.rig.width/s.rig.span*s.dense/s.cull.plain,s.shadows);
    // During an animated zoom or turn the expensive paint would survive
    // for a single frame. Keep the normal grid, ghosts and stills exact.
    const movingPaint = (software || pace.now.bare) && dt > 0 && rig.changingLens && !grid && !ghost && overlay === 'none';
    const paint=()=>ground.show(gl,rig.camera,w,h,dt,movingPaint);
    const plain=!!software&&!held&&!!pace.now.bare&&!rig.close&&s.cull.level===2&&w*h<2304000;
    // Selection rings stay live. Only a change to a sightline (including
    // the fade back after deselecting) needs a fresh landscape behind them.
    const cache=plain&&!rig.moving&&ghost?.kind!=='paint'&&overlay==='none'&&!s.cutaway&&
      !s.plants.fading&&!s.houses.fading&&dt>0;
    s.water.overview(plain&&dt>0&&overlay==='none'&&w/rig.span<46);
    if(!cache)paint();
    const mirror = s.water.reflections;
    // The reflection reuses the shadow texture. On the first drawing it
    // must already have a depth attachment for the shader's shadow sampler.
    const plate = s.sun.light.shadow.map;
    if (plate && s.sun.light.shadow.needsUpdate && mirror.tiles.length) gl.initRenderTarget(plate);
    mirror.draw(gl, scene, rig, dt, !s.shade.u.uPlain.value && !ground.u.uOverOn.value);
    if (!cache) {
      if (!plain) s.backdrop?.drop();
      else s.backdrop?.invalidate();
      gl.render(scene, rig.camera);
      return;
    }
    const v = s.sim.d.versions;
    const stamp = [s.sim.edits, v.terrain, v.paths, v.props, v.barriers, v.buildings, v.exhibits, s.transit.lightVersion, ground.canopy.texture.version, grid, s.mood.stamp, s.sky.damp].join('/');
    const saved = s.backdrop ??= new Backdrop(scene, new Set([ground.material, s.stuff.plant, s.stuff.solid]),0,{ground:ground.material,plant:s.stuff.plant});
    saved.draw(gl, rig.camera, w, h, stamp, dt, s.shade.clouds / 0.16,paint,rig.still?.35:1);
  };
  /** How long the drawing of this frame takes, seen from outside: a flag is put behind it in the queue, and looked at until it comes up. While frames are late it is asked of every frame, and of one in eight while the picture might be made dearer again. */
  const watch = (start: number) => {
    if (probe || !(pace.wondering || (!held && pace.curious && !(++glance & 7)))) return; probe = chip.fenceSync(chip.SYNC_GPU_COMMANDS_COMPLETE, 0); chip.flush();
    const look = () => { if (!probe) return; const r = chip.isContextLost() ? chip.WAIT_FAILED : chip.clientWaitSync(probe, 0, 0), took = (performance.now() - start) / 1000; if (r === chip.TIMEOUT_EXPIRED && took < 2) { setTimeout(look, 2); return; } chip.deleteSync(probe); probe = null; spent = Math.max(spent, took); }; if (probe) setTimeout(look, 0);
  };
  /** The animal on a sign: the ready-made picture if there is one, else its portrait drawn here. */
  let ready: HeadShot = async () => null;
  const head: HeadShot = async id => { const have = await ready(id); if (have) return have; const url = view.portrait('species', id, 192); if (!url) return null; const img = new Image(); img.src = url; await img.decode(); return img; };
  const NONE: Pick = { tile: null, fx: 0, fy: 0, edge: -1, ref: null };
  function crowded(s:Stage) {
    if (held || glass || s.rig.close || s.touring || !(quality==='crowd' || (quality==='auto' && ((software && s.sim.state.guests.length>=250) || inGrounds(s.sim.state)>=(s.quick?3500:4500))))) return false;
    if (s.park===undefined) {
      try { s.park=ParkPass.create(s); }
      catch { s.park=null; }
    }
    return !!s.park;
  }
  const rate=new FrameRate();
  const pauseRate=()=>rate.pause();
  const view: View = {
    frameRate:()=>rate.read(),
    thumbnail:()=>stage?.quick&&stage.park?stage.park.thumbnail():'',
    setSim(sim, opening, mapFirst = false) {
      rate.reset();
      if (!shared) coats(false);
      glass=undefined;
      const old = stage, w = sim.state.world, next = new Stage(sim, still, head, () => demand.wake()); ghost = null; chase = null;
      next.rig.resize(width, height); firstFrame = true;
      // Follow the actual spray, including a turn in the wildlife camera.
      // A shared title scene or a still for a postcard stays quiet.
      if(water)next.animals.onWater=(cue,x,up,z,length)=>{
        if(next.print||next!==stage)return;
        const r=next.rig;
        v.set(x,up,z).project(r.camera);
        const edge=Math.max(Math.abs(v.x),Math.abs(v.y));
        if(edge>=1.18)return;
        const gain=clamp((1.18-edge)*3,0,1)/(1+.056*Math.max(0,r.span-9));
        water(cue,length,clamp(v.x*.79,-.85,.85),gain);
      };
      if (opening) next.rig.openAt(opening.x, groundY(w, opening.x, opening.y), opening.y, opening.span,opening.rot);
      else if (old && old.sim.state.world.w === w.w && old.sim.state.world.h === w.h) next.rig.place(old.rig.x, old.rig.y, old.rig.span, old.rig.rot); else next.rig.place(w.w / 2, w.h / 2, HOME_SPAN);
      next.mood.set(mood, true); next.marks.setOverlay(overlay); next.ground.u.uGrid.value = grid ? 1 : 0; stage = next;
      // What the last park cost says little about this one. The picture may be a step dearer from the start: shaders are built here anyway.
      next.quick=crowded(next);
      const st = sim.state; if (!held) pace.reopen(st.props.length + st.animals.length * 4 + st.buildings.length * 8 + st.guests.length); suit();
      // For a normal opening keep shaders shared with the previous park.
      // A map opening only needs the rig and listeners. The first visible
      // 3D frame will build the scene around the location the player chose.
      if (!mapFirst&&!next.quick) {
        next.frame(0, 1, null, null);
        gl.compile(next.scene, next.rig.camera);
        next.ground.sheet.compile(gl, next.rig.camera);
      }
      old?.dispose(); gl.renderLists.dispose(); resize();
      if (!mapFirst&&!next.quick) carve(250);
      pace.pause();
    },
    passageAnimal(cx,cy){
      if(!stage||!glass)return;
      const r=canvas.getBoundingClientRect();
      ray.origin.copy(glass.position);
      ray.direction.set((cx-r.left)*2/r.width-1,1-(cy-r.top)*2/r.height,.5).unproject(glass).sub(ray.origin).normalize();
      return stage.animals.pick(ray)?.id;
    },
    passageEye({x,y,across,height,yaw,pitch,fov,outdoors}:PassageEye){
      if(!stage)return;
      const w=stage.sim.state.world,base=groundY(w,x,y),tank=stage.sim.d.exhibitAt[Math.floor(y)*w.w+Math.floor(x)];
      const q=stage.sim.d.byId.exhibit(tank);
      stage.touring=true;
      if(outdoors)stage.outdoorSky??=walkSky(stage.scene);
      const eye=glass??=new THREE.PerspectiveCamera(71,1,.021,58);
      // A paused tour still delivers input frames. Let a still view sleep.
      const target=-Math.PI*.5-yaw;
      if(Math.abs(x-eye.position.x)+Math.abs(y-eye.position.z)+Math.abs(base+height-eye.position.y)+
          Math.abs(eye.fov-fov)+Math.abs(eye.rotation.x-pitch)+Math.abs(eye.rotation.y-target)<1e-7)return;
      eye.position.set(x,base+height,y);
      eye.fov=fov;
      eye.rotation.set(pitch,target,0,'YXZ');
      stage.shade.u.uBelow.value.set(+!across,+across,base,outdoors?-1:1-(q?.waterQuality??100)/100);
      if(Math.hypot(stage.rig.x-x,stage.rig.y-y)>.48)stage.rig.place(x,y,20);
      demand.wake();
    },
    frame(dt, alpha, paused = false, covered = false) {
      screenRect=undefined;
      const step = Math.min(0.1, Math.max(0, dt)), start = performance.now(), gap = (start - came) / 1000; came = start; last = alpha; gl.info.reset();
      if (!stage) { gl.clear(); return; }
      if (covered||paused||document.hidden)rate.pause();
      else rate.sample(start,stage.quick?stage.park?.stats.draws:undefined);
      // Zooming the browser, or moving to another screen, changes how many dots there are to fill.
      if (!held && (window.devicePixelRatio || 1) !== ratioSeen) fresh();
      else if (canvas.clientWidth !== width || canvas.clientHeight !== height) resize();
      // A full-screen plan can stay interactive on a large running zoo.
      // Keep timing and dimensions current, then draw on the first frame back.
      if (covered) { stage.park?.cancel(); spent = 0; demand.wake(); return; }
      if (!demand.take(step, paused, stage.sim.edits, stage.rig.settling || stage.faces.active || stage.mood.turning)) {
        // Simplifying models can outlast the glide to a large park. These
        // copies make future frames cheaper, but the current one is complete.
        if (wanted()) carvePark(stage.quick ? 1 : 4);
        stage.prepareNearby();
        spent = 0;
        return;
      }
      if (!held && pace.tick(gap, Math.max(spent, probe ? gap : 0), wanted())) suit(); spent = 0;
      firstFrame = false; carved();
      // Cutting plain copies is work for later frames and none of the drawing of this one.
      const quick=crowded(stage);
      if(quick!==stage.quick) { stage.quick=quick; suit(); }
      stage.frame(step, alpha, ghost, chase); draw(step, paused);
      if(stage.quick && performance.now()-start<12)stage.prepareNearby();
      const cut = carved(); spent = Math.max(0, (performance.now() - start - cut) / 1000); watch(start + cut);
    },
    resize,
    pick(cx, cy) {
      if (!stage) return NONE;
      const s = stage, { sim } = s, w = sim.state.world, [nx, ny] = local(cx, cy), b = beam(nx, ny), g = hitGround(w, b); if (!g) return NONE;
      const fences = s.ground.relief.flow?.fences;
      let fx = g.x, fy = g.y, wet = 0, depth = g.t;
      for (const t of s.water.tanks) { const top = (t.level - b.oy) / b.dy, e = enterTank(b, w, t.tiles, top, g.t, fences); if (e && (!wet || e.t < depth)) { wet = t.id; depth = e.t; fx = e.x; fy = e.y; } }
      s.hover = { x: fx, y: g.up, z: fy };
      if (fences) [fx, fy] = fences.grid(fx, fy);
      const tx = Math.floor(fx), ty = Math.floor(fy), on = inside(w, tx, ty); let ref: Ref | null = null;
      const an = s.animals.pick(ray), pe = s.people.pick(ray), who = an && (!pe || an.distance <= pe.distance) ? { ref: { type: 'animal', id: an.id } as Ref, at: an.distance } : pe ? { ref: { type: pe.type, id: pe.id } as Ref, at: pe.distance } : null, house = s.pickBuilding(b, depth + .05, wet, g.t + .05), eggs = s.nests.pick(b);
      // Creatures come first, unless a wall stands in front of them or a roof over them.
      if (who && (!house || who.at < house.t + (house.open ? 0.6 : 0.12))) ref = who.ref;
      // Eggs lead to their mother. In a nest that the player built the eggs are aimed at, and the rest of it is the building.
      else if (eggs && (!house || eggs.built === house.id || eggs.t < house.t)) ref = { type: 'animal', id: eggs.id }; else if (house) ref = { type: 'building', id: house.id }; else ref = nearby(nx, ny);
      if (!ref) { const e = wet || (on ? sim.d.exhibitAt[ty * w.w + tx] : 0); if (e) ref = { type: 'exhibit', id: e }; }
      const line=s.transit.hit(b, Math.min(depth,house?.t??Infinity,who?.at??Infinity));
      return { ...(line ? {line}:{}), tile: on ? { x: tx, y: ty } : null, fx, fy, edge: nearestEdge(w, fx, fy), ref };
    },
    pan(dx, dy) { demand.wake(); chase = null; stage?.rig.pan(dx, dy); },
    zoomBy(f, cx, cy) { demand.wake(); if (!stage) return; if (cx === undefined || cy === undefined) stage.rig.zoomBy(f); else { const [nx, ny] = local(cx, cy); stage.rig.zoomBy(f, nx, ny); } },
    orbit(dx,dy) { demand.wake(); stage?.rig.orbit(dx,dy); },
    rotate(d) { demand.wake(); stage?.rig.rotate(d); },
    focus(x, y, zoom, rot) {
      demand.wake(); chase = null;
      if (!stage) return;
      // The UI can refine the starting point once the toolbars have been
      // measured. All those adjustments belong to the same first picture.
      const { rig, sim } = stage, up = groundY(sim.state.world, x, y);
      if (firstFrame) rig.openAt(x, up, y, zoom ?? rig.span, rot);
      else rig.focus(x, up, y, zoom);
    },
    portraitInset(fraction) {
      if(stage?.rig.close){stage.rig.inset=Math.max(0,Math.min(.38,fraction));demand.wake();}
    },
    follow(ref, closeUp = false) {
      demand.wake(); chase = ref;
      if (!stage) return;
      const before = stage.rig.close;
      stage.closeUp(!!ref && closeUp);
      if (quality === 'auto' && closePattern()) coats(true);
      if (before !== stage.rig.close) resize();
      if (!ref) stage.rig.follow(null);
    },
    station(kind,color,roof) { return (studio ??= new Studio(gl)).vehicle(kind,color,roof??'classic'); },
    vehicle(kind,color) { return (studio ??= new Studio(gl)).vehicle(kind,color); },
    previewLine(plan,id) { demand.wake(); stage?.transit.preview(plan,id); },
    rideLine(id,car=0,previewTick) { demand.wake(); chase=null; if(stage) stage.transit.ride=id===null ? null : {id,car,previewTick}; },
    setGhost(g) { if (g !== ghost) demand.wake(); ghost = g; stage?.marks.setGhost(g); },
    setOverlay(o) { demand.wake(); overlay = o; stage?.marks.setOverlay(o); },
    select(ref) { demand.wake(); if (stage) stage.marks.selected = ref; },
    cutaway(on) { demand.wake(); if (stage) stage.cutaway = on; },
    light(id, atOnce = false, seconds) { demand.wake(); mood = id; stage?.mood.set(id, atOnce, seconds); },
    showGrid(on) { demand.wake(); grid = on; if (stage) stage.ground.u.uGrid.value = on ? 1 : 0; },
    heads(from) { ready = from; },
    portrait(kind, id, px) { return (studio ??= new Studio(gl)).take(kind, id, px); },
    study(model,turn,px=600,light,redraw){
      if (quality === 'auto' && px > 600 && !patternTexture.detailed && patterned(model.species)) coats(true,redraw);
      return (studio ??= new Studio(gl)).study(model,turn,px,light);
    },
    workshop(b, turn, px = 512, light) { return (studio ??= new Studio(gl)).workshop(b, turn, px, stage?.sim.state.zooName ?? 'Zoo', stage?.sim.state.colors, light); },
    design(print, px, station, residents, light, map, plant) { return (studio ??= new Studio(gl)).design(print, px, stage?.sim.state.colors, station === undefined ? undefined : stage?.transit.model(station), residents, light, map, plant); },
    stationPoint(id,index){
      const line=stage?.transit.fleets.get(id)?.layout;
      const p=line?.stations[index];
      return p?screen(p.x,p.up+(line!.line.kind==='gondola'?1.45:1.13),p.z):undefined;
    },
    project(x, y, up = 0) { const lines = stage?.ground.relief.flow?.fences; if (lines) [x, y] = lines.at(x, y); return stage ? screen(x, groundY(stage.sim.state.world, x, y) + up, y) : { x: 0, y: 0 }; },
    animalBounds(id) { return stage?.animals.screenBox(id, screen) ?? null; },
    rememberView() {
      const scene=stage;
      if (!scene) return ()=>{};
      const {x,y,span,rot}=scene.rig;
      return ()=>{
        if (stage!==scene) return;
        scene.rig.place(x,y,span,rot);
        // The returned report may cover the zoo and defer drawing. Align
        // pick rays and projections to the same pixels as the last frame.
        if(canvas.width&&canvas.height)snap(scene.rig.camera,canvas.width,canvas.height);
        demand.wake();
      };
    },
    center() { if (!stage) return { x: 0, y: 0, zoom: 30, rot: 0 }; const r = stage.rig, g = hitGround(stage.sim.state.world, beam(0, 0)); return { x: g ? g.x : r.x, y: g ? g.y : r.y, zoom: r.span, rot: r.rot }; },
    snapshot(fullSize = false, light = mood) {
      if (!stage) return '';
      // Another light for this picture alone, or the one the zoo is still on its way to.
      const { mood: held, rig } = stage, lent = light !== mood || held.turning, back = held.hold(); if (lent) { held.set(light, true); if (!rig.close) stage.frame(0, last, null, chase); }
      // A foreground tree or fence caught half way through its fade would be printed as a ghost. The next frame puts the fade back.
      if (stage.rig.close) { stage.print = true; try { stage.frame(0, last, null, chase); } finally { stage.print = false; } }
      // Render one clean frame and leave a placement in progress exactly as it was.
      const guides = [...stage.marks.guides, stage.faces.bubbles], visible = guides.map(o => o.visible);
      const u = stage.ground.u, uniforms = [u.uGrid, u.uOverOn, stage.shade.u.uWear], values = uniforms.map(v => v.value);
      const ratio = gl.getPixelRatio();
      try {
        // Redraw prints from the scene, including on machines playing at reduced resolution.
        if (fullSize) gl.setPixelRatio(Math.max(ratio, Math.min(2.5, 2160 / Math.max(width, height))));
        for (const o of guides) o.visible = false;
        for (const v of uniforms) v.value = 0;
        draw(0);
        const k = Math.min(1, (fullSize ? 2560 : 960) / Math.max(canvas.width, canvas.height));
        if (k === 1) return canvas.toDataURL('image/jpeg', fullSize ? 0.96 : 0.86);
        const c = document.createElement('canvas');
        c.width = Math.round(canvas.width * k); c.height = Math.round(canvas.height * k);
        const g = c.getContext('2d');
        if (!g) return '';
        g.drawImage(canvas, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', fullSize ? 0.96 : 0.86);
      } finally {
        if (gl.getPixelRatio() !== ratio) gl.setPixelRatio(ratio);
        demand.wake(); if (lent) back();
        guides.forEach((o, i) => { o.visible = visible[i]; });
        uniforms.forEach((v, i) => { v.value = values[i]; });
      }
    },
    softwareGraphics:software,
    quality(q) { if (quality !== q) { quality = q; coats(!!closePattern()); fresh(); } },
  };
  // The browser may take the graphics context away and give it back. three.js rebuilds everything it holds; the picture is asked for again at full size.
  const lost=(e:Event)=>e.preventDefault();
  const restored=()=>{stage?.ground.sheet.drop();stage?.water.reflections.dispose();stage?.backdrop?.drop();suit();};
  document.addEventListener('visibilitychange',pauseRate);
  canvas.addEventListener('webglcontextlost',lost);
  canvas.addEventListener('webglcontextrestored',restored);
  fresh();
  const bench: Omit<Bench, 'info'> = {
    // Only one view draws at a time. Reuse the context, compiled programs
    // and headshot library, while each view keeps its own scene and camera.
    hidePark(){ stage?.park?.hide(); demand.wake(); },
    borrow(){
      bench.hidePark();
      const visitor=createView(canvas,gl);
      visitor.heads?.(ready);
      visitor.quality(quality);
      return visitor;
    },
    release(){
      document.removeEventListener('visibilitychange',pauseRate);
      canvas.removeEventListener('webglcontextlost',lost);
      canvas.removeEventListener('webglcontextrestored',restored);
      if(probe){chip.deleteSync(probe);probe=null;}
      stage?.dispose();stage=null;
      studio?.dispose();studio=null;
      gl.renderLists.dispose();
      if(!shared)gl.dispose();
    },
    gl, parkStats:()=>stage?.quick?stage.park?.stats:undefined, scene: () => stage?.scene ?? null, herdDetail:()=>stage?.herd.detail(), hold(step) { held = step >= 0; carveInline(held); if (held) { pace.at = Math.min(step, pace.steps.length - 1); suit(); } return pace.now; } };
  return Object.defineProperty(Object.assign(view, bench), 'info', { get: () => gl.info }) as View & Bench;
}
