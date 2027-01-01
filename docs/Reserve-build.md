# Zoo Director · Wildlife and gardens

With [Aurora Sound](AURORA.md), [Canyon Creek](CANYON.md) and the [island parks](ISLANDS.md), the collection has 423 species, 160 building definitions, 345 scenery pieces in the catalog and 20 tour parks. The build and test notes below describe the earlier Wildlife and gardens release, which added six species and two buildings to the Southern Skies project.

## Run and build

Use Node.js 22 or newer. The verification machine used Node 24.22.3. Run these commands at the repository root.

```sh
npm ci
npm run check
npm test
npm run build
npm run serve
```

The development server serves `http://localhost:5173`. The production build also writes `dist/zoo-director.html`. Open that single file in a browser with WebGL 2 for offline play. Keep an exported backup of older parks. A new save uses format 2 and may contain species and facilities an older copy cannot read. Moving between files or browsers may change which local slots are visible. **Load game** accepts a downloaded zoo file. Use **Save game → Download zoo** before changing devices.

- Try **Zoo tours → Wild Encounters** to watch the [six species](Reserve-wildlife.md), [walk-through aviary and giraffe feeding](Reserve-encounters.md). Inspect the calendar and animals before booking.
- Try **Zoo tours → Coast Redwood Lodge** for [planting, materials, sightlines and dining](Reserve-landscape.md). Use **Shift + J** to place a copy of the Waterside terrace.
- Open **Park office** with **Shift + P** for [large park controls](../README.md#when-the-zoo-feels-crowded). **Shift + U** opens the live map. The same simulation advances while the 3D landscape is covered.

## Browser checks and repeatable parks

Install the optional test browser separately from the game. These scripts run local Chromium against the built HTML, in isolated profiles. Use the browser executable provided by Playwright or set `CHROMIUM_PATH` to a compatible Chromium. The native zoom check requires a full Chromium browser with profile preferences.

```sh
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node tools/reserve-verify.mjs .tmp/reserve fixtures
node tools/reserve-verify.mjs .tmp/reserve catalog zoom
node tools/reserve-verify.mjs .tmp/reserve visits care
node tools/reserve-verify.mjs .tmp/reserve storage
node tools/reserve-verify.mjs .tmp/reserve pictures
node tools/reserve-verify.mjs .tmp/reserve performance
```

Use one output directory for the whole sequence. **Fixtures** generates seeded parks and checks 1,200 simulation ticks plus 100 more on both sides of reload for every scenario, Freeform, a custom park and Southern Skies. A planning map stays at tick zero. The same command creates an editable lodge, its blueprint, encounter parks, checkpoints and a 30-day care and dining record. **Visits** generates the occupied and feeding saves used by **storage**. The UI runs check visible actions and read the resulting simulation. Artwork and timing tools can also set a repeatable camera and inspect draw calls.

For release comparisons, copy the original fixture folder unchanged. Set `BENCH_FIXTURES` to that folder for both the performance and Southern Skies picture runs. Use `RESERVE_HTML` to select a different standalone. Run benchmarks alone. The checks directory records arguments, build fingerprint, exit code and output for each stage. Actual frame times vary by hardware and load. The offline storage checks make no claims about a connected account.

### Check a private park

Run these commands with a copy of a saved, open zoo. Choose fresh output filenames. The first command plays forward with the original game rules of the current build and verifies a complete save and reload. No changes are made to the input. The optional last argument writes a separate playable checkpoint.

```sh
node tools/run.mjs tools/park-study.ts PARK.zoo.txt study.json 189 checkpoint.zoo.txt
node tools/comfort-check.mjs dist/zoo-director.html .tmp/mood PARK.zoo.txt
node tools/live-attendance.mjs dist/zoo-director.html .tmp/map PARK.zoo.txt
```

The study reports people separately from groups, daily conditions, capacity changes, completed staff calls and unique habitats with a sighting. The first calendar month can be partial. Exclude that month from totals of staff activity or departures. A guest with two problems appears once in each applicable row. The same guest contributes only once to a headcount. The gate survey records each admitted party's final result once, with the existing extra weight for exit feedback. A profile with no recorded losses cannot reconstruct earlier causes.

## Editable components

| System | Main locations |
|---|---|
| Species, rigs and actions | `src/content/species-reserve.ts`, `src/render/models-reserve.ts`, `src/render/animals-reserve-shore.ts`, rig and pose modules under `src/render` |
| Parks and library designs | `tools/coast-redwood.ts`, `tools/wild-encounters.ts`, `src/content`, `src/sim/terrace.ts` |
| Animal care and transport | `src/sim/animal-nav.ts`, `src/sim/staff.ts`, `src/sim/staff-jobs.ts`, `src/sim/guests.ts`, `src/sim/guest-feedback.ts` |
| Catalog and reports | `src/ui/dock.ts`, `src/ui/guest-manager.ts`, `src/ui/care-rounds.ts`, `src/ui/park-office.ts` |
| Renderer and timing | `src/render/view.ts`, `src/render/view-backdrop.ts`, `src/core/park-clock.ts`, `src/main.ts` |
| Save validation and compatibility | `src/sim/save.ts`, `src/sim/save-check.ts`, `src/saves.ts` |

The portrait generator uses the game’s own assets. To inspect the artwork separately, run `node tools/reserve-portraits.mjs .tmp/portraits`. The field guide can be rebuilt with `node tools/field-guide.mjs .tmp/field-guide.pdf`.

## Future work

The following ideas are outside this build.

- School visits could join the calendar, trails and Junior Ranger activities with a named guide, feasible stops, meal breaks and recorded observations.
- Backstage visits would use separate viewing corridors and actual care calls, with service access reserved for staff.
- Wildlife Studio and passports could share small records of witnessed actions, with photographs kept only when players take them.
- Local shade and shelter could influence route choice through cached weather and cover data.
- Ambassador sessions could use Animal Theater staff and eligible, willing residents. A shared event calendar could own check-in, capacity, no-shows and refunds.
- Further landscape work could add finer contours and banks, saved sightlines, plant age mixes, controlled lighting and regional gardens. Keep cosmetic time of day independent of opening hours and care.
