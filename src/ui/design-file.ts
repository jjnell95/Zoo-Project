import type { Game } from '../core/game.ts';
import { readDesign, type ZooDesign } from '../content/zoo-design.ts';

/** Hosted and offline downloads use the same file names and contents. */
export async function downloadText(game:Pick<Game,'download'>,name:string,data:string,type='text/plain') {
  if(!data)throw Error('There is nothing to download.');
  if(game.download){
    if(!await game.download(name,data))throw Error('The download did not finish.');
    return;
  }
  const url=URL.createObjectURL(new Blob([data],{type}));
  const link=document.createElement('a'); link.download=name; link.href=url;
  link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
const KEY='mm-zoo-designs';
// A 256 × 256 drawing can contain both a land mark and a biome
// per tile, plus linked routes, the animal wishlist and scenario goals.
const MAX_SIZE=3_000_000;
export function designs():ZooDesign[] {
  try {
    const opened=JSON.parse(localStorage.getItem(KEY)??'[]');
    if(Array.isArray(opened))return opened.slice(0,24).map(readDesign).filter((d):d is ZooDesign=>!!d);
  }catch { /* An offline browser can have no storage. Files still work. */ }
  return [];
}
export function keepDesigns(list:ZooDesign[]) {
  try {
    if(list.length>24)return 'You have 24 designs. Export one as a file before removing it.';
    localStorage.setItem(KEY,JSON.stringify(list));return '';
  }catch{return 'This browser is out of space. Export a design file instead.';}
}
export function designFile(d:ZooDesign) {
  return JSON.stringify({type:'zoo-director-design',design:d});
}
export function readDesignFile(source:string) {
  if(source.length>MAX_SIZE)return;
  try{
    const file=JSON.parse(source);
    return file?.type==='zoo-director-design'?readDesign(file.design):undefined;
  } catch {return;}
}
export async function openDesign(file:File) {
  if(file.size>MAX_SIZE)return;
  try{return readDesignFile(await file.text());}catch{return;}
}
