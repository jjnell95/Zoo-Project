# Zoo Director

Design an isometric zoo in your browser. Choose your animals, draw enclosures and bring in family groups. Watch a cub follow its mother or a tiger leap onto a cave. Test an exhibit before you build it, then open the gates with your own budget and goals.

![Capybaras swim past the lilies and wooded banks of Iris Bend](docs/iris-bend.webp)

## Play

Open `dist/zoo-director.html` in a modern browser with WebGL 2 enabled. The built game is a single file and works offline. If you are starting from source, use Node.js 22 or newer and run the following commands in the project folder.

```sh
npm ci
npm run build
```

| Start here | What you get |
|---|---|
| **Custom zoo** | Start on a blank plot or shape a landscape. Plan your collection, design habitats in 3D, then add paths, shops and transport. **My designs** holds maps and opening parks. |
| **Creative zoo** | Suncrest Zoo, a 96 × 96 tropical park with 39 animals, six habitats, a working dolphin show, staff and guests. All species are unlocked and spending is unlimited. |
| **Whale Coast** | Meet a southern right whale and her calf at the pier, visit the tiger cub and walk below two shark lagoons. Choose **Zoo tours → Play Coast Patrol** for a challenge. |
| **Emerald Isles** | Start at the dolphin lagoon, then find the quokkas, cross two walk-through aviaries and ride the manta gliders. Try **Zoo tours → Play Quokka Quest**. |
| **Zoo tours → Mythic Isles** | Take the red bridges to Starfall Keep. Meet eight mythical creatures, including an ember dragon, a hydra and a kraken. |
| **Zoo tours → Thunder Basin** | Walk above six dinosaur habitats. Adopt a third Dreadnoughtus in **Titan Walk**. |
| **Zoo tours → Giant River** | Visit the forest elephants and cross three glass galleries, from the catfish pool to the oarfish trench. |
| **Zoo tours → Blossom Valley** | Follow cherry-lined paths to the crane duet and koi gallery. Plant a garden and help guests finish their trail passports. |
| **Zoo tours → Aurora Sound** | Press **Shift + I** to walk under a bowhead and her calf. Follow the boardwalk to Irish elk and Elasmotherium. |
| **Zoo tours → Canyon Creek** | Follow the paw prints across two bridges to meet bobcats, black-tailed jackrabbits, ringtails and Gambel’s quail. Join a talk or collect four field stars. |
| **Zoo tours → Coast Redwood Lodge** | Follow the creek from the bear glade to Elk Meadow. Watch guests dine on the terrace or reuse the planting, palette and blueprint. |
| **Zoo tours → Wild Encounters** | Meet six new species. Walk among resident birds and join supervised giraffe feeding. |
| **Zoo tours → Andean Gardens** | Walk the lagoon and mountain trails, visit a tide lab or host a Garden Festival for 850 guests. |
| **Zoo tours → Southern Skies** | Meet five Patagonian species, watch three feeding talks or play the four stages of Ranger Days. |
| **Zoo tours → Lantern Bay Zoo** | Take a glass tunnel through each reef, ride Balloon safari and visit red pandas, giant otters and beavers. |
| **Zoo tours → Tidewater Gardens** | Take the Reef Trail through adjoining tanks, watch a dolphin show and meet 80 animals in 20 exhibits. |
| **Zoo tours → Millpond Gardens** | Walk between 16 ponds with shared walls. Watch cygnets ride a swan and mergansers dive, or copy a planted wetland for your park. |
| **Zoo tours → Wildwood Reserve** | Shape a blank landscape along the river, edit a staffed park before opening, or visit 49 animals in 15 exhibits. |
| **Zoo tours → Redwood Bay** | Design a park among redwoods and granite peaks or edit 30 staffed exhibits, including the walrus beach, reef and rhino glades. |
| **Zoo tours → Willow Bend Zoo** | Cross the lake on a boardwalk, then follow four waterfalls up the hill. Meet 130 animals in 19 exhibits, with siamangs on ropes, macaques in a hot spring, giant otters, pelicans and leafy seadragons. Stop at one of seven feeding talks. |
| **Zoo tours → Fossil Coast** | Follow 83 animals through 32 habitats from the glacier to the tide pools, then meet the baboons, boobies and elephant seals on the south walk. Catch a beluga show or one of six guided feedings. |
| **Zoo tours → Wild Shores** | Follow 79 animals through 36 habitats, from mountain goats and wolverines to giant cuttlefish and blue whales. Catch a dolphin show or stop at one of six guided feedings. |
| **Zoo tours → Canopy Bird Park** | Follow 31 birds in 14 habitats, cross the lagoon or catch a feeding talk at Owl Ridge. |
| **Zoo tours → Lakeside Wildlife Park** | Walk the Treetop Walk under swinging siamangs, explore Kingfisher Island, watch 142 animals in 57 exhibits, catch a harbor seal show or follow one of four feeding talks. |
| **Zoo tours → Atlas Gardens** | Visit 383 animals across 152 species, ride the railway and walk the fossil trail. A faster device helps with this park. |
| **Zoo tours → The Hidden Glen** | Choose an optional folklore valley with eight residents across four exhibits. |
| **Freeform** | Eight maps and a choice of **Empty plot**, **Plaza** or **Animals**. Set the size, budget, research and map seed. Choose **More options → Map size** for maps up to 256 × 256. |
| **Tutorial** | A guided first exhibit, from drawing the fence to hiring a zookeeper. |
| **Scenarios** | Thirteen parks with goals, including rescue, conservation, marine and prehistoric challenges. |

The 24 tours cover all 451 catalog entries. Each tour opens a fresh, playable copy with unlimited funds. The four cryptids in The Hidden Glen and eight mythical creatures in Mythic Isles earn no conservation credit. Use **Load game** to start any tour paused. Press **Space** to play. In the illustrated field guide, select an animal on any tour map to jump to its habitat plan and care notes.

## Wildlife and gardens

[The four new tours](docs/GIANTS.md) include 28 editable habitat plans. Open **Zoo tours → Must-see animals** to collect 56 field stars. From **Paths → Path gardens**, plant a short walk or every connected path, with a map and price preview before purchase.

[Aurora Sound](docs/AURORA.md) adds four aquarium depth settings, an underwater tracking camera, lit boardwalk rails and three new field stars.

[Canyon Creek](docs/CANYON.md) adds four desert habitat plans. You can keep the quail and jackrabbits together. The two predators each need a separate home.

For a specific animal, open **Zoo tours → Must-see animals**. Choose a portrait to start a fresh visit with the camera on that animal and its field notes open. Stars beside the portraits show which behaviors you have watched.

Choose **Whale Coast** or **Emerald Isles** on the title screen to open a staffed park. Select the gold binoculars or press **Shift + V** to visit the must-see animals. Choose **Whales** or **Predators** in a park that has them. The camera follows real animals in your zoo. Press **T** for an automatic tour, **F** for field notes and **P** for a postcard. Try **Breach the surface → Invite** with a southern right whale or **Stalk through cover → Invite** with a Sumatran tiger.

![The shark tunnel, lighthouse and whale lagoon at Whale Coast](docs/whale-coast.webp)

The [island field guide](docs/ISLANDS.md) covers all 21 new animals, guest sightings, planting mixes, aquarium lighting and both four-stage challenges. In **Field notes**, choose any portrait to jump to an animal. Try **Invite** and watch its signature behavior to collect a star. Find nine on Whale Coast and twelve on Emerald Isles. The stars stay in this browser across parks. Each star adds an optional **Field stamp** to that animal’s postcards.

Start with [Coast Redwood Lodge](docs/Reserve-landscape.md) to try mixed planting, district materials and the Waterside terrace. Open **Wild Encounters** to see the [six new animals](docs/Reserve-wildlife.md), the [walk-through aviary and giraffe feeding deck](docs/Reserve-encounters.md). In the catalog, combine search with filters, compare up to four species and open a result with Enter. Use the care report to check a worker’s route before adding another gate.

For the reserve build, see the [build and verification guide](docs/Reserve-build.md).

## Andean Gardens and Garden Festival

![Garden paths along the Andean Gardens coast](src/ui/art/andean-gardens.webp)

Choose **Zoo tours → Andean Gardens → Visit zoo** to meet Chilean flamingos, southern viscachas, huemuls, kodkods, Darwin’s foxes and South American sea lions. Follow both signed trails and catch a feeding. Select **Play Garden Festival** for four goals in the same park.

Bring these [habitats, facilities and plants](docs/Andes.md) into an existing zoo. Under **Buildings → Places**, rotate a Valley market square to meet a busy crossing, fit a Cloud forest walk between two paths or connect a Lagoon courtyard to your shore.

