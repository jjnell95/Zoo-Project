// Draws the starter blueprints (starter-prints.ts) and writes them down as codes: node tools/starters.mjs
import { build } from 'esbuild'; import { mkdirSync, rmSync, writeFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
mkdirSync('.tmp', { recursive: true }); const out = `.tmp/starters-${process.pid}.mjs`;
await build({ stdin: { contents: "export { STARTERS } from './tools/starter-prints.ts'; export { printCode } from './src/sim/blueprint-code.ts';", resolveDir: '.', loader: 'ts' }, outfile: out, bundle: true, platform: 'node', format: 'esm', loader: { '.webp': 'dataurl' }, logLevel: 'warning' });
const { STARTERS, printCode } = await import(pathToFileURL(out)); rmSync(out);
const all = STARTERS.map(({ id, print, blurb }) => ({ id, blurb, code: printCode(print()) }));
writeFileSync('src/content/starters.ts', `// The blueprints that come with the game, as the codes a player would share. Drawn in tools/starter-prints.ts and written here by tools/starters.mjs.
export interface Starter { id: string; blurb: string; code: string }
export const STARTERS: readonly Starter[] = [
${all.map(s => `  { id: '${s.id}', blurb: ${JSON.stringify(s.blurb).replace(/^"|"$/g, "'")}, code: '${s.code}' },`).join('\n')}
];
`); console.log(`${all.length} starters, ${Math.round(all.reduce((n, s) => n + s.code.length, 0) / 1000)} KB`);
