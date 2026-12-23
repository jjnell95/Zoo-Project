# Zoo Director

A classic zoo tycoon game for the browser, made in the spirit of the great PC zoo games of the early 2000s.

Build exhibits, adopt lions, elephants, dolphins and dinosaurs, hire zookeepers, sell hot dogs and keep your guests smiling. Draw a fence and it is an exhibit. Put an animal in it and
its face tells you what it thinks: green for good, red for bad. Your zookeeper always knows what is missing.

## Play

You need [Node.js](https://nodejs.org) 22 or newer. Run these two commands once:

```bash
npm install
```

```bash
npm run build
```

Then open `dist/zoo-director.html` in your browser. It is one file and works offline. Start with **Tutorial** on the main menu: it takes about five minutes.

## What is in it

- **75 animals** on land, in the ocean and from long ago, each with its own favorite ground, plants, shelter and toys. They play, nap, roar, swim and have babies.
- **13 scenarios**, from Your First Zoo to Dinosaur Park, and a **freeform** mode with eight maps and as much money as you like.
- **Everything a zoo needs:** fences and glass tanks, paths, trees, rocks, ponds and hills, food stands, gift shops, a carousel, a reptile house, a show stadium with leaping dolphins.
- **People:** families who get hungry, take pictures and say what they think, and zookeepers, maintenance workers, veterinarians, marine specialists and tour guides to look after it all.
- **Research and fossil digs** to unlock rare animals and bring back mammoths and a T. rex.
- **Awards** to win, and messages from other zoos, a wildlife rescue, a school and a TV crew who all want something from you.
- Mouse, keyboard and touch. Zoos are saved in your browser.

## For developers

| Command | What it does |
|---|---|
| `npm run build` | Builds the game into `dist/` |
| `npm run serve` | Serves `dist/` on port 5173 |
| `npm test` | Runs all tests. `npm test -- people` runs only the matching files |
| `npm run check` | Checks the types |

The simulation in `src/sim` runs without a screen: the same seed and the same commands always give the same zoo. The picture (`src/render`) and the interface (`src/ui`) read from it and change it only through
commands. Animals, buildings and plants are built in code, and so are the music and the sounds. Prices, animals, research and scenarios are plain tables in `src/content`, which is the place to start if you want to
change something. [docs/DESIGN.md](docs/DESIGN.md) explains the rules and the formulas.

## A fan-style game

This is an independent game inspired by the zoo games many of us grew up with. It is not affiliated with, endorsed by or connected to Microsoft or the makers of any of those games. Everything in it, from the
code, art and animals to the sounds, music, maps and text, was made for this project. No material from any other game is used.