## Southern Skies and Ranger Days

![Guests cross the river between the Junior ranger club and the Steppe kitchen in Southern Skies](docs/southern-skies.webp)

In **Zoo tours → Southern Skies**, choose **Visit zoo** to explore eight habitats with 29 animals. **Play Ranger Days** opens the same staffed park as a challenge with unlimited funds and no deadline. Keep every occupied exhibit at 94% suitability for a month, help guests collect 100 junior ranger pins, welcome 850 guests at once and keep guest happiness at 80 for a month. Use **Park office → Try 1,000 → Update target** to give the crowd room to grow.

Bring the same activities to an existing zoo using **Buildings**.

- Select the **Junior ranger club → Play ranger quiz** to identify three animals by silhouette. Visiting families earn pins after seeing three different species.
- Select the **Wildlife studio → Open gallery** to see the last six different animals guests chose for their prints. Save a favorite picture as a PNG.
- Research **Better food** to unlock the **Steppe kitchen**, which serves up to 20 groups at a time. Families can eat empanadas, get a drink and refill water bottles. They leave dishes at their table, so the meal produces no takeout litter.

The awards shelf in **Zoo status** now includes **Southern Crossing** for exhibiting all five Patagonian species, **Field Day** for 100 pins and **High Season** for hosting 10,000 guests together with at least 80% guest happiness.

## Lantern Bay Zoo

Choose **Zoo tours → Lantern Bay Zoo → Visit zoo** to play the park with unlimited funds. Choose **Edit this zoo** to change the exhibits, staff or goals first.

- Follow **Lantern Reef** through Emperor Passage and Firefish Cove. The two saltwater communities include emperor angelfish, powder blue tangs, foxface rabbitfish, firefish, six-line wrasse and Banggai cardinalfish. Unlock all six through **Coral reef** research.
- Cross the brook to **Little Paws** for two feeding talks. In **Habitats → Nature plans**, look under **Wetlands** for Otter Creek and Willow Island, and **Deciduous** for Bamboo Ridge.
- Place **Balloon safari**, **Track lab**, **Panda buns** and **Firefly glade** along paths in your own park. The ride needs **Rides and decorations** research. Try the lab near the exit from a land exhibit.

## Living habitats

- **Expand a zoo.** Under **Options → Expand zoo**, pick a size and surrounding landscape. **Open larger zoo** starts a paused copy with the original animals, guests, staff and accounts. Save the copy under a new name. Undo history starts fresh.
- **Fit exhibits together.** Press **Shift + B** to draw over spare ground and try **What fits?** Press **Shift + Y** for **Exhibit walk** to plan up to ten habitats along a path. Shared walls save space. Check the gates and room for each family before building.
- **Make a natural shoreline.** Try **Shape water** in the habitat designer. Adjust the bank and depth to leave shallow feeding shelves beside a deeper swimming channel. Select a built exhibit and use **Plant exhibit → Edit existing** to change the growth form, size or angle of one plant or a patch. **Furnish exhibit** lets you change shelters and enrichment.
- **Bring guests underwater.** Select a tank and choose **Aquarium passage**. Connect both ends to paths or compatible passages through adjoining tanks. Use **Walk through** to see the view from inside.
- **Stage a marine show.** Place a **Show stadium** within eight tiles of a tank with eligible animals. Select **Create show**, pick the cast and arrange up to six acts. **Rehearse** runs with the zoo clock stopped. Choose **Save show** and check the schedule against feeding talks.
- **Watch the daily work.** Trays empty as the animals eat, and food floats in the tanks. Zookeepers wheel a barrow from heap to heap to clear droppings. A neglected fence loses boards and sags until a maintenance worker mends it, and a worn tank wall leaks. Select an exhibit to see what is left to clear or repair and who is on it.
- **See what needs you.** The badge by the map counts what is wrong right now, such as **3 urgent, 7 soon**. Click it for the list: escaped animals, sick or hungry ones, dirty water, fences that fell or could give way, fences the animals can jump, climb or push through, and facilities no guest can reach. Each line says who is coming or what to do, and it goes away once the problem is solved. Press **Shift + N** to go from one to the next, worst first. In **Messages**, choose **Problems** or **Good news** to see only those.
- **Handle a breakout.** When a dangerous animal gets out, a red banner stays at the top of the park until it is home. It names the animal, counts any others, points the way and says who is coming. **Show me** goes there and **Follow** stays with it. If nobody can catch it, the banner offers **Hire a veterinarian**. If it has nowhere to go, it offers **Build an exhibit**. The banner turns amber once the animal is asleep or on its way home, and green for the **All clear**.
- **Big zoos get a longer day.** Guests plan their visit by how far the exhibits are from the gate as well as how many there are. Where most exhibits are a long walk away, groups stay longer and see more of them. A compact zoo is unchanged.
- **Animals come to the food in time.** A slow animal a long way from its tray sets out early enough to arrive before it is hungry, and runs the last stretch if it has to.
- **Plan care rounds.** Press **Shift + E** and choose **Care rounds** to find sick animals, empty feeding spots, dirty exhibits and groups that need more room. **Local assignments** suggests nearby zookeepers and marine biologists. It also flags carers assigned only to empty exhibits. Select a name to review those assignments. Uncheck every exhibit to let the worker roam. Pick which changes to apply. **Undo last batch** works during the same session while those assignments are unchanged.
- **Manage your animals.** Press **Shift + A** and choose **Manage animals**, or select an exhibit and choose **Manage these animals**. Filter by need, species or exhibit, sort by age, health or happiness and tick as many as you like. Move them together after comparing space, neighbors and fences in each exhibit. Pause or resume breeding, or see the total fee before you send a group to other zoos.
- **Set herd sizes.** Under **Manage animals → Herd sizes**, choose how many of each species an exhibit should hold. The herd stops breeding before it grows past that. A herd with no room for a full litter waits until late in life, then has one and may go over its size for a while. **Suggest sizes for all** fills in every herd that has no size, once you have read what it would do. Extras stay until you choose who goes. Switch a herd to **Send** and its grown extras leave at the end of each month, except animals you named, adopted or paired. If a fence comes down or staff bring in others of that species, the herd goes back to asking you. The monthly message reports extras and herds with no male, no female or only aging animals, and opens this page.
- **Look and come back.** Click an animal, exhibit or facility in **Care rounds**, **Manage animals** or **Guest management** and the camera goes there. A **Back to** button by the news line opens the sheet again with the same filters, search, ticks and place in the list. Close **Feeding spot** or **Resize** and the sheet returns by itself. The button goes away when you pick up a tool or open another sheet.
- **Find the exhibits that need work.** Press **Shift + E** and choose **Needs work**, **No guests last month** or **Costs more than donations**. **Lowest first** turns any order around. Each row names the next thing to do and shows last month's donations less running cost. Wages, tickets and rating are not in that figure, so a popular exhibit can be worth more than it says.
- **Manage a busy park.** Press **Shift + G** and choose **Manage guests**. Use **Service map** to find long walks to food and restrooms. Open **Trails** to design a signed walk, **Events** to resolve overlaps or **Gate & tickets** to limit arrivals. There, **Crowd size** lets up to 800 groups walk the paths at once instead of 170.

## Build across ten biomes

In **Custom zoo → Landscape**, choose **Taiga**, **Rainforest**, **Deciduous**, **Desert**, **Redwoods**, **Sierra**, **Wetlands**, **Coast**, **Patagonia** or **Andes & Pacific** to set the soil and planting. **Climate** controls the weather. Choose **Mix all 10** to give each biome a stretch of land. Under **Draw**, use **Paint biome** to shape each district. **Restore biome** removes the local setting without erasing a pond, hill or path.

Select **Build first → Habitats → Nature plans** to compare 72 editable starting points. Choose **Whales**, **Predators**, **Islands** or a biome, pick an animal, turn the 3D model and compare daylight with evening. **Back to draft** leaves your work untouched. **Edit this plan** opens the family, footprint, fence sections, terrain, furnishings and paths for editing. The undo arrow beside the name restores the previous draft.

| Try this | What to watch in **Test habitat** |
|---|---|
| **Redwoods → Raccoon** | Frame a creek with old logs and ferns. Leave one bank open for a raccoon to search the shallows with its paws. |
| **Sierra → California condor** | Leave a clearing above the scree and invite a condor to fly. Watch it bank over the ridge. |
| **Taiga → Moose** | Leave one shore of Mosswater Pool clear. Invite a moose to browse the bogbean growing on the water. |
| **Rainforest → Binturong** | Keep a diagonal open between the tower and a tree. Watch the animal pull itself onto the rope and balance with its tail. |
| **Deciduous → Scottish wildcat** | Frame the cave at Bluebell Brae with low ground cover. Watch the mother and kitten or invite the adult onto the roof. |
| **Desert → African crested porcupine** | Leave room for a sandy clearing at Acacia Kopje. Watch the adults dig, then compare their quills with the Cape and African brush-tailed porcupines. |

