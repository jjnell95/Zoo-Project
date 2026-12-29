import type { SpeciesId } from '../core/types.ts';
import { PATAGONIA_ANIMALS } from '../content/ids.ts';
import { SPECIES } from '../content/index.ts';
import type { App } from './app.ts';
import { fill, h } from './dom.ts';
import { btn } from './parts.ts';
import { icon } from './icons.ts';

function draw<T>(items: readonly T[], n: number, random: () => number) {
  const left = [...items], result: T[] = [];
  while (left.length && result.length < n) result.push(left.splice(Math.floor(random()*left.length),1)[0]);
  return result;
}

/** Use the live collection for both the questions and the alternatives.
 * Small or empty parks can borrow animals from the Patagonia set. This
 * game never uses the simulation's random stream or advances its clock. */
export function rangerRound(residents: SpeciesId[], random=Math.random) {
  const local = [...new Set(residents)];
  const extra = PATAGONIA_ANIMALS.filter(id => !local.includes(id));
  const pool: SpeciesId[] = [...local, ...draw(extra, 3-local.length, random)];
  return draw(pool, 3, random).map(id => ({
    id, local: local.includes(id),
    choices: draw([id,...draw(pool.filter(q=>q!==id), 2, random)],3,random),
  }));
}

export function rangerClub(app: App, close: () => void) {
  const collection = app.sim().state.animals.filter(a => a.exhibit && !a.escaped).map(a=>a.species);
  const box = h('div',{class:'rc-game'});
  let rounds = rangerRound(collection), n = 0;
  const earned: boolean[] = [];
  function reset() {
    rounds=rangerRound(collection);n=0;earned.length=0;
    ask();
  }
  function finish() {
    const score=earned.filter(Boolean).length;
    const again=btn('Play again',reset,{kind:'main',icon:'play'});
    fill(box,h('div',{class:'rc-ribbon'},icon('star'),score+' of 3 correct'),
      h('h3',null,score===3?'You earned the junior ranger pin!':'Keep an eye out on your next walk'),
      h('div',{class:'rc-finals'},rounds.map(({id},i)=>h('div',{class:earned[i]?'rc-won':''},
        app.portrait('species',id),h('b',null,SPECIES[id].name),
        h('small',null, earned[i]?'Identified':'Try again')))),
      h('p',null,'Guest families earn their pin by spotting three different species before they visit the club.'),
      h('div',{class:'rc-actions'},btn('Back to the zoo',close),again));
    again.focus({preventScroll:true});
    if(score===3)app.sfx('award');
  }
  function ask() {
    const {id,local,choices}=rounds[n], animal=SPECIES[id];
    const subject=app.portrait('species',id);
    subject.setAttribute('aria-hidden','true');
    const stage=h('div',{class:'rc-stage hidden-species'},subject);
    const result=h('div',{class:'rc-fact',role:'status'});
    const advance=btn(n===2?'See results':'Next animal',()=>{ if(++n===3)finish();else ask(); },{kind:'main',icon:'play'});
    advance.hidden=true;
    const buttons=choices.map(choice=>btn(SPECIES[choice].name,()=>{
      if(n<earned.length)return;
      const right=choice===id;
      earned.push(right);
      for(const [i,b] of buttons.entries()){
        b.disabled=true;
        if(choices[i]===id){b.classList.add('rc-right');b.prepend(icon('check'));}
        else if(choice===choices[i])b.classList.add('rc-missed');
      }
      stage.classList.remove('hidden-species');
      fill(result,h('b',null,(right?'Correct! ':'Answer · ')+animal.name), h('p',null,animal.fact));
      app.sfx(right?'good':'click');
      advance.hidden=false;
      advance.focus();
    }));
    fill(box,h('div',{class:'rc-progress'},h('b',null,'Animal '+(n+1)+' of 3'),
      h('span',null,local?'In your zoo':'Patagonia guest star'),
      h('b',null,icon('star'),String(earned.filter(Boolean).length))),
      stage,h('h3',null,'Whose silhouette is this?'),
      h('p',{class:'rc-hint'},h('b',null,'Range · '),animal.range),
      h('div',{class:'rc-answers'},buttons),
      result,h('div',{class:'rc-actions'},advance));
    if(n || box.isConnected)buttons[0].focus({preventScroll:true});
  }
  ask();
  return box;
}
