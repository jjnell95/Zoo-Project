// Offline hit-target and overlap regression checks for the entrance and park.
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , html = 'dist/zoo-director.html', shots] = process.argv;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const matrix = [[1440,900],[1366,768],[1152,720],[1024,600],[900,540],[820,670],[768,1024],
  [720,480],[720,360],[844,390],[390,844],[320,568],[1280,720,true],[1024,768,true],[390,844,true]];
const errors = [];
try {
  const page = await browser.newPage({ offline: true, hasTouch: true, reducedMotion: 'reduce' });
  page.setDefaultTimeout(120000);   // starting a zoo on a software renderer can take longer than the usual half minute on a busy machine
  const url = 'http://127.0.0.1/desk-check';
  const body = readFileSync(html);
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => route.request().url() === url ?
    route.fulfill({ body, contentType: 'text/html' }) : (errors.push('Network request'), route.abort()));
  await page.goto(url);
  await page.waitForSelector('html[data-ready]');
  async function layout(name, selector, sizes = matrix) {
    for (const [width,height,large] of sizes) {
      await page.setViewportSize({ width, height });
      const label = [name,width,height,large && 'large'].filter(Boolean).join('-');
      const failures = await page.evaluate(async ([selector,large]) => {
        document.documentElement.classList.toggle('mm-large', Boolean(large));
        await document.fonts.ready;
        for (let i=0;i<3;i++) await new Promise(requestAnimationFrame);
        const issues = [], id = e => e?.getAttribute('aria-label') || e?.className || e?.tagName;
        for (const el of document.querySelectorAll(selector)) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          const top = document.elementFromPoint(r.left + r.width/2, r.top + r.height/2);
          if (r.left < -1 || r.right > innerWidth+1 || r.top < -1 || r.bottom > innerHeight+1)
            issues.push(id(el)+' outside screen');
          else if (!el.contains(top) && !el.disabled && getComputedStyle(el).pointerEvents !== 'none')
            issues.push(id(el)+' covered by '+id(top));
        }
        if (document.querySelector('.front.live .home')) {
          // The cast stands in the middle of a portrait. In a wide view
          // it flanks the sign. Leave the animals clear for pointerdown.
          const xs = innerWidth < innerHeight ? [.25, .5, .75] : [.16, .84];
          if (innerWidth >= 700 && innerHeight <= 480) xs.push(.31, .72);
          if (innerWidth >= 568 && innerHeight <= 480) {
            for (const b of document.querySelectorAll('.front.live .plank b')) {
              const r = b.getBoundingClientRect();
              if (r.height > parseFloat(getComputedStyle(b).lineHeight) + 1 || b.scrollWidth > b.clientWidth + 1)
                issues.push(b.textContent+' does not fit on a plank');
            }
          }
          for (const x of xs) {
            const hit = document.elementFromPoint(innerWidth*x, innerHeight*.47);
            if (!hit?.matches('.home, .front')) issues.push('Live stage blocked at '+x+' by '+id(hit));
          }
        }
        const bounds = ['.bar','.side','.corner','.panel'].map(s => document.querySelector(s)?.getBoundingClientRect());
        for (const [i,a] of bounds.entries()) for (const [j,b] of bounds.entries()) {
          if (i >= j || !a?.width || !b?.width) continue;
          if (Math.min(a.right,b.right) - Math.max(a.left,b.left) > 3 && Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top) > 3)
            issues.push(['bar','side','map','catalogue'][i]+' overlaps '+['bar','side','map','catalogue'][j]);
        }
        return issues;
      }, [selector,large]);
      if (failures.length) { console.log(label,failures); errors.push(label,...failures); }
      if (shots && (failures.length || [1440,390,844,1024].includes(width)))
        await page.screenshot({ path: shots+'/'+label+'.png', animations: 'disabled' });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => document.documentElement.classList.remove('mm-large'));
  }
  await layout('menu','.home button');
  // Keep the stage still across resizes. The real menu controls, labels
  // and event targets should remain usable with a save present too.
  const compact = matrix.filter(([w,h]) => w < h || h <= 480);
  compact.push([568,320], [568,320,true], [720,360,true]);
  await page.evaluate(() => {
    const {front} = window.menagerie;
    const {ready, canAnimate} = front;
    window.restoreStage = () => Object.assign(front, {ready, canAnimate});
    front.ready = front.canAnimate = () => true;
  });
  await layout('live','.home button',compact);
  await page.evaluate(() => {
    const again = document.querySelector('.again');
    const resume = document.querySelector('.creative').cloneNode(true);
    resume.classList.remove('creative');
    resume.querySelector('b').textContent = 'Continue';
    resume.querySelector('small').textContent = 'Atlas Gardens, Autosave';
    again.append(resume);
    again.closest('.home').classList.add('has-save');
    document.querySelector('.creative').classList.remove('main');
  });
  await layout('live-save','.home button',compact);
  await page.evaluate(() => {
    window.restoreStage();
    document.querySelector('.again').replaceChildren();
    document.querySelector('.home').classList.remove('has-save');
    document.querySelector('.creative').classList.add('main');
  });
  await page.waitForSelector('.front:not(.live)');
  console.log('Live stage with and without Continue at '+compact.length+' compact layouts passed');
  await page.getByText('Creative zoo',{exact:true}).click();
  await page.waitForSelector('.bar');
  // Keep the simulated park still while cycling DOM sizes.
  await page.evaluate(() => { window.menagerie.setSpeed(0); window.menagerie.view.frame = () => {}; });
  await page.mouse.move(-10,-10);
  const buttons = '.side button,.corner button,.bar button';
  await layout('park',buttons);
  await page.locator('.big-adopt').click();
  await page.waitForSelector('.panel .it');
  await page.mouse.move(-10,-10);
  await layout('adopt',buttons+',.panel>.head button,.panel .tabs button');
  // Exercise transitions as well as hit targets. Save all mismatches so an
  // old offline file can be audited in one pass.
  page.setDefaultTimeout(60000);
  const panel = page.locator('.panel:not(.list)'), tab = id => panel.locator('[data-coach=cat-' + id + ']');
  const find = panel.locator('.find input'), filter = page.getByLabel('Filter catalog'), sort = page.getByLabel('Sort catalog');
  const check = (ok, label) => { if (!ok) errors.push(label); };
  const capture = async label => {
    if (shots) await page.screenshot({path: shots + '/' + label + '.png', animations: 'disabled'});
  };
  await tab('dinos').click();
  await sort.selectOption('price');
  await panel.locator('.head-find').click();
  await find.fill('zebra');
  await tab('ocean').click();
  await tab('dinos').click();
  check(await find.isVisible() && await find.inputValue() === 'zebra', 'Tab lost its search');
  await tab('ocean').click();
  await filter.selectOption('Ancient seas');
  const ancient = await panel.locator('.it-dinos').count();
  check(await tab('dinos').getAttribute('aria-selected') === 'true' && await filter.isVisible()
    && await filter.inputValue() === 'Ancient seas' && ancient > 0 && ancient === await panel.locator('.it').count()
    && await panel.locator('[data-coach="item-a:archelon"]').isVisible(), 'Ancient seas hidden by an old search');
  check(await sort.inputValue() === 'price', 'Tab lost sort order');
  await capture('ancient-seas');
  if (await find.isVisible()) await find.press('Escape');
  await panel.locator('.departments .unfilter').click();
  check(await filter.inputValue() === '' && await sort.inputValue() === '', 'Reset kept a filter or sort');

  await tab('animals').click();
  const zebra = panel.locator('[data-coach="item-a:zebra"]');
  await panel.locator('.head-find').click();
  await find.fill('zebra');
  await page.locator('.sm[data-coach=cat-clear]').tap();
  check(await panel.locator('.it-clear').first().isVisible() && !await panel.locator('.found').isVisible()
    && !await filter.isVisible(), 'Removal tools still say Searching all tabs');
  check(await panel.getAttribute('aria-label') === 'Clear things away', 'Removal panel announces the previous catalog');
  await capture('clear');
  await page.locator('.big-adopt').click();
  check(await find.isVisible() && await find.inputValue() === 'zebra', 'Lost the search on leaving Clear');
  await find.press('Escape');
  await sort.selectOption('abc');
  const gridTop = () => panel.locator('.grid').evaluate(el => el.scrollTop);
  const facts = panel.locator('.det-facts'), close = page.locator('.book .head-b');
  const restored = async label => {
    check(await panel.isVisible() && await zebra.evaluate(el => el.matches('.kept[aria-selected=false]'))
      && await panel.locator('.it[aria-selected=true]').count() === 0 && !await page.locator('.toolcard').isVisible(), label);
  };
  await zebra.click();
  const top = await gridTop();
  check(top > 0, 'Scroll test did not leave the first page');
  await facts.click();
  await page.locator('.book[data-page=species]').waitFor();
  await page.keyboard.press('Escape');
  await restored('Escape did not return to an unarmed catalog item');
  check(Math.abs(await gridTop() - top) < 2 && await sort.inputValue() === 'abc', 'Lost scroll or sort on Escape');
  await facts.click();
  await close.click();
  await restored('Close did not return to an unarmed catalog item');
  await facts.click();
  const cash = page.locator('.cell-cash'), rating = page.locator('.cell-rate');
  const status = async name => {
    check(await page.locator('.book [role=tab][aria-selected=true]').innerText() === name
      && await cash.getAttribute('aria-pressed') === String(name === 'Money')
      && await rating.getAttribute('aria-pressed') === String(name === 'Overview'), 'Wrong active status key on ' + name);
  };
  await cash.click();
  await status('Money');
  await rating.click();
  await status('Overview');
  await page.locator('.book [role=tab][aria-selected=true]').press('ArrowRight');
  await status('Money');
  await close.click();
  check(!await panel.isVisible(), 'Closing zoo status unexpectedly reopens the catalog');
  await cash.click();
  await cash.click();
  check(!await page.locator('.book').isVisible(), 'Cash toggle left the book open');

  const folded = page.locator('.toolcard [aria-label="Animal facts"]');
  for (const [width,height,large] of matrix.filter(([w,h]) => w <= 390 || h < 480)) {
    const label = width + 'x' + height + (large ? '-large' : '');
    await page.setViewportSize({width,height});
    await page.evaluate(large => document.documentElement.classList.toggle('mm-large', !!large), large);
    await page.locator('.big-adopt').tap();
    await zebra.tap();
    await folded.tap();
    await close.tap();
    await restored(label + ' folded catalog did not return to the remembered item');
    check(await zebra.evaluate(el => {
      const card = el.getBoundingClientRect(), grid = el.closest('.grid').getBoundingClientRect();
      const hit = document.elementFromPoint(card.left + card.width/2, card.top + card.height/2);
      return card.top >= grid.top - 1 && card.bottom <= grid.bottom + 1 && el.contains(hit);
    }), label + ' remembered item is outside the grid after reading its facts');
    // Native select arrows take up space even though scrollWidth on a
    // select reports the full control. A custom arrow already sits in the right padding.
    for (const select of [filter, sort]) {
      const lost = await select.evaluate(el => {
        const style = getComputedStyle(el), ctx = document.createElement('canvas').getContext('2d');
        ctx.font = [style.fontWeight, style.fontSize, style.fontFamily].join(' ');
        const text = el.selectedOptions[0].text;
        const padded = ctx.measureText(text).width + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
        const arrow = style.appearance === 'none' ? 0 : 17;
        return Math.ceil(padded) + arrow > el.clientWidth ? text : '';
      });
      check(!lost, label + ' clipped selection ' + lost);
    }
    await capture('phone-return-' + label);
    await facts.tap();
    await close.tap();
    await restored(label + ' could not reopen the plaque on a short screen');
    await panel.locator('.head-b[aria-label="Close"]').tap();
  }
  console.log('Checked catalog history, shortcuts, book navigation and phone return');

  // Short windows: a tool in hand, and the Views layer with an exhibit open, leave the bar and their own buttons in reach.
  const covered = selector => page.evaluate(selector => [...document.querySelectorAll(selector)].filter(el => {
    const r = el.getBoundingClientRect(), x = r.left + r.width/2, y = r.top + r.height/2;
    // Buttons that a scrolling row or plaque holds back are one swipe away.
    const pane = el.closest('.tc-opts,.det')?.getBoundingClientRect();
    if (!r.width || (pane && (x > pane.right || y > pane.bottom))) return false;
    const hit = document.elementFromPoint(x, y); return !hit || !(el.contains(hit) || hit.contains(el));
  }).map(el => el.getAttribute('aria-label') || el.textContent), selector);
  const empty = async () => {
    for (let i = 0; i < 9 && await page.locator('.mm:is(.has-tool,.dock-open,.list-open,.has-inspect,.has-book)').count(); i++) await page.keyboard.press('Escape');
  };
  await page.evaluate(() => document.documentElement.classList.remove('mm-large'));
  for (const [width,height] of [[1366,500],[844,390],[740,360],[667,375],[640,360],[568,320]]) {
    const label = width + 'x' + height, on = async (selector, what) => { const lost = await covered(selector); check(!lost.length, label + ' ' + what + ' covered: ' + lost); };
    await page.setViewportSize({width,height});
    await empty();
    await page.keyboard.press('Shift+E');
    await page.locator('.list .row').first().click();
    if (await page.locator('.mm.list-open').count()) await page.keyboard.press('Shift+E');
    while (await page.locator('.mm').getAttribute('data-overlay') !== 'views') await page.keyboard.press('o');
    await on('.legend button,.legend .legend-keys em,.legend .ramp i', 'key to the views');
    await capture('views-' + label);
    await page.locator('.legend button').evaluate(el => el.click());
    await page.keyboard.press('j');
    await panel.locator('[data-coach="item-r:oak"]').evaluate(el => el.click());
    await on('.bar button', 'bar with an oak in hand');
    await on('.toolcard button,.panel:not(.list) .det button', 'way to plant');
    // The plaque keeps inside its frame.
    check(await page.evaluate(() => { const d = document.querySelector('.panel:not(.list) .det'), p = d.closest('.panel'); return !d.offsetHeight || d.getBoundingClientRect().bottom <= p.getBoundingClientRect().bottom + 1; }), label + ' plaque runs out of the catalog');
    await capture('oak-' + label);
  }
  await empty();
  console.log('Checked the tool card, the plaque and the Views key in six short windows');

  // The design tools: every tab under Buildings, a blueprint in hand, the paint brush, a curved path with a border, and the key for the light.
  const pressed = async (selector, what, label) => { const lost = await covered(selector); check(!lost.length, label + ' ' + what + ' covered: ' + lost); };
  for (const [width,height,large] of [[1440,900],[1280,720],[1366,500],[1024,600],[844,390],[740,360],[667,375],[568,320],[390,844],[360,740],[1280,720,true],[390,844,true]]) {
    const label = width + 'x' + height + (large ? '-large' : '');
    await page.evaluate(large => document.documentElement.classList.toggle('mm-large', !!large), large);
    await page.setViewportSize({width,height});
    await empty();
    await pressed('.corner button,.bar button', 'bar and keys for the view', label);
    await page.mouse.move(width - 4, height / 2);
    await page.locator('.big-buildings').click();
    // Every name in full. A strip may slide on a narrow phone, but then the tab that is open is all there.
    for (const id of ['buildings','food','scenery','places','blueprints','colors']) {
      await tab(id).click();
      const lost = await tab(id).evaluate(el => {
        const a = el.getBoundingClientRect(), b = el.parentElement.getBoundingClientRect();
        return [...el.parentElement.children].filter(t => t.scrollWidth > t.clientWidth + 1).map(t => t.textContent + ' cut off').concat(a.left < b.left - 1 || a.right > b.right + 1 ? el.textContent + ' out of the strip' : []);
      });
      check(!lost.length, label + ' tabs: ' + lost);
      // The card under the pointer stays there when its details come up.
      if (id === 'colors' || width < 720 || height < 480) continue;
      const at = await panel.locator('.grid').evaluate(g => {
        g.scrollTop = 1e6; const b = g.getBoundingClientRect(), c = [...g.querySelectorAll('.it')].filter(e => e.getBoundingClientRect().top + 14 < b.bottom).at(-1), r = c.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: Math.min(r.bottom, b.bottom) - 9, name: c.getAttribute('aria-label') };
      });
      await page.mouse.move(at.x, at.y); await page.mouse.move(at.x + 1, at.y);
      check(await page.evaluate(({x, y, name}) => document.elementFromPoint(x, y)?.closest('.it')?.getAttribute('aria-label') === name, at), label + ' ' + at.name + ' is covered by its own details');
      await page.mouse.move(width - 4, height / 2);
    }
    await tab('blueprints').click();
    check(await panel.locator('[data-coach^="item-bp:e"]').count() >= 6, label + ' examples are missing');
    await capture('blueprints-' + label);
    await panel.locator('[data-coach="item-bp:eplaza"]').evaluate(el => el.click());
    const inHand = '.toolcard button,.panel:not(.list) .det button,.bar button';
    await pressed(inHand, 'keys for a blueprint', label);
    check(await page.locator('.mm').evaluate(() => [...document.querySelectorAll('.toolcard .print-keep button,.panel:not(.list) .det .print-keep button')].filter(b => b.offsetWidth).every(b => !/Delete|Rename/.test(b.getAttribute('aria-label') ?? b.textContent))), label + ' an example can be deleted');
    // Whatever stands around it, there has to be ground left to build on.
    const ground = await page.evaluate(() => { const card = document.querySelector('.toolcard'), bar = document.querySelector('.bar').getBoundingClientRect(); return card.offsetHeight ? card.getBoundingClientRect().top - (bar.top < innerHeight / 3 ? bar.bottom : 0) : innerHeight; });
    check(ground >= 110, label + ' leaves ' + Math.round(ground) + ' pixels of the zoo beside a blueprint');
    await capture('blueprint-' + label);
    await empty();
    await page.keyboard.press('Shift+C');
    check(await panel.getAttribute('data-cat') === 'colors', label + ' Shift C does not open Colors');
    await pressed('.toolcard button,.bar button', 'bar beside Colors', label);
    await capture('colors-' + label);
    await empty();
    await page.keyboard.press('y');
    await panel.locator('[data-coach="item-p:concrete"]').evaluate(el => el.click());
    await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetWidth && b.textContent === 'Curve').at(-1)?.click());
    await pressed(inHand, 'ways to draw a path', label);
    await capture('path-' + label);
    await empty();
    await page.evaluate(() => document.documentElement.classList.remove('mm-large'));
  }
  await page.setViewportSize({width: 1440, height: 900});
  await empty();
  // Everything on the desk says what it is, and no two of them claim the same key.
  const names = await page.evaluate(() => [...document.querySelectorAll('.side button:not(.big),.corner button,.bar button')].filter(b => b.offsetWidth).map(b => b.getAttribute('aria-label') || b.title || b.textContent.trim()));
  check(names.every(Boolean), 'A key on the desk has no name');
  const shortcuts = names.flatMap(n => { const m = n.match(/\(((?:Ctrl |Shift )?[A-Z0-9/?])\)$/); return m ? [[m[1], n]] : []; }), claimed = new Map();
  for (const [key, name] of shortcuts) { const has = claimed.get(key); check(!has || has === name, key + ' stands for ' + has + ' and for ' + name); claimed.set(key, name); }
  await page.evaluate(() => { const ask = matchMedia.bind(window); window.askAgain = () => { window.matchMedia = ask; }; window.matchMedia = q => (q.includes('coarse') ? { matches: false } : ask(q)); });   // the keys are for those who have a keyboard
  await page.keyboard.press('?');
  const help = await page.locator('.keys').innerText();
  for (const word of ['Copy part of the zoo', 'Move part of the zoo', 'Colors and paint', 'Change the light', 'Redo', 'Flip a blueprint']) check(help.includes(word), 'The help does not mention: ' + word);
  await capture('help');
  await page.keyboard.press('Escape');
  // Escape gives up one thing at a time: the blueprint in hand, then the catalog, and then it asks what to do.
  await page.keyboard.press('c');
  check(await page.locator('.mm.has-tool').count() === 1, 'C does not take up the copy tool');
  await page.keyboard.press('Escape');
  check(await page.locator('.mm.has-tool').count() === 0 && await panel.isVisible(), 'Escape closed more than the tool');
  await page.keyboard.press('Escape');
  check(!await panel.isVisible() && !await page.locator('.modal').count(), 'Escape did not close the catalog alone');
  // A paint can, picked with the keyboard, is used with the keyboard: the arrows leave the can for the ground, and Enter paints there.
  await page.keyboard.press('Shift+C');
  await panel.locator('.det-paint .can').nth(4).focus();
  await page.keyboard.press('Enter');
  check(await page.locator('.mm.has-tool').count() === 1 && await page.evaluate(() => document.activeElement.matches('.can')), 'Enter on a paint can does not take up the brush, or loses the can');
  await page.keyboard.press('ArrowRight');
  check(await page.locator('.tag-key').isVisible(), 'The arrows do not reach the ground from a paint can');
  check(await panel.locator('.grid').getAttribute('role') === 'group', 'The paint cans claim to be a list to choose from');
  // Less motion: another light is there at once.
  check(await page.evaluate(() => { const { view } = window.menagerie, light = view.light; let last = []; view.light = (...a) => { last = a; light(...a); }; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK', key: 'k' })); view.light = light; return last[0] === 'golden' && last[1] === true; }), 'The light glides for somebody who asked for less motion');
  await page.keyboard.press('Shift+K');
  await empty();
  console.log('Checked the design tools in twelve windows, the names of the keys, the help and Escape');

  // Under a finger: keys as wide as a thumb, ground to build on, and the way out of a sheet in view.
  const thumbs = (selector, what, label) => page.evaluate(selector => [...document.querySelectorAll(selector)].filter(e => e.offsetWidth && (e.getBoundingClientRect().width < 39.5 || e.getBoundingClientRect().height < 39.5)).map(e => e.getAttribute('aria-label') || e.textContent), selector).then(l => check(!l.length, label + ' ' + what + ' too small to touch: ' + l));
  check(await page.evaluate(() => { window.askAgain(); return matchMedia('(pointer: coarse)').matches; }), 'This browser does not take itself for a touch screen');
  for (const [width,height,large] of [[430,932],[390,844],[360,740],[320,568],[844,390],[740,360],[667,375],[568,320],[390,844,true],[320,568,true]]) {
    const label = width + 'x' + height + (large ? '-large' : '') + ' touch';
    await page.evaluate(large => document.documentElement.classList.toggle('mm-large', !!large), large);
    await page.setViewportSize({width,height});
    await empty();
    await page.keyboard.press('y');
    await panel.locator('[data-coach="item-p:concrete"]').evaluate(el => el.click());
    await page.locator('.toolcard').getByRole('button', {name: /Curve/}).evaluate(el => el.click());
    const ground = await page.evaluate(() => { const bar = document.querySelector('.bar').getBoundingClientRect(); return document.querySelector('.toolcard').getBoundingClientRect().top - (bar.top < innerHeight / 3 ? bar.bottom : 0); });
    check(ground >= 110, label + ' leaves ' + Math.round(ground) + ' pixels of the zoo beside a curved path');
    const words = await page.evaluate(() => [...document.querySelectorAll('.toolcard .seg button')].filter(b => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).map(b => b.textContent));
    check(!words.length, label + ' cuts the words of the path tool: ' + words);
    await capture('touch-curve-' + label);
    await empty();
    await page.keyboard.press('Shift+C');
    await panel.locator('.paint-go').evaluate(el => el.click());
    await pressed('.toolcard .tc-b button,.bar button', 'paint brush', label);
    await thumbs('.toolcard :is(.can, .tc-b button)', 'paint brush', label);
    await empty();
    await page.keyboard.press('h');
    await tab('blueprints').evaluate(el => el.click());
    await panel.locator('[data-coach="item-bp:eplaza"]').evaluate(el => el.click());
    await page.locator('.toolcard').getByRole('button', {name: 'Save'}).evaluate(el => el.click());
    const lost = await covered('.print-sheet button,.print-sheet input');
    check(!lost.length && await page.locator('.print-sheet .btn-main').evaluate(el => el.getBoundingClientRect().bottom <= el.closest('.modal-body').getBoundingClientRect().bottom + 1), label + ' blueprint sheet hides its keys: ' + lost);
    await capture('touch-save-' + label);
    await page.locator('.print-sheet .btn-main').evaluate(el => el.click());
    const cut = await page.evaluate(() => [...document.querySelectorAll('.toolcard button')].filter(b => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).map(b => b.textContent));
    check(!cut.length, label + ' cuts the words on the card of a blueprint of your own: ' + cut);
    await capture('touch-own-' + label);
    await empty();
    // The close-up camera.
    await page.keyboard.press('Shift+A');
    await page.locator('.list .row').first().evaluate(el => el.click());
    await page.locator('.inspect').getByRole('button', {name: 'Close-up'}).evaluate(el => el.click());
    await pressed('.wildlife button', 'keys of the camera', label);
    if (width < height) await thumbs('.wild-bottom button', 'keys of the camera', label);
    await capture('touch-camera-' + label);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.documentElement.classList.remove('mm-large'));
  }
  await page.setViewportSize({width: 1440, height: 900});
  await empty();
  console.log('Checked the curve, the brush, the blueprint sheet and the camera under a finger in ten windows');

  assert.deepEqual(errors,[]);
  console.log('Entrance, park and adoption at '+matrix.length+' viewport / text size combinations passed');
} finally { await browser.close(); }
