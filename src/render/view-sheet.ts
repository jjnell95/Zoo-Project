// The painted ground, kept from one frame to the next. Working out which paper shows at a point, how it is worn and what lies on
// it takes some thirty texture reads, and none of that changes while the camera stands still. The view is a true isometric, so
// sliding the camera only slides the picture. The ground is therefore painted once, without light or shadow, in squares pinned
// to the picture plane, and every frame afterwards reads one dot of that painting per pixel. Squares are painted when they come
// into view, all at once when the land, the zoom or the turn of the camera changes, and a few at a time as the season moves.
import * as THREE from 'three';

/** Shader side: `sheetAt()` is the paint under this pixel. Alpha says what it is: 1 the floor of a tank, 0.5 open sea, anything less how dark a line of the grid runs there. */
export const GLSL_SHEET = /* glsl */ `
uniform sampler2D uSheet; uniform ivec2 uSheetAt; uniform ivec2 uSheetSize;
uniform bool uSheetMoving;
vec4 sheetAt(){
  if (uSheetMoving) return texture2D(uSheet, gl_FragCoord.xy / vec2(uSheetSize));
  ivec2 q = ivec2(gl_FragCoord.xy) + uSheetAt;
  return texelFetch(uSheet, q - uSheetSize * ivec2(greaterThanEqual(q, uSheetSize)), 0);
}
`;
interface Square {
  i: number;
  j: number;
  hard: number;
  soft: number;
  /** Not 0 when something small has changed on it since it was painted: the higher, the later it was noticed. */
  late: number;
}
interface Twin {
  of: THREE.Mesh;
  mesh: THREE.Mesh;
}
/** Seconds in which every square in view has been gone over again after a gentle change. */
const ROUND = 0.4;
/** Seconds between two squares gone over for a change too small to hurry for, such as an exhibit a little dirtier than the day before. */
export const TRICKLE = 0.5;

/** Move a camera by less than a pixel so that the picture plane falls on whole pixels. The same land then always lands on the same dots, and nothing swims as the view slides. */
export function snap(c: THREE.OrthographicCamera, w: number, h: number): void {
  const e = c.matrixWorld.elements,
    kx = w / (c.right - c.left),
    ky = h / (c.top - c.bottom),
    p = c.position,
    x = (p.x * e[0] + p.y * e[1] + p.z * e[2] + c.left) * kx,
    y = (p.x * e[4] + p.y * e[5] + p.z * e[6] + c.bottom) * ky,
    dx = (Math.round(x) - x) / kx,
    dy = (Math.round(y) - y) / ky;
  p.x += e[0] * dx + e[4] * dy;
  p.y += e[1] * dx + e[5] * dy;
  p.z += e[2] * dx + e[6] * dy;
  c.updateMatrixWorld();
}

export function terrainBatch(cols: number, rows: number, side: number) {
  let w = 1,
    h = 1,
    best = cols * rows;
  const limit = Math.floor(524288 / (side * side));
  for (let y = 1; y <= rows; y++)
    for (let x = 1; x <= cols && x * y <= limit; x++) {
      const passes = Math.ceil(cols / x) * Math.ceil(rows / y);
      if (passes < best || (passes === best && x * y < w * h)) {
        w = x;
        h = y;
        best = passes;
      }
    }
  return [w, h] as const;
}

