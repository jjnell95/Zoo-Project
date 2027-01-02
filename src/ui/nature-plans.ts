// Inspect a live copy of a designer recipe. The player's draft stays
// untouched until they choose to edit a plan.
import type { Rot, SpeciesId } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { REGIONS, REGION_IDS } from '../content/regions.ts';
import { LIVING_GIANTS, THUNDER_ANIMALS, MYTH_ANIMALS, ISLAND_LAND, ISLAND_SEA, OCEAN_WHALES, WILD_HUNTERS } from '../content/ids.ts';
import { HUNTERS } from '../core/wildlife.ts';
import { naturePlan, planRegion, plansForRegion, type PlanSpecies } from '../sim/nature-plans.ts';
import { habitatPrint, type Enclosure } from '../sim/habitat-print.ts';
import { turnPrint } from '../sim/blueprint.ts';
import { plannedNumber } from '../sim/adoption.ts';
import type { App } from './app.ts';
import { btn, iconBtn } from './parts.ts';
import { h, fill } from './dom.ts';
import { modelTable } from './model-table.ts';

const hints:Partial<Record<PlanSpecies,string>>={
  red_crowned_crane:'Give two adults a clear patch of grass. Invite the pair to dance and watch the black wing feathers unfold.',
  sika_deer:'Blue flowers mark the edge of the glade. Try Lift the tail to spot a flash of white among the trees.',
  golden_pheasant:'Use the low window by the hostas. Choose a male and try Show the feathers to open his striped cape.',
  tanuki:'Look for the pup among the red camellias. Try Check the breeze to see its nose twitch.',
  golden_takin:'The herd climbs a rocky slope under the pines. Ask an adult to toss its horns.',
  golden_snub_nosed_monkey:'The troop can use ropes above the grass. Invite a climb and follow an adult across to a tower.',
  koi:'Use a boardwalk to look down on the colors. Try Swim in a school, then follow a koi below the surface.',
  giant_salamander:'The folds along its sides move with every step. Try a walk over the sand or a shrimp hunt in the moss.',
  chilean_flamingo:'Keep the mud island low and open. Try Show wing feathers to see the black flight feathers beneath the pink.',
  southern_viscacha:'Keep a dry landing beside the rocks. Try Listen on the rocks to see the ears swivel.',
  huemul:'Keep leafy branches and a quiet clearing within reach. Try Watch the hillside when a buck steps out.',
  kodkod:'Keep the approach to the rocks clear. Try Look into the canopy to see this little cat track movement overhead.',
  darwins_fox:'Set a scent log near the woodland edge. Try Sniff for food and follow the fox’s gaze.',
  south_american_sea_lion:'Leave a clear slope between the salt pool and the beach for the pups. Watch how the colony comes ashore.',
  guanaco:'Leave an open sweep of grass between the rocks. Try Scan the horizon to see a guanaco stand watch.',
  patagonian_mara:'Keep the grass short around the warren. Try Listen for danger and watch those long ears turn.',
  lesser_rhea:'Leave a long runway along the glass. Try Fan spotted wings to see the feathers spread.',
  southern_pudu:'Leave a gap in the thicket for a quiet view. Try Test the air when a pudu comes into the open.',
  culpeo:'Leave patches of bare ground between the shrubs. Try Track a scent and watch the fox lower its muzzle.',
  river_otter:'Keep the bends clear of reeds. Try Fish together to see the otters chase a school through the deep channel.',
  beaver:'Plant willows across the pond. Try Gather a branch and follow the beaver back to its island lodge.',
  red_panda:'Keep a gap in the bamboo. Try Forage for fruit to watch a red panda search the berry bushes by the path.',
  mallard:'Leave an open bend between the floating plants. Try Lead ducklings to watch a family pass the viewing glass.',
  black_swan:'Keep the middle of the pond clear for a family swim and the pair’s bowing display.',
  black_necked_swan:'Leave room between the beds for the family to turn. The smallest cygnet can climb onto its mother’s back.',
  trumpeter_swan:'Plant low leaves near the front. Give these long necks room to reach under the surface.',
  hooded_merganser:'Place a deep pool beside the reeds. Watch a merganser dive after a minnow and bring it to the surface.',
  shoveler:'Paint a broad shelf of shallow water. Watch the bill sweep sideways through tiny prey.',
  mandarin_duck:'Shade a backwater with trees. Keep a low margin at the front to see the drake’s orange sails.',
  canada_goose:'Carry the grazing lawn right down to the pond, away from the busiest path. Try a swim with the goslings.',
  bar_headed_goose:'Set short grass beside the lake. Leave a clear passage from the feeding spot to the water.',
  wood_duck:'Frame the pond with tall trees. Put the viewing window on the sunny side so you can watch the ducklings.',
  pintail:'Paint a long reed bed at the back of the pond. Leave the front open for dabbling.',
  ruddy_duck:'Add deep water for diving with a fringe of reeds. Watch the upright tail disappear below the surface.',
  nene:'Keep this pool small. Plant low grasses among the volcanic rocks and leave room on the upland turf for grazing.',
  pelican:'Keep a long stretch of clear water. Invite the flock to herd fish toward a shallow bank.',
  australian_pelican:'Set low planting at the front of the lagoon. Leave open water between the resting beaches.',
  brown_pelican:'Shelter a saltwater pool with a basalt headland. Keep the center deep and leave the sand clear.',
  raccoon:'Leave a dry bank beside the creek. Invite a raccoon to feel for a catch with its front paws.',
  black_bear:'Keep the fishing bank open. Give the cubs room to play in the shade of the redwoods.',
  elk:'Frame the grazing meadow with tall trunks. Try a low bed of sorrel along the viewing path.',
  california_condor:'Leave a wide clearing over the scree. Try a flight to find where the birds bank into the rising air.',
  bighorn:'Build granite outcrops behind the ridge. Leave a level shelf for the sheep to sun themselves.',
  cougar:'Plant the largest sequoia behind the cave to keep the ledge in view.',
  moose:'Keep a bank open beside the bogbean. Test the habitat to watch the moose reach for pond leaves.',
  sable:'Give the sable cover between the den and the trees. Leave a clear view of the ledge.',
  canada_lynx:'Frame the sunlit cave roof with firs. The lynx can leap onto it to rest.',
  great_grey_owl:'Give the owls room to fly between trees. Try a tall fir at each end.',
  binturong:'Keep a clear route from the tower to nearby branches. The binturongs can cross on ropes.',
  bairds_tapir:'Plant low ferns along the bank. Test the pool with the calf and its parents.',
  brush_tailed_porcupine:'Leave a patch of bare earth for digging between the ferns and the water.',
  scottish_wildcat:'Keep a gap in the trees above the cave. Look for the kitten playing with its mother.',
  european_badger:'Group the trees along one edge. Leave soft open ground in front of the sett for digging.',
  fallow_deer:'Keep a clearing for the herd to graze. Add low flowers along the woodland edge.',
  crested_porcupine:'Set rocks behind a sandy clearing. Leave room to see the adults raise their quills.',
  cape_porcupine:'Try quiver trees against the rocks and low dune grass near the viewing path.',
  addax:'Let the herd graze in the open. Place the tallest planting beyond the dunes.',
  sand_cat:'Leave a route between the den and the rocks for the kitten to follow its mother.',
  bobcat:'Keep the lookout clear. Try Track a sound to see the cat turn its head and ears.',
  ringtail:'Put a slab near the glass. Try Raise the tail to watch the dark and pale rings move together.',
  jackrabbit:'Leave a sandy lane between shrubs. Try Listen for footsteps to watch the ears turn independently.',
  gambels_quail:'Group bushes around a clearing. Try Keep watch to see one quail raise its head above the covey.',
  roadrunner:'Keep a long clearing between the clumps of desert grass for running.',
};

