// The smallest DOM layer that keeps live panels honest: build once, then patch only what changed.
// Dynamic text always goes through text nodes, so nothing a player types is ever parsed as markup.
export type Child = Node | string | number | null | undefined | false | Child[];
type Handler = (e: never) => void;
export type Props = Record<string, string | number | boolean | null | undefined | Handler>;

const append = (el: Node, kids: Child[]) => {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  }
};

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (tag === 'button') el.setAttribute('type', 'button');
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as unknown as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k === 'value') (el as unknown as HTMLInputElement).value = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, kids);
  return el;
}

const CONTROL = 'button,input,select,textarea,summary,[tabindex]';
export const nameOf = (e: Element) => e.getAttribute('aria-label') ?? e.textContent;
/** Replace children. A keyboard player who was on one of them lands on its namesake, on the first control left, or on the panel. */
export function fill(el: Element, ...kids: Child[]) {
  const at = document.activeElement, was = at && at !== el && el.contains(at) ? nameOf(at) : null;
  el.replaceChildren(); append(el, kids);
  if (was != null) { const all = [...el.querySelectorAll<HTMLElement>(CONTROL)].filter(c => !(c as HTMLButtonElement).disabled); (all.find(c => nameOf(c) === was) ?? all[0] ?? el.closest<HTMLElement>('[tabindex]'))?.focus({ preventScroll: true }); }
}

/** True while the player is using something inside this box, so moving its children would pull the rug. */
const busy = (box: Element) => (document.activeElement !== document.body && box.contains(document.activeElement)) || box.matches(':hover');

/** A set of live bindings. Each one compares before it writes, so a refresh with no news touches nothing.
 *  `ready` holds everything back until there is something to read: the frame is built before any zoo is open. */
export class Binds {
  private fns: (() => void)[] = [];
  constructor(private ready: () => boolean = () => true) {}
  add(f: () => void) { this.fns.push(f); if (this.ready()) f(); return this; }
  update() { if (this.ready()) for (const f of this.fns) f(); }

  text<T extends Element>(el: T, f: () => string): T {
    let last: string | null = null;
    this.add(() => { const v = f(); if (v !== last) { last = v; el.textContent = v; } });
    return el;
  }
  attr<T extends Element>(el: T, name: string, f: () => string | boolean | null): T {
    let last: string | boolean | null | undefined;
    this.add(() => { const v = f(); if (v === last) return; last = v; if (v == null || v === false) el.removeAttribute(name); else el.setAttribute(name, v === true ? '' : v); });
    return el;
  }
  cls<T extends Element>(el: T, name: string, f: () => boolean): T {
    let last: boolean | undefined;
    this.add(() => { const v = f(); if (v !== last) { last = v; el.classList.toggle(name, v); } });
    return el;
  }
  show<T extends HTMLElement>(el: T, f: () => boolean): T {
    let last: boolean | undefined;
    this.add(() => { const v = f(); if (v !== last) { last = v; el.hidden = !v; } });
    return el;
  }
  css<T extends HTMLElement | SVGElement>(el: T, prop: string, f: () => string): T {
    let last: string | null = null;
    this.add(() => { const v = f(); if (v !== last) { last = v; el.style.setProperty(prop, v); } });
    return el;
  }
  /** Keyed list. Rows are created once and patched. Reordering waits until the pointer and focus have left. */
  list<T, E extends HTMLElement>(box: E, items: () => readonly T[], key: (t: T) => string | number, make: (get: () => T, b: Binds) => HTMLElement, empty?: string): E {
    const rows = new Map<string | number, { el: HTMLElement; b: Binds; item: T }>();
    const none = empty ? h('p', { class: 'empty' }, empty) : null;
    this.add(() => {
      const now = items(), keep = new Set<string | number>();
      for (const [i, it] of now.entries()) {
        const k = key(it); keep.add(k); const row = rows.get(k);
        if (row) { row.item = it; row.b.update(); }
        else { const b = new Binds(), r = { el: null as unknown as HTMLElement, b, item: it }; r.el = make(() => r.item, b); rows.set(k, r); let next: HTMLElement | null = null; for (let j = i + 1; j < now.length && !next; j++) next = rows.get(key(now[j]))?.el ?? null; box.insertBefore(r.el, next); }      // a new row goes where it belongs at once
      }
      // A keyboard player on a row that goes lands on the one after it, the one before, or the way out of the panel.
      const lost = [...rows].filter(([k]) => !keep.has(k)).map(([k, r]) => { rows.delete(k); return r.el; }), on = lost.find(el => el.contains(document.activeElement)), kept = new Set<Element | null>([...rows.values()].map(r => r.el));
      let to: Element | null | undefined;
      if (on && cameFrom()) {
        const go = (way: 'nextElementSibling' | 'previousElementSibling') => { let e: Element | null = on; while (e && !kept.has(e)) e = e[way]; return e; }, row = go('nextElementSibling') ?? go('previousElementSibling');
        to = row ? row.matches(CONTROL) ? row : row.querySelector(CONTROL) : box.closest('.panel')?.querySelector('button') ?? box.closest('[tabindex]');
      }
      for (const el of lost) el.remove();
      if (to) (to as HTMLElement).focus({ preventScroll: true });
      if (none) { if (now.length) none.remove(); else if (!none.isConnected) box.appendChild(none); }
      if (now.length > 1) {
        let at: Element | null = box.firstElementChild, sorted = true;
        for (const it of now) { const el = rows.get(key(it))!.el; if (el !== at) { sorted = false; break; } at = at.nextElementSibling; }
        if (!sorted && !busy(box)) for (const it of now) box.appendChild(rows.get(key(it))!.el);
      }
    });
    return box;
  }
  /** A subtree that is rebuilt only when its key changes. Put structure behind the key and numbers in bindings. */
  swap<E extends HTMLElement>(box: E, key: () => string, make: (b: Binds) => Child): E {
    let last: string | null = null, inner = new Binds();
    this.add(() => { const k = key(); if (k !== last) { last = k; inner = new Binds(); fill(box, make(inner)); } else inner.update(); });
    return box;
  }
}

