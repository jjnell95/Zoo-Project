// Compare the optional Bear Rescue pacing check across builds. Use the
// same players, prices, rules, deadline and seed offsets as the game tests.
// The quick-win assertion in test/balance.test.ts may stop before it plays
// the novice and exploiter. Keep those results visible here even then.
import { SCENARIOS } from '../src/content/index.ts';
import { createSim } from '../src/sim/sim.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { Careful } from '../test/bots.ts';
import { Novice } from '../test/bots-novice.ts';
import { STYLES } from '../test/bots-styles.ts';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const map = SCENARIOS.find(o => o.id === 'the_pit')!;
const play = (kind:'careful'|'novice'|'exploiter', offset = 0) => {
  const scenario = { ...map, seed:map.seed + offset };
  const game = createSim({ scenario, zooName:'T' });
  const player = kind === 'careful' ? new Careful(game, STYLES[map.id]) : new Novice(game, kind);
  const state = game.state, history = [];
  for(let m = 0; m < map.deadlineMonths! && state.outcome === 'playing'; m++){
    player.month();
    for(let tick=0;tick<TICKS_PER_MONTH;tick++) game.step();
    history.push({cash:state.money,visitors:state.history.at(-1)?.guests,goals:[...state.goalsDone],rng:state.rng});
  }
  const result = { kind, seed: scenario.seed, outcome:state.outcome, months: Math.ceil(state.tick/TICKS_PER_MONTH), history };
  console.log(kind, result.seed, result.outcome, result.months);
  return result;
};
const careful = Array.from({length:42}, (_,i) => play('careful',i));
const novice = play('novice'), exploiter = play('exploiter');
const times = careful.map(p => p.months);
const summary = { name:map.name, deadline:map.deadlineMonths, earliest:Math.min(...times), latest:Math.max(...times),
  won:careful.filter(p=>p.outcome==='won').length,
  fiveMapMedian:times.slice(0,5).sort((a,b)=>a-b)[2], paceThreshold:map.deadlineMonths! * .2,
  novice:novice.outcome, exploiter:exploiter.outcome };
console.log(summary);
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify({summary,careful,novice,exploiter},null,2)+'\n');
assert.equal(summary.won,42);
assert.equal(summary.novice,'won');
assert.notEqual(summary.exploiter,'won');
