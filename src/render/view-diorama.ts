import { tankDepth } from '../core/tank-depth.ts';
import { passageModel } from './view-gallery.ts';
import { glassRoof } from '../sim/gallery-height.ts';
// A blueprint as a model on a table: the design built from the real parts, on a block cut out of its own ground. Only for pictures, so every thing in
// it is one plain mesh for one single frame.
import * as THREE from 'three';
import { LEVEL_H, type ModelResident, type BarrierId, type BuildingId, type PaintId, type Prop, type ZooColors } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { barrierHeight } from '../content/barriers.ts';
import { BUILDINGS, PROPS, TERRAIN } from '../content/index.ts';
import { coatOf } from '../content/paints.ts';
import { pondBase } from '../core/roots.ts';
import { groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { previewResidents } from './view-residents.ts';
import type { AnimalRenderer } from './animals.ts';
import { coverOf, standTiles } from '../sim/blueprint.ts';
import { printRopes, printZoo } from '../sim/print-zoo.ts';
import { GROWS } from './models-edging.ts';
import { paintedColors } from './models-paint.ts';
import { wrap } from './view-batch.ts';
import { drawnGround, fenceFlip, tanked, printDepth, stretchPanel } from './view-blueprint.ts';
import { lay } from './view-flow.ts';
import { wetFaces, barrierMatrix, barrierShape, besidePath, buildingShape, buildingSpot, edgingShape, plantHeight, plantMatrix, propShape, variantOf } from './view-objects.ts';
import { fenceStains, pave, printBorders, printFlow } from './view-print-paths.ts';
import { modelGround } from './view-exhibit-ground.ts';
import { WATER_DROP } from './view-relief.ts';
import { ropeShape } from './view-ropes.ts';

export interface DioramaInks { soil?: THREE.Material; solid: THREE.Material; leaf: THREE.Material; lit: THREE.Material; pane: THREE.Material; depth: THREE.Material }
const MOST = 700, DEEP = 0.55;                               // things shown at most, the biggest first, and how thick the block is
const rgb = (hex: string) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b] as [number, number, number]; };
const EARTH = rgb('#7A5638'), CLAY = rgb('#5B3E28');

/** Optional local study in the full scene. Carry the exact planted
 * position back to the camera after seating the roots on the model. */