![A Scottish wildcat watches from the roof of its stone den](docs/bluebell-brae.webp)

Start with the [editable landscape](docs/Wildwood-Reserve.zoodesign.json) through **Custom zoo → My designs → Import design** or the [staffed park](docs/Wildwood-Reserve.zoo.txt) through **Load game → Open zoo file**. The [individual blueprints](docs/wildwood) work through **C → Open a code → Choose a file**. For a fully editable version, open the same plan inside **Habitats**.

The Patagonia plans include guanacos, Patagonian maras, lesser rheas, southern pudus and culpeos. Try a mixed herd of the first three on the steppe. When the rheas have eggs, select the father and choose **Show nest**. Give pudus their own woodland cover and keep the foxes separate. Paint Patagonian steppe and lenga woodland, then add lenga trees, calafate and coirón grass.

## Build mountains, beaches and reefs

- Sketch a range in **Custom zoo → Draw** with **Mountain**, **Foothills** and **Mesa**. In a habitat, use **Terrain → Shape hills** to draw individual peaks. In a running park, choose **Height → Build mountains**. Use **Keep soil** to raise the ground with its existing colors.
- In **Habitats**, choose the walrus and select **Beach and saltwater pool**. Keep a dry resting shelf beside a clear saltwater channel. Use **Test habitat** to watch animals come ashore and return to the pool. **Deep aquarium tank** is another option.
- For a saltwater tank, use **Terrain → Build reef**. Leave a channel between clusters of coral. For freshwater, try **Plant tank** with an axolotl. Use **Arrange in 3D** for individual placements.
- Choose **Invite a diver** when testing a suitable tank. In a running park, hire a **Marine biologist** and select **Send diver** at the tank. Use **Watch diver** to follow the swim. Biologists work from the rim when diving would be unsafe.
- Hire a **Paleontologist** to prepare fossils and observe prehistoric animals. Keep a clear view from the path and check the exhibit for field notes.

## Draw a river and shape the banks

Choose **Custom zoo → Landscape** and try **Highlands**. Move **Water** and **Hills** until you like the valley. Under **Shore planting**, use **Low plants** for open views across a pond, **Wooded** for groves and ground cover, or **Off** for the original ground and tree cover. The setting applies to the whole map.

In **Draw**, trace an inlet with **Pond** or add a saltwater cove with **Sea**. Reeds, lilies, tidal plants and rocks follow the waterline. Open a gap for a viewing area with **Clear land** or **Beach**. The undo and redo arrows work on the drawing and the planting choice.

![Wooded banks along the curved creek in Alder Bend](docs/alder-bend.jpg)

To build at the bend in the picture, choose **Load game → Open zoo file** and open the [Alder Bend building plan](docs/Alder-Bend.zoo.txt). The camera starts at the water with the clock stopped and no exhibits or animals.

To shape the valley first, open the [Alder Bend map](docs/Alder-Bend.zoodesign.json) in **Custom zoo → My designs → Import design**. Change the climate, draw on the map or select **Build first** to begin at the entrance.

## Try Three Gardens

Download [Three Gardens](docs/Three-Gardens.zoo.txt) and select **Custom zoo → My designs → Import design**. The park opens for editing. To play, use **Load game → Open zoo file** and press **Space**. The camera starts at **Iris Bend**, home to six capybaras. Follow the path to the left for the tiger and cub at **Tiger Hollow** or to the right for the zebra and giraffe families at **Sunbird Square**. Follow the stream behind the exhibits to find wooded ridges and shallow pools. You can change the hills, transplant trees or draw a fourth district on the far bank.

![Three Gardens at golden hour, from the quiet forest path to the mosaic plaza](docs/three-gardens.jpg)

To build your own arrangement, start with **Custom zoo → Blank plot → Build first**. Press **C** or open **Buildings → Blueprints**. Find **Districts with matching paths** and pick a design. **Turn** or **Flip** it, then try **Test habitat → Feed group**. **Use this spot** pins the feeding place on your copy. Save it under a new name or build beside another district. The path ends line up when you place the designs side by side.

## Try Wildlife Gardens

Download [Wildlife Gardens](docs/Wildlife-Gardens.zoo.txt) and choose **Load game → Open zoo file**. Start at the waterhole in Acacia Plains. The park has 35 animals in eight exhibits and ten staff. Press **Space** to run the simulation.

To rebuild the park, choose **Custom zoo → My designs → Import design** and select the same file. This restores the opening plan for editing.

![Giraffes, eland and zebras share the waterhole at Acacia Plains](docs/acacia-plains.jpg)

## Build your own scenario

1. Choose **Custom zoo → Blank plot** for a flat site. For a different landscape, choose a climate, map size from 40 × 40 to 256 × 256, and a seed. In **Draw**, paint woods, water, hills, beaches, paths and boardwalks. You can undo changes before starting.
2. Select **Choose animals** or open the **Animals** tab. Inspect adults and young, listen to calls and add your favorites to the plan. Put the animal you want to house first at the top. **Build first** opens its habitat designer with construction free and the clock stopped.
3. In **Habitats**, use **My plan** to work through the list. Rotate or mirror any layout and save a blueprint to reuse it. Connect the viewing paths to the gate. Add a shop, plaza or transport line where it helps guests get around.
4. In **Open zoo**, write a brief and set the opening month, admission, research and cash. Choose up to six goals and an optional deadline. Try breeding a chosen species, keeping animals happy or building mixed exhibits.
5. **Keep building** to revise the layout, **Save plan** for later or **Open gates** to play. The opening budget starts when the gates open. Leave goals empty for free play.

### Fund each expansion

In **Goals**, enter an optional **Grant ($)** on any objective. Its first completion pays that amount once. With **Play in stages** on, move goals into order using the arrows. The game checks one stage each day, credits progress you have already made and keeps earlier stages complete. For example, award a grant for connecting two stations, then ask the player to spend it on a new exhibit. With stages off, reach all the goals together to win.

### Keep a copy

- **Save design** keeps the map, starting lines and rules on this device. **My designs → Export design** downloads the same information as a `.zoodesign.json` file.
- After **Build first**, choose **Open zoo → Save plan → Save to My designs** to keep a copy outside the six regular save slots. **Download zoo** saves a `.zoo.txt` file with the constructed park. **Custom zoo → My designs → Import design** accepts both file types. Use **Load game** to resume an in-progress save.
- In **My designs**, search by zoo name or expand **Recent autosaves**. Select **Edit** to change an opening park, **Download** for the opening layout as a file or **Play** to start on day one. In a running custom game, **Options → Edit opening park** returns to the original layout when you used Build first.
- To use the changes you made during play, choose **Options → Make a scenario** in a running Custom or Freeform zoo. Keep animals and staff independently. The animals you keep bring their names, coats and breeding choices, including exclusive pairs. A chase lure keeps the course you drew. The copy starts with fresh accounts and a new guest history. The original continues separately.

## Build your first habitat

For full control, open **Habitats** with **Shift + L**. Choose a species, shape and dimensions. **Browse** lists every animal you can adopt. Narrow it to **In zoo** or **Not in zoo** to add to a herd you have or find a species you lack. Each animal you already keep shows how many live here, and the choice is remembered for the next habitat. **Draw shape** lets you paint and erase tiles to fit a particular site. Keep the tiles connected along edges and use **Fill gaps** for any enclosed holes. Check the 3D preview, then choose **Use shape**. **Fit group** suggests a size. Pick a viewing fence, tune the landscape, preview the animals and add a walk with signs and lights. Give the exhibit a name. Choose **Place habitat**, build on clear land and click inside to adopt the group.

### Try an exhibit before you build

