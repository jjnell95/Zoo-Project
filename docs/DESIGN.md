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
an elephant $4,800, a path tile $4, a chain-link edge $6. Postings start with $3,000 to $44,000, free play with $25,000. One good
yard brings 110 to 250 visitors a month in its first summer, three bring 260 to 480, and a great zoo passes 2,500.
Refunds: demolishing gives back 100% in the month it was built if undone with undo(), otherwise 50%.

## Systems and formulas

All scores are 0..100, 100 good. The numbers below are the ones in the code. Change both together. `part(x, least)` stands for
`least + (1 - least) * min(1, x)`, with `least` 0.4 unless given.

**Suitability** (per animal, src/sim/suitability.ts). Weighted parts, each with a one-line actionable `advice` when below 75:
a part that does not apply to a species is left out of the average. terrain 20 (1 minus half the L1 distance between actual and ideal mix), foliage 14 (tent around the ideal average cover),
rocks 5, relief 5, space 16 (tiles / (space + spaceEach*(n-1)), with compatible neighbors taking half of what they would want alone), water 8, shelter 8 (an accepted kind with capacity),
social 12 (group size against groupMin..groupMax, counting same species in the exhibit), company 6 (predators or bad
mixes), climate 6 (winter for coldHardy=false without heated shelter, summer for heatHardy=false without shade or pool),
enrichment 8 (distinct enrichment buildings the species likes, 3 is full marks). Prop biome mismatch
costs foliage score. Tanks: terrain = floor mix, space counts tiles, water part = waterQuality and salinity match.

**Exposure** (src/sim/exposure.ts), the core mechanic. For each guest group G near an animal A at distance d (tiles):
`pressure = size(G)^0.7 * (1 - (d/F)^1.5) * expose * (1 - 0.85*cover)`, nothing beyond F or 7 tiles. F = flight * (1.35 - 0.7*bold) * (1 - 0.4*habit),
`expose` is the product of the barriers on the line between them, `cover` the cover at the animal plus the planting on the line, at most 1.
Guests inside a viewing_blind's radius count for 3%. The sum becomes `100 * (1 - e^(-0.6 * sum^0.6))`, so the first party on the rail matters most.
Each animal is looked at every fifth tick. `animal.exposure` closes a third of the gap to that figure, and composure moves toward `100 - exposure`:
9% of the gap at a time when falling, 2.6% * (1 + 1.5*cover) when recovering. Habit grows by 0.0004 a look while exposure is between 5 and 40.
Composure under 55: the animal makes for the best cover in its exhibit away from guests and hides (`hide`) until it is back to 68. Under 35 with no cover
of 0.4 to go to: it paces (`pace`) along the back fence, happiness falls, guests notice and dislike it.

**Sightings**: what a group standing at (x,y) can see within 7 tiles. clarity = fade * barrier view * (1 - planting on the line) * (1 - 0.45*cover at the animal),
fade = 1 - (d/7)^2 * (0.75 - 0.4*min(1, length/1.2)), so large animals carry farther. A hiding animal has 0.35 * (1 - 0.8*cover) in place of the last factor.
Overlook decks add 3 tiles of range and ignore half the planting. An animal counts as seen from a clarity of 0.13.

**Look** (`exhibit.look`): how good a look people have been getting at an exhibit. Each party's best clarity while it stood there, times the herd's poise (1 at a mean
composure of 75, down to 0.2 at 45), averaged over its stay and then over parties, 6% a party. It feeds attendance, below. A yard with 30 viewers in a month and
a look under 14 gets one line in the news saying why, at most twice a year. The same clarity and poise set how much a look lifts a visitor's mood.

**Animal happiness** heads for 0.40 suitability + 0.25 composure + 0.15 hunger/energy/health mean + 0.10 stimulation + 0.10 cleanliness of
the exhibit, minus 18 when sick, minus 0.35 for every point of composure below 55. It closes 13% of the gap a day. Needs decay over days; keepers bring food; dirt
builds up. Below 35 for long, health suffers. Sick animals need the vet (more likely when dirty, unhappy or inbred). Old age and illness are the only
deaths apart from starvation and predation; never graphic.
Breeding: adult pair in one exhibit, both happiness > 65, chance `breed` monthly, less with crowding. One litter at a time. Offspring inherit bold,
coefficient of inbreeding from the pedigree (full sib or parent-offspring = .25, half = .125), which cuts health and fertility.
Escapes: daily tries at the fence, force vs strength*cond, jump vs height, climbs vs climbable under 4 m; unhappy animals try far more often. Also a hole in the
barrier merges the exhibit with the grounds (exhibit id 0) and residents wander out. Danger >= 1 makes guests flee.

**Guests** (src/sim/guests.ts) are groups of 1 to 5 with one mind. They pay admission each, pick targets by utility: needs under threshold
first, then exhibits by appeal (popularity of residents, babies, favourites, novelty, distance), walk on paths, stop at
view spots, look, learn, donate, spend, litter, rest, comment, leave when tired, broke, satisfied or fed up. Mood ends the month as guest
happiness. Seeing an animal clearly and calm raises mood (popularity x clarity); an empty-looking exhibit, pacing,
sick or crowded animals, litter, queues, no toilets, high prices lower it. Thoughts are short, specific, in plain period English, and always name a cause.

