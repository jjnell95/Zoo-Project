// Three editable stretches of the same walk. Leave the last two path tiles
// at either end level, on rows 14 and 15. Rotate or flip a whole stretch
// to put exhibits on the other side. The animals are a plan, never a purchase.
import type { Blueprint } from '../src/core/blueprint.ts';
import type { GroupPlans, SpeciesId } from '../src/core/types.ts';
import { Board, all, any, band, disc, loose, not, rect } from './starter-kit.ts';

function plan(b:Board, groups:GroupPlans):Blueprint {
  const drawing=b.finish(), community=Object.keys(groups) as SpeciesId[];
  const room={...drawing.rooms[0],name:b.name,groups,...(community.length>1?{community}:{})};
  return {...drawing,rooms:[room]};
}

function tigerHollow(){
  const b=new Board('Tiger Hollow',24,20);
  const forest=loose(12,9,12.7,1.24,1,.08);
  const home=any(rect(6,2,12,11),rect(4,3,16,9),rect(3,5,18,5));
  const pool=any(loose(8,8,3.6,1.25,2),loose(10.7,9.8,2.3,1.5,6));
  const screen=band([[1.6,8],[4.6,2.8],[10,.9],[18,1.8],[21.7,5],[22.5,11]],2.6);
  const trail=any(rect(0,14,24,2),rect(6,13,12,2),rect(18,12,2,3));
  b.soil('woodland',forest);
  b.soil('jungle',home);
  b.soil('woodland',all(home,any(loose(8,4.2,4.6,1.55,3),loose(18,9.6,2.7,1.3,2))));
  b.soil('fresh',pool);
  b.hill(disc(8,4,2.8,1.55));
  b.hill(disc(8,4,1.2,1.5));
  b.path('gravel',trail,'timber');
  b.path('boardwalk',all(trail,rect(6,13,12,3)),'rope');
  b.home('rock_bluff',home,'tiger','cocoa',[['reinforced_glass',(_,y)=>y>=10]]);
  b.gate(19,11,2);
  b.put('rock_den',13,4);
  b.put('scent_post',6,10);
  b.put('scent_log',16,9,3);
  b.put('exhibit_sign',7,13);
  for(const x of [9,15])b.put('bench',x,15,2);
  for(const x of [4,19])b.put('lamp',x,15);
  b.plants([['banyan',5,4],['tree_fern',3,7],['tree_fern',17,5],['banana',18,8],
    ['basalt_columns',10,5,1.15],['basalt_columns',15,4],['hollow_log',14,8],
    ['basalt_columns',6,4],['basalt_columns',7,5],['basalt_columns',9,4],
    ['basalt_columns',17,7],['basalt_columns',19,8],['hollow_log',5,11],
    ['bamboo',4,10],['bamboo',16,4],['kapok',18,3]]);
  b.grove(['banyan','kapok','tree_fern'],screen,2.3,3);
  b.grove(['bamboo','tree_fern'],any(disc(7,4,2.1),disc(18.6,6,1.5),disc(3.5,11.8,1.4)),1.1,5);
  b.drift(['philodendron','giant_fern','bromeliad'],any(screen,disc(6.2,4.8,2.6),
    band([[16,5],[18,5],[19.2,9]],2.6),band([[3,11.4],[5,11],[7.6,11.6]],1.35)),.46,1);
  // Cool pockets of shade against the rock, and a clear approach to
  // the water from the log. Keep the glass side open for watching cats.
  b.drift(['giant_fern','cinnamon_fern','philodendron'],any(
    band([[10.1,4.4],[12.6,3.6],[14.9,4.4],[15.8,6.2]],1.7),
    band([[6,5.7],[8,5.5],[10,6.4]],1.2),disc(14.5,8.4,1.04)),.58,7);
  b.drift(['water_lily','reeds'],all(pool,disc(6.4,7,1.3)),.7,8);
  b.drift(['sedge','soft_rush','pickerelweed'],band([[8.4,5.6],[10.3,6.5],[12,6.9]],.92),.52,8);
  b.soil('woodland',band([[2,17],[6,17.3],[10,16.4],[16,16.7],[22,17.1]],1.65));
  b.plants([['boulder',5.2,17.3],['boulder',5.7,17.6],['boulder',17.6,16.3]]);
  b.grove(['tree_fern','banana'],any(disc(4.5,17.5,1.48),disc(18,16.8,1.7)),1.06,13);
  b.drift(['giant_fern','cinnamon_fern','philodendron','cinnamon_fern'],rect(0,16,24,3),.68,6);
  return plan(b,{tiger:{females:1,males:0,youngFemales:1,youngMales:0}});
}