export function browseNature(app:App, current:SpeciesId, done:(plan?:Enclosure, turn?:Rot)=>void){
  const sim=app.sim();
  const regions=REGION_IDS.map(id=>({
    id,label:REGIONS[id].label,picture:app.portrait('prop',REGIONS[id].canopy[1]),choices:plansForRegion(id),
  }));
  // Each shortcut opens the same editable drawings as the biome tabs.
  const hunters=new Set<PlanSpecies>(WILD_HUNTERS);
  for(const {choices} of regions)for(const id of choices)if(HUNTERS.has(id))hunters.add(id);
  const groups:{id:string; label:string; picture:HTMLElement; choices:PlanSpecies[]}[]=[
    {id:'giants',label:'Living giants',picture:app.portrait('species','forest_elephant'),choices:[...LIVING_GIANTS]},
    {id:'thunder',label:'Thunder Basin',picture:app.portrait('species','dreadnoughtus'),choices:[...THUNDER_ANIMALS]},
    {id:'myths',label:'Mythic Isles',picture:app.portrait('species','dragon'),choices:[...MYTH_ANIMALS]},
    {id:'whales',label:'Whales',picture:app.portrait('species','right_whale'),choices:[...OCEAN_WHALES,'bowhead_whale']},
    {id:'hunters',label:'Predators',picture:app.portrait('species','sumatran_tiger'),choices:[...hunters]},
    {id:'isles',label:'Islands',picture:app.portrait('species','quokka'),choices:[...ISLAND_LAND,...ISLAND_SEA]},
    ...regions,
  ];
  const region=planRegion(current)??sim.state.design?.region??'taiga';
  let selected:typeof groups[number]=groups.find(g=>['giants','thunder','myths'].includes(g.id)&&g.choices.some(id=>id===current))
    ??regions.find(g=>g.id===region)??regions[0];
  let subject=selected.choices.find(id=>id===current)??first(selected.choices);
  let choice:Enclosure, spin:Rot=0, layout:ReturnType<typeof habitatPrint>;
  const art=h('img',{draggable:'false',alt:'Nature plan model'});
  const title=h('h3'), animals=h('div',{class:'hp-wild-list',role:'group','aria-label':'Habitat plans'});
  const info=h('div',{class:'pz-hint',role:'status'}), summary=h('div');
  const accept=btn('Edit this plan',()=>done(choice,spin),{icon:'check',kind:'main'});
  const exit=btn('Back to draft',()=>done());
  function first(choices:PlanSpecies[]){
    return choices.find(s=>sim.canBuy(s).ok)??choices[0];
  }
  function rotate(step:number){spin=((spin+step+4)%4) as Rot;table.draw();}
  const table=modelTable(art,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Rotate plan left',()=>rotate(-1)),
    iconBtn('turnRight','Rotate plan right',()=>rotate(1))),
    (light,large)=>layout?app.game.view.design(turnPrint(layout.print,spin,false),large?960:620,undefined,true,light):'');
  const tabs=groups.map(group=>h('button',{'data-region':group.id,onclick:()=>{
    if(selected===group)return;
    selected=group;
    if(!selected.choices.includes(subject))subject=first(selected.choices);
    showList();
  }},group.picture,h('span',null,group.label)));
  function showPlan(){
    spin=0;
    choice=naturePlan(sim,subject);
    layout=habitatPrint(sim,choice);
    const available=sim.canBuy(subject);
    for(const b of animals.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.animal===subject));
    const blocked=!available.ok||!layout;
    title.textContent=choice.name;
    info.classList.toggle('warn',blocked);
    info.textContent=!available.ok?available.reason??'This species is locked.':!layout?'Research a suitable barrier for this species.':hints[subject]??SPECIES[subject].designNote;
    accept.disabled=blocked;
    const group=plannedNumber(subject,choice.groups);
    fill(summary,h('b',null,SPECIES[subject].name),
      h('span',null,choice.width+' × '+choice.depth+' enclosure · '+group+(group===1?' animal':' animals')));
    table.clear();
    if(layout)table.draw();
  }
  function showList(){
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(groups[i]===selected)));
    fill(animals,selected.choices.map(id=>{
      const p=naturePlan(sim,id), locked=!sim.canBuy(id).ok;
      return h('button',{'data-animal':id,'aria-label':SPECIES[id].name,onclick:()=>{
        if(subject!==id){subject=id;showPlan();}
        // In a stacked layout, bring the new model back into view.
        if(title.getBoundingClientRect().top<0)title.scrollIntoView({block:'start'});
      }},app.portrait('species',id),
      h('span',null,h('b',null,SPECIES[id].name),h('small',null,p.name)),
      h('small',null,locked?'Locked':p.width+' × '+p.depth));
    }));
    showPlan();
  }
  showList();
  return h('div',{class:'hp-wild'},
    h('div',{class:'pz-body'},
      h('div',{class:'hp-model'},h('div',{class:'pz-view'},title,table.el),info),
      h('div',{class:'pz-right'},h('h3',null,'Nature plans'),
        h('div',{class:'hp-wild-tabs',role:'group','aria-label':'Habitat collections and biomes'},tabs),animals,
        h('small',null,'Edit the family, terrain and planting before you build. Your current draft will be kept.'))),
    h('div',{class:'pz-footer'},summary,exit,accept));
}