**Attendance** (economy.ts `arrivalRate`, groups per day) = show * rating * price * season * marketing * members * press, and nothing while the gate is shut.
- show = 2.9 * pull^0.6, at least 0.8 for the curious. pull adds up, over the species kept, popularity/100 * part(quality/75) * part(look/40, 0.25) * part(herd/groupMin).
  Each species counts once, in the best yard that somebody can walk to from the gate and see into.
- rating = (rating/50)^1.15, at least 0.25.
- price = 1 at the fair price, which is $0.80 + rating/50 + $0.05 a species up to 12. Up to 1.25 when it is free. Over it, e^(-0.6x - 0.45x^2) for x times over: a third at double.
- season by climate: temperate 0.7 winter, 1.25 summer; continental 0.6 and 1.25; coastal 0.75 and 1.3; arid 1.12 and 0.8.
- marketing 1, 1.12, 1.25, 1.4 for $0, 120, 300, 700 a month. members 1.15. press is what letters stir up, multiplied together, at most 1.6.
At most 170 groups are drawn. On a crowded walk each stands for several like it, which pay, eat and count.

**Rating** 0..100 = 0.30 welfare (0.75 mean animal happiness + 0.25 that of the worst yard) + 0.25 variety (100 * (1 - e^(-pull/4)))
+ 0.25 guests (mood, the leaving ones heard loudest) + 0.10 grounds (scenery along the walks, less for filth) + 0.10 mission (0.55 learning + 0.45 conservation).
Every part closes 2.2% of the gap to where it is heading each day: half in a month.

**Staff**: keeper (feeds, cleans land exhibits), aquarist (the same for tanks, plus water quality), vet (heals, sedates and returns escaped animals; keepers can return danger 0 animals),
groundskeeper (sweeps, empties bins, repairs barriers), educator (gives talks at busy exhibits: learning, mood, donations). Wages monthly: 140, 160, 220, 110, 130.
Skill grows with tasks. Assigned staff look after those exhibits only. Service gates: when an enclosure closes a gate is placed automatically on the edge best connected to
a path (staff walk off path if they must). Staff pass through gates; everyone else cannot.

**Tanks**: an enclosure whose whole perimeter is tank_glass fills with water TANK_DEPTH deep. Needs a filtration_plant within 12 tiles, or quality falls.
Aquatic animals live only in tanks. Swim-capable land animals (penguin, polar bear, hippo, capybara, crocodile, otter-likes) want fresh or salt terrain tiles inside a land exhibit.

**Research**: monthly budget levels 0..3 cost $0/250/600/1200 and give 0/10/22/40 points; each research_lab adds 25%. Node costs: tier 1 = 15, 2 = 35, 3 = 70, 4 = 120 points.

**Deep time**: needs a paleo_lab. Expeditions to real fossil sites take months and money and raise `fossils[species]` (0..100). At 100 the species
can be acquired. Recently extinct animals (thylacine, dodo) come from museum specimens.

**Letters** (src/sim/letters.ts, words in src/content/letters.ts): 13 kinds of offer and 16 kinds of request. The same people write again after a year at the soonest and about something else if they can;
the farm sale, the camel, the fort and the foreman come once. The post holds back while 2 letters on the desk could be settled today or 2 requests are in hand (offers may still come), and never goes past 3 of either.
- **The first half year of a new zoo** is there to stop the sag between the tour and the second yard. A zoo is new when nobody lived in it at the start (`state.wild`). Its first letter comes 3 days after the first day
  with somebody in a yard and somebody through the gate, or on day 12 whatever happens. It is always the farm sale: a free pair worth $300 to $800 that is hardy here, can be bought here and is not kept yet, with a place
  held for it. A zoo that could not pay for a plain yard ($600 + $35 a tile) gets the fence for one with it. The next letter comes 7 to 9 days later, then one every 11 to 16 days, and request and offer take strict turns. The requests
  are the ones marked `lesson`, about calm against seen and possible with one yard, for as long as any of them makes sense.
- After that, and in a posting that opens with animals (the Pit, Red Ink), one comes every 14 to 21 days in the first year, 35 to 55 in the second, 50 to 80 after that. A running zoo gets its first on day 12.
- A letter waits 60 days, or 30 when the offer itself has a last day. Letting it lie, or saying no, costs nothing. None is needed to win.
- An offer does what its `gain` says when it is accepted. `preview` of an answer carries a `reason` when there is more to say: which yard an animal goes into, or that it has to wait.
- **Held places.** An offer of animals (`bring` in its rule) can be said yes to without a yard. The letter is then `taken`, with a `task` that says what to close, and is looked at once a day for 90 days. The first closed land yard that is
  empty or holds only their own kind, holds them, and scores 60 or better for space is theirs, and what they cost or bring is booked that day. Whoever was promised first goes first, and a newer yes does not jump the
  line. An empty yard that will not do is explained in the news, once. A swap lets go of the zoo's own animal only when the other arrives: it waits while that one is ill or loose, and is dropped if it is gone. It is dropped too where the
  board forbids the species. When the time is up the letter is `failed`, with no fine and no loss of reputation. While 2 are waiting, no more animals are offered.
