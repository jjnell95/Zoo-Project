# Zoo Director: design

A classic zoo tycoon game for the browser, in the style of the early-2000s PC originals and their ocean and dinosaur expansions, all in one box.
Build exhibits, adopt animals, keep them happy, please the guests, balance the books.

**What it must feel like.** Somebody who loved those games opens this one and knows within five seconds what it is and what to do: a sunny isometric
zoo with lions, elephants and giraffes in it, families on the paths, four big buttons to build with, and green and red faces over the animals when you place
something. It is a ZOO from the first picture. Never a farm: no hay, barns, crops, windmills or farm fences, and no "yard".

**What we take and what we do not.** The genre's way of playing is free to use, and we follow it closely: draw a fence and it is an exhibit, adopt an animal and drop it in,
match terrain, foliage, rocks, shelter and toys to the species, read the zookeeper's recommendations, watch the faces, hire staff, set prices, fund research, win scenarios or
play freeform. What belongs to Microsoft stays theirs: the name "Zoo Tycoon", its logo, art, icons, sounds, music, scenario names and maps, and text. Never use, copy or trace those. All of ours is made here.

The game's name lives in one place, `src/core/brand.ts`. Change it there and it changes everywhere.

## Player promise

1. It is simple to start: fence, animal, done. Depth comes from making the animals and guests happier.
2. Feedback is instant and plain: faces over the animals, bars in panels, one or two sentences from the zookeeper.
3. Animals are the stars. They are big on the screen, they move, play, sleep, swim and roar, and there is always one in view.
4. Every number shown can be traced to something the player can change.

## Look

The park should read first as a living miniature, then as a place the player can run. The original sketches are `.shots/mock.png` and `.shots/look-0.png`. Compare a change in play using the fixed views in [the visual review](VISUAL-DEVELOPMENT.md), especially at the transition from an overview to a single animal.

**World.** Sunny, saturated, rounded and detailed, like the pre-rendered 3D sprites of 2001 but sharp. Smooth shading (`soften` in kit.ts), textured ground, leafy trees with clumped foliage and
two or three greens, natural rocks, real fur and stripe patterns. True isometric, quarter turns. Animals are drawn larger than life (`drawnSize` in core/bodies.ts: 1.68 * size^0.548 tiles, so a lion is
1.15 tiles long and an elephant 2.1). An adult guest stands about 0.6 tile tall. Buildings are cheerful theme-park and safari architecture: timber, thatch, fieldstone, bright striped awnings, big
sculpted signs on the roof (a giant hot dog, a soda cup, an ice cream), a grand stone-and-timber entrance arch with ZOO on it. Guests dress for a zoo in the early 2000s: T-shirts, shorts, caps,
sundresses, backpacks, strollers, balloons. Outside the fence: a parking lot with ordinary modern cars, a bus stop, park trees. Nothing from 1962 and nothing Googie.

**Interface.** The entrance sign, buttons and panels share a green enamel frame, brass fittings and ivory exhibit plaques, on the title pages and their dialogs as in the park. `src/ui/style.css` lays every part out and gives it a plain base. `src/ui/park.css` comes last, dresses the parts and holds the tokens. A new part takes its colors from them:

- `--iron` `#0b2624` outlines the enamel, the paper and every key.
- `--enamel` with `--cast` is a frame and its brass rim. `--vellum` is the paper inside it.
- `--warm-ink` `#372e21` is text on paper. `--pine` `#164937` is a heading on paper, the label of a selected tab and the plate of a selected item or filter.
- `--gilt` `#ffe4a2` is a title on enamel. `--ivory` `#fff9e4` is lettering on an enamel key or a selected plate. The paper's own ivory is `--cream` `#fff6da`.
- `--key` with `--raised` is an ivory key: plain buttons, tabs, inspector actions, the pause menu. A fine gold highlight and a darker bevel separate its top and foot. `--enamel-key` with `--enamel-raised` is the key to press and the small utility keys. `--brass` with `--pressed` is a key that is down.
- `--ring` `#0676c7` is keyboard focus.

Frames have a 0.4 rem corner, keys 0.22 rem and cards 0.25 rem. Selected tools and portraits carry a check as well as a color change. An item that was in hand when its tab was left comes back with a brass ring and no check: it is marked, not in hand. Keyboard focus has one recipe for every control, a 2 px `--ring` line with a 2 px white band inside it, so that it shows on paper and on enamel. A key that stands free wears both round its outside and keeps its bevel (it hands its shadow over as `--bevel`). A tab, a list item or a cell of a strip, which touch their neighbors, wear the band just inside the edge. A page that only holds the focus for Escape and Tab (a book, a dialog, a popover, the wildlife camera) shows no ring. Keep the playfield unobstructed: a catalog page ends under its content, and only a long list reaches down to the bar. The name of a small key shows on one plaque under the desk, where it covers no key.

Use Lilita One on the two-line entrance sign, the welcome arch and the caption of a postcard. No rule in the style sheets names it. Use Roboto Slab bold (`--plate-font`) for park plaques, page and section headings and key figures: cash, the zoo rating, the admission price and the totals in the book. Use Signika (`--text`) for controls, labels, the live counts in the bar and body copy, bold on a control. Use tabular numbers for live values, sentence case and the park's SVG symbols. Target 4.5 to 1 text contrast, and 3 to 1 for the fill of a meter against its dark slot. Spacing, targets and type are in rem. The park and its dialogs change layout on container queries of `.mm` in rem, so large text gets the roomier arrangement sooner. The title page, the pages chosen from it and the loading screen are fitted to the painting in viewport units with pixel breakpoints, and the root type size steps up on very large screens in pixels. Fine gaps between related keys and wider margins around a group help the player tell their functions apart.

**Layout** in `src/ui` gives each activity a home.

- The left desk in `dock.ts` has four picture keys for Build, Adopt, Buildings and Staff. Below are six shortcuts and fourteen utility keys: Undo, Redo, Copy and Clear; grid and cutaway; zoo status, goals, research and messages; postcard, save, help and options. Pointing at a utility key shows its name at once. Opening the catalogue on desktop folds the desk to a single column and the utility keys to the same three groups, two keys wide. Its tabs cover the shortcuts. The map, department buttons and utility keys stay available.
- The adjacent panel shows portraits, prices in a budgeted zoo, a check on the chosen item and a detailed plaque below. An animal's common and scientific names, biome, space and group needs go together. Lists, goals and news use this space too.
- Each catalogue tab remembers the search, department, sort order, scroll position and last item. Closing Animal facts or Research with Close or Escape restores the tab it came from. Reveal a remembered item on a folded phone sheet and leave its placement tool off. Let the plaque scroll on short screens. Navigating to zoo status or finances ends this return trip.
- Reset clears the department and sort order. Clear search restores the filtered list. Selecting Ancient seas in Ocean takes precedence over a saved dinosaur search. The removal panel always has its own title and no search results.
- The right inspector puts actions below the selected animal, exhibit, guest, staff member or building. For animals the tabs are Status, Advice, Habitat, Family and Guests. On selection, project the animal's oriented bounds and slide the camera enough to clear the panels.
- The middle book holds zoo status, finances, research and species facts. Align each rating with its gauge. Tint the current ledger column and set off the total with a double rule.
- The bottom bar has speed, date, cash, animals, guests, exhibits, staff and rating. Cash opens Money and the rating opens the zoo status from any page; only the one that is already showing shuts it. A line of news appears above it. The diamond map sits above the bar with turn, zoom, overlay and guide controls.

Green and red faces show which items the selected or last hovered exhibit's animals like or dislike, including all the species planned for an empty exhibit. The line 'For <exhibit>' above the list says whose tastes they are, with a key that centers it. It is hidden while there is nobody to speak for. Gauges sit in a dark slot and turn yellow below 70 and red below 45. A tool stays in hand until right-click or Escape. Sex alternates until the player chooses one. Double-click or Pick up lifts an animal, a guest or a member of staff onto the cursor.

At narrow widths the bar trades words for pictures and five stars for one. Below 45 rem wide the picture keys move to the foot with More for the rest, the bar moves to the top with the four speeds across five twelfths of it, and panels rise as sheets. In landscape below 30 rem tall the buttons stay at left and the catalogue opens sideways. Selecting a tool folds away the catalogue and gives it a confirmation card. Opening the catalog moves the picture only when it covers a selected subject that was in view. On a phone held sideways the tool card has two rows, the name with its buttons and one row of options that slides sideways. The key to a layer stays between the panels. On a phone narrower than 45rem and lower than 40rem, the big keys and the second row of the bar step aside while a tool is in hand. Lower than 30rem they also step aside while the page of an animal, a building or an exhibit is open. Done, More or Close brings them back. Upright, the wildlife camera has two rows of keys, each at least 2.5rem wide. Under a finger, paint cans, Close, undo and delete are 2.5rem. With a tool in hand the arrow keys belong to the ground. Less motion also changes the light at once. The map corner has a light key beside the eye. The postcard page and Options show the same four choices.

## Words

Present day, never dated: the calendar reads "March, Year 1". Short, warm, plain American English, in the second person, for a ten-year-old and a parent alike. Say exhibit, path, guests, zookeeper, maintenance worker, tour guide, veterinarian,
marine specialist, adopt. Never yard, walk (for a path), posting, visitors or public (for guests), composure, menagerie, or anything arch, wistful or period. Jokes are fine if a child gets them.

## Time, money

10 ticks per second at 1x (speeds: pause, 1x, 3x, 8x). 20 ticks a day, 30 days a month, 600 ticks a month (1 minute at
1x). Seasons follow the month: Dec-Feb winter, Mar-May spring, Jun-Aug summer, Sep-Nov autumn. No night cycle. Games start in Year 1.
**The sim counts money in tens of dollars** and every amount on the screen goes through `src/core/money.ts`, which multiplies by `DOLLARS` (10). So `cost: 450` is a $4,500 zebra, `price: 0.35` a $3.50 hot dog, and saves from before still
balance. Never print an amount any other way, and in written text (goal labels, briefs) give the amount the player sees. On screen: admission about $12.50, a zookeeper $1,400 a month, a lion $14,000, an elephant $48,000, scenarios start
with $30,000 to $440,000, freeform with up to $500,000 or unlimited.
Refunds: demolishing gives back 100% in the month it was built if undone with undo(), otherwise 50%.

## What makes an animal happy

First and by far most: its exhibit (terrain, foliage, rocks, space, shelter, toys, company), then food, health and a clean exhibit. Some species are also shy and like a quiet corner away from the guests. That used to be the centre of the game.
It is now one line of the zookeeper's advice, and only for the species that care. An ordinary animal in the right habitat is happy with paths on every side of it.

## Systems and formulas

All scores are 0..100, 100 good. The numbers below are the ones in the code. Change both together. `part(x, least)` stands for
`least + (1 - least) * min(1, x)`, with `least` 0.4 unless given.

**Suitability** (src/sim/suitability.ts), how well an exhibit suits a species, 0..100. Weighted parts, and a part that does not apply is left out: terrain 26, plants 15, space 15, friends 12, shelter 8, toys 8, water 7, neighbors 6,
weather 6, rocks 5, hills 3. The weighted mean is then multiplied by `1 - 0.35 * (1 - habitat)`, habitat being terrain and plants alone, and by 0.5 when something in there hunts it. So habitat is the skill: everything else right on a bare lawn comes to about 45.
- terrain: 1 minus half the distance between the actual and the ideal mix, over 0.9. Ground that is no part of the mix counts 1.5 times.
- plants: greenery is `leafOf` (cover times size) per tile, and `idealLeaf` is half of `species.foliage`. Full marks up to 1.5 times the ideal and a bit, much more for jungle species. Past that it is a jungle, and plants from the wrong part of the world cost more than none.
  A bare exhibit still gets 25, so that a wrong plant has something to spoil.
  Past the limits a score only ever gets worse more slowly (`over`, `floored`), so one more wrong tree, or one less, always shows a face, however bad the place is.
- space: tiles / (space + spaceEach * (n - 1)), animals that get along taking half of what they would want alone. shelter: places of an accepted kind. toys: 40 without any, 100 with two they like. hills: 40 on flat ground.
- weather: winter for coldHardy=false without a heated shelter, summer for heatHardy=false without shade or a pool. Tanks: terrain is the floor, water is waterQuality and the right salt.

