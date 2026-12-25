# Zoo Director visual review

The [second cycle follow-up](WAVE-2-REVIEW.md) compares pull requests 12 and 13 with the reviewed build. It includes the interface and rendering audits, the fixed camera routes and the close-up studies.

## Inspecting the game

The reference is `f026da9` on main. Keep a copy of that revision's standalone HTML as `.shots/original.html`. Use the current review scripts for both builds. The tools use Playwright and Chromium as described in the [README](../README.md). The game has no new runtime installation steps.

```sh
export CHROMIUM_PATH=/usr/bin/chromium
npm run check && npm test && npm run build
node tools/playtest.mjs
node tools/desk-check.mjs
node tools/check-models.mjs
CATALOGUE_DIR=.shots/portraits node tools/catalogue.mjs
PICTURES_DIR=.shots/maps node tools/pictures.mjs
EXPECT_MODELS=0 node tools/visual-review.mjs .shots/before .shots/original.html
EXPECT_MODELS=2 ZOO_GROVE_SAVE=1 node tools/visual-review.mjs .shots/after dist/zoo-director.html
node tools/visual-gallery.mjs .shots/before .shots/after .shots/compare.html
```

Pass a third argument such as `5,14,15` to `visual-review.mjs` to capture a subset. Use a fresh directory. Each run produces PNGs, a contact sheet and `shots.json` with HTML and image fingerprints, browser, quality, camera, simulation clock and draw counters. The gallery verifies each PNG, pairs matching names, dimensions, parks, seeds and dates and embeds WebP copies. The PNGs are the visual reference. Use **Split** for aligned views and **Before** / **After** for the inspector and wildlife camera, where the subject moves within the frame.

The harness opens the actual HTML from memory with the network off. It drives real menus, clicks the giraffe through the park hit test and drags a fence preview. It pins high quality, pixel ratio 1, locale en-US and effects seed 84127. Only during a reference frame, a fixed timer lets the renderer finish deferred geometry work. The UI clock still runs. One-off hints, transient news and floating sales are suppressed for the pictures. The benchmark uses real elapsed time throughout. Drivers, font rasterisation and renderer scheduling can still affect individual pixels.

### Shot list

The desktop viewport is 1440 × 900. The two touch views use 390 × 844. The span is the camera width in tiles. The source of truth for camera paths and guide actions is [visual-review.mjs](../tools/visual-review.mjs). Actual camera centres after projection and any panel clearance are in each manifest.

| Views | Park, seed and opening month | Point of comparison |
| --- | --- | --- |
| 01 | Main menu | Entrance sign, lettering, spacing, key hierarchy |
| 02, 04–09 | Suncrest Zoo, 3612, May | Overview at 32 tiles, savanna at 15.5, marine at 16, Waffles in the inspector and close-up, adoption, live chain-link preview |
| 03, 10, 13 | Into the Rainforest, 12007, March | Clearing at 13 tiles, then welfare and money in May at tick 1340 with two closed months |
| 11, 17 | Suncrest, 3612, May | Touch controls and open adoption catalogue at 12 tiles |
| 12 | Atlas Gardens, 7169, April | Stress view at 54 tiles with ground, tanks, foliage and many buildings |
| 14–16 | Suncrest, 3612, May | Cafe at 7.7, wetland at 10.5 and dinosaur enclosure at 13 tiles |
| 18–20 | Suncrest, 3612, May | At ticks 46, 60 and 119, check water contact, surface wakes and walking feet |
| 21 | Canopy Bird Park, 23478, June | The same 97 additions from 16 species in one legal planting stroke around a toucan clearing |
| 22 | Suncrest, 3612, May | The occupied cafe terrace at tick 212 |
| 23, 24 | Rainforest and Suncrest | Neo's display at tick 0 and Trixie's swimming turn at tick 59, reached through the guide |

