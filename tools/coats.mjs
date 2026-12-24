// Rebuild the original, seamless monochrome coat plates with node tools/coats.mjs.
// Only run for art changes. The browser packs these as channels of a single
// texture. Encoding the channels side by side keeps WebP chroma subsampling
// from introducing a hint of scales in the fur.
import { execFileSync } from 'node:child_process';

let seed = 378692;
const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
const size = 512, area = size * size, sheet = Buffer.alloc(area * 3);
const idx = (x, y) => (y & (size - 1)) * size + (x & (size - 1));
const grid = Float32Array.from({ length: area }, () => rand() * 2 - 1);
const mix = (a, b, u) => a + u * (b - a);
function noise(x, y, freq, off = 0) {
  const a = x * freq, b = y * freq, i = Math.floor(a), j = Math.floor(b);
  const at = (dx, dy) => grid[idx(((i + dx) & (freq - 1)) + off, (j + dy) & (freq - 1))];
  return mix(mix(at(0, 0), at(1, 0), a - i), mix(at(0, 1), at(1, 1), a - i), b - j);
}
// Distances to two nearest cell centres define the lines where plates meet.
// Scales are offset in overlapping rows. Thick skin is much less regular.
function cell(x, y, count, scale) {
  const X = x * count, Y = y * (scale ? count * 1.25 : count);
  let a = 9, b = 9, light = 0, spot = 0;
  for (let j = Math.floor(Y) - 1; j <= Math.floor(Y) + 1; j++) {
    for (let i = Math.floor(X) - 1; i <= Math.floor(X) + 1; i++) {
      const k = idx((i + count) % count, (j + count * 5) % (scale ? count * 1.25 : count));
      const dx = X - i - (scale ? 0.25 + (j & 1) * .5 + .09 * grid[k] : .5 + .42 * grid[k]);
      const dy = Y - j - .5 - (scale ? .15 : .45) * grid[k + 120];
      const d = dx * dx + dy * dy;
      if (d < a) { b = a; a = d; spot = grid[k + 240]; light = -dy - .6 * dx; }
      else if (d < b) b = d;
    }
  }
  const edge = Math.max(0, 1 - (Math.sqrt(b) - Math.sqrt(a)) * (scale ? 5.8 : 7.5));
  return scale ? 0.2 - .34 * a + .59 * light + spot * .15 - edge * .95 :
    .15 + spot * .1 - edge * (.67 + spot * .26) + .2 * light;
}
// Slightly curved, tapering guard hairs run back over a dense undercoat.
const strands = new Float32Array(area);
for (let i = 0; i < 43500; i++) {
  const u = rand(), v = rand(), length = 11 + rand() * 31;
  const theta = noise(u, v, 4, 35) * .47 + noise(u, v, 16, 50) * .19 + rand() * .19 - .095;
  const bend = rand() * 2 - 1, shade = rand() * 1.4 - .74;
  for (let t = 0; t < length; t++) {
    const k = t / length, x = Math.floor(u * size) - t, y = v * size - t * (theta + .16 * bend * k);
    const j = Math.floor(y), f = y - j;
    const value = (shade + .32 * (k - .45)) * Math.sin(Math.PI * k * .83);
    strands[idx(x, j)] = mix(strands[idx(x, j)], value, (1 - f) * .82);
    strands[idx(x, j + 1)] = mix(strands[idx(x, j + 1)], value, f * .82);
  }
}
const byte = v => Math.min(255, Math.max(0, Math.round(v)));
for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
  const p = idx(i, j), x = i / size, y = j / size;
  const u = x + .012 * noise(x, y, 8, 23) + .003 * noise(x, y, 64, 80);
  const v = y + .017 * noise(x, y, 8, 54) + .003 * noise(x, y, 32, 60);
  const whorl = 12 * noise(u, v, 8) + 16 * noise(u, v, 64);
  const fold = Math.sin(2 * Math.PI * (16 * u + 2 * v + .21 * noise(x, y, 16)));
  const fur = strands[p] * 151 + whorl + grid[p] * 8;
  const hide = 85 * cell(u, v, 21, false) + 41 * cell(u, v, 63, false) + whorl -
    (Math.max(0,fold) ** 4 - .2) * 40 + grid[p] * 14;
  const scales = 125 * cell(u, v, 28, true) + whorl + grid[p] * 12;
  sheet[p] = byte(128 + fur);
  sheet[p + area] = byte(124 + hide);
  sheet[p + 2 * area] = byte(125 + scales);
}
execFileSync('convert', ['-size', size + 'x' + (size * 3), '-depth', '8', 'gray:-', '-strip', '-quality', '89', 'src/render/coats.webp'], { input: sheet });