**Faces** (src/sim/reactions.ts). When a command puts something into an exhibit or takes it out, its residents' suitability is worked out before and after, and 'reaction' says who went up (green) and who went down (red), one event an exhibit and tone however
long the drag. No change, no face. The new suitability holds at once, also while paused. `sim.liking(species, thing)` answers from the catalog, and `sim.liking(species, thing, exhibitId)` for one more of them in there as it is now, by the same sum, so what a ghost promises the face keeps. Something they are fond of but have enough of wears no face in the catalog.

**The zookeeper** (src/sim/advice.ts). `zookeeperSays(sim, { type: 'animal' | 'exhibit', id })` gives up to four sentences, what would add most happiness first, with amounts. `zookeeperTips` gives the same with a `key` for a picture or a button. All parts of the suitability
speak (`SuitabilityPart.advice` below 75, tips below 88), and so do hunger, illness, dirt, a fence that will not hold, and shyness.

A leaf eater with nothing in reach gets a tip after all the others ('Giraffes like to eat from treetops. Plant an umbrella acacia with room to stand beside it.'). It has a gain of 0 and changes no score. The plant named is one that is unlocked, from the right part of the world, and the right height.

**Ready for animals?** (src/sim/readiness.ts) is the list at the top of an exhibit's Advice tab. Every row asks the question the advice, the alarms and the staff ask, in the same words. A part of the suitability is done from 75. Neighbors (`company`) and Group (`social`) appear for live residents and for an explicit group or community plan. A couple of a species that lives alone counts as good enough.

**Plans.** An exhibit keeps its primary species (`intended`), companions (`community`), family preset and individual `groups`. Building a habitat sets the plan. The commands `planFor` and `planGroup` let players change their minds without using an undo step. The four fields stay together through save, undo, restoration and changes to the fence. A split or merge keeps the plan with the part that keeps the exhibit's identity.

`groupForecast` in `src/sim/suitability.ts` accounts for adults and young of every species. The designer, empty exhibit, catalog and adoption preview use this composition. Once the first group arrives, current care follows the actual residents. The arrival preview still includes groups that have yet to move in. Any planned species can arrive first. When the last one leaves, the empty exhibit remembers the plan. A herd consisting entirely of other species clears it.

**Layout** (src/sim/layout.ts) points out trouble spots without applying a separate score penalty. It reads the ground as the animals walk it (`groundOf` in animal-nav.ts) for the current residents or the planned species.

- cut: pieces of at least 4 tiles and one in 25 that are joined only by the ways `bridge` makes over water, rocks or buildings. Under a quarter of the ground it is called a corner. Water does not count for swimmers, and birds that perch in trees fly across.
- door: a shelter whose front opens on a fence, a big rock, water or another building. Animals squeeze in at the side, or cannot get in when another shelter closes the rest.
- `spring` highlights a blocked hot spring. The same warning appears when placing or selecting it, and once when an edit blocks the way.
- crowded: less than half the ground is free to walk on, after the water the species wants.
- quiet: a shy species, and no tile where a family of three at any viewing place would press less than 32.

Tanks have none of these.

**Exposure** (src/sim/exposure.ts). Only shy species need privacy (`isShy`: okapi, snow leopard, red panda, giant anteater, gorilla, giant panda, leopard, thylacine), and they hear about it in one line of advice. Everybody else keeps a third of its flight distance and hardly notices.
For each guest group G near an animal A at distance d (tiles): `pressure = size(G)^0.7 * (1 - (d/F)^1.5) * expose * (1 - 0.85*cover)`, nothing beyond F or 7 tiles. F = flight * (shy ? 1 : 0.33) * (1.35 - 0.7*bold) * (1 - 0.4*habit),
`expose` is the product of the barriers on the line between them, `cover` the cover at the animal plus the planting on the line, at most 1.
Guests inside a viewing_blind's radius count for 3%. A lookout counts only while it is open. Opening or closing one raises `versions.buildings`, so places to stand, range and cover follow at once, and guests on their way to it or inside it go elsewhere. A closed one is named in the readiness list (`shutLookout`) when guests can reach its door, opening it would really show the animals, and no other place guests can reach does. The sum becomes `100 * (1 - e^(-0.6 * sum^0.6))`, so the first party at the fence matters most.
Each animal is looked at every fifth tick. `animal.exposure` closes a third of the gap to that figure, and `composure` (its calm) moves toward `100 - exposure`:
9% of the gap at a time when falling, 2.6% * (1 + 1.5*cover) when recovering. Habit grows by 0.0004 a look while exposure is between 5 and 40.
Calm under 55: the animal makes for the best cover in its exhibit away from guests and hides (`hide`) until it is back to 68. Under 35 with no cover
of 0.4 to go to: it paces (`pace`) along the back fence, happiness falls, guests notice and dislike it.

**Sightings**: what a group standing at (x,y) can see within r = 7 tiles, and up to 5 more for large animals (`carries`: 3 for an elephant, 5 for a Tyrannosaurus). clarity = fade * barrier view * (1 - planting on the line) * (1 - 0.45*cover at the animal),
fade = 1 - (d/r)^2 * (0.75 - 0.4*min(1, length/1.2)). A hiding animal has 0.35 * (1 - 0.8*cover) in place of the last factor.
Overlook decks add 3 tiles of range and ignore half the planting. An animal counts as seen from a clarity of 0.13.

**Look** (`exhibit.look`): how good a look people have been getting at an exhibit. Each party's best clarity while it stood there, times the herd's poise (1 at a mean
calm of 75, down to 0.2 at 45), averaged over its stay and then over parties, 6% a party. It feeds attendance, below, gently. An exhibit with 30 viewers in a month and
a look under 12 gets one line in the news, at most twice a year, with the remedy for what is really in the way: distance, planting or the fence (`whyUnseen`). The same clarity and poise set how much a look lifts a guest's mood.

**Views** (`sim/views.ts`). The layer asks the same functions guests ask when they pick a place to stand: `judge`, `sightThrough`, and `worth` for lookouts that are open or closed. It covers every path tile within 3 tiles of an exhibit that can be reached from the gate. A tile shows the quality of its best view, 0 to 1. It counts as blocked when less than a third of what could be seen from there is left, and the cause is whichever takes more, planting and buildings together or fences. With an exhibit selected it shows that one alone and rings the best spot. Each exhibit is worked out again only when something in or round it changes. The line on the Guests tab (`viewLine`) comes from the same tiles, and adds what is wrong at the moment only when `exhibit.look` is under 28. Whether guests can look in at all is one answer for the readiness list and the Guests tab (`lookIn`). An exhibit can be looked into when little is in the way at the best spot, or when an animal at its ease could be made out on a sixth of the ground, or on 10 tiles, from a place where guests stop (`makesOut`, by the line and the fading of `sightings`). A stockade lets a sliver of light through and still counts as a wall. When something is in the way at the best spot but guests do see in, the row says no more than 'Good enough for now.' When they cannot, it names what is in the way there and does not ask for another path, and the line on the Guests tab stays empty. `test/views-truth.test.ts` draws small zoos by lot and checks the list, the line, the layer and what parties wrote down against one another. While a layer is on, it is worked out again on the first frame after any edit or undo, because a paused zoo is drawn for only a moment.

**Exhibits** carry `stars` (0..5 in halves, once a day: who lives there with young ones counting extra, whether they look happy, how well they are seen, dirt), `built`, `spent` and `spentLast` (fence, ground, plants, shelters, toys, animal food, repairs and upkeep inside the
fence, less refunds) and `donations`. They are "Exhibit 3" or "Tank 2" while empty and "Lion Exhibit" once lions live there, and take a new name when all of the old kind have gone. A name the player gave stays.

**Animal happiness** heads for 0.50 suitability + 0.18 mean of food, energy and health + 0.12 calm + 0.10 stimulation (toys and play) + 0.10 cleanliness of
the exhibit, minus 18 when sick, minus 0.175 for every point of calm below 55. An ordinary animal in the right habitat sits at about 85 with paths on all four sides and a crowd on them, without a single toy. The same animal on a bare lawn sits near 60. It closes 13% of the gap a day. Needs decay over days; keepers bring food; dirt
builds up. Below 35 for long, health suffers. Sick animals need the vet (more likely when dirty, unhappy or inbred). Old age and illness are the only
deaths apart from starvation and predation; never graphic.
Breeding: adult pair in one exhibit, both happiness > 65, chance `breed` monthly, less with crowding. One litter at a time. Offspring inherit bold,
coefficient of inbreeding from the pedigree (full sib or parent-offspring = .25, half = .125), which cuts health and fertility.
Meals: an animal eats when free below hunger 58 and drops everything below 42 (`HUNGRY`, `STARVED`). On dry land the second is raised by
what the walk to the tray will cost, `distance / speed * APPETITE / (TICKS_PER_DAY * STRIDE / 10)`, up to 24, so a slow animal far from its
food is called early enough to arrive before it is starved. On the way it breaks into a run below 40 (`HURRY_FOR_FOOD`). Before, a giant
sloth 10 tiles from a full tray spent 53 of 200 days below 35 and fell to 14. Now it spends none and stays above 40.

Escapes: daily tries at the fence, force vs strength*cond, jump vs height, climbs vs climbable under 4 m; unhappy animals try far more often. Also a hole in the
barrier merges the exhibit with the grounds (exhibit id 0) and residents wander out. Danger >= 1 makes guests flee.

A day out (`src/sim/park-reach.ts`): a visit lasts `outing(exhibits)` ticks, by the number of exhibits up to 42, plus `longWalk()`:
16 ticks for each step the far side lies beyond 45 steps from the gate, up to 1,400. The far side is the path distance, rides included,
that three quarters of the reachable exhibits with animals in them are nearer than. `closingTime()` moves with it, for visits and for trails. Zoos within 45
steps are unchanged. On a 90-exhibit zoo with the far side at 122 steps, parties went from 2.7 exhibits seen to 5.3.

Transport and the far side: rides already count in every route as steps of `(trip + wait) / 4`, so guests take one whenever it is
quicker. On the same 90-exhibit zoo, raising the monorail from 0.61 to 1.5 tiles a tick and the gondola from 0.41 to 0.9 changed
nothing in the far corners and lowered stops per party from 5.3 to 4.2, because the day shortens as the far side comes nearer. What
did work was coverage: one monorail from the gate to the unserved side brought the far side from 122 steps to 97 and left no exhibit
with five parties or fewer in 200 days, where eight had been. Speed is not the lever. A line from the gate to each side is.

Breakouts (`src/sim/emergency.ts`): a loose animal of danger 2 or 3 that does not live in water opens one emergency, however many follow it out.
It is worked out from the animals each tick, never from the code that set them loose. It ends when nobody is out and nobody is on a vet's
trolley for 10 ticks, with one of three endings: caught (staff carried one home), fenced (back behind a fence some other way) or gone (one
did not come back). It is saved as `emergency: { since, out, quiet?, by? }`, announced by the `emergency` event and never by `say()`, draws
no random numbers and changes nothing else, so a park plays out the same with it. The banner (`src/ui/emergency.ts`) reads `breakout()`
directly and is right while the game is paused.

An animal on a vet's trolley belongs to no exhibit until it reaches the one the walk ends in. A walk that crosses another exhibit does not
leave it there, and it is not counted among that exhibit's animals on the way.

The problems list names one fence fault per exhibit: too low, climbable or too weak, for the most dangerous animal with a way out
(`waysOut()`). Tank glass is listed only at condition 4 or less. The repair crew's own limits are separate and unchanged.

**Guests** (src/sim/guests.ts) are groups of 1 to 5 with one mind. They pay admission each, pick targets by utility: needs under threshold
first, then exhibits by appeal (popularity of residents, babies, favourites, novelty, distance), walk on paths, stop at
view spots, look, learn, donate, spend, litter, rest, comment, leave when tired, broke, satisfied or fed up. Mood ends the month as guest
happiness. Seeing an animal clearly and calm raises mood (popularity x clarity); an empty-looking exhibit, pacing,
sick or crowded animals, litter, queues, no toilets, high prices lower it. Thoughts are what families at a zoo say, short, and always tied to a cause.

**Guest passports** (`guest-memory.ts`, `guests.ts`, `ui/passport.ts`). A party keeps the first species or activity that earned each stamp, in order. Three stamps come from real sightings of land, marine and prehistoric animals. The four other stamps come from food and drink, a ride or show, a discovery activity and a souvenir. Guests favor experiences they have yet to try. Their third distinct stamp earns an explorer badge and a mood boost of 6 before scaling. Completing all seven adds another 12. Older saves start with no stamps. The monthly badge count includes each family represented by a party and appears in unlimited play.

