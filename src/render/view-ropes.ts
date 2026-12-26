// The ropes between climbing poles, and the little decks on the trees that hold them. The sim says which there are (sim/treetops.ts)
// and core/treetops.ts how each one hangs, so that the hand of an animal and the rope it holds are at the same place.
import * as THREE from 'three';
import type { Animal, Sim } from '../core/types.ts';
import { ropeAt, sagOf, lengthOf, ROPE_R, type Span } from '../core/treetops.ts';
import { buildStamp } from '../sim/animal-memory.ts';
import { treetops, type Net, type Rope } from '../sim/treetops.ts';
import { treeDeck } from './models-treetop.ts';
import { solidShape, type Stuff } from './view-objects.ts';
import { wrap, type Culler } from './view-batch.ts';

export { ROPE_R };
const tone = (hex: string) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b] as const; };
const LIGHT = tone('#D9BE82'), DEEP = tone('#8F713F');
/** Ropes as one shape. Close to, each is laid of three strands that wind round each other. From further off it is a plain line of few faces. */
export function ropeShape(spans: readonly Span[], fine: boolean, pin = 0.05, ends?: number[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], sides = fine ? 6 : 3;
  for (const r of spans) {
    const len = lengthOf(r), sag = sagOf(len), n = fine ? Math.ceil(len / 0.055) : Math.max(4, Math.ceil(len / 0.55)), ux = (r.x1 - r.x0) / len, uz = (r.y1 - r.y0) / len;
    const ring = (i: number) => {
      const u = (pin + (len - 2 * pin) * i / n) / len, x = r.x0 + ux * len * u, z = r.y0 + uz * len * u, y = ropeAt(r, u, sag), twist = fine ? i * 0.46 : 0;
      return Array.from({ length: sides }, (_, k) => {
        const a = k / sides * Math.PI * 2 + twist, bulge = fine ? 1 + 0.13 * (k % 2 ? -1 : 1) : 1.12, c = Math.cos(a) * ROPE_R * bulge, s = Math.sin(a) * ROPE_R * bulge;
        return [x - uz * c, y + s, z + ux * c, -uz * Math.cos(a), Math.sin(a), ux * Math.cos(a), k % 2 && fine ? 0 : fine ? 1 : 0.72] as const;
      });
    };
    let a = ring(0);
    for (let i = 1; i <= n; i++) {
      const b = ring(i);
      for (let k = 0; k < sides; k++) { const q = (k + 1) % sides; for (const v of [a[k], b[k], a[q], a[q], b[k], b[q]]) { pos.push(v[0], v[1], v[2]); nor.push(v[3], v[4], v[5]); const m = v[6]; for (let j = 0; j < 3; j++) col.push(DEEP[j] + (LIGHT[j] - DEEP[j]) * m); } }
      a = b;
    }
    ends?.push(pos.length / 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aGlow', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); g.computeBoundingSphere(); return g;
}

/** One mesh for all the ropes in an exhibit, and one more for each tree deck. A zoo without a climbing pole has none of either. */
export class Ropes {
  private stamp = -1; private made: { key: string; spans: Rope[]; near: THREE.BufferGeometry; far: THREE.BufferGeometry;
    closeEnds: number[]; farEnds: number[]; mesh: THREE.Mesh }[] = []; private readonly decks: THREE.Mesh[] = [];
  private ledge: THREE.BufferGeometry | null = null;
  constructor(private scene: THREE.Object3D, private stuff: Stuff) {}
  private mesh(g: THREE.BufferGeometry): THREE.Mesh { const m = new THREE.Mesh(g, this.stuff.solid); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = this.stuff.solidDepth; m.matrixAutoUpdate = false; this.scene.add(m); return m; }
  /** The sim ties its ropes again after every edit anywhere. Here only an exhibit whose ropes hang differently gets new ones, for each is thousands of corners. */
  sync(sim: Sim): void {
    const stamp = buildStamp(sim); if (stamp === this.stamp) return; this.stamp = stamp;
    const net = treetops(sim), by = new Map<number, Rope[]>(), old = new Map(this.made.map(r => [r.key, r])); for (const r of net.ropes) { const l = by.get(r.a.exhibit); if (l) l.push(r); else by.set(r.a.exhibit, [r]); }
    this.made = [...by].map(([id, spans]) => {
      const key = `${id}/${spans.map(r => [r.a.id, r.b.id, r.x0, r.y0, r.h0, r.x1, r.y1, r.h1].join())}`, have = old.get(key); if (have) { old.delete(key); return have; }
      const closeEnds:number[]=[], farEnds:number[]=[];
      const near = ropeShape(spans, true, .05, closeEnds), far = ropeShape(spans, false, .05, farEnds);
      return { key, spans, near, far, closeEnds, farEnds, mesh: this.mesh(near) };
    });
    for (const r of old.values()) this.cut(r); for (const m of this.decks) this.scene.remove(m); this.decks.length = 0;
    for (const p of net.stops.values()) if (p.tree) {
      if (!this.ledge) { this.ledge = wrap(solidShape('ledge:body', treeDeck)!); this.ledge.computeBoundingSphere(); }
      const m = this.mesh(this.ledge); m.position.set(p.x, p.tie, p.y); m.updateMatrix(); m.matrixWorldNeedsUpdate = true; this.decks.push(m);
    }
  }
  /** `dots` is pixels per tile: strands are for those who are close enough to see them. */
  commit(c: Culler, dots: number, crossing?: { from:number; to:number; eye:THREE.Vector3; height:number; herd:readonly Animal[] }): void {
    const fine = c.level === 0 && dots > 95;
    for (const r of this.made) {
      const mesh=r.mesh, g=mesh.geometry=fine?r.near:r.far;
      mesh.castShadow=c.level<2;
      if(Array.isArray(mesh.material))mesh.material=this.stuff.solid;
      if(g.groups.length)g.clearGroups();
      if(!crossing)continue;
      const {from,to,eye,height,herd}=crossing;
      const held=r.spans.find(q=>connects(q,from,to));
      if(!held)continue;
      // Cut away complete foreground ropes for this crossing, never the
      // one it holds or one that a second animal is using. Reuse the mesh.
      const ends=fine?r.closeEnds:r.farEnds, flat=Math.hypot(eye.x,eye.z);
      let start=0;
      for(let j=0;j<r.spans.length;j++){
        const q=r.spans[j];
        if(q===held||herd.some(a=>a.aloft&&connects(q,a.aloft.at,a.aloft.to)))continue;
        let hides=false;
        for(let i=1;i<8&&!hides;i++){
          const t=i/8;
          hides=covers(q,held.x0+(held.x1-held.x0)*t,held.y0+(held.y1-held.y0)*t,
            ropeAt(held,t)-height*.5,eye.x/flat,eye.z/flat,eye.y/flat,Math.max(.15,height*.24),height*.54);
        }
        if(!hides)continue;
        const end=ends[j-1]??0;
        if(end>start)g.addGroup(start,end-start,0);
        start=ends[j];
      }
      if(start){
        if(start<g.attributes.position.count)g.addGroup(start,g.attributes.position.count-start,0);
        mesh.material=[this.stuff.solid];
      }
    }
  }
  private cut(r: Ropes['made'][number]): void { this.scene.remove(r.mesh); r.near.dispose(); r.far.dispose(); }
  dispose(): void { for (const r of this.made) this.cut(r); for (const m of this.decks) this.scene.remove(m); this.made.length = this.decks.length = 0; this.ledge?.dispose(); }
}
/** The animal rests on one side of a platform. On arrival the lens may
 * still be on the far side of its mast. Keep the current angle if it
 * works, otherwise try a front quarter view around the nearest poles. */
export function perchView(net:Net, at:{x:number;y:number}, yaw:number, heading:number) {
  const near=[...net.stops.values()].filter(p=>Math.hypot(p.x-at.x,p.y-at.y)<3);
  let best=Infinity, choice=yaw;
  for(const angle of [yaw,heading-.8,heading+.8,heading,heading-1.34,heading+1.34]){
    const ex=Math.cos(angle),ez=Math.sin(angle);
    let cost=.34*(1-Math.cos(angle-yaw))+.86*Math.abs(Math.cos(angle-heading)-.7);
    for(const p of near){
      const x=p.x-at.x,z=p.y-at.y;
      if(x*ex+z*ez>.045&&Math.abs(x*ez-z*ex)<(p.tree?.96:.42))cost+=5;
    }
    if(cost<best){best=cost;choice=angle;}
    if(best<.4)break;
  }
  return choice;
}

const connects=(r:Rope,a:number,b:number)=>r.a.id===a&&r.b.id===b||r.b.id===a&&r.a.id===b;

/** Intersect the projected strand with a rectangle around the subject. */
function covers(r:Span,x:number,z:number,up:number,ex:number,ez:number,slope:number,width:number,half:number){
  const start=(r.x0-x)*ez-(r.y0-z)*ex,end=(r.x1-x)*ez-(r.y1-z)*ex;
  if(Math.min(start,end)>width||Math.max(start,end)<-width)return false;
  const blocks=(u:number)=>{
    const d=(r.x0+(r.x1-r.x0)*u-x)*ex+(r.y0+(r.y1-r.y0)*u-z)*ez;
    return d>.09&&Math.abs(ropeAt(r,u)-up-d*slope)<half+ROPE_R;
  };
  // Seen nearly end on, the closest part may lie far from its middle.
  return Math.abs(end-start)<width ? blocks(.1)||blocks(.5)||blocks(.9)
    : blocks(Math.min(1,Math.max(0,start/(start-end))));
}

/** Pick a side once for the whole crossing. A strand passing between
 * the eye and the face matters even when all the poles are clear. Work in
 * the camera's horizontal and vertical axes, at the actual rope height. */
export function swingView(net:Net, from:number, to:number, yaw:number, pitch:number, height:number) {
  const a=net.stops.get(from),b=net.stops.get(to);
  if(!a||!b)return yaw;
  const dx=b.x-a.x, dz=b.y-a.y, len=Math.hypot(dx,dz);
  if(len<.01)return yaw;
  const span={x0:a.x,y0:a.y,h0:a.tie,x1:b.x,y1:b.y,h1:b.tie};
  const heading=Math.atan2(dz,dx), slope=Math.tan(pitch);
  const width=Math.max(.11,height*.164);
  const poles=[...net.stops.values()].filter(p=>p.exhibit===a.exhibit);
  const lines=net.ropes.filter(r=>r.a.exhibit===a.exhibit &&
    !connects(r,from,to));
  let best=Infinity, choice=yaw;
  for(const offset of [1.22,-1.22,.89,-.89,1.48,-1.48,1.84,-1.84,2.12,-2.12]){
    const angle=heading+offset, ex=Math.cos(angle), ez=Math.sin(angle);
    // Favour a side view and a short turn between equally clear views.
    let cost=.6*(1-Math.cos(angle-yaw))+1.6*Math.abs(Math.cos(offset)-.38);
    for(let i=0;i<=6&&cost<best;i++){
      const t=(a.rim+(len-a.rim-b.rim)*i/6)/len;
      const x=a.x+dx*t, z=a.y+dz*t, up=ropeAt(span,t)-height*.4;
      const side=(u:number,v:number)=>(u-x)*ez-(v-z)*ex;
      const depth=(u:number,v:number)=>(u-x)*ex+(v-z)*ez;
      for(const p of poles){
        const d=depth(p.x,p.y);
        if(d>.06&&up+d*slope<p.tie+.32&&Math.abs(side(p.x,p.y))<p.mast+width)cost+=16;
        if(d>.24&&Math.abs(up+d*slope-p.tie)<height*.51&&Math.abs(side(p.x,p.y))<p.rim+width)cost+=8;
      }
      for(const r of lines)if(covers(r,x,z,up,ex,ez,slope,width,height*.33))cost+=2;
    }
    if(cost<best){best=cost;choice=angle;}
  }
  return choice;
}
