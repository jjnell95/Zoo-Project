import type { App } from './app.ts';
import type { Dialogs } from './dialogs.ts';
import { collections, type Facets } from './catalog-query.ts';
import { h } from './dom.ts';
import { btn } from './parts.ts';
import { icon } from './icons.ts';
import { BIOME } from './text.ts';
import { REGIONS, REGION_IDS } from '../content/regions.ts';

/** Narrow controls open into the same accessible, pausing sheet as other
 * design tools. Filtering a large exhibit is explicit and can be undone. */
export function facetSheet(app: App, dialogs: Dialogs, current: Facets,
  count: (draft: Facets) => number, apply: (f: Facets) => void) {
  const draft = { ...current }, sim = app.sim();
  const ref = app.selected();
  const id = ref?.type === 'animal' ? sim.d.byId.animal(ref.id)?.exhibit : ref?.type === 'exhibit' ? ref.id : undefined;
  const exhibits = sim.state.exhibits.slice().sort((a,b) => Number(b.id === id) - Number(a.id === id) || a.name.localeCompare(b.name));
  dialogs.show('Catalog filters', close => {
    const total = h('output', {'aria-live':'polite'});
    const show = () => { const n = count(draft); total.textContent = n + (n === 1 ? ' match' : ' matches'); };
    const check = (key: 'affordable'|'unlocked'|'pinned', label:string) => {
      const field = h('input',{ type:'checkbox', onchange: () => { draft[key] = field.checked; show(); } });
      field.checked = !!draft[key];
      return h('label',{class:'tick'},field,h('i',{'aria-hidden':'true'},icon('check')),label);
    };
    const choice = (key:'biome'|'region'|'collection'|'exhibit', label:string, first:string, values:string[][]) => {
      const field = h('select',{ onchange: () => {
        if (!field.value) delete draft[key];
        else if (key === 'exhibit') draft.exhibit = Number(field.value);
        else Object.assign(draft,{[key]:field.value});
        show();
      }}, h('option',{value:''},first), values.map(([value,title])=>h('option',{value},title)));
      field.value = String(draft[key] ?? '');
      return h('label',null,label,field);
    };
    const room = h('input',{type:'number',min:1,max:65536,step:1,placeholder:'Any size',value:draft.room,oninput:()=>{
      if (room.validity.valid && room.value) draft.room = room.valueAsNumber;
      else delete draft.room;
      show();
    }});
    show();
    return h('div',{class:'cq-sheet'},
      h('div',{class:'cq-checks'},check('unlocked','Unlocked'),check('affordable','Affordable'),check('pinned','Pinned')),
      h('small',null,'Affordability checks the listed price for one item. Construction and group totals depend on placement.'),
      h('div',{class:'cq-fields'},choice('biome','Habitat','Any habitat',Object.entries(BIOME)),
        choice('region','Landscape','All landscapes',REGION_IDS.map(k => [k, REGIONS[k].label]))),
      h('small',null,'Landscapes include their featured wildlife, canopy and ground plants.'),
      h('h3',null,'Wildlife only'),
      h('div',{class:'cq-fields'},choice('collection','Collection','All collections',Object.entries(collections)),
        h('label',null,'Starter group · max tiles',room)),
      choice('exhibit','Exhibit match','Any exhibit',exhibits.map(e=>[String(e.id),e.name+(e.id===id?' · selected':'')])),
      h('small',null,'The match checks current neighbors, water type and fence condition. Check usable space and habitat quality in the adoption preview.'),
      h('div',{class:'cq-foot'},total,
        btn('Clear filters',()=>{close();apply({});}),
        btn('Apply',()=>{if(room.reportValidity()){close();apply(draft);}},{kind:'main',icon:'check'})));
  }, {cls:'catalog-sheet'});
}
