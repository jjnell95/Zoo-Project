/** A single-select listbox laid out in tracks. Focus and selection are
 * independent. Row headings and dividers never take the cursor. */
export class CatalogCursor {
  key = '';
  private current: HTMLElement | null = null;

  constructor(private list: HTMLElement) {
    list.addEventListener('focusin', e => {
      const target = e.target as HTMLElement;
      if (target.matches('.it[role=option]')) this.remember(target);
    });
    list.addEventListener('keydown', e => this.move(e));
  }

  private remember(item: HTMLElement) {
    if (this.current !== item) {
      if (this.current) this.current.tabIndex = -1;
      this.current = item;
    }
    item.tabIndex = 0;
    this.key = item.dataset.key ?? '';
  }

  private options() {
    return [...this.list.querySelectorAll<HTMLElement>('.it[role=option]')];
  }

  /** Preserve identity across a redraw, even when money or a pin changed
   * the accessible name. When an item disappears keep its place if possible. */
  show(nodes: Element[], selected?: string, fallback?: HTMLElement) {
    const focused = this.list.contains(document.activeElement);
    const old = focused ? this.options().indexOf(document.activeElement as HTMLElement) : 0;
    this.list.replaceChildren(...nodes);
    const cards = this.options();
    for (const card of cards) card.tabIndex = -1;
    this.current = null;
    const next = cards.find(item => item.dataset.key === this.key)
      ?? cards.find(item => item.dataset.key === selected)
      ?? cards[Math.max(0, Math.min(old, cards.length - 1))];
    if (next) this.remember(next);
    this.list.scrollTop = 0;
    if (focused) (next ?? fallback)?.focus();
  }

  select(key: string) {
    const option = this.options().find(i => i.dataset.key === key);
    if (option) this.remember(option);
  }

  private move(e: KeyboardEvent) {
    if (e.altKey || e.metaKey || e.ctrlKey || !(e.target instanceof HTMLElement)) return;
    const from = e.target;
    if (!from.matches('.it[role=option]')) return;
    if (e.key === ' ' || e.key === 'Enter') {
      // Native buttons handle activation. Keep Space out of the pause
      // handler and ignore repeats so holding Enter never buys two things.
      e.stopPropagation();
      if (e.repeat) e.preventDefault();
      return;
    }
    const key = e.key;
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(key)) return;
    e.stopPropagation();
    e.preventDefault();
    const cards = this.options(), at = cards.indexOf(from);
    let target: HTMLElement | undefined;
    if (key === 'Home' || key === 'End') target = key === 'Home' ? cards[0] : cards.at(-1);
    else if (key === 'ArrowLeft' || key === 'ArrowRight') target = cards[at + (key === 'ArrowLeft' ? -1 : 1)];
    else {
      // No assumed column count. An incomplete row before a shelf heading
      // can be shorter, and the staff list is one column.
      const d = key === 'ArrowUp' ? -1 : 1, x = from.offsetLeft + from.offsetWidth / 2;
      let i = at + d;
      while (cards[i] && cards[i].offsetTop === from.offsetTop) i += d;
      const top = cards[i]?.offsetTop;
      let distance = Infinity;
      for (; cards[i] && cards[i].offsetTop === top; i += d) {
        const c = cards[i], gap = Math.abs(c.offsetLeft + c.offsetWidth / 2 - x);
        if (gap < distance) { distance = gap; target = c; }
      }
    }
    if (target) {
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  }
}
