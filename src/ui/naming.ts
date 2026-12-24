import type { App } from './app.ts';
import type { Animal } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { suggestions } from '../sim/animal-names.ts';
import { cleanName } from '../sim/sim-core.ts';
import { h } from './dom.ts';
import { btn } from './parts.ts';

/** For a single resident, a pair, or all members of a newly adopted herd. */
export function nameSheet(app: App, animals: Animal[], close: () => void) {
  const sim = app.sim(), inputs: HTMLInputElement[] = [], taken = new Set(sim.state.animals.map(a => a.name));
  const error = h('p', { class: 'name-warning', role: 'alert' });
  const apply = () => {
    const names = inputs.map(x => cleanName(x.value));
    const missing = names.findIndex(n => !n);
    if (missing >= 0) {
      error.textContent = 'Enter a name or use Suggest.';
      inputs[missing].focus();
      return;
    }
    for (const [i, a] of animals.entries()) {
      const result = app.run({ type: 'rename', ref: { type: 'animal', id: a.id }, name: names[i] });
      if (!result.ok) { error.textContent = result.reason ?? 'Please try again.'; return; }
    }
    app.sfx('good');
    close();
    app.toast(animals.length === 1 ? names[0] + ' is in your Named list.' : 'Names saved. View your Named list.',
      'good', () => app.list('animals', 'named'));
  };
  const rows = animals.map((a, i) => {
    const sp = SPECIES[a.species], label = sp.name + ' · ' + (a.sex === 'm' ? 'Male' : 'Female');
    const input = h('input', { type: 'text', maxlength: 40, value: a.name, autocomplete: 'off', spellcheck: 'false',
      'aria-label': label + ' name ' + (i + 1), 'data-first': i === 0 ? 'yes' : undefined,
      onfocus: () => input.select(),
      oninput: () => { error.textContent = ''; },
      onkeydown: (e: KeyboardEvent) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault(); e.stopPropagation();
        if (inputs[i + 1]) inputs[i + 1].focus(); else apply();
      } });
    inputs.push(input);
    const choices = suggestions(sp, a.sex, a.id);
    let k = 0;
    const suggest = () => {
      const busy = new Set([...taken, ...inputs.map(x => cleanName(x.value))]);
      let name: string;
      do { name = choices[k++ % choices.length]; } while (busy.has(name) && k % choices.length);
      for (let i = 2, base = name; busy.has(name); i++) name = base + ' ' + i;
      input.value = name;
      error.textContent = '';
      input.focus();
    };
    return h('div', { class: 'name-row' },
      h('div', { class: 'name-photo bg-animals' }, app.portrait('species', a.species)),
      h('label', null, h('b', null, label), input), btn('Suggest', suggest, { kind: 'plain' }));
  });
  return h('div', { class: 'name-sheet' }, rows, error,
    h('div', { class: 'btns end' }, btn('Cancel', close, { kind: 'quiet' }),
      btn(animals.length > 1 ? 'Save names' : 'Save name', apply, { icon: 'check', kind: 'main' })));
}
