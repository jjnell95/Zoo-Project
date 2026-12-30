# Stage 5 plan: Breakout

Written 29 December 2026 against main at `0e948b1`, the last version before Stage 4 (nests, awards and trophies). Nothing here has been built, and line numbers may have moved a little.

**Status, 30 December 2026:** the four faults below, part 1 and part 2 are built and tested. Parts 3 and 4, the helicopter and the alarm, are not. Two things turned out differently from this plan. The `haul()` fault was wider than described: the carried animal also counted as a resident of the exhibit it crossed, and a sedated lion ate a zebra on the way, so `moveAnimals()` now leaves a carried animal's exhibit to the vet. The tank warning was real: a Livyatan tank warned at 95% condition.

The findings come from reading the code, plus one short read-only run of the fence checks. No Stage 5 timing has been measured. Function names are given instead of line numbers, because lines will move.

## The short version

An escape today is one sound, one news line and a row in the problems list. Stage 5 turns it into an event with a start, choices and an end. There are four parts, built in this order:

1. **Who could get out.** The problems list warns about fences an animal can jump or climb. Small.
2. **Emergency banner.** One live banner per breakout, and one "All clear!" at the end. Medium.
3. **Recovery helicopter.** Flies a loose animal home from anywhere on the map. Large.
4. **Alarm.** Closes the gate, keeps guests indoors and clears the area around the animal. Large, and the only real speed risk.

I would ship this as three pull requests: part 1 with the vet fix below, then the banner, then the helicopter. The alarm follows as a fourth, and it is the one to drop if time runs short.

A well-fenced park rarely has an escape. No ready-made park has a fence that an animal could get past today, and neither does the large park used for testing. Part 1 will therefore show nothing there, and the rest will be seen only when a fence comes down.

## Faults in today's game to fix first

| Fault | Where | Fix |
|---|---|---|
| A vet carrying an animal home can leave it in the wrong exhibit, for good. It happens when the way home crosses another exhibit, for example when one exhibit's service gate opens into another. | `haul()` in `src/sim/staff.ts` | Drop the animal early only if it is in a different exhibit from the one at the vet's destination tile. Compare with `exhibitAt[p.task.tile]`. Do not call `homeFor()` there: it runs every tick and can be slow. |
| "Pick up" on a loose animal never works. The button is offered, then the move is refused. | `src/ui/inspect.ts`, `planMove` in `commands.ts` | Remove it for loose animals. The helicopter button takes its place. |
| Lions behind a split rail fence can jump out, and orangutans can climb chain link, but the problems list says nothing. | `problems()` in `src/sim/problems.ts` | Part 1. |
| Tanks with very strong animals probably warn that a wall "could give way" at about 95% condition, though nothing can break out of a tank. Found by reading, not reproduced. | The `failingFences` loop in `problems()` | For tanks, report only panels at condition 4 or less. Leave the repair crew's own thresholds alone, or existing parks change. |

## Part 1: Who could get out

Extend the `weak` problem that Stage 3 already lists. Do not add a second list.

- For each exhibit with animals that is not a tank, call `waysOut()` once per species and look for `jump` or `climb`. Force is already covered.
- Show one row per exhibit, naming the most dangerous species. It replaces "could give way" for that exhibit, because mending would not help.
- Help text: "Build a taller fence." or "Build a fence that cannot be climbed."
- Mark it "soon", not "urgent".
- In the inspector, the fence warning opens `app.editFence(id)`. Fall back to the catalogue when no suitable fence is unlocked.
- **No cache.** The older outline asked for one. Daily wear and knocks change a fence without changing its version number, so a cache would go stale. The whole check took 0.35 ms on a 51-exhibit park once warm.

## Part 2: Emergency and banner

**Rule for an emergency.** Any loose animal of danger 2 or 3 that does not live in water, young included. Use one function, `breakout(s)`, in a new `src/sim/emergency.ts`. The tick, the banner and the tests all call it.

Work it out from the animals each tick. Do not hook the escape code, because five separate places set `escaped`: `setLoose`, `reconcile`, `loadSim`, a birth to a loose mother, and `haul`.

**Saved record:**

```ts
emergency?: { since: number; out: number[]; quiet?: number; alarm?: number; by?: string }
```

