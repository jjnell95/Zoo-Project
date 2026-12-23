# Modern Menagerie: design

An original isometric zoo-building sim for the browser. The genre is the early-2000s zoo management game: build
exhibits, please animals and guests, balance the books, with a marine wing and a prehistoric wing. Everything else is
its own: name, setting, art, interface, scenarios, writing, music, and the mechanic at the centre. Never borrow names,
layouts, scenario ideas, text, icons or sounds from an existing game.

## The idea

It is 1962. Zoos are leaving the era of bars and concrete. Heini Hediger has published the notion that every wild
animal has a *flight distance*: come closer than that and it wants to be somewhere else. Carl Hagenbeck has shown that a
hidden moat can replace a cage. The player is hired to build what comes next.

**The central tension: animals need to be able to hide, and guests pay to see them.** Every barrier, plant, hide and
path position trades one against the other. A bare paddock with a path on all four sides gives perfect views of a
stressed animal. A thicket gives a calm animal nobody sees. Good zoos find the third answer: views from one side,
setbacks, planted cover at the back, moats, viewing blinds.

Player promise: every number shown can be traced to something the player can change. No mystery meters.

## Look

A mid-century modern world's-fair zoo, built as a paper-sculpture model. Matte faceted forms, few planes, confident
silhouettes, limited colour. Buildings are Googie and California modern: butterfly roofs, folded plates, breeze-block
screens, globe lamps, starbursts, pylons. Animals are simplified and elegant, correct in proportion, never cute-faced
or cartoonish. Four seasons change the land. Warm key light from the north-west, cool sky fill, soft long shadows.

Palette (also CSS variables): plum ink `#2B1B33`, chalk `#FFFFFF`, lagoon `#0B6E72`, flamingo `#F2476A`, citron
`#E9D43A`, sky `#BFE3EA`, moss `#5E8C4A`, clay `#C9764A`. Lagoon dominates the interface, chalk panels carry text in plum ink,
flamingo is the one sharp accent (selection, alarms, primary action), citron marks money and goals.
Type: Josefin Sans 700 for signs and titles, Figtree for everything else, tabular numerals.
No emoji anywhere. No all-caps labels. Icons are small inline SVG pictograms or live portraits of the 3D models.

## Time, money

10 ticks per second at 1x (speeds: pause, 1x, 3x, 8x). 20 ticks a day, 30 days a month, 600 ticks a month (1 minute at
1x). Seasons follow the month: Dec-Feb winter, Mar-May spring, Jun-Aug summer, Sep-Nov autumn. No night cycle.
Prices are 1962 dollars with cents: admission about $1.25, a snack 35c, a keeper $140 a month, a zebra $450, a lion $1,400,
an elephant $4,800, a path tile $4, a chain-link edge $6. A typical start is $15,000 to $30,000. A healthy small zoo takes
300 to 500 guests a month, a great one 2,500 or more.
Refunds: demolishing gives back 100% in the month it was built if undone with undo(), otherwise 50%.

## Systems and formulas

All scores are 0..100, 100 good. `clamp01` everywhere. These numbers are starting points for tuning.

**Suitability** (per animal, src/sim/suitability.ts). Weighted parts, each with a one-line actionable `advice` when below 75:
terrain 20 (1 minus half the L1 distance between actual and ideal mix), foliage 14 (tent around the ideal average cover),
rocks 5, relief 5, space 16 (tiles / (space + spaceEach*(n-1))), water 8, shelter 8 (an accepted kind with capacity),
social 12 (group size against groupMin..groupMax, counting same species in the exhibit), company 6 (predators or bad
mixes), climate 6 (winter for coldHardy=false without heated shelter, summer for heatHardy=false without shade or pool),
enrichment 8 (distinct enrichment buildings the species likes, 3 is full marks). Prop biome mismatch
costs foliage score. Tanks: terrain = floor mix, space counts tiles, water part = waterQuality and salinity match.

**Exposure** (src/sim/exposure.ts), the core mechanic. For each guest group G near animal A at distance d (tiles):
`pressure = size(G)^0.7 * max(0, 1 - d/F) * expose * (1 - 0.85*cover)`, F = flight * (1.35 - 0.7*bold) * (1 - 0.4*habit),
`expose` is the barrier's value on the line between them, `cover` the cover at the animal plus planting on the line. Guests inside a
viewing_blind's radius count at 10%. Sum, scale to 0..100, smooth into `animal.exposure`. Composure moves toward
`100 - exposure` (falls fast, recovers slowly, faster in cover). Composure under 55: the animal looks for the best cover
in its exhibit away from guests and hides (`hide`). Under 35 with no cover above 0.4 available: it paces (`pace`) along the back
fence, happiness falls, guests notice and dislike it. Habit grows slowly while exposure is between 5 and 40.

