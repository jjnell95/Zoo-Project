# Zoo Director visual review

## Inspecting the game

The reference build is `f026da9` on main. Keep the HTML from that build and use the same review tools on both files. The tools use the installed Playwright package and a local Chromium. The shipping game requires neither. Run from the repository root.

```sh
export CHROMIUM_PATH=/usr/bin/chromium
npm run check && npm test && npm run build
node tools/playtest.mjs
node tools/desk-check.mjs
node tools/visual-review.mjs .shots/current dist/zoo-director.html
BENCH_NEAR=1 BENCH_JSON=.shots/current/timing.json node tools/benchmark.mjs
CATALOGUE_DIR=.shots/portraits node tools/catalogue.mjs
```

Pass a third argument such as `5,14,15` to the review script to iterate on a subset. Each run writes PNGs, a contact sheet and a JSON record of the build, browser, camera, clock, image hashes and draw counters. Use a fresh output directory per build. The script opens the standalone game offline. It drives real menus, clicks a giraffe through the world hit test and drags a fence preview. It pins high quality, pixel ratio 1, the simulation clock and the effects seed. It suppresses one-off instructions, transient news and floating sales during exposure. The game still makes its own level of detail decisions within a time budget. Compare the actual pictures. Different drivers, incremental simplification and font rasterisation can change a pixel hash.

The 1440 × 900 desktop views and 390 × 844 touch views use Suncrest Zoo (3612, May), Into the Rainforest (12007, March and May) and Atlas Gardens (7169, April). The accounting book uses tick 1,340 so there are two real closed months and a partial month in the ledger. All opening views are at tick zero. The separate 1152 × 720 benchmark lets quality adapt and the simulation run. Avoid other heavy jobs during a timing run.

## Findings from the starting build

The numbered evidence refers to the files in each review set. These are observations from the running game. The review covers visual hierarchy, projection, mouse targeting and touch layout. Screen-reader behaviour and physical devices need their own tests.

| View | What gets in the way | Priority |
| --- | --- | --- |
| 01 Main menu | The lively painted cover works. Heavy brown boards, yellow outlines and a different type system make the park look like a different game. | Medium |
| 02 Suncrest Zoo | Warm paths and pools identify areas clearly. The bright pond rims, competing controls and scattered flat tree crowns distract from exhibits. | High |
| 03 Rainforest | Identical light-green leaf fans, dark gorillas and abruptly bare soil leave little sense of an understorey. | High |
| 04 Savanna | A hard right angle separates rusty dirt from dry grass. Ground plants repeat at regular intervals across a flat lawn. | High |
| 05 Marine | A pale tank top and bright, broken lines at the glass compete with the swimmers. The water has little depth. | High |
| 06 Wildlife | The giraffe has good coat identity but a stiff muzzle, pointed joints and little eye detail. A blue toy crosses its face. White captions get lost against sunlit ground. | High |
| 07 Adoption | Small portraits, similar button states and dense control labels make the current choice hard to scan. | High |
| 08 Inspector | Selecting Waffles opens the panel over his head. His feet remain clear, so the camera stays put. | High |
| 09 Construction | Idle navigation and the open catalogue consume a large strip of land while the player is drawing. The working tool needs a stronger cue. | High |
| 10 Management | Busy outlines and gaps separate the welfare numbers from their bars. A clipped park name in the dock loses identity. | Medium |
| 11 Mobile | The two-row status area and large square buttons compress the view. Small unlabeled controls rely on shape alone. | Medium |
| 12 Atlas Gardens | Foliage, tanks and fence edges crowd the miniature scene. Full detail has a high triangle count, so close-range detail needs a distance limit. | High |
| 13 Finances | The current month has a faint header and the same weight as the old months. Totals need a clearer rule. | Medium |
| 14 Rainforest Cafe | A boxy roof, bare slab and tiny fruit sign give the cafe little sense of scale or purpose. | Medium |
| 15 Wetland | A luminous continuous sand halo and straight breaks in the bank flatten the shallows. | High |
| 16 Dinosaurs | A large fence and smooth turf dominate the darker animal silhouettes. | Medium |
| 17 Touch adoption | The available space is used well for a three-column grid. The lower button state and the choice in the panel need to read together. | Medium |