**Looking for the animals** (`alongRail()` in `sim/guests.ts`). A party used to stand at one place on the rail and leave if nobody showed there,
though in 78% of those stops an animal was in clear view from another place within twelve steps. Now it walks to the nearest place from which
somebody can be made out, up to 30 steps and twice in a stop. The stop is counted once, on the side where it ends. Over the 18 ready-made parks
stops without a sighting went from 4.7% to 0.4%. Deep exhibits also need a rail near the back: guests see 7 tiles, a little more for a big
animal. Berry Hollow, Cretaceous Rise, Tiger Lagoon and Fossa Ridge had none, and for 13 to 30% of the time nobody in them showed from any path.
`tools/far-rails.ts` gave them one. Neither change does it alone: Coast Redwood went from 18% to 3.7% with both, and stayed above 17% with either.

**Their day so far** (`sim/guest-day.ts`, `ui/guest-day.ts`). A party keeps up to 12 lines about its visit in `visit.day`, oldest first, each written when the thing happens and never worked out afterwards: animals seen, talks, shows, rides, houses, food, drinks, souvenirs, seats, the badge, and what failed with the reason. A line is a short list, `[did, tick, id, of, n, why]`, because hundreds of parties are saved with a dozen of them. Repeats become one line with a count. When there is no room the oldest of the least interesting lines goes, and a failure only when nothing else is left. Nothing in the sim reads the list back and writing it draws no random numbers, so a zoo runs the same with it and without (`test/guest-day.test.ts`). A bad line in a save is dropped, and the rest of the visit is kept. A need that goes unmet has one reason (none there, price, line, too far), and what the party says aloud comes from the same one. The panel shows no dates: a visit runs over several weeks of the calendar, and the order tells the story.

**Rest and talks.** Before the way home, a party with energy under 70 sits down on a free bench within 4 steps, unless the park is packed (more than 85 percent of the party limit). It comes after everything they still meant to see, so it costs no visits. About four families in ten like a live talk: they stop for one when they pass within 10 steps, and they also go over from the fence of an exhibit once they have seen an animal there.

**Attendance** (economy.ts `arrivalRate`, groups per day) = show * rating * price * season * marketing * members * press, and nothing while the gate is shut.
- show = 3 * pull^0.5, at least 0.8 for the curious. pull adds up, over the species kept, popularity/100 * part(quality/75) * part(look/30, 0.6) * part(herd/groupMin).
  Each species counts once, in the best exhibit that somebody can walk to from the gate and see into. Each kind of animal house adds 0.35 * appeal/12, and a stadium with performers 0.8.
- rating = (rating/50)^0.9, at least 0.25.
- price = 1 at the fair price, which is 0.90 + rating/62 + 0.04 a species up to 12, in tens of dollars. Up to 1.25 when it is free. Over it, e^(-0.6x - 0.45x^2) for x times over: a third at double.
- season by climate: temperate 0.7 winter, 1.25 summer; continental 0.6 and 1.25; coastal 0.75 and 1.3; arid 1.12 and 0.8.
- marketing 1, 1.12, 1.25, 1.4 for $0, 120, 300, 700 a month. members 1.15. press is what offers and requests stir up, multiplied together, at most 1.6.
At most 170 groups are drawn. On a crowded path each stands for several like it, which pay, eat and count.

**Rating** 0..100 = 0.30 welfare (0.75 mean animal happiness + 0.25 that of the worst exhibit) + 0.25 variety (100 * (1 - e^(-pull/5.5)))
+ 0.25 guests (mood, the leaving ones heard loudest) + 0.10 grounds (scenery along the paths, less for filth) + 0.10 mission (0.55 learning + 0.45 conservation).
Every part closes 2.2% of the gap to where it is heading each day: half in a month.

**Staff** (ids in brackets): zookeeper (keeper: feeds, cleans land exhibits), marine specialist (aquarist: the same for tanks, plus water quality), veterinarian (vet: heals, sedates and returns escaped animals; zookeepers can return danger 0 animals),
maintenance worker (groundskeeper: sweeps, empties trash cans, repairs fences), tour guide (educator: gives talks at busy exhibits: learning, mood, donations). Wages monthly: 140, 160, 220, 110, 130.
Skill grows with tasks. Assigned staff look after those exhibits only. Service gates: when an enclosure closes a gate is placed automatically on the edge best connected to
a path (staff walk off path if they must). Staff pass through gates; everyone else cannot.

**Tanks**: an enclosure whose whole perimeter is tank_glass fills with water TANK_DEPTH deep. Needs a filtration_plant within 12 tiles, or quality falls.
Aquatic animals live only in tanks. Swim-capable land animals (penguin, polar bear, hippo, capybara, crocodile, otter-likes) want fresh or salt terrain tiles inside a land exhibit.

**Shows** (src/sim/shows.ts). A stadium (role 'show') within 8 tiles of a tank with dolphins, orcas, sea lions or belugas puts on a show of 90 ticks about every ten days. Doors open 110 ticks before and stay open for the first 30, and nobody sets out who cannot be there by then (`lastCall`). Up to six performers that are fit (energy 42, happiness 50,
hunger 30, health 55, calm 40, not sick) get act 'show', go round the deepest part of the tank and leap over 1 tile clear of the water by turns, and all at once at the end. Nobody fit, no show, and the player hears why. Guests pay the ticket price when the show ends and leave happier. If it is called off they leave at once and pay nothing. `building.show` holds the times. The first three performers are drawn in the stadium's own pool, going the same round they swim in their tank (`view-stars.ts`).
**Animal houses** (role 'house') are walk-in attractions: a ticket, some learning, a better mood, once a visit. They need no exhibit and choose guests the way an exhibit does.
A **compost building** pays a little for everything zookeepers clean out of the exhibits.

**Picking guests up** (`moveGuest`, src/sim/trespass.ts). On a path they shrug and walk on. In a tank they get soaked. In an exhibit they climb out again, and with a dangerous animal (danger 2 or more) in there they run for three corners first, chased. A paw that reaches them takes a hat. Nobody is hurt. They want their
money back, leave angry, and it costs 2 points of what guests think of the zoo.

**Awards** (src/content/awards.ts, tests in src/sim/awards.ts): 33 prizes in every game, looked at once a day and given one at a time, each with some cash and some with a lift in what guests think of the zoo. `state.awards`, event 'award'.

**Trophies** (src/sim/trophies.ts): `award_trophy` is free and needs one award won, in free build too. The building field `award` names the award. Each award has one trophy at most, checked when it is placed, changed (`showAward`) and loaded. An award nobody knows, or one that was not won, leaves the plaque blank and stays in the save. Blueprints carry no award. A move and undo keep it. The metal comes from the award's group (`metalOf`).

**Nests** (src/core/nests.ts, src/sim/nests.ts): birds, reptiles and dinosaurs lay once 40% of the pregnancy has passed, on the best tile near cover. `a.nest` is only a place: the day of birth, the litter and survival go by the old rules, the shared random stream is not used, and without a nest the young come beside the parent. `nestHolds` drops one that is flooded, built over or left behind.

**Research**: monthly budget levels 0..3 cost $0/250/600/1200 and give 0/10/22/40 points; each research_lab adds 25%. Node costs: tier 1 = 15, 2 = 35, 3 = 70, 4 = 120 points.

**Fossils**: need a paleo_lab. Expeditions to real fossil sites take months and money and raise `fossils[species]` (0..100). At 100 the species
can be acquired. Recently extinct animals (thylacine, dodo) come from museum specimens.

**Offers and requests** (src/sim/letters.ts, words in src/content/letters.ts; the code and the saves say letter): 8 kinds of offer and 9 kinds of request, from other zoos, a wildlife rescue, a TV crew, a school, a toy company, a vet
college. One to three short sentences, a friendly name, what you get and what it costs, Accept or No thanks. Several ids are older than what they now stand for.
- The first comes on day 27 and then one every 26 to 34 days in the first year, one every 52 to 68 after that. Offers and requests take turns. The same people write again after a year at the soonest, the camel and the maintenance worker once.
  Nobody writes while 2 messages could be settled today or 3 are open. The tutorial zoo is left in peace until a third kind of animal lives there, which is where the tutorial ends, five months at most.
- **The first is always an animal** (`farm_sale`): young, free, one of the five most popular that can be bought here, held by a fence guests can see through, can be kept through the winter (in a heated house if need be) and is not asked for by a goal. If something exciting could move in
  today, it is one of those. A zoo that could not pay for a plain exhibit ($6,000 + $350 a tile) gets the fence with it.
- A message waits 60 days, or 30 when the offer itself has a last day. Letting it lie, or saying no, costs nothing. None is needed to win.
- **Held places.** An offer of animals (`bring` in its rule) can be accepted without an exhibit. It is then `taken`, with a `task` that says what to build, and is looked at once a day for 90 days. The best exhibit that is empty, or holds only their own kind and
  good friends (`mixes`), that holds them and scores 60 or better for space is theirs. An empty one built for a dinosaur the scenario asks for is left alone. Whoever was promised first goes first. An empty exhibit that will not do is explained
  in the news, once. A swap lets go of the zoo's own animal only when the other arrives. When the time is up they go to another zoo, and it costs nothing. While 2 are waiting, no more animals are offered.
- A game from before the rebuild keeps the animals it was promised, told again in today's words (`sortOldMail`). Its other messages and its old news had amounts ten times too small, and go.
- What was given (`data.gift`) fetches no fee from another zoo.
- A request is judged once a day until its date. Some count good days (`hold`), which need not be in a row. Meeting it pays; missing it takes 3 points off the guests part of the rating.
- Nothing is asked that cannot be had: `find` in each rule checks research, banned barriers, climate, the scenario's species list, cash for the animals and a plain exhibit, and for young that somebody is born or on the way.
- Pay is scaled by 0.6 + guests/800 a month, between 0.75 and 2. Publicity shrinks for a busy zoo, to 0.35 of what it does for a small one, and nobody offers more of it while people are talking already (more than 10 percent).
- `state.post` keeps the schedule, publicity and fence already paid for. Prepaid food, plants and the rest of it come only from older saves. In free build, nothing is offered that is only worth dollars. Messages of kinds that no longer exist are dropped when a save loads.

**The tutorial** (src/ui/coach.ts), in Your First Zoo: greet a lion, look at its bars, fence the empty lot, name it, adopt two zebras, ask one how it likes it, savanna grass, six acacias, a shelter, a toy, a zookeeper, a bench and a trash can, watch the
guests and the first donation, one more animal, your goals. The clock runs. A step is done when the zoo says so, so steps done early are passed over and a loaded zoo picks up where it was. What belongs to the player has an id from `state.wild` up. If the exhibit
or its animals go, the tutorial goes back to that step, and skipping a step passes over what depends on it. Texts and targets follow the animals really adopted (`favorites`), so kangaroos are given red dirt. The next control glows (`data-coach`), and over the ground there is a
dashed line round the lot and an arrow at the next spot to click.

**What people say** (src/sim/guest-thoughts.ts): 69 causes and about 450 lines in five voices (child, parent, senior, couple, alone), some of them for one animal or one shop only. Every line has a cause the player can see. `sum` is the line in the zoo status, `gripe` what is left of a complaint on the way home.

**Goals and losing**: composure, happiness, quality and learning goals must hold 30 days in a row; a slip of less than a point stops the count, a deeper one starts it again. All goals
have to stand at once. Money below -$2,000 at two month-ends in a row, and deeper than the bank would still lend, loses the scenario. Deadline passed loses. `continue` always available.
A goal of `animal_happiness` may name a species and a count: then only those animals are looked at, and that many have to be there.
A game keeps the deadline and targets it was started with (`state.terms`), whatever a later edition asks for. Games from before the scenarios were rebuilt start in a real year: they are played to the end on the goals of `FORMER` (scenarios.ts, `terms.old`).
Saves from the first edition, which had no letters, get the first edition's numbers.

## Custom zoos

A new player can go straight from **Custom zoo** to **Blank plot** and **Build first**. Three different files serve different purposes.

