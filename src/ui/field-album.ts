import { LIVING_GIANTS, THUNDER_ANIMALS, MYTH_ANIMALS, BLOSSOM_ANIMALS, AURORA_ANIMALS, CANYON_ANIMALS, ISLAND_LAND, ISLAND_SEA, OCEAN_WHALES, WILD_HUNTERS } from '../content/ids.ts';
import { SPECIES } from '../content/species.ts';
import { FIELD_TOTAL, MOMENTS, type FieldAnimal } from '../core/field-moments.ts';
import type { App } from './app.ts';
import { h } from './dom.ts';
import { icon } from './icons.ts';
import { openTour, mythicPark, thunderPark, riverPark, blossomPark, auroraPark, canyonPark, islandPark, whalePark, type Park } from './parks.ts';
import { fieldSubject, SHOWCASE } from './camera-routes.ts';
import './field-album.css';

export function fieldPass(app:App,open:()=>void){
  return h('button',{class:'field-pass',onclick:open,'aria-label':'Must-see animals','aria-haspopup':'dialog'},
    icon('binoculars'),h('b',null,'Must-see animals'),
    h('span',null,'Choose an animal to watch'),
    h('strong',null,icon('star'),app.fieldStars.count+' / '+FIELD_TOTAL+' field stars'),icon('right'));
}

/** The menu and the camera share a notebook, even when browser storage
 * is unavailable. Only a live sighting in the camera earns a star. */
export function fieldAlbum(app:App,close:()=>void,loaded:()=>void){
  const stars=app.fieldStars;
  const welcome=stars.count===FIELD_TOTAL?'All field stars collected! Revisit any animal.':
    'Pick an animal to start a fresh visit. Invite the behavior in Field notes and watch to earn a star.';
  const note=h('div',{class:'field-intro',role:'status'},welcome);
  const book=h('div',{class:'field-pages'},note);

  const watch=async(park:Park,id:FieldAnimal,button:HTMLButtonElement)=>{
    if(book.hasAttribute('aria-busy'))return;
    book.setAttribute('aria-busy','true');
    button.setAttribute('aria-busy','true');
    note.textContent='Opening '+park.name+'…';
    try{
      const opened=await openTour(app,park,'visit',()=>book.isConnected,loaded,close);
      if(!opened)return;
      const animal=fieldSubject(app.sim(),id);
      if(animal)app.spotlight(animal.id,SHOWCASE,true);
    }catch(e){
      book.removeAttribute('aria-busy');
      button.removeAttribute('aria-busy');
      const message=e instanceof Error?e.message:'That zoo could not be opened.';
      if(!book.isConnected){app.toast(message,'bad');return;}
      note.textContent=message;
      note.scrollIntoView({block:'nearest'});
    }
  };

  function page(park:Park,theme:string,ids:FieldAnimal[]){
    const count=ids.filter(id=>stars.has(id)).length;
    const head=h('h3',null,park.name,h('span',null,icon('star'),count+' / '+ids.length));
    const cards=ids.map(id=>{
      const name=SPECIES[id].name,earned=stars.has(id);
      const label='Watch '+name+(earned?' · Star collected':'');
      const button=h('button',{class:'field-stop'+(earned?' earned':''),'aria-label':label,
        title:label+' · '+park.name,'data-species':id},
        h('span',{class:'field-print'},app.portrait('species',id)),
        h('span',null,h('b',null,name),h('small',null,MOMENTS[id][1])),
        icon(earned?'star':'play'));
      button.addEventListener('click',()=>void watch(park,id,button));
      return button;
    });
    book.append(h('section',{class:theme,'aria-label':park.name},head,h('div',{class:'field-cards'},cards)));
  }
  page(mythicPark,'field-mythic',[...MYTH_ANIMALS]);
  page(thunderPark,'field-thunder',[...THUNDER_ANIMALS]);
  page(riverPark,'field-river',[...LIVING_GIANTS]);
  page(blossomPark,'field-blossom',[...BLOSSOM_ANIMALS]);
  page(auroraPark,'field-aurora',[...AURORA_ANIMALS]);
  page(canyonPark,'field-canyon',[...CANYON_ANIMALS]);
  page(whalePark,'field-coast',[...OCEAN_WHALES,...WILD_HUNTERS]);
  page(islandPark,'field-isles',[...ISLAND_LAND,...ISLAND_SEA]);
  book.append(h('small',null,'Each star unlocks a stamp for that animal’s postcards. Stars stay in this browser across zoos.'));
  return book;
}
