// Just enough of a page to run the parts of the interface that need one: elements with children, words, attributes, classes and clicks. Nothing is laid out.
import type { App } from '../src/ui/app.ts';
import type { Ghost, Pick, Ref, Sim } from '../src/core/types.ts';
import { Tools } from '../src/ui/tools.ts';

class Fake {
  children: Fake[] = []; parent: Fake | null = null; attrs = new Map<string, string>(); hidden = false; dataset: Record<string, string> = {}; value = '';
  style = { setProperty() {} }; private words = ''; private on = new Map<string, ((e: unknown) => void)[]>(); private cls = new Set<string>();
  constructor(readonly tag: string, words = '') { this.words = words; }
  get className() { return [...this.cls].join(' '); } set className(v: string) { this.cls = new Set(v.split(/\s+/).filter(Boolean)); }
  get classList() { const c = this.cls; return { add: (...l: string[]) => l.forEach(x => c.add(x)), remove: (...l: string[]) => l.forEach(x => c.delete(x)), contains: (x: string) => c.has(x), toggle: (x: string, to = !c.has(x)) => { if (to) c.add(x); else c.delete(x); return to; } }; }
  get textContent(): string { return this.words + this.children.map(c => c.textContent).join(''); } set textContent(v: string) { this.children = []; this.words = v; }
  get firstElementChild() { return this.children[0] ?? null; }
  setAttribute(k: string, v: string) { if (k === 'class') this.className = v; else this.attrs.set(k, v); } removeAttribute(k: string) { this.attrs.delete(k); } getAttribute(k: string) { return this.attrs.get(k) ?? null; }
  appendChild(c: Fake) { return this.insertBefore(c, null); }
  insertBefore(c: Fake, next: Fake | null) { c.remove(); const at = next ? this.children.indexOf(next) : this.children.length; this.children.splice(at, 0, c); c.parent = this; return c; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
  get nextElementSibling(): Fake | null { const l = this.parent?.children ?? []; return l[l.indexOf(this) + 1] ?? null; } get isConnected() { return !!this.parent; }
  append(...l: (Fake | string)[]) { for (const c of l) this.appendChild(typeof c === 'string' ? new Fake('#text', c) : c); }
  replaceChildren(...l: (Fake | string)[]) { this.children = []; this.append(...l); }
  contains(o: Fake | null): boolean { return !!o && (o === this || this.children.some(c => c.contains(o))); }
  matches() { return false; } querySelectorAll() { return []; } querySelector() { return null; } focus() {} blur() {} select() {}
  getBoundingClientRect() { return { left: 0, top: 0, right: 1000, bottom: 800, width: 1000, height: 800 }; }
  addEventListener(k: string, f: (e: unknown) => void) { this.on.set(k, [...this.on.get(k) ?? [], f]); }
  fire(k: string, e: object = {}) { for (const f of this.on.get(k) ?? []) f({ preventDefault() {}, stopPropagation() {}, target: this, ...e }); }
  /** Everything of this class in here, in order. */
  all(cls: string): Fake[] { return this.children.flatMap(c => [...(c.cls.has(cls) ? [c] : []), ...c.all(cls)]); }
}
export type { Fake };
/** Put the page in place for one test, and take it away again. */
export function withPage<T>(f: () => T): T {
  const g = globalThis as Record<string, unknown>, was = [g.document, g.Node], make = (tag: string) => new Fake(tag);
  g.document = { createElement: make, createElementNS: (_: string, tag: string) => make(tag), createTextNode: (v: string) => new Fake('#text', v), activeElement: null }; g.Node = Fake;
  try { return f(); } finally { [g.document, g.Node] = was; }
}

/** The tools at work on a zoo, with a pointer that is moved by naming the spot on the ground. */
export function desk(sim: Sim) {
  const world = new Fake('div'), root = new Fake('div'), said: string[] = []; let at: Pick | null = null, ghost: Ghost | null = null, ref: Ref | null = null;
  const view = { pick: () => at, setGhost: (g: Ghost | null) => { ghost = g; }, project: (x: number, y: number) => ({ x: x * 10, y: y * 10 }), center: () => ({ x: 0, y: 0, zoom: 20, rot: 0 }), portrait: () => '' };
  const app = {
    root, game: { sim, view }, prefs: { handTip: true }, tools: null as unknown as Tools, sim: () => sim, playing: () => true, touch: () => false, sfx() {}, toast: (t: string) => { said.push(t); }, follow() {}, following: () => null,
    selected: () => ref, select: (r: Ref | null) => { ref = r; app.tools.mark([]); }, go() {}, portrait: () => new Fake('span'), client: () => null,
    // The catalog puts what it is asked for in hand.
    dock: (_: string, key?: string) => { if (key?.startsWith('r:')) app.tools.set({ kind: 'prop', id: key.slice(2) as never }); },
  };
  app.tools = new Tools(app as unknown as App, world as unknown as HTMLElement);
  const point = (x: number, y: number, on: Ref | null = null) => { at = { tile: { x: Math.floor(x), y: Math.floor(y) }, fx: x, fy: y, edge: 0, ref: on }; const e = { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 0, clientX: x * 10, clientY: y * 10, movementX: 1, movementY: 1, timeStamp: 0 }; world.fire('pointermove', e); app.tools.frame(0.016); return e; };
  return { app: app as unknown as App, tools: app.tools, root, world, said, point, ghost: () => ghost };
}
