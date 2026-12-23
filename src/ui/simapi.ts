// Every question the interface asks of the sim goes through this table, so a test page can answer them without a sim.
import { arrivalRate, calendar, fairPrice, goalProgress, season, MARKETING_COST, MARKETING_PULL, RESEARCH_COST, RESEARCH_POINTS } from '../sim/economy.ts';
import { suitability, forecast } from '../sim/suitability.ts';
import { calmAdvice, exposureOn } from '../sim/exposure.ts';
import { opinion } from '../sim/guests.ts';
import { viewSpots } from '../sim/paths.ts';
import { transferValue, ageYears, isAdult, pairInbreeding } from '../sim/animals.ts';
import { WAGES } from '../sim/staff.ts';
export const api = { arrivalRate, calendar, fairPrice, goalProgress, season, suitability, forecast, exposureOn, calmAdvice, opinion, viewSpots, transferValue, ageYears, isAdult, pairInbreeding, WAGES, MARKETING_COST, MARKETING_PULL, RESEARCH_COST, RESEARCH_POINTS };
