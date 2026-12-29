// Every question the interface asks of the sim goes through this table, so a test page can answer them without a sim.
import { arrivalRate, calendar, fairPrice, goalProgress, season, MARKETING_COST, MARKETING_PULL, RESEARCH_COST, RESEARCH_POINTS } from '../sim/economy.ts';
import { suitability, forecast } from '../sim/suitability.ts';
import { exposureOn } from '../sim/exposure.ts';
import { zookeeperTips } from '../sim/advice.ts';
export type { Tip } from '../sim/advice.ts';
import { hasFilter } from '../sim/exhibits.ts';
import { readiness } from '../sim/readiness.ts';
import { stageFor } from '../sim/shows.ts';
import { opinion } from '../sim/guests.ts';
import { connected, viewSpotInfo, viewSpots } from '../sim/paths.ts';
import { transferValue, ageYears, holds, isAdult, pairInbreeding } from '../sim/animals.ts';
import { lookAt, missingFor, progressOf, reached } from '../sim/awards.ts';
import { WAGES } from '../sim/staff.ts';
/** `filtered`: whether a filtration plant that is running reaches this tank. `readiness`: the list of what an exhibit still needs before animals move in. */
export const api = { filtered: hasFilter, readiness, arrivalRate, calendar, fairPrice, goalProgress, season, suitability, forecast, tips: zookeeperTips, lookAt, missingFor, progressOf, reached, stageFor, exposureOn, opinion, viewSpots, viewSpotInfo, connected, holds, transferValue, ageYears, isAdult, pairInbreeding, WAGES, MARKETING_COST, MARKETING_PULL, RESEARCH_COST, RESEARCH_POINTS };
