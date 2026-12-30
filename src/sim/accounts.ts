import type { Building, Ledger, LedgerKey } from '../core/types.ts';

// Classify by the transaction's purpose, never by its sign. Undo can
// reverse any line, including a purchase made the previous month.
export const accountLines = {
  receipts: ['admissions','food','shops','rides','donations'],
  costs: ['wages','feed','upkeep','marketing','research'],
  investment: ['construction','land','animals','refunds'],
  financing: ['loan','interest'],
  exceptional: ['grants','transfers','expeditions'],
} as const satisfies Record<string,readonly LedgerKey[]>;
export type AccountGroup = keyof typeof accountLines;
export const precision = (n:number) => Math.round(n*100)/100;
function amount(ledger:Ledger,keys:readonly LedgerKey[]){
  let value=0;
  for(const k of keys)value+=Math.round((ledger[k]??0)*100);
  return value/100;
}
export function accounts(ledger:Ledger) {
  const receipts=amount(ledger,accountLines.receipts),costs=amount(ledger,accountLines.costs),
    operating=precision(receipts+costs),investment=amount(ledger,accountLines.investment),
    financing=amount(ledger,accountLines.financing),exceptional=amount(ledger,accountLines.exceptional);
  return {receipts,costs,operating,investment,financing,exceptional,total:precision(operating+investment+financing+exceptional)};
}

// Income is what remains after the sale margin. Sponsorship gifts are
// attributed to a building, ordinary animal donations are not. Demolishing
// a shop does not remove its past receipts from the ledger.
export function facilityEarnings(ledger:Ledger,buildings:readonly Building[],last=false){
  const recorded=amount(ledger,['food','shops','rides','donations']);
  const retained=precision(buildings.reduce((sum,b)=>sum+(last?b.incomeLast:b.income),0));
  return {recorded,retained,other:precision(recorded-retained)};
}
