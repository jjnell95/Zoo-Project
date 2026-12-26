import test from 'node:test';
import assert from 'node:assert/strict';
import { CatalogPicks, RECENT_LIMIT } from '../src/ui/picks.ts';
import { everyItem } from '../src/ui/catalogue.ts';

const storage=(raw:string|null=null)=>({
  getItem:()=>raw,
  setItem:(_k:string,v:string)=>{raw=v;},
});

test('a new catalog offers real tools and respects the active species list',()=>{
  const blank=new CatalogPicks(storage());
  const items=everyItem();
  const [ideas]=blank.sections(items);
  assert.equal(ideas.title,'Building ideas');
  assert.equal(ideas.items.length,6);
  assert.ok(ideas.items.some(it=>it.species==='giraffe'));
  const available=items.filter(i=>!i.species);
  assert.equal(blank.sections(available)[0].items.length,5);
  blank.toggle('a:giraffe');blank.picked('a:giraffe');
  assert.deepEqual(blank.sections(available).map(s=>s.title),['Building ideas']);
  assert.deepEqual(blank.sections(items)[0].items.map(i=>i.key),['a:giraffe']);
});

test('pins and recents persist across parks without duplicate or stale cards',()=>{
  const store=storage(),tray=new CatalogPicks(store);
  const wood={key:'b:heavy_timber'},oak={key:'r:oak'},design={key:'bp:local',name:'Garden'};
  tray.picked(wood.key);tray.picked(oak.key);tray.picked(wood.key);
  assert.equal(tray.toggle(oak.key),true);
  tray.toggle(design.key);
  const other=new CatalogPicks(store),renamed={...design,name:'River plaza'};
  assert.deepEqual(other.sections([wood,renamed,oak]),[
    {title:'Pinned',items:[oak,renamed]},{title:'Recently picked',items:[wood]},
  ]);
  assert.deepEqual(other.sections([wood,oak])[0].items,[oak]);
  assert.equal(other.toggle(oak.key),false);
  assert.deepEqual(new CatalogPicks(store).sections([wood,oak]),[{title:'Recently picked',items:[wood,oak]}]);
});

test('recent tools stay bounded and bad or unavailable storage does not block building',()=>{
  const tray=new CatalogPicks(storage('{bad'));
  const items=Array.from({length:RECENT_LIMIT+10},(_,i)=>({key:'b:'+i}));
  for(const it of items)tray.picked(it.key);
  assert.deepEqual(tray.sections(items)[0].items,items.slice(-RECENT_LIMIT).reverse());
  const blocked=new CatalogPicks({getItem(){throw Error('private');},setItem(){throw Error('full');}});
  blocked.picked('b:1');blocked.toggle('b:2');
  assert.deepEqual(blocked.sections(items).map(s=>s.items[0].key),['b:2','b:1']);
  const malformed=new CatalogPicks(storage('{"pins":[null,42,"b:3","b:3"],"recent":{}}'));
  assert.deepEqual(malformed.sections(items)[0].items,[items[3]]);
});
