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
  [720,480],[844,390],[390,844],[320,568],[1280,720,true],[1024,768,true],[390,844,true]];
const errors = [];
try {
  const page = await browser.newPage({ offline: true, reducedMotion: 'reduce' });
  page.setDefaultTimeout(120000);   // starting a zoo on a software renderer can take longer than the usual half minute on a busy machine
  const url = 'http://127.0.0.1/desk-check';
  const body = readFileSync(html);
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => route.request().url() === url ?
    route.fulfill({ body, contentType: 'text/html' }) : (errors.push('Network request'), route.abort()));
  await page.goto(url);
  await page.waitForSelector('html[data-ready]');
  async function layout(name, selector) {
    for (const [width,height,large] of matrix) {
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
  assert.deepEqual(errors,[]);
  console.log('Entrance, park and adoption at '+matrix.length+' viewport / text size combinations passed');
} finally { await browser.close(); }
