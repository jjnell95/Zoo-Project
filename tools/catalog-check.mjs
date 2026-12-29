// CHROMIUM_PATH=/usr/bin/chromium node tools/catalog-check.mjs HTML SHOTS [SAVE]
import assert from 'node:assert/strict';
import { harness,launch } from './release-browser.mjs';
const browser=await launch();
try{
  const api=await harness({browser,prefs:{quality:'auto'}});
  const {page,load,press,shot,btn,label,frame}=api;
  try {
    await load(process.argv[4]||'src/content/southern-skies.zoo.txt');
    const metadata=await page.locator('meta[name="viewport"]').getAttribute('content');
    await press('/');const search=page.locator('.panel .find input[type=search]');
    await search.fill('a');
    const grid=page.locator('.panel .grid[role=listbox]'), cards=grid.locator('.it');
    const active=()=>page.evaluate(()=>document.activeElement?.getAttribute('data-key'));
    const stop=()=>grid.locator('.it[tabindex="0"]').count();
    const filter=label('Filter catalog'),sort=label('Sort catalog');
    if (process.env.BEFORE) {
      console.log('old controls',metadata,await cards.count(),await filter.isVisible(),await sort.isVisible(),await cards.evaluateAll(a=>a.filter(o=>o.tabIndex===0).length));
      await shot('catalog-original');await press('Escape');await press('F1');await shot('help-original');
    } else {
      assert(!metadata.includes('maximum-scale'));
      assert(await filter.isVisible() && await sort.isVisible());
      await label('Search scope').selectOption('wildlife');await filter.selectOption('Savanna');
      await sort.selectOption('price');await btn('More filters').click();
      const sheet=page.getByRole('dialog',{name:'Catalog filters'});
      await sheet.getByText('Unlocked',{exact:true}).click();await sheet.getByText('Affordable',{exact:true}).click();
      await shot('catalog-facets');await btn('Apply',sheet).click();
      const names=()=>cards.locator('.it-label').allTextContents();
      const costs=async()=>await cards.locator('.it-c').evaluateAll(a=>a.map(x=>Number(x.textContent.replace(/[^0-9.]/g,''))));
      const price=await costs();console.log('price',price);
      assert(price.length>=3);assert.deepEqual(price,price.slice().sort((a,b)=>a-b));
      await sort.selectOption('abc');
      const order=await names();console.log('matched',order);
      assert.deepEqual(order,order.slice().sort((a,b)=>a.localeCompare(b,'en')));
      assert.equal(await filter.inputValue(),'Savanna');
      assert.equal(await search.inputValue(),'a');
      assert.equal(await stop(),1);
      await page.mouse.move(2,2);
      await search.focus();await press('ArrowDown');
      const first=await cards.first().getAttribute('data-key');assert(first);
      assert.equal(await active(),await grid.locator('.it[tabindex="0"]').getAttribute('data-key'));
      await press('End');assert.equal(await active(),await cards.last().getAttribute('data-key'));
      await press('Home');assert.equal(await active(),first);
      await press('ArrowRight');assert.equal(await active(),await cards.nth(1).getAttribute('data-key'));
      await press('ArrowDown');const down=await active();assert.notEqual(down,first);
      await press('ArrowUp');assert.equal(await active(),await cards.nth(1).getAttribute('data-key'));
      await press('Enter');const picked=await active();assert(picked);
      assert.equal(await grid.locator('[aria-selected=true]').count(),1);
      await shot('catalog-sorted');
      await press('Tab');assert.equal(await active(),null);await press('Shift+Tab');assert.equal(await active(),picked);
      await press('Home');await press('Space');assert.equal(await active(),first);
      assert.equal(await cards.first().getAttribute('aria-selected'),'true');
      await press('Tab');await press('Enter');
      console.log('pin',await page.locator('.det .catalog-pin').getAttribute('aria-label'));
      assert.equal(await cards.first().evaluate(n=>n.classList.contains('pinned')),true);
      await search.fill('xzqx');assert.equal(await cards.count(),0);
      await shot('catalog-empty');await btn('Reset',page.locator('.departments')).click();
      assert.equal(await filter.inputValue(),'');assert.equal(await sort.inputValue(),'');
      assert.equal(await search.inputValue(),'');assert(await cards.count()>150);
      await btn('Find something').click();await search.fill('equus quagga');
      assert.equal(await cards.first().getAttribute('data-key'),'a:zebra');
      await search.fill('');await search.press('ArrowDown');assert.equal(await active(),first);
      await press('End');await press('Home');assert.equal(await active(),first);
      await press('ArrowDown');if(await cards.count()>1)assert.notEqual(await active(),first);
      await shot('catalog-pinned');
      await search.press('Escape');await press('Escape');if(await grid.isVisible())await press('Escape');
      await press('F1');
      const keyRows=await page.locator('.keys .key').evaluateAll(nodes=>nodes.map(n=>[...n.querySelectorAll('kbd')].map(k=>k.textContent).join(' ')));
      for(const k of ['Shift H','Shift J','Shift T','Ctrl S','Ctrl Y','Ctrl Shift Z'])assert.equal(keyRows.filter(x=>x===k).length,1,k);
      await page.locator('.key').filter({hasText:'Building workshop'}).scrollIntoViewIfNeeded();
      await shot('help-shortcuts');await press('Escape');
      await press('Shift+L');await btn('Enclosure').click();
      for(const species of ['guanaco','elephant','triceratops','brachiosaurus']) {
        await label('Habitat species').selectOption(species);
        const options=label('Back fence').locator('option[value=moat]');
        const yes=['guanaco','elephant'].includes(species);
        assert.equal(await options.count(),+yes,species);
        if(yes)await label('Back fence').selectOption('moat');
        else {await page.locator('.hp-exclusion').scrollIntoViewIfNeeded();console.log(species,await page.locator('.hp-exclusion').textContent());}
        await shot('moat-'+species);
      }
      await press('Escape');await press('b');
      await grid.locator('[data-key="b:moat"]').click();await shot('moat-description');
      await press('l');
      await grid.locator('[data-key="a:zebra"]').click();
      await btn('Compare',page.locator('.det')).click();
      for(const id of ['giraffe','ostrich','lion']) {
        await label('Add species').selectOption(id);
        if(id==='ostrich')assert((await page.locator('.cp p').textContent()).includes('Compatible starter groups'));
      }
      assert.equal(await page.locator('.cp-card').count(),4);
      assert.equal(await page.locator('.cp-pairs li').count(),6);
      assert.equal(await page.locator('.cp-pairs .cp-together').count(),3);
      await shot('wildlife-comparison');
      await btn('Remove Lion').click();
      assert.equal(await page.locator('.cp-card').count(),3);
      await btn('Back to catalog').click();
      await press('Control+s');await frame();assert(await page.getByRole('dialog').isVisible());
      await press('Escape');await press('Meta+s');assert(await page.getByRole('dialog').isVisible());
      await press('Escape');await press('/');await search.fill('keyboard');await press('Control+z');
      assert(!(await page.getByRole('dialog').isVisible()));
    }
  } catch(e){await shot('catalog-failure');throw e;}
  await api.finish();
}finally{await browser.close();}