- A design stores the map seed, brushes, starting lines and rules. Running the landscape generator over it is deterministic. Each edit has its own undo history before the move into 3D.
- Shore planting follows the finished waterline after hills, paths and stations have been drawn. `banks` is absent in older designs and for **Off**. In **Low plants** and **Wooded**, `shoreline.ts` picks the substrate and plant group by climate, salinity, distance and local patches. The same seed controls the spacing of quarter-tile plants in the survey, relief map and playable park. The gate clearing and hand-painted land stay clear. **Blank plot** resets this choice along with the terrain.
- A building plan keeps an entire park at tick zero. Opening the gates freezes a copy of that park inside the game, starts a fresh ledger and gives the director the stated cash. Editing or playing a gallery entry makes a new park. The played save still owns its progress. **Make a scenario** preserves the planned exhibits and each authored lure course. When copying animals, keep inherited color pairs and breeding choices, including a zero for paused breeding. Clear activity reservations, guest history and accounts.
- A blueprint holds a portable build. Shops, plazas and habitats use the same turn, mirror, preview, cost and undo rules as a rectangle copied from the map.

Goals can run together or in order. A completed stage stays complete when its buildings move. Store the one-time grant with the task and use the goal announcement record for payment, so reloading cannot pay a grant twice.

## Travel and stations

The survey, minimap, rendered guideway, construction price and service timetable all use the same track lengths and curves. Each service has its own vehicles and timetable. Guests walk to a platform, wait for space, travel in a vehicle and resume their journey from the destination stop. The ride is part of admission. Frequency changes how much the zoo spends on the line each month.

The network map shares placement, undo and pricing with the 3D transport tools. It changes how pointer coordinates map to a tile, and borrows the survey artwork for the current terrain. The trip planner checks the candidate viewing paths using the same distance fields as the guests. It splits the chosen route into walks and individual boardings. Each boarding includes an expected wait, and the planner draws intermediate stops and bends on the actual line.

Station coverage counts the shortest walk of at most eight tiles to a usable view of an occupied habitat. It follows the paths, fences and slopes on foot. Another ride cannot extend that distance. The habitat search tries the player's blueprint beside the available path edges on a temporary copy of the park and checks the view again after construction. The actual build is one ordinary blueprint command.

## Openings, maps and relics

**Every built-in scenario opens on a zoo.** Gate, paths, stands, benches, guests and living animals are all in the first picture at 1280 by 800, clear of the buttons and the bar (`test/scenarios.test.ts` measures it). Only the bears and the zoo in debt open
with animals that are badly housed. No two look alike: brick and lions, autumn and empty cages, savanna and moats, snow and log paths, a pier, cherry blossom, birches and a mammoth, plane trees and town houses, jungle and big fences.

- `src/content/scenarios.ts` has the words, goals and terms, easiest first, `DIFFICULTY` names 1 to 5. `src/content/grounds.ts` lays them out, `grounds-kit.ts` has the tools, `grounds-free.ts` the maps of freeform.
- `home(z, ...)` builds a finished exhibit in one call: ground in the shares the first species asks for (main ground, patches, a pond, mud round it), plants, rocks, shelter, toys, fence and animals, scoring 85 or better. `tank(z, ...)` does the same for the sea. `sides` gives
  single sides another fence, `young` adds cubs, `stand` says where the animals are at first.
- The camera stands south-west. Tall things go to the north and east of what should be seen, and stands face south (0) or west (1), or the picture shows their backs. The usual plan: gate at the lower right, plaza behind it, the star exhibit in the middle.
- Tigers and snow leopards clear a glass panel wall: they get iron bars or a moat. A Triceratops walks through a moat.
- `SetupKit.guests(parties, box)` puts people on the paths who are strolling about already when the game opens.
- The first zoo keeps a flat lot of 13 by 10 at (gate.x + 5, gate.y - 13), touching the path on its west and north sides, empty for the tutorial.

**Freeform.** Each of the eight `FREE_MAPS` has three starts. Plaza supplies the entrance area, paths, food, drinks and a restroom. Animals also includes an exhibit and zookeeper. Empty plot keeps the gate and the chosen climate and levels the buildable area. The named options range from 40 to 128 tiles a side. Vast uses the simulation limit of 128. A map code sets the seed. The menu defaults to unlimited funds and all research. Funds and research can be set independently.

**Creative zoo.** `creativeZoo()` in `src/content/creative.ts` opens Suncrest Zoo in May on a tropical map. Six exhibits hold 39 animals from all three collections. Guests can see trained dolphins, ride a train and a wheel or explore the midway. The rest of the 96 × 96 site is available for expansion. Creative and Freeform zoos use the existing `sandbox` save format.

**Editable biomes.** `src/content/regions.ts` connects map biomes with eight soil textures, four landscape brushes, local plant communities and animal suggestions. The optional `region` and sparse `patches` fields in a zoo design preserve version 1 files. A patch changes the local soil and vegetation independently of paths, relief, painted ponds and global weather. Resizing moves the patches with the drawing. The original terrain IDs keep their indices.

**Nature plans.** `src/sim/nature-plans.ts` supplies a fresh enclosure and family group for each of 72 habitats. The habitat designer and the park generators use the same settings. In Wildwood Reserve, `tools/wildwood.ts` builds 15 of the habitats. Previewing a plan leaves the current drawing intact. Editing one keeps the previous draft in memory per simulation. A test regenerates all the portable codes and compares their groups to the live park. The empty map, the staffed opening plan and the live tour share the same river and four districts.

**Zoo tours.** Eighteen parks cover every species. Wildwood Reserve has 49 animals in 15 exhibits on a 72 × 72 site. Fossil Coast opens with 83 animals in 32 habitats, six feeding talks and a beluga show on a 120 × 120 site. Its central river runs from a glacier through marshes to the tide pools. Wild Shores opens with 79 animals, 36 exhibits, six feeding talks and a Commerson’s dolphin show on a 112 × 112 site. Canopy Bird Park opens with 31 birds in 14 habitats and three feeding talks on a 64 × 64 site. The two largest parks each occupy 128 × 128 tiles. A tour starts a fresh, running zoo with all research and unlimited funds. Load game opens the same park paused. Atlas Gardens has 128 habitats in four districts. Lakeside Wildlife Park has 53 exhibits arranged around a lake, four feeding talks and a harbor seal show. The regular habitat planner and simulation build the parks in `tools/coast.ts`, `tools/shores.ts`, `tools/canopy.ts`, `tools/atlas.ts` and `tools/lakeside.ts`. The field guide reads the same portable saves from `src/content` to place the portraits on its maps.

**Whale Coast and Emerald Isles.** [These two parks](ISLANDS.md) introduce 21 species. `tools/island-parks.ts` generates the staffed parks and `tools/landscape-prints.ts --islands` exports their Nature plans. Aquarium lighting belongs to each habitat and travels with it in a blueprint. The water chemistry and care rules stay the same.

The wildlife camera reads the live animal state in `src/core/field-moments.ts`. Inviting an animal checks the same activity rules as its inspector. Each species earns a field star when the player watches its behavior. The album keeps the species IDs in the browser. The park save keeps a separate count of guests who actually saw a whale or predator. Each stop counts people using the rail, up to the number of paid turns when a fee applies. The two challenges use guest visits and care goals, so they can be played again with a full album.

**Willow Bend.** Willow Bend opens with 130 animals of 24 species in 19 exhibits, seven feeding talks and a carousel on a 104 × 104 site. Its river comes down four falls from a tarn to a lake with an island, and one curved main walk goes round the hill. `tools/willow.ts` lays it out with `tools/garden-kit.ts`, which draws curved walks, natural outlines, groves with shade under them and beds, all as ordinary commands. Lakeside gained its Treetop Walk with `tools/treetop-walk.ts`, which runs after `tools/lakeside.ts`.

**Wild Shores.** The Adopt catalog and the Park guide share the living animal groups defined in `src/core/wildlife.ts`. Land includes 159 mammals, 28 reptiles and 60 birds. Ocean includes 29 mammals, 19 sharks and rays, 42 bony fish, 11 invertebrates, three sea turtles and one amphibian. The bowhead whale appears under Whales and Marine mammals. Elasmotherium and Irish elk use the Ice Age filter in the prehistoric collection. The Park guide also matches scientific names. New IDs follow the original 192 so that a habitat variation or group movement derived from an existing ID keeps its seed.

Each snake moves a chain of 16 parts. Travel advances a lateral wave along the spine. A resting snake winds into a coil. Each section follows the rendered terrain triangles and the waterline at a pond bank. Close-up shadows and mouse clicks follow the same joints as the tail and raised hood.

In salt water, the swimming model assigns species-specific depth bands, breathing intervals, groups and resting places. A seahorse can hold a flexible plant. A moray or a wobbegong can wait in ambush. Spider crabs use the tank floor and alternate four supporting legs with each step. The camera hides foreground staff and glass reflections only while following the subject.

A pregnant male seahorse stores the mother’s ID in `damOfYoung`. His pouch stays full through a save, and the family tree keeps both parents even if the mother leaves the park. Nine-banded armadillos have four offspring of the same sex.

**Flight.** The 14 species under Flying birds can fly to 22 kinds of perch, including driftwood. The habitat planner reserves a clear lane between facing branches. Each bird claims one landing site. It can cross open water and turns back or descends if the player changes the route. The flight origin, target and clock are part of the save. The model and the simulation use the same branch coordinates after rotation and scaling. Wing speed varies by species. Eagles, falcons and owls can glide between beats. The wildlife camera makes room for the open wings and moves closer after landing. Zooming manually overrides the automatic adjustment. Open Flight in the Park guide to see airborne birds first.

**Park guide.** Shift + M opens a north-up plan with a directory assembled from the current simulation. The search covers names, exhibits, services and attractions. It links to the inspectors and to the wildlife camera. The camera follows a resident in close-up, clears intervening scenery and restores the old framing on exit. The pencil and Name animal share the same rename command with the group form shown by Name on adoption. Names live in the zoo save and appear in searches, postcards and the Named list.

**Portable saves.** Download zoo and Open zoo file use the same MM1 text as the copy and paste controls. The client reads the selected file locally, limits the size of the file and the decoded data, and validates the park before replacing the current one. The text format can be used to move saves between browsers.

**Habitat planner.** In Adopt, the player chooses a species and switches to Build habitat. `habitatFor` uses a local deterministic seed to lay out a pond, patches of soil, shelter, toys, plants and rocks. The Box plan fits the full starter group and lets the player adjust the width. Natural leaves room for a family. Reserve adds room for mixed exhibits. Gentle hills on flat plots use only free corners away from the water and buildings. The whole plan rotates with R, and F changes the layout. Moving a plan keeps the same design. The planner picks a barrier that can hold the adults with 95% of its original strength. The preview and final command share the layout code. `planHabitat` checks ownership, neighboring fences, research, slopes and the available budget before applying one undoable construction edit. A tank can include a water filter on level, empty ground outside the glass. The planner leaves a path tile between it and the tank and uses an existing open filter if one is within 12 tiles. The next click adopts the animal. A group adoption places a pair or the species' minimum group on separate tiles together. Toys, posts and shelters go first where they cut off no corner, because animals reach a cut-off corner by walking through whatever is in the way.

**Custom habitats.** Choose a group before construction, including compatible species and young animals. The designer uses the same enclosure plan for the model, placement cost and isolated habitat test. Custom terrain is fitted around ponds, shelter foundations and runs so the plan can still be rotated and mirrored. Animal suitability is recalculated for each resident species. For plants, the palette checks the ground types available. The overlay, blueprint and construction tools check the requested tile with `plantingError` in `src/core/roots.ts`. The generator places authored plants on that tile, including legal pond plants. Only the automatic dry planting draws from the spare dry tiles.

**Watching wildlife.** Invitations use ordinary animal plans. A resting animal may refuse an activity. The simulation reserves space before a leap, checks the return path after landscape edits and saves the motion clock. Diving, chasing, feeding and climbing use the animal’s current location and the structures in its exhibit.

**Landscaping.** Fourteen path surfaces, 16 barrier types, 52 ground materials and 214 plant, rock and garden pieces are available. New terrain indices follow the original ones to preserve existing saves. The colors and textures can vary while `soilType` keeps the same ecological preferences. The 13 landscape brushes sample the same world coordinates on each stroke, keep existing paths and buildings clear and respect the salinity needs of existing plants. Each drag is a single terrain command with per-tile materials and one undo. Mix uses a plant’s habitat and water requirements to scatter compatible unlocked plants. The catalog can filter items by biome or use, search by common or scientific name and sort by price or name. A pond is at least three tiles and a lone tile of soil takes the kind around it. Both are worked out from position alone, so strokes still meet without a seam.

