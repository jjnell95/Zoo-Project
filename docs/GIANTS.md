# Four new zoo tours

Open **Zoo tours** for a free visit, a copy to edit or a challenge with unlimited funds. Each park has three marked trails. Choose **Must-see animals** to jump to a particular resident, then invite its special behavior from **Field notes**. Watching the display earns a field star and a postcard stamp. Stars stay in this browser across zoos.

| Park | Things to see | Challenge |
| --- | --- | --- |
| Mythic Isles | Cross the lagoon to Starfall Keep. Visit the dragon, griffin, unicorn, phoenix, nine-tailed fox and hydra. The kraken and hippocampus live above glass galleries. | In **Starfall Festival**, add two unicorns and help guests complete galleries and trails. |
| Thunder Basin | Look down on Dreadnoughtus, Carcharodontosaurus, Ouranosaurus, Regaliceratops, Gigantoraptor and Sauropelta from six raised walks. | In **Titan Walk**, add a third Dreadnoughtus, attract 400 guests and maintain the habitats. |
| Giant River | Watch forest elephants, wild water buffalo and giant forest hogs. Walk below a basking shark, wels catfish and giant oarfish. | In **River to Sea**, plant along the river and help guests cross the exhibits. |
| Blossom Valley | Watch a red-crowned crane duet, look for sika deer, golden pheasants, takin, tanuki and golden snub-nosed monkeys, then visit the koi and Japanese giant salamanders. | In **Spring Walk**, plant beside 400 path tiles and help 80 guests finish trail passports. |

A crossing counts when a visitor emerges at the far end. Turning back or entering a ground-level aviary does not count. A complete trail passport requires a sighting at every stop. Both goals are also available in **Custom zoo**.

## Planting a path

1. Open **Paths → Path gardens**. Pick a path on the map, then choose 8 steps, 22 steps or All paths. The distances follow paths connected to the entrance.
2. Pick a style and density. Try Moon garden near a night exhibit, Fossil forest by a dig or Orchid river along an aquarium. For a lower border, select **Only low flowers**.
3. Check the colored markers and the price. Choose **Plant garden** or **Use brush** to draw your own stretch. The tool keeps existing scenery, avoids exhibit interiors and reserves sightlines. Pause to undo a purchase.

## Rebuilding the tour saves

Run from the repository root. These scripts overwrite only their corresponding tour files. Regenerate the portrait sheets after changes to species, props or terrain.

```sh
node tools/run.mjs tools/blossom-valley.ts
node tools/run.mjs tools/giant-parks.ts
node tools/catalogue.mjs species prop terrain
```

## Field references

The game uses original models. Animal care, life cycles and space requirements are game rules. Dinosaur colors and displays are artistic reconstructions. Mythical creatures are fictional and earn no conservation credit.

- Giant River draws on the [WWF forest elephant profile](https://www.worldwildlife.org/species/elephant/african-elephant/african-forest-elephant/), [Nepal’s wild water buffalo conservation plan](https://dnpwc.gov.np/media/publication/Arna_Conservation_Action_Plan.pdf), [IUCN Wild Pig Specialist Group](https://www.iucn-wpsg.org/forest-hog-detailed), [NOAA Fisheries shark identification guide](https://www.fisheries.noaa.gov/new-england-mid-atlantic/atlantic-highly-migratory-species/shark-identification-cooperative-shark), [FishBase](https://www.fishbase.org/summary/silurus-glanis.html) and [Florida Museum](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/oarfish/).
- Thunder Basin draws on [Drexel University](https://drexel.edu/news/archive/2014/september/dreadnoughtus-dinosaur), the [Venice Ouranosaurus specimen](https://pmc.ncbi.nlm.nih.gov/articles/PMC5480399/), [Smithsonian Magazine](https://www.smithsonianmag.com/science-nature/hellboy-dinosaur-new-cousin-triceratops-fossil-royalty-180955496/) and the Natural History Museum profiles of [Carcharodontosaurus](https://www.nhm.ac.uk/discover/dino-directory/carcharodontosaurus.html), [Gigantoraptor](https://www.nhm.ac.uk/discover/dino-directory/gigantoraptor.html) and [Sauropelta](https://www.nhm.ac.uk/discover/dino-directory/sauropelta.html).
- Blossom Valley draws on the [International Crane Foundation](https://savingcranes.org/species/red-crowned-crane/), [British Deer Society](https://bds.org.uk/information-advice/about-deer/deer-species/sika-deer/), [Ueno Zoo](https://www.tokyo-zoo.net/en/ueno/encyclopedia/golden-pheasant/index.html), [IUCN Canid Specialist Group](https://canids.org/canids/japanese-raccoon-dog/), [San Diego Zoo](https://animals.sandiegozoo.org/animals/takin), [Wisconsin National Primate Research Center](https://primate.wisc.edu/primate-info-net/pin-factsheets/pin-factsheet-golden-snub-nosed-monkey/), [Japan Tourism Agency](https://www.mlit.go.jp/tagengo-db/en/R3-00561.html) and [Smithsonian’s National Zoo](https://nationalzoo.si.edu/animals/japanese-giant-salamander).
- Mythic Isles takes inspiration from folklore described by [English Heritage](https://www.english-heritage.org.uk/visit/inspire-me/blog/articles/dragons-and-their-origins/), [the Met](https://www.metmuseum.org/art/collection/search/472849) and [the Swiss National Museum](https://blog.nationalmuseum.ch/en/2022/08/greetings-from-heracles/).
