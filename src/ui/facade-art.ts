import type { Facade } from '../core/types.ts';
import { h } from './dom.ts';

/** A short elevation of each kit. Swapping a starting style changes
 * the roofline and material as well as the two paint swatches. */
const roofs:Record<Facade['roof'],string>={
  gable:'<path d="M1 21 22 6l21 15-3 2-18-12L4 23Z"/><path d="M10 20 22 12l12 8Z" fill="var(--trim)"/>',
  hip:'<path d="M2 21 11 9h22l9 12Z"/><path d="m13 10-4 10m22-10 4 10" stroke-opacity=".5" fill="none"/>',
  thatch:'<path d="M1 22 15 8h14l14 14-4-1-3 2-5-2-4 2-5-2-5 2-5-2-4 2-3-2Z"/><path d="m16 11-6 9m9-8-2 7m11-8 6 8" fill="none" stroke="#fff8bf" stroke-opacity=".8"/>',
  pagoda:'<path d="M1 15q8 4 21-6 13 10 21 6l-5 7H6Z"/><path d="M6 8q8 4 16-4 8 8 16 4l-4 6H10Z"/>',
  terrace:'<path d="M3 10h38v10H3Z"/><path d="M7 13h30v4H7Z" fill="var(--trim)"/><path d="M1 19h42v3H1Z"/>',
  vault:'<path d="M3 21C4 1 40 1 41 21Z"/><path d="M12 20C13 4 31 4 32 20M22 7v13" fill="none" stroke-opacity=".64"/>',
};
const tops:Record<Facade['top'],string>={
  clock:'<circle cx="22" cy="10" r="6" fill="#fff4d0"/><path d="M22 6v4l3 2" fill="none"/>',
  cupola:'<path d="M18 10V5h8v5ZM15 6l7-5 7 5Z" fill="var(--trim)"/>',
  paw:'<path d="M20 16q-4-1-1-5 3-5 6 0 3 4-1 5Z" fill="#ffefb2"/><g fill="#433225" stroke="none"><circle cx="18" cy="8" r="1.5"/><circle cx="22" cy="6" r="1.5"/><circle cx="26" cy="8" r="1.5"/></g>',
  flags:'<path d="M20 10V1l11 3-11 3Z" fill="var(--trim)"/>',
  chimney:'<path d="M28 10V3h7v12M27 3h9v3h-9Z" fill="#b56544"/>',
  bare:'',
};
const colors:Record<Facade['walls'],string>={
  cedar:'#9f5f3b',boards:'#f3d89f',brick:'#c3714e',stucco:'#ffdf9f',stone:'#c5b797',logs:'#a96c46',bamboo:'#e4c576',
};
export function facadeArt(f:Facade,roof:string,trim:string){
  const out=h('i',{'aria-hidden':true});
  out.style.setProperty('--roof',roof);out.style.setProperty('--trim',trim);
  const porch=f.shade==='bare'?'':f.shade==='vine'?
    '<path d="M4 21q4-4 9 1 4-2 8 0 6-4 11-1 6-2 9 2-12 4-21 1-12 5-16-3Z" fill="#5a953e"/>':
    '<path d="M5 20h34l3 5H2Z" fill="var(--trim)"/>'+
    (f.shade==='stripes'?'<path d="M8 21v3m7-3v3m7-3v3m7-3v3m7-3v3" stroke-width="4" stroke="var(--roof)"/>':'');
  out.innerHTML=`<svg viewBox="0 0 44 40" fill="var(--roof)" stroke="#44331e" stroke-width="1.45" stroke-linejoin="round">
    <path d="M6 37V20h32v17Z" fill="${colors[f.walls]}"/>
    <path d="M9 34v-7h6v7Zm20 0v-7h6v7Z" fill="#a4dfde"/>
    <path d="M18 37v-9q4-5 8 0v9Z" fill="#583722"/>
    <path d="M4 37h36" stroke-width="2.7" stroke-linecap="round"/>
    ${roofs[f.roof]}${porch}${tops[f.top]}
    ${f.flowers?'<path d="M6 34h10m12 0h10" stroke-width="3.5" stroke="#4e9140"/><path d="M9 33h3m18 0h4" stroke="#ee6348" stroke-width="3"/>':''}
  </svg>`;
  return out;
}
