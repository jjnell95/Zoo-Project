import { hasMoment, MOMENTS, observed } from '../core/field-moments.ts';
import type { IslandAnimal } from '../content/ids.ts';
import type { Animal } from '../core/types.ts';

const KEY='mm-field-stars';
type Shelf=Pick<Storage,'getItem'|'setItem'>;

/** Like catalog favorites, discoveries belong to this player. Record only
 * species IDs. A replayed zoo can never fill the book simply by loading. */
export class FieldStars {
  private stars=new Set<IslandAnimal>();
  constructor(private shelf?:Shelf){
    try {this.shelf??=localStorage;}catch{ /* Storage can be blocked. */ }
    this.read();
  }
  private read(){
    try{
      const list:unknown=JSON.parse(this.shelf?.getItem(KEY)??'[]');
      if(Array.isArray(list))for(const key of list)if(typeof key==='string'&&hasMoment(key))this.stars.add(key);
    }catch{ /* Keep this session's discoveries. */ }
  }
  get count(){return this.stars.size;}
  has(id:string){return hasMoment(id)&&this.stars.has(id);}
  watch(a:Animal,tick:number){
    const id=a.species;
    if(!hasMoment(id)||this.stars.has(id)||!observed(a,tick))return;
    this.read(); // Include stars earned in another tab before writing.
    if(this.stars.has(id))return;
    this.stars.add(id);
    try{this.shelf?.setItem(KEY,JSON.stringify([...this.stars]));}catch{ /* Session only. */ }
    return MOMENTS[id][1];
  }
}
