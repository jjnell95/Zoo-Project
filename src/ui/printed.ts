import type { PortraitKind } from './app.ts';
import { sheets } from './art/index.ts';

/** Small catalog pictures are made offline with the same Studio as the big live portraits.
 * Decode each sheet once. Keep rendering individual guests, new items and close-ups on demand. */
const art = new Map<PortraitKind, Promise<HTMLImageElement>>();
export function printed(kind: PortraitKind): Promise<HTMLImageElement> {
  let image = art.get(kind);
  if (!image) { const el = new Image(); el.src = sheets[kind].src; art.set(kind, image = el.decode().then(() => el)); }
  return image;
}
