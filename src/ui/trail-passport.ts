import type { GameState, Sim } from '../core/types.ts';

type StoragePair=Pick<Storage,'getItem'|'setItem'>;
type Park=Pick<GameState,'scenario'|'seed'|'zooName'>;
const keyOf=(park:Park)=>'mm-walks-1:'+JSON.stringify([park.scenario,park.seed,park.zooName]);

/** One personal stamp per exhibit, shared by routes passing the same stop.
 * Keep visits separate from the park save, just like the field album. */
export class TrailPassport {
  private marks=new Set<number>();
  private key:string;
  constructor(park:Park,private storage?:StoragePair){
    this.key=keyOf(park);
    try {this.storage??=localStorage;} catch { /* file or private mode */ }
    this.merge();
  }
  private merge(){
    try{
      const ids:unknown=JSON.parse(this.storage?.getItem(this.key)??'[]');
      if(Array.isArray(ids))for(const id of ids)if(Number.isSafeInteger(id)&&id>0)this.marks.add(id);
    }catch{ /* Preserve a working session even if storage was cleared or damaged. */ }
  }
  private write(){
    try{this.storage?.setItem(this.key,JSON.stringify([...this.marks]));}catch{this.storage=undefined;}
  }
  /** The park has a new name. Copy the stamps, so an older save under the old name still has them. */
  rename(park:Park){
    this.merge();this.key=keyOf(park);this.merge();
    if(this.marks.size)this.write();
  }
  get persistent(){return !!this.storage;}
  has(id:number){return this.marks.has(id);}
  count(ids:readonly number[]){return ids.reduce((n,id)=>n+Number(this.has(id)),0);}
  stamp(id:number){
    if(this.has(id)||!Number.isSafeInteger(id)||id<1)return false;
    this.merge();
    if(this.has(id))return false;
    this.marks.add(id);
    this.write();
    return true;
  }
}
const books=new WeakMap<Sim,TrailPassport>();
export function passportFor(s:Sim){
  let book=books.get(s);
  if(!book)books.set(s,book=new TrailPassport(s.state));
  return book;
}
