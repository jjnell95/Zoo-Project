import test from 'node:test';
import assert from 'node:assert/strict';
import { smallZoo, must, hire } from './fixture-people.ts';
import { loadSim,saveSim } from '../src/sim/sim.ts';
import { accounts,accountLines,facilityEarnings,precision } from '../src/sim/accounts.ts';
import { LEDGER } from '../src/ui/text.ts';
import { TICKS_PER_MONTH,type Sim } from '../src/core/types.ts';

function month(s:Sim) {
  const start=precision(s.state.money-accounts(s.state.ledger).total);
  const upcoming=s.state.history.length;
  for(let i=0;i<TICKS_PER_MONTH;i++)s.step();
  const m=s.state.history[upcoming],a=accounts(m.ledger);
  assert.equal(precision(m.money-start),a.total);
  assert.equal(precision(a.total-(m.ledger.loan??0)),precision(m.income-m.expense));
  assert.equal(precision(a.receipts+a.costs),a.operating);
  return {m,a};
}

test('separate each loan, investment, grant and sale from the cost of running the park, including the month after a save',()=>{
  const sim=smallZoo(),s=sim.state;
  assert.deepEqual(Object.values(accountLines).flat().sort(),Object.keys(LEDGER).sort());
  const before=accounts(s.ledger);
  assert(before.investment<0);
  must(sim,{type:'loan',amount:5000});
  sim.book('grants',49.86);
  assert.equal(accounts(s.ledger).operating,before.operating);
  const {m,a}=month(sim);
  assert(a.financing===4950&&a.exceptional>=49.86);
  const f=facilityEarnings(m.ledger,s.buildings,true);
  const total=precision(s.buildings.reduce((sum,b)=>sum+b.incomeLast,0));
  assert(f.retained>0&&f.other>=0&&total===f.retained);
  assert.equal(precision(total+f.other+(m.ledger.admissions??0)),a.receipts);
  must(sim,{type:'loan',amount:-5000});
  const next=loadSim(saveSim(sim));
  const second=month(next);
  assert(second.a.financing<=-5000);
  assert.equal(second.a.total,precision(second.m.money-m.money));
});

test('same opening with a costly ticket, extra staff or closed food service gives distinct operating results',()=>{
  const source=saveSim(smallZoo()),fresh=()=>loadSim(source);
  const ordinary=fresh(),costly=fresh(),hired=fresh(),closed=fresh();
  must(costly,{type:'setAdmission',price:18});
  hire(hired,'vet');
  const shops=['snack_kiosk','cafeteria','ice_cream_cart','soda_fountain'];
  for(const b of closed.state.buildings)if(shops.includes(b.def))must(closed,{type:'setOpen',building:b.id,open:false});
  const a=month(ordinary).m,b=month(costly).m,c=month(hired).m,d=month(closed).m;
  console.log('Price, payroll and capacity comparison', {arrivals:[a.guests,b.guests],wages:[a.ledger.wages,c.ledger.wages],food:[a.ledger.food,d.ledger.food??0]});
  assert(a.guests>b.guests&&a.guests>0);
  assert.equal(precision(c.ledger.wages!-a.ledger.wages!),-220);
  assert(a.ledger.food!>0);
  assert.equal(d.ledger.food??0,0);
  assert.equal(closed.state.buildings.filter(b=>shops.includes(b.def)).reduce((n,b)=>n+b.used,0),0);
});
