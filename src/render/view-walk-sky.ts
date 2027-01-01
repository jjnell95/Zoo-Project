import * as THREE from 'three';
import type { Look } from './view-mood.ts';

/** The map background matches the grass. Down on a path the empty
 * space above the trees is sky. Keep its light and sun in step with
 * the park lights, even while moving between times of day. */
export function walkSky(scene:THREE.Scene){
  const uniforms={
    horizon:{value:new THREE.Color()},zenith:{value:new THREE.Color()},
    sun:{value:new THREE.Vector3()},light:{value:new THREE.Color()},mist:{value:0}
  };
  const material=new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,uniforms,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform vec3 horizon,zenith,sun,light;
      uniform float mist;
      void main(){
        vec3 d=normalize(ray);
        float lift=smoothstep(-.07,.73,d.y);
        vec3 sky=mix(horizon,zenith*vec3(.25,.55,.94),sqrt(lift)*(1.-.79*mist));
        float glow=max(dot(d,sun),0.);
        sky+=light*(.21*pow(glow,13.)+.38*pow(glow,125.)+smoothstep(.9990,.9996,glow));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  });
  const dome=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),material);
  dome.frustumCulled=false;dome.renderOrder=1000;
  scene.add(dome);
  return {
    update(l:Look){
      uniforms.horizon.value.setRGB(...l.air);
      uniforms.zenith.value.setRGB(...l.sky);
      uniforms.light.value.setRGB(...l.key).multiplyScalar((1-l.mist*.88)*Math.max(0,1-l.dusk*4));
      uniforms.sun.value.set(...l.dir).normalize();
      uniforms.mist.value=l.mist;
    },
    dispose(){scene.remove(dome);dome.geometry.dispose();material.dispose();}
  };
}