All other openings use tick zero. With `ZOO_GROVE_SAVE=1`, view 21 saves `Toucan-Grove.zoo.txt` alongside the PNG. Choose **Load game → Open zoo file** and look for Wally in the park guide. The original Canopy Bird Park is unchanged.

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
| 18–20 Wading, surfacing and walking | The water gives little indication of where the animals touch it. A walking herd lacks a clear shift in weight between planted feet. | High |
| 21 Toucan clearing | Even under a dense canopy the lower leaf fans repeat, with few cues to the depth of planting. | Medium |
| 22 Occupied terrace | People sit in an open strip along the wall. The counter, furniture and path barely distinguish the building from a generic stall. | Medium |
| 23 Gorilla | Hands look closed and disconnected at the wrists. A dark face loses the eyes and nostrils during the display. | High |
| 24 Whale shark | The square mouth, dots in parallel rows and the join at the tail become conspicuous when the animal turns. | High |

## What changed in play

- **Entrance and desk** (`6953245`). The sign, catalogue, status strip and books use the [park design rules](DESIGN.md). The desktop tool strip contracts from about 158 to 90 pixels at standard scale when the catalogue opens. Selection adds a check mark as well as colour. The animal's projected outline clears its inspector. The wildlife view of tall animals starts lower and more face-on. The camera adjustment explains the different framing in 06 and 08.
- **Terrain and light** (`d82fc64`, `8fb9344`, `8f479ff`, `f096169`). The same terrain field drives surface blending and scatter placement. Grass gathers in drifts. Low plants avoid the sampled slope of a moat. A warmer sun, cooler fill and contact shade under animals and buildings anchor the scene. Flower beds, herringbone paths and plank walks keep their scale from the desk to the close-up.
- **Water and plants** (`345d342`, `985b9af`). Reeds, pebbles and translucent shallows break up the continuous white margin. Brass joins and a slimmer rail replace the broken white line along the tank. Submerged patches, changing highlights and depth contrast leave open sand between groups of plants. The tropical floor uses different heights, split fronds and ribs. Broad acacias, baobabs and more irregular rocks distinguish drier areas. The treehouse in 09 has new stairs, braces and a canopy (`aa66269`).
- **Motion** (`8e790fe`, `a1bc831`, `fc12f39`). Quadrupeds transfer weight across the feet. Wading and swimming share a bounded pool of short-lived ripples with space reserved for show effects. The gorilla gets individual fingers, a flexible jaw and alternating chest beats. The whale shark has a curved mouth, five gill slits on each side and a longer upper tail lobe. Its body and tail share the swimmer deformation code. A test checks coincident rings through an entire turn for young and adult animals.
- **Offline art** (`ccf5ce5`, `7084fed`, `73e36f8`, `d7b3cf1`, `bead9b0`). Two authored models exercise the [Blender workflow](../tools/blender/README.md). The registry uses the original gameplay IDs and keeps procedural geometry available. A painted, skinned giraffe takes over at 122 projected pixels and returns to the instanced herd below 104. Its posed bounds drive culling and picking. The cafe uses the original lot and seat coordinates. Its materials and distance copies use the existing building renderer. The portrait studio uses a posed still. All catalogue sheets and park previews were rendered from the game.
- **Camera cost** (`7795319`). During a zoom or quarter turn on software WebGL or the lightest quality step, the renderer samples a smaller terrain layer, limited to 960 pixels on its long edge. Full detail returns as the lens settles. Grids, construction ghosts and overlays keep precise terrain. In matched high-quality checks the settled savanna, quarter turn and wetland were pixel-identical with this optimisation on and off. The temporary softening is visible during travel.

The commits change rendering, controls, tools and documentation. The simulation, content IDs, balance, save format, guest seating and build costs are unchanged. To revisit one art stage, regenerate its dependent portraits and scenario pictures before rebuilding.

## Model cost

