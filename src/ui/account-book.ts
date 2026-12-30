import type { GameState, LedgerKey } from '../core/types.ts';
import { price } from '../core/money.ts';
import { accountLines, accounts, facilityEarnings, precision, type AccountGroup } from '../sim/accounts.ts';
import { Binds, h, isPhone } from './dom.ts';
import { LEDGER, monthShort } from './text.ts';
import './account-book.css';

const titles:Record<AccountGroup,string> = {
  receipts:'Operating income',costs:'Operating expenses',investment:'Construction & acquisitions',
  financing:'Borrowing & interest',exceptional:'Grants & one-offs',
};
const sign=(n:number)=>n>0?'pos':n<0?'neg':'nil';
const signed=(v:number)=>(v>0?'+':'')+price(v);
type Row={label:string;v:number[];now:()=>number;total?:boolean};

export function accountBook(b:Binds,s:GameState){
  const columns=s.history.slice(isPhone()?-1:-3),last=columns.at(-1),past=columns.map(m=>accounts(m.ledger));
  let a=accounts(s.ledger),earnings=facilityEarnings(s.ledger,s.buildings);
  const fromLast=last&&facilityEarnings(last.ledger,s.buildings,true);
  b.add(()=>{a=accounts(s.ledger);earnings=facilityEarnings(s.ledger,s.buildings);});
  const line=({label,v,now,total}:Row,hideZero=false)=>{
    const row=h('tr',{class:total?'ab-total':''},h('th',{scope:'row'},label),
      v.map(n=>h('td',{class:sign(n)},price(n))),
      b.text(b.attr(h('td'),'class',()=>'now '+sign(now())),()=>price(now())));
    return hideZero&&!v.some(x=>x)?b.show(row,()=>!!now()):row;
  };
  const item=(k:LedgerKey)=>line({label:LEDGER[k],v:columns.map(m=>m.ledger[k]??0),now:()=>s.ledger[k]??0},true);
  const group=(k:AccountGroup|'operating'|'total',label:string,total=false)=>
    line({label,v:past.map(c=>c[k]),now:()=>a[k],total});
  const changes=()=>last?precision(s.money-last.money-a.total):0;
  const headings=[...columns.map(c=>monthShort(s.startMonth,s.startYear,c.month)),'Now'];
  const table=(caption:string,names:string[],...rows:HTMLElement[])=>h('div',{class:'table-wrap ab-table',tabIndex:0},
    h('table',{class:'ledger','aria-label':caption},h('thead',null,
      h('tr',null,h('th',null,caption),names.map((n,i)=>h('th',{scope:'col',class:i+1===names.length?'now':''},n)))),
      h('tbody',null,rows)));
  const detail=(Object.keys(accountLines) as AccountGroup[]).flatMap(id=>[
    group(id,titles[id],true),...accountLines[id].map(item)]);
  const working=group('operating','Operating result',true);
  const overview=table('Monthly results',headings,
    group('receipts',titles.receipts),group('costs',titles.costs),working,
    group('investment',titles.investment),group('financing',titles.financing),group('exceptional',titles.exceptional),
    group('total',s.freeBuild?'Net on paper':'Ledger change',true));
  const facility=(label:string,id:keyof typeof earnings)=>line({label,v:fromLast?[fromLast[id]]:[],now:()=>earnings[id],total:id==='recorded'});
  const check=table('Sales & gifts',fromLast?headings.slice(-2):['Now'],
    facility('At current facilities','retained'),facility('Other receipts','other'),facility('Total excluding entry','recorded'));
  const key=(label:string,value:()=>string)=>h('div',null,h('small',null,label),b.text(h('strong'),value));
  return h('section',{class:'ab','aria-label':'Zoo accounts'},
    h('div',{class:'ab-balance'},key('Available cash',()=>s.freeBuild?'Unlimited':price(s.money)),
      key('Operations',()=>signed(a.operating)),key(s.freeBuild?'Net on paper':'Net change',()=>signed(a.total))),
    s.freeBuild?h('p',{class:'ab-note'},'Unlimited funds cover your bills. The ledger includes those costs so you can see how the park would perform on a budget.'):
      b.text(h('p',{class:'ab-note'},''),()=>{
        const start=last?.money??precision(s.money-a.total),other=changes();
        return (last?'Last close ':'Opening balance ')+price(start)+'  '+signed(a.total)+' in the ledger'+
          (other?'  '+signed(other)+' outside the ledger':'')+'  =  '+price(s.money)+' now.';
      }),
    overview,
    h('details',null,h('summary',null,'All ledger entries'),table('Accounts',headings,...detail)),
    h('details',null,h('summary',null,'Facility earnings & other receipts'),check,
      h('p',{class:'ab-note'},'Facility earnings include sales after margins and sponsorship gifts. Other receipts include direct donations, compost sales and takings from buildings since removed.')),
    h('p',{class:'ab-note'},'Building and land purchases, adoptions and refunds are investments. Grants, animal transfers and expeditions appear under one-offs. Monthly bills post at close.'));
}