**Planting layouts.** A mix can carry a layout: `open`, `grove`, `layered` or `margin` (`src/ui/planting-layout.ts`). A mix without one, or with one the game does not know, plants every tile on its own. A layout is read from slow noise on the map seed, never from the stroke, so overlapping strokes carry on one composition whichever way they are dragged. Trees stand only where a tile beats every neighbor within the least trunk distance. Shrubs gather round the edge of a grove, beds are mostly one kind of plant, and clearings stay open. Beside a path nothing is taller than 0.5 and no tree grows. Along a fence planting is about half as thick. Plants that like wet feet follow the waterline, and lilies leave open water. How much is planted depends on the habitat, not on the layout. `greenery` takes the biome most of the plants belong to and aims for 1.4 times the greenery its land animals like best on average (`idealLeaf`), times 0.85, 1 or 1.25 for light, natural and lush. Every bed has a rank. It is planted when the trees within four tiles and all the beds of higher rank still leave some of that greenery (`due`), so beds thin out under trees and an exhibit of any size comes out about right. At least 40% of it goes to beds, so a grove keeps its undergrowth. Only tiles of the same exhibit are weighed together. Mixes of garden flowers without trees get twice as much outside an exhibit. A stroke adds only what the composition still lacks. When nothing is lacking it goes one step further, about a quarter to a half more the second time, until the ground is full. A new mix needs no tuning, but `npm test -- planting-layout` checks each one against the animals of its habitat, and wants a line saying which habitat that is. The preview shows the price.

**Turning and sizing a plant.** The prop command takes an optional `rot` and `scale` for each item. Without them the seed decides, as before. The turn is kept within one full circle and the size between 0.85 and 1.15, which is nature's own range, so branches still hold birds and trunks still clear their tile. Size is only for show: price, room, cover, shade and appeal go by the kind of plant. Hedge rows stay square and full size so that they meet. Scatter and mixes always vary.

**Drawing paths.** A path is drawn as a Line with one corner, with a Brush that lays every tile the pointer crosses, or as a Plaza from corner to corner (`src/ui/path-draw.ts`). Width applies to the first two. The mode stays in hand from one surface to the next, and each stroke is one command and one undo. The brush steps only from side to side, because guests do not cut corners. While a stroke is drawn, refused tiles are red and the reason is given. Tiles that guests could not reach from the front gate are orange with a dark stripe, and a line of text says so. That is a warning, never a refusal. `cutOff` in `src/sim/paths.ts` works it out with the step rule the walking network is built from. It keeps its own record of what the gate reaches: guests act on `pathRevision`, so a preview must never bring the route cache up to date.

**Smoothing** (`src/sim/smooth.ts`). One stroke moves each corner under the brush by one level at most, toward the average of the eight corners around it, and only when they are more than half a level away on average. Every such move lowers the sum of squared steps between neighbors by a whole number, so repeated strokes come to an end and stop costing money. Corners are taken in four rounds so that no two neighbors move at once. Four neighbors are not enough: along a straight bank the two beside a corner are level with it and hold it in place. Held corners stay put, a move that would leave a step of more than two levels is skipped, and the cost is the usual $60 a corner a level.

**Ready-made places.** The Places tab in Buildings has eight layouts for guests. Each is a plan in `src/content/places.ts`: rows of characters, one a tile, with a legend for the beds, a list of buildings and path furniture, the ways in, and whether the south side is a view. `placeFor` in `src/sim/places.ts` turns the plan, and both the ghost and the `place` command read it. The command is one edit with one price and one undo, and what it builds is ordinary path, plants and furniture. A path already lying where the plan wants one is kept, with whatever stands on it, and is not charged. So is water where the plan has a pond. Anything else in the way refuses the place and marks its tiles. The footprint may vary by two levels, and only foundations and ponds are leveled. A place whose path does not reach the gate is built with a warning. A part that needs research locks the place under that research, and no place needs more than one. Until the player turns it, the ghost picks the turn (planPlace in ui/tools.ts): first one that has an exhibit in view, then one that meets a path. A viewing place without a pond of its own keeps facing the animals when only a path is in the way, and shows the refusal, and it warns when no exhibit is in view. Between equal turns the back of the plan goes north or east, away from the default camera.

Compose a new place like the others. Give it a clear way in and one focal point. Put seats in the shade, facing the view. Keep tall trees at the back (north and east in the plan, because the usual camera looks in from the south-west), never corner to corner with a table, and low planting on the viewing side, repeat two or three kinds of plants, and put a trash can by any food. Use hedge plants for low hedges, not fences, so that a place never closes an exhibit. Check it from at least two sides in the game. A restaurant seats its own diners, so tables need a takeout stand beside them.

**Blueprints.** `takeArea` (`src/sim/blueprint.ts`) reads up to 40 by 40 tiles of the player's own land into a `Blueprint` (`src/core/blueprint.ts`). Whatever is only partly inside stays out: half a building, the fence of half an exhibit, the inside of half a tank. So do the gate and relics. `turnPrint` mirrors and then turns it. `planStamp` (`src/sim/stamp.ts`) sets it down as one edit by the rule each part follows on its own. A part that lies there already is kept and free. Another kind of fence, a building, a path or somebody else's exhibit refuses the whole. Hills come along when the original had any. Otherwise only foundations and ponds are leveled. The `shift` command is the same plan with the source thought away first. What is picked up pays for half of itself, and the ground closes over with what lies around it. The price on a card is what the design costs on bare, level ground, hills included. A blueprint that is locked in a zoo can still be renamed, shared or deleted.

Codes (`blueprint-code.ts`) begin with ZB1., name their parts by id and carry a check. The library holds 48 in the browser. Three editable 24 × 20 districts share path ends and each contains one habitat. Test any single planned habitat from a held blueprint. Pinning a feeding spot after a turn or flip saves that orientation into an independent copy.

**Redo** (`src/sim/redo.ts`). Undo keeps a picture of the moment before. While nothing has happened since, redo restores that exactly. After that it gives the same order again, at today's price and by today's rules. A new edit forgets what was undone. An order that is done again after time has passed finds its building or exhibit by where it stands, because its number may have changed.

A blueprint also carries looks: paint and words of a building, the stain of a fence, and the border of each path tile. In a code they follow the rooms as section 1, written only when there are any, so a plain blueprint has the same code as before. A reader that meets a section it does not know says the code is from a newer version. What can be worked out is never stored. `printZoo` (`src/sim/print-zoo.ts`) turns a blueprint into a small zoo without a clock, so the ghost and the model can ask the same rules for ropes and flowing paths as the real one. The examples are drawn in `tools/starter-prints.ts` with the commands a player has. `node tools/starters.mjs` writes them to `src/content/starters.ts` as codes, and a test keeps the two the same.

**Paint and signs** (src/content/paints.ts, src/sim/paint.ts, src/sim/signs.ts). For show only: nothing in the sim asks what color a thing is.
- `building.paint` is a main color and an accent. For each, null follows the zoo and 'own' is how it was built. `state.colors` is one of eight schemes or a pair of the player's own. `exhibit.stain` is the paint on a whole fence. `building.words` is the player's text on a sign, plain and at most 28 letters. All of them are absent in old saves, which look as they always did.
- The commands `paint`, `zooColors`, `stain` and `signWords` are free, and each is one step of undo.
- A scheme has three pairs and deals them out by what a building is for. Food, houses and shows take the first. Shops, rides and teaching take the third. The rest take the second.
- src/render/models-paint.ts lists, building by building, which of the builder's colors take the main paint and which the accent. Faces in those colors carry a mark in the channel the surface tags use. The vertex shader swaps the color, and each copy brings its two paints in its tint. A new building joins with one row there and its id in `PAINTED`. Roofs keep their lighter and darker shingles. What `whole` keeps, and walls, stone and timber, are never painted.
- An exhibit sign speaks for the nearest exhibit within about two and a half tiles, first the one at its back. Its lettering is Roboto Slab bold. The welcome arch uses Lilita One. All faces share one sheet and one call, and are left out at the plainest distance.

**Drawing curves** (`src/ui/curve.ts`, `brush-shape.ts`). Curve fits one smooth bend, or an S, to the drag. Going back over the way takes the end of the drag back. The brush straightens what strays less than 0.62 tiles and rounds the turns. Whatever is drawn is joined from side to side. The Natural shape follows from the place on the map, so previews hold still and strokes grow together. The brush shape is kept in the browser's settings.

**Borders** (`content/edgings.ts`, `models-edging.ts`, `view-edging.ts`). `world.edging` is an optional layer, saved by name and left out when empty. A path command without `edging` keeps what is there, and null takes it away. A border costs $10 to $30 a tile. It goes with its path for half the money, and nobody in the zoo takes any notice of it.

**Relics** (`RELIC_IDS`, 21 props with `relic: true`) are what an older zoo left behind: empty cages, boarded-up stands, a faded sign, cracked pools and paving, crates, road barriers, rubble, old walls and gateposts; and what a place comes with: cherry trees, street trees, town houses,
pier posts, tar pools, dig tents, marker flags, rock towers, a dinosaur skull. Clearing them is free and pays nothing, they count as scenery and cover while they stand, and they cannot be bought or put back. Several ids are older than what they now stand for (see ids.ts), so
that old saves load. They are not in `PROP_IDS`, so the catalog, advice and bots never offer them.

## Balance targets

Held by `test/balance.test.ts`, `test/rules.test.ts` and `test/letters.test.ts`. `test/words.test.ts` reads every sentence in the source for words we do not use. `BALANCE=1 npm test -- balance` plays every scenario with three kinds of player (`BALANCE=the_pit` just the one); `CURVES=1 npm test -- rules` prints the exposure table.
- A careful player (test/bots.ts) wins every scenario in 30 to 90 percent of the deadline on a typical map, sooner in those for beginners, which leave plenty of time. A novice wins the tutorial and the scenarios for beginners. An exploiter who packs small pens with animals wins nothing.
- Freeform with $500,000 is enough for six good exhibits and more in the first half year. After two years a careful zoo of 20 exhibits earns about $45,000 a month over its costs, the price of one elephant.
- An ordinary animal in the right habitat sits at 75 or better, 85 as a rule, with paths on all four sides and a crowd on them, and at least 12 points better than on a bare lawn (lion, zebra, elephant, giraffe, hippo, camel). Only shy species gain from
  a hedge or a set-back path, and most from a viewing hut (`test/rules.test.ts`).
- Offers and requests pay a careful zoo at most 5 percent of its income. Everything a zoo with one exhibit is offered in a year comes to less than a zookeeper and a maintenance worker cost.
- No price beats the fair one by enough to matter, and no trick beats running a decent zoo.

The table records the months each simulated player took on the default map seeds in the 228-species release. Reproduce the results with `BALANCE=1 npm test -- balance`.

| scenario | level | months | deadline |
|---|---|---|---|
| Your First Zoo | Tutorial | 2 (novice 4) | none |
| Bear Rescue | Beginner | 8 (novice 7) | 20 |
| Safari Without Fences | Beginner | 9 (novice 9) | 22 |
| Big Cat Country | Intermediate | 11 | 26 |
| Snow Zoo | Intermediate | 18 | 34 |
| Zoo in Debt | Intermediate | 22 | 32 |
| Ocean Park | Intermediate | 15 | 32 |
| Into the Rainforest | Intermediate | 17 | 34 |
| Downtown Zoo | Advanced | 14 | 28 |
| Rare Babies | Advanced | 30 | 54 |
| Shark Cove | Advanced | 14 | 34 |
| Ice Age Zoo | Advanced | 21 | 38 |
| Dinosaur Park | Expert | 26 | 52 |

## Buildings, fences and paths

The 105 building models include the entrance, guest amenities, attractions, shelters, equipment and toys. `models-midway.ts`, `models-fair.ts` and `models-park.ts` contain the new designs. The Wildlife Express runs on a fixed circular track within its own footprint. Its spinning model and the riders share a set of seat positions, as do the Safari wheel and Turtle twirl. A Treehouse lookout functions like a viewing platform. The Ocean tunnel is a walk-in attraction.

