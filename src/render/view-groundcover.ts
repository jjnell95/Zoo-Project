// Fine growth at animal scale. Keep one sliding patch of real curved
// blades around the subject, independent of zoo size. These are details of
// a terrain tile and never count as plants, cover or obstacles.
import * as THREE from 'three';
import type { TerrainId } from '../core/types.ts';
import { TERRAIN_IDS } from '../content/ids.ts';
import { soilType } from '../content/terrain.ts';
import { groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { noiseAt } from './view-shade.ts';
import { waterBlade, holdfast, ditches, ditchDepth, nearWater, reliefY, waterness, Tris, MODE, SALT_TANK, PASSAGE_BED, type Relief } from './view-relief.ts';

// Frequency, maximum blade height in tiles, breadth, and flowers.
type Grass = [frequency: number, height: number, width: number, flower?: number];
const stands: Partial<Record<TerrainId, Grass>> = {
  lawn: [0.72, 0.039, 0.0038, 0.018],
  meadow: [0.94, 0.098, 0.0058, 0.245],
  savanna: [0.74, 0.105, 0.0063, 0.012],
  straw: [0.61, 0.133, 0.0043],
  prairie: [0.82, 0.115, 0.0055, 0.046],
  fescue: [0.97, 0.14, 0.005],
  jungle: [0.66, 0.13, 0.013, 0.016],
  moss: [0.69, 0.051, 0.0061],
  bamboo_mat: [0.34, 0.088, 0.0072],
  woodland: [0.38, 0.072, 0.0068, 0.016],
  leaves: [0.13, 0.058, 0.0061],
  taiga: [0.28, 0.06, 0.006],
  needlebed: [0.17, 0.046, 0.0044],
  redearth: [0.33, 0.085, 0.0059],
  mud: [0.17, 0.082, 0.0049],
  peat: [0.34, 0.105, 0.0059, 0.015],
  silt: [0.11, 0.098, 0.0035],
  hummocks: [0.62, 0.145, 0.007, 0.009],
  marsh: [0.89, 0.175, 0.005, 0.055],
  tundra: [0.87, 0.066, 0.0052, 0.23],
  lichen_rock: [0.22, 0.039, 0.0037, 0.013],
  moraine: [0.04, 0.053, 0.0041],
  feather_moss:[.83,.043,.0061], bilberry_heath:[.76,.078,.008,.039],
  rain_litter:[.59,.113,.012],laterite:[.15,.073,.0057],
  petal_lawn:[.72,.046,.0041,.094],blue_flower_field:[.92,.121,.0063,.58],
  maple_drift:[.17,.059,.0066],ginkgo_leaves:[.21,.064,.0063],
  mossy_stone:[.19,.054,.0051],fern_bank:[.89,.159,.011],
  steppe:[.69,.138,.0068,.21],lenga_floor:[.32,.071,.0068],
  oak_litter:[.26,.068,.0069],bluebell_wood:[.81,.099,.007,.346],
  redwood_duff:[.216,.052,.0056],sorrel_bed:[.914,.064,.0076,.107],
  flood_meadow:[.87,.122,.0062,.031],peat_bank:[.316,.093,.0064,.009],
  alder_litter:[.288,.073,.007,.024],coastal_turf:[.734,.088,.006,.081],
  basalt_shore:[.056,.075,.0048],oyster_sand:[.044,.086,.0043],
  pasture:[.58,.055,.0065,.041], tall_grass:[.89,.242,.0088,.143],
  granite:[.045,.081,.006],alpine_meadow:[.844,.125,.0076,.294],
  wind_sand:[.04,.079,.0038],desert_pavement:[.12,.068,.004],
};
const settings = TERRAIN_IDS.map((t) => stands[t]);
const TAU = Math.PI * 2;
const GRASS = 8,
  GREEN = 16,
  STRAW = 24,
  WHITE = 32,
  YELLOW = 40,
  MAUVE = 48,
  RED = 56,
  EEL = 64,
  KELP = 72,
  DULSE = 80,
  AMBER = 88,
  ROOT_SHADE = 96,
  NACRE = 97, PINK_SHELL = 99, SHINGLE = 103,
  LITTER = ROOT_SHADE + 4;     // crumbs of soil, a dry stem, a fallen leaf, by the last two bits. Its neighbors 104 and up are the rushes of view-relief.ts

/** Fan the blades away from the root. Three triangles put a bend at the
 * waist and let the tip follow the wind further than the base. */
function blade(
  out: Tris,
  id: number,
  x: number,
  y: number,
  z: number,
  h: number,
  w: number,
  a: number,
  lean: number,
  tone: number,
  tag: number,
) {
  const dx = Math.cos(a),
    dz = Math.sin(a);
  const sx = dz * w,
    sz = -dx * w;
  const mx = x + dx * h * lean * 0.26,
    my = y + h * 0.59,
    mz = z + dz * h * lean * 0.26;
  const tx = x + dx * h * lean,
    ty = y + h * (1 - lean * 0.21),
    tz = z + dz * h * lean;
  const root = Math.floor(tone * 0.34),
    tip = Math.min(255, Math.floor(tone * 1.58));
  const r = tag,
    m = tag + 1,
    t = tag + 2;
  out.tri(x - sx, y, z - sz, x + sx, y, z + sz, mx + sx * 0.6, my, mz + sz * 0.6, MODE.blade, id, root, root, tone, r, r, m);
  out.tri(x - sx, y, z - sz, mx + sx * 0.6, my, mz + sz * 0.6, mx - sx * 0.6, my, mz - sz * 0.6, MODE.blade, id, root, tone, tone, r, m, m);
  out.tri(mx - sx * 0.6, my, mz - sz * 0.6, mx + sx * 0.6, my, mz + sz * 0.6, tx, ty, tz, MODE.blade, id, tone, tone, tip, m, m, t);
}

/** The finest growth is one long triangle, bowed only by its lean: at this size the eye reads a stroke, and three fit where one bent blade did. */
function wisp(out: Tris, id: number, x: number, y: number, z: number, h: number, w: number, a: number, lean: number, tone: number, tag: number) {
  const dx = Math.cos(a), dz = Math.sin(a), sx = dz * w, sz = -dx * w;
  out.tri(x - sx, y, z - sz, x + sx, y, z + sz, x + dx * h * lean, y + h * (1 - lean * 0.24), z + dz * h * lean, MODE.blade, id, Math.floor(tone * 0.4), Math.floor(tone * 0.4), Math.min(255, Math.floor(tone * 1.5)), tag, tag, tag + 2);
}
/** What lies between the clumps: crumbs of soil, dry stems and, under trees, leaves. */
function litter(out: Tris, id: number, x: number, y: number, z: number, a: number, size: number, kind: number, tone: number) {
  const dx = Math.cos(a), dz = Math.sin(a), tag = LITTER + kind;
  if (kind === 1) { const l = size * 5.2, w = size * 0.27; out.tri(x - dz * w, y + 0.0015, z + dx * w, x + dz * w, y + 0.0015, z - dx * w, x + dx * l, y + size * 0.7, z + dz * l, MODE.blade, id, tone, tone, tone, tag); return; }
  const l = size * (kind === 2 ? 1.7 : 1), w = size * (kind === 2 ? 0.75 : 0.85), up = y + size * (kind === 2 ? 0.34 : 0.62), low = y - size * 0.1;
  out.tri(x - dx * l, low, z - dz * l, x - dz * w, kind === 2 ? up : low, z + dx * w, x + dx * l * 0.2, up, z + dz * l * 0.2, MODE.blade, id, tone, tone, tone + 22, tag);
  out.tri(x - dz * w, kind === 2 ? up : low, z + dx * w, x + dx * l, low, z + dz * l, x + dx * l * 0.2, up, z + dz * l * 0.2, MODE.blade, id, tone - 12, tone, tone + 10, tag);
  out.tri(x - dx * l, low, z - dz * l, x + dx * l * 0.2, up, z + dz * l * 0.2, x + dz * w, low, z - dx * w, MODE.blade, id, tone - 20, tone + 8, tone - 20, tag);
}

/** Small, paired pinnae on a curved rachis. The pairs shorten near
 * the crown so the silhouette tapers to one point. */
function fernSpray(out:Tris,id:number,x:number,y:number,z:number,h:number,a:number){
  for(let k=0;k<4;k++){
    const angle=a+2.4*k,dx=Math.cos(angle)*h,dz=Math.sin(angle)*h;
    const high=1.2-.141*k;
    let u=x,v=z,t=y;
    for(let i=1;i<=6;i++){
      const f=i/6,d=f*f*.44+f*.52;
      const u2=x+d*dx,v2=z+d*dz,t2=y+h*f*(high-.54*f);
      const w=.041+.152*Math.sin(f*2.94);
      const c=i<3?GREEN+1:GREEN+2;
      for(const side of [1,-1])
        out.tri(u,t,v,u2,t2,v2,u2-side*dz*w+.031*dx,t2+h*.051,v2+side*dx*w+.031*dz,
          MODE.blade,id,65+i*7,111+i*5,159+i*5,c,c,c);
      u=u2;v=v2;t=t2;
    }
  }
}

/** Drooping oat grains hang from separate branches. Keep each stem
 * rooted and use the same flex for the awns as the top of the stalk. */
function seedHead(out:Tris,id:number,x:number,y:number,z:number,h:number,a:number){
  const dx=Math.cos(a),dz=Math.sin(a),r=h*.011;
  const u=x+h*.18*dx,v=z+h*.18*dz;
  out.tri(x-r,y,z,x+r,y,z,u,y+h,v,MODE.blade,id,66,68,129,STRAW,STRAW,STRAW+2);
  out.tri(x,y,z-r,x,y,z+r,u,y+h,v,MODE.blade,id,65,76,148,STRAW,STRAW,STRAW+2);
  for(let i=0;i<4;i++){
    const angle=a+2.39*i,ca=Math.cos(angle),sa=Math.sin(angle),t=1-i*.061;
    const bx=x+(u-x)*t,bz=z+(v-z)*t,by=y+t*h;
    const reach=h*(.037+i*.026),tipX=bx+ca*reach,tipZ=bz+sa*reach,tipY=by+h*(.042+i*.008);
    out.tri(bx-r*.48,by,bz,bx+r*.48,by,bz,tipX,tipY,tipZ,MODE.blade,id,113,123,154,STRAW+2);
    const w=h*.014,q=tipX+h*.042*ca,s=tipZ+h*.042*sa,m=tipY-h*.038;
    out.tri(tipX,tipY,tipZ,q+sa*w,m,s-ca*w,q-sa*w,m,s+ca*w,MODE.blade,id,172,126,168,STRAW+2);
    out.tri(q+sa*w,m,s-ca*w,q+ca*w,m-h*.069,s+sa*w,q-sa*w,m,s+ca*w,MODE.blade,id,156,114,138,STRAW+2);
  }
}

function bloom(out: Tris, id: number, x: number, y: number, z: number, h: number, turn: number, color: number) {
  const tag = color < 0.41 ? WHITE : color < 0.65 ? YELLOW : color < 0.86 ? MAUVE : RED;
  const r = Math.max(0.012, h * 0.185),
    dx = r * 0.44,
    top = y + h;
  if(id===bluebells){
    // A nodding raceme with flowers on one side of the stem. The same
    // geometry turns into seed capsules after the spring flush.
    const tx=Math.cos(turn),tz=Math.sin(turn);
    out.tri(x-.003,y,z,x+.003,y,z+.003,x+tx*r,top,z+tz*r,MODE.blade,id,63,78,127,GREEN,GREEN,GREEN+2);
    for(let i=0;i<4;i++){
      const q=1-i*.099,px=x+q*r*tx,pz=z+q*r*tz,py=y+q*h,
        width=r*(.34+.07*i),to=turn+(i%2?1:-1)*.56,
        bx=px+Math.cos(to)*r*.71,bz=pz+Math.sin(to)*r*.71;
      for(let j=0;j<3;j++){
        const a=turn+j*TAU/3,b=a+TAU/3;
        out.tri(px,py,pz,bx+width*Math.cos(a),py-r,bz+width*Math.sin(a),
          bx+width*Math.cos(b),py-r,bz+width*Math.sin(b),MODE.blade,id,
          77,157,126,MAUVE+2);
      }
    }
    return;
  }
  // Petal and stem tips use the same wind weight.
  out.tri(x - 0.003, y, z, x + 0.003, y, z + 0.002, x + dx, top, z, MODE.blade, id, 46, 46, 128, GREEN, GREEN, GREEN + 2);
  out.tri(x, y, z - 0.003, x, y, z + 0.003, x + dx, top, z, MODE.blade, id, 46, 46, 128, GREEN, GREEN, GREEN + 2);
  x += dx;
  const petals = tag === RED ? 4 : 7;
  for (let j = 0; j < petals; j++) {
    const a = turn + (j * TAU) / petals,
      ca = Math.cos(a),
      sa = Math.sin(a);
    const w = r * (tag === RED ? 0.65 : 0.32),
      tx = x + r * ca,
      tz = z + r * sa;
    const ty = top + r * (tag === RED ? 0.55 : 0.26) + 0.27 * r * sa;
    out.tri(x, top, z, tx - w * sa, ty, tz + w * ca, tx + w * sa, ty, tz - w * ca, MODE.blade, id, 77, 135, 154, tag + 2);
    out.tri(
      tx - w * sa,
      ty,
      tz + w * ca,
      tx + r * 0.27 * ca,
      ty + r * 0.12,
      tz + r * 0.27 * sa,
      tx + w * sa,
      ty,
      tz - w * ca,
      MODE.blade,
      id,
      135,
      176,
      154,
      tag + 2,
    );
  }
  const c = r * 0.36,
    b = top + c * 0.57;
  out.tri(x - c, b, z - c, x + c, b, z - c, x, b + c * 0.6, z + c, MODE.blade, id, 143, 175, 147, YELLOW + 2);
  out.tri(x - c, b, z + c, x + c, b, z + c, x, b + c * 0.6, z - c, MODE.blade, id, 138, 133, 167, YELLOW + 2);
}

// Short ribbons of eelgrass and tufts of branching red algae. Very fine
// shoots grow on sand, with thicker and taller colonies on the rocky shelf.
// Leave broad glades of sand between patches, including in big tanks.
// Cast shells and water-worn stones sit in the gaps between plants.
// At this scale they only belong to the sliding wildlife patch. The
// ribs run out from a common hinge with a little light on the lip.
function flake(out:Tris,id:number,x:number,y:number,z:number,angle:number,r:number,tag:number,seed:number){
  const shell=tag!==SHINGLE;
  const c=Math.cos(angle),s=Math.sin(angle),tall=r*(shell?.368:.461);
  const count=shell?10:7,hue=92+seed*43;
  const hx=x-(shell?.51:.13)*r*c,hz=z-(shell?.51:.13)*r*s;
  let px=0,pz=0;
  for(let j=0;j<=count;j++){
    const a=j*TAU/count;
    const front=Math.cos(a),width=shell?.72+.24*front:.67;
    const size=r*(1+.084*Math.sin(3*a+seed*7));
    const u=size*front,v=size*width*Math.sin(a);
    const q=x+u*c-v*s,b=z+u*s+v*c;
    if(j){
      const glint=shell?(j%2?1.17:.816):.67+.33*Math.sin(j);
      out.tri(hx,y+tall,hz,q,y+.001,b,px,y+.001,pz,MODE.blade,id,hue*1.21,hue*glint,hue*glint,tag);
    }
    px=q;pz=b;
  }
}

const shells=TERRAIN_IDS.map(t=>t==='shell_bed'||t==='oyster_sand');
const gravelBank=TERRAIN_IDS.map(t=>soilType(t)==='scree'||t==='tidal_rock'||t==='black_sand');
function shingle(r:Relief,x:number,z:number,id:number,salt:boolean,out:Tris){
  const bank=gravelBank[id],bar=shells[id]&&salt;
  if(!salt&&(!bank||TERRAIN_IDS[id]==='tidal_rock'))return;
  if(!bank&&!bottom[id])return;
  const groups=bar?8:bank?5:3;
  for(let i=0;i<groups;i++){
    const u=9*x+i,seed=hash2(u,z,6140);
    if(seed<(bar?.097:bank?.179:.351))continue;
    const px=x+.078+.844*hash2(u,z,6141),pz=z+.078+.844*hash2(u,z,6142);
    const size=(bar?.022:bank?.029:.017)*(.57+.72*seed);
    const y=groundY(r.world,px,pz);
    const count=1+Math.floor(hash2(u,z,6143)*3.78);
    for(let k=0;k<count;k++){
      const angle=k*2.4+seed*7,dist=k===0?0:size*(1.16+.47*k);
      const dx=px+dist*Math.cos(angle),dz=pz+dist*Math.sin(angle);
      const tint=hash2(u,z+k,6144),width=size*(k===0?1:.26+.51*tint);
      const tag=!salt||tint<(bank?.867:.173)?SHINGLE:tint>.739?PINK_SHELL:NACRE;
      if(k===0)holdfast(out,id,dx,y,dz,width*1.57,ROOT_SHADE);
      flake(out,id,dx,y,dz,angle+tint*7,width,tag,tint);
    }
  }
}

const bottom = TERRAIN_IDS.map(t=>soilType(t)==='reef'?2:soilType(t)==='sand'?1:0);
function seaBed(r: Relief, x: number, z: number, id: number, out: Tris) {
  const tile=z*r.world.w+x, bed=r.beds?.[tile], salt=r.tank[tile]===SALT_TANK;
  if(bed===PASSAGE_BED)return;
  shingle(r,x,z,id,salt,out);
  const rich = salt&&bottom[id]===2;
  if (!bed&&(!salt||!bottom[id])) return;
  const cells = rich ? 6 : 5;
  for(let i=0; i<cells*cells; i++){
    const u=x*cells+i%cells, v=z*cells+Math.floor(i/cells);
    const patch=hash2(u>>1,v>>1,1214);
    const q=((i%cells)*2>=cells?1:0)+(Math.floor(i/cells)*2>=cells?2:0);
    const live=!!bed&&!!(bed&(1<<q));
    if(!live && !salt)continue;
    if(hash2(u,v,1235) > (live?.83:rich?.53:.29)*(.032+patch*patch*1.68)) continue;
    const px = (u+.14+hash2(u,v,1201)*.72)/cells, pz=(v+.14+hash2(u,v,1202)*.72)/cells;
    const a=hash2(u,v,1210)*TAU;
    const kind = hash2(u>>1,v>>1,1232);
    const tag=rich&&kind<.38?(kind<.187?DULSE:AMBER):kind>.68?KELP:EEL;
    const red=tag===AMBER||tag===DULSE;
    const length = (live?.215:rich?.154:.102)*(.3+.7*hash2(u,v,1205))*(.74+.49*patch);
    const wide=(red?.01135:tag===EEL?.00372:.0084)*(.631+hash2(u,v,1212)*.744);
    const form=red?'fan':tag===EEL?'ribbon':'paddle';
    const floor=groundY(r.world,px,pz);
    holdfast(out,id,px,floor,pz,Math.min(.083,.016+.58*length),ROOT_SHADE);
    const tone=98+Math.floor(hash2(u,v,1228)*51);
    for(let k=0;k<(red?6:tag===KELP?5:6);k++){
      const dir=a+k*2.4;
      const len=length*(.61+.5*hash2(u,v,k+1216));
      const lean=(red?.27:.185)+hash2(u,v,1241+k)*(red?.61:.67);
      waterBlade(out,id,px+.006*Math.cos(dir),floor-.004,pz+.006*Math.sin(dir),len,wide,dir,lean,tone+(k%4)*8,tag,form);
    }
  }
}

/** All variation is keyed to world tiles, so a patch boundary can move
 * without changing any overlapping blade or disturbing the simulation. */
export function groundCoverTile(r: Relief, x: number, z: number, out: Tris) {
  const w = r.world,
    tile = z * w.w + x,
    id = w.terrain[tile],
    stand = settings[id];
  if (r.built[tile] || w.path[tile]) return;
  if (r.tank[tile]) return seaBed(r,x,z,id,out);
  if (!stand) return;
  const [frequency, height, width, flowers] = stand;
  const d = ditches(r, x, z),
    wet = nearWater(r, x, z);
  const dry = id===savanna || id===straw || id===earth || id===sand || id===gravel;
  const woods = id===woodland || id===jungle || id===moss || id===leaf || id===duff || id===sorrel || id===oak || id===lenga || id===ginkgo || id===maple || id===fern || id===bluebells || id===feather || id===heath;
  const count = id === meadow || id === alpine || id===blues ? 8 : 7, flow = r.flow;
  for (let i = 0; i < count * count; i++) {
    const u = x * count + (i % count),
      v = z * count + Math.floor(i / count);
    // Two sizes of drift: glades a couple of tiles across, and thick and thin places a stride apart within them.
    const patch = noiseAt(u/count*1.62, v/count*1.62, 1), near = noiseAt(u/count*4.3 + 9, v/count*4.3 + 5, 2);
    const px = (u + 0.1 + hash2(u, v, 102) * 0.8) / count,
      pz = (v + 0.1 + hash2(u, v, 103) * 0.8) / count, grows = hash2(u, v, 100) <= frequency * Math.max(.07, patch * 2.55 - .35) * (0.55 + 0.9 * near);
    const loose = !grows && hash2(u, v, 150) < (woods ? 0.62 : dry ? 0.5 : 0.3);
    if (!grows && !loose) continue;
    if (flow?.near[tile] && flow.covers(px, pz, 0.05)) continue;
    if ((wet && waterness(r, px, pz) > 0.31) || (d.length && ditchDepth(d, px, pz, .205) > 0)) continue;
    const py = reliefY(r, px, pz, d, wet) - 0.005;
    const a = hash2(u, v, 104) * TAU;
    if (loose) {
      const roll = hash2(u, v, 151), kind = roll < 0.4 ? 0 : roll < (woods ? 0.55 : 0.92) ? 1 : 2;
      litter(out, id, px, py + 0.005, pz, a, 0.0075 + 0.0105 * hash2(u, v, 152) ** 2, kind, 78 + Math.floor(hash2(u, v, 153) * 78));
      continue;
    }
    // One clump in seven is a tussock, taller, wider and with a dry heart. The rest are sprigs: a blade or two in a fine undergrowth.
    const tussock = hash2(u, v, 109) < 0.09 + 0.1 * patch,
      h = height * (0.5 + hash2(u, v, 105) * 0.66) * (0.37 + patch * 1.27) * (tussock ? 1.3 : 0.92);
    if(id===fern && (tussock || hash2(u,v,188)<.134)){
      fernSpray(out,id,px,py,pz,h*1.421,a);
      continue;
    }
    const col = dry ? (hash2(u >> 1, v >> 1, 106) > 0.18 ? STRAW : GREEN) : woods ? GREEN : GRASS;
    // Light and dark come clump by clump, over a slower wash of both.
    const tone = 62 + Math.floor(hash2(u, v, 107) * 50 + near * 34);
    const blades = tussock ? 9 + Math.floor(hash2(u, v, 108) * 5) : 1 + Math.floor(hash2(u, v, 108) * 2.2), fringe = tussock ? 4 : 3 + Math.floor(hash2(u, v, 111) * 3);
    for (let k = 0; k < blades + fringe; k++) {
      const q = hash2(u, v, 110 + k), long = h * (0.42 + 0.72 * q), spread = k * 2.4 + a, dead = hash2(u, v, 160 + k) < 0.13;
      // Outer blades of a tussock arch over, the inner ones stand.
      const rim = tussock ? k / blades : 0.5, lean = Math.min(1.15, 0.1 + 0.55 * rim + hash2(u, v, 120 + k) * 0.62), root = (tussock ? 0.005 + 0.019 * Math.sqrt(rim) : 0.006 + 0.012 * q);
      const bx = px + Math.cos(spread) * root, bz = pz + Math.sin(spread) * root, w = width * (0.44 + 0.42 * hash2(u, v, 130 + k)), t = Math.min(150, tone + (k % 5) * 6), c = dead && !dry ? STRAW : col;
      if (k < blades) blade(out, id, bx, py, bz, long, w, spread, lean, t, c);
      else wisp(out, id, bx + Math.cos(spread) * 0.013, py, bz + Math.sin(spread) * 0.013, long * 0.72, w * 0.92, spread, lean, t, c);
    }
    if (flowers && hash2(u, v, 140) < flowers){
      const stem=height*(.79+.74*hash2(u,v,141));
      if((id===oats||id===steppe)&&hash2(u>>1,v>>1,139)<.935)seedHead(out,id,px,py,pz,stem,a);
      else bloom(out,id,px,py,pz,id===oats?stem*.42:stem,a,hash2(u>>1,v>>1,142));
    }
  }
}
const [savanna, straw, earth, woodland, jungle, moss, meadow, bluebells, duff, sorrel, alpine, sand, gravel, leaf, oak, feather, heath, oats, steppe, lenga, petals, blues, maple, ginkgo, fern] = (
  ['savanna','straw','redearth','woodland','jungle','moss','meadow','bluebell_wood',
    'redwood_duff','sorrel_bed','alpine_meadow','wind_sand','desert_pavement','rain_litter','oak_litter','feather_moss','bilberry_heath','tall_grass','steppe','lenga_floor','petal_lawn','blue_flower_field','maple_drift','ginkgo_leaves','fern_bank'] as const
).map((id) => TERRAIN_IDS.indexOf(id));

/** One draw call only when close enough to see a blade. The geometry
 * buffer grows as needed and follows the nearest whole tile. Outside the
 * inner ring the shader shortens blades before they leave the patch. */
export class GroundCover {
  readonly focus = new THREE.Vector3();
  private readonly data = new Tris();
  private readonly mesh: THREE.Mesh;
  private readonly spans:{x:number;z:number;start:number;count:number}[]=[];
  private x = NaN;
  private z = NaN;
  constructor(group: THREE.Object3D, material: THREE.Material) {
    const m = (this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material));
    m.visible = false;
    m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
  }
  invalidate() {
    this.x = NaN;
    this.spans.length=0;
  }

  /** Keep overlapping tiles in the original buffer. Copy each old
   * span only toward the start so no unread tile can be overwritten.
   * A step along one axis now grows eight tiles instead of 64. */
  private grow(r:Relief,u:number,v:number){
    const t=this.data,w=r.world;
    const x0=Math.max(0,u-4),x1=Math.min(w.w,u+4);
    const z0=Math.max(0,v-4),z1=Math.min(w.h,v+4);
    let keep=0;
    t.n=0;
    for(const tile of this.spans){
      const {x,z,start,count}=tile;
      if(x<x0||x>=x1||z<z0||z>=z1)continue;
      if(start!==t.n&&count){
        t.pos.copyWithin(3*t.n,3*start,3*(start+count));
        t.nor.copyWithin(4*t.n,4*start,4*(start+count));
        t.mat.copyWithin(4*t.n,4*start,4*(start+count));
      }
      tile.start=t.n;
      t.n+=count;
      this.spans[keep++]=tile;
    }
    this.spans.length=keep;
    for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){
      if(x>=this.x-4&&x<this.x+4&&z>=this.z-4&&z<this.z+4)continue;
      const start=t.n;
      groundCoverTile(r,x,z,t);
      this.spans.push({x,z,start,count:t.n-start});
    }
    this.x=u;this.z=v;
  }
  update(relief: Relief, x: number, z: number, pixels: number) {
    const m = this.mesh;
    const scale = Math.max(0, Math.min(1, (pixels - 123) / 84));
    this.focus.set(x, z, scale);
    if (!scale) {
      m.visible = false;
      return;
    }
    const u = Math.round(x),
      v = Math.round(z);
    if (u !== this.x || v !== this.z) {
      this.grow(relief,u,v);
      const t=this.data;
      if (t.n && m.geometry.attributes.position?.array !== t.pos) {
        m.geometry.dispose();
        const g = (m.geometry = new THREE.BufferGeometry());
        g.setAttribute('position', new THREE.BufferAttribute(t.pos, 3).setUsage(THREE.DynamicDrawUsage));
        g.setAttribute('normal', new THREE.BufferAttribute(t.nor, 4, true).setUsage(THREE.DynamicDrawUsage));
        g.setAttribute('aMat', new THREE.BufferAttribute(t.mat, 4).setUsage(THREE.DynamicDrawUsage));
      }
      if (t.n)
        for (const a of Object.values(m.geometry.attributes) as THREE.BufferAttribute[]) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, t.n * a.itemSize);
          a.needsUpdate = true;
        }
      m.geometry.setDrawRange(0, t.n);
    }
    m.visible = this.data.n > 0;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}

