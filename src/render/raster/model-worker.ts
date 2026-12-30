import { version } from '../view-lite.ts';
import { type Cut, pack, unpack } from './model-wire.ts';

globalThis.onmessage=({data}:MessageEvent<Cut[]>)=>{
  const cuts=data.map(({input,cell,least})=>pack(version(unpack(input),cell,least)));
  const arrays=cuts.flatMap(p=>Object.values(p.attributes).map(a=>a.array.buffer as ArrayBuffer));
  globalThis.postMessage(cuts,{transfer:arrays});
};