**Sightings**: what a group standing at (x,y) can see within 7 tiles. clarity = barrier view * (1 - 0.8*cover at animal) *
(1 - planting on the line) * distance falloff. A hiding animal has clarity x0.35. Overlook decks add 3 tiles range and ignore half the planting.

**Animal happiness** = 0.40 suitability + 0.25 composure + 0.15 hunger/energy/health mean + 0.10 stimulation + 0.10 cleanliness of
the exhibit, minus sickness. Needs decay over days; keepers bring food; dirt builds up. Below 35 for long, health suffers. Sick animals need the vet
(more likely when dirty, unhappy or inbred). Old age and illness are the only deaths apart from starvation and predation; never graphic.
Breeding: adult pair in one exhibit, both happiness > 65, chance `breed` monthly, less with crowding. Offspring inherit bold,
coefficient of inbreeding from the pedigree (full sib or parent-offspring = .25, half = .125), which cuts health and fertility.
Escapes: monthly/daily checks of force vs strength*cond, jump vs height, climbs vs climbable; unhappy animals try far more often. Also a hole in the
barrier merges the exhibit with the grounds (exhibit id 0) and residents wander out. Danger >= 1 makes guests flee.

**Guests** (src/sim/guests.ts) are groups of 1 to 5 with one mind. They pay admission each, pick targets by utility: needs under threshold
first, then exhibits by appeal (popularity of residents, babies, favourites, novelty, distance), walk on paths, stop at
view spots, look, learn, donate, spend, litter, rest, comment, leave when tired, broke, satisfied or fed up. Mood ends the month as guest
happiness. Seeing an animal clearly and calm raises mood (popularity x clarity); an empty-looking exhibit, pacing,
sick or crowded animals, litter, queues, no toilets, high prices lower it. Thoughts are short, specific, in plain period English, and always name a cause.

**Attendance** (economy.ts `arrivalRate`, groups per day) = base by rating (rating 20 -> 2.5, 50 -> 7, 80 -> 16, 95 -> 24) x price factor (fair price =
0.50 + rating/50 + 0.04 per species, dollars; demand falls smoothly past it) x season (summer 1.25, winter 0.6 in cold climates) x marketing
(1, 1.12, 1.25, 1.4) x members research. Hard cap 170 groups on site.

**Rating** 0..100 = 0.30 welfare (mean animal happiness, harsh on the worst exhibit) + 0.25 variety (popularity-weighted species, saturating)
+ 0.25 guests (mean mood) + 0.10 grounds (scenery, litter) + 0.10 mission (education, conservation). Moves smoothly month to month.

**Staff**: keeper (feeds, cleans land exhibits), aquarist (the same for tanks, plus water quality), vet (heals, sedates and returns escaped animals; keepers can return danger 0 animals),
groundskeeper (sweeps, empties bins, repairs barriers), educator (gives talks at busy exhibits: learning, mood, donations). Wages monthly: 140, 160, 220, 110, 130.
Skill grows with tasks. Assigned staff look after those exhibits only. Service gates: when an enclosure closes a gate is placed automatically on the edge best connected to
a path (staff walk off path if they must). Staff pass through gates; everyone else cannot.

**Tanks**: an enclosure whose whole perimeter is tank_glass fills with water TANK_DEPTH deep. Needs a filtration_plant within 12 tiles, or quality falls.
Aquatic animals live only in tanks. Swim-capable land animals (penguin, polar bear, hippo, capybara, crocodile, otter-likes) want fresh or salt terrain tiles inside a land exhibit.

**Research**: monthly budget levels 0..3 cost $0/250/600/1200 and give 0/10/22/40 points; each research_lab adds 25%. Node costs: tier 1 = 15, 2 = 35, 3 = 70, 4 = 120 points.

**Deep time**: needs a paleo_lab. Expeditions to real fossil sites take months and money and raise `fossils[species]` (0..100). At 100 the species
can be acquired. Recently extinct animals (thylacine, dodo) come from museum specimens.

**Goals and losing**: money below -$2,000 at two month-ends in a row with the loan exhausted loses the scenario. Deadline passed loses. `continue` always available.

## Research tree (ids are fixed)