Theme-park safari, all of it: log posts, plank and cabin walls, fieldstone feet, thatch or shingle roofs, striped awnings. **Every building wears a sign you can name from across the map without a label**, a thing and not a word:
hot dog, soda cup, ice cream cone, popcorn tub, burger, present, white cross, restroom figures, a yellow i, a globe, a flask, a bucket of dinner, a hatching dinosaur. The walk-in houses are the biggest jokes of all: a snake over the reptile house,
a ladybug that is the insect house, a gorilla on the thatch, a netted dome of parrots. The front gate is a stone and log arch with ZOO on both faces and a ticket booth each side; it alone may be drawn wider than its footprint.

- The builder's kit is `models-parts.ts` (colours `C`, `planks`, `cabin`, `fieldstone`, `roof`, `gable`, `awning`, `canopy`, `pane`, `door`, `flag`, `planter`). Then `models-food.ts` (the giant food), `models-venues.ts` (gate, food, shops, carousel), `models-shows.ts` (stadium, theater,
  hut, platform), `models-houses.ts` (walk-in houses, Discovery Center), `models-works.ts` (service, furniture, statues), `models-toys.ts` (shelters, toys), `models-garden.ts` (flower beds, topiary), `models-barriers.ts`.
- `models-beasts.ts` uses the procedural animal drawings for statues, topiary, plush and carousel mounts. These small ornaments stay within their existing geometry budgets.
- The Rainforest Cafe is the first authored building. Its tile coordinates, height, entrances and 12 seat positions still come from the game. Its 3 × 2 terrace, open counter and thatch give a guest a believable route to a table. The facade, sides and kitchen should all read as occupied spaces from a quarter turn away. The single resolved body takes the existing material, footprint, cutaway and distance passes.
- Sizes: an adult is 0.6 tall, so a door is 0.72 or more, a counter 0.39 and a seat 0.2. Shelters fit the drawn animals: a cave mouth takes a lion, the elephant house a giraffe. `BuildingDef.height` is the height of the model. Below 0.8 nothing sticks out more than 0.18 past the footprint, above it
  a sign may hang 0.36 over (`test/models.test.ts`). At most 5,000 triangles for one tile, 10,000 for four, 14,000 for nine.
- `whole(q, ...)` marks a sign that plain copies for far away must leave alone. Little flat faces are laid as a `fan`, which survives being made plain. Seats for guests are in `models-seats.ts`, worked out from the numbers that draw them.
- Fences are drawn 0.3 tile to the metre. Every one has the same door for zookeepers: log frame and a green sign with a paw. `BARRIER_IDS` starts with the chain link fence, the classic, then goes by price. Saves name their ids, so that order may change. `PATH_IDS` may only grow at the end: the ground
  shader counts on it. Some ids are older than what they now stand for: steel_mesh is the iron bars, split_rail post and rope, heavy_timber logs, rampart the dinosaur fence, gravel the dirt path, terrazzo the patterned tile, great_barn the elephant house, hide_box the burrow.

## Animals

`src/content/species.ts` assembles 423 entries from the species files in `src/content`. The catalog groups them into 247 land animals, 105 aquatic animals, 67 prehistoric or recently extinct species and four cryptids. Cryptids have the `MYTH` status and no release points. Fossil expeditions visit 48 dig sites. `fact` is one surprising detail and `designNote` gives a short piece of zookeeper advice.

- **Drawing.** A rig is a handful of stations in metres (`animals-<group>.ts`). `Shape` (animals-rig.ts) runs curves through them: up close every form is round, colors run into one another over a few degrees (`soft`), markings follow
  the surface and take its light, `lock` lays hair and feathers. The same drawing comes out as a few flat facets for copies seen from further off and for shadows (`userData.rough`). The close models keep toes, claws, eye details and whiskers.
  `Plan.skin` says hair, hide or wet, which the herd's shader (view-herd.ts) gives streaks, creases or shine. `tools/patterns.mjs` and `tools/coats.mjs` generate the coat patterns and fine surface detail. The shader uses coordinates from the resting pose so the markings move with the skin. Low uses a 1280 × 1536 sheet. High selects 2560 × 3072 on supported devices. Automatic starts with the smaller sheet and upgrades for patterned animals in the wildlife camera or a large preview. The studio and the park share one active sheet. See [habitat review and measurements](HABITAT-REVIEW.md).
- **Authored close-ups.** `asset-registry.ts` resolves a game ID to a drawing. The giraffe is the first skinned GLB. It uses the herd's movement, scale, life stage and terrain contacts. The same joints drive a painted body, ears, jaw, blinking eyes and tail brush. At 122 projected pixels high the near model takes over and stays until the animal drops below 104 pixels. The near mesh and the instanced animal never draw together. Posed bounds support picking and keep the inspector clear of the head and legs. See the [artist's guide](../tools/blender/README.md).
- **Weight and motion.** A four-legged walk transfers weight between the loaded sides of the body before solving the ankles. The neck leads a turn and the tail follows. Chest expansion keeps the same phase as the animal falls asleep. A foot in the shallows leaves a small ring. A swimming mammal leaves a wider wake at the surface. All ripple emission is local to the renderer and stops with movement or a pause.
- **Sleep.** Use the same side for the resting cheek, forepaw, tail and opening camera angle. A long-bodied cat or dog can bow the waist between the shoulders and rump. Ease the bend out on rising. Stout and short-tailed species keep their own rest poses. Scale the fold from the rig so a long brush rests beside the animal without lifting it off the ground.
- **Eating leaves.** An animal with the diet `browser` picks a plant with leaves at the height of its mouth (`src/core/browse.ts`) and a place beside it (`src/sim/animal-browse.ts`): clear ground inside the exhibit, room for its whole body, nose to the trunk, off the food pile and clear of everybody else. `CROWNS` says where the leaves are on each tree, `MOUTHS` how high each mouth or trunk gets and how far ahead of the body it is, `COWS` how much smaller a female is. All three are measured from the drawings, and `npm test -- browse` says so when one has changed. A new tree or a new leaf eater needs a row. The bite is taken at about 0.8 of the greatest reach, never above 0.96 of it, and animals that reach over 1.3 tiles do not stoop below 0.35 of it. Nothing new is saved: while it eats, `tx` and `ty` are the foot of the plant, and `leavesFor` works out the rest for the sim and the renderer. `Rig.aim` bends the neck, holds out the trunk or rears the body to that height. Rocks, garden ornaments, fossils, dead trees, spiny cacti and tank and tidal plants are not food. With no leaves in reach it eats beside a plant without a trunk, or on the grass. Climbers that cannot reach a crown sit at the foot of the tree. Other diets are as before.
- **Wildlife portraits.** Centre a wader on the visible body as its waterline changes. Keep park symbols out of the wildlife camera and postcards. The short neck of each penguin follows the chest through a breath, so raising the bill leaves a continuous line of feathers from the shoulders to the nape. Let close models and placement portraits share the same markings and proportions.
- **Prehistoric motion.** Dinosaur feet track the ground during each stride, with the tail balancing the movement. In water, `core/strokes.ts` keeps the simulation and animation in phase through a power stroke and glide. The renderer blends adjacent rotations across each neck and tail joint in `animals-skin.ts` and applies the same deformation to the shadow. Bottlenose and Pacific white-sided dolphins also use a continuous skin. Keep the shared cross sections aligned through growth, turning and the whole stroke.
- **Size and ground.** `core/bodies.ts` holds the drawn length and, per species, how far the body reaches ahead, behind and to the side. The sim keeps that body inside fences (`keepIn`, absolute), eased off big rocks and shelters, and out of
  its neighbors (`keepOff`, half each). Starving animals mind neither. A test fails when a drawing and its measures part. An animal at rest looks where its body lies every fourth tick, or while it is being moved, and `tight` and `stem` in `land()` (animal-nav.ts) say at one look that there is nothing near to mind: this runs for every pair of neighbors, so keep it cheap. Step length is 1.35 times `speed`, to suit the drawn size.
- **Faces.** Cats have a broad nose with a line under it, bears and dogs a black button, apes eyes that look straight ahead (`facing`). Below about 90 page pixels a tile animals are drawn a little larger (`fromAfar`). The first animal of an opening roars as the zoo opens. The tyrannosaur has offset tooth rows and a narrow fold of skin inside the jaw. Keep the teeth inside the lips at rest and the lower jaw under the skull during a roar.
- **Doing things.** Acts beyond the everyday ones: `roar` (roar, trumpet, howl, chest beat; its own kind answer), `roll`, `groom`, `rear`, `show`. How fond each species is of what: the tables at the top of animal-mind.ts. Hoofed animals sleep with their legs folded and the head up (`chin`): stretched out flat they look dead. Friends chase each other
  (`romp`), the young go where their mother goes (`follow`), cats and ibex lie on sandstone slabs and ice shelves (`perch`), and dolphins, orcas, sea lions, mantas and now and then a great white leap clear of the water in play. In a show each leap
  is plain, a spin or a walk on the tail (`trick` in animals-motion.ts).

- **One skin.** Parts are drawn apart and joined once per drawing (`animals-weld.ts`). Beside a seam both forms are drawn out into a fillet and share normals, and shades of one color run together. Coats that differ still meet in a line. `Rig.drawn` keeps the parts as drawn. Ears, jaws, wings, horns and fins keep their edges, and swimmers and snakes are left alone.
- **Legs bend.** In `animals-skin.ts` the top of a thigh stays with the flank, and knee and ankle share one blend on both sides, for mammals and dinosaurs. Birds, lizards and crocodiles keep rigid legs. A part has room for two joints, so a new link needs a free place.
- **The close drawing.** In the wildlife camera the herd draws a version with 1.7 times the corners round each form and cuts the seams finer (`Shape.detail`, `CLOSE` in view-herd.ts). It is made a few milliseconds a frame, for up to about a dozen animals, and only where shadows are on. The everyday drawing keeps its 6,200 triangles.
- **Hands, paws and eyes.** `hand` on a `pawLeg` gives fingers and a thumb (`animals-primate.ts`), and `toes` with `claw` gives pads and claws. `Shape.orb` sets a round eye wherever a line leaves the face, and it closes to one line over skin of the right color. Use it for faces that look forward.
- **Long hair.** `pelt` in `animals-pelt.ts` grows locks out of whatever has been drawn so far: evenly spread, the same every time, mirrored on a body in the middle, in the color of the skin under them. Give it the way the hair runs (`flow`), its length, how far it stands off (`lift`) and how far it hangs (`hang`). `n`, `close` and `far` are the numbers of locks at the three distances. Locks are one-sided (`Shape.thin`), so twice as many fit the budget. Say `loose` for hair that can be seen from behind. Hair does not count in the measures of the body (`Shape.girth`), so the simulation's sizes stay those of the bare animal.
- **Wrists.** A front leg with an `ankle` and a `foot`, on an animal with `plan.hand`, is a hand that turns. Sitting (`sit: 'squat'`), it lies on the knee; eating, it bends to the mouth. The sleep style `huddle` is sitting up with the head bowed. `plan.tuck` says where a squatting animal sets its feet. `small` on `hand` is for hands no larger than a leaf.
- **Left legs.** A welded left part keeps its own `rough` drawing. Borrowing the right one's points a sprawled leg into the body.
- **Cats.** `SpeciesDef.cat` marks the cat family. Big Cat Country allows every species that has it, so a new cat only needs the flag.
- **Voices.** `MUTE` lists animals that never call. `verse` in `voices.ts` lets siamangs go on singing by turns while the act lasts.
- **Ropes are worked out, never saved.** src/sim/treetops.ts derives them from the posts and trees that stand there, cached until something is built or removed. A rope needs both ends in one exhibit, at most 5.25 tiles apart, with no fence, tall building, rock, tree, tall plant or rising ground in the way. A post ties to at most three trees. If two posts are already joined by way of a third between them, no extra rope is added. The picture makes new ropes only for an exhibit whose ropes hang differently. An animal whose posts all lose their open ground drops softly to the floor and goes to eat, and the Ropes score needs at least one post with dry, open ground beside it. On the ropes and in a tank an animal counts the way to its food (`haul` in animal-mind.ts) and sets out sooner when that is far.
- **An animal's place comes from one small field.** `aloft` holds the way (up, down, deck, rope or ride), the stop it is at, the stop ahead, and how far along it is. Position, height and heading all follow from it, so a save made mid-swing resumes mid-swing. It is checked every tick. If a post or rope is gone, the animal comes down softly. Bad values in a save are dropped.
- **Scoring.** Treetop species have a Ropes part in place of Toys, with weight 18. No other species gets that part, and their scores have no new rule. For them, the new posts only take up room.
- **Drawing.** Hands, feet, claws and tail are placed on the same rope curve the simulation uses. Moving from one hold to the next blends over 0.28 seconds, or 1.5 for the sloth.
- **Guests' favorites.** Species added after the first 252 take a small share of each random draw, so older parks change as little as possible when animals are added.
- **Habits.** `src/sim/animal-habits.ts` holds what single species are known for. `habits` adds choices to `decide()` and draws no random numbers for anybody else. `warned` makes a porcupine turn its back and rattle. A Pallas's cat uses the plan `peer`. Soaking is the act `enrich` on the tiles of a hot spring, so saves need nothing new.
- **Hot spring.** `core/springs.ts` holds the size of the pool, the six seats and how deep the feet go, shared by the simulation, the model (`models-springs.ts`) and the moving water, steam and snow (`view-springs.ts`). Only bathers enter the pool. Macaques need one open dry tile beside any side. Capybaras can also swim in from shore. Big rocks and fences block access, and a diagonal gap is too narrow. The animals choose among accessible springs and only those count toward enrichment. The wildlife camera never fades the spring.
- **Eyelids.** Faces with forward-looking eyes can have a part named `lids`, worked by `droop`. The shader's own blink is then switched off.
- **Small drawings.** `Shape.grain` is the smallest piece of a marking that is kept. Lower it for an animal drawn the size of a cat, or its pupils come out ragged.
- **At the water's edge.** `src/sim/animal-shore.ts` says who fishes in company and what comes ashore afterwards. Whoever is free forms a line across the pool and drives to the far side with the two ends ahead. There is one line to a pool, and it needs three tiles of water for each animal, so a longer reach makes room for a longer line. Afterwards giant otters carry a fish to an open stretch of bank and pelicans dry their wings there. The plans `fish`, `catch` and `dry` are saved with the animal. `src/render/animals-dips.ts` reads diving, scooping and looking round from the clock. None of that is saved and the simulation never hears of it, and a flock scoops at the same moment because it shares the clock. A diver goes no deeper than the shallowest water under its length. `Plan.stroke` runs after the legs are solved, for forefeet that row. Wet fur is darker and dries over several seconds.

