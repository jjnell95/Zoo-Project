// The seating plan belongs to the simulation and to the model. A seat
// number in a save refers to a particular place on this curve.
export interface Curve { cx: number; cz: number; rx: number; rz: number; dx: number; dz: number; rise: number; n: number; span: number; aisles: number[]; seg: number; box: [number, number] }
/** Curved rows of benches. Everything about them, the seats included, comes from one set of numbers. */
export const at = (c: Curve, i: number, a: number, y: number): [number,number,number] => [Math.max(-c.box[0], Math.min(c.box[0], c.cx + Math.sin(a) * (c.rx + i * c.dx))), y, Math.max(-c.box[1], c.cz - Math.cos(a) * (c.rz + i * c.dz))];

export const ARENA: Curve = { cx: 0, cz: 0.62, rx: 1.528, rz: 1.046, dx: 0.19, dz: 0.205, rise: 0.17, n: 5, span: 1.45, aisles: [5, 15], seg: 21, box: [2.47, 1.47] };
export function spotsOf(c:Curve){
  const out:{x:number;y:number;z:number;heading:number;sit:boolean;section:number}[]=[];
  for(let i=0;i<c.n;i++){
    const r=Math.hypot(c.rx+(i+.25)*c.dx,c.rz+(i+.25)*c.dz)*.75;
    const n=Math.floor(2*c.span*r/.27);
    for(let j=0;j<n;j++){
      const angle=-c.span+(j+.5)/n*2*c.span;
      const step=Math.floor((angle+c.span)/(2*c.span)*c.seg);
      if(c.aisles.includes(step)||Math.abs(angle)>c.span-.05)continue;
      const [x,y,z]=at(c,i+.27,angle,.05+(i+1)*c.rise);
      const section=i*(c.aisles.length+1)+c.aisles.filter(k=>k<step).length;
      out.push({x,y,z,heading:Math.atan2(c.cz-z,c.cx-x),sit:true,section});
    }
  }
  return out;
}
export const SHOW_SEATS=spotsOf(ARENA);

/** A family takes a block between the same pair of steps. If there is
 * no such block, keep as close as possible to one another. */
export function findSeats(taken:Set<number>,n:number,first:number) {
  if(n>SHOW_SEATS.length-taken.size)return [];
  let anchor=-1;
  for(let i=0;i<SHOW_SEATS.length;i++){
    const k=(first+i)%SHOW_SEATS.length;
    if(taken.has(k))continue;
    if(anchor<0)anchor=k;
    if(SHOW_SEATS[k].section!==SHOW_SEATS[k+n-1]?.section)continue;
    const run=Array.from({length:n},(_,j)=>j+k);
    if(run.every(id=>!taken.has(id)))return run;
  }
  if(anchor<0)return [];
  const seat=SHOW_SEATS[anchor];
  const distance=(i:number)=>Math.hypot(seat.x-SHOW_SEATS[i].x,seat.z-SHOW_SEATS[i].z,seat.y-SHOW_SEATS[i].y);
  return SHOW_SEATS.map((_,i)=>i).filter(i=>!taken.has(i)).sort((a,b)=>distance(a)-distance(b)).slice(0,n);
}
