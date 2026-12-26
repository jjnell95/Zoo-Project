/** One strip of hair, in the order Shape lays its corners down. The
 * smaller mesh has a single root. The reverse is wound from the tip. */
export const LOCK_U = 65535;
export const TUFT_FACES = [[0,1,3],[0,3,2],[2,3,5],[2,5,4],[4,5,7],[4,7,6],[6,7,8]];
const along = [0,0,.32,.32,.67,.66,.92,.92,1];
const across = [-1,1,-1,1,-1,1,-1,1,0];
const strips = new Map<number,number[]>();
for (const full of [false,true]) {
  const front = (full ? TUFT_FACES : TUFT_FACES.slice(1)).flat();
  const points = front.map(i=>Math.round(along[i]*31)*2048 + Math.round(127.5*(1+across[i])));
  const back = points.map((_,i)=>points[i+2-2*(i%3)]);
  strips.set(points.length,points);
  strips.set(points.length*2,points.concat(back));
}

/** Reuse two unused pattern coordinates on unprinted hair. u=1 is
 * outside the padded atlas (u=0 belongs to the blinking lids). v packs
 * distance from the root, a phase and distance across, in 5+3+8 bits.
 * No extra vertex channel, texture or transparent pass. */
export function combLocks(uv:Uint16Array,loose:readonly [number,number][],mirrored=false,idx?:Uint32Array) {
  for (const [a,b] of loose) {
    const strip=strips.get((b-a)/3);
    if(!strip)continue;
    const phase=((a/9)%8)*256;
    for(let i=0;i<strip.length;i++){
      const corner=a/3+i, j=(idx?idx[corner]:corner)*2;
      uv[j]=LOCK_U;
      const point=mirrored&&i%3!==2 ? i+(i%3?-1:1) : i;
      uv[j+1]=strip[point]+phase;
    }
  }
}
