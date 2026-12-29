// The lettering on the signs. Every face is drawn once with the browser's own pen, in the park's type, onto one shared sheet, and all of them go in one call.
// A sign that says the same as another shares its place on the sheet, and from far off, where nobody could read a word, the boards stay plain.
import * as THREE from 'three';
import { BUILDINGS } from '../content/buildings.ts';
import { housePlan, TILES } from './models-workshop.ts';
import type { BuildingId, Facade, PaintId, Sim, SpeciesId } from '../core/types.ts';
import { PAINTS } from '../content/paints.ts';
import { isSign, signFace, type SignFace } from '../sim/signs.ts';
import { isTrophy } from '../sim/trophies.ts';
import { ENAMEL, LETTERING, PLAQUE } from './models-signs.ts';
import { facing, type Houses } from './view-objects.ts';
import { patch, type Shade } from './view-shade.ts';
import { STATION_SIGN } from './models-transit.ts';
import type { TransitView } from './view-transit.ts';
import type { Culler } from './view-batch.ts';

const PLATE = '700 100px "Roboto Slab", Rockwell, Georgia, serif', SHOW = '400 100px "Lilita One", "Arial Rounded MT Bold", sans-serif';
/** A row of the sheet holds one banner or two plaques. */
const ROW = 1024, HIGH = 256, TALLEST = 2048;
const PINE = '#164937', BRASS = '#B8893A', IVORY = '#FFF7DC', INK = '#12302A';
const bright = (hex: string) => { const v = parseInt(hex.slice(1), 16); return (((v >> 16) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11) / 255); };

/** Break words into at most `most` lines so that the letters come out as large as the space allows. `wide` measures a line at a size of 100. */
export function setType(text: string, w: number, h: number, most: number, wide: (line: string) => number, lead = 1.06): { lines: string[]; size: number } {
  const words = text.split(' '), n = words.length; let best = { lines: [text], size: 0 };
  for (let cuts = 0; cuts < 1 << Math.min(10, n - 1); cuts++) {
    const lines = [words[0]]; for (let i = 1; i < n; i++) if (i <= 10 && cuts & (1 << (i - 1))) lines.push(words[i]); else lines[lines.length - 1] += ' ' + words[i];
    if (lines.length > most) continue;
    const size = Math.min(...lines.map(l => (w / Math.max(1, wide(l))) * 100), h / (lines.length * lead)); if (size > best.size + 0.01) best = { lines, size };
  }
  return best;
}
export const shopTitle = (id: BuildingId, f: Facade, zoo: string) => f.sign || (id === 'entrance' ? zoo : BUILDINGS[id].name);

/** Same sign in the workshop and on the street. Work in the proportions
 * of the actual board so short and long shop names both stay legible. */
export function shopSign(g: CanvasRenderingContext2D, text: string, paint: PaintId | null, ratio: number, width: number) {
  const bg = paint ? PAINTS[paint].hex : TILES[0], ink = bright(bg) > .584 ? INK : IVORY;
  const w = ratio * HIGH;
  g.save(); g.scale(width/w, 1); g.fillStyle = bg; g.fillRect(0,0,w,HIGH);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = SHOW;
  const shape = setType(text,w*.93,HIGH*.81,2,t=>g.measureText(t).width);
  g.font = SHOW.replace('100px',shape.size+'px');
  const middle = (shape.lines.length-1)/2;
  shape.lines.forEach((s,i) => {
    const y = HIGH*.521 + (i-middle)*shape.size*1.06;
    g.fillStyle = 'rgba(33,24,13,.27)'; g.fillText(s,w/2,y+5);
    g.fillStyle = ink; g.fillText(s,w/2,y);
  });
  g.restore();
}
export type HeadShot = (id: SpeciesId) => Promise<CanvasImageSource | null>;
interface Placed { key: string; face: SignFace; def: keyof typeof LETTERING | 'shop'; board?: ReturnType<typeof housePlan>['sign']; twoSided?: boolean; paint: PaintId | null; x: number; y: number; z: number; rot: number }