- **Animals** lets you combine up to three compatible species. Select **Edit group** to choose how many adult males, adult females and young to bring in. Review the suitability forecast for every species. If you shrink the fence after choosing the group, check **Room** before you adopt. The empty exhibit remembers the whole group, including young animals and companions.
- **Enclosure → Fence sections** lets you paint individual stretches. Try a rock bluff at the back and reinforced glass along the viewing path.
- **Terrain → Shape water** grows a lagoon, cove, winding river, oxbow, island or twin pools inside the enclosure. Click the model to position the water. Set the coverage, bank material and depth profile. Turn on the grid to see the shallows, swimming lanes and deep water. In a built habitat, choose **Edit terrain → Shape water → Use shoreline**. You can keep painting before you choose **Apply terrain**.
- **Terrain → Paint terrain** sets the shoreline and ground cover. In **Shape hills**, drag to raise a ridge. The preview shows the peak and the animals’ preferred height. Water, foundations and fence edges stay level.
- In **Arrange in 3D**, move a shelter or click a rock again to turn it. Try **Plants → Common reed → Group of 3** in a capybara pond. Alternate large clumps with small ones and leave a dry landing. **Q** and **E** turn the view, **G** toggles the grid, and **Ctrl + Z** and **Ctrl + Y** undo and redo placements.
- **Enrichment** lets you choose toys and a feeding spot. Add a chase lure and set its course across clear land.
- **Test habitat** runs a separate simulation. Pick an animal, feed the group or invite the animal to an available activity. An animal can decline if hungry, tired or busy. Choose **Back to design** to make changes. The test leaves your park clock, funds and animals alone.

![A tiger stretches out on its rock cave during a habitat test](docs/rock-cave.jpg)

### Build a suggested habitat

1. Open **Adopt** and choose **Land**, **Ocean** or **Dinosaurs**. Filter by habitat or search for a name.
2. Pick a species and press **Build habitat**. **Box** saves on fencing, **Natural** leaves room for young animals, and **Reserve** gives you extra space. Turn the plan with **R** or try a new layout with **F**.
3. Click open land to build. On a touch screen, tap to preview and press **Build** to confirm. You can undo the entire habitat before adopting.
4. Click inside to adopt. Choose **Pair** or **Group** to move several animals in together. Check **Name on adoption** to name the whole group. Select any resident and choose **Name animal** to rename it later. Find it again in **Animals → Named**.
5. Run a path from the entrance along the fence. Draw it with **Line**, **Brush** or **Plaza**. Any part that guests could not reach from the front gate shows in striped orange. Hire a zookeeper for land animals. The planner can add a water filter for a new tank or reuse one within 12 tiles. Hire a marine biologist for each tank or let one cover several tanks.

**Check animal care.** Select an occupied habitat and open **Exhibit** to see the meals left, how clean it is and who is coming to help. Zookeepers deliver food and shovel droppings. Marine biologists feed tank animals, clean tanks and tend the water. They can work from the rim when a tank needs urgent care. Open **Staff** to assign someone to that habitat. Staff with no assignments can help anywhere in the zoo. Keep the service gate or ladder clear to make the trip shorter.

For a custom enclosure, drag fences or aquarium glass under **Build**. Paint terrain, raise hills, **Smooth** steep banks into gentle slopes, fill ponds and plant trees individually or with **Scatter** and **Mix**. To check the cost before changing the ground, choose **Plan first**, paint several materials and confirm the total. For a resident's needs, select the animal and open **Habitat**.

To place one tree or rock just so, keep **Single** and press **R** or **Turn** to turn it an eighth at a time. **Shift + R** turns it back. Choose **Small**, **Medium** or **Large**, or leave **Vary angle** and **Vary size** on for a natural look. Alt + click a plant to take up a single one with the same direction and size, even while you are planting a mix.

To design a planting brush, choose **Trees → any plant → Custom**. Pick up to six types or try one of 29 starter mixes from the **Mix library**. Choose the density, width and layout, then press **Use mix**. **Groves**, **Open country**, **Layered** and **Water's edge** arrange the plants in clumps, beds and clearings and keep the ground beside a path low. **Even** scatters them everywhere. One stroke plants about as much as the animals of that habitat like. Paint the same ground again to fill it in a little more, but go easy where animals like open country. Each stroke follows the waterline, shows the cost and can be undone in one step. Try willows, water lilies and reeds on the banks of a pond.

![The same savanna planted evenly on the left, and laid out as groves, watering holes and open grass on the right](docs/planting-layouts.webp)

Enter a name and choose **Save** to keep up to sixteen mixes in this browser. A saved zoo includes everything you planted. The brush library stays on this device. In scenarios the editor filters out types that still need research.

Choose from 256 land animals, 110 aquatic animals, 73 prehistoric or recently extinct animals and 12 creatures of folklore. The landscaping tools offer 82 ground materials, 22 barriers, 16 path surfaces and 367 scenery pieces.

## Link exhibits and try the walk

Open **Walks** to see all your signed trails on a map. Pick a numbered stop, or select **Start walk → Highlights** for a guided visit. Collect a stamp for each exhibit and use **Save passport** for a picture of your route. The browser remembers your stamps separately from the zoo save.

Choose **Plan a walk → Find new stops** to add up to three nearby exhibits you haven’t visited yet. You can also find an animal by name and select **+** beside its exhibit. Once you have two to ten stops, **Plan trail** takes the route into guest management.

For a quick route, select an exhibit and choose **Link exhibits → Link by boardwalk**. Check the suggested stops, then choose **Build & open trail**. Turn on **Upgrade existing paths** to replace the paving along the route with timber.

To bring guests inside a land habitat, choose **Canopy walk**. Preview the view between the lifts and use **Walks** to revisit it. If a path is blocking an expansion, **Grow exhibit → Shift path** shows where you can move it. See the [boardwalk and expansion guide](docs/BOARDWALKS.md) for the full steps.

In **Habitat designer → Paths**, choose **Front path** or **Two sides** and turn on **Follow fence** to wrap the path around curves and steps. For a habitat already in your zoo, select the exhibit and choose **Viewing path**.

1. Choose the sides guests can visit, or try **Best side**. Pick a surface, border and width. The map marks clear views with dots and skipped tiles with crosses. Mark land to keep it clear. Existing paths and their borders stay in place.
2. Select another exhibit on the map or choose **Add nearby**. Connect up to ten exhibits. Try **Return loop** for a separate way back to the first stop. Check the entrance connection, new paving and price. Only a boardwalk can cross water.
3. Choose **Walk as guest** to try the route before you spend anything. Drag to look around, use **W / S** or the slider to move along the path, and switch to **Child height** to check the view through a fence. The walk pauses at each stop. Use **Back** to return to the same plan.
4. **Build path** lays the new paving in one undoable step. **Build & plan trail** also opens **Guest management → Trails** with the exhibits in order. If everything is paved, choose **Plan trail**. Check access to food, drinks, restrooms and rest, then choose **Save trail** to invite guests. Guests can choose a nearby viewing spot to save a detour to the next stop.

## Fit more exhibits along a path

Open **Paths → Exhibit walk** or press **Shift + Y**. Add up to ten exhibits. Each can have its own species, family, plants, pool and furnishings. Use the pencil on a card to open its full habitat designer. A line of habitats can share a wall, even when the animals need different fences.

- For a **new path**, choose **Balance sides** to place habitats along both edges of one walk. Drag a numbered exhibit onto another in **Plan view** to swap them. Choose **Fit to space** to set a footprint, extra room and fixed sizes. **Choose site** checks the layout against the park.
- To build beside **existing paths**, choose **Follow paths**. Mark the area, including any bends or junctions, or use **Next path**. **Compact** saves land for later and **Fill area** grows exhibits into nearby corners. **Keep shapes** keeps all outlines intact. Hand-drawn details and arrangements keep their original shapes in every mode.
- To **choose a view**, select a group in the list, then click land along the path to pin the exhibit to that tile. Select the group again to unpin it. A pin sets a location. The enclosure can still grow around it.
- Before building, **compare costs**. Review the available and required tiles beside each group, predicted care and the price for the whole site. A solid planted retaining wall lets a tank and a land exhibit share an edge. **Share water filters** checks for running filters close enough to serve the new tanks. Clearing plants and rocks is optional.
- **Build here** leaves the existing paths and furniture in place. Review and adopt the groups together or leave the enclosures empty for now. **Save blueprint** includes the nearby paving shown in the model.

For one enclosure, press **Shift + B** to **Fill a gap**. Use **Zoo map** to find a site or draw a box over spare ground. **What fits?** compares animal groups for that outline. You can also select an existing exhibit and choose **Build next door**, **Resize exhibit** or **Resize exhibit → Divide**. Check both sides of a moved boundary before keeping the changes.

## Run a transport network

![A hand-built park with a gondola plaza, a monorail and a giraffe habitat](docs/build-park.jpg)

![Evening lights at a custom gondola stop with mosaic paths and shops](docs/transport.jpg)