Available at the start: zebra, ostrich, warthog, capybara, flamingo, peafowl, kangaroo, gray_wolf, bison; split_rail, stockade, chain_link, hedge, stone_wall,
steel_mesh; gravel, asphalt; snack_kiosk, soda_fountain, restroom, first_aid, bench, bin, lamp, drinking_fountain, keeper_station, vet_hospital, research_lab,
lean_to, salt_lick, float_toy; all props except reef_craft, kelp_forest and paleobotany ones.

| id | track | tier | needs | unlocks |
|---|---|---|---|---|
| grasslands | husbandry | 1 | | giraffe, cheetah, pronghorn, camel, white_rhino |
| forest_floor | husbandry | 1 | | lemur, okapi, giant_anteater, red_panda |
| keeper_training | husbandry | 1 | | staff skill grows twice as fast |
| big_cats | husbandry | 2 | grasslands | lion, tiger, jaguar |
| cold_country | husbandry | 2 | forest_floor | moose, brown_bear, snow_leopard, penguin, polar_bear |
| reptile_house | husbandry | 2 | shelter_design | crocodile, komodo_dragon, giant_tortoise |
| preventive_medicine | husbandry | 2 | keeper_training | half as much illness |
| giants | husbandry | 3 | big_cats, heavy_engineering | elephant, hippo |
| primates | husbandry | 3 | forest_floor, enrichment_1 | gorilla, orangutan |
| studbooks | husbandry | 3 | preventive_medicine | breeding +30%, release value +50% |
| bamboo_programme | husbandry | 4 | primates, studbooks | giant_panda |
| natural_barriers | design | 1 | | moat, bamboo_screen |
| glasshouse | design | 1 | | glass_wall |
| shelter_design | design | 1 | | rock_den, heated_house, nest_platform |
| enrichment_1 | design | 1 | | puzzle_feeder, scent_post, hide_box |
| blinds | design | 2 | natural_barriers | viewing_blind, overlook_deck |
| enrichment_2 | design | 2 | enrichment_1 | climbing_frame, mud_wallow, ice_block, basking_lamp |
| heavy_engineering | design | 2 | glasshouse | electric, heavy_timber, great_barn |
| immersion | design | 4 | blinds, enrichment_2 | composure recovers 25% faster, exhibit planting counts double as scenery |
| menus | hospitality | 1 | | ice_cream_cart, cafeteria |
| souvenirs | hospitality | 1 | | gift_shop, balloon_cart |
| fine_paving | hospitality | 1 | | brick, terrazzo, boardwalk |
| interpretation | hospitality | 2 | souvenirs | info_booth, education_pavilion |
| amusements | hospitality | 2 | menus | carousel, fountain, sculpture |
| members | hospitality | 3 | interpretation, amusements | attendance +15% |
| saltwater | marine | 1 | | tank_glass, filtration_plant, sea_lion, sea_turtle, reef_shark, seagrass |
| kelp_forest | marine | 2 | saltwater | sea_otter, kelp, current_jet |
| reef_craft | marine | 2 | saltwater | staghorn_coral, brain_coral, sea_fan, manta_ray, octopus, sunfish |
| keeper_talks | marine | 2 | saltwater | amphitheater |
| open_ocean | marine | 3 | kelp_forest, reef_craft | dolphin, beluga, hammerhead |
| fieldwork | deeptime | 1 | | paleo_lab, first dig sites |
| paleobotany | deeptime | 2 | fieldwork | cycad, monkey_puzzle, horsetail, ginkgo |
| lost_worlds | deeptime | 2 | fieldwork | mammoth, smilodon, megatherium, thylacine, dodo (still need fossils at 100) |
| mesozoic | deeptime | 3 | lost_worlds, heavy_engineering | rampart, triceratops, stegosaurus, parasaurolophus, ankylosaurus, velociraptor |
| apex | deeptime | 4 | mesozoic, saltwater | tyrannosaurus, diplodocus, elasmosaurus |

## Architecture

TypeScript, three.js (orthographic, true 3D, rotates in quarter turns), DOM interface, esbuild. The sim (src/sim) is headless and deterministic: no DOM,
no three.js, no Math.random, no Date. The renderer and UI read state and issue `Command`s; they never write state.

| path | contents |
|---|---|
| src/core | contract types, grid helpers, rng, Game interface |
| src/content | species, terrain, paths, barriers, props, buildings, research, digs, scenarios |
| src/sim | world, derived caches, commands, exhibits, economy, animals, exposure, suitability, paths, guests, staff, save |
| src/render | view, terrain, barriers, overlays, props, buildings, people, animals, kit |
| src/ui | interface |
| src/audio | generative music and sound |
