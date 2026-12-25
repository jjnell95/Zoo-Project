// Optional details for tools/visual-review.mjs. Open each park afresh so
// requesting one view gives the same pose, light and camera as the full set.
// The sleepers reach their poses through normal simulation ticks.
import { untilAct } from './acts.mjs';

export async function wildlifeDetails(session, wildlife, enabled) {
  const views = [
    // Shot, scenario (empty for Suncrest), name, species, orbit in pixels, zoom, behaviour to wait for, frames to hold.
    // Whichever animal of the kind is first to do it gets its picture taken, the named one if it can.
    // The first eight frames catch the tyrannosaur drawing breath. Keep the
    // world on this tick for another 28 frames to see the open jaw.
    ['25-tyrannosaur', '', 'Quartzite', 'tyrannosaurus', -44, 35, 1, 'roar', 28],
    ['26-emperor', 'Snow Zoo', 'Bjorn', 'emperor_penguin', -34, 51, 1],
    ['27-penguin', 'Shark Cove', 'Rashidi', 'penguin', 36, 42, 1],
    ['28-plains', '', 'Chege', 'zebra', -45, 48, 1.15],
    ['29-grevy', '', 'Vesper', 'grevy', 20, 52, 1.12],
    ['30-dolphin', '', 'Sam', 'dolphin', -106, 51, 1.03, 'swim'],
    ['31-tiger', 'Big Cat Country', 'Sally', 'tiger', 0, -63, 1.05, 'sleep'],
    ['32-red-panda', 'Rare Babies', 'Dolly', 'red_panda', 0, -60, 1.1, 'sleep'],
    ['33-stone', 'Snow Zoo', 'Toby', 'emperor_penguin', -251, 58, .71],
    ['34-bank', '', 'Nellie', 'zebra', -120, -95, .84],
    ['35-pacific', '', 'Aster', 'pacific_dolphin', 107, 35, 1.08],
  ];
  for (const [shot, park, star, species, dx, dy, zoom, act, hold] of views) {
    if (!enabled.has(Number(shot.slice(0, 2)))) continue;
    await session(async ({ page, start, snap }) => {
      if (park) await start('Scenarios', park, 'Play');
      else await start('Creative zoo');
      const subject = await page.evaluate(([name, species, act, source]) => {
        const { sim } = window.menagerie;
        const s = sim.state;
        // A second equid and a second dolphin share the corresponding
        // starter habitats. Use the same adoption and naming rules as play.
        const spot = {grevy:[36.5,60.5], pacific_dolphin:[68.5,57.5]}[species];
        if (spot) {
          const [x,y] = spot;
          const r = sim.apply({type:'buyAnimal', species, x, y, sex:'m'});
          if (!r.ok || !sim.apply({type:'rename', ref:{type:'animal',id:r.created[0]}, name}).ok)
            throw Error('Cannot adopt ' + name + ' at ' + spot);
        }
        const id = act && (0, eval)('(' + source + ')')(sim, species, act, name);
        const a = s.animals.find(a => act ? a.id === id : a.name === name && a.species === species);
        if (!a) throw Error('Cannot find ' + name);
        // The guide is searched by name, and two animals may share one.
        if (s.animals.some(b => b !== a && b.name === a.name) && !sim.apply({type:'rename', ref:{type:'animal',id:a.id}, name:name + ' ' + a.id}).ok)
          throw Error('Cannot name ' + name);
        return { name: a.name, species, act: a.act, tick: s.tick, id: a.id, x: a.x, y: a.y, heading: a.heading };
      }, [star, species, act, String(untilAct)]);
      await wildlife(page, subject.name, dx, dy);
      if (zoom !== 1) await page.evaluate(factor => {
        window.menagerie.view.zoomBy(factor);
        window.renderReview(5);
      }, zoom);
      await snap(shot, hold, {subject, orbit:[dx,dy], zoom, hold});
    });
  }
  if (enabled.has(36) || enabled.has(37)) await session(async ({page, start, snap}) => {
    await start('Creative zoo');
    await wildlife(page, 'Waffles', 0, 0);
    // Observe the real render target without modifying the game's shaders.
    const preview = await page.evaluate(() => {
      const view = window.menagerie.view, gl = view.gl, target = gl.setRenderTarget;
      let half = false;
      gl.setRenderTarget = function (t) {
        if (t?.width === innerWidth/2 && t.height === innerHeight/2 && !t.samples) half = true;
        return target.apply(this, arguments);
      };
      try {
        view.orbit(93, 21);
        window.renderReview(1);
      } finally { gl.setRenderTarget = target; }
      return half;
    });
    await snap('36-turn', 0, {preview});
    await snap('37-release', 1);
  });
}
