# Busy parks in 3D

## On a Mac

Open the downloaded `zoo-director.html` in Chrome or Safari with WebGL 2 available. Keep **Options → Settings → Picture quality** on **Auto**. On the title screen the same control is under **Options**. Choose **Crowds** to try the lighter view in a smaller park. **Fast** and **Best** use the standard renderer.

In Auto the 3D park view switches at 4,500 guests. It can switch earlier on a software graphics adapter with at least 250 groups. Once active, it stays on down to 3,500 guests so the view stays steady as families come and go. You can still select an animal, place buildings, follow a family, rotate the park or show an overlay. A close-up, first-person visit or postcard can cost more because it uses the detailed renderer.

Play at normal speed for a few seconds, then open **Options → Settings**. Look for the view name and the recent frames per second (FPS) below the quality buttons. This reading uses running time in the park. Pausing, leaving the tab or opening a full-screen plan suspends the sample. A recent result remains visible while you check it. A long first load, a fast zoom out and a turn into an unseen part of the zoo can still cause a hitch.

**Space** pauses or resumes. **Shift + P** opens Park office. **Shift + G** opens the guest tools. **Shift + U** opens the optional Live map. Press **Esc** to return to the park. Keep **Start on live map** unchecked in the load screen to open in 3D. Save a portable copy with **Options → Save → Download zoo** before changing browser or moving the HTML file. Browser save slots can be local to one file location.

## The crowd and staff

- The guest total counts everyone in the park. At high demand the existing simulation uses a representative family for several similar parties. A group shares an itinerary, needs and reactions. Admissions, guest reports and spending account for the people it represents. You can select the group you see.
- **Park office → Grow gradually** raises the admission limit when the park is ready. Check the reasons if growth pauses. The target leaves room for whole families and attendance can dip when groups leave together.
- **Care rounds** shows hungry animals and cleaning needs. Slow swimmers allow for travel to a meal on shore. A hungry fish can cross a future feeding lane while its neighbour is still swimming to the start. Once that neighbour starts its pass, other swimmers yield.
- Maintenance workers can empty busy cans early and repair vulnerable fences before they fail. Park office separates preventive work from repairs needing attention. **Plan trash cans** suggests extra sites. Review each site before buying.
- A **Valley market square** offers seats, water and toilets together. Try a **Cloud forest walk** on a quieter path and a **Lagoon courtyard** near a wetland or aquarium. See [Andes & Pacific](Andes.md) for the plants and guest activities.

## What changes on screen

The orthographic park still draws three-dimensional geometry, including heights, occlusion, moving animals and water. The lighter view uses simpler materials, makes fewer individual draws and caps the resolution of the park separately from the interface. Text and controls stay at browser resolution. The toolbar drops its icon shadows and pauses the miniature cable car animation in this view. The real rides in the park keep moving. A reusable depth and colour image holds the scenery. Moving figures use that same depth, so animals can step behind fences. Panning reuses overlapping pixels. A zoom can reuse an enlarged view while the gesture is in progress, then rebuild at the final scale.

In Crowds mode seasonal foliage, snow cover and ground colours update together every two game days. Each plant keeps its usual delay. Minor changes to the strength of an intact fence can wait to be painted until the condition overlay is active. A visibly damaged panel and a repair still change the picture.

The build compiles the rasterizer in `assembly/` to WebAssembly. It embeds that program and the background worker code in the standalone game. No runtime download, server or shared memory is needed. The main thread can draw when workers are unavailable. If the rasterizer cannot start, the ordinary WebGL view remains available. A live building preview can use the WebGL overlay. The renderer does not change a save's admission settings or move the player to the Live map.

## Saving large parks during play

During play the game can pass an automatic save to a background worker at 200 guest groups, 200 animals or 4,000 props. It copies the state at a single simulation tick. The ordinary writer also handles manual saves, closing the page and switching parks. Those actions can cancel a pending capture so its results cannot replace a later save. Both paths use the same file format.

## Reproduce a play check

With Node.js 22 or later, run these commands from the repository root. The release replay generates 100, 500 and 1,000 guest examples and compares saved state on reloading. Use a new output directory.

```sh
npm ci
npm run check
npm test
npm run build
node tools/run.mjs tools/release-replay.ts bench-parks
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium webkit
node tools/attendance-check.mjs dist/zoo-director.html bench-parks attendance.json
```

To test a mature park, put a copy of its portable save in `bench-parks/busy.zoo.txt`. The study advances an independent copy by 180 game days, tracks feeding and health each tick and checks the final save through a reload. It leaves the starting file alone. Choose a fresh report name for each run.

```sh
node tools/run.mjs tools/park-study.ts bench-parks/busy.zoo.txt care.json 180
CHECK_INTERRUPTION=1 node tools/autosave-check.mjs dist/zoo-director.html bench-parks/busy.zoo.txt
for camera in still pan zoom
do
  DPR=2 MOTION=1 FRAMES=300 RUN_IN=26 CAMERA=$camera \
    node tools/attendance-check.mjs dist/zoo-director.html bench-parks "$camera.json" busy
done
```

Run one browser benchmark at a time on an otherwise idle machine. The default browser test uses Chromium software graphics at 1280 × 720. Set `BENCH_GPU=1` for an accelerated Chromium adapter or `WEBKIT=1 FILE_URL=1` to load the standalone file in Playwright WebKit. Set `CHROMIUM_PATH` to use a particular Chromium executable. The report records the actual adapter, build and save digests, start and end attendance, simulation ticks per second and frame intervals. The normal clock aims for ten simulation ticks each second. Time spent waiting for a new park picture counts toward the next frame. A display callback with no new picture does not count as a frame.

Keep the save, browser, camera, display density, motion setting and warm-up identical for comparisons. For a first-play sample omit `RUN_IN`. For a fixed camera elsewhere in the park add `SPOT=x,y,span`. A software renderer on Linux cannot predict an individual Mac's frame rate.
