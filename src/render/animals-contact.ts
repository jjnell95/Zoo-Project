// A track belongs to an individual, never to the skeleton its herd shares.
// Store each touchdown in world space. As the hip goes round a corner the
// ground moves under the rig, but stays still under the supporting foot.
import type { World } from '../core/types.ts';
import { angDiff, clamp } from '../core/grid.ts';
import { BedSamples, soilY, type Relief } from './view-relief.ts';

export class Footing {
  readonly yaw: Float32Array;
  readonly planted: Float32Array;
  readonly landed: Uint8Array;
  flippers?: Float32Array; // tip and ankle in world space, four sets of two xyz triples
  private readonly marks: Float64Array;
  private root!: Float32Array;
  private world!: World;
  private relief?: Relief;
  private heading = 0;
  private det = 1;
  private size = 0;
  private floor = 0;
  private bed?: BedSamples;
  x = 0;
  z = 0;
  rise = 0;

  constructor(count: number) {
    this.yaw = new Float32Array(count);
    this.planted = new Float32Array(count);
    this.landed = new Uint8Array(count);
    this.marks = new Float64Array(count * 4).fill(NaN);
  }

  // The renderer reuses the same root matrix for every animal. Only read
  // that matrix during this call to animate, before drawing the next actor.
  start(world: World, relief: Relief | undefined, m: Float32Array, heading: number, scale: number, floor: number): void {
    if (Math.abs(scale - this.size) > this.size * 0.1 || this.world !== world) this.marks.fill(NaN);
    this.bed?.clear();
    this.flippers?.fill(NaN);
    this.heading = heading;
    this.size = scale;
    this.floor = floor;
    this.root = m;
    this.world = world;
    this.relief = relief;
    this.det = 1 / (m[0] * m[10] - m[2] * m[8]);
  }

  /** The ground under a shoulder, flank or neck in body coordinates. */
  under(x:number,z:number) {
    const m=this.root;
    const y=soilY(this.world,m[0]*x+m[2]*z+m[3],m[8]*x+m[10]*z+m[11],this.relief);
    return (y-m[7]-m[4]*x-m[6]*z)/m[5];
  }

  recordFlipper(i:number,x:number,y:number,z:number,ax:number,ay:number,az:number){
    const m=this.root,p=this.flippers??=new Float32Array(24).fill(NaN);
    for(let h=0;h<3;h++){
      const row=4*h;
      p[i*6+h]=m[row]*x+m[row+1]*y+m[row+2]*z+m[row+3];
      p[i*6+h+3]=m[row]*ax+m[row+1]*ay+m[row+2]*az+m[row+3];
    }
  }

  /** Signed distance along the model's up axis. On a hill the y
   * component shifts the point in x and z as well. */
  gap(x:number,y:number,z:number) {
    const m=this.root;
    const ground=soilY(this.world,m[0]*x+m[1]*y+m[2]*z+m[3],m[8]*x+m[9]*y+m[10]*z+m[11],
      this.relief,Infinity,this.bed??=new BedSamples());
    return (m[4]*x+m[5]*y+m[6]*z+m[7]-ground)/m[5];
  }

  place(i: number, phase: number, duty: number, x: number, z: number, h: number, weight: number): void {
    const m = this.root,
      a = this.marks,
      o = 4 * i;
    const px = m[0] * x + m[2] * z + m[3],
      pz = m[8] * x + m[10] * z + m[11];
    this.yaw[i] = this.planted[i] = 0;
    // A newly visible leg is already bearing weight. Only emit an
    // impression on a real return from swing, including a skipped frame.
    const was=a[o+3];
    this.landed[i]=+(weight>.12 && phase<duty && (was>=duty || was-phase>.45));
    if (weight <= 0.01) a[o] = NaN;
    else if (phase < duty && (!Number.isFinite(a[o]) || phase < a[o + 3] - 0.5)) {
      a[o] = px;
      a[o + 1] = pz;
      a[o + 2] = this.heading;
    }
    a[o + 3] = phase;
    if (Number.isFinite(a[o])) {
      // Unwind around the toe on lift-off, releasing the last of the
      // lateral correction early in the recovery swing. Limit reach when
      // the path doubles back, or a fast clock skips a whole footfall.
      const u = clamp((phase - duty) / (0.44 * (1 - duty)), 0, 1);
      const grip = weight * (1 - u * u * (3 - 2 * u));
      const dx = a[o] - px,
        dz = a[o + 1] - pz;
      x += grip * clamp((m[10] * dx - m[2] * dz) * this.det, -0.24 * h, 0.24 * h);
      z += grip * clamp((m[0] * dz - m[8] * dx) * this.det, -0.2 * h, 0.2 * h);
      this.planted[i] = grip;
      this.yaw[i] = clamp(angDiff(a[o + 2], this.heading), -0.48, 0.48);
      if (u >= 1) a[o] = NaN;
    }
    // Height relative to the root's tilted plane, including the triangular
    // ground mesh at a bank. A deep pond mustn't pull a knee inside out.
    const y = soilY(this.world, m[0] * x + m[2] * z + m[3], m[8] * x + m[10] * z + m[11], this.relief);
    this.x = x;
    this.z = z;
    this.rise = clamp((y - this.floor - m[4] * x - m[6] * z) / m[5], -0.23 * h, 0.25 * h);
  }
}
