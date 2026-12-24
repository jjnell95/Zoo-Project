// Whatever a player can read sounds like a zoo of today. This reads every sentence in the source, so that no word of the older game comes back by the side door.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs'; import { createRequire } from 'node:module'; import type TS from 'typescript';
import { BUILDINGS, BARRIERS, PATHS, PROPS, SPECIES, TERRAIN } from '../src/content/index.ts';

const ts = createRequire(`${process.cwd()}/package.json`)('typescript') as typeof TS;   // as it is: it cannot be bundled
const files = (d: string): string[] => readdirSync(d).flatMap(f => { const p = `${d}/${f}`; return statSync(p).isDirectory() ? files(p) : /\.ts$/.test(p) ? [p] : []; });
/** Words we never use, and signs we never print. The words may be part of the code's own names: only text with a space in it is a sentence. */
const OLD = /\b(yards?|visitors?|postings?|composure|menagerie|public|keepers?|groundskeepers?|aquarists?|educators?|farms?|barn(?! owls?\b)s?|hay|hayfield|county|circus|whilst)\b|\b19[0-6]\d\b|[\u2014\u2013]|[\u{1F300}-\u{1FAFF}]/iu;
test('The barn owl keeps its common name without reintroducing farm buildings', () => {
  assert.equal(SPECIES.barn_owl.name, 'Western barn owl');
  assert.doesNotMatch(SPECIES.barn_owl.plural, OLD);
  for (const old of ['Go into the barn', 'Small barns', 'Barn owlets', 'A barn owl in a barn']) assert.match(old, OLD);
});
test('no sentence in the game has a word of the old one in it', () => {
  const bad: string[] = []; let read = 0;
  for (const f of files('src')) {
    const src = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
    const see = (t: string, n: TS.Node) => { if (!/[a-z] [a-z]/i.test(t) || /uniform |void main|<svg|<path/.test(t)) return; read++; const hit = OLD.exec(t); if (hit) bad.push(`${f}:${src.getLineAndCharacterOfPosition(n.getStart()).line + 1} "${hit[0]}" in: ${t.slice(0, 120)}`); };
    const go = (n: TS.Node): void => { if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) see(n.text, n); else if (ts.isTemplateExpression(n)) see([n.head.text, ...n.templateSpans.map(q => `{}${q.literal.text}`)].join(''), n); ts.forEachChild(n, go); }; go(src);
  }
  assert.ok(read > 1200, `${read} sentences`); assert.deepEqual(bad, []);
});
test('nor has any name in the catalog', () => {
  for (const t of [BUILDINGS, BARRIERS, PATHS, PROPS, SPECIES, TERRAIN] as Record<string, { name: string }>[]) for (const d of Object.values(t)) assert.doesNotMatch(d.name, OLD);
});
test('the front page of the project says what it is, and what it is not', () => {
  const t = readFileSync('README.md', 'utf8'); assert.doesNotMatch(t, OLD); assert.match(t, /not affiliated/i); assert.match(t, /Microsoft/);
});