/** Radio-style row of buttons. */
export function segmented<T extends string | number | boolean>(b: Binds, label: string, opts: readonly { v: T; text: Child; title?: string }[], get: () => T, set: (v: T) => void, cls = ''): HTMLElement {
  const box = h('div', { class: `seg ${cls}`, role: 'group', 'aria-label': label });
  for (const o of opts) {
    const btn = h('button', { onclick: () => { set(o.v); b.update(); }, title: o.title, 'aria-label': typeof o.text === 'string' && o.text.length > 1 ? undefined : o.title }, o.text);
    b.attr(btn, 'aria-pressed', () => String(get() === o.v)); box.appendChild(btn);
  }
  return box;
}

/** A name with a pencil: click, type, Enter. Escape puts the old name back. */
export function editable(b: Binds, label: string, get: () => string, set: (v: string) => void, cls = '', most = 40): HTMLElement {
  const text = b.text(h('span', { class: 'name-text' }), get);
  const show = h('button', { class: `name-edit ${cls}`, title: label, 'aria-label': label }, text);
  const input = h('input', { class: `name-input ${cls}`, type: 'text', maxlength: most, 'aria-label': label, hidden: true, spellcheck: 'false', autocomplete: 'off' });
  const box = h('span', { class: 'name-box' }, show, input);
  let open = false;
  const done = (save: boolean, refocus: boolean) => {
    if (!open) return; open = false; const v = input.value.trim();
    if (save && v && v !== get()) set(v);
    input.hidden = true; show.hidden = false; b.update(); if (refocus) show.focus();
  };
  show.addEventListener('click', () => { open = true; input.value = get(); show.hidden = true; input.hidden = false; input.focus(); input.select(); });
  input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); done(true, true); } else if (e.key === 'Escape') done(false, true); });   // or the same key would press the button that gets the focus back, and open it again
  input.addEventListener('blur', () => done(true, false));
  return box;
}

/** Where to put a keyboard player back when a panel closes. Someone using a pointer gets nothing, or Space would press the last button instead of pausing. */
export const cameFrom = (): HTMLElement | null => document.activeElement instanceof HTMLElement && document.activeElement.matches(':focus-visible') ? document.activeElement : null;

/** Too small for panels on both sides: they come up from the foot of the screen, or stand beside the buttons, one at a time. In rem, like the style sheet, so large text counts. */
export const isPhone = () => { const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; return innerWidth / rem < 45 || innerHeight / rem < 30; };
export const reducedMotion = () => document.documentElement.classList.contains('mm-still');
