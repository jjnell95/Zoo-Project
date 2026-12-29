import { BROWSE_GROUPS, newDeck, type BrowseResult } from '../core/browse-deck.ts';
import { deckChecks, deckSite, endBrowse, guideHere, tickBrowse } from './browse-deck.ts';
import { EVENT_LEAD } from '../core/events.ts';
// Public feeding talks. A guide must walk to the station. The animals eat
// only from their own food pile, using their normal navigation and appetite.
import type { Animal, Building, Sim, Staff } from '../core/types.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { BUILDINGS } from '../content/index.ts';
import { tx, ty } from '../core/grid.ts';
import { doorTile, entranceTile, field, pathDistance, viewSpotInfo } from './paths.ts';

export const LEAD = EVENT_LEAD;
// A listed talk may bring visitors from the other side of the zoo.
// Check staff travel before the regular audience invitation opens.
export const setupLead = (b:Building)=>b.inGuide && (b.feeding?.days??14)>=14 ? LEAD+100 : LEAD;
const LATE = 23; // hear more than two thirds of a talk, even from a nearby bench
export const FEEDING_LENGTH = 70;
// Leave an extra 1½ days to walk from a natural foraging spot. Use the
// same duration for listings, staff duty, admission and the live session.
export const feedingLength = (b:Building) => b.feeding?.deck ? 100 : FEEDING_LENGTH;
type Schedule = NonNullable<Building['feeding']>;
export function program(s: Sim, b: Building): Schedule {
  return b.feeding ??= { days: 14, next: s.state.tick + (b.eventDelay??LEAD), until: 0, exhibit: 0, tile: -1,
    animal: 0, guide: 0, sessions: 0, last: 0, watched: 0 };
}

const sites = new WeakMap<Sim, { version: number; stations: Building[] }>();
export function stations(s: Sim): Building[] {
  const v = s.d.versions.buildings;
  let book = sites.get(s);
  if (!book || book.version !== v) {
    book = { version: v, stations: s.state.buildings.filter(b => b.def === 'encounter') };
    sites.set(s, book);
  }
  return book.stations;
}

/** Distance along an open walk matters. A neighboring path on the other
 * side of a fence or an island of disconnected paving does not qualify. */
export function nearestExhibit(s: Sim, b: Pick<Building, 'x' | 'y' | 'rot' | 'def' | 'feeding'>, tile = doorTile(s, b)) {
  if(b.feeding?.deck){
    const q=deckSite(s,b,tile);
    return q.issue?0:q.room?.id??0;
  }
  if (tile < 0 || !Number.isFinite(pathDistance(s, tile, entranceTile(s)))) return 0;
  const w = s.state.world, radius = BUILDINGS.encounter.radius!, walk = field(s, tile);
  let best = 0, distance = radius + 1;
  for (const e of s.state.exhibits) {
    if (!s.d.animalsIn(e.id).length || !e.tiles.some(t =>
      Math.abs(tx(w, t) - tx(w, tile)) + Math.abs(ty(w, t) - ty(w, tile)) <= radius + 3)) continue;
    for (const v of viewSpotInfo(s, e.id)) {
      const d = walk[v.tile];
      if (d < distance) { distance = d; best = e.id; }
    }
  }
  return best;
}
export const due = (s: Sim, f: Schedule) => s.state.tick >= f.next - LEAD && s.state.tick < (f.until || f.next);
export const inviting = (s: Sim, b: Building, arrival: number, atDoor=false) => {
  const f = b.feeding;
  if(f?.deck&&(f.deck.queue.length>=BROWSE_GROUPS||!s.d.byId.staff(f.guide)||
    !guideHere(s,s.d.byId.staff(f.guide)!,f)))return false;
  return !!(b.open && f?.guide && f.exhibit && arrival >= f.next - (atDoor?LEAD:80) && arrival <= f.next + LATE && s.d.byId.staff(f.guide));
};
export const hosting = (s: Sim, p: Staff) => stations(s).find(b => b.open && b.feeding?.exhibit === p.task.id &&
  b.feeding.tile === p.task.tile && s.state.tick>=b.feeding.next-setupLead(b) && s.state.tick<(b.feeding.until||b.feeding.next));

// Two stands can share a landing. A guide working there can host only
// one party at once, even if both stops overlook the same exhibit.
function available(s:Sim,p:Staff,f:Schedule){
  return !stations(s).some(b=>b.feeding!==f&&b.feeding?.guide===p.id);
}
function inPlace(p: Staff, f: Schedule) {
  return p.role === 'educator' && p.state === 'work' && p.task.type === 'talk' && p.task.id === f.exhibit && p.task.tile === f.tile;
}
const willing = (a: Animal, now: number) => !a.sick && !a.escaped && a.sedated <= now && a.composure > 30 &&
  a.act !== 'sleep' && a.act !== 'hide' && a.act !== 'show' && a.act !== 'court' && a.plan !== 'leave' && a.plan !== 'handfeed';

function release(s: Sim, f: Schedule, completed: boolean, cancel?:BrowseResult) {
  const who = s.d.byId.animal(f.animal), guide = s.d.byId.staff(f.guide);
  if(f.deck){
    if(cancel&&f.deck.phase==='eating')completed=true;
    endBrowse(s,f,cancel);
  }else if(who)who.offeredUntil=undefined;
  if (guide && inPlace(guide, f)) guide.until = s.state.tick;
  if (completed) {
    f.sessions++; f.last = f.next; f.watched = f.animal;
  }
  f.next = Math.max(f.next + f.days * TICKS_PER_DAY, s.state.tick + 1);
  f.until = f.guide = f.animal = 0;
}

