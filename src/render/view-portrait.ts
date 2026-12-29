// Pictures of single things for the interface, taken with the game's own renderer into one small target.
import * as THREE from 'three';
import type { Sim, SpeciesId, PropId, BuildingId, BarrierId, PathId, TerrainId, StaffRole, GuestMember, View, World, GameState, ZooColors } from '../core/types.ts';
import { TERRAIN_IDS, PATH_IDS, BARRIER_IDS, PROP_IDS, BUILDING_IDS, SPECIES_IDS } from '../content/ids.ts';
import { LANDSCAPES } from '../content/wilds.ts';
import { TERRAIN } from '../content/terrain.ts';
import { edgeCount, hEdge } from '../core/grid.ts';
import { AnimalRenderer } from './animals.ts';
import type { AnimalStudy, ModelProjection, ModelResident } from '../core/types.ts';
import { studyModel } from './view-study.ts';
import { PeopleRenderer } from './people.ts';
import { Shade, GLSL_NOISE, GLSL_CAUSTIC } from './view-shade.ts';
import { Ground } from './view-ground.ts';
import { Water } from './view-water.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { diorama, type PlantDetail } from './view-diorama.ts';
import { snap } from './view-sheet.ts';
import { wrap } from './view-batch.ts';
import { barrierShape, buildingShape, propShape, Stuff } from './view-objects.ts';
import { fillLights, keyLight } from './view-light.ts';
import { station, vehicle } from './models-transit.ts';
import { lift } from './models-guideway.ts';
import type { ModelLight } from '../core/types.ts';
import { LOOKS } from './view-mood.ts';
import { Kit } from './kit.ts';
import { GLSL_SEABED, GLSL_SURFACE, GLSL_TERRAIN, details } from './view-surface.ts';
import { TABLE_SOIL } from './view-exhibit-ground.ts';
import { PAVING, PATH_MATH } from './view-paving.ts';
import type { TransportKind, PaintId, StationRoof } from '../core/types.ts';
import { coatOf, isPaint, PAINTS } from '../content/paints.ts';
import type { Building } from '../core/types.ts';
import type { Metal } from '../content/awards.ts';
import { housePlan } from './models-workshop.ts';
import { shopSign, shopTitle } from './view-signs.ts';
import { paintedColors } from './models-paint.ts';

type Kind = Parameters<View['portrait']>[0];
/** A guest may come with who it is, as guest:kind:look:party, and then has its own face and clothes. */
const sitter = (id: string): [StaffRole | 'guest', GuestMember?, number?] => { const [role, kind, look, party] = id.split(':'); return kind ? ['guest', { kind: kind as GuestMember['kind'], look: Number(look) || 0 }, Number(party) || 0] : [role as StaffRole | 'guest']; };
const ROLES = ['keeper', 'aquarist', 'paleontologist', 'vet', 'groundskeeper', 'educator', 'guest'];
export const KNOWN: Record<Kind, readonly string[]> = { species: SPECIES_IDS, prop: PROP_IDS, building: BUILDING_IDS, barrier: BARRIER_IDS, staff: ROLES, path: PATH_IDS, terrain: TERRAIN_IDS };
// Where the camera stands. Animals are seen nearly side on, everything else from the front corner.
const EYE: Record<Kind, [number, number, number]> = { species: [0.42, 0.3, 0.86], prop: [0.5, 0.42, 0.8], building: [0.62, 0.56, 0.86], barrier: [0.42, 0.42, 0.86], staff: [0.42, 0.24, 0.86], path: [-0.7, 0.72, 0.7], terrain: [-0.7, 0.72, 0.7] };
const toLinear = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const toByte = (v: number) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055));