## Research tree (ids are fixed)

The following items can be bought without research, along with the plants, garden pieces and rocks outside the table. Scenarios can limit species further.

jackrabbit, gambels_quail, zebra, ostrich, flamingo, gray_wolf, bison, gazelle, wildebeest, giraffe, camel, lion, brown_bear, red_fox, alpaca, red_deer, prairie_dog, emu, wild_horse, impala, wallaby, beaver, scarlet_ibis, barn_owl, echidna, mole_rat, american_kestrel, brown_pelican, box_turtle, jackalope, refill_station, mist_arch, orchard_cart, forest_table, quiet_garden, trail_lodge, snack_kiosk, soda_fountain, popcorn_cart, restroom, first_aid, picnic_table, bench, bin, lamp, drinking_fountain, flag_pole, lion_statue, playground, pretzel_cart, lemonade, gazebo, family_room, trail_sign, petting_farm, rock_falls, cotton_candy, taco_truck, smoothie, umbrella_cart, picnic_pavilion, washrooms, tea_garden, nursery, koi, flower_arch, keeper_station, vet_hospital, research_lab, compost, lean_to, rock_den, heated_house, salt_lick, scent_post, float_toy, concrete, gravel, asphalt, flagstones, endgrain, chain_link, split_rail, stockade, hedge, steel_mesh, stone_wall.

The ids are older than some of the names (heavy_engineering is "Extra-strong fences"). Every node can be reached, everything for sale belongs to a node or to nobody, and an animal never comes before a fence that holds it (test/species.test.ts, test/zoo-classic.test.ts).

| id | name | track | tier | needs | unlocks |
|---|---|---|---|---|---|
| grasslands | More savanna animals | husbandry | 1 |  | gerenuk, crested_porcupine, warthog, cheetah, pronghorn, white_rhino, gemsbok, hyena, meerkat, painted_dog, crowned_crane, fennec, aardvark, kudu, scimitar_oryx, grevy, saiga, maned_wolf, secretary_bird, peregrine, ground_pangolin, kestrel, ringtail |
| forest_floor | Forest animals | husbandry | 1 |  | capybara, peafowl, lemur, okapi, giant_anteater, red_panda, black_bear, mandrill, raccoon, tapir, cassowary, bongo, sun_bear, tasmanian_devil, koala, pygmy_hippo, spectacled_bear, wombat, river_otter, shoebill, macaw, hyacinth, cockatoo, lorikeet, toucan, hornbill, kookaburra, kingfisher, bald_eagle, golden_lion_tamarin, two_toed_sloth, platypus, pelican, crab_raccoon, california_condor, australian_pelican, kiwi, sasquatch, blue_footed_booby |
| big_cats | Big cats | husbandry | 1 |  | tiger, jaguar, leopard, black_panther, cougar, clouded_leopard, caracal, serval, ocelot, amur_leopard, bobcat |
| keeper_training | Staff training | husbandry | 1 |  | staff skill grows twice as fast |
| giants | Elephants and hippos | husbandry | 2 | heavy_engineering | elephant, hippo, asian_elephant, indian_rhino, buffalo, black_rhino, javan_rhino, sumatran_rhino |
| primates | Gorillas and other apes | husbandry | 2 | forest_floor | gorilla, orangutan, chimpanzee, red_ruffed, patas, hamadryas_baboon, primate_house, siamang, spider_monkey |
| cold_country | Animals of the cold | husbandry | 2 | forest_floor | moose, snow_leopard, penguin, polar_bear, ibex, emperor_penguin, lynx, caribou, musk_ox, yak, markhor, arctic_fox, puffin, snowy_owl, eagle_owl, pallas_cat, japanese_macaque, hot_spring, andean_condor, yeti |
| reptile_house | Reptiles | husbandry | 2 | grasslands | crocodile, komodo_dragon, giant_tortoise, alligator, gharial, marine_iguana, reptile_house, tuatara, thorny_devil, jacksons_chameleon, emerald_boa, gaboon_viper, mata_mata, spectacled_caiman, saltwater_crocodile |
| preventive_medicine | Better medicine | husbandry | 2 | keeper_training | half as much illness |
| studbooks | Animal families | husbandry | 3 | preventive_medicine | breeding +30%, release value +50% |
| bamboo_programme | Giant pandas | husbandry | 3 | primates | giant_panda |
| natural_barriers | Moats and bamboo fences | design | 1 |  | bamboo_screen, moat |
| glasshouse | Glass walls | design | 1 |  | concrete_wall, glass_wall |
| heavy_engineering | Extra-strong fences | design | 1 |  | electric, heavy_timber |
| shelter_design | Better shelters | design | 1 |  | nest_platform, great_barn |
| enrichment_1 | Toys | design | 1 |  | toy_ball, hide_box, puzzle_feeder, tire_swing, treetop_tower |
| blinds | Viewing huts and platforms | design | 2 | natural_barriers | viewing_blind, overlook_deck, tree_house, high_walk |
| enrichment_2 | More toys and treats | design | 2 | enrichment_1 | ice_block, basking_lamp, mud_wallow, climbing_frame |
| immersion | Natural exhibits | design | 3 | blinds, enrichment_2 | calm recovers 25% faster, plants inside exhibits count in full as scenery, not by a quarter |
| menus | Better food | hospitality | 1 |  | ice_cream_cart, cafeteria, rainforest_cafe, pizza_stand, coffee, noodle_house, fish_chips |
| souvenirs | Souvenirs | hospitality | 1 |  | gift_shop, balloon_cart, photo_booth, face_paint, safari_hats |
| fine_paving | Nicer paths | hospitality | 1 |  | brick, cobblestone, boardwalk, terrazzo, terracotta, seaglass, fossil_walk |
| interpretation | Learning about animals | hospitality | 2 | souvenirs | insect_house, education_pavilion, info_booth, butterfly_dome, sponsor, bat_cave |
| amusements | Rides and decorations | hospitality | 2 | menus | aviary, carousel, sculpture, fountain, ferris_wheel, turtle_twirl, splash_pad, wildlife_express, swan_lake, bee_flight, balloon_safari |
| members | Zoo membership | hospitality | 3 | interpretation, amusements | attendance +15% |
| saltwater | Ocean animals | marine | 1 |  | sea_lion, sea_turtle, reef_shark, manatee, leatherback, dugong, lemon_shark, moon_jelly, touch_pool, whale_fountain, lighthouse, filtration_plant, tank_glass, seagrass, sponge, giant_clam, bladderwrack, sea_lettuce, mermaid_fan, barrel_sponge, axolotl, nessie, coral_nursery, blue_sponge, turtle_grass |
| kelp_forest | Kelp forest | marine | 2 | saltwater | sea_otter, walrus, ribbon_seal, harbor_seal, leopard_seal, elephant_seal, current_jet, kelp, ribbon_kelp, leafy_seadragon |
| reef_craft | Coral reef | marine | 2 | saltwater | manta_ray, octopus, sunfish, sawfish, eagle_ray, zebra_shark, bluespot, lionfish, nautilus, clownfish, blue_tang, emperor_angelfish, powder_blue_tang, foxface, firefish, sixline_wrasse, banggai_cardinal, reef_tunnel, staghorn_coral, brain_coral, sea_fan, plate_coral, anemone, black_coral, sea_whip, table_coral, organ_pipe, sun_coral, bubble_coral, frogfish, elkhorn_coral, pillar_coral, lettuce_coral, sea_plume, button_polyps, rose_anemone, feather_star, coral_knoll, coral_bridge, sea_lace |
| keeper_talks | Animal shows | marine | 2 | saltwater | show_stadium, amphitheater, encounter |
| open_ocean | Dolphins and whales | marine | 3 | kelp_forest, reef_craft | dolphin, beluga, hammerhead, orca, great_white, whale_shark, narwhal, marlin, humpback, tiger_shark, pacific_dolphin, bluefin, vaquita, sperm_whale, thresher, giant_squid, anglerfish |
| fieldwork | Fossil digs | deeptime | 1 |  | fossil_pit, fossil_arch, fossil_store, pan_mine, mammoth_statue, paleo_lab, first dig sites, fossil_gallery |
| paleobotany | Prehistoric plants | deeptime | 2 | fieldwork | cycad, monkey_puzzle, horsetail, ginkgo, dawn_redwood, lycopod, seed_fern |
| lost_worlds | Ice age animals | deeptime | 2 | fieldwork | mammoth, woolly_rhino, smilodon, megatherium, thylacine, dodo (also require complete fossils) |
| mesozoic | Dinosaurs | deeptime | 3 | lost_worlds, heavy_engineering | triceratops, stegosaurus, parasaurolophus, ankylosaurus, velociraptor, styracosaurus, pachycephalosaurus, kentrosaurus, dilophosaurus, iguanodon, protoceratops, dimetrodon, utahraptor, corythosaurus, edmontonia, centrosaurus, plateosaurus, ceratosaurus, gallimimus, citipati, shunosaurus, borealopelta, pachyrhinosaurus, lambeosaurus, psittacosaurus, rampart (also require complete fossils) |
| apex | The biggest dinosaurs | deeptime | 4 | mesozoic, saltwater | tyrannosaurus, diplodocus, spinosaurus, brachiosaurus, elasmosaurus, carnotaurus, amargasaurus, mosasaurus, megalodon, allosaurus, therizinosaurus, ichthyosaurus, giganotosaurus, baryonyx, argentinosaurus, liopleurodon, dunkleosteus, acrocanthosaurus, yutyrannus, deinocheirus, apatosaurus, archelon, plesiosaurus, tylosaurus, shonisaurus, basilosaurus, livyatan, helicoprion, xiphactinus, leedsichthys, asteroceras, anomalocaris, eurypterus (also require complete fossils) |

## How the world is drawn

- **Leaves** (`view-texture.ts`, `models-foliage.ts`). The game draws a sheet of 36 leaf, flower and reef shapes at startup. `models-arboretum.ts`, `models-understory.ts` and `models-reef.ts` add the larger trees, ground plants and underwater forms. A plant is a
  `Plant` (a `Kit`): solid wood plus `bunch` (one picture at a point) and `frond` (a picture bent along a line). Both turn to face the eye in the vertex shader, the lamp's eye included, and carry the normals of the round crown they stand for.
  `crown` covers leaf masses with them round a dark heart. Colors are three tones, `ramp` goes from the shaded to the lit one. Plain copies for distance (`view-lite.ts`) leave out whole bunches and widen the rest.
  A material that may meet a leaf goes through `leafy`, and `sampled` gives it soft edges without letting the page shine through.
