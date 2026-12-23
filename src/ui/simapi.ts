// Every question the interface asks of the sim goes through this table, so a test page can answer them without a sim.
import type { Exhibit, Sim } from '../core/types.ts';
import { BUILDINGS } from '../content/index.ts';
import { arrivalRate, calendar, fairPrice, goalProgress, season, MARKETING_COST, MARKETING_PULL, RESEARCH_COST, RESEARCH_POINTS } from '../sim/economy.ts';
import { suitability, forecast } from '../sim/suitability.ts';
import { exposureOn } from '../sim/exposure.ts';
import { zookeeperTips } from '../sim/advice.ts';
export type { Tip } from '../sim/advice.ts';
import { inRange } from '../sim/exhibits.ts';
import { stageFor } from '../sim/shows.ts';
import { opinion } from '../sim/guests.ts';
import { connected, viewSpotInfo, viewSpots } from '../sim/paths.ts';
import { transferValue, ageYears, holds, isAdult, pairInbreeding } from '../sim/animals.ts';
import { WAGES } from '../sim/staff.ts';
/** Whether a filtration plant that is running reaches this tank. */
const filtered = (s: Sim, e: Exhibit) => s.state.buildings.some(b => BUILDINGS[b.def].role === 'filter' && b.open && inRange(s.state.world, b, e));
export const api = { filtered, arrivalRate, calendar, fairPrice, goalProgress, season, suitability, forecast, tips: zookeeperTips, stageFor, exposureOn, opinion, viewSpots, viewSpotInfo, connected, holds, transferValue, ageYears, isAdult, pairInbreeding, WAGES, MARKETING_COST, MARKETING_PULL, RESEARCH_COST, RESEARCH_POINTS };