export type PlantDetail={index:number;close:boolean;center:THREE.Vector3;half:number};
/** Fill `root` and say which points have to be in the picture. `colors` are those of the zoo, for the buildings that have no paint of their own. */
export function diorama(root: THREE.Object3D, p: Blueprint, inks: DioramaInks, clear: (() => void)[], colors?: ZooColors, animals?: AnimalRenderer, live?: ModelResident[], detail?:PlantDetail): THREE.Vector3[] {
  const n = p.w * p.h, W = p.w + 1, cover = coverOf(p), points: THREE.Vector3[] = [], sim = printZoo(p), { world } = sim.state;
  const flow = printFlow({ world, exhibitAt: sim.d.exhibitAt, tank: new Uint8Array(n), built: new Int32Array(n) }, world, p, 0, 0, p.stands.flatMap(b => (BUILDINGS[b.def].onPath ? [] : standTiles(p, b)))); if (flow) lay(world, flow);

  /* ---- the block ---- */
  const pos: number[] = [], col: number[] = [], tri = (a: number[], b: number[], c: number[], k: [number, number, number], m = 1) => { pos.push(...a, ...b, ...c); for (let q = 0; q < 3; q++) col.push(k[0] * m, k[1] * m, k[2] * m); }, quad = (a: number[], b: number[], c: number[], d: number[], k: [number, number, number], m = 1) => { tri(a, b, c, k, m); tri(a, c, d, k, m); };
  // A rounded fence can also pass over the adjacent half tile. Let the
  // model rest on a grassy base without filling those tiles in the print.
  const full=tanked(p);
  const plinth=p.rooms.length===1&&!!p.rooms[0].species;
  const moisture:number[]=[], roads:number[]=[];
  const terrain=plinth&&!p.rooms[0].salinity&&n<=1250?modelGround(p,sim,flow,pos,col,moisture):null;
  const wet = (i: number) => !p.path[i] && !!p.soil[i] && !!TERRAIN[p.soil[i]!].water, there = (x: number, y: number) => x >= 0 && y >= 0 && x < p.w && y < p.h && (plinth||cover[y * p.w + x] > 0), tops = new Map<string, [[number, number, number], [number, number, number]]>();
  const tone = (id: keyof typeof TERRAIN) => { let t = tops.get(id); if (!t) tops.set(id, t = [rgb(TERRAIN[id].color), rgb(TERRAIN[id].colorB)]); return t; };
  for (let i = 0; i < n; i++) {
    if (!cover[i]&&!plinth) continue; const x = i % p.w, y = Math.floor(i / p.w), up = !terrain&&wet(i) ? -WATER_DROP : 0, at = (a: number, b: number, d = up) => [a, world.heights[b * W + a] * LEVEL_H + d, b];
    // Under a path lies the ground beside it.
    const lawn = p.soil[i] && !p.path[i] ? null : rgb('#8FA06A'), [a, b] = lawn ? [lawn, lawn] : tone(p.soil[i]!), mix = hash2(x, y, 5) * 0.55, c = a.map((v, q) => v + (b[q] - v) * mix) as [number, number, number];
    const surfaceStart=pos.length/3;
    if(terrain){
      while(roads.length<pos.length/3)roads.push(-1);
      terrain.top(i,c);
      // Share one flat attribute for paths and soil. Reserve -1 for cut
      // faces and the tiny hand-built clumps in front of the waterline.
      while(roads.length<pos.length/3)roads.push(-2-world.terrain[i]);
    }
    else for (let q = 0; q < 2; q++) for (let r = 0; r < 2; r++) {
      const v = (a1: number, b1: number) => [x + a1 / 2, groundY(world, x + a1 / 2, y + b1 / 2) + up, y + b1 / 2]; for (const [a1, b1] of [[q, r], [q, r + 1], [q + 1, r + 1], [q, r], [q + 1, r + 1], [q + 1, r]]) { pos.push(...v(a1, b1)); col.push(...drawnGround(p, i, a1, b1, 0.6 * hash2(2 * x + a1, 2 * y + b1, 5), c,undefined,inks.soil ? .14 : .66)); }
    }
    if(!terrain&&full[i]&&inks.soil){
      // Only floor triangles get the marine material. Edges and cut
      // faces left from the previous tile keep their ordinary colours.
      while(moisture.length<surfaceStart)moisture.push(-1);
      while(roads.length<surfaceStart)roads.push(-1);
      while(moisture.length<pos.length/3){
        moisture.push(-2);roads.push(-2-world.terrain[i]);
      }
    }
    // The cut sides, and the small steps down to water.
    for (const [dx, dy, ax, ay, bx, by] of [[0, -1, 1, 0, 0, 0], [1, 0, 1, 1, 1, 0], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1]] as const) {
      const next = (y + dy) * p.w + x + dx; if (!there(x + dx, y + dy)) { quad(at(x + ax, y + ay), at(x + ax, y + ay, -0.12), at(x + bx, y + by, -0.12), at(x + bx, y + by), c, 0.8); const foot = (q: number, r: number) => [q, -DEEP, r]; quad(at(x + ax, y + ay, -0.12), foot(x + ax, y + ay), foot(x + bx, y + by), at(x + bx, y + by, -0.12), dx ? CLAY : EARTH); } else { const low = !terrain&&wet(next) ? -WATER_DROP : 0; if (low < up) quad(at(x + ax, y + ay), at(x + ax, y + ay, low), at(x + bx, y + by, low), at(x + bx, y + by), EARTH); }
    }
    if(terrain)while(moisture.length<pos.length/3)moisture.push(-1);
    for (const [a1, b1] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]) { const v = at(a1, b1, 0); points.push(new THREE.Vector3(v[0], v[1], v[2]), new THREE.Vector3(v[0], -DEEP, v[2])); }
  }
  terrain?.finish();
  // Use the same water line as the built aquarium and placement ghost.
  if (full.some(Boolean)) {
    const top: number[] = []; full.forEach((v, i) => { if (!v) return; const x = i % p.w, y = Math.floor(i / p.w), h = groundY(world, x + 0.5, y + 0.5) + printDepth(p,i); for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { const [px, py] = flow?.fences?.at(x + a, y + b) ?? [x + a, y + b]; top.push(px, h, py); } });
    const g = new THREE.BufferGeometry(), sea = new THREE.MeshBasicMaterial({ color: '#3FA9C2', transparent: true, opacity: detail?.close ? .085 : .235, depthWrite: false }); g.setAttribute('position', new THREE.Float32BufferAttribute(top, 3)); const o = new THREE.Mesh(g, sea); o.renderOrder = 2; root.add(o); clear.push(() => { g.dispose(); sea.dispose(); });
  }
  while(roads.length<pos.length/3)roads.push(-1);
  if (flow) for (let i = 0; i < n; i++) if (p.path[i]) pave(world, flow, i, 0, (a, b, c, ink, road=-1) => {
    pos.push(...a, ...b, ...c);
    for (let q = 0; q < 3; q++) {col.push(...ink);roads.push(road);}
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  if(inks.soil){
    g.setAttribute('aRoad',new THREE.Float32BufferAttribute(roads,1));
    while(moisture.length<roads.length)moisture.push(-1);
    g.setAttribute('aBank',new THREE.Float32BufferAttribute(moisture,1));
  }
  const soil = inks.soil ?? new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), block = new THREE.Mesh(g, soil); block.castShadow = block.receiveShadow = true; root.add(block); clear.push(() => { g.dispose(); if(!inks.soil) soil.dispose(); });

  /* ---- what stands on it ---- */
  type Coat = readonly [PaintId | null, PaintId | null]; const kept = new Map<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>(), own = (s: THREE.BufferGeometry, coat: Coat) => { let all = kept.get(s); if (!all) kept.set(s, all = new Map()); let o = all.get(`${coat}`); if (!o) { all.set(`${coat}`, o = wrap(s)); if (coat[0] || coat[1]) o.setAttribute('color', paintedColors(s, coat[0], coat[1])); clear.push(() => o!.dispose()); } return o; };
  const put = (s: THREE.BufferGeometry | null | undefined, m: THREE.Material, at: THREE.Matrix4, coat: Coat = [null, null]) => { if (!s) return; const o = new THREE.Mesh(own(s, coat), m); o.matrixAutoUpdate = false; o.matrix.copy(at); if (m === inks.leaf) o.customDepthMaterial = inks.depth; o.castShadow = m === inks.solid || m === inks.leaf; o.receiveShadow = o.castShadow; root.add(o); }, mm = new THREE.Matrix4();
  for (const b of p.stands) { const s = buildingShape(b.def as BuildingId, b.facade,undefined,b.schedule?.browse), o = buildingSpot(sim, b.def, b.x, b.y, b.rot), coat = coatOf({ colors }, b), at = mm.makeRotationY(o.turn).setPosition(o.x, o.y, o.z); put(s.body, inks.solid, at, coat); put(s.spin, inks.solid, at, coat); put(s.glow, inks.lit, at); put(s.glass, inks.pane, at); points.push(new THREE.Vector3(o.x, o.y + BUILDINGS[b.def].height * 1.05, o.z)); }
  const gates = new Set(p.rooms.map(r => r.gate)), stains = fenceStains(p);
  const ports=passageModel(sim,(shape,poses)=>{for(const at of poses)put(shape,inks.solid,at);});
  for (const [e, id] of p.fence) { if(ports?.has(e))continue; const s = barrierShape(id as BarrierId, gates.has(e),e,wetFaces(p,e,id,full)), at = barrierMatrix(sim, e, mm, 0, fenceFlip(p, e, id)); stretchPanel(at,p,e,id);put(s.body, inks.solid, at, [stains.get(e) ?? null, null]); put(s.glass, inks.pane, at); points.push(new THREE.Vector3(at.elements[12], at.elements[13] + barrierHeight(id)*at.elements[5], at.elements[14])); }
  const big = (q: Omit<Prop, 'id'>) => PROPS[q.def].height * q.scale;
  const look=detail&&p.plants[detail.index];
  // Dense plantings normally keep the tallest silhouettes. In a close
  // view, keep the subject and its actual neighbours, including groundcover.
  const rank=(q:Omit<Prop,'id'>)=>q===look?Infinity:look&&detail?.close?
    -((q.x-look.x)**2+(q.y-look.y)**2):big(q);
  const plants=p.plants.length>MOST?[...p.plants].sort((a,b)=>rank(b)-rank(a)).slice(0,MOST):p.plants;
  for (const [index,q] of plants.entries()) {
    const i = Math.floor(q.y)*p.w + Math.floor(q.x), [x,z] = besidePath(sim,q.def,q.x,q.y);
    const y = terrain ? plantHeight(terrain.field,q.def,x,z,q.scale)
      : groundY(world,x,z) + (wet(i) ? pondBase(PROPS[q.def],q.scale) ?? -WATER_DROP : -.012);
    // A turn mirrors coordinates but preserves order. Keep the same
    // form of the tree when the player turns the model to inspect it.
    const variant = variantOf({id:index+1,def:q.def,form:q.form});
    put(propShape(q.def,variant,'summer'),inks.leaf,plantMatrix(mm,q.def,x,y,z,q.rot,q.scale));
    if(detail&&q===look){
      detail.center.set(x,y+big(q)*.5,z);
      detail.half=Math.max(1.34,big(q)*.66);
    }
    points.push(new THREE.Vector3(x,y+big(q),z));
  }
  if (flow && p.edging) for (const { id, kind, at } of printBorders(world, flow, p.edging.flatMap((id, t) => (id ? [{ t, id }] : []))).values()) for (const m of at) put(edgingShape(id, kind, 'summer'), GROWS.has(id) ? inks.leaf : inks.solid, m);
  const net = printRopes(p); if (net?.ropes.length) { const g = ropeShape(net.ropes, false); clear.push(() => g.dispose()); root.add(new THREE.Mesh(g, inks.solid)); }
  if (animals) for(const room of p.rooms){
    for(const q of previewResidents(p,room,live)){
      const model=animals.portraitModel(q.id,q.male?'m':'f',q.young,true,q.color);
      model.rotation.y=q.angle;
      model.scale.setScalar(q.scale);
      const box=new THREE.Box3().setFromObject(model), height=box.max.y-box.min.y;
      const surface=groundY(world,q.x,q.z)-(q.wet?WATER_DROP:0);
      const floor=room.gallery?glassRoof(p.w,room.gallery,q.x,q.z,.24):0;
      const y=surface+(room.salinity?Math.max(floor,Math.min(tankDepth(room)-height,(q.swimHeight??tankDepth(room)*.54)-height/2)):q.wet?-height*.51:0);
      model.position.set(q.x,y-box.min.y,q.z);
      root.add(model);
      points.push(new THREE.Vector3(q.x,y+height,q.z));
      if(q.wet){
        const ripple=new THREE.RingGeometry(.93,1,32,1,.5,5.45);
        const white=new THREE.MeshBasicMaterial({color:'#e2feff',transparent:true,opacity:.66,depthWrite:false});
        const ring=new THREE.Mesh(ripple,white);
        ring.position.set(q.x,surface+.019,q.z);ring.rotation.order='YXZ';
        ring.rotation.set(-Math.PI/2,q.angle,0);
        ring.scale.set(q.reach*1.11,q.reach*.56,1);
        root.add(ring);clear.push(()=>{ripple.dispose();white.dispose();});
      }
    }
  }
  return points;
}
