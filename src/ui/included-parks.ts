// Optional offline copies supplied to tools/park-pack.ts. No network,
// storage or simulation work on the title screen. Open the selected
// park through the ordinary file decoder, with the same cancellation.
export interface IncludedPark {zooName:string; label:string; description:string; photo?:string; code:string}
let included:IncludedPark[]|undefined;
export function includedParks():readonly IncludedPark[]{
  if(!included){
    const data=document.getElementById('included-parks');
    included=[];
    if(data?.textContent)try{
      const rows=JSON.parse(data.textContent);
      if(Array.isArray(rows))for(const p of rows.slice(0,6)){
        if(!p||typeof p.zooName!=='string'||typeof p.label!=='string'||typeof p.description!=='string'||
          typeof p.code!=='string'||!p.code.startsWith('MM1.'))continue;
        const photo=typeof p.photo==='string'&&p.photo.startsWith('data:image/webp;base64,')?p.photo:undefined;
        included.push({zooName:p.zooName,label:p.label,description:p.description,code:p.code,photo});
      }
    }catch{ /* The ordinary load dialog still works. */ }
  }
  return included;
}
