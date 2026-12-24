// Build a contact sheet from saved game screenshots. Keep all the
// full-resolution PNGs alongside it so small controls stay inspectable.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export async function makeSheet(browser, out, shots) {
  const page = await browser.newPage({ offline: true });
  const data = shots.map(({ name }) => ({
    name: name.replaceAll('-', ' '),
    png: 'data:image/png;base64,' + readFileSync(join(out, name + '.png')).toString('base64'),
  }));
  try {
    const sheet = await page.evaluate(async data => {
      const cols = Math.min(data.length, 3);
      const canvas = document.createElement('canvas');
      canvas.width = cols * 610 + 22;
      canvas.height = Math.ceil(data.length / cols) * 420 + 24;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#143d31';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (const [i, shot] of data.entries()) {
        const x = i % cols * 610 + 24, y = Math.floor(i / cols) * 420 + 24;
        const image = new Image();
        image.src = shot.png;
        await image.decode();
        const scale = Math.min(590 / image.width, 368 / image.height);
        const width = image.width * scale, height = image.height * scale;
        ctx.drawImage(image, x + (590 - width) / 2, y, width, height);
        ctx.font = 'bold 21px sans-serif';
        ctx.fillStyle = '#efc073';
        ctx.fillText(shot.name.slice(0, 2), x, y + 397);
        ctx.fillStyle = '#fffaef';
        ctx.fillText(shot.name[3].toUpperCase() + shot.name.slice(4), x + 42, y + 397);
      }
      return canvas.toDataURL('image/jpeg', .94).split(',')[1];
    }, data);
    writeFileSync(join(out, 'sheet.jpg'), Buffer.from(sheet, 'base64'));
  } finally { await page.close(); }
}