export class Signs {
  private readonly sheet = typeof document === 'undefined' ? null : document.createElement('canvas');
  private map: THREE.CanvasTexture | null = null; private readonly mat: THREE.MeshLambertMaterial; private readonly mesh: THREE.Mesh;
  private list: Placed[] = []; private stamp = ''; private clock = 9; private edits = -1; private frustum = -1; private typed = false;
  private platforms=-1;
  private readonly heads = new Map<SpeciesId, CanvasImageSource | null>(); private gone = false;
  /** `picture` gives the portrait of a species. `wake` asks for a frame, for when it has come in and the zoo stands still. */
  constructor(private scene: THREE.Object3D, private shade: Shade, private houses: Houses, private picture: HeadShot, private wake: () => void) {
    this.mat = patch(new THREE.MeshLambertMaterial(), this.shade, { key: 'sign', vertexPars: 'attribute float aHigh; varying float vHigh;', vertexBegin: 'vHigh = aHigh;', fragmentPars: 'varying float vHigh;',
      // Letters stay plain to read on the side away from the sun. In the evening a lamp under the eaves shines down on them.
      color: 'totalEmissiveRadiance += diffuseColor.rgb * (0.2 + uLamps * vec3(0.86, 0.66, 0.42) * (0.34 + 0.6 * vHigh * vHigh));' });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.visible = false; scene.add(this.mesh);
  }
  /** Names change as animals move in, so the signs are read over now and then, and at once after an edit. */
  frame(sim: Sim, dt: number, cull: Culler, transit:TransitView): void {
    if (!this.sheet) return;
    if(this.platforms!==transit.lightVersion){this.platforms=transit.lightVersion;this.clock=1;}
    if ((this.clock += dt) >= 0.6 || sim.edits !== this.edits || this.frustum !== cull.version) { this.clock = 0; this.edits = sim.edits; this.frustum = cull.version; this.read(sim, cull, transit); }
    this.mesh.visible = this.list.length > 0 && cull.level < 2;
  }
  private read(sim: Sim, cull: Culler, transit:TransitView): void {
    const out: Placed[] = [];
    for (const b of sim.state.buildings) {
      if (!b.facade && !isSign(b.def) && !isTrophy(b.def)) continue;
      const h = this.houses.get(b.id); if (!h || h.op < 0.6) continue;
      if (b.facade) {
        const {x,y,z} = h.spot;
        if (cull.level === 2 || !cull.shows(x,y,z,2.5)) continue;
        const text = shopTitle(b.def,b.facade,sim.state.zooName), paint = h.coat[0], {sign,gate} = housePlan(b.def);
        out.push({ key: JSON.stringify([b.def,text,paint]), face: {text}, def: 'shop', board: sign, twoSided:gate, paint, x, y, z, rot:facing(b.rot) });
        continue;
      }
      if (!isSign(b.def) && !isTrophy(b.def)) continue;
      const face = signFace(sim, b), paint = b.def === 'welcome_arch' ? h.coat[0] : null;
      out.push({ key: [b.def, face.text, face.over ?? '', face.under ?? '', face.species ?? '', paint ?? ''].join('|'), face, def: b.def, paint, x: h.spot.x, y: h.spot.y, z: h.spot.z, rot: facing(b.rot) });
    }
    if(cull.level<2) for(const fleet of transit.fleets.values()){
      if(!fleet.fixed.visible)continue;
      const {line,stations}=fleet.layout;
      for(const [i,p] of stations.entries()){
        if(!cull.shows(p.x,p.up,p.z,1.7)) continue;
        const text=line.stops[i].name,paint=line.color;
        out.push({key:JSON.stringify(['station',text,paint]),face:{text},def:'shop',board:STATION_SIGN,
          twoSided:true,paint,x:p.x,y:p.up,z:p.z,rot:-p.angle});
      }
    }
    const stamp = out.map(s => `${s.key}@${s.x},${s.y.toFixed(3)},${s.z},${s.rot}`).join(';');
    if (stamp === this.stamp) return; this.stamp = stamp; this.list = out; this.draw();
  }
  private head(id: SpeciesId): CanvasImageSource | null {
    const have = this.heads.get(id); if (have !== undefined) return have;
    this.heads.set(id, null); void this.picture(id).then(img => { if (!img || this.gone) return; this.heads.set(id, img); this.draw(); this.wake(); }, () => {}); return null;
  }
  /** Lay out the sheet and draw every face on it. */
  private draw(): void {
    const g = this.sheet?.getContext('2d'); if (!g || !this.list.length || this.gone) return;
    if (!this.typed && document.fonts) { this.typed = true; void Promise.all([document.fonts.load(PLATE), document.fonts.load(SHOW)]).then(() => { this.draw(); this.wake(); }, () => {}); }
    const at = new Map<string, { x: number; y: number; w: number }>(), kinds = [...new Map(this.list.map(s => [s.key, s])).values()].sort((a, b) => a.def.length - b.def.length || (a.key < b.key ? -1 : 1)); let x = 0, y = 0;
    for (const s of kinds) { const w = s.def === 'exhibit_sign' || s.def === 'award_trophy' ? ROW / 2 : ROW; if (x + w > ROW) { x = 0; y += HIGH; } at.set(s.key, { x, y, w }); x += w; }
    const rows = y + HIGH, k = [1, 0.5, 0.25].find(q => rows * q <= TALLEST) ?? 0.25, W = ROW * k, H = 2 ** Math.ceil(Math.log2(rows * k));
    const c = this.sheet!, fresh = !this.map || c.width !== W || c.height !== H; if (fresh) { c.width = W; c.height = H; }
    g.setTransform(k, 0, 0, k, 0, 0);
    for (const s of kinds) { const p = at.get(s.key)!; g.save(); g.beginPath(); g.rect(p.x, p.y, p.w, HIGH); g.clip(); g.translate(p.x, p.y); if (s.board) shopSign(g, s.face.text, s.paint, s.board.w / s.board.h, p.w); else if (s.def === 'welcome_arch') this.banner(g, s, p.w); else this.plaque(g, s, p.w); g.restore(); }
    if (fresh) { this.map?.dispose(); const m = this.map = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 4; const first = !this.mat.map; this.mat.map = m; if (first) this.mat.needsUpdate = true; }
    this.map!.needsUpdate = true; this.hang(at, H / k);
  }
  /** Two faces for every sign, front and back. */
  private hang(at: Map<string, { x: number; y: number; w: number }>, high: number): void {
    const n = this.list.length * 12, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), top = new Float32Array(n); let i = 0;
    for (const s of this.list) {
      const L = s.def === 'shop' ? s.board! : LETTERING[s.def], p = at.get(s.key)!;
      for (const side of s.board && !s.twoSided ? [1] : [1, -1]) {
        const a = s.rot + (side < 0 ? Math.PI : 0), cs = Math.cos(a), sn = Math.sin(a), e = 1.5;      // a hair inside its place, so that no neighbor shows at the edge
        for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
          const dx = (u - 0.5) * L.w, dz = L.z;
          pos.set([s.x + dx * cs + dz * sn, s.y + L.y + (v - 0.5) * L.h, s.z - dx * sn + dz * cs], i * 3); nor.set([sn, 0, cs], i * 3);
          uv.set([(p.x + e + u * (p.w - 2 * e)) / ROW, 1 - (p.y + e + (1 - v) * (HIGH - 2 * e)) / high], i * 2); top[i] = v; i++;
        }
      }
    }
    const g = this.mesh.geometry; g.dispose(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aHigh', new THREE.BufferAttribute(top, 1)); g.setDrawRange(0,i);
  }
  private lines(g: CanvasRenderingContext2D, text: string, font: string, x: number, y: number, w: number, h: number, most: number, paint: (line: string, x: number, y: number) => void, top = 1e9): number {
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const t = setType(text, w, h, most, l => g.measureText(l).width), size = Math.min(top, t.size); g.font = font.replace('100px', `${size.toFixed(1)}px`);
    const lead = size * 1.06, first = y - (t.lines.length * lead) / 2 + size * 0.86; t.lines.forEach((l, i) => paint(l, x, first + i * lead)); return size;
  }
  /** Pine letters on ivory, with whoever lives there in a round window at the left. */
  private plaque(g: CanvasRenderingContext2D, s: Placed, W: number): void {
    g.fillStyle = PLAQUE; g.fillRect(0, 0, W, HIGH); g.strokeStyle = BRASS; g.lineWidth = 4; g.beginPath(); g.roundRect(13, 13, W - 26, HIGH - 26, 16); g.stroke();
    let left = 34; const { species } = s.face;
    if (species) {
      const r = 82, cx = 24 + r, cy = HIGH / 2, img = this.head(species), sky = g.createLinearGradient(0, cy - r, 0, cy + r); sky.addColorStop(0, '#BFE4EE'); sky.addColorStop(0.62, '#E8F1CF'); sky.addColorStop(0.63, '#A9CC72'); sky.addColorStop(1, '#8DB95A');
      g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = sky; g.fill(); g.clip(); if (img) g.drawImage(img, cx - r * 0.96, cy - r * 0.94, r * 1.92, r * 1.92); g.restore();
      g.lineWidth = 9; g.strokeStyle = PINE; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.lineWidth = 3; g.strokeStyle = '#E8C56A'; g.beginPath(); g.arc(cx, cy, r - 1, 0, 7); g.stroke(); left = cx + r + 12;
    }
    g.fillStyle = PINE; const right = W - 24, { under } = s.face;
    if (under) { this.lines(g, s.face.text, PLATE, W / 2, 104, W - 68, 144, 2, (l, x, y) => g.fillText(l, x, y), 78); g.fillStyle = '#7A5418'; this.lines(g, under, PLATE, W / 2, 210, W - 90, 46, 1, (l, x, y) => g.fillText(l, x, y), 38); return; }
    this.lines(g, s.face.text, PLATE, (left + right) / 2, HIGH / 2, right - left, HIGH - 62, 3, (l, x, y) => g.fillText(l, x, y), 84);
  }
  /** Big round letters on enamel, light on dark or dark on light, whatever the board is painted. */
  private banner(g: CanvasRenderingContext2D, s: Placed, W: number): void {
    const face = s.paint ? PAINTS[s.paint].hex : ENAMEL, pale = bright(face) > 0.56, ink = pale ? INK : IVORY, edge = pale ? 'rgba(255,255,255,.55)' : 'rgba(10,22,18,.5)';
    g.fillStyle = face; g.fillRect(0, 0, W, HIGH); const { over, text } = s.face;
    g.strokeStyle = pale ? '#A8762A' : '#E9C062'; g.lineWidth = 6; g.beginPath(); g.roundRect(9, 9, W - 18, HIGH - 18, 26); g.stroke();
    g.lineJoin = 'round'; const put = (l: string, x: number, y: number) => { g.strokeStyle = edge; g.lineWidth = 12; g.strokeText(l, x, y + 4); g.fillStyle = ink; g.fillText(l, x, y); };
    if (over) { this.lines(g, over, SHOW, W / 2, 58, W * 0.8, 62, 1, put, 58); this.lines(g, text, SHOW, W / 2, 161, W - 84, 166, 1, put, 150); }
    else this.lines(g, text, SHOW, W / 2, HIGH / 2, W - 84, HIGH - 48, 2, put, 170);
  }
  dispose(): void { this.gone = true; this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.map?.dispose(); this.mat.dispose(); this.heads.clear(); }
}
