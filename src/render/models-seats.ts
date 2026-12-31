import {TERRACE_SEATS} from '../core/terrace.ts';
import { TRAIL_SEATS } from './models-trails.ts';
// Where people sit in the buildings that have seats, worked out from the same numbers that draw them. The building's own coordinates.
import type { BuildingId } from '../core/types.ts';
import { ISLAND_SEATS } from './models-island-venues.ts';
import { OUTING_SEATS } from './models-outings.ts';
import { MIDWAY_SEATS } from './models-midway.ts';
import { PROMENADE_SEATS } from './models-promenade.ts';
import { trainSeats } from './models-park.ts';
import { FAIR_SEATS } from './models-fair.ts';
import { STANDS, type Spot } from './models-shows.ts';
import { MOUNT, TABLES } from './models-venues.ts';

export type { Spot };
const stools: Spot[] = TABLES.x.flatMap(t => [0, 1, 2].map((i): Spot => { const a = i * 2.1 + t; return { x: t + Math.cos(a) * TABLES.r, y: 0.03 + TABLES.seat, z: TABLES.z + Math.sin(a) * TABLES.r, heading: a + Math.PI, sit: true }; }));
/** Eight in the saddle, eight hanging on between them. */
const carousel: Spot[] = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, ride = i % 2 === 0; return { x: Math.cos(a) * MOUNT.r, y: ride ? MOUNT.y + ((i / 2) % 3) * 0.05 + MOUNT.back[i / 2] : 0.115, z: Math.sin(a) * MOUNT.r, heading: a - Math.PI / 2, sit: ride }; });
const picnic: Spot[] = [-0.2, 0.2, 0].flatMap(x => [1, -1].map((s): Spot => ({ x, y: 0.2, z: s * 0.297, heading: -s * Math.PI / 2, sit: true })));
export const SEATS: Partial<Record<BuildingId, Spot[]>> = { ...ISLAND_SEATS, cedar_terrace:TERRACE_SEATS, ...TRAIL_SEATS, ...PROMENADE_SEATS, ...STANDS, ...MIDWAY_SEATS, ...OUTING_SEATS, ...FAIR_SEATS, wildlife_express: trainSeats, cafeteria: stools, carousel, picnic_table: picnic };
/** Rooms with a roof and four walls: people inside are simply inside. */
export const INDOORS: ReadonlySet<BuildingId> = new Set<BuildingId>(['coconut_cafe','steppe_kitchen','wildlife_studio','ranger_club','trail_lodge','fossil_gallery','coral_nursery','washrooms', 'noodle_house', 'bat_cave', 'nursery', 'fossil_store', 'family_room', 'photo_booth', 'reef_tunnel', 'restroom', 'gift_shop', 'first_aid', 'reptile_house', 'insect_house', 'primate_house', 'education_pavilion']);
