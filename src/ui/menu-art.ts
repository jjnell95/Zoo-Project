// Small enamel illustrations on the entrance boards. All artwork lives
// in the single-file game. The lettered part of each board is native text.
import { h } from './dom.ts';
import type { IconId } from './icons.ts';

const pictures: Partial<Record<IconId,string>> = {
  paw:`<g fill="#ffb63b">
    <ellipse cx="7" cy="16" rx="4.4" ry="6.2" transform="rotate(-28 7 16)"/>
    <ellipse cx="15" cy="9" rx="4.2" ry="6.4" transform="rotate(-11 15 9)"/>
    <ellipse cx="25" cy="9" rx="4.2" ry="6.4" transform="rotate(11 25 9)"/>
    <ellipse cx="33" cy="16" rx="4.4" ry="6.2" transform="rotate(28 33 16)"/>
    <path d="M8 28Q20 8 32 28c4 7-1 10-6 8q-6-3-12 0c-5 2-10-1-6-8Z"/>
    <path d="M15 26q3-6 7-5" fill="none" stroke="#fff5a3"/>
  </g>`,
  ground:`<circle fill="#ffbf31" cx="27" cy="11" r="8"/><path d="m2 31 13-25 11 16 5-7 8 16Z" fill="#76bc55"/><path d="M15 6 9 18l6-3 6 1Z" fill="#fff6da"/><path d="m15 16 4 15H3" fill="#267657"/><path d="M4 35h31" stroke="#8c612c" stroke-width="3"/>`,
  train:`<path d="M10 28 4 37m25-9 7 9M8 33h23" stroke-width="3"/><rect x="5" y="3" width="30" height="27" rx="8" fill="#ef7750"/><rect x="8" y="7" width="24" height="11" rx="3" fill="#bdf5ff"/><path d="M20 7v11M17 25h6"/><circle cx="11" cy="24" r="3" fill="#fff485"/><circle cx="29" cy="24" r="3" fill="#fff485"/>`,
  gate:`<path d="M7 36V14h26v22h-7V19H14v17Z" fill="#ffca72"/><path d="M19 3 3 13v4h34v-4Z" fill="#d9703d"/><circle cx="20" cy="13" r="5" fill="#ffe978"/><path d="M4 36h12M23 36h13" stroke-width="3"/>`,
  brush:`<path d="M9 29l7-12L31 3c3-2 7 2 5 5L22 23z" fill="#fca445"/><path d="M8 29l8-12 6 6-11 9" fill="#c5e2e4"/><path d="M3 35c7-1 2-11 11-9l3 3c1 8-10 8-14 6Z" fill="#128578"/><path d="m21 15 9-9" stroke="#fff9bb"/>`,
  leaf:`<path d="M19 36c-4-14 6-22 17-21 0 12-4 19-17 21Z" fill="#65b455"/><path d="M17 31C4 30 2 19 5 5c17 4 22 14 12 26Z" fill="#82cc52"/><path d="M22 35 31 22M19 36 9 13" stroke="#1c663d"/><path d="M8 9q10 2 11 10" stroke="#d6f981"/>`,
  play:`<path d="M5 16v20h29V16L20 6Z" fill="#f4cb78"/><path d="M2 18 19 3 37 17l-4 4L19 10 6 21Z" fill="#f27a44"/><path d="M12 35v-8c0-10 15-10 15 0v8" fill="#135653"/><path d="M20 10v-8h11L27 5l4 3H20" fill="#ffcd3e"/><path d="M5 21h4v14H5zM30 21h4v14h-4z" fill="#ffecad"/>`,
  map:`<path d="M2 8 13 4 26 9 37 5v26l-11 4-13-5-11 4Z" fill="#fce2a4"/><path d="M13 5v24l13 5V10" fill="#edbc71" stroke="#af753b"/><path d="M4 26C12 29 17 18 23 25s8-6 12-5" stroke="#378696" stroke-width="3"/><path d="m6 16 5 3m-5 0 5-4" stroke="#cb4a30"/><path d="M26 22c-2-4-7-7-7-12a7 7 0 0 1 14 0c0 5-5 9-7 12Z" fill="#ee6242"/><circle cx="26" cy="10" r="3" fill="#fff7c8"/>`,
  flag:`<path d="M8 33V5c9 6 15-5 26 1l-5 8 5 9c-11-5-16 4-26 0Z" fill="#f56c42"/><path d="M20 9 22 13l4 .5-3.2 3 .9 4-3.7-2-4 2 .9-4-2.9-3 4-.5Z" fill="#ffec80" stroke="none"/><path d="M7 4v32" stroke="#f9d28c" stroke-width="3.5"/><circle cx="7" cy="4" r="2.7" fill="#ffe56b"/><path d="M2 37h15l-3-4H6z" fill="#77b64a"/>`,
  ask:`<path d="M2 7c6-3 11-3 17 1q10-6 18-1v25q-9-3-18 2-9-5-17-2Z" fill="#ecd28b"/><path d="M3 7q9-4 16 1v22q-8-5-16-2Z" fill="#fff6cd"/><path d="M19 8q10-6 17-1v21q-7-3-17 2Z" fill="#ffe6ab"/><path d="M7 12q4-1 8 1M7 17q4-1 8 1M7 22q4-1 8 1" stroke="#ae6e3c"/><path d="M23 13c1-5 9-5 9-.5 0 3-4.5 3-4.5 7M27.5 23h.1" stroke="#167466" stroke-width="3.3"/>`,
  into:`<path d="M3 31V7h12l4 4h16v20Z" fill="#d0872d"/><path d="m7 8 22-5 3 18-22 4Z" fill="#e3efea"/><path d="M5 34 2 16h35l-3 18Z" fill="#ffc555"/><path d="M19 5v17m-6-5 6 6 7-6" stroke="#103f42" stroke-width="7"/><path d="M19 5v17m-6-5 6 6 7-6" stroke="#effcf8" stroke-width="3.8"/><path d="M12 29h14" stroke="#b45e2c"/>`,
  book:`<g transform="rotate(9 20 20)"><rect x="5" y="3" width="26" height="33" rx="3" fill="#96cee0"/><path d="M10 4v30M6 10h5M6 17h5M6 24h5" stroke="#145966"/><path d="M14 9h13M14 15h5M14 21h11M14 27h6M17 9v18M23 9v17" stroke="#e8f9fc" stroke-width="1.5"/></g><path d="M16 34l2-8L32 8l6 5-15 19Z" fill="#ffcf54"/><path d="m17 33 1-7 5 6z" fill="#ffedcd"/><path d="m29 11 3-4q2-2 5 1 3 2 1 5l-3 3Z" fill="#f17964"/>`,
  sliders:`<path d="M5 8h29M5 20h29M5 32h29" stroke="#143832" stroke-width="6"/><path d="M5 8h29M5 20h29M5 32h29" stroke="#efc076" stroke-width="3.3"/><circle cx="12" cy="8" r="5" fill="#ffdb6d"/><circle cx="27" cy="20" r="5" fill="#99d9dd"/><circle cx="16" cy="32" r="5" fill="#ffdb6d"/>`,
};

