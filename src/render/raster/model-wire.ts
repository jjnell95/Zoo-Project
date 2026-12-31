// The worker gets only the immutable arrays the simplifier reads. In
// particular, some live models have closures in userData (not cloneable).
import * as THREE from 'three';
type Attribute = { array:THREE.TypedArray; itemSize:number; normalized:boolean };
export type Packet = { attributes:Record<string,Attribute>; data:Record<string,unknown> };
export type Cut = { input:Packet; cell:number; least:number };
export function pack(g:THREE.BufferGeometry):Packet {
  const attributes:Record<string,Attribute>={};
  for (const [key,value] of Object.entries(g.attributes)) {
    const {array,itemSize,normalized}=value;
    attributes[key]={array,itemSize,normalized};
  }
  const {marks,leaves,seen,cast}=g.userData;
  return {attributes,data:{marks,leaves,seen,cast}};
}
export function unpack(p:Packet,source?:THREE.BufferGeometry) {
  const g=new THREE.BufferGeometry();
  for(const [name,{array,itemSize,normalized}] of Object.entries(p.attributes)) {
    g.setAttribute(name,new THREE.BufferAttribute(array,itemSize,normalized));
  }
  g.userData=p.data;
  if(source){g.boundingBox=source.boundingBox;g.boundingSphere=source.boundingSphere;}
  return g;
}
