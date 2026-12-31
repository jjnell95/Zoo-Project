import { parkKernel } from './memory.ts';
import { type Frame,execute } from './motion.ts';

const k=parkKernel();
if(!k)throw new Error('Could not initialize animation renderer');
globalThis.onmessage=({data}:MessageEvent<Frame>)=>{
  const frame=execute(k,data);
  globalThis.postMessage(frame,{transfer:[frame.commands.buffer,frame.ink.buffer]});
};
globalThis.postMessage('ready');
