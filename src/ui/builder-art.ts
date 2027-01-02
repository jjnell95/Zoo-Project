// Painted miniatures for the land brushes. The same turf block and light
// direction make the difference between say, the beach and sea easy to see.
import type { EdgingId } from '../core/types.ts';
import type { DrawMode } from './survey-map.ts';
import { h } from './dom.ts';

function art(drawing:string) {
  const box=h('span',{class:'zd-art','aria-hidden':'true'});
  // All of these paths are fixed artwork. Player text lives outside the SVG.
  box.innerHTML=`<svg viewBox="0 0 80 56" fill="none" stroke="#243a2b" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${drawing}</svg>`;
  return box;
}
const tile=(top='#a5d95a',side='#bb7036',shade='#854129')=>`
  <path d="M5 27l35 16 35-16v10L40 53 5 37Z" fill="${side}"/>
  <path d="M40 43l35-16v10L40 53Z" fill="${shade}"/>
  <path d="M6 27l34 15 34-15v4L40 47 6 32Z" fill="#172a22" opacity=".32" stroke="none"/>
  <path d="m5 27 35-16 35 16-35 16Z" fill="${top}"/>
  <path d="m10 27 30-13 29 13" stroke="#fff7bb" opacity=".68" stroke-width="2.6"/>
`;
const tuft=`<path d="m17 27 2 3-1-6 3 4 4-3-3 5M47 34l-2-6 5 4 3-4-2 6" fill="#4c932f" stroke="#327037" stroke-width="1.4"/>`;
const pine=(x:number,y:number,s:number)=>`<g transform="translate(${x} ${y}) scale(${s})">
  <ellipse cx="4" cy="31" rx="11" ry="3" stroke="none" fill="#304723" opacity=".38"/>
  <path d="M-2 21h4v11h-4z" fill="#995720"/>
  <path d="m0 0 8 14H5l6 10q-11 4-22 0l6-10h-3Z" fill="#18825e"/>
  <path d="m0 3-5.4 10 3-.5-5.4 10L-2 20Z" fill="#92d547" stroke="none"/>
  </g>`;
const curl=`<path d="M10 28c6 1 9-4 17-1s9-3 14-1 7-1 10-1 12 4 17 0M28 34l9-1 6 1 11-2" stroke="#e8ffff" stroke-width="2.6"/>`;
const drawings:Partial<Record<DrawMode,string>>={
  land:tile()+tuft+`<path d="m33 25 2-7 4 7m16 0 3-3" stroke="#679831" stroke-width="2.6"/>
    <path d="M25 6v11m-5-6h10M52 3l-1 14m-6-6 13-2" stroke="#ffb80b" stroke-width="3"/>
    <path d="m9 27 31 14 11-5" stroke="#e0fa79" stroke-width="2"/>`,
  forest:tile()+pine(28,2,.87)+pine(54,1,.91)+pine(41,8,.99),
  summit:tile()+`<path fill="#728298" d="M8 29l17-19 7 8 10-16 25 25-28 12z"/>
    <path fill="#bdcdd2" stroke="none" d="M42 3L31 23l-17 7 25 8 2-13 7 3z"/>
    <path fill="#fffafa" d="M34 15l8-13 14 15-9-4-4 5-4-6z"/>`+pine(18,16,.49),
  foothills:tile()+`<path d="M9 27q19-32 35-8 11-16 23 8L39 40z" fill="#4c8e63"/>
    <path d="M19 31q20-23 36 1L38 39z" fill="#a7c253"/>`+pine(44,11,.62),
  mesa:tile()+`<path fill="#bf5732" d="M13 28l12-18 24-3 14 21-23 11z"/>
    <path fill="#ec9751" d="M26 11l9 7-2 11-14 1-4-4z"/>
    <path fill="#ffd57d" d="M25 10l19-5 11 6-20 7Z"/>`,
  rise:tile()+`<path d="M13 28C26 27 25 10 40 6c15 7 15 14 26 21L39 39Z" fill="#92ba39"/>
    <path d="M39 8c15 6 14 16 24 19L40 37l8-9-12-7Z" fill="#467f36" stroke="none"/>
    <path d="M25 21Q40 2 43 9l8 8-9-2-5 4-2-4Z" stroke="none" fill="#fff7dc"/>`+tuft,
  fresh:tile()+`<path d="M18 27c0-5 14-3 15-8 1-4 15-3 20 4 2 4 12 3 9 8-4 6-12 1-22 5s-22-5-22-9Z" fill="#25b6c5" stroke="#297377"/>
    <path d="M22 26q8-2 13-5t11 0M39 30l10-2m3-1h3" stroke="white" stroke-width="2.5"/>
    <path d="M20 21v-7m3 9 2-8m1 9 4-2" stroke="#367238" stroke-width="2"/>
    <path d="M19 15V9m7 8 2-5" stroke="#9a5629" stroke-width="3"/>`,
  salt:tile('#33b7dd','#2897c3','#1766a1')+`<path d="M10 25C35 23 31-1 54 6 66 9 62 18 57 19 48 13 48 22 57 26l-23 9Z" fill="#2187cf"/>
    <path d="M14 23C31 20 32 2 50 4q16 2 11 13c-5 8-6-6-12-2-9-5-14 10-35 8Z" fill="#edffff" stroke="#367090"/>
    <path d="M28 24q11 1 17-7" stroke="#6debec" stroke-width="2.5"/>`+curl,
  sand:tile('#ffdf8b','#de9048','#aa5e32')+`<path d="M7 27 31 16q-10 8 3 13c9 4 24 1 24 5l-18 8Z" stroke="none" fill="#37b6cf"/>
    <path d="M27 21q-6 7 10 10l16 3" stroke="#fff" stroke-width="2.4"/>
    <path d="M50 27q9-9 3-16l-4 1q4 7-4 14Z" fill="#bd6e31"/>
    <path d="M50 12C43 7 37 8 33 16q8-4 15-3-8 1-9 10 5-7 13-9 9-1 15 5-1-10-12-9 1-6 9-7-12-2-13 5-4-7-12-4Z" fill="#64b438"/>`,
  path:tile()+`<path d="m18 33 35-16 13 6-34 16Z" fill="#ffca79"/>
    <path d="m25 30 14 6m-6-9 13 6m-6-10 14 7m-6-10 13 7M25 36l34-16" stroke="#bd6c45"/>
    <path d="m23 29 31-14" stroke="#fff4ba" stroke-width="2.3"/>`,
  erase:tile()+`<path d="M29 35 15 20l14-15v8c26-10 42 10 31 25-5 7-15 8-23 4 22-2 17-25-8-16Z" fill="#fff1b6"/>
    <path d="M29 30v-6q17-7 23 3M56 38q9-12-1-19" stroke="#f6b838" stroke-width="3"/>`,
  pan:`<path d="M9 22 30 9l19 7L69 6v31L49 49l-20-8-20 9Z" fill="#fed678"/>
    <path d="M10 38 28 19l20 17 21-22M29 12v27m20-22v29" stroke="#c18349"/>
    <path d="M33 50c-8-4-11-14-13-20-1-5 5-6 7-2l3 4-1-19c0-5 7-5 7 0v10-16c0-5 8-5 8 0v15-11c0-6 8-5 8 0v13-6c0-5 7-5 7 1v9q0 11-7 17v6l-19 2Z" fill="#fff8d3" stroke-width="2.4"/>
    <path d="M25 30q4 13 11 15l13-1" stroke="#e7b750" stroke-width="3"/>`,
};
export function brushArt(key:DrawMode){ return art(drawings[key]??tile()); }