/** Preserve bookings when changing a future session. The live program is
 * authoritative for both the educator assignment and the queue. */
export function changeDeck(s:Sim,b:Building,mode:'open'|'talk'|'cancel'){
  const f=b.feeding;
  if(mode==='cancel'){
    if(!f?.deck||!f.guide&&!f.until)return 'There is no supervised session to cancel.';
    return ()=>release(s,f,false,'canceled');
  }
  if(mode!=='open'&&mode!=='talk')return 'Choose a feeding program.';
  if(f?.guide||f?.until)return 'Finish or cancel this session first.';
  if((mode==='open')===!!f?.deck)return 'This program is already selected.';
  if(mode==='open'){
    const issue=deckSite(s,b).issue;
    if(issue)return issue;
  }
  return ()=>{
    const run=program(s,b);
    run.deck=mode==='open'?newDeck():undefined;
    run.tile=-1;run.exhibit=0;
    if(run.next<s.state.tick)run.next=s.state.tick+LEAD;
    s.d.versions.buildings++;
  };
}
export function closeDeck(s:Sim,b:Building){
  const f=b.feeding;
  if(f?.deck&&(f.guide||f.until||f.animal))release(s,f,false,'closed');
}
function supervised(s:Sim,b:Building,f:Schedule){
  const now=s.state.tick;
  if(!b.open){closeDeck(s,b);return;}
  if(!f.until&&now>f.next)f.next=now+LEAD;
  if(now<f.next-setupLead(b))return;
  const site=deckSite(s,b);
  if(site.issue||!site.room||f.guide&&(f.tile!==site.door||site.room.id!==f.exhibit)){
    if(f.until||f.guide||now>=f.next)release(s,f,false,'access');
    f.tile=-1;f.exhibit=0;
    return;
  }
  f.tile=site.door;f.exhibit=site.room.id;
  if(now<f.next-LEAD)return;
  const guide=f.guide?s.d.byId.staff(f.guide):s.state.staff.find(p=>guideHere(s,p,f)&&available(s,p,f));
  if(!guide||!guideHere(s,guide,f)){
    if(f.guide||f.until||now>=f.next)release(s,f,false,'staff');
    return;
  }
  f.guide=guide.id;
  if(f.until&&now>=f.until){release(s,f,true);return;}
  const length=feedingLength(b);
  if(now>=f.next&&!f.until)f.until=f.next+length;
  tickBrowse(s,b,f,site.room,f.until?f.until-f.next:length);
}

/** An import may have lost a participant or duplicated a session. Drop
 * inconsistent references, never replay an offer or invent a payment. */
export function resumeDecks(s:Sim){
  const claims=new Set<number>(),guides=new Set(stations(s).flatMap(b=>b.feeding?.guide&&!b.feeding.deck?[b.feeding.guide]:[]));
  for(const b of stations(s)){
    const f=b.feeding;
    if(!f?.deck)continue;
    if(!guides.has(f.guide)&&deckChecks(s,b,f,claims)){
      if(f.guide)guides.add(f.guide);
      continue;
    }
    if(guides.has(f.guide))f.guide=0;
    if(claims.has(f.animal))f.animal=0;
    if(f.deck.phase==='eating')f.deck.phase='talk';
    release(s,f,false,'moved');
  }
  for(const a of s.state.animals)if(a.plan==='handfeed'&&!claims.has(a.id)){
    a.plan=null;a.act='idle';a.actUntil=s.state.tick;a.tx=a.x;a.ty=a.y;
  }
}

export function tickFeedings(s: Sim) {
  const now = s.state.tick;
  for (const b of stations(s)) {
    const f = program(s, b);
    if(f.deck){supervised(s,b,f);continue;}
    if (!b.open) { if (f.until || f.guide) release(s, f, false); continue; }
    if (!f.until && now > f.next) f.next = now + LEAD;
    const advance=setupLead(b);
    if (!f.until && (f.next - now === advance || (f.tile<0&&f.next-now===advance-1) || f.next - now === LEAD || (now % 17 === 0 && f.next - now < LEAD) || now === f.next)) {
      f.tile = doorTile(s, b);
      f.exhibit = nearestExhibit(s, b, f.tile);
    }
    if (now < f.next - LEAD) continue;
    const at = f.exhibit && f.tile >= 0 && f.tile === doorTile(s, b) && s.d.byId.exhibit(f.exhibit);
    const guide = at && s.state.staff.find(p => inPlace(p, f)&&available(s,p,f));
    f.guide = guide ? guide.id : 0;
    if (f.until) {
      const visible = !!guide && (now % 10 !== 0 && now < f.until || nearestExhibit(s, b, f.tile) === f.exhibit);
      if (!visible || now >= f.until) release(s, f, visible);
      continue;
    }
    if (now < f.next) continue;
    if (!at || !guide) { release(s, f, false); continue; }

    // A talk can still cover the diet when nobody wants a snack.
    // Never wake, force-feed or summon an animal that is hiding.
    f.until = now + FEEDING_LENGTH;
    const a = s.d.animalsIn(at.id).filter(a => willing(a, now)).sort((a, b) => a.hunger - b.hunger)[0];
    f.animal = a?.id ?? 0;
    if (a && at.food > 0.05 && a.hunger < 84 && a.act !== 'eat' && a.plan !== 'feed') {
      a.offeredUntil = f.until;
      a.actUntil = now;
    }
  }
}
