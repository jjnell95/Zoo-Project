import * as THREE from 'three';

/** A small pool of scattered light around the esca, before the glass
 * tints the view. One instanced plane, with the eye-facing side slightly
 * in front of the bulb. Opaque coral and other fish still occlude it. */
export class Lanterns{
  private readonly mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      varying vec2 radius;
      void main(){
        vec4 p=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        float width=instanceMatrix[0].x;
        p.xy+=position.xy*width;
        p.z+=width*.084;
        radius=position.xy*2.;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 radius;
      void main(){
        float r2=dot(radius,radius);
        float glow=.53*exp(-6.8*r2)+1.53*exp(-66.*r2);
        gl_FragColor=vec4(.39,.96,1.,glow*(1.-smoothstep(.68,1.,r2)));
      }`,
  }),128);
  private readonly m=new THREE.Matrix4();
  constructor(private readonly scene:THREE.Scene){
    this.mesh.count=0;
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=1.6;
    this.mesh.raycast=()=>{};
    scene.add(this.mesh);
  }
  begin(){this.mesh.count=0;}
  show(joint:THREE.Matrix4,width:number){
    if(this.mesh.count>=this.mesh.instanceMatrix.count)return;
    this.mesh.setMatrixAt(this.mesh.count++,this.m.makeScale(width,width,width).copyPosition(joint));
    this.mesh.instanceMatrix.needsUpdate=true;
  }
  dispose(){
    this.scene.remove(this.mesh);this.mesh.dispose();
    this.mesh.geometry.dispose();this.mesh.material.dispose();
  }
}