// Tags in aMat.w share eight values per material, the last three bits
// specifying how far along the stem each corner lies.
export const COVER_VERTEX = /* glsl */ `
  int materialId = tag & 248;
  float t = float(tag & 7) * .5;
  float show = (1. - smoothstep(2.42,3.43,length(p - uCover.xy))) * uCover.z;
  float sway = (sin(uTime*1.6 + p.x*1.7 + p.y*2.3) + sin(uTime*2.46 + p.x*4.6) * .39) * uWind;
  transformed.xz += t*t * vec2(.012,.005) * sway;
  // A linear drop hides short grass for most of the fade. Keep it above
  // ground through the middle of the range, then sink it at the perimeter.
  float sink = 1.-show;
  transformed.y -= sink*sink*sink*.3;
  // Green shoots keep something of the ground they stand in, or they look planted on a dry plain.
  if (materialId == ${GREEN}) c = mix(c, vec3(.101,.205,.044)*TONE, .74);
  if (KIND.y == ${fern} && materialId == ${GREEN}) c = vec3(.164,.386,.069)*TONE;
  if (materialId == ${STRAW}) c = mix(c,vec3(.58,.411,.135)*TONE,.65);
  if((KIND.y==${oats}||KIND.y==${steppe}) && materialId<=${STRAW})
    c=mix(c, mix(vec3(.28,.29,.056),vec3(.6,.404,.124),.3+.36*uMonthMix.z+.30*uMonthMix.w)*TONE,.4);
  if (materialId == ${GRASS}) c *= vec3(.75,.86,.58);
  if(tag==${NACRE}||tag==${PINK_SHELL}||tag==${SHINGLE}){
    transformed.xz=p;
    vec3 nacre=tag==${PINK_SHELL}?vec3(.67,.34,.247):vec3(.804,.706,.507);
    vec3 stone=mix(vec3(.094,.088,.091),vec3(.292,.266,.231),.5+.5*sin(p.y*27.+8.*p.x));
    c=(tag==${SHINGLE}?stone:nacre)*TONE;
    vSpray=vec2(-2.,1.);
  } else if ((tag & 252) == ${LITTER}) {
    t = float(tag & 3) * .5;
    // t is the kind here: soil, straw or leaf. None of it bends.
    transformed.xz = p;
    c = (t < .25 ? mix(c, vec3(.17,.115,.066)*TONE, .7) : t < .75 ? vec3(.50,.385,.17)*TONE : mix(vec3(.36,.17,.055), vec3(.42,.29,.09), fract(p.x*7.3 + p.y*5.1))*TONE);
    c = mix(c, vec3(.8,.86,.92), uSnow*.5);
    vSpray = vec2(-1.,1.);
  } else if (materialId == ${ROOT_SHADE}) {
    transformed = position;
    vSpray = vec2(-3.,t*show);
  } else if (materialId >= ${EEL}) {
    t *= 2./7.;
    vec3 weed = materialId == ${EEL} ? vec3(.092,.31,.133) :
      materialId == ${KELP} ? vec3(.234,.355,.069) :
      materialId == ${DULSE} ? vec3(.504,.066,.126) : vec3(.506,.258,.056);
    c = weed*TONE*mix(vec3(.61,.76,.78),vec3(1.18,1.04,.74),t);
    float flow=.73+.27*uWind;
    float wave=sin(p.y*1.19+uTime*.96-t*.83)*flow;
    transformed.xz=p+t*t*(vec2(.006,.003)*sway+vec2(.018,.006)*wave);
    transformed.y+=t*t*.006*wave;
    vSpray = vec2(-2.,t);
  } else if (materialId >= ${WHITE}) {
    vec3 tint = materialId == ${WHITE} ? vec3(.96,.88,.63) :
      materialId == ${YELLOW} ? vec3(1.,.54,.026) :
      materialId == ${MAUVE} ? vec3(.51,.20,.79) : vec3(.97,.05,.016);
    if(KIND.y == ${sorrel}) tint=mix(vec3(.15,.32,.077),vec3(.97,.81,.91),uMonthMix.y+.18*uMonthMix.z);
    if(KIND.y == ${bluebells}) tint=mix(vec3(.22,.257,.057),vec3(.18,.131,.8),uMonthMix.y+.28*uMonthMix.z);
    if(KIND.y == ${petals}) tint=materialId==${WHITE}?vec3(1.,.825,.828):vec3(1.,.287,.564);
    if(KIND.y == ${blues}) tint=materialId==${WHITE}?vec3(.392,.688,1.):vec3(.13,.391,.953);
    c = tint * TONE;
  } else {
    c *= mix(vec3(.76,.88,.63),vec3(1.11,1.,.74),t);
    vSpray = vec2(-1.,t);
  }
  if(uTouchCount>0 && t>0. && materialId<${ROOT_SHADE})
    transformed+=min(1.,t)*vec3(.093,.073,.093)*brushPast(position)*show;
  if (materialId < ${EEL}) c = mix(c,vec3(.8,.86,.92),uSnow*.63);
`;