The figures below describe the first cycle. The [updated cost study](WAVE-2-REVIEW.md#the-giraffe) measures the smaller giraffe with the shared coat painting.

| Asset | Source GLB | Gzip | Encoded in HTML | Near triangles |
| --- | ---: | ---: | ---: | ---: |
| Giraffe | 606,812 B | 300,184 B | 400,248 B | 11,692 |
| Rainforest Cafe | 725,068 B | 122,459 B | 163,280 B | 9,888 |

The 512 × 768 coat PNG is 162,218 bytes inside the giraffe GLB. Decoded RGBA8 would take 1.50 MiB, about 2 MiB with a full mip chain. The building reuses the game's surface array. The loader, embedded data and model-specific code add **635,474 bytes** over a procedural-only build, including 563,528 base64 bytes. The rest of the visual changes, including regenerated menu pictures, save 63,960 bytes against the reference. The net increase is 571,514 bytes (4.08%). Base64 figures include padding. They exclude the independently distributed Blender projects.

Sources for the hand-built geometry, weight painting and markings are in [tools/blender](../tools/blender). The new entrance sign and lettering are SVG. The game reuses its existing illustrated backgrounds and CC0 surfaces. See [texture credits](../src/render/SURFACES.md) and [README](../README.md#about). The HTML carries notices for Three.js and the SIL Open Font License texts. The comparison viewer embeds the two typefaces it uses with their notices.

## Measuring the game

Use the same local Chromium and workstation for all runs. Leave other heavy processes idle. The procedural control uses the new renderer, new procedural geometry and the same menu images, with both embedded files and their reader excluded.

```sh
export CHROMIUM_PATH=/usr/bin/chromium BENCH_NEAR=1
ZOO_PROCEDURAL=1 npm run build -- .tmp/control
dir=.shots/measurements
mkdir -p "$dir"
run_benchmark() {
  EXPECT_MODELS="$1" BENCH_JSON="$dir/timing-$2.json" node tools/benchmark.mjs "$3"
}
run_benchmark 0 base1 .shots/original.html
run_benchmark 0 proc1 .tmp/control/zoo-director.html
run_benchmark 2 live1 dist/zoo-director.html
node tools/compare-runs.mjs "$dir"
node tools/visual-gallery.mjs .shots/before .shots/after .shots/compare.html "$dir/comparison.json"
```

For a longer comparison, repeat in the order `proc2 live2 base2` and `live3 base3 proc3` using the same files. Then rerun the last two commands. Keep all raw JSON. The summary checks build hashes, browser, renderer, model IDs, buffer sizes and settled cameras. It records medians and ranges over the runs.

- Suncrest and Atlas Gardens use an adaptive, running game at 1152 × 720 with 38 frame intervals. Discard the first eight. Compare the cached and direct versions of one frame within each build, with geometry, transforms, lighting and time held fixed. The checks require less than 70% of the direct triangle count and a mean absolute colour difference below four out of 255 per channel.
- The two close studies use a fresh Suncrest at tick zero with high quality and a fixed camera path. After six warm-up frames, measure 40 frames per focus with a one-pixel blocking read to include rasterisation. Report the median of frames 1–16 during approach and 25–40 at rest. The two timing methods measure different workloads.
- Ready time covers navigation through the ready marker. Park opening covers the menu action through the status strip. Model processing happens concurrently during load. Adding the two model durations overstates the cost.
- Sample the V8 heap and backing stores after collection, outside the timed loop. Backing stores include typed-array buffers. Keep those figures separate from heap use. The renderer reports texture and geometry counts, without actual GPU allocation sizes.

## Checkpoint results

One isolated trial per build on Linux, Chromium 156.0.8078.79 with SwiftShader, Node.js 24.22.3 and Playwright 1.62.1. The order was original, procedural, then both models. Each timing below is in milliseconds. Lower frame times mean less waiting. The running views used an 864 × 540 buffer. Close studies used 1152 × 720.

| Measure | Original | Procedural | Both models |
| --- | ---: | ---: | ---: |
| Single HTML, bytes | 14,021,752 | 13,957,792 | 14,593,266 |
| First menu ready | 2,524 | 2,233 | 1,979 |
| Open Suncrest | 3,677 | 2,916 | 3,070 |
| Open Atlas Gardens | 6,417 | 6,417 | 5,818 |
| Suncrest running, median / p90 | 150 / 350 | 162 / 348 | 155 / 338 |
| Atlas Gardens running, median / p90 | 155 / 269 | 186 / 452 | 152 / 423 |
| Savanna zoom, median | 1,101 | 391 | 424 |
| Savanna settled, median / p90 | 236 / 287 | 257 / 296 | 290 / 316 |
| Cafe zoom, median | 1,279 | 502 | 524 |
| Cafe settled, median / p90 | 355 / 390 | 320 / 373 | 376 / 425 |

Heap and backing stores are in MiB. Draw calls and triangles are median frame counts. Cache and shadow refreshes vary from frame to frame.

| Build and scene | Heap | Backing stores | Textures | Geometry objects | Calls | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original · Suncrest | 23.2 | 193.1 | 29 | 217 | 23 | 144,245 |
| Procedural · Suncrest | 23.3 | 198.8 | 29 | 210 | 23 | 146,340 |
| Both · Suncrest | 23.7 | 202.3 | 29 | 201 | 23 | 146,417 |
| Original · Atlas Gardens | 28.8 | 283.8 | 27 | 134 | 14 | 133,759 |
| Procedural · Atlas Gardens | 30.7 | 297.3 | 28 | 136 | 14 | 137,147 |
| Both · Atlas Gardens | 35.5 | 304.2 | 27 | 136 | 14 | 136,270 |
| Original · Savanna | 21.7 | 183.2 | 28 | 232 | 88 | 217,532 |
| Procedural · Savanna | 21.6 | 188.8 | 29 | 166 | 88 | 233,511 |
| Both · Savanna | 22.3 | 190.1 | 34 | 191 | 91 | 253,171 |
| Original · Cafe | 21.9 | 182.9 | 28 | 232 | 88 | 220,503 |
| Procedural · Cafe | 21.8 | 188.7 | 29 | 166 | 88 | 245,704 |
| Both · Cafe | 22.2 | 190.5 | 30 | 191 | 88 | 252,410 |

The two close approaches took about 60% less time per frame in this trial. At rest the savanna took 54 ms longer than the reference and 33 ms longer than the procedural control. The cafe took 21 ms longer than the reference and 56 ms longer than the control. The Atlas median stayed close but the 90th percentile rose from 269 to 423 ms. A high percentile means slow frames are taking longer. These software timings fall short of smooth play and warrant hardware profiling.

The first menu load processed the cafe in 78 ms and the giraffe in 146 ms, with overlap. The next page measured 105 and 220 ms. Startup order, warm caches and normal variation can change these figures. One run cannot establish a startup speedup. The settled savanna with both models used about 0.7 MiB more V8 heap and 1.3 MiB more backing storage than the procedural build. Atlas backing storage was roughly 20 MiB above the original. These are whole-scene observations, including adaptive caches.

With both models the cached views drew 26.5% of the direct Suncrest triangle count and 20.7% of the Atlas count on the same simulation instant. Mean absolute RGB channel differences were 1.40 and 1.34 out of 255 respectively. Both passed the existing reuse checks.

## Verification

- The final candidate passed `npm run check` and `BALANCE=1 CURVES=1 HERDS=1 npm test` with 809 passes and no skipped or failing tests. The original simulation and content files match `f026da9`.
- The standard browser playtest covered adoption, camera controls, naming, saving and reopening, bird flight and perches, mixed planting and undo, tours, weather and marine and prehistoric searches. The layout check passed on the menu, park controls and adoption catalogue over 14 viewport and text-size combinations.
- Both assets loaded from binary GLB and self-contained JSON glTF in fresh browser sessions. A damaged PNG caused only the giraffe to fall back. A missing gzip decoder left the game playable with procedural art. Both editable projects reopened in Blender 4.3.2 with their own model and materials. The Blender CLI regenerated GLBs matching the embedded versions.
- Reviewed all 24 pairs of PNGs and the intermediate studies of lighting, terrain, plants, joints, occupied furniture and camera transitions in Chromium. Every exposure returned WebGL error code zero. In shots 18 and 19 the renderer recorded nine and seven surface rings respectively. In 12, the 321-animal Atlas Gardens overview, triangles rose from 1,648,532 to 1,719,570 and draw calls went from 419 to 418. This single high-quality exposure includes different work from a typical cached frame.
- Reopened the grove save in the game and verified 97 additional plants, seven available boughs, a 100-point suitability score and subsequent flights by both toucans. The original map, animal names and gameplay rules are intact.
- A second build in a clean output directory was byte-identical to the tested HTML. The comparison viewer opened offline and passed navigation, divider, keyboard, expand and report checks over nine viewport sizes.

## Outstanding work at this checkpoint

1. **Profile the slower close-ups and long Atlas frames.** Isolate the cost of skinning, shadow refreshes and terrain updates. Review the new camera and texture allocations against the procedural control. Run repeated trials on an integrated GPU, a dedicated GPU and physical phones. Record frame pacing during construction, crowded parks and multiple nearby giraffes. Check peak GPU memory, power use and the transition between distance models. The software timings above cannot answer those questions.
2. **Check distribution in other browsers.** This computer's managed Chromium blocks direct `file://` navigation. The tests delivered the exact standalone bytes from memory with networking disabled and rejected every external request. Verify a double-click from disk, browser storage, audio and local file import/export in the intended desktop browsers. Test real touch targets, pinch gestures, large text and assistive technology on hardware.
3. **Review the two model studies before adding more.** The pipeline supports the game's skeleton and named opaque materials. A wider library would need per-family rig mappings, size and memory budgets, and a review of colour and silhouette changes at the distance switch. Separate textures, arbitrary third-party animation clips, transparency and mesh compression are outside this proof of concept. The Blender Python workflow was exercised locally. A live Blender MCP connection was unavailable.
4. **Release review.** The project is on a local branch. The checkpoint contains no deployment or new GitHub merge. Use the comparison gallery, playtest and measurements when deciding whether to publish it.

## Second cycle

This cycle was built as file-disjoint packages in separate worktrees and merged in two waves. The second wave was stopped early, so only its committed stages are in; see the open list below.

What changed for the player:

- Care feedback reports what was measured. Meters read Fed and Refreshed, a vet no longer counts as a feeder, and "will come soon" is said only when that job is the next one a free member of staff would take (`helpFor` in `src/sim/staff-jobs.ts`). Simulation outcomes and saves are unchanged: 84 monthly save hashes matched the previous build with message text blanked.
- An exhibit's Advice tab opens with a "ready for animals" list from `src/sim/readiness.ts`.
- Cash and rating open their zoo status tabs, each catalog tab keeps its place, and the title pages, dialogs and park share one skin, one focus ring and one set of tokens, which a test ties to `docs/DESIGN.md`.
- Ponds have eased shorelines, lit banks and a waterline. Terrain borders are ragged. The wildlife camera has air behind its subject.
- Hoofed animals have jointed legs, blended necks and tails, and eyes with lids. Zebras, the gorilla, penguins and the tyrannosaur were reshaped. Rocks, trunks and toys were reworked.
- The far giraffe herd and the authored near giraffe now wear the same coat plate.
- The main pass draws only what is in the picture, picture quality steps back up after a long calm, and the benchmark has a fixed camera route.
- The Blender workshop runs from the `bpy` pip module with no Blender install.

Measured on the final tree: type check clean; 851 tests, 837 pass, 14 skipped by default, none fail; playtest, desk check at 14 viewport and text sizes, model check with all four fallbacks, and the 24-view review pass. The offline file is 13,448,658 bytes, down from 14,593,266, mostly from storing the giraffe coat as WebP.

Open at this checkpoint:

- Frame time against the previous release was not measured. The fixed-route benchmark exists; the comparison run does not.
- The interface and rendering reviews of the first wave did not finish. Only the care review did, and its one major finding is fixed.
- Not started or not committed: ground detail near the lens, anisotropic filtering, wall masonry scale, the curled sleeping pose, the dolphin, skinned shadows at lower detail, and the steps for adding a second authored animal.
- The executable Blender route is untested here; only the `bpy` module route was run.
