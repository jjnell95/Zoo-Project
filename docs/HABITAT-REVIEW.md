# Zoo Director habitat review before Wildwood

This report covers the habitat fixes and desktop measurements taken before the expansion to 300 species. The test counts and file sizes below describe that earlier build. See [Build across four biomes](../README.md#build-across-four-biomes) for the Wildwood release.

[Editable landscapes](#walk-the-river) · [Workflow tests](#what-was-checked) · [Planting and welfare](#planting-and-animal-welfare) · [Wildlife](#close-views-and-normal-play) · [Texture sizes](#build-size-and-coat-textures) · [Desktop results](#desktop-measurements) · [Run the checks](#reproduce-on-a-desktop)

## Walk the river

Go straight to the stream with **Load game → Open zoo file** and the [Alder Bend building plan](Alder-Bend.zoo.txt). The layout is empty and the clock is stopped.

To redraw the valley, open the [Alder Bend map](Alder-Bend.zoodesign.json) in **Custom zoo → My designs → Import design**. The entrance faces an empty valley. Change **Shore planting** without changing the map code, or draw a new pond and see how the edges follow it. Try **Clear land** on an inside bend for a place to watch the water.

![Alder Bend with wooded banks and room to build on either side of the stream](alder-bend.jpg)

Use [Three Gardens](Three-Gardens.zoo.txt) to try the same tools around animals. Import the file in **My designs** to work on the opening layout. To play, choose **Load game → Open zoo file** and press **Space**. The path connects three editable districts. Look beyond the exhibits for the river and its wooded ridge.

![A walk from Tiger Hollow to Iris Bend and Sunbird Square](three-gardens.jpg)

In the habitat designer, try **Capybara → Arrange in 3D → Plants → Common reed**. Place three reeds at a time, turn the clump, vary its height and leave an opening for the swimmers. Test the habitat and watch the group reach dry ground. When drawing a new map, shore planting follows the final fresh and salt water, keeps paths clear and respects the places you have painted by hand. After construction each plant is editable. Changing a pond in a live park leaves the rest of the planting in your hands.

![A large group of three common reeds placed directly on freshwater in the capybara habitat](planting-reeds.webp)

### Use just part of the landscape

In the comparison, select a scene and choose **Get blueprint**. The preview shows the actual footprint. Save the file or copy the code. In the game, press **C → Open a code**. Paste the code or select **Choose a file**, then **Open it**. **R** turns the design and **F** flips it. Click to build. The same files are in the game package under **Blueprints**.

| Type | Designs | How to use them |
| --- | --- | --- |
| Planting | Alder Bend, Wooded Creek, Willow Grove | Try the grove in a small gap or use a longer stretch of bank to start a valley. |
| District | Tiger Hollow, Iris Bend, Sunbird Square | Place them side by side. The paths meet at the edges. |
| Habitat | Tiger Ledge, Snowy Outcrop, Siamang Crossing, Giraffe Browse, Penguin Pool, Capybara Pond | Test the planned group in a temporary copy. Adoption in your own park is a separate choice. |

## What was checked

The production build and type check passed. The standard suite completed with **1,358 passed, 14 skipped and zero failures**. The skipped tests are opt-in scenario and economy simulations. One timing check for game messages exceeded its 5 ms limit during parallel graphics capture. It passed unchanged in the isolated suite. The measurements below ran after the test suite and graphics captures finished.

| Workflow | Observable result | Regression |
| --- | --- | --- |
| 12 zebras in a 51-tile rounded habitat | The herd needs 101 tiles. The same 50-tile shortfall appears in the designer, the empty habitat, the reopened save and the occupied habitat. | [Planned population](../test/planned-population.test.ts) |
| Zebras and giraffes | Advice and the catalog include both species. The adoption forecast counts the other expected group. Once animals move in, live care follows their actual ages and numbers. | [Planned population](../test/planned-population.test.ts) |
| Make a scenario | Inherited coats, paused breeding, exclusive pairs and a hand-drawn lure course survive together. Running activities, guest history and accounts start fresh. | [Scenario copies](../test/remix.test.ts) |
| Water planting | The palette, placement preview and built exhibit agree about which plants can grow on land, in freshwater, in seawater or in a tank. The trial, saved blueprint and mirrored build keep the pond planting. | [Arranging exhibits](../test/arrange-exhibit.test.ts) |
| Creating land | The five climates and six landscapes retain their elevations and water types. The tests also cover hand-drawn inlets, mixed water types, repeated starts, older map codes and the clear space near the gate. | [Shore planting](../test/shoreline.test.ts) |
| Terrain near trees | Planting, undo and redo refresh nearby shade and ground cover. | [Woodland](../test/woodland.test.ts) |
| Guest feedback | A party can remember more than 48 subjects. At the save limit of 500, an unrecorded subject can still prompt speech but adds no untraceable votes. | [Park life](../test/park-life.test.ts) |

The extended [feeding test](../test/robust-animals.test.ts) ran 216 species that use land in three crowded layouts each. All 648 trials passed over 2,400 ticks each. The test supplies food continuously and varies shelters, trees and rocks. It checks for blocked approaches and prolonged hunger, excluding animals already dying from illness. It also checks that a new rock or stream moves the feeding spot.

For the packaged game, a mouse-only browser imported the same files a player receives. At 1440 × 900 the empty plan opened on the bend with 721 plants and rocks, and the map retained the selected shore treatment. Both Three Gardens entry points restored 16 animals, 2,631 plants and rocks and three exhibits. The desktop habitat test kept three hand-placed reeds with four capybaras after undo and redo, then allowed rotating the group back in the editor. The managed browser blocked navigation to local file URLs. These checks used the exact extracted HTML served from memory with external requests blocked.

The browser playthrough covered group adoption, saving, mixed planting, undo, wildlife cameras, weather and terrain brushes. The layout check included the entrance, park and adoption tools at 15 combinations of window and text size. Rebuilding the three example park and map files with the first two commands below produced identical files. The third command exports the blueprints and checks that each one survives a round trip through its portable code, previews correctly and can be built at four rotations with and without a flip.

```sh
node tools/run.mjs tools/alder-bend.ts
node tools/run.mjs tools/district-walk.ts
node tools/run.mjs tools/landscape-prints.ts
```

## Planting and animal welfare

The optional [habitat simulation](../test/bots-yard.ts) ran 96 combinations of animals, planting and path layout. Each ran for one game year with two different seeds. The scores below average months three through twelve, with illness and random offers disabled. These are game scores for these particular exhibits.

The first three columns after species show animal happiness with a path along one side. The last two show calm at the preferred planting level as paths extend around the habitat. Planting targets use the species’ preferred amount of greenery, weighted by plant type. Soil, shelter, rocks and group size stay the same within each comparison.

| Species | No planting | Preferred | Four times preferred | Calm, one side | Calm, four sides |
| --- | ---: | ---: | ---: | ---: | ---: |
| Okapi | 74 | 86 | 89 | 63 | 49 |
| Gray wolf | 79 | 87 | 87 | 96 | 92 |
| Zebra | 81 | 90 | 86 | 99 | 96 |
| Lion | 80 | 90 | 84 | 99 | 96 |

For a shy okapi, try a single viewing path and leave the other three sides quiet. At the preferred planting level the okapi’s calm score rose from 49 with paths on four sides to 63 with one viewing side. Leaving a tile between that path and the fence raised the score to 65. Keep some space open for the savanna animals. At four times the preferred planting the zebra and lion lost four and six happiness points respectively.

## Close views and normal play

![A tiger on a resting ledge with ferns and weathered stone in the habitat test](rock-cave.jpg)

The comparison uses the game’s own habitat trial. Each subject has four short sequences, shown at play distance and in the wildlife camera, in daylight and golden light. Each sequence has three frames spaced four simulation ticks apart. That gives 288 frames at 1088 × 680. The capture script checks the activity at each sampled tick. These samples cover specific poses. They cannot establish that every animation transition is free of clipping.

| Subject | Look for |
| --- | --- |
| Tiger | Contact under the paws, matching stone on the cave and cliff, and small ferns in the seams. |
| Pallas’s cat | Curving guard hairs against snow and rock, and the angle of the food tray on a hillside. |
| Siamang | The hand on the load-bearing rope and a clear view through the unused strands. |
| Giraffe | A side view of the muzzle against the browse branch. |
| Penguin | The bill dipping below the surface and the waterline at the edge of the pool. |
| Capybara | High nostrils, cupped ears, ripples behind the shoulders and reflections on the water. |

The reflection test renders a marker under a raised pond, then adds a lower pond. With a shared clipping height, the submerged marker changed 1,764 pixels when both ponds were present. The updated renderer clips each visible elevation separately inside one 512 × 384 render target. The submerged marker changes zero pixels with either layout. With both ponds present, the above-water markers still change 1,518 and 1,689 pixels. The test checks the rendered result in [reflection-check.mjs](../tools/reflection-check.mjs).

## Build size and coat textures

The reference is commit `02e2170`. File sizes use decimal MB. Texture estimates assume four bytes per pixel and a complete chain of mipmaps. They cover one sheet and exclude geometry, other textures, decoded image storage and render targets. Total GPU memory usage was not measured.

| Asset | File bytes | Dimensions | Estimated RGBA8 with mipmaps |
| --- | ---: | ---: | ---: |
| Reference sheet | 5,615,338 | 3200 × 3840 | 62.5 MiB |
| Current small sheet | 704,414 | 1280 × 1536 | 10 MiB |
| Current detailed sheet | 2,676,032 | 2560 × 3072 | 40 MiB |

Both sizes are embedded in the offline game. Low and Automatic start with the smaller sheet. High selects the detailed sheet on capable hardware. Automatic upgrades when a patterned animal needs a close view or a large portrait. It retains the detail when the camera pulls back to avoid swapping repeatedly and resets when another park opens. The game shares the active texture with the habitat test.

The single-file game went from 21,519,136 to 18,583,684 bytes, a reduction of 2,935,452 bytes (13.6%). The WebGL check tracks texture allocation and deletion. It observed one active pattern sheet at each of eight checkpoints, including a rapid High to Low change, a large preview and a shared habitat trial.

## Desktop measurements

These timings come from Chromium 156 on Linux using ANGLE SwiftShader, a software renderer, at 1152 × 720 with a device pixel ratio of 1. The machine has a four-core CPU quota and no physical graphics adapter exposed to the browser. A hardware-only launch was unable to obtain a hardware renderer. These data describe this test machine. Desktop GPU frame rates and physical device memory use remain unmeasured.

### Fresh launches

Each sample opens a fresh offline browser process in Automatic. The first interval ends when the menu is ready. The second starts on importing Wildlife Gardens and ends when a pixel from the first park frame can be read back. It excludes time waiting at the menu. Values are medians in milliseconds with the minimum and maximum of five launches in parentheses.

| Step | 02e2170 | Current |
| --- | ---: | ---: |
| Navigation to menu | 2,371 (2,228 to 2,766) | 2,211 (2,066 to 2,314) |
| Import to first park frame | 7,426 (6,964 to 7,725) | 7,118 (6,938 to 7,279) |
| Pattern image decode | 1,079 (1,031 to 1,161) | 903 (878 to 1,167) |

On this machine, the updated menu appeared 160 ms earlier at the median. The median first park frame arrived 308 ms sooner after import. The launch ranges overlap. Image decode runs alongside other startup work, so its duration cannot be added to the other intervals.

### Seven scenes

Both builds used the same park files at High detail with the resolution step held fixed. Each scene warms up for six frames. The next 30 frames each include one simulation tick in a running zoo and one draw. The editing sequence runs 32 frames, repeating pond, reeds, undo and undo eight times. A synchronous pixel readback finishes each frame before the next sample. The wait before the frame is excluded. Median and 95th percentile times are in milliseconds. These are blocking workload measurements. They cannot be converted directly to normal play frame rates.

| Scene | Earlier median | Current median | Earlier p95 | Current p95 |
| --- | ---: | ---: | ---: | ---: |
| Small zoo | 904.4 | 895.0 | 1,024.3 | 1,026.6 |
| Acacia Plains wildlife camera | 714.5 | 848.4 | 888.7 | 1,059.5 |
| Paint a pond, plant reeds and undo | 1,402.2 | 1,498.2 | 1,724.8 | 1,821.3 |
| Atlas Gardens | 1,523.9 | 1,544.6 | 2,024.8 | 1,913.1 |
| Willow Bend at dusk | 1,104.4 | 1,119.3 | 1,269.7 | 1,315.6 |
| Three Gardens wooded valley | 1,668.5 | 1,929.0 | 2,520.3 | 2,690.0 |
| Iris Bend lily pond | 788.8 | 830.4 | 1,178.0 | 1,161.2 |

The first round measured the reference build first. The second round reversed the order. The next table shows both second-round medians and the changes in median frame time in each pair. A positive percentage means a longer wait.

| Scene | Earlier median, round 2 | Current median, round 2 | Change, round 1 | Change, round 2 |
| --- | ---: | ---: | ---: | ---: |
| Small zoo | 896.3 | 895.5 | -1.0% | -0.1% |
| Acacia Plains wildlife camera | 725.4 | 781.3 | +18.7% | +7.7% |
| Paint a pond, plant reeds and undo | 1,374.3 | 1,521.5 | +6.8% | +10.7% |
| Atlas Gardens | 1,471.9 | 1,716.6 | +1.4% | +16.6% |
| Willow Bend at dusk | 1,096.1 | 1,155.3 | +1.3% | +5.4% |
| Three Gardens wooded valley | 1,633.1 | 1,756.2 | +15.6% | +7.5% |
| Iris Bend lily pond | 753.1 | 1,034.3 | +5.3% | +37.3% |

The small zoo was close in both rounds. The other six scenes took longer at the median in both comparisons. The wildlife camera rose by 7.7% to 18.7%, and the wooded valley by 7.5% to 15.6%. Iris Bend had the widest swing between comparisons. Its updated median moved from 830.4 to 1,034.3 ms even though the median triangle count stayed at 373,970. Reversing the order helps check for a warm-up effect, but two short samples per build leave substantial uncertainty about the size of any slowdown.

The valley and lily pond consistently drew more geometry. Median triangle counts rose from 607,817 to 693,499 in the valley and from 316,029 to 373,970 at the pond in round one. The wildlife camera added only about 2% more triangles. Triangle counts alone cannot explain elapsed times. The downloadable field test can repeat the same workloads on a desktop graphics card.

### Switching and editing parks

The 16 park opens include switching between Wildlife Gardens, Atlas Gardens and Willow Bend, saving an editable Atlas Gardens scenario, alternating its edit and play views with Willow Bend, then opening Three Gardens. The saved Atlas copy kept 383 animals, 152 exhibits and 4,870 plants and scenery objects on all three opens. All four runs finished without a reported WebGL error or a lost context.

| Operation in ms, first round | 02e2170 | Current |
| --- | ---: | ---: |
| Save and export Atlas Gardens | 2,124.4 | 2,180.7 |
| Reopen in the editor, first and second time | 7,947.7 / 8,578.4 | 8,625.0 / 9,136.5 |
| Open for play | 9,070.1 | 9,522.6 |

Three.js tracks counts of active geometry objects and textures for the current renderer. The rows below follow the same park and camera on each return in the updated build in round one. Counts include shared resources and can change while the game fills caches. They do not measure bytes or browser process memory.

| Repeated visit | Geometry counts | Texture counts |
| --- | --- | --- |
| Atlas Gardens | 203 → 203 → 203 → 203 | 31 → 31 → 31 → 31 |
| Willow Bend | 142 → 144 → 144 → 144 → 144 | 30 → 32 → 32 → 32 → 32 |
| Atlas Gardens design | 195 → 195 | 31 → 31 |

## Reproduce on a desktop

For a physical graphics card, build the field test and open `dist/device-check.html` in the desktop browser on that machine. Select **High** and **Run test**, keep the tab visible and choose **Download results**. The test uses temporary in-memory copies of the parks. It records the renderer reported by the browser, viewport and individual samples. Compare runs at the same resolution and quality. A renderer that identifies itself as SwiftShader, llvmpipe or another software implementation does not establish hardware performance.

```sh
npm ci
npm run check
npm test
HERDS=1 npm test -- robust-animals
CURVES=1 npm test -- rules
npm run build
node tools/device-check.mjs
```

For automated comparison, set `CHROMIUM_PATH` to the installed Chromium executable. The commands below use the default software renderer. Set `CHECK_GPU=1` for the launch and field checks to require an identified hardware renderer. The field test is separate from the game. The launch test opens the shipping game directly.

```sh
export CHROMIUM_PATH=/usr/bin/chromium
CHECK_JSON=dist/cold.json node tools/launch-check.mjs
CHECK_COATS=1 CHECK_JSON=dist/coats.json node tools/launch-check.mjs
CHECK_DETAIL=high CHECK_JSON=dist/field.json node tools/device-check.mjs
node tools/reflection-check.mjs
node tools/builder-check.mjs dist/zoo-director.html
node tools/playtest.mjs dist/zoo-director.html
node tools/desk-check.mjs dist/zoo-director.html
WIDTH=1088 SEQUENCE=4 node tools/habitat-review.mjs
node tools/habitat-gallery.mjs
```

Open `dist/habitat-review/index.html` to switch species, activities, camera distance and light. Use the arrow keys to step through a sequence. Use a fresh capture directory for a new sequence length. To render one subject for a quick check, pass its internal name to `tools/habitat-review.mjs`, for example `tiger` or `capybara`. The complete gallery expects all six species.

For the reference timings, build the reference commit in a separate checkout with the same dependencies. Pass that older HTML file to the current scripts as the first argument. The field script accepts a second path for the generated field test. Both runs use the same zoo files from the current checkout, including Three Gardens.
