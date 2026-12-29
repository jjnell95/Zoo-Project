import type { Animal, Sim, SpeciesId } from '../core/types.ts';
import { SPECIES, TERRAIN } from '../content/index.ts';
import { groundGoals } from '../sim/ground-plan.ts';
import { homeSpecies } from '../sim/coastal.ts';
import { habitatMeasures } from '../sim/suitability.ts';
import { api } from './simapi.ts';
import { btn, catOf, section } from './parts.ts';
import type { App } from './app.ts';
import { h, type Binds } from './dom.ts';
import { icon } from './icons.ts';
import { favorites } from './catalogue.ts';
import { plural } from './text.ts';

/** A candidate needs to get along with every species already in the exhibit.
 * Forecast a full social group so the player can see how much room it takes. */
export function companions(s: Sim, exhibit: number, species: SpeciesId) {
  const residents = new Set(s.d.animalsIn(exhibit).map(a => a.species));
  const tank = !!s.d.byId.exhibit(exhibit)?.tank;            // a beach takes seals, and no dolphins
  return SPECIES[species].mixes.filter(id => {
    if ((homeSpecies(id, tank).water === 'aquatic') !== tank || residents.has(id) || (s.scenario.only && !s.scenario.only.includes(id))) return false;
    return [...residents].every(other => SPECIES[other].mixes.includes(id) &&
      !SPECIES[other].prey.includes(id) && !SPECIES[id].prey.includes(other));
  }).map(id => ({ id, score: Math.round(api.forecast(s, exhibit, id).score) })).sort((a, b) => b.score - a.score);
}

export function habitatChart(app: App, b: Binds, animal: () => Animal) {
  const sim = app.sim(), v = sim.d.versions, world = sim.state.world;
  return b.swap(h('div', { class: 'hab-chart' }), () => {
    const id = animal().exhibit;
    return [id, v.exhibits, v.terrain, v.props, v.buildings, v.barriers, sim.state.research.done.length,
      api.season(sim), sim.d.animalsIn(id).map(a => a.id+'-'+Number(api.isAdult(sim,a))).join('.')].join('|');
  }, () => {
    const a = animal(), sp = SPECIES[a.species], e = sim.d.byId.exhibit(a.exhibit);
    if (!e) return h('p', null, 'Move this animal into an exhibit to plan its habitat.');
    const readings=habitatMeasures(sim,a);
    const pct=(v:number)=>Math.round(v*1000)/10+'%';
    const measure=(label:string,have:string,want:string,low=false)=>h('div',{class:'kv'},h('span',null,label),
      h('b',{class:low?'neg':''},have+' / '+want));
    const pals = companions(sim, e.id, sp.id);
    const supplies = favorites(sim, sp).filter(x => x.tool.kind !== 'terrain');
    const adopt = (id: SpeciesId) => app.dock(catOf(SPECIES[id]), 'a:' + id);
    const same = sim.d.animalsIn(e.id).filter(other => other.species === a.species);
    const species = [...new Set(sim.d.animalsIn(e.id).map(resident => resident.species))];
    const goals = groundGoals(world, e, a.species, species);
    const title = h('div', { class: 'ground-caption' }, h('b', null, species.length > 1 ? 'Shared ground' : 'Ground mix'), h('span', null, 'Tiles / goal'));
    return [
      h('p', { class: 'species-line' }, sp.name, ' · ', plural(e.tiles.length, 'tile')),
      readings&&section('Now / target',
        measure('Area',String(readings.area),plural(readings.required,'tile'),readings.area<readings.required),
        measure('Suitable cover',pct(readings.compatible),pct(readings.target),readings.compatible<readings.target),
        readings.foreign>0?h('small',null,'Unsuitable cover · '+pct(readings.foreign)):null,
        readings.shelter&&measure('Shelter capacity',String(readings.shelter.have),String(Math.ceil(readings.shelter.want)),readings.shelter.have<readings.shelter.want),
        h('small',null,'Cover counts plant size and fit. '+(species.length>1?'Space includes a share for the other species.':''))),
      h('p', { class: 'faint' }, sp.designNote),
      h('div',{class:'ex-management'},
        btn('Edit terrain',()=>app.editTerrain(e.id),{icon:'brush',kind:'main'}),
        btn('Furnish exhibit',()=>app.furnish(e.id),{icon:'house'}),
        btn('Plant exhibit',()=>app.plantExhibit(e.id),{icon:'tree'}),
        e.tank&&btn('Aquarium passage',()=>app.passage(e.id),{icon:'crowd'}),
        btn(e.tank?'Tank walls':'Edit fence',()=>app.editFence(e.id),{icon:'wall'}),
        btn('Feeding spot',()=>app.feedingSpot(e.id),{icon:'food'})),
      species.length > 1 && !e.tank && h('small', null, 'Targets reserve water for all residents.'),
      section(title, h('div', { class: 'soil-chart' }, goals.map(g => {
        const ground = TERRAIN[g.id], n = g.want - g.have;
        const cells = [h('i', { style: 'background:linear-gradient(135deg,' + ground.color + ',' + ground.colorB + ')' }),
          h('span', null, ground.name), h('b', null, g.have + ' / ' + g.want), icon(n > 0 ? 'spade' : n === 0 ? 'check' : 'minus')];
        if (n <= 0) return h('div', { class: 'soil-row' }, cells);
        return h('button', { class: 'soil-row', title: 'Paint the missing ' + plural(n, 'tile'),
          onclick: () => {
            app.dock('ground', 't:' + g.id);
            app.tools.setOpts({ target: { exhibit: e.id, species: sp.id } });
          } }, cells);
      })), goals.some(g => g.have < g.want) && h('small', null, 'Choose a shovel, then point inside this exhibit. The brush adds only the missing tiles.')),
      supplies.length > 0 && section('Habitat supplies', h('div', { class: 'supply-row' }, supplies.map(x =>
        h('button', { title: x.name, 'aria-label': x.name, onclick: () => app.dock(x.cat, x.key) }, 'kind' in x.pic ? app.portrait(x.pic.kind, x.pic.id) : icon(x.pic.icon))))),
      section('Social group', h('p', null, same.length + ' here · ' + (sp.groupMax === 1 ? 'Lives alone' : 'Prefers ' + sp.groupMin + ' to ' + sp.groupMax)),
        same.length < sp.groupMax && btn('Adopt another', () => {
          adopt(sp.id); app.tools.setOpts({ group: false, sex: a.sex === 'f' ? 'm' : 'f' });
        }, { icon: 'paw' })),
      pals.length > 0 && section('Compatible species', h('small', null, 'Predicted habitat fit for a new group'),
        pals.map(({ id, score }) => h('button', { class: 'companion', onclick: () => adopt(id) },
          app.portrait('species', id), h('span', null, SPECIES[id].name), h('b', null, score + '%')))),
    ];
  });
}
