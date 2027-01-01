import type { GameState, Sim } from '../core/types.ts';

type StoragePair=Pick<Storage,'getItem'|'setItem'>;

/** One personal stamp per exhibit, shared by routes passing the same stop.
 * Keep visits separate from the park save, just like the field album. */
export class TrailPassport {
  private marks=new Set<number>();
  private key:string;
  constructor(park:Pick<GameState,'scenario'|'seed'|'zooName'>,private storage?:StoragePair){
    this.key='mm-walks-1:'+JSON.stringify([park.scenario,park.seed,park.zooName]);
    try {this.storage??=localStorage;} catch { /* file or private mode */ }
    this.merge();
  }
  private merge(){
    try{
      const ids:unknown=JSON.parse(this.storage?.getItem(this.key)??'[]');
      if(Array.isArray(ids))for(const id of ids)if(Number.isSafeInteger(id)&&id>0)this.marks.add(id);
    }catch{ /* Preserve a working session even if storage was cleared or damaged. */ }
  }
  get persistent(){return !!this.storage;}
  has(id:number){return this.marks.has(id);}
  count(ids:readonly number[]){return ids.reduce((n,id)=>n+Number(this.has(id)),0);}
  stamp(id:number){
    if(this.has(id)||!Number.isSafeInteger(id)||id<1)return false;
    this.merge();
    if(this.has(id))return false;
    this.marks.add(id);
    try{this.storage?.setItem(this.key,JSON.stringify([...this.marks]));}catch{this.storage=undefined;}
    return true;
  }
}
const books=new WeakMap<Sim,TrailPassport>();
export function passportFor(s:Sim){
  let book=books.get(s);
  if(!book)books.set(s,book=new TrailPassport(s.state));
  return book;
}