1. Open **Transport** with **Shift + T**, or use the button under Paths or Buildings. Choose **Monorail** for a 16-seat train or **Gondola** for an eight-seat cabin. Pick a color, name the line and choose a roof and service frequency.
2. Click or tap two to ten stops at least four tiles apart along the route. A shuttle runs both ways. Add a third stop to enable **Loop route**. On a monorail, use the arrow between each pair of stops to bend the track left or right. The cost and timetable update with the length of the curve. Choose **Build line**. You can move, insert, rename and remove stops in **Edit line**.
3. Provide a path from the entrance to a stop. In map design, **Automatic paths** links the first stop of each line. In the park, **Connect station** suggests paving for a disconnected line. Put stations on neighboring tiles with a clear step between them for a transfer. Use **Change to** beside the stop to inspect the connecting line.
4. Open **Exhibits near stops** to find viewing paths. Try a **Test ride** in the plan, then **Ride along** when the zoo opens. Guests choose routes to their destinations, wait for space and ride the vehicles. The line shows how many are waiting, aboard and carried so far.
5. Build up to 12 lines. The cost of riding is included in admission. Allow for monthly service costs when choosing how often to run each line.

### Draw from above

While using Transport, press **M** or choose **Network map** for a north-up plan of your zoo. Zoom with the wheel, pinch or use **+** and **-**. Drag to pan. Place or move stations here, then choose **3D** to inspect the same draft at ground level. **Show entire zoo** fits the whole park on the map. **R** fits the selected route. Joined markers show transfers between open lines. After opening, watch the trains and cabins move on the map. Select a moving vehicle to check its line.

### Check a guest journey

Choose **Plan trip** on a line. Select the start and destination or tap a path, station, guest facility or exhibit in the park. The planner uses the guest routes, with dotted walks and colored rides. It includes typical waits at normal speed. Crowding can make a journey take longer.

Select any step to see it up close. Try **Reverse** for the return journey, or **Show trip** for the whole route. The network map opens for trips too large for the 3D view. A long walk or missing connection can help you decide where to add a path, station or transfer.

### Plan a stop around an animal

Open a line and choose the **paw** beside a station. Pick the species and sketch an enclosure, then give it a viewing path. Choose **Find sites** to see it in the park. Use the arrows to compare the actual walks from the station to a viewing spot. The search protects paths, water and existing buildings. **Allow clearing plants and rocks** adds sites in wooded areas and shows what each one clears.

Choose **Build habitat** and click inside to adopt the group. To build elsewhere, choose **Place by hand** and join the walk using **Paths → Connect**. Use the **grid** beside a station to design its plaza.

## Add a ready-made place

![Guests at the Savanna viewing bay beside a giraffe exhibit, with a feeding talk on the left](docs/viewing-bay.webp)

Open **Buildings → Places** for eight guest layouts. Start with a Valley market square, a Cloud forest walk or a Lagoon courtyard. The other five are a Savanna viewing bay, a Woodland picnic nook, a Wetland overlook, a Rainforest cafe courtyard and a Planted entrance garden. The preview shows every part and an arrow where a path should come in. It turns itself to meet your path, and a viewing place turns its open side to an exhibit. If a path is in the way, or there is no exhibit in view, it says so. Turn it with **R** or **Shift + R**, then click to build. One undo takes the whole place back. Afterwards it is ordinary path, plants and furniture, so change anything you like. Tired guests sit down on benches beside an exhibit before they go home, and some of those watching go over to a feeding talk next to it.

## Curve a fence around a pond

Open **Build → Fences** and pick a material. Choose **Curve** and drag from post to post. **My drag** follows your hand. Press **R** or tap **Left**, **Right** or **S** to try a different bend before you let go. Use **Round** to enclose a circle or an oval in one drag. The preview shows the price, and one **Undo** takes back the whole stroke.

Try it with aquarium glass or a moat. In old parks, stepped runs smooth out automatically. Straight fences, square enclosures, junctions and posts against buildings keep their shape. You can still replace one panel or move a gate.

![Curved aquarium glass around the kelp at Willow Bend Zoo](docs/willow-bend-glass.jpg)

## Draw paths that flow

Select a surface under **Paths**, then choose **Connect**. Tap a shop, exhibit, station or bare tile for a route to the entrance network. Drag between two places to connect just those points. Existing paving and trees stay in place. Choose **Boardwalk** for a crossing over water.

Try **Paw print walk** beside habitats or **Sunburst mosaic** in a plaza. Choose **Borders only** to add lanterns or flags across several surfaces without replacing the paths.

Drag with **Curve** for a smooth bend or an S, or with **Round** for a circle or an oval. **Brush** evens out a shaky hand. Slanted and bending paths are drawn with clean, flowing edges, and guests keep to them. Press **R** to change the bend. Give a path a border of stone, timber, flowers, hedge or rope, and draw over it to change your mind. Ground, water, height and planting brushes can be **Square**, **Round** or **Natural**. Drag a Natural box of fresh water for a pond with an uneven shore.

## Copy, save and share a design

Press **C** and drag a box around any part of your zoo, or click an exhibit. It is in your hand as a blueprint: **R** turns it, **F** flips it, and every click builds another. Take everything, only the garden, only the paths and buildings, or whole exhibits. **Ctrl + X** moves a place instead. A blueprint keeps the paint, the fence color, the words on your signs and the borders of your paths.

![A blossom garden blueprint in hand beside the library](docs/blueprints.webp)

Save your best designs under **Buildings → Blueprints** and share them as a short code or a file. Eleven examples are ready to build. Alongside the three districts, try a welcome plaza, a picnic court, a blossom garden, a lantern garden, a flamingo lagoon, a savanna lookout, a treetop walk or a snowy hot spring. Changed your mind twice? **Ctrl + Y** puts back what you undid.

## Make it yours

Open **Buildings → Colors** (**Shift + C**) to dress every building in one of eight schemes or in two colors of your own. Take the paint brush to give a single building or the whole fence of an exhibit its own color. Hold **Alt** and click to copy a color. Painting is free and can be undone. Put up exhibit signs and a welcome arch, and write your own words on them.

Plant a border along a walk from **Build → Foliage**. Search for **peony**, **wisteria**, **tulips** or **urn** to find four pieces made for paths rather than habitats: peonies with a few very large flowers, a wisteria trained on twisted stems that hangs with blossom in spring and turns gold in autumn, a tulip bed with a gardener's label, and a stone urn whose ivy stays green in winter. They follow the seasons in temperate and continental zoos.

![Wisteria in blossom beside tulip beds, planted urns and peonies in spring](docs/garden-borders.jpg)

Press **K** or the sun key on the map to see your zoo by day, at golden hour, in the evening or on a misty morning. Lamps, shop windows, signs, rides and aquariums glow in the evening in the colors you chose, and fireflies come out near the trees. Choose **Passing day** under the sun key and the light changes by itself while you play, from a misty morning through day and golden hour to evening in about eight minutes. It waits while the zoo is paused, and picking a light ends it. A postcard can use any light you like. It only changes how your zoo looks: guests come and go as before.

![Willow Bend Zoo in the evening, with lamps along a curved boardwalk](docs/willow-evening.webp)

## Life in the treetops

Put up two **Climbing poles** inside an exhibit and a rope ties itself between them. Add more poles, a **Treetop tower** or a strong tree within about 5 tiles, and the ropes grow into a whole route through the air. While you hold a pole, green ropes show where it will reach, and a short line tells you what is in the way when it cannot. Siamangs swing hand over hand and sing by turns. Spider monkeys use their tail as a fifth hand. Golden lion tamarins run along the top, and two-toed sloths take their time, upside down. Babies ride on a parent.

![Spider monkeys on ropes on a misty morning](docs/treetops.webp)

Try a **Hot spring** for Japanese macaques. Leave at least one dry tile clear along a side so the troop can climb in when it gets cold. Capybaras can also swim in from shore. If animals stop visiting, select the spring or open **Advice → Layout → Show me** to find the obstruction.

A gerenuk stands on its hind legs to eat leaves other antelopes cannot reach, and a crested porcupine turns its back and rattles its quills when anyone comes too close. Dig a long pool and watch pelicans or a giant otter family fish in a line. Look closely among the kelp for a leafy seadragon.

![Japanese macaques in a steaming hot spring in the evening](docs/hot-spring.webp)