function irisBend(){
  const b=new Board('Iris Bend',24,20);
  const marsh=disc(12,9.8,12.3,1.21);
  const home=any(rect(5,3,14,9),rect(3,5,18,5),rect(7,4,9,9));
  const lake=any(loose(14.6,7.8,4.8,1.24,1),loose(9,9,3.1,1.65,4));
  const walk=any(rect(0,14,24,2),rect(5,12,2,3),rect(7,13,9,2),rect(16,12,3,3),
    band([[6,15],[10,16.5],[14,16.6],[19,14.6]],2.2));
  b.soil('marsh',marsh);
  b.soil('lawn',home);
  b.soil('mud',all(home,any(loose(10,8,5.3,1.15,2),loose(17,9,3.8,1.2,3))));
  b.soil('fresh',all(home,lake));
  const island=rect(9,15,6,1);
  b.soil('meadow',island);
  b.path('boardwalk',all(walk,not(island)),'rope');
  b.path('boardwalk',all(walk,rect(7,16,10,3)),'lanterns');
  b.drift(['iris','lavender','wild_calla'],island,.9,6);
  b.home('split_rail',home,'capybara','pine');
  b.gate(5,11,2);
  b.put('lean_to',6,4);
  b.put('lean_to',9,4);
  b.put('mud_wallow',4,6);
  b.put('float_toy',14,9);
  b.put('exhibit_sign',15,13);
  b.put('gazebo',11,18,2);
  for(const x of [5,17])b.put('bench',x,15,2);
  for(const x of [3,20])b.put('lamp',x,14);
  b.put('lamp',8,15);
  b.put('lamp',15,15);
  b.plants([['willow',18,4],['water_tupelo',11,5],['bald_cypress',4,5],
    ['papyrus',12,6],['reeds',8,9],['victoria_lily',15,7],['boulder',7,6],['hollow_log',5,9],['hollow_log',8,5],['hollow_log',17,11]]);
  b.grove(['willow','bald_cypress','water_tupelo'],band([[1.4,8],[4,3.5],[12,1.5],[20,3.5],[22.6,9]],2.4),2.25,9);
  b.drift(['royal_fern','buttonbush','iris'],any(disc(5.2,4,1.7),disc(17.5,4,1.8),
    disc(5,9.5,1.3),disc(19,8.5,1.5),disc(11.5,6,1.75)),.15,3);
  b.drift(['reeds','papyrus'],all(home,any(disc(16,5.7,1.7),disc(8,9,1.2),disc(18,8.8,1.2))),.21,6);
  b.drift(['marsh_marigold','soft_rush','sedge','royal_fern'],all(home,any(
    band([[6.5,7.2],[8,7.4],[9.8,7.6]],1.14),
    band([[13.6,4.4],[15.1,4.8],[17.5,6.7]],1.4),
    band([[20,7.8],[18.8,9.9],[17.1,11]],1.28))),.62,14);
  b.drift(['water_clover','water_lily','pickerelweed'],all(lake,
    any(disc(17.9,8,1.64),disc(9.5,9.3,1.32),disc(14.2,4.9,1.2))),.45,9);
  b.drift(['water_lily','lotus','victoria_lily'],all(lake,disc(13.5,8,2.5)),.1,4);
  b.drift(['azalea','hydrangea','iris','marsh_marigold'],all(not(home),any(
    band([[2,12],[2.8,8],[4,4],[8,2],[16,2],[20,4],[21.7,9],[21,12.6]],2.5),
    band([[3,16.7],[6,17],[9,18.6],[15,18.6],[18,17],[21,16.7]],2.4))),.58,13);
  return plan(b,{capybara:{females:3,males:1,youngFemales:1,youngMales:1}});
}

function sunbirdSquare(){
  const b=new Board('Sunbird Square',24,20);
  const home=any(rect(4,2,16,11),rect(2,4,20,7),rect(3,3,18,9));
  const square=any(rect(0,14,24,2),rect(4,13,16,3),disc(12,15.5,4,1.26));
  const plain=disc(12,9.5,12.75,1.26);
  const pool=loose(7.6,9,1.9,1.25,2);
  b.soil('prairie',plain);
  b.soil('savanna',home);
  b.soil('redearth',all(home,any(loose(9.6,8,4.6,1.5,2),loose(17,5.3,3.8,1.4,3))));
  b.soil('fresh',pool);
  b.path('brick',all(square,not(home)),'stone');
  b.path('sunburst',disc(12,16,1.8),'stone');
  b.hill(disc(12,5.5,2.2,1.2));
  b.home('heavy_timber',home,'zebra','cream',[['glass_wall',(_,y)=>y>=9]]);
  b.gate(19,12,2);
  b.put('heated_house',16,3);
  b.put('lean_to',6,3);
  b.put('salt_lick',6,6);
  b.put('scent_post',10,11);
  b.put('browse_rack',15,9,3);
  b.put('exhibit_sign',9,13);
  b.put('lemonade',7,16,2,['sunflower','cream']);
  b.put('popcorn_cart',16,16,2,['poppy','cream']);
  for(const x of [5,18]){
    b.put('flag_pole',x,15);
    b.put('bench',x,13,2);
  }
  for(const x of [8,15])b.put('lamp',x,15);
  b.put('bin',17,15);
  b.plants([['baobab',19,5],['acacia',4,6],['acacia',13,4],['acacia',17,9],
    ['sausage_tree',9,4],['boulder',8,6],['boulder',7,7],['sandstone_slab',17,8],['sandstone_slab',19,6]]);
  b.grove(['acacia','sausage_tree','baobab'],band([[2,9],[1.5,4],[9,1],[18,1],[22.5,5],[22,10]],1.75),2.7,6);
  b.drift(['elephant_grass','feather_grass'],any(disc(4,5,1.5),disc(19.5,6,1.8),disc(9,4.5,1.7)),.54,7);
  b.drift(['flower_bed_red','flower_bed_yellow'],any(
    band([[2,16.6],[6,17.6],[10,19]],1.75),band([[22,16.6],[18,17.6],[14,19]],1.75)),.58,2);
  return plan(b,{zebra:{females:3,males:1,youngFemales:0,youngMales:1},giraffe:{females:1,males:1,youngFemales:1,youngMales:0}});
}

export const DISTRICTS=[
  {id:'districtforest',print:tigerHollow,blurb:'A quiet forest walk past a tiger and cub, with a pool and a rocky den.'},
  {id:'districtgarden',print:irisBend,blurb:'A lush waterside garden with six capybaras, lilies and a lantern walk.'},
  {id:'districtclassic',print:sunbirdSquare,blurb:'A colorful plaza beside a shared grassland for zebra and giraffe families.'},
];