- Check it in `EXTRAS` in `save-check.ts`. A bad record is dropped and the next tick starts a fresh one.
- Leave the save version at 1. Raising it would lock older copies of the game out of every new save.
- Call `tickEmergency()` straight after `tickStaff()` in `step()`.
- It needs no undo or redo field.

**When it ends.** Nothing dangerous is loose, and no staff member is carrying one of the animals, for 10 ticks in a row. The wait matters because an animal briefly counts as housed while it is carried through its own gate. There are three endings: caught, back behind a fence, or gone. If the animal died, use a quiet line with no cheer.

**Announce it with a new event, never `s.say()`.** `s.say()` uses up an id number, which shifts every later guest and animal and changes how the park plays out.

**Banner** (new `src/ui/emergency.ts` and `.css`):

- Shows the name, species, "and 2 more", a direction arrow, who is coming (`helpSays`) and how many days it has been out. The game has no minutes.
- Buttons: Show me and Follow. When it is the real need, the main button is Build an exhibit or Hire a veterinarian.
- An animal with no exhibit is darted again and again. Show "Asleep, needs an exhibit", and do not announce each change.
- A loose meat eater with nobody to feed it starves in roughly 110 to 130 days, about 4 minutes at normal speed. The banner needs a "hungry" state.
- Read `breakout(sim)` directly, so the banner is right while the game is paused.
- Ask `helpSays` at most once a second. It is slow in a big park.
- Keep the same animal on show until it is housed or a more dangerous one wakes, or the arrow will jump about.
- Give it its own place on screen, outside `.news`. On phones held sideways, `.news` is hidden while the build menu is open, which is exactly when it is needed. Use one line on phones.
- Add it to the `PANELS` lists in both `hud.ts` and `park-view.ts`.

## Part 3: Recovery helicopter

Command `{ type: 'airlift', animal }`, one flight at a time, for any loose animal of danger 1 or more, including sea animals. It is not undoable.

**Files:** `src/sim/hanging.ts` (types and small checks only), `src/sim/homecoming.ts` (the animal half of `settleIn()`, shared with the vet), `src/sim/airlift.ts`, `src/render/models-airlift.ts` and `src/render/view-airlift.ts`. The split avoids import loops.

**Saved record:** `{ animal, to, x, y, px, py, heading, phase, since, paid }`, with the phases `out`, `hook`, `carry` and `away`. It makes no random draws.

**While the animal hangs in the air** it stays `escaped` with no exhibit. These places need a guard, or it will be housed in whatever it flies over: `whereabouts`, `daily`, `animalMonth`, `reconcile`, `jobsFor`, `tickStaff` and `helpFor`. Guests already ignore a sedated animal, so `guests.ts` needs no change.

**Rules**

- Ask `homeFor()` when the helicopter is called and again at touchdown. A vet may have put another animal in that exhibit meanwhile.
- After a failed search, `homeFor()` refuses to look again for 60 ticks. The button needs a way past that, or a paused player who builds the exhibit is still refused. Leave the wait in place for vets.
- Work out the landing tile from the exhibit every tick, because it may be moved or resized during the flight.
- If the exhibit disappears, find another. If there is none, lower the animal asleep on open ground outside every exhibit.
- Refund what was paid only if the animal was never lifted. In free build `paid` is 0, or the refund creates money.
- Warn if the exhibit's fence cannot hold the animal, but do not refuse. A vet does not refuse either.
- Move the flight's position in `translate()` in `expand.ts`, or it jumps when the park is expanded.
- Clear the flight and the emergency from the copy made in `gallery-tour.ts`.

**Drawing.** Height is for drawing only. `a.z` is limited to 10 in saves, and a larger value makes the save unreadable. Lift the animal in `Brink`, and skip the shelter, slope and ground shadow steps for it. Do not ship the button before the drawing: an animal sliding along the ground looks broken.

## Part 4: Alarm

Command `{ type: 'alarm', on }`, allowed whenever `breakout()` finds something. Mark it `quiet: true`, so sounding it does not spoil an exact undo of the fence.

**First cut, low risk**

- The gate closes through `demand().open` in `economy.ts`. Groups already at the gate still come in, and no backlog builds up.
- Add a siren that fades when the game is paused and drops in volume after about 10 seconds. Skip the separate alarm sound for each animal while it plays.
- The banner says "The gate is closed while the alarm sounds."

