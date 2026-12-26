/** Catalog bookmarks belong to this player, across parks. Save only stable
 * catalog IDs. A missing blueprint or an excluded species must never be
 * resurrected by picking it from history. */
const KEY='mm-catalog-picks';
export const RECENT_LIMIT=12;
const START=['p:brick','b:heavy_timber','r:oak','t:meadow','u:snack_kiosk','a:giraffe'];
type Store=Pick<Storage,'getItem'|'setItem'>;
const keys=(raw:unknown):string[]=>Array.isArray(raw)?
  [...new Set(raw.filter((v):v is string=>typeof v==='string'&&v.length>0&&v.length<=180))]:[];

export class CatalogPicks {
  private pins=new Set<string>();
  private recent:string[]=[];
  constructor(private store?:Store){
    try {
      this.store??=localStorage;
      const data=JSON.parse(this.store.getItem(KEY)??'{}');
      this.pins=new Set(keys(data?.pins));
      this.recent=keys(data?.recent).slice(0,RECENT_LIMIT);
    }catch{ /* Private windows still have a working tray for this session. */ }
  }
  private save(){
    try{this.store?.setItem(KEY,JSON.stringify({pins:[...this.pins],recent:this.recent}));}
    catch{ /* Storage is disabled or full. Keep the in-memory list. */ }
  }
  has(key:string){return this.pins.has(key);}
  toggle(key:string){
    const on=!this.has(key);
    if(on)this.pins.add(key);else this.pins.delete(key);
    this.save();return on;
  }
  picked(key:string){
    if(this.recent[0]===key)return;
    this.recent=[key,...this.recent.filter(k=>k!==key)].slice(0,RECENT_LIMIT);
    this.save();
  }
  /** Resolve against the current catalog each time. Retain the player's
   * order even if research has changed the order in a particular tab. */
  sections<T extends {key:string}>(available:readonly T[]){
    const byKey=new Map(available.map(it=>[it.key,it]));
    const get=(ids:string[])=>ids.flatMap(k=>byKey.get(k)??[]);
    const pins=get([...this.pins]),recent=get(this.recent.filter(k=>!this.has(k)));
    const sections:{title:string;items:T[]}[]=[];
    if(pins.length)sections.push({title:'Pinned',items:pins});
    if(recent.length)sections.push({title:'Recently picked',items:recent});
    if(!sections.length)sections.push({title:'Building ideas',items:get(START)});
    return sections;
  }
}
