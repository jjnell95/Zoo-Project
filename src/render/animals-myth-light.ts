import * as THREE from 'three';

export const hornScale=(foal:boolean)=>foal?.54:1;
const tau=2*Math.PI;
const turn=(v:number)=>v-Math.floor(v);
const ease=(t:number)=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u);};

/** One pool of camera-facing lights for legendary displays. Every point
 * is a function of the action clock and its joint's world transform.
 * No spawning on render frames, no trail left on pause or reload. */
export class MythLight{
  private readonly batch=new THREE.InstancedMesh(new THREE.PlaneGeometry(),new THREE.ShaderMaterial({
    depthWrite:false,transparent:true,
    vertexShader:`
      varying vec2 uvLight;
      varying vec4 tint;
      varying vec2 style;
      void main(){
        vec4 center=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        center.xy+=position.xy*instanceMatrix[0].x;
        center.z+=.04*instanceMatrix[0].x;
        uvLight=position.xy*2.;
        style=instanceMatrix[0].yz;
        tint=instanceMatrix[1];
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 uvLight;
      varying vec4 tint;
      varying vec2 style;
      void main(){
        vec2 q=abs(uvLight);
        float r=dot(q,q);
        float body=1.-smoothstep(.07,.96,r);
        float halo=exp(-5.*r)+.56*exp(-46.*r);
        float flare=pow(max(0.,1.-min(q.x,q.y)*13.),2.)*(1.-smoothstep(0.,1.,max(q.x,q.y)));
        float a=mix(halo,body,style.x)+flare*style.y;
        gl_FragColor=vec4(mix(tint.rgb,vec3(1.,.991,.816),style.y*.87*flare),clamp(tint.a*a,0.,1.));
      }`,
  }),1152);
  private readonly transform=new THREE.Matrix4();
  private readonly origin=new THREE.Vector3();
  private readonly point=new THREE.Vector3();
  constructor(private readonly scene:THREE.Scene){
    this.batch.count=0;
    this.batch.name='Legend lights';
    this.batch.frustumCulled=false;
    this.batch.renderOrder=1.61;
    this.batch.raycast=()=>{};
    this.batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.batch);
  }
  begin(){this.batch.count=0;}
  private mark(p:THREE.Vector3,width:number,r:number,g:number,b:number,a:number,core=0,star=0){
    if(width<.0001||a<.002||this.batch.count>=this.batch.instanceMatrix.count)return;
    const m=this.transform.elements;
    m[0]=width;m[1]=core;m[2]=star;
    m[4]=r;m[5]=g;m[6]=b;m[7]=a;
    m[12]=p.x;m[13]=p.y;m[14]=p.z;
    this.batch.setMatrixAt(this.batch.count++,this.transform);
    this.batch.instanceMatrix.needsUpdate=true;
  }
  /** Positions below are measured from the pivot of the animated head. */
  flame(head:THREE.Matrix4,t:number){
    const light=ease((t-.228)*9)*ease((.818-t)*9),jet=ease((t-.261)*7.3)*ease((.806-t)*9.6);
    if(!light)return;
    const a=head.elements,s=Math.hypot(a[0],a[1],a[2]);
    const tip=this.origin.set(.965,-.358-.188*light,0).applyMatrix4(head);
    this.mark(tip,s*2.02,1,.306,.035,.72*light);
    this.mark(tip,s*.91,1,.994,.697,.98*light,.73);
    if(!jet)return;
    // Cooler lobes separate from the core. Ember paths rise at their
    // tips, while the whole cone sweeps with the direction of the head.
    const length=jet*(4.373+.142*Math.sin(92*t));
    for(let band=0;band<3;band++){
      const n=band===0?36:band===1?32:27;
      for(let i=0;i<n;i++){
        const hot=band===1,spark=band===2;
        const u=turn((i+.27)/n+t*(spark?4.92:6.4)),p=i*2.3999+band+u*6.44;
        const along=u*length*(hot?.905:spark?1.13:1);
        const spread=(spark?.876:hot?.109:.313)*u*jet;
        const rise=(u*u*(spark?1.143:.545)+.074*Math.sin(u*16-62*t))*jet;
        const across=spread*Math.cos(p),up=spread*Math.sin(p);
        const point=this.point.set(tip.x+a[0]*along+a[4]*up+a[8]*across,
          tip.y+a[1]*along+a[5]*up+a[9]*across+s*rise,tip.z+a[2]*along+a[6]*up+a[10]*across);
        const span=(.206+.403*u)*(.939+.09*Math.sin(p*4))*ease((1-u)*3.5);
        const width=s*jet*(spark?.077+.096*Math.cos(i)**2:span*(hot?1.469:2.097));
        this.mark(point,width,1,hot?1-.309*u:spark?.776:.416-.339*u,hot?.742-.685*u:.048,
          .937*jet*ease((1-u)*5),spark?.12:hot?.832:.643,spark?1.28:0);
      }
    }
  }
  starlight(head:THREE.Matrix4,t:number,young:boolean){
    const pulse=Math.sin(Math.PI*t)**2;
    const a=head.elements,s=Math.hypot(a[0],a[1],a[2]);
    const n=hornScale(young);
    const tip=this.origin.set(.204+.594*n,.167+.779*n,0).applyMatrix4(head);
    this.mark(tip,s*.982,.526,.882,1,.871*pulse);
    this.mark(tip,s*(.4+.066*Math.sin(t*34)),1,.998,.971,pulse,0,2.21);
    for(let i=0;i<17;i++){
      const u=turn(t*2.441+i*.393),angle=t*tau+i*2.39;
      const p=this.point.copy(tip);
      p.x+=s*(Math.cos(angle)*u*.499-.22*u);
      p.z+=s*Math.sin(angle)*u*.549;
      p.y+=s*(.558*u+.161*Math.cos(angle*3)*u);
      this.mark(p,s*.117*(1-.74*u),i%3?.808:1,i%3?.936:.825,1,pulse*(1-u),0,1.743);
    }
  }
  sparks(tail:THREE.Matrix4,t:number){
    const light=Math.sin(Math.PI*t),a=tail.elements,s=Math.hypot(a[0],a[1],a[2]);
    for(let i=0;i<28;i++){
      const u=turn(t*3.646+.343*i),angle=i*2.399;
      const p=this.point.set(-.55-.79*u,.295+.078*Math.sin(angle),Math.cos(angle)*light*.492).applyMatrix4(tail);
      p.y+=s*u*u*.947;
      this.mark(p,s*(.076+.061*(1-u)),1,.536+.381*Math.cos(angle)**2,.139,light*(1-u),.347,1.243);
    }
  }
  dispose(){
    this.scene.remove(this.batch);this.batch.dispose();
    this.batch.geometry.dispose();this.batch.material.dispose();
  }
}