- **Materials.** `view-surface.ts` samples a local array of 24 photographic textures. Its first 16 layers cover grasses, forest floors, sand, soil, snow, rock and bark. The other eight supply the grain of timber, roof coverings, stone walls and plaster. See [Habitat materials](../src/render/SURFACES.md) for credits and instructions to rebuild the sheet.
- **Ground** (`view-ground.ts`). Every kind has a picture, a strength and two colors from `content/terrain.ts`. Where two meet, the one that stands taller shows through first, so edges are tufted. Banks of two levels or more turn to rock.
  Snow lies thinner inside exhibits, so the ground an animal needs can always be told.
  At animal height, finer grain follows the world coordinates of each material. The close layer affects colour only. Zooming must keep the same banks, footing and simulation boundaries. Individual stones in a fence show mineral grain within their modelled joints.
- **Terrain.** The plant canopy affects leaf litter, turf and moss in each edited block. Keep the coverage bits in the tile texture separate from mowing and tank flags. Steep terrain and rock dens share a cracked stone texture that projects in three directions. Forest color and lichen break up long patches without new texture files.
- **Depth.** The warm directional key and cool sky leave the shaded side legible. Low, soft contact shadows at hooves, trunks and buildings meet the terrain. Clumps grow in drifts, with extra blades and flowers visible close to the ground. Keep them clear of paths, buildings, glass and the sampled slope of a moat. Split leaves, fern ribs and a low forest floor identify the tropics. Spreading acacias and the broad, fluted bases of baobabs identify the dry plains.
- **Water.** The pond and terrain share the same shoreline field. In Wildlife camera the watched swimmer and up to three nearby swimmers bend the surface and part floating leaves at their own pond height. A dive hides the bow wave and a paused clock holds the wave phase. Mud shows through in shallows. Rushes, small rocks and ripples break up the bank. Sunlight moves through the raised tank, with darker water behind the first layer of swimmers. Shallow patches of eelgrass, algae and low shelves leave stretches of exposed sand on saltwater beds. Keep the continuous top rail and slim uprights readable against the surface.
- **Plain copies keep their flowers.** `mark('heads', ...)` and blossom bunches stay in every copy, fewer and larger. Savanna is dry grass with green coming through and bits of red dirt, never an even yellow field. Zookeepers put dinner down on a tray
  (`dinner` in models-food.ts): greens and fruit, meat, or fish. No hay.
- **Outside** (`view-outskirts.ts`). Ten tiles of rolling park with trees, then a plain that fades into the haze by forty. South of the gate: sidewalk with a bus stop, road, verge, and a parking lot that fills as the zoo does. The zoo's own land has an iron railing with stone pillars.
- **People** are 0.6 tile tall (`ADULT` times a body of 0.42), children 0.56 to 0.75 of that. One child in five rides in a stroller and is drawn with it. Staff: khaki and a ranger hat, blue overalls and a broom, a white coat, a red shirt and an orange flag, a dark wetsuit.
- **Faces** (`view-faces.ts`). The event `reaction` puts a 26 px face over each animal for 1.6 seconds, on real time, over everything. Guests get a bubble for a need under 16 or a delight, at most 5 at once, each party once in 16 seconds, and only closer than 40 tiles across.
- **Camera.** The default span is 22 tiles (`HOME_SPAN`). A scenario can supply its own opening. In Wildlife camera a tall subject starts at a slight angle, clear of the horizon. Plain copies take over under 62 device pixels a tile, and people become single small figures under 41. The shadow map is drawn every second frame, every third from 16 tiles across and every fourth from 36. In the plainest picture leaves stand still. A moving wildlife camera may use a lighter ground preview during a drag on software or at minimum quality. Restore full detail on the first still frame and always use full ground detail for postcards.

- **Light** (`view-mood.ts`, `view-lamps.ts`, `view-motes.ts`). A zoo is shown by day, at golden hour, in the evening or on a misty morning. It is a way of looking, kept in the settings of this browser, and never part of the sim or a save. A mood is one table of numbers (`LOOKS`): direction, color and strength of the lamps, the air, the shine on water, and what flies about. `Mood` eases from one to another in 2.6 seconds, or 8 when a passing day turns the light by itself (`Daylight` in `src/ui/daylight.ts`, a clock of real seconds that only runs while the zoo does). Day must stay exactly as it is: `uMood` is 0 and every branch is skipped. Portraits always stand in daylight. In the wildlife camera most of the mist, sky and glints on misty water are held back, so that a swimmer can be seen.
- **Lamp light without lamps.** Every lit thing is stamped into one small map of the land, and each surface reads it. Red is lamp light, green the glow of tanks, blue how near open water is, alpha the height of the land. Where a building shines comes from its own model: `glow` parts, panes painted `C.window`, and the front edge of its awning. A new building is lit without another word. Painted parts above the awning of a shop count as its sign and glow. A building that is shut goes dark.
- **What has to be read stays readable.** Information layers are shown nearly as painted in any light (`asDrawn`), most of the mist lifts while one is open, and plans under the cursor shine more in the evening.
- **One number on every face** (`src/render/surface-tag.ts`). `aGlow` is 1 or more for a face that shines, or for the layer of a plant. Below zero it is minus a whole number with four fields: material and grain (bits 0 to 6), lamp (7 and 8: window, sign), paint role (9 and 10), paint tone (11 to 15). Write with `setSurface`, `setLamp` and `setPaint`, read with `surfaceOf`, `lampOf`, `roleOf` and `toneOf`. In a shader use `GLSL_UNTAG` and `GLSL_TAG`. Nobody else takes the number apart. Eight bits are still free.
- **Dusk** (`dusk` in `LOOKS`). Where no lamp reaches, the evening takes a quarter of the color out of everything, more under snow. Without it, white and lilac paint turn neon under a blue sky. What a lamp lights keeps its full color.
- **Windows** glow from golden hour on. New window glass should be `C.window`, or be added to the short list in `view-masonry.ts`.
- **Lights no model can show** (lamps under water, a spot on a statue, bulbs under round eaves) stand in `EXTRA` in `view-lamps.ts`. `cool` means the blue of lit water. `EAVES` says how far forward a shop's own eaves reach when parasols stand in front of it.
- **Things drawn without lamps**, such as steam, use `GLSL_WARMTH` and `warmthUniforms` to follow the light.
- **Plain copies** keep a building's windows, doors and notices whole, and keep the limbs of trees that have no crown.
- **Fence lines** (`src/render/view-fences.ts`). Curve joins posts along a drag or a preset bend. Round takes the perimeter of an oval of tiles. Both use the ordinary barrier command, so the player pays by the panel and can undo a whole run. The renderer finds alternating turns in existing runs, smooths the changes in direction and anchors junctions, square corners, building footprints and breaks in slope. The same posts guide the previews, moat banks, glass, water, nearby paving and animals. Each tile maps to four triangles about its fixed centre. Picking inverts those triangles to find the original tile and edge. There is no extra data in a save.
- **Lines that flow** (`src/render/view-flow.ts`). The sim keeps its tiles. The picture follows the outline of the path tiles and draws a better line along it. A run of single steps is pulled to the middle of each run and becomes one slant or curve. A corner that stays a corner is rounded by what it is: 0.35 tiles for a plaza or the end of a path, 1.2 or 1.35 outside a bend, 0.45 inside it, 0.36 where paths meet. Buildings, the end of the map and breaks in the slope hold the line to the tiles. Along a fence the paving follows the posts. A step beside something small on a long side, such as the way to a door, is no slant. Slants are drawn in by 0.1 so that a path keeps its width. Tiles keep their own piece of paving, moved at the edge, so neighbors always share the same points. `slabOutline` still draws every tile no line bends. Two pavings meet along a flush course of stone. `clear(x, y, room)` moves guests, benches, bins, litter and plants to their own side of the kerb. It is only for show. The lines are worked out again only when a path, fence, height or building changes, and only changed blocks are rebuilt. Benches move in from a bend until every foot is on the paving. A sign is wider than its tile, so it moves along when a fence crosses one end of it.

## Title, menus and sound

- **Title.** `src/ui/title.ts` and `title.css` place the sign, Creative zoo, Zoo tours, Freeform, Scenarios, Tutorial, Load game and Options over an illustrated backdrop. The menu adds Continue when a zoo has been saved. On supported devices, Meet the animals opens the interactive stage drawn in `src/render/front.ts`. In portrait, give the animals the middle of the screen and group the choices below them. On short landscape screens keep the middle column compact and leave both wings open to touch.
- **Menu artwork.** The self-contained build embeds two original AI-generated covers for landscape and portrait screens. `tools/pictures.mjs` regenerates the scenario and map pictures with the engine. Keep the two reference stills of the live stage separate so the bundler can leave them out of the offline game. `tools/catalogue.mjs` uses the same model studio as the live portraits to build the seven WebP sheets and ID index in `src/ui/art`. Both tools use Playwright. The checked-in files are enough for a normal build.
- **Postcards.** P, the Options menu and guest passports open `ui/postcard.ts`. A clean frame from the current camera is captured without the grid, overlays, bubbles or placement guides. The player can edit the caption and choose between a souvenir print and a plain photo. A guest's card includes up to four of their first earned stamps. JPEG generation and download are entirely local.

- **Name.** Only in `src/core/brand.ts`: it feeds the sign, the page title and the file name `dist/zoo-director.html`. The description of the page names no other game. The database and the save format keep their old internal names, so old zoos still load.
- **Music** (`src/audio/tunes.ts`, `band.ts`). Eleven short tunes written for the game, two parts of eight bars each, played by a small band and followed by 14 to 30 seconds of quiet. Zoo: marimba, flute, guitar, shaker, congas. Ocean: steel pan and kalimba.
  Snow: bells and plucked strings. Dinosaurs and the ice age: flute and drums. Rainforest: kalimba and log drums. Savanna: marimba and rolling guitar. `moodOf` in `audio.ts` picks by scenario, then by climate.
- **Calls** (`voices.ts`). Every species has one, short and soft. It is heard when the animal is selected or adopted, when it is seen to roar, and now and then from somewhere near.
- **Effects.** A chirp up for a green face, one down for a red one (climbing a scale when several follow each other), wooden knocks for fences, a till for larger sums, jingles for goals, awards and a win. All of it is worked out in `dsp.ts`. Nothing sounds before the first click.
  Levels, rendered offline at the default faders: music about -27 dB RMS with peaks under -6, calls and effects peak between -25 and -3 before the limiter.

## Architecture

TypeScript, three.js (orthographic, true 3D, rotates in quarter turns), DOM interface, esbuild. The sim (src/sim) is headless and deterministic: no DOM,
no three.js, no Math.random, no Date. The renderer and UI read state and issue `Command`s; they never write state.

| path | contents |
|---|---|
| src/core | contract types, grid helpers, rng, Game interface |
| src/content | species, terrain, paths, barriers, props, buildings, research, digs, scenarios, their grounds, the words of offers and requests |
| src/sim | world, derived caches, commands, exhibits, economy, animals, exposure, suitability, paths, guests, staff, letters, save |
| src/render | view, terrain, barriers, overlays, props, buildings, people, animals, kit |
| src/ui | interface, and the pictures its menus use |
| src/audio | tunes, band, animal calls, effects |

### Patagonia

The steppe brush joins open slopes to rocky ground and pockets of lenga woodland. Its planting
draws on the [Los Glaciares National Park field guide](https://www.argentina.gob.ar/sites/default/files/2019/06/folleto_informacion_gral_pnlg_ingles_2024.pdf#page=6).
Soils are appended after the coastal set because older worlds store tile numbers.

The five families each have a Nature plan and an action to try in the exhibit preview.
The watchful [guanaco](https://animals.sandiegozoo.org/animals/guanaco), the burrow-sharing
[Patagonian mara](https://nationalzoo.si.edu/animals/patagonian-mara) and the
[lesser rhea](https://animaldiversity.org/accounts/Pterocnemia_pennata/) make up a mixed herd in the game.
The [southern pudu](https://lazoo.org/explore-your-zoo/our-animals/mammals/southern-pudu/)
gets a quiet forest clearing. The [culpeo](https://canids.org/canids/culpeo/) has a separate rocky ridge.
Sharing rules, prices, enclosure sizes and the pace of breeding are gameplay choices.