const posts=`<path d="M13 23q23 17 52-11" stroke-width="2.4"/>
  <path d="M11 15h6v26l-6 1Zm51-8h6v23l-6 1Z" fill="#bd7337"/>`;
const border:Record<EdgingId|'none',string>={
  none:`<path d="m7 34 55-22 11 11-54 21Z" fill="#e8be81"/><path d="m14 35 51-20" stroke="#fff4ba" stroke-width="2.4"/>`,
  timber:`<path d="M16 45Q1 44 9 29L58 9q15-4 12 14Z" fill="#ad6732"/>
  <path d="M15 31 63 12M29 32l31-12" stroke="#fac377" stroke-width="3"/>
  <ellipse cx="15" cy="37" rx="7" ry="9" fill="#ffcd8b"/><circle cx="15" cy="37" r="3" stroke="#a05831"/>`,
  stone:[0,1,2].map(i=>`<g transform="translate(${19*i} ${-8*i})"><path d="m30 25-15-5-10 8v11l11 7 14-7Z" fill="#a59f90"/><path d="m5 29 14-8 11 4-14 9Z" fill="#ffefd5"/><path d="m16 34v12"/></g>`).join(''),
  lacquer:`<path d="M12 26 63 8v6L12 32Zm0 12 51-18v4L12 42Z" fill="#cf3c20"/>
  <path d="m17 28 41-14m-41 23 41-14" stroke="#ffb277" stroke-width="1.5"/>
  <path d="M9 21h8v27H9zm49-17h8v27h-8Z" fill="#b02e1d"/>
  <path d="m7 21 6-6 6 6v5H7ZM56 5l6-5 6 5v5H56Z" fill="#ffc548"/>`,
  rope:posts,
  flags:posts+`<path d="m17 25 11 3-7 10Z" fill="#e03235"/><path d="m32 27 12-2-3 11Z" fill="#f4ba24"/><path d="m47 24 11-7v13Z" fill="#14869c"/>`,
  lanterns:[0,1].map(i=>`<g transform="translate(${34*i} ${-10*i})"><path d="M18 33h5v13h-5Z" fill="#a4602a"/><path d="M10 20h21l-3 14H13Z" fill="#ffde55"/><path d="M8 20 20 12l13 8Z" fill="#156954"/><path d="M21 21v11"/></g>`).join(''),
  hedge:`<path d="M9 30 54 8l15 6v14L22 49 9 43Z" fill="#317344"/><path d="m8 27 47-20 15 6-48 23Z" fill="#9ccb49"/><path d="M22 36v13"/>`,
  flowers:`<path d="m9 33 47-21 15 11-49 22Z" fill="#548339"/>`+Array.from({length:7},(_,i)=>`<circle cx="${14+i*8}" cy="${(i%2?43:31)-i*4}" r="6.8" fill="${['#f66e51','#ffa927','#ffebbc'][i%3]}"/>`).join(''),
};
export function edgeArt(id:EdgingId|'none'){return art(border[id]);}
