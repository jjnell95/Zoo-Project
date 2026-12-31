import type { Hunt } from '../core/reef-life.ts';
// Water thrown up by animals: a handful of drops and a ring of foam wherever one goes in or comes out. All of it in two draw calls, and none when nothing is wet.
import * as THREE from 'three';

const SPARKS=192, DROPS = 160, RINGS = 42, PULL = 5.2;
// The advancing and trailing crests travel outward together. Flash a
// breaking wave on re-entry, leave a bow wave open behind a swimmer,
// and break up the edge where the sun misses the troughs.
const vertexShader = /* glsl */`
varying vec2 vPoint;
varying vec3 vWave;
varying float vRim;
void main() {
  vPoint = position.xz;
  vWave = instanceColor; // age, form, phase
  vec4 p = instanceMatrix*vec4(position,1.);
  // The lip rolls out and breaks into mist before the leading ring
  // flattens. Vary its radius and phase so it never forms a regular star.
  vRim = 0.;
  if (vWave.y > .75 && vWave.x < .42) {
    float age = vWave.x, seed = vWave.z;
    float a = atan(position.x,position.z);
    float swell = sin(5.*a+seed+age*6.);
    float comb = .52+.24*swell+.16*sin(9.*a-seed+3.*age)+.08*cos(13.*a+seed);
    float mid = .705+.048*swell+.066*age;
    float d = (length(position.xz)-mid)*6.;
    float rise = smoothstep(0.,.10,age)*(1.-smoothstep(.10,.42,age));
    vRim = rise*exp(-d*d)*(.46+.54*comb);
    p.y += vRim*(.18+.355*comb)*length(instanceMatrix[0].xyz);
    p.xz += (p.xz-instanceMatrix[3].xz)*vRim*(.075+.34*age);
  }
  gl_Position = projectionMatrix*modelViewMatrix*p;
}`;
const fragmentShader = /* glsl */`
varying vec2 vPoint;
varying vec3 vWave;
varying float vRim;
void main() {
  float age = vWave.x, form = vWave.y;
  float phase = vWave.z + age * 2.9;
  vec2 p = vPoint;
  float n = sin(phase + p.y*14. + p.x*6.) * sin(p.x*21. - phase - p.y*8.);
  float r = length(p) + .022*n;
  float pixel = clamp(fwidth(r), .006, .16);
  float width = mix(.042, .081, step(.75,form));
  float wave = 1. - smoothstep(width*.54,width+pixel, abs(r-.859));
  float second = 1. - smoothstep(.005,.034+pixel,abs(r-.64));
  float glint = .61 + .39*smoothstep(-.5,.7,n);
  float bow = form < .25 ? smoothstep(-.59,.16,p.x) *
    mix(.12,1.,smoothstep(.11,.51,abs(p.y))) : 1.;
  float alpha = (1. - smoothstep(.15,1.,age))*bow*glint;
  alpha *= (wave + .48*second)*min(1.,width*1.3/pixel);
  alpha *= form > .75 ? .82 : form > .25 ? .47 : .42;
  vec3 water = vec3(.67,.94,1.);
  if (form > .75) {
    float lace = sin(p.x*51.+age*3.)*sin(p.y*49.-phase)+n;
    // Fine foam tears out of the translucent lip. Fade the detail on
    // distant ripples instead of letting it shimmer at sub-pixel scale.
    float detail = 1.-smoothstep(.014,.062,pixel);
    float flecks = sin(113.*p.x+3.*n+phase)*cos(102.*p.y-13.*age);
    float mist = smoothstep(-.54,.9,.69*lace+.82*flecks*detail);
    float veil = (1.-smoothstep(.27,.79,age))*(1.-smoothstep(.28,.83,r));
    float lip = smoothstep(.035,.58,vRim);
    float foam = (.75*lip+.48*veil)*(.24+.76*mist);
    alpha = max(alpha,foam)*mix(1.,.13+.87*mist,smoothstep(.48,.93,vRim)*detail);
    water = mix(vec3(.19,.62,.72),vec3(.96,1.,1.),.39+.61*mist);
  }
  gl_FragColor = vec4(water,alpha);
  #include <colorspace_fragment>
}`;
interface Drop { spray?:true; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; size: number; floor: number; tint?:number; surface?:number }
interface Ring { x: number; y: number; z: number; t: number; life: number; size: number; form: number; heading: number }
const phase = new THREE.Color(),phase2=new THREE.Color('#785134');
export class Splashes {
  private readonly drops: Drop[] = []; private readonly rings: Ring[] = []; private readonly bead: THREE.InstancedMesh; private readonly foam: THREE.InstancedMesh; private readonly m = new THREE.Matrix4(); private seed = 1;
  constructor(private scene: THREE.Object3D) {
    const make = (g: THREE.BufferGeometry, material: THREE.Material, n: number) => { const o = new THREE.InstancedMesh(g, material, n); o.count = 0; o.visible = false; o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = 4; return o; };
    this.bead = make(new THREE.OctahedronGeometry(1, 1),
      new THREE.MeshBasicMaterial({color:'#F2FBFC',transparent:true,opacity:.92,depthWrite:false}), DROPS+SPARKS);
    this.foam = make(new THREE.RingGeometry(.035,1,64,10).rotateX(-Math.PI/2),
      new THREE.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true}), RINGS);
    this.foam.name = 'Surface ripples';
  }
  private r(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** A narrow exhalation disperses quickly, well before the drops would
   * fall back. Reuse the swimming spray, including its bounded pool. */
  blow(x: number, y: number, z: number, size: number, forkHeading?:number): void {
    const h = Math.sqrt(size);
    for (let i = 0; i < 36; i++) {
      const theta = this.r() * Math.PI * 2, v = this.r() * .27;
      // The two separate jets on a right whale spread across its heading.
      const fork = forkHeading === undefined ? 0 : h*(i%2 ? -.71 : .71);
      const d: Drop = { x, y: y + .043, z, vx: Math.cos(theta)*v + .18 - fork*Math.sin(forkHeading??0), vy: h*(1.16 + .91*this.r()),
        vz: Math.sin(theta)*v + fork*Math.cos(forkHeading??0), life: .33 + .32*this.r(), t: 0, floor: y, size: (.006+.012*this.r())*h };
      if (this.drops.length < DROPS) this.drops.push(d);
      else this.drops[Math.floor(this.r()*DROPS)] = d;
    }
  }
  /** Slow spray over the shoulder. Each drop takes a ballistic path from
   * the moving trunk tip to the back. The fan widens as it falls. */
  shower(x:number,y:number,z:number,backX:number,backY:number,backZ:number,size:number,count:number,dt:number) {
    const radius=Math.sqrt(size);
    for(let j=0;j<Math.min(12,count);j++){
      const t=.48+.26*this.r(),dx=(this.r()-.5)*size*.48,dz=(this.r()-.5)*size*.48;
      const floor=backY+size*.06*(this.r()-.5);
      // Spread emission over this frame. Even when several drops have
      // to be added at once, the newest one starts at the tip.
      const age=dt*(1-j/count),vx=(backX+dx-x)/t,vz=(backZ+dz-z)/t,vy=(floor-y)/t+.5*PULL*t;
      this.bubble({x:x-vx*age,y:y-vy*age,z:z-vz*age,vx,vz,vy:vy+PULL*dt,
        t:-age,life:t+.08,floor,size:radius*(.004+this.r()*.008)});
    }
  }
  private bubble(d: Drop): void { if (this.drops.length < DROPS) this.drops.push(d); }
  billDrop(x:number,y:number,z:number,floor:number,heading:number,scale:number){
    if(y<floor+.006)return;
    const out=.042+.092*this.r(),vx=out*Math.cos(heading),vz=out*Math.sin(heading);
    this.bubble({x,y,z,vx,vz,vy:.074,t:0,life:.57,floor,size:(.005+.007*this.r())*Math.sqrt(scale)});
  }
  /** A hippo blows out through its raised nostrils. Spray fans
   * away from the snout and falls back to the surface below. */
  snort(x:number,y:number,z:number,floor:number,heading:number,size:number,side:number) {
    for(let i=0;i<11;i++){
      const a=heading+side*(1.84*this.r()-.81);
      const speed=(.064+.226*this.r())*size;
      this.bubble({x,y,z,vx:Math.cos(a)*speed,vz:Math.sin(a)*speed,vy:.363+.364*this.r()*size,
        floor,t:0,life:.86,size:.003+.0045*size*this.r(),spray:true,tint:0xe1f7f9});
    }
  }
  /** Air escaping from a submerged coat rises past the swimmer.
   * Reuse the existing drop pool and pop at the local waterline. */
  air(x:number,y:number,z:number,surface:number,size:number) {
    if(y>=surface-.04)return;
    for(let i=0;i<3;i++){
      const a=this.r()*6.283;
      this.bubble({x,y,z,vx:Math.cos(a)*.047,vy:.185+this.r()*.129,vz:Math.sin(a)*.047,
        t:0,life:.54+this.r()*.9,size:(.003+.006*this.r())*size,floor:y,surface,
        tint:i?0xc5e9ed:0x90c1d6});
    }
  }
  fizz(x: number, y: number, z: number): void {
    for (let i = 0; i < 3; i++) this.bubble({ x: x + (this.r() - .5) * .1, y: y + .004, z: z + (this.r() - .5) * .1, vx: 0, vy: .34 + .2 * this.r(), vz: 0, t: 0, life: .2 + .2 * this.r(), size: .006 + .009 * this.r(), floor: y - .02 });
  }
  /** Sand and soil from alternating forepaws. These share the spray
   * pool, so one busy group cannot spawn an unlimited cloud of dust. */
  soil(x:number,y:number,z:number,size:number,heading:number,side:number,color:string){
    if(this.drops.length>DROPS*.55)return;
    const c=Math.cos(heading),s=Math.sin(heading);
    for(let j=0;j<6;j++){
      const spread=side*(.24+.78*this.r()),back=.82+1.33*this.r(),dy=.68+.65*this.r();
      this.bubble({x:x+(.12*c-side*.097*s)*size,y:y+.024,z:z+(.12*s+side*.097*c)*size,
        vx:size*(-back*c-spread*s),vz:size*(-back*s+spread*c),vy:dy,
        floor:y,t:0,life:.64,size:size*(.011+.026*this.r()),
        tint:phase.set(color).lerp(phase2,.35+.46*this.r()).multiplyScalar(.79+.55*this.r()).getHex()});
    }
  }
  /** Short, heavy clods displaced beside a kneeling flank. */
  mud(x:number,y:number,z:number,wide:number,heading:number,side:number,beat:number) {
    const c=Math.cos(heading),s=Math.sin(heading);
    for(let i=0;i<7&&this.drops.length<DROPS*.51;i++){
      const d=wide*(.73+.46*this.r())*side;
      const f=(this.r()-.5+(beat%2?.56:-.41))*wide;
      const out=(.229+.714*this.r())*side;
      this.bubble({x:x+c*f-s*d,y:y+.026,z:z+s*f+c*d,
        vx:c*f-s*out,vy:.43+.582*this.r(),vz:s*f+c*out,
        floor:y,t:0,life:.46,size:Math.min(.028,wide*.13)*(.49+.7*this.r()),
        tint:phase.set('#67442B').multiplyScalar(.64+.78*this.r()).getHex()});
    }
  }
  /** A narrow fan on takeoff, then a burst along both sides of the
   * bill. Keep spray out of the animal's line of travel. */
  skim(x:number,y:number,z:number,size:number,heading:number,landing:boolean){
    const c=Math.cos(heading),s=Math.sin(heading);
    for(let i=0;i<(landing?23:13);i++){
      const side=i%2?-1:1,back=(-.58+.732*this.r())*size;
      const out=side*(.154+.643*this.r())*Math.sqrt(size);
      this.bubble({x:x+side*.06*size*s,y:y+.02,z:z-side*.06*size*c,
        vx:back*c-out*s,vz:back*s+out*c,vy:(.58+this.r()*.96)*(landing?1:.7),
        floor:y-.01,t:0,life:.78,size:(.005+.014*this.r())*Math.sqrt(size),tint:i%4?0xf5feff:0xa3d9ed});
    }
  }
  /** A drop running off a wet coat. */
  drip(x: number, y: number, z: number, along: number, heading: number, floor: number): void {
    const u = (this.r() - .5) * 2 * along; this.bubble({ x: x + Math.cos(heading) * u, y, z: z + Math.sin(heading) * u, vx: 0, vy: 0, vz: 0, t: 0, life: .8, size: .008 + .006 * this.r(), floor });
  }
  /** `size` is about how long the animal is, in tiles. */
  burst(x: number, y: number, z: number, size: number, foam = 1): void {
    const n = Math.min(foam>1?69:39, Math.round(13+size*19)), up=.71+Math.min(1.5,size)*.92;
    for(let i=0;i<n;i++){
      const a=i*2.39996+this.r()*.94,dx=Math.cos(a),dz=Math.sin(a);
      const spread=this.r(),speed=(.22+.72*spread)*Math.sqrt(size);
      const r=foam*(.005+.013*this.r()**2*Math.min(1.38,size+.4));
      const d:Drop={x:x+dx*size*.12,y:y+.015,z:z+dz*size*.12,vx:dx*speed,vz:dz*speed,
        vy:up*(.43+.8*this.r())*(1-.25*spread), t:0, life:1.25,size:r,floor:y,
        spray:true,tint:[0xccedf2,0xe2f8ff,0xffffff,0x98d6e1][i%4]};
      if(this.drops.length<DROPS)this.drops.push(d);
      else this.drops[(this.r()*DROPS)|0]=d;
    }
    if (this.rings.length >= RINGS) this.rings.shift();
    this.rings.push({x,y:y+.027,z,t:0,life:.95,size:.25+size*.5,form:1,heading:0});
  }

  /** A toe entering the shallows flicks a short fan forwards, well
   * below the spray of a dive. Reserve most of the pool for big splashes. */
  foot(x:number, y:number, z:number, length:number, angle:number, speed:number) {
    this.trail(x,y,z,.094+length*1.09,angle,true);
    const force=Math.min(1,speed*1.24);
    const n=Math.ceil(force*3);
    for (let i=0;i<n && this.drops.length<DROPS*.55;i++) {
      const a=angle+(this.r()-.5)*3.9, v=(.13+.41*this.r())*force;
      this.bubble({x,y:y+.014,z,vx:v*Math.cos(a),vy:(.38+.54*this.r())*Math.sqrt(force),
        vz:v*Math.sin(a), t:0,life:.49,size:Math.min(.012,length*.12)*(.54+.52*this.r()),floor:y});
    }
  }

  /** Less foam around a wading foot than on a dive. Reserve the final
   * slots for performers, even in a crowded flock. */
  trail(x: number, y: number, z: number, size: number, heading: number, wading: boolean) {
    if (this.rings.length >= RINGS-10) return;
    this.rings.push({x,y:y+(wading ? .006 : .027),z,size,t:0,life:wading ? .96 : 1.18,form:wading ? .5 : 0,heading});
  }
  private shots=0;
  private surfaceMarks:Ring[]=[];
  /** A hoverfly with two beating wings, then a short jet. The arcing
   * spray shares the drop mesh and can be sampled on a paused frame. */
  archer(shot:Hunt,x:number,y:number,z:number,tx:number,surface:number,tz:number){
    const {t,insect}=shot;
    const mark=(x:number,z:number,n:number,size:number)=>{
      if(n>0&&n<1&&this.surfaceMarks.length<6)this.surfaceMarks.push({x,y:surface+.007,z,size,t:n,life:1,form:1,heading:0});
    };
    mark(x,z,(t-18)/15,.287);
    mark(tx,tz,(t-31)/16,.442);
    if(t>37||this.shots>SPARKS-64)return;
    const bead=(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,rz=0)=>{
      const i=DROPS+this.shots++;
      this.m.makeRotationZ(rz);
      const e=this.m.elements;
      e[0]*=w;e[1]*=w;e[4]*=h;e[5]*=h;e[10]*=d;
      this.m.setPosition(x,y,z);
      this.bead.setMatrixAt(i,this.m);
      this.bead.setColorAt(i,phase.setHex(tint));
    };
    const flutter=Math.max(0,1-t/22);
    const px=tx+.133*Math.sin(t*.448)*flutter,py=surface+insect+.038*Math.cos(t*.62)*flutter;
    const pz=tz+.11*Math.cos(t*.319)*flutter;
    bead(px,py,pz,.037,.015,.015,0x3D2C22);
    bead(px-.013,py,pz,.011,.016,.016,0xFFBE1B);
    bead(px+.009,py,pz,.008,.016,.016,0xFFCE3D);
    for(const s of [-1,1]){
      const f=t<27?Math.cos(t*4.35):-.276;
      bead(px-.012,py+.015+f*.011,pz+s*.021,.024,.006,.013,0xCEE7F5,-.54-.44*f);
    }
    for(let n=0;n<42;n++){
      // The faster tail catches up with the leading drops on impact.
      const tail=n/42,u=(t-23-2.8*tail)/(4-1.37*tail);
      if(u<0||u>1)continue;
      const r=.008+.003*Math.sin(n*43)+.006*u*u;
      const h=y+u*(surface+.4-y)+.184*u*(1-u);
      bead(x+(tx-x)*u,h,z+(tz-z)*u,r,r,r,n%4===0?0xB4E7FF:0xF4FDFF);
    }
    if(t>=27&&t<31.2){
      const u=(t-27)*.238;
      for(let i=0;i<12;i++){
        const r=.011*(1-.69*u);
        bead(tx+.13*u*Math.cos(i*2.4),surface+.4+(.1+.084*Math.cos(i))*u-.331*u*u,
          tz+.155*u*Math.sin(i*2.4),r,r,r,0xD3F3FF);
      }
    }
  }
  step(dt: number): void {
    if (!this.shots && !this.drops.length && !this.rings.length && !this.surfaceMarks.length) { if (this.bead.parent) { this.scene.remove(this.bead, this.foam); } return; }
    if (!this.bead.parent) this.scene.add(this.bead, this.foam); const e = this.m.elements, put = (o: THREE.InstancedMesh, i: number, x: number, y: number, z: number, s: number) => { this.m.identity(); e[0] = e[5] = e[10] = s; e[12] = x; e[13] = y; e[14] = z; o.setMatrixAt(i, this.m); };
    for(let i=this.drops.length-1;i>=0;i--){
      const d=this.drops[i];
      d.t+=dt;
      if(d.surface===undefined){d.y+=PULL*dt*dt*.5;d.vy-=PULL*dt;}
      else d.vx+=.285*Math.sin(d.t*14+d.z)*dt;
      d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;
      if(d.t>d.life||(d.surface!==undefined?d.y>=d.surface:d.vy<0&&d.y<d.floor))this.drops.splice(i,1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) if ((this.rings[i].t += dt) > this.rings[i].life) this.rings.splice(i, 1);
    this.drops.forEach((d,i)=>{
      const radius=d.size*(1-.5*d.t/d.life);
      if(d.spray){
        // Stretch only along velocity. A drop rounds out near the crest.
        const {vx,vy,vz}=d,k=.006/Math.max(.01,Math.hypot(vx,vy,vz));
        this.m.set(radius+k*vx*vx,k*vx*vy,k*vx*vz,d.x,
          k*vy*vx,radius+k*vy*vy,k*vy*vz,d.y,
          k*vz*vx,k*vz*vy,radius+k*vz*vz,d.z,0,0,0,1);
        this.bead.setMatrixAt(i,this.m);
      }else put(this.bead,i,d.x,d.y,d.z,radius);
      this.bead.setColorAt(i,phase.setHex(d.tint??0xffffff));
    });
    if(this.bead.instanceColor)this.bead.instanceColor.needsUpdate=true;
    const count=this.rings.length;
    for(const mark of this.surfaceMarks)if(this.rings.length<RINGS)this.rings.push(mark);
    this.surfaceMarks.length=0;
    this.rings.forEach((r,i) => {
      const u=r.t/r.life, size=r.size*(.16+.84*Math.sqrt(u));
      const a = Math.cos(r.heading)*size, b = Math.sin(r.heading)*size;
      const aspect = r.form===0 ? 1.25 : 1;
      this.m.set(a,0,-b*aspect,r.x, 0,1,0,r.y, b,0,a*aspect,r.z, 0,0,0,1);
      this.foam.setMatrixAt(i,this.m);
      this.foam.setColorAt(i,phase.setRGB(u,r.form,r.x*2+r.z*3));
    });
    if (this.foam.instanceColor) this.foam.instanceColor.needsUpdate = true;
    // Pack the temporary beads right after the live drops.
    if(this.shots){
      this.bead.instanceMatrix.array.copyWithin(this.drops.length*16,DROPS*16,(DROPS+this.shots)*16);
      this.bead.instanceColor!.array.copyWithin(this.drops.length*3,DROPS*3,(DROPS+this.shots)*3);
    }
    this.bead.count=this.drops.length+this.shots;this.shots=0; this.foam.count = this.rings.length; this.rings.length=count; this.bead.visible = this.bead.count > 0; this.foam.visible = this.foam.count > 0; this.bead.instanceMatrix.needsUpdate = this.foam.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.scene.remove(this.bead, this.foam); for (const o of [this.bead, this.foam]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); o.dispose(); } }
}