- What was given (`data.gift`) fetches no fee from a partner zoo. Taking every animal by mail and sending it on makes less than $300 a year, against $1,680 for a keeper.
- A request is judged once a day until its date. Some count good days (`hold`), which need not be in a row. Meeting it pays; missing it takes 5 points off the guests part of the rating.
- Nothing is asked that cannot be had: `find` in each rule checks research, banned barriers, climate, the scenario's species list, cash for the animals and a plain yard, and for young
  that somebody is born or on the way.
- Pay is scaled by 0.6 + visitors/800 a month, between 0.75 and 2. Publicity shrinks for a busy zoo, to 0.35 of what it does for a small one, and nobody offers more of it while people are talking already (more than 10 percent).
- `state.post` keeps the schedule, publicity, prepaid feed, prepaid plants and fence, the peanut man, and fines to come. In free build, nothing is offered that is only worth dollars.

**Goals and losing**: composure, happiness, quality and learning goals must hold 30 days in a row; a slip of less than a point stops the count, a deeper one starts it again. All goals
have to stand at once. Money below -$2,000 at two month-ends in a row, and deeper than the bank would still lend, loses the scenario. Deadline passed loses. `continue` always available.
A game keeps the deadline and targets it was started with (`state.terms`), whatever a later edition asks for. Saves from the first edition, which had no letters, get the first edition's terms.

## Openings and relics

Every posting opens on a place of its own (src/content/grounds.ts), laid out through the `SetupKit` with ordinary commands, and the camera opens on `ScenarioDef.view`: hayfield and orchard,
a 1928 bear pit, a granite bowl, a railroad halt in the spruce, a bankrupt promenade with nine on the payroll and a $3 gate, salt pans, a walled garden, tar seeps under a mesa, a parking
apron by a rail yard, badlands. Relics (`RELIC_IDS`, 18 props with `relic: true`) are what stood there before. Clearing them is free and pays nothing, they count as scenery and cover while
they stand, and they cannot be bought or put back. They are not in `PROP_IDS`, so the catalog, advice and bots never offer them.

## Balance targets

Held by `test/balance.test.ts`, `test/rules.test.ts` and `test/letters.test.ts`. `BALANCE=1 npm test -- balance` plays every posting (`BALANCE=the_pit` just the one); `CURVES=1 npm test -- rules` prints the exposure table.
- A careful player (test/bots.ts) wins every posting in 40 to 90 percent of the deadline. A novice wins only the first, an exploiter who packs small pens none.
- With the same animals and money, a planted yard set back and seen from one side beats a bare yard ringed by walks and a thicket in happiness, mood, rating and cash. A thicket costs the
  animals next to nothing; everybody else loses by it. A shy species such as the okapi needs a viewing blind before a yard pays.
- Letters pay a careful zoo 2 to 14 percent of its first year's income in cash and up to 9 percent through the gate, and 6 percent or less in each full year after that. Everything the post offers a one-yard
  zoo in a year comes to less than a keeper and a groundskeeper cost.
- No price beats the fair one by enough to matter, and no trick beats running a decent zoo.

Months the careful player took, three runs each with different luck, against the deadline:

| posting | months | deadline |
|---|---|---|
| The First Yard | 2 to 3 | none |
| The Pit | 11 to 22 | 24 |
| No Fences in Sight | 16 to 26 | 36 |
| Long Winter | 24 | 40 |
| Red Ink | 17 to 19 | 30 |
| Low Tide | 25 | 34 |
| Pedigree | 42 to 50 | 60 |
| Tar and Ice | 25 to 27 | 38 |
| Sunday Crowds | 25 to 27 | 36 |
| Deep Time | 30 to 32 | 52 |

## Research tree (ids are fixed)

Available at the start: zebra, ostrich, warthog, capybara, flamingo, peafowl, kangaroo, gray_wolf, bison; split_rail, stockade, chain_link, hedge, stone_wall,
steel_mesh; gravel, asphalt; snack_kiosk, soda_fountain, restroom, first_aid, bench, bin, lamp, drinking_fountain, keeper_station, vet_hospital, research_lab,
lean_to, salt_lick, float_toy; all props except seagrass and the reef_craft, kelp_forest and paleobotany ones.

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
| immersion | design | 4 | blinds, enrichment_2 | composure recovers 25% faster, exhibit planting counts in full as scenery, not by a quarter |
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
| src/content | species, terrain, paths, barriers, props, buildings, research, digs, scenarios, their grounds, the words of letters |
| src/sim | world, derived caches, commands, exhibits, economy, animals, exposure, suitability, paths, guests, staff, letters, save |
| src/render | view, terrain, barriers, overlays, props, buildings, people, animals, kit |
| src/ui | interface |
| src/audio | generative music and sound |
