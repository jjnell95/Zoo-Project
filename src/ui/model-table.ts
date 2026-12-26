import type { ModelLight } from '../core/types.ts';
import { h } from './dom.ts';
import { icon } from './icons.ts';
import { iconBtn } from './parts.ts';

const TIMES=[
  ['day','clear','Daylight preview'],
  ['golden','light','Golden hour preview'],
  ['evening','moon','Evening preview'],
] as const;

/** A single local turntable for all three editors. Camera and lighting
 * changes never modify a design, the save slot, or the park clock. */
export function modelTable(image:HTMLImageElement,controls:HTMLElement,picture:(light:ModelLight,large:boolean)=>string){
  let light:ModelLight='day',large=false,frame=0;
  const draw=()=>{
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if(!image.isConnected)return;
      const next=picture(light,large);
      if(next)image.src=next;
      else image.removeAttribute('src');
    });
  };
  const clear=()=>{
    cancelAnimationFrame(frame);frame=0;image.removeAttribute('src');
  };
  const change=(v:ModelLight)=>{
    light=v;
    el.dataset.light=v;
    times.forEach((t,i)=>t.setAttribute('aria-pressed',String(v===TIMES[i][0])));
    draw();
  };
  const expand=()=>{
    large=!large;
    el.classList.toggle('kit-large',large);
    const label=large?'Return to editor':'Enlarge preview';
    zoom.setAttribute('aria-label',label);zoom.title=label;
    zoom.replaceChildren(icon(large?'shrink':'expand'));
    zoom.focus({preventScroll:true});
    el.scrollIntoView({block:'nearest'});
    draw();
  };
  const zoom=iconBtn('expand','Enlarge preview',expand,'kit-zoom');
  const times=TIMES.map(([v,pic,title])=>{
    const button=iconBtn(pic,title,()=>change(v));
    button.setAttribute('aria-pressed',String(v==='day'));
    return button;
  });
  const lightBar=h('div',{class:'kit-light',role:'group','aria-label':'Preview lighting'},times);
  const sky=h('div',{class:'kit-hills','aria-hidden':true});
  sky.innerHTML=`<svg viewBox="0 0 500 360" preserveAspectRatio="none">
    <g class="kit-clouds" fill="#ffffec">
      <path d="M-9 102q8-13 16-10 17-33 43-9 18-4 30 11L96 104Z"/>
      <path d="M325 63q12-13 27-8 17-24 39-6 15-4 26 9 13-2 18 6Z"/>
      <path d="M447 99q5-8 16-6 9-20 31-10 13-6 24 4v12Z"/>
    </g>
    <g class="kit-birds" fill="none" stroke="#346258" stroke-width="2.6" stroke-linecap="round">
      <path d="M82 63q7-1 10 5 2-6 9-7m4 21q4 0 6 3 2-4 6-4M386 92q6 0 9 4 3-6 10-6"/>
    </g>
    <g fill="var(--mountains)">
      <path d="m-6 185 34-41 10-2 18 14 33-28 26 20 6 2 36 32 67 14 80-33 19 5 49-33 17 3 28 24 23-19 26 10 20-31 19 17v80H-6Z"/>
      <path opacity=".68" d="M-5 164q77 13 95 26t91 10q155-7 160 3 150-45 170-22v58H-5Z"/>
    </g>
    <path fill="var(--valley)" d="M-10 177Q109 189 164 216T302 205q103-17 211-67v236H-10Z"/>
    <path fill="var(--valley)" d="M-9 253q92-41 198-10t317-53v171H-9Z"/>
    <path fill="var(--grove)" d="M-8 372V179q11-6 22 11 12 2 11 15 17-1 24 18 9-4 22 4 4 16 22 17 36 6 58 33 170 46 210 2 26-22 55-29 3-19 29-22 5-9 18-10 4-20 19-21 9-26 30-21v198Z"/>
    <path fill="var(--grove)" d="M-5 352v-91q31-3 78 14 79 33 117 41 121-9 197-21 119-58 120-35v103H-5Z"/>
  </svg>`;
  const el=h('div',{class:'kit-board','data-light':'day'},sky,image,lightBar,zoom,controls);
  el.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&large){e.preventDefault();e.stopPropagation();expand();}
  });
  return {el,draw,clear,light:()=>light};
}