export class Sheet {
  readonly u = {
    uSheet: { value: null as THREE.Texture | null },
    uSheetMoving: { value: false },
    uSheetAt: { value: new THREE.Vector2() },
    uSheetSize: { value: new THREE.Vector2(1, 1) },
  };
  private readonly scene = new THREE.Scene();
  private readonly twins: Twin[] = [];
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 420);
  private preview: THREE.WebGLRenderTarget | null = null;
  private kept: THREE.WebGLRenderTarget | null = null;
  private wet: THREE.WebGLRenderTarget | null = null;
  private batch: THREE.WebGLRenderTarget | null = null;
  private squares: Square[] = [];
  private side = 0;
  private cols = 0;
  private rows = 0;
  private hard = 1;
  private soft = 1;
  private lens = '';
  /** How the last camera laid the world on the squares: across and up the picture, in dots. */
  private readonly lie = new Float64Array(6);
  private marks = 0;
  private wait = 0;
  private readonly at = new THREE.Vector2();
  private readonly cut = new THREE.Box2();
  /** Device pixels per tile of the target being painted. A preview can
   * be smaller than the display, especially on high-density screens. */
  readonly pixelsPerTile = { value: 0 };
  /** Squares painted in the last frame, for tuning. */
  painted = 0;
  /** What lies under the paint. Along the edge of the land a dot is part land and part this, so it is kept close to the colour of the land there. */
  readonly under = new THREE.Color();
  private readonly clear = new THREE.Color();
  constructor() {
    this.scene.matrixWorldAutoUpdate = false;
  }
  /** Paint `of` with `material` as part of the ground. `count` corners from the start of the shape belong to it. */
  add(of: THREE.Mesh, material: THREE.Material, count: () => number): void {
    const mesh = new THREE.Mesh(of.geometry, material);
    mesh.frustumCulled = of.frustumCulled;
    mesh.matrixAutoUpdate = false;
    let was = Infinity;
    mesh.onBeforeRender = () => {
      was = mesh.geometry.drawRange.count;
      mesh.geometry.setDrawRange(0, count());
    };
    mesh.onAfterRender = () => mesh.geometry.setDrawRange(0, was);
    this.scene.add(mesh);
    this.twins.push({ of, mesh });
  }
  /** Stop mirroring a distant chunk before its geometry is released. */
  remove(of: THREE.Mesh): void {
    const i = this.twins.findIndex(t => t.of === of);
    if (i < 0) return;
    this.scene.remove(this.twins[i].mesh);
    this.twins.splice(i, 1);
  }
  /** The land has a new shape or new markings: nothing that is kept will do. */
  redo(): void {
    this.hard++;
  }
  /** Colours have moved a little: go over the squares in turn. */
  freshen(): void {
    this.soft++;
  }
  /** Something small has changed inside this block of the world. Only the squares that show some of it are gone over, one now and then, and never in a burst.
   *  What the player has just done is painted `now`, all of it in the next frame: a paused park goes to sleep before the others have had their turn. */
  touch(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, now = false): void {
    const l = this.lie, S = this.side;
    if (!S || !this.squares.length) return;
    let ax = Infinity, bx = -Infinity, ay = Infinity, by = -Infinity;
    for (let n = 0; n < 8; n++) {
      const x = n & 1 ? x1 : x0, y = n & 2 ? y1 : y0, z = n & 4 ? z1 : z0, u = x * l[0] + y * l[1] + z * l[2], v = x * l[3] + y * l[4] + z * l[5];
      ax = Math.min(ax, u); bx = Math.max(bx, u); ay = Math.min(ay, v); by = Math.max(by, v);
    }
    // A dot either way for the rounding of the picture plane and the width of a sample.
    const i0 = Math.floor((ax - 2) / S), i1 = Math.floor((bx + 2) / S), j0 = Math.floor((ay - 2) / S), j1 = Math.floor((by + 2) / S);
    for (const q of this.squares) {
      if (!(q.i >= i0 && q.i <= i1 && q.j >= j0 && q.j <= j1)) continue;
      if (now) q.hard = 0;      // never a real coat: those count from 1
      else if (!q.late) q.late = ++this.marks;
    }
  }
  private fit(gl: THREE.WebGLRenderer, w: number, h: number): void {
    const side = Math.max(192, Math.ceil(Math.max(w, h) / 5 / 64) * 64),
      cols = Math.ceil(w / side) + 1,
      rows = Math.ceil(h / side) + 1;
    if (this.kept && side === this.side && cols === this.cols && rows === this.rows) return;
    const room = {
      colorSpace: THREE.SRGBColorSpace,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
    } as const;
    this.drop();
    this.side = side;
    this.cols = cols;
    this.rows = rows;
    // Squares are painted with several samples a pixel on a board of their own and laid into place once dry.
    this.wet = new THREE.WebGLRenderTarget(side, side, { ...room, samples: 4, resolveDepthBuffer: false });
    this.kept = new THREE.WebGLRenderTarget(cols * side, rows * side, { ...room, depthBuffer: false });
    gl.initRenderTarget(this.kept);
    // Keep an extra multisample surface under half a megapixel, even for a
    // very large screenshot. Prefer the smallest surface for a given pass count.
    const [a, b] = terrainBatch(cols, rows, side);
    if (a * b > 1) this.batch = new THREE.WebGLRenderTarget(a * side, b * side, { ...room, samples: 4, resolveDepthBuffer: false });
    this.squares = Array.from({ length: cols * rows }, () => ({ i: NaN, j: NaN, hard: 0, soft: 0, late: 0 }));
  }
  /** A single filtered coat for a changing projection, without margins,
   * multisampling or copies. The ring and its invalidations stay intact. */
  private movingPaint(gl: THREE.WebGLRenderer, c: THREE.OrthographicCamera|THREE.PerspectiveCamera, w: number, h: number) {
    const scale = c instanceof THREE.PerspectiveCamera?Math.min(.8,1300/Math.max(w,h)):Math.min(.5, 960 / Math.max(w, h));
    const target = this.preview ??= new THREE.WebGLRenderTarget(1, 1, {
      colorSpace: THREE.SRGBColorSpace, generateMipmaps: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    });
    target.setSize(Math.ceil(w * scale), Math.ceil(h * scale));
    this.pixelsPerTile.value = target.width / (c instanceof THREE.PerspectiveCamera?6:c.right - c.left);
    for (const t of this.twins) t.mesh.geometry = t.of.geometry;
    const was = gl.getRenderTarget(), alpha = gl.getClearAlpha();
    gl.getClearColor(this.clear);
    try {
      gl.setClearColor(this.under, 0);
      gl.setRenderTarget(target);
      gl.render(this.scene, c);
    } finally {
      gl.setRenderTarget(was);
      gl.setClearColor(this.clear, alpha);
    }
    this.u.uSheet.value = target.texture;
    this.u.uSheetSize.value.set(w, h);
  }
  /** Make sure all the ground this camera sees is painted, `w` by `h` device pixels. The camera must have been snapped. */
  paint(gl: THREE.WebGLRenderer, c: THREE.OrthographicCamera|THREE.PerspectiveCamera, w: number, h: number, dt = 1, moving = false): void {
    this.painted = 0;
    this.u.uSheetMoving.value = moving||c instanceof THREE.PerspectiveCamera;
    if (moving||c instanceof THREE.PerspectiveCamera) return this.movingPaint(gl, c, w, h);
    this.fit(gl, w, h);
    this.u.uSheet.value = this.kept!.texture;
    this.u.uSheetSize.value.set(this.cols * this.side, this.rows * this.side);
    const S = this.side,
      e = c.matrixWorld.elements,
      kx = w / (c.right - c.left),
      ky = h / (c.top - c.bottom),
      p = c.position,
      lens = [kx, ky, e[0], e[1], e[2], e[4], e[5], e[6]].map((v) => v.toFixed(7)).join();
    this.pixelsPerTile.value = kx;
    if (lens !== this.lens) {
      this.lens = lens;
      this.hard++;
    }
    this.lie.set([e[0] * kx, e[1] * kx, e[2] * kx, e[4] * ky, e[5] * ky, e[6] * ky]);
    const px = p.x * e[0] + p.y * e[1] + p.z * e[2],
      py = p.x * e[4] + p.y * e[5] + p.z * e[6],
      x0 = Math.round((px + c.left) * kx),
      y0 = Math.round((py + c.bottom) * ky),
      wrap = (v: number, n: number) => ((v % n) + n) % n;
    this.u.uSheetAt.value.set(wrap(x0, this.cols * S), wrap(y0, this.rows * S));
    const i0 = Math.floor(x0 / S),
      i1 = Math.floor((x0 + w - 1) / S),
      j0 = Math.floor(y0 / S),
      j1 = Math.floor((y0 + h - 1) / S);
    let budget = Math.ceil((i1 - i0 + 1) * (j1 - j0 + 1) * Math.min(1, dt / ROUND));
    // A machine that is already slow is not handed a quarter of the screen to paint in one frame. A still asks for a whole round and gets it.
    if (dt >= 0.066 && dt < ROUND) budget = Math.min(budget, 2);
    let late: [Square, number, number] | null = null;
    const fresh: [Square, number, number][] = [],
      old: [Square, number, number][] = [];
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const q = this.squares[wrap(j, this.rows) * this.cols + wrap(i, this.cols)];
        if (q.i !== i || q.j !== j || q.hard !== this.hard) fresh.push([q, i, j]);
        else if (q.soft !== this.soft) old.push([q, i, j]);
        else if (q.late && (!late || q.late < late[0].late)) late = [q, i, j];
      }
    this.wait += dt;
    if (late && !fresh.length && !old.length && this.wait >= TRICKLE) {
      this.wait = 0;
      fresh.push(late);
    }
    if (old.length && budget > 0) {
      old.sort((a, b) => a[0].soft - b[0].soft);
      fresh.push(...old.slice(0, budget));
    }
    if (!fresh.length) return;
    for (const t of this.twins) t.mesh.geometry = t.of.geometry;
    const was = gl.getRenderTarget(),
      alpha = gl.getClearAlpha();
    gl.getClearColor(this.clear);
    const k = this.cam;
    k.near = c.near;
    k.far = c.far;
    k.position.copy(c.position);
    k.quaternion.copy(c.quaternion);
    k.updateMatrixWorld();
    // The drawing is still pinned to the same squares, so a pan can reuse
    // them. On a turn or zoom submit several squares in one terrain pass.
    const run = (i: number, j: number, nx: number, ny: number, target: THREE.WebGLRenderTarget) => {
      const wide = nx * S,
        high = ny * S;
      k.left = (i * S) / kx - px;
      k.right = ((i + nx) * S) / kx - px;
      k.bottom = (j * S) / ky - py;
      k.top = ((j + ny) * S) / ky - py;
      k.updateProjectionMatrix();
      target.viewport.set(0, 0, wide, high);
      gl.setRenderTarget(target);
      gl.render(this.scene, k);
      // A rectangle crossing the border of the ring buffer needs up to
      // four copies. Always copy whole pixels from the unwrapped target.
      gl.setRenderTarget(was);
      for (let sy = 0, dh = 0; sy < high; sy += dh) {
        const dy = wrap(j * S + sy, this.rows * S);
        dh = Math.min(high - sy, this.rows * S - dy);
        for (let sx = 0, dw = 0; sx < wide; sx += dw) {
          const dx = wrap(i * S + sx, this.cols * S);
          dw = Math.min(wide - sx, this.cols * S - dx);
          this.cut.min.set(sx, sy);
          this.cut.max.set(sx + dw, sy + dh);
          gl.copyTextureToTexture(target.texture, this.kept!.texture, this.cut, this.at.set(dx, dy));
        }
      }
    };
    try {
      gl.setClearColor(this.under, 0);
      const batch = this.batch;
      if (batch && fresh.length === (i1 - i0 + 1) * (j1 - j0 + 1)) {
        const a = batch.width / S,
          b = batch.height / S;
        for (let j = j0; j <= j1; j += b) for (let i = i0; i <= i1; i += a) run(i, j, Math.min(i1 - i + 1, a), Math.min(j1 - j + 1, b), batch);
      } else for (const [, i, j] of fresh) run(i, j, 1, 1, this.wet!);
      this.painted = fresh.length;
      for (const [q, i, j] of fresh) {
        q.i = i;
        q.j = j;
        q.hard = this.hard;
        q.soft = this.soft;
        q.late = 0;
      }
    } finally {
      gl.setRenderTarget(was);
      gl.setClearColor(this.clear, alpha);
    }
  }
  /** Get the shaders ready ahead of the first frame. */
  compile(gl: THREE.WebGLRenderer, c: THREE.Camera): void {
    gl.compile(this.scene, c);
  }
  /** Let go of everything on the graphics chip. It is painted afresh when next asked for. */
  drop(): void {
    this.preview?.dispose();
    this.kept?.dispose();
    this.wet?.dispose();
    this.batch?.dispose();
    this.kept = this.wet = this.batch = this.preview = null;
    this.u.uSheetMoving.value = false;
    this.u.uSheet.value = null;
    this.squares = [];
  }
  dispose(): void {
    this.drop();
    this.scene.clear();
    this.twins.length = 0;
  }
}
