// What a careful player would set out to do in each posting. A posting without an entry is played on general principles.
import type { Style, Careful } from './bots.ts';
/** The Pit: walks off three sides, a wall at the back, a den, a deeper yard, and trees down both sides with a clear middle to look into. */
function fixPit(p: Careful): void {
  const { b } = p, { x, y } = p.st.entrance, cy = y - 16, w = b.w;
  p.do({ type: 'bulldoze', tiles: [...b.box(x - 3, cy - 3, 7, 1), ...b.box(x - 3, cy - 3, 1, 6), ...b.box(x + 3, cy - 3, 1, 6)], what: 'paths' });
  const X = x - 3, Y = cy - 5, W = 7, H = 8, rim = b.rim(X, Y, W, H), old = b.rim(x - 2, cy - 2, 5, 5), face = new Set(rim.slice(0, W * 2).filter((_, i) => i % 2 === 1));
  p.do({ type: 'barrier', edges: rim.filter(e => !face.has(e) && !old.includes(e)), barrier: 'stone_wall' }); p.do({ type: 'barrier', edges: rim.filter(e => !face.has(e)), barrier: 'stone_wall' });
  p.do({ type: 'barrier', edges: old.filter(e => !rim.includes(e)), barrier: null });
  for (let k = 0; k < 2; k++) p.do({ type: 'sculpt', tiles: b.box(X, Y, 2, 2), op: 'raise' });
  p.do({ type: 'terrain', tiles: b.box(X + 3, Y + 3, 4, 2), terrain: 'fresh' }); p.do({ type: 'terrain', tiles: b.box(X, Y, 4, 3), terrain: 'woodland' }); p.do({ type: 'terrain', tiles: b.box(X, Y + 6, 7, 1), terrain: 'lawn' });
  p.do({ type: 'terrain', tiles: [...b.box(X, Y + 3, 3, 3), ...b.box(X + 4, Y, 3, 3), ...b.box(X + 3, Y + 5, 4, 1), ...b.box(X, Y + 7, 7, 1)], terrain: 'taiga' });
  p.do({ type: 'building', def: 'rock_den', x: X + 3, y: Y, rot: 0 });
  p.do({ type: 'prop', items: [...b.box(X, Y, 2, 5), ...b.box(X + 5, Y + 2, 2, 4), ...b.box(X + 5, Y, 2, 1)].flatMap((t, i) => [{ def: i % 3 ? 'juniper' : 'spruce' as const, x: t % w.w + 0.25, y: Math.floor(t / w.w) + 0.25 } as const, ...(i % 4 ? [] : [{ def: 'boulder', x: t % w.w + 0.75, y: Math.floor(t / w.w) + 0.75 } as const])]) });
  p.do({ type: 'barrier', edges: [...face], barrier: 'steel_mesh' });
}
export const STYLES: Record<string, Style> = {
  the_pit: { opening: fixPit, streets: [], reserve: 900 },
  red_ink: { streets: [11, 9], reserve: 500, opening: p => { for (const x of p.st.buildings.filter(q => !q.open)) p.do({ type: 'removeBuilding', id: x.id }); p.do({ type: 'loan', amount: 9000 }); }, research: ['shelter_design', 'souvenirs'] },
  low_tide: { save: 3800, must: [{ species: 'sea_otter', n: 2 }], research: ['kelp_forest', 'souvenirs', 'interpretation', 'reef_craft', 'keeper_talks', 'shelter_design', 'menus'], hurry: true },
  pedigree: { must: [{ species: 'red_panda', n: 3 }, { species: 'snow_leopard', n: 2 }, { species: 'tiger', n: 2 }, { species: 'lemur', n: 6 }, { species: 'penguin', n: 10 }], research: ['enrichment_1', 'preventive_medicine', 'studbooks', 'enrichment_2', 'menus'] },
  tar_and_ice: { save: 9000, must: [{ species: 'smilodon', n: 2 }, { species: 'mammoth', n: 2 }], dig: ['smilodon', 'mammoth'], research: ['heavy_engineering', 'enrichment_1', 'grasslands', 'enrichment_2', 'menus', 'souvenirs'], hurry: true, reserve: 2000 },
  // No room to waste: the parking apron goes, and grazers that get along share a yard.
  short_visit: { share: [['zebra', 'ostrich'], ['giraffe', 'warthog'], ['capybara', 'flamingo'], ['kangaroo', 'peafowl']], opening: p => { const { x, y } = p.st.entrance; p.do({ type: 'bulldoze', tiles: p.b.box(x + 2, 2, 12, y - 1), what: 'paths' }); }, research: ['shelter_design', 'souvenirs', 'cold_country', 'amusements', 'enrichment_1', 'big_cats', 'interpretation', 'members'] },
  deep_time: { save: 9000, must: [{ species: 'triceratops', n: 3 }, { species: 'tyrannosaurus', n: 1 }], dig: ['triceratops', 'tyrannosaurus'], research: ['mesozoic', 'apex', 'forest_floor', 'menus', 'souvenirs', 'enrichment_1', 'cold_country', 'big_cats', 'interpretation', 'amusements', 'members'], hurry: true, reserve: 2500 },
};
