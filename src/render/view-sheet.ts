// The painted ground, kept from one frame to the next. Working out which paper shows at a point, how it is worn and what lies on
// it takes some thirty texture reads, and none of that changes while the camera stands still. The view is a true isometric, so
// sliding the camera only slides the picture. The ground is therefore painted once, without light or shadow, in squares pinned
// to the picture plane, and every frame afterwards reads one dot of that painting per pixel. Squares are painted when they come
// into view, all at once when the land, the zoom or the turn of the camera changes, and a few at a time as the season moves.
import * as THREE from 'three';

/** Shader side: `sheetAt()` is the paint under this pixel. Alpha says what it is: 1 the floor of a tank, 0.5 open sea, anything less how dark a line of the grid runs there. */
export const GLSL_SHEET = /* glsl */`
uniform sampler2D uSheet; uniform ivec2 uSheetAt; uniform ivec2 uSheetSize;
vec4 sheetAt(){ ivec2 q = ivec2(gl_FragCoord.xy) + uSheetAt; return texelFetch(uSheet, q - uSheetSize * ivec2(greaterThanEqual(q, uSheetSize)), 0); }
`;
interface Square { i: number; j: number; hard: number; soft: number }
interface Twin { of: THREE.Mesh; mesh: THREE.Mesh }
/** Seconds in which every square in view has been gone over again after a gentle change. */
const ROUND = 0.4;

/** Move a camera by less than a pixel so that the picture plane falls on whole pixels. The same land then always lands on the same dots, and nothing swims as the view slides. */
export function snap(c: THREE.OrthographicCamera, w: number, h: number): void {
  const e = c.matrixWorld.elements, kx = w / (c.right - c.left), ky = h / (c.top - c.bottom), p = c.position, x = (p.x * e[0] + p.y * e[1] + p.z * e[2] + c.left) * kx, y = (p.x * e[4] + p.y * e[5] + p.z * e[6] + c.bottom) * ky, dx = (Math.round(x) - x) / kx, dy = (Math.round(y) - y) / ky;
  p.x += e[0] * dx + e[4] * dy; p.y += e[1] * dx + e[5] * dy; p.z += e[2] * dx + e[6] * dy; c.updateMatrixWorld();
}

