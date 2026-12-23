# Modern Menagerie

An original zoo-building sim for the browser, set in 1962. You fence yards, plant habitat, buy animals, hire keepers and
balance the books, with 57 land, marine and prehistoric species and ten scenarios.

The rule everything turns on is real zoo biology. Heini Hediger argued that every wild animal has a *flight distance*: come
closer than that and it wants to leave. **Animals need to hide, and guests pay to see them.** Every fence, plant and path
position trades one against the other.

## Play

```bash
npm install
```

```bash
npm run build
```

Open `dist/modern-menagerie.html`. It is one file and works offline.

## Develop

| Command | Does |
|---|---|
| `npm run check` | Typecheck |
| `npm test` | All tests. `npm test -- people` runs matching files |
| `npm run build` | Writes `dist/` |
| `npm run serve` | Serves `dist/` on port 5173 |

The simulation (`src/sim`) is headless and deterministic: the same seed and commands give the same zoo. The renderer
(`src/render`) and interface (`src/ui`) read its state and change it only through commands. Animals, buildings and plants
are built in code (`src/render/kit.ts`), and the music is improvised in the browser (`src/audio`), so there are no art or
sound files. [docs/DESIGN.md](docs/DESIGN.md) has the rules and formulas.

To tune the game, start in `src/content`: species, prices, research and scenarios are plain data.
