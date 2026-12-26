// Reflections at the same height share one orthographic view. Different
// levels need their own clipping planes, even when the two lakes overlap
// in projection. All views fit in one fixed-size texture.
import * as THREE from 'three';
import type { Rig } from './view-camera.ts';
import { LEVEL_H } from '../core/types.ts';
import { MAX_LEVEL } from '../sim/world.ts';
import { WATER_DROP } from './view-relief.ts';

export interface PoolTile { x: number; y: number; z: number }

/** Aim through the water. Only the depth row changes for the oblique near
 * plane. Along any ray seen from below, height increases towards the back.
 * This clips submerged feet without adding a branch to every land shader. */
export function aimThroughWater(camera: THREE.OrthographicCamera, r: Rig, tiles: PoolTile[]): boolean {
  let l = Infinity, h = -Infinity, b = Infinity, t = -Infinity, low = Infinity;
  const hw = r.span / 2, hh = hw / r.aspect;
  for (const p of tiles) {
    const dx = p.x - r.x, dz = p.z - r.y;
    const across = dx * r.right.x + dz * r.right.z, along = dx * r.up.x + dz * r.up.z;
    const up = (p.y - r.datum) * r.up.y;
    if (Math.abs(across) > hw + 1 || Math.abs(up + along) > hh + 1) continue;
    l = Math.min(l, across); h = Math.max(h, across);
    b = Math.min(b, up - along); t = Math.max(t, up - along); low = Math.min(low, p.y);
  }
  if (l > h) return false;
  camera.left = l - 1.2; camera.right = h + 1.2;
  camera.bottom = b - 1.2; camera.top = t + 1.2;
  camera.position.set(r.x, r.datum, r.y).addScaledVector(r.toEye, 160);
  camera.position.y = r.datum - 160 * r.toEye.y;
  camera.lookAt(r.x, r.datum, r.y); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const p = camera.projectionMatrix.elements, m = camera.matrixWorld.elements;
  p[2] = m[1] / 32; p[6] = m[5] / 32; p[10] = m[9] / 32;
  p[14] = (m[13] - low + .008) / 32 - 1;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  return true;
}

/** One slice per possible terrain height. Rebuild membership on a
 * terrain edit, then fit a camera only to the visible tiles of each slice. */
const levels=<T>(make:()=>T)=>Array.from({length:MAX_LEVEL+1},make);
export function pondLevel(y:number) {
  return Math.max(0,Math.min(MAX_LEVEL,Math.round((y+WATER_DROP)/LEVEL_H)));
}
export class Reflections {
  readonly tiles: PoolTile[] = [];
  readonly u = {
    uLake: { value: null as THREE.Texture | null },
    uThrough: { value: new THREE.Matrix4() },
    uPonds: { value: levels(()=>new THREE.Vector4()) },
    uCorners: { value: levels(()=>new THREE.Vector2()) },
    uGlide: { value: new THREE.Vector3() },
    uRain: { value: 0 },
  };
  private slices=levels(()=>({camera:new THREE.OrthographicCamera(),tiles:[] as PoolTile[]}));
  private seen=0;
  private x=0; private z=0; private span=0; private aspect=0;
  private plate?: THREE.WebGLRenderTarget;
  private clear = new THREE.Color();
  private hidden: THREE.Object3D[] = [];
  private age = Infinity;
  private yaw = 0; private elevation = 0;
  private hide = (o: THREE.Object3D) => {
    const m = o as THREE.Mesh;
    if (!m.material || (m.material as THREE.Material).userData?.byWater) return;
    o.visible = false; this.hidden.push(o);
  };
  clearTiles() {
    this.tiles.length=0; this.seen=0; this.age=Infinity;
    for(const s of this.slices)s.tiles.length=0;
  }
  draw(gl: THREE.WebGLRenderer, scene: THREE.Scene, r: Rig, dt: number, enabled: boolean) {
    const u = this.u;
    const gain = enabled && this.tiles.length ? Math.min(1, (31 - r.span) * .1) : 0;
    if (gain <= 0) { u.uGlide.value.z = 0; this.age = Infinity; return; }
    // Water keeps moving between the less frequent drawings of the bank.
    // A turn, a new photograph or a large pan must never use a stale view.
    this.age += dt;
    if (dt && this.age < .084 && this.yaw === r.yaw && this.elevation === r.toEye.y &&
        this.aspect===r.aspect && Math.abs(this.span-r.span)<.18 && Math.hypot(r.x-this.x,r.y-this.z)<.18) return;
    if(this.seen!==this.tiles.length){
      for(const s of this.slices)s.tiles.length=0;
      for(const p of this.tiles)this.slices[pondLevel(p.y)].tiles.push(p);
      this.seen=this.tiles.length;
    }
    const visible:number[]=[];
    this.slices.forEach(({camera,tiles},i)=>{
      if(tiles.length&&aimThroughWater(camera,r,tiles))visible.push(i);
      else u.uPonds.value[i].set(0,0,-1,-1);
    });
    if(!visible.length){u.uGlide.value.z=0;this.age=Infinity;return;}
    this.x=r.x; this.z=r.y; this.span=r.span; this.aspect=r.aspect;
    this.yaw = r.yaw; this.elevation = r.toEye.y; this.age = 0;
    const plate = this.plate ??= new THREE.WebGLRenderTarget(512, 384, { colorSpace: THREE.SRGBColorSpace });
    const previous = gl.getRenderTarget(), background = scene.background, alpha = gl.getClearAlpha();
    const shadows = gl.shadowMap, auto = shadows.autoUpdate, needs = shadows.needsUpdate;
    gl.getClearColor(this.clear);
    try {
      // Never steal the main view's shadow update, and omit the water itself,
      // ground, labels, paint previews and other interface marks.
      shadows.autoUpdate = shadows.needsUpdate = false;
      scene.background = null; scene.traverseVisible(this.hide);
      gl.setClearColor(0,0);
      const cols=Math.ceil(Math.sqrt(visible.length)),rows=Math.ceil(visible.length/cols);
      const w=Math.floor(plate.width/cols),h=Math.floor(plate.height/rows);
      plate.scissorTest=visible.length>1;
      for(let slot=0;slot<visible.length;slot++){
        const i=visible[slot],c=this.slices[i].camera;
        const x=slot%cols*w,y=Math.floor(slot/cols)*h;
        plate.scissor.copy(plate.viewport.set(x,y,w,h));
        gl.setRenderTarget(plate);
        gl.render(scene,c);
        const sx=1/(c.right-c.left),sy=1/(c.top-c.bottom);
        u.uPonds.value[i].set(sx,sy,-c.left*sx,-c.bottom*sy);
        u.uCorners.value[i].set(x/plate.width,y/plate.height);
      }
      u.uLake.value = plate.texture;
      // The view transform is shared. Only the bounds, clip and viewport vary.
      u.uThrough.value.copy(this.slices[visible[0]].camera.matrixWorldInverse);
      u.uGlide.value.set(w/plate.width,h/plate.height,gain);
    } finally {
      gl.setRenderTarget(previous); gl.setClearColor(this.clear, alpha);
      for (const o of this.hidden) o.visible = true;
      this.hidden.length = 0; scene.background = background;
      shadows.autoUpdate = auto; shadows.needsUpdate = needs;
    }
  }
  dispose() { this.plate?.dispose(); this.plate = undefined; this.u.uLake.value = null; this.age = Infinity; }
}