export class Sheet {
  readonly u = { uSheet: { value: null as THREE.Texture | null }, uSheetAt: { value: new THREE.Vector2() }, uSheetSize: { value: new THREE.Vector2(1, 1) } };
  private readonly scene = new THREE.Scene(); private readonly twins: Twin[] = []; private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 420);
  private kept: THREE.WebGLRenderTarget | null = null; private wet: THREE.WebGLRenderTarget | null = null; private squares: Square[] = [];
  private side = 0; private cols = 0; private rows = 0; private hard = 1; private soft = 1; private lens = ''; private readonly at = new THREE.Vector2(); private readonly cut = new THREE.Box2();
  /** Squares painted in the last frame, for tuning. */
  painted = 0;
  /** What lies under the paint. Along the edge of the land a dot is part land and part this, so it is kept close to the colour of the land there. */
  readonly under = new THREE.Color(); private readonly clear = new THREE.Color();
  constructor() { this.scene.matrixWorldAutoUpdate = false; }
  /** Paint `of` with `material` as part of the ground. `count` corners from the start of the shape belong to it. */
  add(of: THREE.Mesh, material: THREE.Material, count: () => number): void {
    const mesh = new THREE.Mesh(of.geometry, material); mesh.frustumCulled = of.frustumCulled; mesh.matrixAutoUpdate = false; let was = Infinity;
    mesh.onBeforeRender = () => { was = mesh.geometry.drawRange.count; mesh.geometry.setDrawRange(0, count()); }; mesh.onAfterRender = () => mesh.geometry.setDrawRange(0, was);
    this.scene.add(mesh); this.twins.push({ of, mesh });
  }
  /** The land has a new shape or new markings: nothing that is kept will do. */
  redo(): void { this.hard++; }
  /** Colours have moved a little: go over the squares in turn. */
  freshen(): void { this.soft++; }
  private fit(gl: THREE.WebGLRenderer, w: number, h: number): void {
    const side = Math.max(192, Math.ceil(Math.max(w, h) / 5 / 64) * 64), cols = Math.ceil(w / side) + 1, rows = Math.ceil(h / side) + 1; if (this.kept && side === this.side && cols === this.cols && rows === this.rows) return;
    const room = { colorSpace: THREE.SRGBColorSpace, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false } as const; this.drop(); this.side = side; this.cols = cols; this.rows = rows;
    // Squares are painted with several samples a pixel on a board of their own and laid into place once dry.
    this.wet = new THREE.WebGLRenderTarget(side, side, { ...room, samples: 4, resolveDepthBuffer: false }); this.kept = new THREE.WebGLRenderTarget(cols * side, rows * side, { ...room, depthBuffer: false }); gl.initRenderTarget(this.kept);
    this.squares = Array.from({ length: cols * rows }, () => ({ i: NaN, j: NaN, hard: 0, soft: 0 })); this.u.uSheet.value = this.kept.texture; this.u.uSheetSize.value.set(cols * side, rows * side);
  }
  /** Make sure all the ground this camera sees is painted, `w` by `h` device pixels. The camera must have been snapped. */
  paint(gl: THREE.WebGLRenderer, c: THREE.OrthographicCamera, w: number, h: number, dt = 1): void {
    this.fit(gl, w, h); this.painted = 0; const S = this.side, e = c.matrixWorld.elements, kx = w / (c.right - c.left), ky = h / (c.top - c.bottom), p = c.position, lens = [kx, ky, e[0], e[1], e[2], e[4], e[5], e[6]].map(v => v.toFixed(7)).join();
    if (lens !== this.lens) { this.lens = lens; this.hard++; }
    const px = p.x * e[0] + p.y * e[1] + p.z * e[2], py = p.x * e[4] + p.y * e[5] + p.z * e[6], x0 = Math.round((px + c.left) * kx), y0 = Math.round((py + c.bottom) * ky), wrap = (v: number, n: number) => ((v % n) + n) % n;
    this.u.uSheetAt.value.set(wrap(x0, this.cols * S), wrap(y0, this.rows * S));
    const i0 = Math.floor(x0 / S), i1 = Math.floor((x0 + w - 1) / S), j0 = Math.floor(y0 / S), j1 = Math.floor((y0 + h - 1) / S); let budget = Math.ceil((i1 - i0 + 1) * (j1 - j0 + 1) * Math.min(1, dt / ROUND));
    const old: [Square, number, number][] = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = this.squares[wrap(j, this.rows) * this.cols + wrap(i, this.cols)]; if (q.i !== i || q.j !== j || q.hard !== this.hard) this.square(gl, c, q, i, j, kx, ky, px, py); else if (q.soft !== this.soft) old.push([q, i, j]); }
    if (old.length) { old.sort((a, b) => a[0].soft - b[0].soft); for (const [q, i, j] of old) { if (budget-- <= 0) break; this.square(gl, c, q, i, j, kx, ky, px, py); } }
  }
  private square(gl: THREE.WebGLRenderer, c: THREE.OrthographicCamera, q: Square, i: number, j: number, kx: number, ky: number, px: number, py: number): void {
    const S = this.side, k = this.cam, wrap = (v: number, n: number) => ((v % n) + n) % n;
    if (!this.painted++) for (const t of this.twins) t.mesh.geometry = t.of.geometry;
    k.left = i * S / kx - px; k.right = (i + 1) * S / kx - px; k.bottom = j * S / ky - py; k.top = (j + 1) * S / ky - py; k.near = c.near; k.far = c.far; k.position.copy(c.position); k.quaternion.copy(c.quaternion); k.updateProjectionMatrix(); k.updateMatrixWorld();
    const was = gl.getRenderTarget(), alpha = gl.getClearAlpha(); gl.getClearColor(this.clear); gl.setRenderTarget(this.wet); gl.setClearColor(this.under, 0); gl.render(this.scene, k); gl.setRenderTarget(was); gl.setClearColor(this.clear, alpha);
    this.cut.min.set(0, 0); this.cut.max.set(S, S); gl.copyTextureToTexture(this.wet!.texture, this.kept!.texture, this.cut, this.at.set(wrap(i, this.cols) * S, wrap(j, this.rows) * S));
    q.i = i; q.j = j; q.hard = this.hard; q.soft = this.soft;
  }
  /** Get the shaders ready ahead of the first frame. */
  compile(gl: THREE.WebGLRenderer, c: THREE.Camera): void { gl.compile(this.scene, c); }
  /** Let go of everything on the graphics chip. It is painted afresh when next asked for. */
  drop(): void { this.kept?.dispose(); this.wet?.dispose(); this.kept = this.wet = null; this.u.uSheet.value = null; this.squares = []; }
  dispose(): void { this.drop(); this.scene.clear(); this.twins.length = 0; }
}
