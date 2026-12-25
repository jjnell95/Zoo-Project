// For the review tools: the moment an animal does something is worked out afresh each time, because any change to the
// simulation's stream of chance moves it. Self-contained, so that a page can be handed the function as text.

/** Run a park on until an animal of a species does `act`, the one called `star` if it is among the first to. Gives up after `limit` ticks.
 * @param {{ state: { tick: number; animals: { id: number; name: string; species: string; act: string }[] }; step(): void }} sim
 * @param {string} species @param {string} act @param {string} star @returns {number} the id of the animal */
export function untilAct(sim, species, act, star, limit = 6000) {
  const from = sim.state.tick;
  for (;;) {
    const doing = sim.state.animals.filter(a => a.species === species && a.act === act);
    if (doing.length) return (doing.find(a => a.name === star) ?? doing[0]).id;
    if (sim.state.tick - from >= limit) throw Error(`No ${species} would ${act} in ${limit} ticks`);
    sim.step();
  }
}
