import type { Animal, Exhibit, GuestGroup } from '../core/types.ts';
import type { Visit } from './guest-memory.ts';

/** Every field an animal can have, in one order, so that the browser sees one kind of object and reads it fast. The moves of a big herd
 *  read a few hundred thousand fields a second. For the same reason a field is never deleted from an animal: it is set to undefined,
 *  which the save leaves out. The type below fails to compile when a new field is missing here. */
export function shaped(a: Animal): Animal {
  const all: { [K in keyof Required<Animal>]: Animal[K] } = {
    id: a.id, species: a.species, name: a.name, sex: a.sex, born: a.born, sire: a.sire, dam: a.dam, inbreeding: a.inbreeding,
    bold: a.bold, habit: a.habit, exhibit: a.exhibit, x: a.x, y: a.y, z: a.z, px: a.px, py: a.py,
    pz: a.pz, heading: a.heading, act: a.act, actUntil: a.actUntil, tx: a.tx, ty: a.ty, tz: a.tz, hunger: a.hunger,
    energy: a.energy, composure: a.composure, social: a.social, stimulation: a.stimulation, health: a.health, happiness: a.happiness, suitability: a.suitability, exposure: a.exposure,
    sick: a.sick, pregnant: a.pregnant, sireOfYoung: a.sireOfYoung, escaped: a.escaped, sedated: a.sedated, welfareLog: a.welfareLog,
    plan: a.plan, home: a.home, flight: a.flight, aloft: a.aloft, current: a.current, station: a.station, haven: a.haven, raft: a.raft,
    brood: a.brood, pond: a.pond, fruit: a.fruit, gather: a.gather, trail: a.trail, lure: a.lure, ledge: a.ledge, invitedTo: a.invitedTo,
    familyWith: a.familyWith, displayWith: a.displayWith, groomWith: a.groomWith, biteHeading: a.biteHeading, offeredUntil: a.offeredUntil, browsedAt:a.browsedAt, breedWith: a.breedWith, colors: a.colors, mateColors: a.mateColors, damOfYoung: a.damOfYoung, nest: a.nest,
    named: a.named, adoptedYoung: a.adoptedYoung, comments: a.comments, said: a.said, ateAt: a.ateAt, sleptAt: a.sleptAt, greetedAt: a.greetedAt, howledAt: a.howledAt,
    dabbledAt: a.dabbledAt, raftedAt: a.raftedAt, paddledAt: a.paddledAt, pickedAt: a.pickedAt, gnawedAt: a.gnawedAt, showRest: a.showRest, homeless: a.homeless, unhoused: a.unhoused,
    treated: a.treated,
  };
  return all;
}
/** The same for exhibits, and below for what guests carry around with them. */
export function shapedExhibit(e: Exhibit): Exhibit {
  const all: { [K in keyof Required<Exhibit>]: Exhibit[K] } = {
    id: e.id, name: e.name, tiles: e.tiles, gate: e.gate, gateManual: e.gateManual, tank: e.tank, salinity: e.salinity, waterQuality: e.waterQuality,
    food: e.food, foodAt: e.foodAt, dirt: e.dirt, donations: e.donations, donationsLast: e.donationsLast, viewers: e.viewers, viewersLast: e.viewersLast, quality: e.quality,
    fedAt: e.fedAt, feedingSpot: e.feedingSpot, gallery: e.gallery, aviary:e.aviary, viewPlan: e.viewPlan, watching: e.watching, watchingLast: e.watchingLast, stars: e.stars, built: e.built,
    spent: e.spent, spentLast: e.spentLast, standing: e.standing, groups: e.groups, family: e.family, community: e.community, intended: e.intended, stain: e.stain, look: e.look,
    toldLook: e.toldLook, foul: e.foul, fieldNote: e.fieldNote, comments: e.comments, tankDepth:e.tank?e.tankDepth:undefined, tankLight: e.tank ? e.tankLight : undefined,
  };
  return all;
}
export function shapedGroup(g: GuestGroup): GuestGroup {
  const all: { [K in keyof Required<GuestGroup>]: GuestGroup[K] } = {
    id: g.id, name: g.name, members: g.members, x: g.x, y: g.y, px: g.px, py: g.py, heading: g.heading,
    state: g.state, until: g.until, goal: g.goal, path: g.path, hunger: g.hunger, thirst: g.thirst,
    bladder: g.bladder, energy: g.energy, mood: g.mood, learning: g.learning, money: g.money, spent: g.spent,
    loves: g.loves, seen: g.seen, visited: g.visited, thought: g.thought, thoughtTone: g.thoughtTone, carry: g.carry,
    arrived: g.arrived, visit: g.visit, comments: g.comments, trail: g.trail, journey: g.journey,
  };
  return all;
}

export function shapedVisit(v: Visit): Visit {
  const all: { [K in keyof Required<Visit>]: Visit[K] } = {
    at: v.at, parties: v.parties, plan: v.plan, sx: v.sx, sy: v.sy, off: v.off, line: v.line, slot: v.slot,
    via: v.via, gliders:v.gliders, railUsers:v.railUsers, along:v.along, best: v.best, seen: v.seen, looked: v.looked, shown: v.shown, looks: v.looks, snack: v.snack, pause: v.pause,
    plain: v.plain, spoke: v.spoke, told: v.told, shun: v.shun, gripe: v.gripe, hurt: v.hurt, scared: v.scared, passage: v.passage, aviary:v.aviary,
    portrait: v.portrait, ranger: v.ranger, mapStop:v.mapStop, refused:v.refused, headingOut:v.headingOut, breaks:v.breaks, losses:v.losses,
    passageAt: v.passageAt, bottle: v.bottle, cooledUntil: v.cooledUntil, sunhat: v.sunhat, umbrella: v.umbrella, aisle: v.aisle, ticket: v.ticket, appointment: v.appointment,
    feeding: v.feeding, stamps: v.stamps, fed: v.fed, meal: v.meal, missed: v.missed, day: v.day, yard: v.yard,
  };
  return all;
}