export function menuEmblem(id: IconId) {
  const badge=h('span',{class:'menu-emblem','aria-hidden':true});
  badge.innerHTML=`<svg viewBox="0 0 40 40" fill="none" stroke="#182e26" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">${pictures[id]??''}</svg>`;
  return badge;
}

export function cableArt(scene:'route'){
  const box=h('span',{class:'menu-land','aria-hidden':true});
  const leaf=(x:number,y:number,scale:number)=>`<g transform="translate(${x} ${y}) scale(${scale})">
    <path fill="#79502b" d="M-1 1Q-3-15 7-36L9-35Q1-14 3 1Z"/><path fill="#e6a443" d="M-1-1Q0-25 7-33L1-10Z"/>
    <g transform="translate(8 -33)"><path d="M0 0Q-17-13-26 8L-16 4l-1-4 4 3ZM1-1Q-2-23-19-14l8 4 2-2v4ZM1 2Q-10-2-11 18l6-5 1-6 1 3Z" fill="#186844"/>
    <path d="M0 0Q11-20 25-8l-7-1 1-3-4 5ZM0 0Q14-6 19 13L7 6V2L5 6z" fill="#42953b"/>
    <path d="M-26 8Q-18-10 0 0-17-6-26 8M0 0Q11-20 25-8 13-15 0 0M0 0Q13-8 19 13 12 0 0 0" fill="#a1c633"/></g>
  </g>`;
  const car=(x:number,y:number,k:number,style:string)=>`<g transform="translate(${x} ${y}) scale(${k})">
    <g class="${style}"><path d="M0-1h-7m5 1V5h2v10" stroke="#253841" stroke-width="2.9" stroke-linecap="round" fill="none"/>
    <path d="M-15 16q6-5 16-5 8-1 15 4l1 18q0 5-14 6t-18-5Z" fill="#b6311c" stroke="#593625" stroke-width="1.2"/>
    <path d="M-15 16Q-11 12 3 13L4 39Q-8 40-15 35Z" fill="#f05023"/>
    <path d="M-16 18q13-4 33-2l-1 4q-17-2-32 2Z" fill="#ffd56c"/>
    <path d="m-14 21 7-1v10l-7 1Zm9-1 8-1v10l-8 .5Zm10-1h6v10H5Zm7 0 4 1v10l-4-1Z" fill="#193d4b"/>
    <path d="m-14 21 7-1v2l-7 7Zm9-1 8-1-8 8Zm10-1h5l-5 4Z" fill="#87ced4"/>
    <path d="M-14 32Q2 29 16 31M-11 16Q-5 14 3 14" fill="none" stroke="#fff6a2" stroke-width="1.3"/>
    <circle cx="-5" cy="35" r="1.65" fill="#ffe491"/></g></g>`;
  box.innerHTML=`<svg viewBox="0 0 190 86" preserveAspectRatio="xMaxYMid slice">
    <defs><linearGradient id="zoo-sky-${scene}" x2="0" y2="1"><stop stop-color="#66c4e1"/><stop offset=".72" stop-color="#fff4b8"/></linearGradient></defs>
    <path fill="url(#zoo-sky-${scene})" d="M0 0h190v86H0z"/>
    <circle fill="#fff2b5" cx="105" cy="32" r="21"/><circle fill="#fffcd9" cx="105" cy="32" r="17"/>
    <path fill="#fffced" d="M38 20q3-6 13-5 9-13 19-3 7-1 9 5l13 3ZM116 32q5-5 10-5 6-9 14-1 8-1 12 6Z"/>
    <path fill="#6eb094" d="M18 63 72 29l19 10 8-4 12 9 35-19 29 20 15-8v43H18Z"/>
    <path fill="#3c8763" d="M36 61 75 39l12 3 29 14 19-11 17-6 19-11 24 2v51H40Z"/>
    <path fill="#98d6b5" d="m100 49 9 4-6 12H91z"/>
    <path d="M13 71q18-21 37-17 13-17 31-4 7 0 11 11l21 1q8-16 27-11 13-16 54-7v45H0Z" fill="#469237"/>
    <path d="M45 75q11-22 44-12l37-3q14-4 40 17H32Z" fill="#bcdb43"/>
    <path d="M27 86q13-17 55-20l42-5-18 5 40 5 6 15" fill="#38abb2"/>
    <path d="m42 80 42-4-9 3m34-9 21 2-17 .6m-37-3 26-3" stroke="#bcf7df" stroke-width="1.9" fill="none"/>
    <path d="M190-14Q91 43 5 36" fill="none" stroke="#2b382b" stroke-width="2.5"/>
    ${car(60,32,.63,'menu-far')}${car(123,15,1.2,'menu-near')}
    <path fill="#135435" d="M11 86q35-34 62-15 0-10 21 5t28 0q1-14 19-8 2-14 19-11 11-18 37-29v58Z"/>
    ${leaf(164,72,1.48)}${leaf(151,78,.8)}${leaf(48,83,.77)}
    <path d="M97 86q6-23 34-12 15-16 26-5 11-19 35-20v39" fill="#237e45"/>
    <path d="M120 86q-6-13-17-17 21-1 32 15-1-13 6-20 7 3 3 18 13-16 25-9l-14 11h41v5Z" fill="#91bc31"/>
    <path d="M126 86Q112 75 101 78l8 9m39-1q-1-11-10-14 2 8 7 14M162 86q1-13 13-19l-4 13q8-15 20-16v27Z" fill="#12552d"/>
    <g fill="#ff6934"><circle cx="157" cy="78" r="4"/><circle cx="165" cy="71" r="3.4"/><circle cx="171" cy="81" r="3.4"/></g>
    <g fill="#ffe96f"><circle cx="157" cy="78" r="1.6"/><circle cx="165" cy="71" r="1.5"/><circle cx="171" cy="81" r="1.5"/></g>
  </svg>`;
  return box;
}

