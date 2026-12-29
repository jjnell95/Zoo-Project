import type { App } from './app.ts';
import { h } from './dom.ts';
import { cableArt } from './menu-art.ts';

// Small landscape illustrations behind the same animals and buildings
// used in the park. Buttons have live text below their painted part.
const clouds=`<g fill="#fffbe5">
  <path d="M1 17q4-6 13-4 4-11 14-5 6-1 9 5l7 4Z"/>
  <path d="M70 23q4-6 8-5 4-9 12-4 8 0 13 7Z"/></g>`;
const acacia=`<path d="m13 49 3-3 1-13-9-9 11 6 6-5-5 9 1 12 3 3Z" fill="#7b3f1e"/>
  <path d="M-2 24Q0 19 7 20 8 16 14 17 18 12 26 18 34 16 42 23 31 27 19 24 9 32-4 26" fill="#566f27"/>
  <path d="M0 24Q1 19 7 20 8 16 14 17 18 12 26 18 34 16 40 22l-17-2-5 3Z" fill="#a9bd3e"/>`;
const meadow=`<path d="M0 43Q20 40 44 45T110 43V67H0" fill="#b0d245"/>
  <path d="M0 49q59 5 99-4v17H0" fill="#87b336"/>
  <path d="M0 61V40q4-4 10 3 7 0 9 6l10 11M100 61V32q-9-3-13 6t-10 6l-7 15" fill="#328449"/>`;
const flowers=`<path d="M-1 60V46q7-2 8 3 7-2 10 5 7-4 13 6M66 60q0-6 10-5 6-9 10-4 5-8 10-6v15" fill="#12643d"/>
  <g fill="#ffe667"><circle cx="16" cy="54" r="2.8"/><circle cx="84" cy="52" r="3"/><circle cx="78" cy="57" r="1.5"/></g>
  <g fill="#ff7052"><circle cx="10" cy="54" r="2"/><circle cx="90" cy="48" r="2.6"/><circle cx="22" cy="57" r="2"/></g>`;
const backgrounds={
  habitat:`<circle cx="24" cy="13" r="10" fill="#fff6ad"/>
    <path d="m0 39 27-9 9-6h8l8 9 17-4 12-7 6 2 9 10v26H0Z" fill="#d7914e"/>
    <path d="M0 36q22 4 33 0t25 1q16 2 42-7v31H0" fill="#dec555"/>${acacia}
    <path d="M0 53q21-7 31-4-7 1-9 3 55 3 74-6v16H0" fill="#b88b35"/>
    <path fill="#627328" d="M0 59 2 42l3 11 4-13 2 13 10-4-4 6 13 4Zm96 0L93 40l-6 15-3-9-3 10-14 3Z"/>`,
  path:`${meadow}${acacia}
    <path d="M56 34c-30 9 9 10-11 12S21 52 17 61h60C90 43 43 44 56 34Z" fill="#9f5b30"/>
    <path d="M56 34c-25 9 12 9-8 13S25 52 22 61h50C84 44 44 44 56 34Z" fill="#ffe0a1"/>
    <path d="M29 55q15-5 45 2M50 47l22 4M51 49l6 3m-13 2-2 6m14-19h4" stroke="#c28b45" fill="none" stroke-width="1.7"/>${flowers}`,
  workshop:`${meadow}<path d="M40 47 33 59h34L54 46" fill="#eda957"/>
    <path d="M-2 5Q46 27 100 5" stroke="#62431f" fill="none" stroke-width="1.5"/>
    <path d="m5 8 10 3-7 7Zm73 3 10-2-3 10Z" fill="#f56545"/>
    <path d="m17 11 8 2-5 7Zm50 2 9-1-3 8Z" fill="#ffca44"/>${flowers}`,
  office:`<circle cx="71" cy="13" r="11" fill="#fff7b8"/>
    <path fill="#4d9168" d="M0 39 22 16 43 39 61 28 73 36 93 16 96 15 96 52 0 50Z"/>
    ${meadow}<path fill="#ffda91" d="M37 45L20 59H84L57 45Z"/>${flowers}`,
  plaza:`${meadow}<ellipse cx="49" cy="54" rx="41" ry="9" fill="#f3bc74"/>${flowers}`,
};
export function toolArt(app:App,kind:keyof typeof backgrounds|'transit'){
  const art=h('span',{class:'bd-art bd-'+kind,'aria-hidden':'true'});
  const prop=(id:string,cls:string)=>app.portrait('prop',id,cls);
  if(kind==='transit'){art.append(cableArt('route'));return art;}
  const layer=h('span',{class:'bd-sky'});
  layer.innerHTML=`<svg viewBox="0 0 96 59" preserveAspectRatio="xMidYMid slice">${clouds}${backgrounds[kind]}</svg>`;
  art.append(layer);
  if(kind==='habitat')art.append(app.portrait('species','giraffe','bd-tall'),app.portrait('species','zebra','bd-near'));
  else if(kind==='path')art.append(prop('oak','bd-right'),prop('azalea','bd-near-left'));
  else{
    art.append(prop('royal_palm','bd-left'),prop('oak','bd-right'),
      app.portrait('building',kind==='workshop'?'gift_shop':kind==='office'?'entrance':'fountain','bd-middle'),prop('azalea','bd-near-left'));
  }
  return art;
}
