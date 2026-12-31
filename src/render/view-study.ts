import { walksOnBed } from '../core/marine.ts';
import * as THREE from 'three';
import { SPECIES } from '../content/index.ts';
import { hash2 } from '../core/rng.ts';
import type { AnimalStudy, Biome } from '../core/types.ts';
import type { AnimalRenderer } from './animals.ts';
import { Kit, modelMaterial } from './kit.ts';

const grass=['#99ae57','#d1ca70','#6b943c','#385d28'];
const paint:Partial<Record<Biome,string[]>>={
  rainforest:['#71934c','#c0d955','#54823c','#32634c'],
  boreal:['#8b9d70','#bdd48e','#688349','#2e603e'],
  savanna:['#cd9e56','#f0d780','#acbc48','#7b8736'],
  desert:['#e4aa69','#edcc89','#cc9449','#807034'],
  wetland:['#829e67','#e6d779','#80b65e','#325d45'],
  coast:['#e6ca96','#f1dc96','#88a452','#5c8a51'],
  polar:['#e6f3fc','#e5ffff','#a3cfeb','#819da3'],
  reef:['#6bc3be','#fae095','#438781','#216368'],
};
const marine=['#70bdbd','#99e9dc','#72bf9e','#317f6f'];

/** A little piece of habitat lit by the portrait lamps. Work in units of
 * the animal's own length so a mouse and an elephant both fill the frame. */
function island(biome:Biome,water:boolean){
  const [top,straw,leaf,moss]=water?marine:paint[biome]??grass;
  const k=new Kit(), seg=40;
  k.cyl(.98,.91,.108,water?'#286976':'#86533a',{seg,p:[0,-.14,0]});
  k.cyl(.92,.915,.014,'#e6af62',{seg,p:[0,-.151,0]});
  k.cyl(.965,.982,.035,water?'#4f9d9e':'#b47645',{seg,p:[0,-.036,0],top});
  const cold=!water&&biome==='polar';
  for(let i=0;i<32;i++){
    const a=i*2.399963,r=.72+.184*hash2(i,41),x=r*Math.cos(a),z=r*Math.sin(a);
    if(Math.abs(x)<.58 && z>0 && i%3)continue;
    if(i%5===2 || cold){
      k.ball(.024+.087*hash2(i,47),cold?'#c8e5f4':water?'#408792':i%2?'#8e8373':'#ab9380',
        {p:[x,.015,z],s:[1.37,.8,1.07],jitter:.009,top:cold?'#f5ffff':'#c2b19c'});
    }else if(i%3!==2){
      for(let j=-2;j<=2;j++){
        const h=(.048+.089*hash2(i,j))*(z<0?1:.64);
        k.cone(.014,h,j===0?straw:j>0?moss:leaf,
          {p:[x+j*.017,-.001,z+.012*j],seg:4,r:[.28*j,0,-.39*j]});
      }
    }
  }
  const g=k.build(),position=g.attributes.position,c=g.attributes.color;
  // Stipple around the rim, then leave the feet on even ground.
  for(let i=0;i<position.count;i++){
    if(position.getY(i)<-.0011)continue;
    const x=position.getX(i),z=position.getZ(i),f=.94+.13*Math.sin(5*x+3*z)*Math.sin(6*z-x);
    c.setXYZ(i,c.getX(i)*f,c.getY(i)*f,c.getZ(i)*f);
  }
  const ground=new THREE.Mesh(g,modelMaterial());
  ground.receiveShadow=true;
  return ground;
}

export function studyModel(renderer:AnimalRenderer,look:AnimalStudy){
  const {species,sex,stage,color}=look,sp=SPECIES[species],water=sp.water==='aquatic';
  const root=new THREE.Group();
  const occupant=(young:boolean,family:boolean)=>{
    const p=renderer.portraitModel(species,family?'f':sex,young,true,color);
    const box=new THREE.Box3().setFromObject(p);
    const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
    const unit=Math.max(size.x,size.y,size.z);
    const restsOnBed=walksOnBed(species);
    p.position.set(-center.x,-box.min.y+(water&&!restsOnBed?.16*unit:0),-center.z);
    root.add(p);
    return {p,size,unit};
  };
  const main=occupant(stage==='young',stage==='family');
  if(stage==='family'){
    const young=occupant(true,false);
    main.p.position.z-=young.size.z*.6;
    young.p.position.z+=main.size.z*.66;
    young.p.position.x+=main.size.x*.37;
  }
  const bounds=new THREE.Box3().setFromObject(root),extent=bounds.getSize(new THREE.Vector3());
  const ground=island(sp.biome,water);
  const mid=bounds.getCenter(new THREE.Vector3());
  const u=main.unit;
  ground.scale.set(Math.max(.56*extent.x,.32*u),u*.55,Math.max(.67*extent.z,.29*u));
  ground.position.set(mid.x,0,mid.z);
  root.add(ground);
  return {root, dispose(){ground.geometry.dispose();ground.material.dispose();}};
}