/** A cow and calf on the title's custom zoo button. The middle strip is
 * kept clear so both faces stay visible on a short landscape screen. */
export function familyArt(){
  const box=h('span',{class:'menu-land','aria-hidden':true});
  const cow=(x:number,y:number,scale:number,adult:boolean)=>`<g class="${adult?'title-cow':'title-calf'}" transform="translate(${x} ${y}) scale(${scale})">
    <g stroke="#603723" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.35">
      <path fill="#623622" d="M9 0L16 0 21 8 18 7 25 16 22 15 29 24 25 22 33 31 29 29 36 39 33 37 49 56 47 54 71 61 77 92H19Z"/>
      <path fill="${adult?'#ffc855':'#ffdd77'}" d="M-1 7 12-1Q21 15 36 44L47 56Q63 54 74 68L78 92H9Q17 77 12 51L5 24Z"/>
      <path fill="#fff2bb" stroke="none" d="M1 9Q8 14 12 32L17 51Q22 75 14 84L12 52Z"/>
      <g fill="${adult?'#ab4d20':'#c26327'}" stroke="none">
        <path d="M8 10 14 5 19 15 13 17 10 15ZM13 20 20 17 24 26 18 29 13 26ZM13 30 17 32 19 43 15 46ZM20 31 26 28 32 39 28 44 22 42Z"/>
        <path d="M16 50 21 45 28 48 30 57 21 63 18 60ZM31 46 34 42 44 56 34 58ZM21 66 31 60 40 67 37 78 26 80 22 75ZM37 60 50 58 54 65 46 76 41 74 43 66Z"/>
      </g>
      <g class="title-giraffe">
        <path fill="#f7b03b" d="M-10-5Q-17-14-25-11Q-22 0-11-1Z"/>
        <path fill="#893e20" stroke="none" d="M-12-3Q-17-9-22-9Q-19-3-12-3Z"/>
        <path fill="#c06a25" d="M-6-5-8-14H-5L-2-6M3-6 5-15H9L7-3"/>
        <g fill="#5a321e"><circle cx="-7" cy="-14" r="2.5"/><circle cx="7" cy="-15" r="2.7"/></g>
        <path fill="#ffcd5d" d="M14 3Q11-9-1-8Q-11-8-13 1L-21 10Q-26 17-19 21Q-14 24-8 21L0 14Q10 15 14 3Z"/>
        <path fill="#f28f32" stroke="none" d="M3-7 9-4 8 0 3 1 0-2ZM-7-5-3-7 0-3-5 0-8-1ZM9 5 14 3 11 9 7 11 5 8Z"/>
        <path d="M-16 7Q-10 6-5 13Q-3 18-11 21Q-23 25-24 16Q-24 12-16 7Z" fill="#ffe6a8"/>
        <path fill="#69391e" stroke="none" d="M-20 12q3-3 4 1l-2 2-3-1Z"/>
        <path fill="none" d="M-22 18q5 4 11-1"/>
        <path fill="#ffcf70" d="M10-2Q15-11 26-9Q25 0 17 2Q11 4 10-2Z"/>
        <path fill="#ad532b" stroke="none" d="M12 0Q16-6 23-7Q18-1 12 0Z"/>
        <g class="title-eye">
          <path fill="#fff8d7" d="M-10 5Q-6-3 2 2Q-2 10-10 5Z"/>
          <circle cx="-5" cy="3.7" r="3.65" fill="#281e18"/><circle cx="-6.3" cy="2.3" r="1.18" fill="white" stroke="none"/>
          <path d="m0 1 3-2M1 2l4-1"/>
        </g>
      </g>
    </g></g>`;
  box.innerHTML=`<svg viewBox="0 0 200 76" preserveAspectRatio="xMaxYMid slice">
    <defs><linearGradient x2="0" y2="1" id="acacia-day">
      <stop stop-color="#76cbeb"/><stop offset=".68" stop-color="#ffedb3"/><stop offset="1" stop-color="#fbb754"/>
    </linearGradient></defs>
    <rect width="200" height="76" fill="url(#acacia-day)"/>
    <circle cx="104" cy="34" r="25" fill="#ffeea4"/><circle cx="104" cy="34" r="19" fill="#ffffdb"/>
    <path fill="#fffde3" d="M13 31q6-7 19-6 9-12 18-2 11-1 14 4l19 4ZM96 21q5-4 10-4 8-8 13-3l7 4 11 3Z"/>
    <path fill="#78aaa1" d="M5 52 48 31 79 45 98 37 116 46 173 23 208 29V64H5Z"/>
    <path fill="#4b8766" d="M0 54Q30 32 86 51L124 45Q170 33 206 18V75H0Z"/>
    <path fill="#f2b746" d="M4 71Q45 37 130 57L200 47V79H0Z"/>
    <g fill="#234a2b">
      <path d="M68 64q7-17-12-30l16 9 11-9-9 13-2 18Z"/>
      <path d="M38 36q4-8 11-7 5-5 11-3 7-7 15-4l6 4q12-1 13 7l-23 2-2 3-14-2Z"/>
    </g>
    <path fill="#78a028" d="M40 34q4-7 11-7l9-3Q72 14 81 25q9-1 13 6l-20-1q-7 6-18 2Z"/>
    <path d="M3 75q37-11 84-9l63-9 56 12v12H3" fill="#95ad34"/>
    ${cow(145,23,1.04,true)}${cow(103,46,.72,false)}
    <path fill="#195934" d="M0 77q34-19 58-10 3-7 9-13l2 13 17-8-8 11q17-5 33 7ZM153 80q7-11 26-12-5-9-1-21 8 7 9 12 2-21 16-29v48Z"/>
    <path fill="#9bbf35" d="M41 75q21-9 30-4l-1-9 8 9 14-8-4 11 21 5ZM159 76l17-6-4-9 12 7q-3-11 0-13l5 9 7-13v11l8-6v23Z"/>
    <g fill="#ff7134" stroke="#ffe38e" stroke-width="1.2"><circle cx="177" cy="66" r="4"/><circle cx="189" cy="71" r="3"/><circle cx="194" cy="61" r="4.2"/></g>
  </svg>`;
  return box;
}
