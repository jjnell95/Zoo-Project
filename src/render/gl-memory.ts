/** Moving a picture from one texture to another, three first asks the graphics card for five settings, to put them back afterwards. Every
 *  question waits until the card has finished all it was told to do, and new ground coming into view is moved in dozens of pieces.
 *  Nobody but this page sets them, so it remembers them and answers itself. */
export function rememberUnpack(gl: WebGL2RenderingContext, canvas?: { addEventListener(type: 'webglcontextrestored', f: () => void): void }): void {
  const names = [gl.UNPACK_ROW_LENGTH, gl.UNPACK_IMAGE_HEIGHT, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS, gl.UNPACK_SKIP_IMAGES];
  const ask = gl.getParameter.bind(gl), set = gl.pixelStorei.bind(gl), now = new Map<number, number>(names.map(n => [n, ask(n) as number]));
  gl.getParameter = (name: number) => now.has(name) ? now.get(name) : ask(name);
  gl.pixelStorei = (name: number, value: number | boolean) => { if (now.has(name)) now.set(name, Number(value)); set(name, value); };
  canvas?.addEventListener('webglcontextrestored', () => { for (const n of names) now.set(n, 0); });      // a new context starts from nothing
}