**Second cut, the risky half**

- **Indoors needs its own list of buildings.** The existing `goInside()` only checks size, so it counts a carousel, a splash pad and a taco truck as indoors. Guests waiting in line are not indoors either.
- **Leave `flee()` alone.** Its random draws are part of every run with an escape. Write a separate short search, `wayOut()`, in `paths.ts`: about 24 steps, no random draws and no route cache.
- Move calm groups that are 6.5 to 14 tiles away, checking a tenth of the groups each tick.
- **Stop them walking straight back.** Filter `takeSpot`, `visitService`, `findService`, `decide` and `followTrail` in the same change. Without this, guests pace back and forth.
- Do not count needs blocked by the alarm as shortages, or the player is told guests are going hungry in the middle of a breakout.

Leave out automatic sounding and the "families moved" figure in the first version. Text must say "guests".

## Build order

0. Start from main with Stage 4 merged. Recheck `deliver()`, `step()`, `EXTRAS`, `translate()` and `view-brink.ts`, which Stage 4 touched. An animal that escapes now also loses its nest, and makes a new one once home if there is time. **Record reference save hashes before changing anything:** the ready-made parks, the large test park, and one seeded park with a forced lion escape.
1. Part 1, with the inspector change.
2. The `haul()` fix, alone, with its own test.
3. Move half of `settleIn()` into `homecoming.ts`. Hashes must be identical.
4. Emergency rules with no screen work.
5. Banner and all clear card.
6. Helicopter rules, with no button.
7. Helicopter drawing, then the button, then the sound.
8. Alarm, first cut.
9. Alarm, second cut. Measure before merging.
10. README and `docs/DESIGN.md`.

## Tests that prove it

**Nothing else changed**
- A park with no escape gives the same save hash as before.
- A seeded escape with no alarm and no helicopter gives the same hash once `emergency` is removed. The `haul()` fix is the one allowed exception, and only where a carry crosses another exhibit.

**Emergency**
- Each way out opens exactly one emergency, even for a herd of six.
- The all clear comes once, never while an animal is being carried.
- Covered cases: no exhibit, vet fired mid-carry, death while loose, a second escape during the wait, undo in the same tick and later.
- Saved and reloaded when just out, asleep, carried and in the final wait, it finishes the same way.

**Helicopter**
- Brings an animal home from the far corner of a 256 x 256 map with no vet.
- Crossing two other exhibits, one with prey, leaves both unchanged.
- Saves in every phase reload and finish.
- Refund cases, exhibit demolished in each phase, and a T. rex that broke its own fence. That last case differs from a fence removed by hand.
- `audit()` in `test/robust-util.ts` must allow the one hanging animal.

**Alarm**
- Arrivals stop, then return without a rush.
- No group is turned round more than twice in 200 ticks. This is the test that catches pacing.
- At 800 groups, limit the number of route searches per tick in the test. Measure milliseconds by hand on 64 x 64 and 256 x 256 maps.

**By hand:** banner while paused, at 8x speed, on a phone both ways up, and with the build menu open. GitHub's browser check does not cover these.

## Your decisions

| Question | My pick | Why |
|---|---|---|
| Should the gate reopen by itself once every loose animal is asleep? | Yes, and close again if one wakes | Otherwise a park with no spare exhibit loses all arrivals until the player notices |
| Helicopter fee | $2,500 on screen (250 in the code) plus 5% of the animal's price | A guess. It is not balanced against park income |
| Helicopter while the animal's own fence is being mended | Refuse, with "His exhibit is being fixed first." | Simple. The cost is that a T. rex that smashed its own fence waits up to 180 ticks, which is the scene people most want |
| Alarm that sounds by itself | Leave out | An unattended park could sit with its gate shut |
| Dangerous sea animals stranded by a broken tank | No banner, but offer the helicopter | They lie still, yet have only about 12 days to live |

The third one is worth a second thought. If the T. rex rescue is the point of the stage, let the helicopter hold the animal asleep until the fence is up. That adds a waiting phase and a time limit.

## Not known yet

- How long `flee()` or the calm walk takes with 800 groups on a 256 x 256 map.
- Whether 14 tiles is too wide for a narrow park.
- Which buildings look enclosed on screen. The indoor list needs checking against the models.
