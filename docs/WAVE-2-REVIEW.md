# Zoo Director · Camera, catalogue and rendering review

The comparison starts at pull request [12](https://github.com/jjnell95/Zoo-Project/pull/12) (`0c182eb`), measures the merge of [13](https://github.com/jjnell95/Zoo-Project/pull/13) (`52b3d17`), then repeats the route on the reviewed build. The visual pairs start at **13**. This isolates what changed after the merge. The [earlier review](VISUAL-DEVELOPMENT.md) covers the first two art passes.

## Recommendation

Keep the new animal poses, the close ground detail and the preview while turning the wildlife camera. In software WebGL, a typical frame during a drag took 55–60% less time than in PR 13. The 90th percentile improved on every route. Three of the four complete routes finished 6–8% sooner. Suncrest on high quality took 1.2% longer, within the spread of the two earlier runs.

The gains concentrate in eight frames of the 128-frame route. In the other 120 frames Suncrest on high took **9.6% longer**. On all four routes the median frame took more time. Test ordinary park play on a physical GPU before treating the camera improvement as a general speedup. The [measurements](#rendering-measurements) separate those costs. The [giraffe study](#the-giraffe) also argues for measuring the first model on hardware before adding another.

## What to look for

Run `tools/visual-review.mjs` on the offline files using the same checkout of the tools. The first 24 frames still work independently. Extra views use the same scenarios, tick counts, animal names, zoom and drag distances across builds. For moving subjects, the viewer checks the animal, activity, coordinates and camera input. A deliberate change to body bounds or aim can change the framing.

| Views | Check | Finding and response |
|---|---|---|
| 01–17 | Entrance, park HUD, exhibits, inspector, construction, finances, mobile and Atlas Gardens | Keep the park and selection readable at play scale. Use the separate interaction checks below for controls that still look correct in a single frame. |
| 18–24 | Wading, surface wakes, gait, canopy, café, silverback and whale shark | Neo drums with both hands level and feet planted. His brow and fingers read in the close-up. The hands and the outlines of nearby gorillas are still angular. Keep the existing gorilla. Check the birds’ contact rings and the bank above the water. |
| 25–27 | Quartzite, Bjorn and Rashidi | The tyrannosaur’s lower teeth faced a bare upper jaw. Both rows now fit within a smaller gape. The penguins have a continuous collar from shoulder to nape and an iris and catchlight under the lid. Framing follows their waterline in the shallows. |
| 28–29 | Chege and Vesper | Overlapping bars crossed the cheek and the long muzzle tapered to a point. The new profile widens at the nostrils. The lips part over a soft cheek. Both parts of the jaw use the same stripe paths. Grévy’s zebra has finer lines, larger ears and a pale muzzle band. The wild horse keeps its own profile. |
| 30, 35 | Sam and Aster | Separate closed shapes made rings behind the head and at the tail stock. Both dolphin species now share a smooth outline across articulated sections. The Pacific white-sided dolphin keeps its shorter beak, swept fin and pale flank. A narrow dark band separates the saddle from the lower stripe so the markings can no longer flicker through one another. The idle label reads “At rest”. |
| 31–32 | Sally in Big Cat Country and Dolly in Rare Babies | The old tail stayed behind the muzzle and the camera could start on the wrong side. Keep the chin and brush on the same flank. Cats and dogs with room between their legs bend at the waist. The red panda tucks its chin into the longer brush. |
| 33–34, 40 | Snow Zoo and the Suncrest bank | Inspect the actual stone courses, the scale of grit and the edge of the water. The new grain follows the surface under the animal. |
| 36–37 | Waffles during a drag and on release | At minimum quality or on software WebGL, paint a lighter ground sheet while turning. The next stationary frame and full-size postcards use normal detail. |
| 38–39 | Ocean shortcut, then phone return | An explicit filter wins over an old search. Close the zebra’s facts and look for the remembered card with the placement tool off. |
| 41–42 | Meet the animals on a phone | Tap a penguin on the live stage. In portrait, the controls used to hide nearly every face. The animals now stand between the sign and the buttons. In landscape, a shorter row of buttons clears the lion and zebra at 720 × 360. The primary button keeps the brass fittings. All labels fit on one line with a saved game, including at 568 × 320 with large text. |

### Playable camera stops

Run `node tools/run.mjs tools/visual-parks.ts` to make five optional portable saves. In the game, choose **Load game → Open zoo file**. Pick one of the files in `.shots/parks`, open **Park guide → Named** and select a camera. Each zoo opens paused. Space starts the clock and P makes a postcard.

| Save | Named animals | What to inspect |
|---|---|---|
| Suncrest Portraits | Waffles, Chege, Sam, Quartzite, Vesper and Aster | Compare both zebras and both dolphins. The photographs use single adoptions at the same sites. This playable park gives Vesper a companion and Aster a pod of four. |
| Tiger Hollow | Sally | Big Cat Country at tick 1910, with the tiger curled beside a tree. |
| Red Panda Grove | Dolly | Rare Babies at tick 1260. Resume at normal speed to see her unfold her brush and rise. |
| Penguin Beach | Rashidi | An African penguin lifting his bill in the shallows of Shark Cove. |
| Emperor Point | Bjorn and Toby | Two ages of emperor penguin and the Snow Zoo stonework. |

These are normal saves. They keep the original goals and budgets of their scenarios. The Suncrest park keeps unlimited funds. The camera follows the selected animal, so the starting angle and zoom can differ from a study that includes a manual drag.

### Interface review

The entrance, park and adoption matrix now covers 15 viewport and text-size combinations. In ten compact layouts it also checks the live stage with and without a saved game. `tools/desk-check.mjs` tests interaction with the actual offline UI, including keyboard and touch. It freezes the renderer for resize checks. Use the phone captures from the visual review to judge game art.

In the live stage, a 16-pixel grid of taps found all eight animal types at 720 × 360 and 844 × 390. At 568 × 320 the zebra is behind the menu and seven types are reachable. Shrinking the controls further would take space away from the labels at large text size.

| Reproduction | Expected result after the fix |
|---|---|
| Search Dinosaurs for “zebra”, switch to Ocean, choose Ancient seas | The filter shows prehistoric swimmers even if the previous search covered every tab. Keep the dinosaur sort order. |
| While searching, open Clear | Hide “Searching all tabs” and announce “Clear things away”. Reopening adoption recovers the earlier search. |
| From Animal facts, open cash and rating, then close zoo status | Show Money and Overview respectively. Closing the second book returns to the park. Closing facts directly with Escape or Close still returns to the catalogue. |
| Sort land animals alphabetically, select the plains zebra and read its facts on a phone | Show a whole card in the grid when the sheet reopens. Leave room for both select labels in landscape. Scroll the plaque on short screens. Tapping the returned card is a new choice. |
| Pause, stop the filter, change tank salinity or rename a carer | Refresh the relevant Advice row without waiting for a game tick. Undoing a newly closed yard discards its plan before the id can be reused. |

These changes stay in presentation code. A remembered catalogue entry cannot spend money by itself. The checklist reads the existing command revision and exhibit events. It adds no save fields.

### Rendering review

- **Visibility.** A copy stretched along its local Z axis could disappear while its near end was still visible. The pool now measures all three axes of the transform. The regression exercises the same object with and without shadows.
- **Wildlife camera.** A sleeper can finish turning after the player opens the lens. Choose the side from the pose that is being drawn and aim at the resting heading. Suppress park hearts and sleep symbols while keeping their original expiry times. Waterline correction excludes shows that already use the stadium floor.
- **Terrain.** The 24 existing 512-pixel layers use up to 4× anisotropy on supported devices. A second, rotated sample at 4.85× spatial frequency fades in from 1.02 to 2.62 screen pixels per source texel. It affects light and dark detail only. Shoreline height, walking surfaces and terrain suitability keep their original inputs. A wall built from individual stones gets mineral grain on each face. Textured building walls use different scales for rubble and cut stone.
- **Movement.** Fit the two tail segments to the animal’s proportions once per drawing. Keep the brush clear of the hip and measure its underside when lying down. A skin link spans the waist only on long-backed sleepers. The same bend moves the rigid attachments. A straight spine skips the bend. Both halves of the large cats’ tails use one cross-section. The folded hock has a rounded end even when the paw no longer conceals it. A separate ring shared by chest and neck lets each penguin raise its bill without exposing the end of a tube. Let just that joint inherit the chest stretch to close the gap throughout a breath.
- **Coverage.** Tests compare the shoulder, hip, neck and tail roots with the skin while a tiger and wolf lie down and rise on both sides. They check shoulder joins for both penguins, tail joins for five cats and the red panda, and four shared sections per dolphin through nine phases, in both young and adult forms. The regular suite still checks model budgets, variants, walking, running, swimming and picking.

### Artwork and distribution

The changes to the animal meshes, face markings and poses are original work built on the existing procedural drawings. Terrain and architecture reuse the [existing CC0 material sources](../src/render/SURFACES.md), including the Poly Haven cracked boulder, stacked stone and cut stone. No additional texture download, new model file, shader extension requirement or runtime dependency was introduced. The GLB giraffe and Rainforest Cafe and their procedural fallbacks remain available. The stand-alone HTML still carries the library and typeface notices.

The catalogue exporter now uses bilinear scaling for the antialiased portrait edges before encoding. The three refreshed sheets for animals, barriers and buildings total 1,149,234 bytes, down from 1,165,686 bytes. The live entrance uses models and the regular menu uses the illustrated covers. Moving the two reference stills of the stage to a separate export lets the bundler omit them, saving about 327 KB in the offline build. All 13 scenario pictures and eight free maps remain embedded.

| Standalone HTML | Bytes | SHA-256 prefix |
|---|---:|---|
| PR 12 | 14,593,266 | `96323de1e4c9` |
| PR 13 | 13,448,658 | `3762c3dc09c2` |
| Reviewed | 13,110,313 | `93ce6ff0f3f9` |

The reviewed game is 338,345 bytes smaller than PR 13. Rebuilding with the same dependencies produced a byte-for-byte match. The save format, simulation, prices and roster are unchanged. All rendering studies and their timing data stay outside the game.

## Rendering measurements

These are software WebGL timings in Chromium. Each comparison uses the same camera inputs and simulation steps for the two builds. Lower times are faster. The 24 main visits, two giraffe controls and two filtering pilots together requested 7,168 frames. Each build repeated the same drawing counts in its paired runs. The two filtering pilots matched each other as well.

### What changed in PR 13

Percentage changes from PR 12 to PR 13 on the warm lap. The main triangle column measures the primary scene. The total includes shadow and secondary passes.

| Park and quality | Lap | Median | 90th percentile | Main triangles | All triangles |
|---|---:|---:|---:|---:|---:|
| Suncrest high | +2.0% | -0.7% | -0.2% | -15.7% | -11.6% |
| Atlas high | +5.2% | +3.8% | +9.1% | -19.7% | -14.4% |
| Suncrest light | +4.2% | -0.3% | +16.2% | +0.8% | -0.5% |
| Atlas light | +9.8% | +10.4% | +17.8% | +0.3% | -1.1% |

At high quality, culling reduced the work submitted for both parks. Suncrest’s median frame stayed close to its previous value. Atlas drew 12.84 million fewer main-scene triangles yet the average of two warm laps rose by 6.2 seconds. Of that increase, 3.4 seconds came from the 58 frames moving the park camera. Shadow triangle counts were almost unchanged. Geometry alone cannot explain the time spent shading the scene.

### Whole warm laps

Elapsed drawing time in seconds, with both run endpoints in parentheses. The final column compares the reviewed game with PR 13. The remaining tables in this section also use PR 13 as the reference. The midpoint is useful for the paired runs, but the ranges matter just as much.

| Park and quality | PR 12 | PR 13 | Reviewed | vs. 13 |
|---|---:|---:|---:|---:|
| Suncrest high | 100.75 (98.7–102.8) | 102.75 (99.0–106.5) | 103.95 (102.5–105.4) | +1.2% |
| Atlas high | 119.50 (118.1–120.9) | 125.70 (119.8–131.6) | 118.05 (117.6–118.5) | -6.1% |
| Suncrest light | 64.30 (63.8–64.8) | 67.00 (66.6–67.4) | 61.40 (61.0–61.8) | -8.4% |
| Atlas light | 71.75 (70.7–72.8) | 78.75 (77.8–79.7) | 72.30 (69.3–75.3) | -8.2% |

**Median frame, milliseconds**

| Park and quality | PR 12 | PR 13 | Reviewed | Change from 13 |
| --- | ---: | ---: | ---: | ---: |
| Suncrest high | 674.4 | 669.8 | 729.3 | +8.9% |
| Atlas high | 817.1 | 848.1 | 857.3 | +1.1% |
| Suncrest light | 447.4 | 446.3 | 467.9 | +4.8% |
| Atlas light | 490.4 | 541.3 | 549.1 | +1.5% |

**90th percentile frame, milliseconds**

| Park and quality | PR 12 | PR 13 | Reviewed | Change from 13 |
| --- | ---: | ---: | ---: | ---: |
| Suncrest high | 1478.0 | 1475.1 | 1079.4 | -26.8% |
| Atlas high | 1592.6 | 1737.8 | 1184.2 | -31.9% |
| Suncrest light | 1153.5 | 1339.8 | 688.8 | -48.6% |
| Atlas light | 867.5 | 1022.3 | 888.6 | -13.1% |

**Total triangles, millions per lap**

| Park and quality | PR 12 | PR 13 | Reviewed | Change from 13 |
| --- | ---: | ---: | ---: | ---: |
| Suncrest high | 71.33 | 63.04 | 63.11 | +0.1% |
| Atlas high | 92.94 | 79.57 | 79.37 | -0.3% |
| Suncrest light | 33.90 | 33.73 | 33.57 | -0.5% |
| Atlas light | 38.19 | 37.77 | 37.31 | -1.2% |

### Wildlife turns

The route opens the wildlife camera for 14 frames. Six frames establish the view and the last eight turn it. The following table gives the midpoint of the two drag medians, in milliseconds per frame. The ground preview is active at minimum quality and on software WebGL. A hardware GPU running High continues to draw at full resolution during turns.

| Park and quality | PR 12 | PR 13 | Reviewed | Change from 13 |
| --- | ---: | ---: | ---: | ---: |
| Suncrest high | 1610.3 | 1701.5 | 747.3 | -56.1% |
| Atlas high | 2013.4 | 2226.5 | 1004.5 | -54.9% |
| Suncrest light | 1510.3 | 1606.5 | 638.6 | -60.3% |
| Atlas light | 1843.1 | 2132.9 | 932.2 | -56.3% |

**Drawing time for the other 120 frames, seconds**

| Park and quality | PR 12 | PR 13 | Reviewed | vs. 13 |
|---|---:|---:|---:|---:|
| Suncrest high | 87.8 | 89.3 | 97.9 | +9.6% |
| Atlas high | 103.3 | 108.3 | 110.0 | +1.6% |
| Suncrest light | 52.7 | 54.0 | 56.3 | +4.2% |
| Atlas light | 57.3 | 62.1 | 64.8 | +4.4% |

**Change in drawing time by section, seconds**

Negative values mean that section took less time. The columns split the lap into 32, 58, 24, six and eight frames. The segment times come from the raw logs. The benchmark rounds whole laps to tenths before combining them, which can produce a small difference in the last digit.

| Park and quality | Overview and close | Moving in park | Paused | Enter wildlife | Drag | Lap |
|---|---:|---:|---:|---:|---:|---:|
| Suncrest high | +1.48 | +4.56 | +2.31 | +0.25 | -7.41 | +1.19 |
| Atlas high | -0.42 | +1.11 | +0.95 | +0.05 | -9.33 | -7.64 |
| Suncrest light | +0.09 | +1.50 | +0.55 | +0.14 | -7.92 | -5.64 |
| Atlas light | +0.70 | +0.65 | +1.10 | +0.27 | -9.17 | -6.45 |

The biggest change outside the drag was in Suncrest on high. Moving across the park accounted for 4.56 seconds of the increase and the first 24 paused frames accounted for 2.31 seconds. Warm main-scene geometry increased by 1.2% there. The route includes changes to visibility, shading, animal geometry and framing. The results do not establish which change caused the extra time.

Median frame time rose by 1.1–8.9% across the four routes. The 90th percentile fell by 13.1–48.6%. At the 99th percentile, high quality still showed occasional long frames in both builds. For example, Suncrest went from 2,185 to 2,320 ms. A longer run on a physical device would give more useful evidence about these outliers.

### Where to profile on hardware

The slowest frame of each warm run occurred at the same place in PR 13 and the reviewed game. The table shows the zero-based index in the high-quality frame log and elapsed milliseconds for each run.

| Park | Frame | Event | PR 13 | Reviewed |
|---|---:|---|---:|---:|
| Suncrest | 126 | The return turn settles | 2,275 / 2,345 | 2,582 / 2,506 |
| Atlas | 94 | The first park frame after leaving the wildlife camera | 2,470 / 2,688 | 2,675 / 2,864 |

In Suncrest the secondary passes drew 39,942 triangles at index 125, 95,616 at 126 and none at 127. Both builds also drew a shadow map at 126. In Atlas, frame 94 combined 184,850 secondary triangles with a shadow map. At index 78 both parks showed a similar rise in secondary work after the zoom, with no shadow map. Start a GPU trace at these three transitions. Time the ground and the shadows separately before changing either one. High quality on hardware already bypasses the smaller preview used here.

### Suncrest cross-checks

Two additional software comparisons used a standalone runner. It verifies the original HTML files, opens each one in a fresh local sandbox and runs the benchmark’s own camera functions. The first comparison ran PR 13 followed by the reviewed game. The second repeated that pair and reversed the order for a second round. All 1,536 requested frames matched the original per-frame drawing counts. These visits were separate from the main study. The portable runner cannot request garbage collection between laps.

| High, warm laps | PR 13 | Reviewed | Total change | Other 120 frames | Median drag frame |
|---|---:|---:|---:|---:|---:|
| Portable, one round | 105.24 s | 111.48 s | +5.9% | +14.4% | −52.7% |
| Portable, two rounds | 103.49 s | 98.32 s | −5.0% | +3.2% | −60.1% |

The full lap changed direction between tests. The saving during a drag was consistent. The other 120 frames took longer on average in each study. The size of that increase varied considerably. Frame 126 remained the longest warm frame in each of the six additional visits.

A separate trace repeated the reviewed Suncrest high route. It added a blocking pixel read after terrain painting and after a shadow map update. This changes scheduling, so the measurements below serve only to locate work during a transition. The frame indices and geometry matched the normal route. Times include the additional waits.

| Warm frame | Total ms | Terrain ms | Shadow ms |
|---|---:|---:|---:|
| 78 · zoom settles | 2183.9 | 1446.7 | 0.0 |
| 94 · leave wildlife | 2218.0 | 1465.5 | 45.7 |
| 95 · next paused frame | 731.1 | 0.0 | 0.0 |
| 126 · return turn settles | 2441.0 | 1693.8 | 84.7 |
| 127 · next overview frame | 749.7 | 0.0 | 0.0 |

At the three transitions, repainting the terrain accounted for 66–69% of elapsed time in this trace. At 95 and 127 the renderer reused the painting. The main scene and other work still dominated the full warm lap, which spent 22.5 of 101.6 seconds painting terrain and 3.6 seconds updating shadows.

If hardware shows the same pattern on exit, test retaining the previous park painting while the wildlife camera is open. At this resolution another 1,536 × 1,024 RGBA8 colour texture alone would occupy 6 MiB. It would need to track changes in the park while the camera was away. Keep the single cache until the expected gain justifies that memory and invalidation work.

### Opening the game and memory

**Menu ready / park open, milliseconds**

| Park and quality | PR 12 | PR 13 | Reviewed |
| --- | ---: | ---: | ---: |
| Suncrest high | 2503 / 3192 | 2115 / 3048 | 1939 / 3103 |
| Atlas high | 2117 / 6667 | 2557 / 7362 | 2152 / 7624 |
| Suncrest light | 2065 / 3738 | 2162 / 3561 | 1922 / 3728 |
| Atlas light | 2352 / 7010 | 1879 / 7399 | 2113 / 7239 |

**Warm heap / backing stores, MiB**

| Park and quality | PR 12 | PR 13 | Reviewed |
| --- | ---: | ---: | ---: |
| Suncrest high | 25.4 / 228.6 | 25.6 / 227.5 | 25.0 / 228.8 |
| Atlas high | 36.4 / 356.4 | 37.0 / 356.3 | 36.7 / 357.4 |
| Suncrest light | 25.3 / 227.3 | 25.4 / 226.1 | 25.3 / 226.9 |
| Atlas light | 35.2 / 345.3 | 35.6 / 344.5 | 35.3 / 345.7 |

The menu and park figures cover different actions. The first includes HTML and model loading. The second includes clicking the menu and loading the chosen park. The memory figures cover V8 and its backing stores after collection. Driver allocations and total browser memory are outside the measurement.

Between PR 13 and this review, the measured heap fell by 0.1–0.6 MiB and backing stores grew by 0.8–1.3 MiB. No new texture sheet or model was added. The time to open a park moved in both directions. A smaller HTML file alone does not guarantee a shorter wait to enter the park.

## The giraffe

To see which costs belonged to the authored giraffe, I ran a second PR 13 build that left the café and the model loader in place. The giraffe alone fell back to its procedural drawing. The four runs used the Suncrest high route, two with each build. The triangle and call counts below are medians per frame for the indicated stretch of the warm route.

| Measure | Procedural giraffe | Authored giraffe |
|---|---:|---:|
| Offline HTML | 13,264,543 B | 13,448,658 B |
| Menu ready | 1,957 ms | 2,115 ms |
| Open Suncrest | 3,038 ms | 3,048 ms |
| Warm heap and backing stores | 25.3 / 226.8 MiB | 25.6 / 227.5 MiB |
| Warm lap range | 101.8–107.6 s | 99.0–106.5 s |
| Overview triangles per frame | 392,175 | 392,175 |
| Savanna close view, median time per frame by run | 331.5 / 332.3 ms | 390.9 / 368.5 ms |
| Savanna triangles and calls per frame | 324,024 / 101 | 374,752 / 107 |
| Wildlife triangles and calls per frame | 410,342 / 137 | 483,454 / 145 |

The savanna close view cost **14.4% more time** on this software renderer. The same herd added 50,728 triangles and six calls per frame there. The overview used the same amount of geometry and the direction of the time difference across the entire lap changed between rounds. In the wildlife view, the cost of repainting the ground during a drag dominated the animal comparison. Keep the current near model and the procedural drawing used at a distance. Measure this pair on the target GPU before commissioning a second animal.

The [first-cycle giraffe](VISUAL-DEVELOPMENT.md#model-cost) carried its own coat. The current 11,692-triangle GLB shares the herd’s painting. It contains one skin and no embedded image. Its 444,364 bytes compress to 138,027 bytes and occupy 184,036 base64 bytes in HTML, down from 400,248. The complete file difference including registration is 184,115 bytes. Both builds include the 9,888-triangle café, which contributes 163,280 encoded bytes.

### Filtering control

In a separate pair of Suncrest high pilot builds, changing only the material array’s anisotropy from 1 to 4 produced identical per-frame draw counts. The cold lap took 106.4 and 107.8 seconds respectively. The warm lap took 101.9 and 104.2 seconds. One run per setting cannot establish a 2% cost. I kept the 4× cap for sharper oblique views. These pilot results are separate from the final comparison.

After tracing the warm lap, I held the reviewed game at tick 104. I replayed the same main-scene geometry and terrain batches at 1× and 4×, in a balanced order. Each measurement took the median of eight draws per setting after warm-up. The menu, game clock and camera stayed fixed. Terrain replays drew the original batches without copying them back to the final sheet. Main-scene replays used the existing sheet and shadow textures.

| Frozen view and pass | 1×, ms | 4×, ms | Change |
|---|---:|---:|---:|
| Overview, main scene | 687.05 | 692.75 | +0.8% |
| Overview, terrain | 1619.30 | 1660.55 | +2.5% |
| Zebra close-up, main scene | 276.85 | 269.90 | −2.5% |
| Zebra close-up, terrain | 912.65 | 969.75 | +6.3% |

At 4×, a second comparison turned only the fine sample off and on for the close-up terrain. The medians were 884.45 and 881.40 ms. All five pairs had overlapping ranges. The close terrain cost of filtering warrants a hardware check. The study provides little evidence for removing the fine layer.

## Measurement method

Chromium 156.0.8078.79 reported ANGLE with Vulkan SwiftShader. The hardware probe could not find a physical WebGL2 device. These numbers measure the cost of drawing in a cloud instance with a quota of four CPUs. They include a blocking pixel read and exclude time waiting for animation frames or advancing the simulation. They cannot predict live frame rate on a gaming computer.

- Use the same current benchmark on the three offline HTML files. A high lap holds the first quality step throughout, including warm-up. The earlier script released this lock when reading back the quality. The light route uses the software renderer’s first automatic step with scenery reuse enabled. Across the compared runs, high used a 62-pixel threshold for simpler models, light used 140 pixels and disabled shadows. The test records the actual step and checks buffer dimensions.
- Start in Suncrest Zoo (seed 3612) or load Atlas Gardens (7169). Use a 1152 × 720 viewport. High renders at that size with shadows. Light uses 864 × 540 for the park and brings the wildlife camera up to display resolution. The simulated frame interval is 50 ms. Advance the simulation on alternate unpaused frames, ending the cold and warm laps at ticks 52 and 104.
- Each lap requests 128 frames. It spends 20 in overview, 12 each on approach, close view, pan, turn and zoom out, 14 in the wildlife camera including eight drag frames, 24 paused after leaving the camera and 10 returning to the opening. Pausing for 24 frames only covers 1.2 seconds of game time. It can still draw while feedback fades, so this segment does not measure long-term idle power. Track each draw, its triangle count, shadow and ground work and any skipped frames.
- Reverse the order of the old builds in the second round. Report the median of the recorded lap values and keep the range. A two-run median is their midpoint. Check the frame list, tick, seed, chosen animal, focus, rendering device and quality before comparing. Host scheduling, shader compilation and cache state introduce noise. Treat small differences cautiously.
- Measure readiness from navigation to the game’s ready signal, and park opening from the first menu click to the status bar. Sample the V8 heap and backing stores after a forced collection **outside** the lap timer. Buffers include typed arrays. Neither figure measures total GPU memory.

## Reproduction

Start at the project root in a checkout that includes both earlier merges. Use the dependencies in the [README](../README.md) and a fresh output folder. These examples use Bash on Linux, Node 24 and a local Chromium installation. Adjust the Chromium path to suit the machine. The builds share installed dependencies. Run the current review tools against all of them.

```sh
export CHROMIUM_PATH=/usr/bin/chromium
mkdir -p .shots/wave2
for revision in 0c182eb 52b3d17
do
  out="$PWD/.shots/wave2/$revision"
  mkdir -p "$out"
  git archive "$revision" src tools package.json tsconfig.json | tar -x -C "$out"
  ln -s "$PWD/node_modules" "$out/node_modules"
  (cd "$out" && node tools/build.mjs)
done
npm run build
```

For the giraffe control, make a separate copy of the `52b3d17` sources and remove just the giraffe import and the `kind:'species', id:'giraffe'` entry in `src/render/load-models.ts` before building that copy. Expect one model. The global `ZOO_PROCEDURAL` switch would also remove the café and reader.

```sh
control="$PWD/.shots/wave2/control"
mkdir -p "$control"
git archive 52b3d17 src tools package.json tsconfig.json | tar -x -C "$control"
ln -s "$PWD/node_modules" "$control/node_modules"
sed -i "/^import giraffe /d; /kind:'species', id:'giraffe'/d" "$control/src/render/load-models.ts"
(cd "$control" && node tools/build.mjs)
```

The following example collects all four park and quality combinations in each JSON file. To schedule them separately, set `BENCH_PARKS` to `suncrest` or `atlas` and `BENCH_PINS` to `high` or `plain`. Use one folder per combination if splitting the route. Keep control files in a separate folder when they cover fewer parks or quality settings.

```sh
export BENCH_ROUTE=1 BENCH_LAPS=2 EXPECT_MODELS=2
dir=.shots/wave2/routes
mkdir -p "$dir"
run_route() {
  BENCH_JSON="$dir/route-$1.json" node tools/benchmark.mjs "$2"
}
previous=.shots/wave2/0c182eb/dist/zoo-director.html
merged=.shots/wave2/52b3d17/dist/zoo-director.html
run_route previous1 "$previous"
run_route merged1 "$merged"
run_route reviewed1 dist/zoo-director.html
run_route reviewed2 dist/zoo-director.html
run_route merged2 "$merged"
run_route previous2 "$previous"
node tools/compare-runs.mjs "$dir"
```

To isolate the giraffe, reuse the function with a separate directory, one park and the same high quality for every visit.

```sh
(
  export BENCH_PARKS=suncrest BENCH_PINS=high
  dir=.shots/wave2/giraffe
  mkdir -p "$dir"
  EXPECT_MODELS=2 run_route merged1 "$merged"
  EXPECT_MODELS=1 run_route control1 "$control/dist/zoo-director.html"
  EXPECT_MODELS=1 run_route control2 "$control/dist/zoo-director.html"
  EXPECT_MODELS=2 run_route merged2 "$merged"
  node tools/compare-runs.mjs "$dir"
)
```

For a GPU comparison, repeat in a new directory with `BENCH_GPU=1` and `BENCH_PINS=high`. The command rejects a software fallback. Use a quiet machine and keep hardware and software reports separate. Verify the model count for every park and quality setting. To capture and pair the game views, use the PR 13 and reviewed files and the route results from the first directory.

```sh
views=$(seq -s, 1 42)
node tools/visual-review.mjs .shots/wave2/before "$merged" "$views"
node tools/visual-review.mjs .shots/wave2/after dist/zoo-director.html "$views"
node tools/visual-gallery.mjs .shots/wave2/before .shots/wave2/after \
  .shots/wave2/compare.html "$dir/comparison.json"
```

For 41 and 42, the script waits for the normal loading signal, opens Meet the animals and steps two 16 ms frames. The first builds the stage and the second draws it. The capture alone uses Three’s synchronous shader compilation to keep different compilation times from advancing the pose. The game and benchmarks use normal compilation. The other scenes use the game camera and a fixed count of rendered frames. The phone captures are browser emulation. A physical phone and a hardware GPU still need a run.

Open `compare.html` offline. Select a scene, press **2** for the divider and use **1** and **3** to compare complete frames. The originals are PNGs. The portable viewer uses WebP copies and checks the PNG hashes and the HTML fingerprints of the supplied route summaries.

## Verification and open questions

| Check | Result |
|---|---|
| Type checking and simulation | `npm run check` and `BALANCE=1 CURVES=1 HERDS=1 npm test` passed. All 865 tests ran, with no failures or skips. The source of the simulation, content, save format and package lock stayed unchanged. |
| Browser play | The seven playtest groups passed. They cover load and save, naming, camera controls, adoption, planting, Undo, flight, ocean and fossil tours, weather and tank views. The entrance and catalogue checks passed with keyboard and touch. |
| Assets | The standalone GLB and JSON glTF paths, damaged mesh and missing decompressor tests all passed. Regenerating 252 animal, 100 building and 14 barrier portraits reproduced the shipped sheets and keys. All 13 scenario and eight free map pictures decoded. |
| Playable parks | Rebuilding the five saves reproduced the same files. In separate offline profiles the file picker opened each park at its intended tick. The Named tab found the chosen animals, and the wildlife camera drew a subject in each park without a WebGL error. |
| Captures | 42 matched pairs rendered without WebGL errors. The viewer decoded every pair and passed keyboard, divider, timing and layout checks at eight sizes. The camera and park values are recorded separately from the PNG hashes. |

The browser checks used Playwright with Chromium offline. They fulfilled the initial page request from the exact bytes of the standalone HTML and rejected external requests. The managed browser blocked direct `file://` navigation. Opening the download by double-click on an unmanaged machine, physical touch input and sustained frame pacing on an accelerated GPU remain untested.

The seven film sequences advance the actual simulation at ten ticks per second of playback. They contain 705 distinct source frames in 23.5 seconds, with no interpolated frames from an external video tool. The recording used the same game scripts as the final build. The last change narrowed the live landscape menu. A decode check verified all seven chapter boundaries. FFmpeg found no black interval of at least 50 ms and no frozen interval of at least 350 ms.

Repeating the first 40 shots across the last menu-only change gave 29 identical files. The remaining 11 showed small raster differences. The largest channel difference was eight out of 255 along a wildlife title plate. The first live entrance test varied with shader compilation speed. After fixing the capture clock, both builds reproduced both poses exactly under the same load. A separate run on an otherwise idle machine varied by up to four levels at a button edge. Use the manifests to validate a capture set and compare the scene and camera before treating a new PNG hash as a regression.

Keep these limits in mind when choosing the next work. The shoulders of the sleeping cats and the red panda’s large brush still have angular outlines at very close range. The silverback’s fingers and other animals beside the subject can look faceted. The five camera stops show selected species and actions. They do not cover the whole roster in motion. The existing procedural distance models, two authored assets and offline distribution are intact.

The next useful hardware test is a matched high-quality run with and without the giraffe in Suncrest and a long Atlas session with the governor free to respond. Look at the cost of turning, the first second after release, p90 frame time and sustained memory use. Test the live entrance on a small physical phone. A second authored animal and the visitor journals are separate future work.