export class Studio {
  private readonly scene = new THREE.Scene(); private readonly holder = new THREE.Group(); private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  private readonly fills:ReturnType<typeof fillLights>;
  private readonly sun: THREE.DirectionalLight; private readonly shade = new Shade(); private readonly stuff = new Stuff(this.shade, true);
  private readonly mat = this.stuff.solid; private readonly leaf = this.stuff.plant; private readonly lit = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly soil = new THREE.MeshLambertMaterial({ vertexColors:true,side:THREE.DoubleSide });
  private readonly pane = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
  private target: THREE.WebGLRenderTarget | null = null; private sheet: HTMLCanvasElement | null = null; private bytes = new Uint8Array(0);
  private animals: AnimalRenderer | null = null; private people: PeopleRenderer | null = null; private readonly done = new Map<string, string>(); private readonly blocks = new Map<number, { sim: Sim; root: THREE.Group; ground: Ground; water: Water }>();
  constructor(private gl: THREE.WebGLRenderer) {
    this.sun = keyLight(this.scene, 512, 2); this.fills=fillLights(this.scene); this.scene.add(this.holder);
    this.sun.position.set(-6, 8.5, 4.4); this.sun.shadow.camera.near = 0.5; this.sun.shadow.camera.far = 24;
    this.soil.onBeforeCompile=shader=>{
      shader.uniforms.uNoise=this.shade.u.uNoise;
      shader.uniforms.uTime=this.shade.u.uTime;
      Object.assign(shader.uniforms, details);
      shader.vertexShader='attribute float aRoad; attribute float aBank; varying float vBank; varying vec2 vPoint; flat varying float vRoad;\n'+
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPoint=position.xz; vRoad=aRoad; vBank=aBank;');
      shader.fragmentShader='#define IN_MODEL\nvarying float vBank; varying vec2 vPoint; flat varying float vRoad;\n'+GLSL_NOISE+'uniform float uTime;\n'+GLSL_CAUSTIC+GLSL_SURFACE+GLSL_TERRAIN+GLSL_SEABED+PATH_MATH+PAVING+
        shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float pixel=max(length(fwidth(vPoint))*.6,1e-4);
          if(vRoad>=0.) diffuseColor.rgb=paving(int(vRoad),vPoint,0.,pixel,diffuseColor.rgb);
          else { ${TABLE_SOIL} }`);
    };
    this.shade.u.uWind.value = 0; this.shade.u.uTime.value = 3; this.shade.u.uLamp.value.set(-0.8, 0.6);
    this.shade.season({ startMonth: 6, tick: 300, climate: 'temperate' } as GameState);
  }
  take(kind: Kind, id: string, px = 128): string {
    const size = Math.max(16, Math.min(512, Math.round(px))), key = `${kind}:${id}:${size}`, have = this.done.get(key); if (have !== undefined) return have;
    if (!KNOWN[kind]?.includes(id.split(':')[0]) || this.gl.getContext().isContextLost()) return '';
    const clear: (() => void)[] = []; let url = '';
    this.pose(kind, id, clear);
    try { url = this.shoot(kind, size); } finally { this.holder.clear(); for (const c of clear) c(); }
    if (!id.startsWith('guest:')) this.done.set(key, url); return url;
  }
  vehicle(kind:TransportKind,color:PaintId,roof?:StationRoof|'classic') {
    const key='transport-'+kind+'-'+color+'-'+(roof??'car'), have=this.done.get(key);
    if(have) return have;
    const g=roof?station(kind,PAINTS[color].hex,true,roof==='classic'?undefined:roof):vehicle(kind,PAINTS[color].hex), mat=new THREE.MeshLambertMaterial({vertexColors:true});
    try {
      const o=new THREE.Mesh(g,mat);
      o.castShadow=o.receiveShadow=true;
      this.holder.add(o);
      this.holder.rotation.y=.28;
      const url=this.shoot('building',172);
      this.done.set(key,url);
      return url;
    } finally { this.holder.rotation.y=0; this.holder.clear(); mat.dispose(); g.dispose(); }
  }
  /** Use the park's lamp, sky and bounce colours on the turntable.
   * Studio fills are a little softer at sunset. Always restore daylight
   * before the renderer is given back to the catalog and its thumbnails. */
  private lighting(id:ModelLight){
    const l=LOOKS[id],{sky,fill}=this.fills,u=this.shade.mood;
    this.sun.color.setRGB(...l.key);this.sun.intensity=Math.min(l.power,4.25);
    sky.color.setRGB(...l.sky);sky.groundColor.setRGB(...l.soil);sky.intensity=l.skyPower;
    fill.color.setRGB(...l.fill);fill.intensity=l.fillPower;
    u.uLamps.value=l.lamps;u.uDusk.value=l.dusk;
    u.uExtra.value.set(...l.extra);u.uAqua.value.set(...l.aqua);
    u.uMood.value=id==='day'?0:1;
  }
  private preview(kind:Kind,px:number,points:THREE.Vector3[]|undefined,id:ModelLight='day',map?:(project:ModelProjection)=>void,detail?:PlantDetail){
    if(id==='day')return this.shoot(kind,px,points,id,map,detail);
    this.lighting(id);
    try{return this.shoot(kind,px,points,id,map,detail);}
    finally{this.lighting('day');}
  }
  private lastStudy?:{key:string;model:ReturnType<typeof studyModel>};
  study(look:AnimalStudy,turn:number,size:number,light?:ModelLight){
    if(this.gl.getContext().isContextLost())return '';
    const key=JSON.stringify(look);
    if(!this.lastStudy || this.lastStudy.key!==key){
      this.lastStudy?.model.dispose();
      const renderer=this.animals??=new AnimalRenderer(new THREE.Scene());
      this.lastStudy={key,model:studyModel(renderer,look)};
    }
    const {root}=this.lastStudy.model;
    root.rotation.y=turn; this.holder.add(root);
    try {return this.preview('species',Math.min(960,Math.max(32,Math.round(size))),undefined,light);}
    finally {this.holder.remove(root);}
  }
  /** A turntable for the workshop. Share the renderer, paints, cast
   * shadows and model with the park without caching the player's edits. */
  workshop(b: Pick<Building,'def'|'facade'|'paint'>, turn: number, px: number, zoo: string, colors?: ZooColors, light?: ModelLight): string {
    if (this.gl.getContext().isContextLost()) return '';
    const clear: (()=>void)[] = [], shape = buildingShape(b.def,b.facade), paint = coatOf({colors},b);
    try {
      for (const g of [shape.body,shape.spin]) {
        const o = this.put(g,this.mat,clear);
        if (o && g && paint.some(Boolean)) o.geometry.setAttribute('color',paintedColors(g,...paint));
      }
      this.put(shape.glow,this.lit,clear); this.put(shape.glass,this.pane,clear);
      if (b.facade) {
        const {sign,gate} = housePlan(b.def), sheet = document.createElement('canvas');
        sheet.width = 1024; sheet.height = 256;
        const ctx = sheet.getContext('2d');
        if (ctx) {
          shopSign(ctx,shopTitle(b.def,b.facade,zoo),paint[0],sign.w/sign.h,sheet.width);
          const map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace;
          const material = new THREE.MeshBasicMaterial({map}), board = new THREE.PlaneGeometry(sign.w,sign.h);
          clear.push(()=>{ board.dispose(); material.dispose(); map.dispose(); });
          for (const s of gate ? [-1,1] : [1]) {
            const o = new THREE.Mesh(board,material); o.rotation.y = s>0 ? 0 : Math.PI;
            o.position.set(0,sign.y,sign.z*s); this.holder.add(o);
          }
        }
      }
      if(light){
        // A tiled base lets the player read the footprint as the facility
        // turns. The material and all geometry stay inside this preview.
        const k=new Kit(),{w,d}=housePlan(b.def);
        k.box(w+.11,.102,d+.11,'#553722',{p:[0,-.089,0]});
        k.box(w+.13,.025,d+.13,'#d7a649',{p:[0,-.046,0]});
        k.box(w+.09,.031,d+.09,'#32604a',{p:[0,-.021,0]});
        for(let x=0;x<w;x++)for(let z=0;z<d;z++)
          k.box(.988,.018,.988,(x+z)%2?'#dfcda5':'#f0ddb8',{p:[x+.5-w/2,-.006,z+.5-d/2]});
        const base=new THREE.Mesh(k.build(),new THREE.MeshLambertMaterial({vertexColors:true}));
        base.receiveShadow=true;this.holder.add(base);
        clear.push(()=>{base.geometry.dispose();base.material.dispose();});
      }
      this.holder.rotation.y = turn;
      return this.preview('building',Math.round(Math.min(960,Math.max(32,px))),undefined,light);
    } finally {
      this.holder.rotation.y = 0; this.holder.clear(); for (const c of clear) c();
    }
  }
  /** A whole blueprint, standing on a cut piece of its own ground. */
  design(print: Blueprint, px = 192, colors?: ZooColors,
    stop?:{kind:TransportKind; color:PaintId; angle:number; height:number; open:boolean; roof?:StationRoof}, residents:boolean|ModelResident[]=false, light?:ModelLight, map?:(project:ModelProjection)=>void, plant?:{index:number;close:boolean}): string {
    if (this.gl.getContext().isContextLost()) return '';
    const clear: (() => void)[] = [], size = Math.max(16, Math.min(light?960:640, Math.round(px)));
    const detail=plant&&print.plants[plant.index]?{...plant,center:new THREE.Vector3(),half:2}:undefined;
    const points = diorama(this.holder, print, { soil:this.soil, solid: this.mat, leaf: this.leaf, lit: this.lit, pane: this.pane, depth: this.stuff.plantDepth }, clear, colors,
      residents ? (this.animals ??= new AnimalRenderer(new THREE.Scene())) : undefined,Array.isArray(residents)?residents:undefined,detail);
    if(stop){
      const color=PAINTS[stop.color].hex, mat=new THREE.MeshLambertMaterial({vertexColors:true});
      for(const g of [station(stop.kind,color,stop.open,stop.roof),lift(stop.height,color)]) {
        const part=new THREE.Mesh(g,mat);
        part.castShadow=part.receiveShadow=true;
        part.rotation.y=-stop.angle;
        part.position.set(print.w/2,stop.height,print.h/2);
        this.holder.add(part);
        clear.push(()=>g.dispose());
      }
      points.push(new THREE.Vector3(print.w/2,stop.height+1.2,print.h/2));
      clear.push(()=>mat.dispose());
    }
    try { return this.preview('terrain', size, points,light,map,detail); } finally { this.holder.clear(); for (const c of clear) c(); }
  }
  private put(g: THREE.BufferGeometry | null, m: THREE.Material, clear: (() => void)[], x = 0): THREE.Mesh | null {
    if (!g) return null; const o = wrap(g), k = new THREE.Mesh(o, m); k.position.x = x;
    if (m === this.leaf) k.customDepthMaterial = this.stuff.plantDepth;
    k.castShadow = k.receiveShadow = m === this.mat || m === this.leaf; this.holder.add(k); clear.push(() => o.dispose()); return k;
  }
  private pose(kind: Kind, id: string, clear: (() => void)[]): void {
    if (kind === 'prop') {
      const [def,form]=id.split(':');
      this.put(propShape(def as PropId,form==='2'?2:form==='1'?1:0,'summer'),this.leaf,clear);
    }
    else if (kind === 'building') {
      // With its paint after its name: gift_shop:teal:cream. A dash is the color it was built in. After a trophy comes its metal.
      const [def, main, accent] = id.split(':'), s = def === 'award_trophy' ? buildingShape(def, undefined, main as Metal | undefined) : buildingShape(def as BuildingId), can = (v?: string) => (isPaint(v) ? v : null), dress = (m: THREE.Mesh | null, g: THREE.BufferGeometry | null) => { if (m && g && (can(main) || can(accent))) m.geometry.setAttribute('color', paintedColors(g, can(main), can(accent))); };
      dress(this.put(s.body, this.mat, clear), s.body); dress(this.put(s.spin, this.mat, clear), s.spin); this.put(s.glow, this.lit, clear); this.put(s.glass, this.pane, clear); }
    else if (kind === 'barrier' && id !== 'moat') { for (const x of [-0.5, 0.5]) { const s = barrierShape(id as BarrierId, false,x>0?2:0); this.put(s.body, this.mat, clear, x); this.put(s.glass, this.pane, clear, x); } }
    else if (kind === 'species' || kind === 'staff') {
      const [who,sex,young,color]=id.split(':');
      const o = kind === 'species' ? (this.animals ??= new AnimalRenderer(new THREE.Scene())).portraitModel(who as SpeciesId,sex==='f'||(!sex&&who==='anglerfish')?'f':'m',young==='young',true,Number(color)||0) : (this.people ??= new PeopleRenderer(new THREE.Scene())).portraitModel(...sitter(id));
      // Show the crescent and hinge of the dorsal shield from above.
      if(kind==='species'&&who==='atlantic_horseshoe_crab')o.rotation.x=.64;
      o.traverse(c => { if (c instanceof THREE.Mesh) { c.receiveShadow = c.castShadow = true; const g = c.geometry as THREE.BufferGeometry; clear.push(() => g.dispose()); } }); this.holder.add(o);
    } else this.swatch(kind, id, clear);
  }
  /** A square cut out of real ground, drawn by the same code as the world. One block per size is kept and repainted, because its shader is the slowest thing here to build. */
  private swatch(kind: Kind, id: string, clear: (() => void)[]): void {
    const n = kind === 'terrain' ? 2 : 3; let b = this.blocks.get(n);
    if (!b) {
      const world: World = { w: n, h: n, heights: new Uint8Array((n + 1) ** 2).fill(2), terrain: new Uint8Array(n * n), path: new Uint8Array(n * n), barrier: new Uint8Array(edgeCount(n, n)), barrierCond: new Uint8Array(edgeCount(n, n)).fill(100), litter: new Uint8Array(n * n), owned: new Uint8Array(n * n).fill(1) };
      const sim = { state: { world, exhibits: [], props: [], climate: 'temperate' }, d: { versions: { props: 0 }, exhibitAt: new Int32Array(n * n), buildingAt: new Int32Array(n * n) } } as unknown as Sim, root = new THREE.Group(), ground = new Ground(root, this.shade, sim, true); this.blocks.set(n, b = { sim, root, ground, water: new Water(root, this.shade, ground) });
    }
    const w = b.sim.state.world, rooms = b.sim.d.exhibitAt; w.terrain.fill(0); w.path.fill(0); w.barrier.fill(0); rooms.fill(0);
    if (kind === 'terrain') {
      w.terrain.fill(TERRAIN_IDS.indexOf(id as TerrainId));
      if (TERRAIN[id as TerrainId].water) {
        // Several landscapes share plain fresh water. Its picture keeps the lawn bank of the printed sheet.
        const bank = id === 'pack_ice' ? 'blue_ice' : id === 'meltwater' ? 'moraine' : id === 'fresh' ? 'lawn'
          : LANDSCAPES.find(l => l.pond === id)?.banks[0] ?? (id === 'salt' ? 'sand' : 'lawn');
        w.terrain[0] = w.terrain[1] = TERRAIN_IDS.indexOf(bank);
      }
    }
    else if (kind === 'path') { for (const i of [1, 4, 7, 5]) w.path[i] = PATH_IDS.indexOf(id as PathId) + 1; }
    else { w.terrain.fill(1, 0, 6); rooms.fill(1, 0, 6); for (let x = 0; x < 3; x++) w.barrier[hEdge(w, x, 2)] = BARRIER_IDS.indexOf('moat') + 1; const s = barrierShape('moat', false); for (let x = 0; x < 3; x++) { const m = this.put(s.body, this.mat, clear, x + 0.5)!; m.position.y = 1; m.position.z = 2; m.rotation.y = Math.PI; } }
    b.ground.readTiles(b.sim); b.ground.touch(null); b.ground.update(); b.water.buildPonds(); this.holder.add(b.root);
  }
  private shoot(kind: Kind, size: number, points?: THREE.Vector3[], light:ModelLight='day',map?:(project:ModelProjection)=>void,detail?:PlantDetail): string {
    // Frame by the points themselves: a box round a thin diagonal thing leaves it tiny.
    const eye = new THREE.Vector3(...EYE[kind]).normalize(), right = new THREE.Vector3(eye.z, 0, -eye.x).normalize(), up = new THREE.Vector3().crossVectors(eye, right), p = new THREE.Vector3(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    this.holder.updateMatrixWorld(true);
    // A design says itself what has to be in the picture: it has too many leaves to go through.
    for (const q of points ?? []) { const u = q.dot(right), v = q.dot(up), d = q.dot(eye); x0 = Math.min(x0, u - 0.2); x1 = Math.max(x1, u + 0.2); y0 = Math.min(y0, v); y1 = Math.max(y1, v + 0.1); z0 = Math.min(z0, d - 1); z1 = Math.max(z1, d + 1); }
    if (!points) this.holder.traverse(o => { if (!(o instanceof THREE.Mesh)) return; const a = o.geometry.attributes.position as THREE.BufferAttribute | undefined; if (!a) return; const leaf = o.geometry.attributes.aLeaf as THREE.BufferAttribute | undefined, spine = o.geometry.attributes.aSpine as THREE.BufferAttribute | undefined;
      for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); const flat = leaf && !(spine!.getX(i) || spine!.getY(i) || spine!.getZ(i)), r = leaf ? Math.hypot(leaf.getZ(i), leaf.getW(i)) * (flat ? 0.68 : 0.8) : 0, u = p.dot(right), v = p.dot(up), d = p.dot(eye); if (u - r < x0) x0 = u - r; if (u + r > x1) x1 = u + r; if (v - r * 0.6 < y0) y0 = v - r * 0.6; if (v + r > y1) y1 = v + r; if (d - r < z0) z0 = d - r; if (d + r > z1) z1 = d + r; } });
    if (x1 < x0) return '';
    if(detail?.close){
      // Crop only the image plane. Keep full depth for the rest of the
      // habitat and use the new framing for pointer projection as well.
      const u=detail.center.dot(right),v=detail.center.dot(up),r=detail.half;
      x0=u-r;x1=u+r;y0=v-.82*r;y1=v+.82*r;
    }
    const half = Math.max(x1 - x0, y1 - y0, 0.02) / 2 * 1.06, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, mid = (z0 + z1) / 2, depth = (z1 - z0) / 2, at = new THREE.Vector3().addScaledVector(right, cx).addScaledVector(up, cy).addScaledVector(eye, mid), c = this.cam;
    c.left = c.bottom = -half; c.right = c.top = half; c.near = 0.1; c.far = depth * 2 + 4; c.position.copy(at).addScaledVector(eye, depth + 2); c.up.set(0, 1, 0); c.lookAt(at); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const reach = Math.hypot(half * 1.42, depth), s = this.sun.shadow.camera, dir = light==='day'?p.set(-0.62, 0.86, 0.4).normalize():p.set(...LOOKS[light].dir); s.left = s.bottom = -reach; s.right = s.top = reach; s.near = 0.1; s.far = reach * 2 + 1; s.updateProjectionMatrix(); this.sun.target.position.copy(at); this.sun.position.copy(at).addScaledVector(dir, reach + 0.5); this.sun.shadow.normalBias = reach * 0.012; this.sun.target.updateMatrixWorld();
    if (!this.target || this.target.width !== size) { this.target?.dispose(); this.target = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false }); this.bytes = new Uint8Array(size * size * 4); }
    const land = [...this.blocks.values()].find(b => b.root.parent); if (land) { snap(c, size, size); land.ground.show(this.gl, c, size, size); }
    const gl = this.gl, was = gl.getClearColor(new THREE.Color()), alpha = gl.getClearAlpha(), old = gl.getRenderTarget();
    gl.setRenderTarget(this.target); gl.setClearColor(0, 0); gl.clear(); gl.render(this.scene, c); gl.readRenderTargetPixels(this.target, 0, 0, size, size, this.bytes); gl.setRenderTarget(old); gl.setClearColor(was, alpha);
    const cv = this.sheet ??= document.createElement('canvas'); if (cv.width !== size || cv.height !== size) cv.width = cv.height = size; const g = cv.getContext('2d', { willReadFrequently: true }); if (!g) return '';
    const img = g.createImageData(size, size), o = img.data, b = this.bytes;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = ((size - 1 - y) * size + x) * 4, j = (y * size + x) * 4, a = b[i + 3]; o[j + 3] = a; if (!a) continue; if (a === 255) { o[j] = b[i]; o[j + 1] = b[i + 1]; o[j + 2] = b[i + 2]; } else for (let k = 0; k < 3; k++) o[j + k] = toByte(toLinear[b[i + k]] / (a / 255)); }
    // The blueprint models are wide. Trim vertical margin for the
    // landscape preview so the details stay large even on a phone.
    if(points && size>=384) {
      const height=Math.min(size, Math.ceil(size*((y1-y0)/(2*half)+.062)));
      if(height<size) cv.height=height;
    }
    const trim=Math.floor((size-cv.height)/2);
    if(map){
      // Keep the projection independent of subsequent portraits and their cameras.
      const scale=size/(2*half);
      map({width:size,height:cv.height,point:(x,y,h)=>[
        size/2+(x*right.x+y*right.z-cx)*scale,
        size/2-trim-(x*up.x+y*up.z+h*up.y-cy)*scale
      ]});
    }
    g.putImageData(img, 0, -trim); return cv.toDataURL('image/png');
  }
  dispose(): void { this.lastStudy?.model.dispose(); for (const b of this.blocks.values()) { b.water.dispose(); b.ground.dispose(); } this.target?.dispose(); this.animals?.dispose(); this.people?.dispose(); this.shade.dispose(); this.sun.dispose(); this.stuff.dispose(); this.soil.dispose(); this.lit.dispose(); this.pane.dispose(); this.done.clear(); }
}