![New animals: siamang, golden lion tamarin, Pallas's cat, Japanese macaque, giant otter and leafy seadragon](docs/new-animals.webp)

## Look after an exhibit

Select an animal to see family links and choose a breeding partner. Birds, crocodiles, tortoises and dinosaurs that are expecting make a nest part of the way through, in soft ground or cover away from the paths. Click the eggs to select their mother, or choose **Show nest** on her status page. Near the end the eggs rock and crack, and the young hatch in the nest. Parrots, toucans and others that nest in holes need a tree platform or a forest sleeping deck to lay in. For barn owls, kestrels and kingfishers a hollow cedar will do as well. Some species have inherited coat variations. These use a simplified game model of inheritance. The wildlife camera and the animal status panel offer activities based on the animal’s age, needs and surroundings.

Select an exhibit and open **Advice**. The list at the top checks the fence, ground, water, shelter and room, whether the animals get along and have the company they need, who feeds them and where guests can stand. An empty exhibit remembers which animal you are planning for, even after you save and load.

**Layout** tells you when something is in the animals' way: a pond that cuts the exhibit in two, a shelter with its door against a fence, or no quiet corner for a shy animal. Press **Show me** to light up the spot. It is only a tip and never changes how happy the animals are.

Leaf eaters go to the plants you give them. A giraffe eats from treetops, a goat from bushes and an elephant from either, so leave some open ground beside the tree.

## Explore Fossil Coast

![Ceratosaurus walking on land and Plesiosaurus swimming in a tank in Zoo Director](docs/fossil-coast.webp)

Choose **Zoo tours → Fossil Coast** to see all 12 new dinosaurs and 12 prehistoric sea creatures. Follow the west bank for the dinosaurs or cross the river for the ocean tanks. Hamadryas baboons, blue-footed boobies and southern elephant seals live along the walk at the south end. Press **Shift + M**, search for **feathered tyrannosaur** and select the camera to follow Yutyrannus. Choose **Dinosaurs**, **Ancient seas** or **Fossil Coast** in the camera and use the arrows to visit one animal of each species on the route.

To create your own landscape, press **T**, select a ground material and open **Mix landscape…**. Choose **Cypress swamp**, **Freshwater marsh**, **Arctic tundra**, **Tide pools**, **Glacier margin**, **Savanna**, **Woodland glade**, **Rainforest floor**, **Desert wash**, **Taiga lakeshore**, **Rainforest ravine**, **Deciduous woodland** or **Desert dunes**. Drag across flat ground to paint the banks and water together. **Plant mix** loads a matching set of six plants and scenery pieces. Try extending a marsh in two strokes and watch the channels join up. Desert wash paints dry sand channels, so it works on slopes too.

## Explore Wild Shores

![A red river hog, a panther chameleon and a clown triggerfish in the game](docs/wild-shores.webp)

In **Zoo tours → Wild Shores**, follow the paths north of the lighthouse to the desert and mountain exhibits. Head south for the whale lagoon and the dolphin stadium. Press **Shift + M** and try searching for **snakes**, **marine mammals** or **seahorse**. Click a camera to follow an individual and drag to see it from a different angle.

In your own zoo, use the **Wild Shores** filter in **Adopt → Land** for 12 new mammals and 12 reptiles, or in **Adopt → Ocean** for 12 new marine species. These animals use the same habitat plans, research, family trees and naming tools as the rest of the collection.

- Watch a snowshoe hare change from brown to white as winter approaches, or look for the stripes on a red river hog piglet.
- Watch a king cobra raise its hood, a chameleon scan in two directions and a frilled lizard unfold the pleats around its neck.
- Plant eelgrass for yellow seahorses. The male carries the brood in a pouch. Watch the seabed for Japanese spider crabs and spotted wobbegongs, or follow a blue whale as it surfaces to breathe.

## Follow a flight

![A toco toucan and a common kingfisher in flight, and a Eurasian eagle-owl perched in a redwood, photographed in Canopy Bird Park](docs/canopy-flight.webp)

1. Choose **Zoo tours → Canopy Bird Park**. Open the **Park guide** under the minimap with **Shift + M**. Select **Flight** for a list of individual birds, with those in the air first. Click a camera and watch a takeoff or landing. To start at the moment of takeoff, open the park through **Load game** and press **Space** to play.
2. In your own park, choose **Adopt → Land → Flying birds**. All three habitat plans leave space between two branches. For a custom enclosure press **J** or choose **Build → Foliage**. Select the **Perches** filter and try planting two trees three to seven tiles apart with a clear strip between them. Try **Macaw grove** for parrots or a low **Driftwood perch** for snowy owls.
3. Birds need empty branches and enough room to approach them. A pond can lie under a flight path. Trees, walls and buildings can get in the way. A hungry bird returns to the ground for food. The camera widens for flight and moves in after landing. Zoom by hand to keep your chosen distance. You can name a bird in midair and save it partway through a flight.

The flying birds are the scarlet and hyacinth macaws, sulphur-crested cockatoo, rainbow lorikeet, toco toucan, rhinoceros hornbill, laughing kookaburra, common kingfisher, bald eagle, peregrine falcon, western barn owl, snowy owl and Eurasian eagle-owl.

## Find and photograph an animal

Open the **Park guide** below the minimap or press **Shift + M**. Search for a group, common or scientific species name, exhibit, individual name or attraction. Select a pin to visit it, or use the camera button to follow an animal. The **Named** tab keeps your picks together.

Select a resident and choose **Close-up** to open the same wildlife camera. Use the left and right arrows to switch animals. Drag to turn and tilt the camera, use **Q** and **E** for quarter turns and zoom with the wheel or a pinch. Press **R** to frame the animal again. The pencil lets you name an animal while you watch it. Pause with **Space** and press **P** to make a postcard. **Back to zoo** or **Escape** returns to your previous view.

Try photographing two zebras in the same exhibit. Look at the bends in their stripes and compare them after you save and reload. For a close view of the wildflowers, paint a meadow and lower the camera to animal height.

![A red fox resting in a meadow, photographed in Zoo Director](docs/fox-meadow.jpg)

## Give guests a day out

Point a **Whale watch deck** at a lagoon or a **Predator hide** at a habitat. Press **R** to turn the building before placing it. A gold ring marks the animal with the clearest view from the rail. Line up the entrance with a path and leave a gap in the trees. Select the building to see who is in view, follow an animal or open a guest’s journal.

Try placing **Manta gliders** just beyond an aquarium and a **Coconut café** near a busy junction. Each of the six rays seats two. Watch family members gather on the corner platforms while the riders pass overhead. A full ride holds the line until seats open up.

![Guests riding the manta gliders beside the aquarium on Whale Coast](docs/manta-gliders.webp)

The 160 building models include the entrance, guest facilities, staff buildings, animal shelters and enrichment.

Place a **Bottle refill station** or **Cooling mist arch** on a hot stretch of path. Pair an **Orchard cart** with a **Cedar picnic shelter**. Add a **Quiet garden** or **Trail rest stop** along a long walk. A **Coral nursery** and **Fossil gallery** give guests extra chances to learn near working scientists.

Connect a miniature railway, splash park, butterfly garden or cafe to the paths. A path beside a viewing area gives guests a chance to see animals. Select a guest and open **Passport** to see what they have actually done. Sightings, meals, rides, discoveries and souvenirs earn up to seven stamps. Three different stamps earn an explorer badge. Open **Guests** to see who is hungry, thirsty or tired and jump to the facilities they need.

Under the passport stamps, **Their day so far** lists what has happened to that party: the animals they saw, what they ate and rode, and what went wrong, like a line that was too long or a hedge in the way. Click a line to go there.

Press **O** for the **Views** layer, which colors the paths by how well guests can see. Gold means plants or buildings are in the way and dark brown means a fence is. Click an exhibit to check just that one. Its **Guests** tab says where the best spot is.

A feeding talk needs a tour guide and a spot within five path tiles of a view of the animals. Select the station to schedule talks. Open the calendar for the weather forecast. On rainy days guests buy umbrellas and look for a covered table. During a hot spell they seek drinks and safari hats. A sponsorship booth lets guests donate to the exhibit of an animal they have seen.

To take a picture, frame the view and press **P** or choose **Make a postcard** in Options. Use a guest's passport to include stamps from their visit. Edit the caption or select **Photo only** and save a JPEG on your device.

### Win awards

Open **Zoo status** with **Shift + Z** and choose **Awards**. The 33 awards are grouped under Collection, Guests, Animals and Building. Each one still to be won shows how far along you are, such as **Bears: 2 of 7**. Choose **Show missing** to see the animals you still need in the adoption catalog, then **Awards** to return. The largest ask for 200 kinds of animals, 5,000 guests in a month and 100,000 guests altogether. Prizes are handed out a few days apart.

Each award you win comes with a free trophy. Choose **Place trophy** on its card, or **Award trophy** under **Buildings** and **Scenery**. The cup is gold for collections, silver for guests and bronze for the rest, and the plaque gives the name of the award and the day you won it. Select a trophy to change its award. Copies and blueprints place it with a blank plaque.

### Grow a busy zoo

Press **Shift + P** or choose **Manage guests → Park office**. Enter a guest target up to 20,000 and choose **Grow gradually**. Resume play. Every five steady days, if the zoo is at least 85% full, the gate can raise its limit. Demand and available room for a whole family determine actual attendance. A target of 10,000 gives a park with 6,000 guests room to grow by 500 at a time.

- **Holding the limit** shows why the next increase is on hold. Check urgent care, broken or weak fences, path cleanup and guest happiness. A high average mood can hide a stranded crowd. Growth also waits if at least 5% of your guests are angry, with a minimum of ten people. The plan resumes as conditions improve.
- Leave **Options → Settings → Picture quality → Auto** on to use the lighter [3D park view](docs/Crowds.md) when attendance reaches 4,500. Choose **Crowds** to switch earlier. Wildlife close-ups keep their detailed models.
- Choose **Start on live map** in **Load game** to open a saved park in 2D. You can also choose **Live map** in the Park office or use **Shift + U**. The map runs the same zoo in a lighter overhead view. Set the speed and switch between Animal care, Maintenance and Guests. Select a habitat on the map or in the list and choose **Find exhibit** to return to it in 3D. The clock can pause for a new escape, fallen fence, critical illness or extreme hunger. Conditions already present when you enter appear on the map and let you run the clock.
- **On duty** shows the current workload. Open **Care rounds** for feeding, cleaning, water and vet visits. Select **View crew** for maintenance workers or **Problems** for urgent repairs. **Plan trash cans** previews up to 12 sites before you build.
- **Quiet news** keeps warnings and replies to your actions visible. Find other news in **Messages**. The setting applies to this browser.
- **Stop growth** restores the previous manual gate limit and crowd setting. Editing those settings by hand ends the plan too. A lower limit lets families finish their visit. The plan never hires staff, buys buildings or changes prices.
- The game represents very large crowds with up to 800 groups. Each can stand for several similar families. Use **On site** for headcount and the group count in **Guest comfort** for the number of groups simulated.

### When the zoo feels crowded

Open **Park office** with **Shift + P**. The following controls also work from the live map.

- Choose **Guest mood** to count people, including guests heading home. Check urgent needs, delays and recorded point losses. Select a cause and use the nearby action to inspect the groups or fix the problem. Several causes can affect the same guest. Expand **How scores work · Exit surveys** to see what went wrong for people who already left. Old parks start collecting these records when play resumes.
- Select **In line** to separate platform delays from counter lines. Before buying another drink stand, check whether thirsty families are stuck at a station. Review the proposed timetable with **More departures**. **Picnic tables** finds seats for takeout customers.
- Choose **Guest routes**. Compare successful views this month and last month. **Explorer maps → Some** offers a less visited first stop to 28% of new groups without a trail. **Many** offers it to 68%. Quiet and paused habitats stay off the suggestions. Choose a reachable exhibit and **Garden walk** to preview planting, edging and rest stops along a real route. Review the price and omit sections before building. A garden walk makes the way to a little-seen exhibit pleasant. Leave **Recommend to new guests** ticked and building it also features the exhibit, which is what sends new groups there. **Undo walk** removes the garden and leaves the recommendation.
- **Staff coverage** shows actual calls, travel and completed jobs. Under the work log, one line says how much of the month the team spent on calls and how many were out at a time. A team that mostly waited is marked with its monthly wages, and one with nobody free is marked for hiring. Choose a single team in **Your staff** to see the same line for last month. Turn on **Standby posts** to spread roaming zookeepers, marine biologists, vets and maintenance workers between calls. Your staff keep their assignments and patrols. You can turn this off again.

### Guest maps and services

Open **Your guests** with **Shift + G**, then choose **Manage guests**. The maps use connected paths, so a restroom across an enclosure can still be a long walk away.

- **Service map** shows gaps in food, drinks, restrooms and places to rest. Choose a path to check a site, or use **Plan several** to set a budget and try a group of facilities. Click a numbered site to leave it out. The coverage preview counts each path tile once. You can undo the whole order.
- **Exhibits** compares sightings, crowds and the view from each side. Select a quieter approach, highlight a habitat or pause new visits. **Facilities** shows lines, prices and turnaways.
- **Cleanliness** shows litter, full cans, walking routes and how many workers are handling cleanup and repairs. Workers pick up small scraps along their route and split routine calls between paths and fences. A broken fence can divert someone from an automatic call. Direct orders stay in place. Maintenance workers automatically sweep even a single wrapper, empty cans when more than half full and clear loose trash beside a can on the same visit. Click **Send to clean both** to prioritize a dirty path with a partly filled can. Choose **Patrols** to cover a specific area. Leave a worker unassigned without a patrol to cover the rest of the zoo.
- **Events** shows conflicts between feeding talks and marine shows. **Gate & tickets** controls admission and how many guests can enter. Groups stay together.
- **Trails** lets you create up to 24 named walks. Click two to ten exhibits in order or ask for suggestions. You can also start at a favorite exhibit with **Exhibits → Start trail**. Select **Shorten route** to find a shorter order through the same viewing spots. Estimates include the return to the gate.

Choose an ink color and **Path markers**. Numbered stops can stand alone or go with a line of fish, paw prints or leaves. Select **No markers** for a plain path. Pick a service below the map to check the route. **Plan facilities** targets uncovered stretches and considers doors on nearby side paths too.

After **Save trail**, the gate offers the walk to arriving groups. A party picks at most one card, with time to stop for food, shows and rest. Pause sign-ups to let groups finish. The **Report** counts arrivals, completed stops and actual animal sightings separately. Click a stop to see why parties dropped out or choose **Follow** to watch one family's day and see its stamps. Editing the stops starts a new report. Groups already walking keep their cards.

## Controls and saves

| Control | Action |
|---|---|
| Drag, arrow keys or WASD | Move the camera when no tool is selected |
| Right drag or Space and drag | Move with a tool selected |
| Wheel or pinch | Zoom |
| Q / E | Turn the view |
| R / Shift + R | Rotate a building, place, habitat, blueprint or single plant, or change the bend of a path or fence |
| F | Shuffle a habitat plan or flip a blueprint |
| C / Ctrl + X / Ctrl + V | Copy part of the zoo, move it, take up the last copy again |
| Shift + L | Habitat designer |
| Shift + B | Fill a gap between exhibits |
| Shift + Y | Exhibit walk for new or existing paths |
| Shift + H | Building Workshop |
| Shift + J | Plaza designer |
| Shift + T | Transport |
| Shift + C | Colors and paint |
| K / Shift + K | Change the light, or end a passing day |
| Space, 1, 2, 3 | Pause or choose a speed |
| G, M, O | Toggle the grid, toggle the map, cycle information layers |
| Right-click or Escape | Put away a tool or close a panel. Escape then puts away the button back to a sheet |
| Ctrl / Cmd + Z, Ctrl / Cmd + Y | Undo and redo |
| Shift + A, G, E, S, Z | Open animals, guests, exhibits, staff or zoo status |
| Shift + M | Find an animal or plaza in the Park guide, or enter a trail’s name to see its stops in order |
| Shift + I | Enter the nearest aquarium gallery or boardwalk |
| Shift + V | Open the wildlife camera on the must-see route |
| Left / Right, T, F in the wildlife camera | Change animals, start or stop a tour, open or close field notes |
| Shift + P | Park office and gradual growth |
| Shift + U | Live map with clock controls and emergency pauses |
| Shift + N | Go to the next problem, worst first |
| V | Cut away trees and buildings in the way |
| Alt + click | Sample a placed item |
| Ctrl / Cmd + S | Save game |
| P | Make a postcard |

Use two fingers to move around when building on a touch screen. Saves live in your browser. Choose **Options → Save → Download zoo** to keep a portable `.zoo.txt` file. Open it with **Load game → Open zoo file**. You can also use **Export as a code** and **Open a zoo code** to copy a park as text. Both methods use the same format.

## Development

| Command | Purpose |
|---|---|
| `npm run build` | Create the development files and self-contained game in `dist/` |
| `SITE_URL=https://example.com/zoo npm run build -- site` | Build the smaller version for the web, with the picture and text that come with a link. The **Pages** workflow does this once the checks have passed on main. |
| `npm run serve` | Serve `dist/` on port 5173 |
| `npm run check` | Type-check the project |
| `npm test` | Run the standard tests. Add `-- people` to select matching test files. |
| `HERDS=1 npm test -- robust-animals` | Test three crowded layouts per terrestrial species |
| `BALANCE=1 CURVES=1 npm test` | Include the longer scenario and economic simulations |
| `node tools/run.mjs tools/willow.ts` | Rebuild Willow Bend Zoo and check every home. Add `--year` to let the park run for twelve months. Run `npm run build` after updating a park. |
| `node tools/starters.mjs` | Rebuild the example blueprints after changing `tools/starter-prints.ts` or `tools/district-prints.ts`. |
| `node tools/run.mjs tools/alder-bend.ts` | Export the customizable map and the empty riverbank building plan. |
| `node tools/run.mjs tools/district-walk.ts` | Rebuild Three Gardens and check the animals, paths and opening rules. |
| `node tools/run.mjs tools/landscape-prints.ts` | Export twelve portable blueprints to `dist/nature-prints` and test them in all eight orientations. |
| `WIDTH=1088 SEQUENCE=4 node tools/habitat-review.mjs` | Render six species at play and wildlife distances in daylight and golden hour. Run `node tools/habitat-gallery.mjs` to view the 240 frames offline. |
| `node tools/reflection-check.mjs` | Check for reflections below the surface of a raised pond with and without a lower pool. |
| `node tools/device-check.mjs` | Build a separate, offline [field test](docs/HABITAT-REVIEW.md) for a desktop browser. |
| `CHECK_JSON=cold.json node tools/launch-check.mjs` | Measure five fresh launches of the built game. Set `CHECK_COATS=1` to inspect texture changes instead. |
| `node tools/run.mjs tools/coast.ts` | Rebuild Fossil Coast and check the 32 habitats, river landscaping, feeding talks and beluga show. |
| `node tools/run.mjs tools/shores.ts` | Rebuild Wild Shores and check all 36 habitats, staff assignments, paths, feeding talks and the dolphin stadium. |
| `node tools/run.mjs tools/park-study.ts park.zoo.txt report.json 180` | Check arrivals, staff, care and welfare in an independent copy of a saved park for 180 game days. |
| `node tools/attendance-check.mjs dist/zoo-director.html parks frames.json busy` | [Measure 3D play](docs/Crowds.md) on `parks/busy.zoo.txt`. Set `CAMERA=pan` or `CAMERA=zoom` to include camera motion. |
| `node tools/run.mjs tools/andean-gardens.ts` | Rebuild Andean Gardens with six families, three plazas and two trails. |
| `node tools/run.mjs tools/landscape-prints.ts --islands` | Export the 21 island habitats to `dist/island-prints` and test each rotation and reflection. |
| `node tools/run.mjs tools/island-parks.ts src/content` | Rebuild the two island tours, check the habitat layouts and verify that each opening can be edited after a reload. |
| `node tools/island-check.mjs dist/zoo-director.html` | Visit both parks in Chromium with keyboard, mouse and touch. Check the automatic tour, earn a star, export a stamped postcard and reopen the album. Requires Playwright. |
| `node tools/run.mjs tools/far-rails.ts` | Add the walks and windows round Berry Hollow, Cretaceous Rise, Tiger Lagoon and Fossa Ridge. Run it after rebuilding Coast Redwood, Wild Encounters or the island tours. |
| `node tools/run.mjs tools/southern-skies.ts` | Rebuild Southern Skies with both trails, scheduled feedings and the starting growth plan. |
| `node tools/run.mjs tools/lantern-bay.ts` | Rebuild the editable Lantern Bay tour with its aquarium tunnels, trails and feeding talks. |
| `node tools/run.mjs tools/redwood-bay.ts` | Rebuild the editable Redwood Bay and The Hidden Glen parks and check their habitats. |
| `node tools/run.mjs tools/wildwood.ts` | Rebuild Wildwood Reserve, its landscape and the 15 portable blueprints from the designer settings. |
| `node tools/region-check.mjs dist/zoo-director.html` | Exercise six biomes, design files, habitat drafts, the three Wildwood starting points and five editable parks in desktop Chromium. |
| `WILDWOOD=1 WIDTH=1176 node tools/habitat-review.mjs` | Render each of the 15 habitats at both camera distances in daylight and golden hour. |
| `node tools/run.mjs tools/canopy.ts` | Rebuild Canopy Bird Park and verify its trails, talks, perches and departures. |
| `node tools/run.mjs tools/lakeside.ts` | Rebuild the portable Lakeside Wildlife Park save. Then run `node tools/run.mjs tools/treetop-walk.ts` to add the four homes on ropes, and `npm run build`. |
| `node tools/run.mjs tools/atlas.ts` | Rebuild the portable Atlas Gardens save before building the game. |
| `node tools/field-guide.mjs` | Generate the printable field guide in `dist/` using Playwright and Chromium. |
| `node tools/benchmark.mjs` | Measure both starter and large park rendering in software WebGL. Check the same frame with and without scenery reuse. |
| `BENCH_ROUTE=1 BENCH_JSON=route-live1.json node tools/benchmark.mjs` | Run the fixed camera route in Suncrest and Atlas Gardens. Add `BENCH_GPU=1` to require a hardware renderer at high quality. |
| `node tools/builder-check.mjs` | Design, build, export and replay a zoo. Test a transfer, the trip planner, staged grants, the gallery, a station plaza, a hand-drawn giraffe exhibit and site selection for lemurs. |
| `node tools/smoke-check.mjs` | Open the moving title, tours, scenarios and every catalogue tab in the built game and fail on any error. Every pull request runs it with the tests. Set `SMOKE_ALL=1` to open every zoo. |
| `node tools/save-check.mjs` | Test offline saving and reloading when previews fail or arrive late, and check Continue after deleting saves. |
| `node tools/playtest.mjs` | Test group adoption, offline saves, phone controls, Fossil Coast camera routes, landscape brushes, Wild Shores filters, renaming a whale, naming in flight, saved landings, plant mixes and WebGL rain and snow in the standalone game after a build. |
| `node tools/catalogue.mjs` | Refresh the model portraits with Playwright and Chromium. Set `CATALOGUE_DIR` to preview in another directory. |
| `node tools/pictures.mjs` | Rebuild scenario and map art. Set `PICTURES_DIR` to preview in another directory. |
| `node tools/visual-review.mjs` | Capture 24 repeatable game views, a contact sheet and camera records in `.shots/review`. |
| `node tools/visual-review.mjs .shots/details dist/zoo-director.html 25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42` | Inspect wildlife, a camera drag and release, catalogue navigation, wall textures and the live entrance on phones. |
| `node tools/run.mjs tools/visual-parks.ts` | Create five playable photo stops in `.shots/parks`. Open a `.zoo.txt` file in Load game and use Park guide → Named. |
| `node tools/visual-gallery.mjs .shots/before .shots/after .shots/compare.html` | Pair two sets of PNGs in a self-contained comparison viewer. Optionally append a benchmark summary or one or more matching fixed-route summaries. |
| `node tools/compare-runs.mjs .shots/measurements` | Summarise interleaved benchmark runs as described in the [visual review](docs/VISUAL-DEVELOPMENT.md). |
| `node tools/frame-counters.mjs [html] [folder]` | Count triangles and draw calls at fixed views, for comparing two builds on a busy machine. Add `--compare` and two folders to see the difference. |
| `node tools/desk-check.mjs` | Check the park at 15 layout settings, the live menu at 10 compact sizes and search, filters, book navigation and the folded phone catalogue. Every pull request runs it with the tests. |
| `node tools/check-models.mjs` | Verify the standalone GLB and JSON glTF paths, image failure and procedural fallbacks after a normal build. |
| `node tools/blender/bake.mjs --out .tmp/gallery --blend` | Optionally regenerate the two GLBs and editable projects with Blender. |

The guide, portrait, benchmark and browser test tools are optional. To use them locally, run `npm install --no-save --package-lock=false playwright` and `npx playwright install chromium` first. If Chromium is already installed, set `CHROMIUM_PATH` to its executable instead of downloading another copy. The game build uses the artwork included in `src/ui/art`.

The simulation in `src/sim` runs without a display. The same seed and commands give the same zoo. The renderer in `src/render` and interface in `src/ui` read from it. Most models are procedural. The game includes an authored giraffe for close views and a furnished Rainforest Cafe. The [Blender workflow](tools/blender/README.md) covers scale, materials, skeletons, export, optional MCP and the procedural fallback. Blender is optional. The [visual review](docs/VISUAL-DEVELOPMENT.md) records the original studies. The [follow-up](docs/WAVE-2-REVIEW.md) covers the fixed-route timings, new close-ups and interface checks. See [Habitat materials](src/render/SURFACES.md) for sources for the terrain, rock, bark and building textures. Look in `src/content` to change species, research, prices and scenarios. [Design notes](docs/DESIGN.md) describe the rules and formulas.

## About

Zoo Director is an independent game inspired by the PC zoo builders of the early 2000s. It is not affiliated with Microsoft or the makers of those games. The two illustrated menu backgrounds were generated for this project with AI. The catalog portraits and the pictures in the scenario picker use the project's own 3D models.
