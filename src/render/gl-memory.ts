/** Moving a picture from one texture to another, three first asks the graphics card for five settings, to put them back afterwards. Every
 *  question waits until the card has finished all it was told to do, and new ground coming into view is moved in dozens of pieces.
 *  Nobody but this page sets them, so it remembers them and answers itself.
 *  The two framebuffers it moves them through are made once, and three keeps them when the browser takes the graphics context away and gives it
 *  back. They are worthless by then and no ground would ever be laid again, so one from an older context has a new one bound in its place. */
export function rememberUnpack(gl: WebGL2RenderingContext, canvas?: { addEventListener(type: 'webglcontextrestored', f: () => void): void }): void {
  const names = [gl.UNPACK_ROW_LENGTH, gl.UNPACK_IMAGE_HEIGHT, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS, gl.UNPACK_SKIP_IMAGES];
  const ask = gl.getParameter.bind(gl), set = gl.pixelStorei.bind(gl), now = new Map<number, number>(names.map(n => [n, ask(n) as number]));
  gl.getParameter = (name: number) => now.has(name) ? now.get(name) : ask(name);
  gl.pixelStorei = (name: number, value: number | boolean) => { if (now.has(name)) now.set(name, Number(value)); set(name, value); };
  // three made its own before we got here, so a framebuffer nobody has written down is as old as the first context.
  const born = new WeakMap<WebGLFramebuffer, number>(), standIn = new WeakMap<WebGLFramebuffer, WebGLFramebuffer>(); let age = 0;
  const make = gl.createFramebuffer.bind(gl), bind = gl.bindFramebuffer.bind(gl);
  gl.createFramebuffer = () => { const f = make(); if (f) born.set(f, age); return f; };
  gl.bindFramebuffer = (target: number, f: WebGLFramebuffer | null) => {
    if (f && (born.get(f) ?? 0) !== age) {
      const old = f, have = standIn.get(old);
      f = have && born.get(have) === age ? have : gl.createFramebuffer();
      if (f) standIn.set(old, f);
    }
    bind(target, f);
  };
  canvas?.addEventListener('webglcontextrestored', () => { age++; for (const n of names) now.set(n, 0); });      // a new context starts from nothing
}
