import { h } from './dom.ts';

// The two small paintings use the same ink outlines and warm light as
// the illustrated map controls. Draw them at the player's pixel density.
const sun=(x:number,y:number,r:number)=>`
  <circle cx="${x}" cy="${y}" r="${r+9}" fill="#fff9ab" opacity=".32"/>
  <circle cx="${x}" cy="${y}" r="${r}" fill="#fff7bf"/>`;
const sea=`
<defs>
  <linearGradient id="sound-sky" x2="0" y2="1">
    <stop stop-color="#48b3dd"/><stop offset=".6" stop-color="#ffe491"/><stop offset="1" stop-color="#f89655"/>
  </linearGradient>
  <linearGradient id="sound-sea" x2=".3" y2="1">
    <stop stop-color="#22c9cd"/><stop offset=".34" stop-color="#047c9d"/><stop offset="1" stop-color="#0d3455"/>
  </linearGradient>
  <linearGradient id="sound-coat" x2=".2" y2="1">
    <stop stop-color="#428fa9"/><stop offset=".36" stop-color="#224868"/><stop offset="1" stop-color="#0a284a"/>
  </linearGradient>
</defs>
<path fill="url(#sound-sky)" d="M0 0h230v87H0z"/>
${sun(47,37,27)}
<path fill="#fffde6" opacity=".82" d="M0 20Q10 16 21 20Q30 18 36 22H0ZM44 35Q63 32 73 34Q78 29 93 35ZM163 22Q174 15 187 18Q201 2 219 16Q223 12 230 13V22Z"/>
<path fill="#60919a" d="M0 34L16 35 32 40 54 53 96 55 148 48 170 54 195 41 213 43 230 34V61H0Z"/>
<path fill="#266d76" d="M0 34L16 39 29 50 45 54V60H0ZM230 30L213 38 207 46 168 55 141 58H230Z"/>
<path fill="#194752" d="M0 31L10 37 13 46 23 49 26 58 0 60ZM230 26L222 31 217 44 201 49 196 58H230Z"/>
<path d="M0 56H230V105H0Z" fill="url(#sound-sea)"/>
<path d="M12 58H74M34 60H85M19 63H53M201 60H230M184 62H214" stroke="#fffbd6" fill="none" stroke-width="1.8"/>
<path fill="none" stroke="#27566a" stroke-linecap="round" stroke-width="2" d="M21 12q6-1 9 4 3-6 9-6M44 21q5-1 7 3 2-4 6-4M174 13q4-1 6 3 2-4 7-4"/>
<g fill="#baf8fa">
 <path d="M61 78Q68 66 85 68L75 60Q94 60 101 68Q121 54 155 63L181 54 171 65Q195 51 212 61L202 65Q220 65 230 76Z"/>
 <path d="M89 64q-15-12-28-9 15-10 28 9M181 53q5-19 23-17-15 5-23 17"/>
</g>
<g class="menu-whale" stroke-linejoin="round" stroke-linecap="round">
  <path d="M101 46Q77 56 62 51Q64 60 79 62L115 59Z" fill="#204461" stroke="#102844" stroke-width="2"/>
  <path d="M69 24Q65 15 79 13Q108 6 130 14Q155 20 169 46Q179 64 213 74L158 86Q117 80 94 65Q66 47 69 24Z" fill="url(#sound-coat)" stroke="#102844" stroke-width="2.6"/>
  <path d="M70 23C92 11 128 10 147 26L155 26Q134 7 94 11Q63 14 70 23" fill="#74cad7"/>
  <path d="M74 18L76 14 83 12 89 13 96 11 103 13 99 17 90 17 88 20 79 18 76 21Z" fill="#edd8a2" stroke="#534938" stroke-width="1.5"/>
  <path fill="#c7b98f" d="M75 15l2 3 6-3 4 2 4-4 6 2 3-4-8-2Z"/>
  <path fill="#f4e5b8" d="M116 14l-1-4 7-1 7 4-4 2ZM131 20l3-4 6 3-2 4ZM89 43l3-3 4 4-1 4-5-1Z"/>
  <path d="M70 28Q76 28 81 35Q98 53 118 53Q113 64 135 76Q100 71 83 53Q72 42 70 28Z" fill="#8bb4c1"/>
  <path d="M74 34Q94 51 108 53Q99 59 113 66Q81 55 74 34Z" fill="#e1efdc"/>
  <path d="M69 24C83 26 89 51 114 47" fill="none" stroke="#0c1e30" stroke-width="2.6"/>
  <path d="M104 43Q111 34 121 41" stroke="#7fb6c4" stroke-width="3" fill="none"/>
  <ellipse cx="115" cy="44" rx="5" ry="4.8" fill="#071729" stroke="#0d2739" stroke-width="1.7"/>
  <circle cx="113.8" cy="42.2" r="1.8" fill="white"/>
  <path d="M127 47Q145 48 168 36Q186 26 192 31Q181 32 177 45C165 61 140 67 131 59" fill="#255878" stroke="#0e2744" stroke-width="2.3"/>
  <path d="M133 49Q164 45 175 36Q159 55 133 49Z" fill="#68aaba"/>
  <path d="M119 56L125 65 121 64M146 71l10 4-9-1M90 23l7-2" fill="none" stroke="#5c90a6" stroke-width="1.6"/>
</g>
<path d="M7 77Q46 59 66 70L55 62Q75 63 91 73Q88 67 82 64Q106 66 114 76Q129 60 145 63L138 69Q151 64 171 73Q171 61 185 59L178 69Q199 61 226 73L230 107H0Z" fill="#079db2"/>
<path fill="#e5ffff" d="M41 67Q50 60 70 72L63 65Q82 67 89 75Q61 67 55 72ZM105 78Q113 64 118 62L116 71Q121 66 132 67Q115 72 114 79ZM142 70Q168 70 180 54L179 64Q197 57 222 69L204 66 212 71Q188 65 170 75ZM156 69Q150 60 139 59Q147 54 156 69Z"/>
<g fill="#fff">${[[67,43,2],[61,48,2.4],[56,50,1.4],[198,43,2.8],[190,51,1.6],[206,53,1.2],[135,61,2.5],[154,65,2],[100,65,1.5],[105,69,2],[69,60,1.3]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;

const spray=(x:number,y:number,turn:number,scale=1)=>`
  <g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})">
    <path d="M0 0Q8-45 83-30Q64-24 50-12L47-21 44-9 34-5 32-16 27-4Q18 1 0 0" fill="#205840" stroke="#153e2c" stroke-width="2"/>
    <path d="M0 0Q24-23 70-29Q17-34 0 0" fill="#79b442"/>
    <path d="M0 0Q28-19 57-26" stroke="#a4c755" stroke-width="2" fill="none"/>
  </g>`;
const petal=(x:number,y:number,size:number)=>`
  <g transform="translate(${x} ${y}) scale(${size})">
    ${[0,72,144,216,288].map(deg=>`<path transform="rotate(${deg})" fill="#ff674b" stroke="#a93727" stroke-width="1.3" d="M0 1Q-13-9-5-15Q-4-18 2-17Q8-18 8-13Q12-4 0 1"/>`).join('')}
    <circle r="5.5" fill="#ffc932"/><path d="M1 1L6-8" stroke="#fff093" stroke-width="2.5" stroke-linecap="round"/>
  </g>`;
const island=`
<defs>
  <linearGradient id="isles-sky" x2="0" y2="1">
   <stop stop-color="#78d9d0"/><stop offset=".55" stop-color="#fff5a8"/><stop offset="1" stop-color="#fbc260"/>
  </linearGradient>
  <linearGradient id="isles-coat" x1=".3" x2=".6" y2="1">
   <stop stop-color="#f9c675"/><stop offset=".5" stop-color="#bd7540"/><stop offset="1" stop-color="#693620"/>
  </linearGradient>
</defs>
<path fill="url(#isles-sky)" d="M0 0H230V105H0Z"/>
${sun(156,26,20)}
<path fill="#6eaea3" d="M0 15 L54 26 81 54 135 57 171 41Q179 33 186 29Q194 23 206 31Q217 13 230 18V86H0Z"/>
<path fill="#4a884a" d="M0 11Q29-7 38 18Q51 14 59 25Q72 23 76 32Q83 35 81 53L146 55Q157 36 174 47Q194 22 207 36Q215 24 230 17V88H0Z"/>
<path fill="#286044" d="M214 2L218 12Q174 18 161 36Q182 26 202 27Q187 46 182 69L230 77V0ZM0 17Q25 12 31 28Q53 20 66 44Q75 39 87 49V75H0Z"/>
<path fill="#91bf37" d="M16 60Q29 37 45 49Q42 32 55 33Q69 33 73 53L106 46 130 52Q157 41 162 63Q178 39 201 48L219 105H0Z"/>
${spray(0,6,53,1.23)}${spray(-6,4,25,.94)}${spray(234,0,180,1.17)}${spray(234,0,146,.99)}
<g class="menu-quokka" stroke="#533220" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">
  <path d="M86 57Q51 70 49 111H167Q169 64 143 56Z" fill="url(#isles-coat)"/>
  <path d="M88 70Q98 87 91 102H145L151 63Z" fill="#efbd83" stroke="none"/>
  <path d="M92 36Q72 40 69 22Q67 5 79 6Q96 8 97 28ZM131 19Q136 1 149 4Q164 8 155 23Q148 33 143 36Z" fill="#aa6337"/>
  <path d="M87 28Q75 29 75 17Q77 9 85 16L91 25M139 19Q146 4 151 12Q155 20 144 26" fill="#63392b" stroke="#e3a26a"/>
  <path d="M80 37Q83 17 106 14L103 10 115 13 121 9 125 14Q148 14 154 36L158 35 155 42 160 42 155 49Q155 69 134 77Q108 85 89 70Q79 64 75 50L70 46 76 45 71 40 78 41 76 36Z" fill="url(#isles-coat)"/>
  <path d="M86 34Q80 44 87 57Q87 52 94 52Q108 55 112 43L119 47 129 41Q135 50 145 46L151 40Q154 62 137 70Q124 83 104 73L85 61 81 45Z" fill="#f5cb90" stroke="none"/>
  <path d="M85 30Q94 20 109 19L105 23 112 24Q98 23 85 30M117 24Q138 16 149 31Q136 23 117 24Z" fill="#ffe0a1" stroke="none"/>
  <path d="M90 35q7-8 15-2M133 30q8-5 13 1" fill="none" stroke="#884c2b" stroke-width="3.4"/>
  <g fill="#2c1810" stroke-width="1.3">
   <ellipse cx="100" cy="42" rx="6.25" ry="7.45" transform="rotate(-12 100 42)"/>
   <ellipse cx="140" cy="38" rx="5.4" ry="6.55" transform="rotate(-12 140 38)"/>
  </g>
  <g fill="#fff" stroke="none"><circle cx="98" cy="39.5" r="2.5"/><circle cx="138" cy="36" r="2.1"/></g>
  <path d="M104 61Q103 51 114 48Q122 39 132 47Q147 47 143 59Q134 72 117 68Z" fill="#ffdc9d" stroke="none"/>
  <path d="M108 58Q127 65 140 54Q135 68 126 68Q116 68 108 58" fill="#5d2b21"/>
  <path d="M119 65Q125 60 133 63Q126 68 119 65Z" stroke="none" fill="#ec8561"/>
  <path d="M125 59L124 54M114 49C112 43 133 39 134 46Q133 51 124 55Q115 53 114 49Z" fill="#351f18"/>
  <path d="M118 47L124 45" stroke="#946955" stroke-width="2.4"/>
  <path d="M105 54L88 52M106 57L89 59M141 51L156 47M143 54L157 53" fill="none" stroke="#5f3a26" stroke-width=".85"/>
</g>
${spray(0,85,-8)}${spray(21,86,9,.83)}${spray(151,89,-13,1.25)}${spray(163,89,-42,.7)}
${petal(35,53,.64)}${petal(58,70,.9)}${petal(189,63,.88)}${petal(207,47,.43)}`;

export function tourArt(coast:boolean){
  const span=h('span',{class:'tour-paint','aria-hidden':true});
  span.innerHTML='<svg viewBox="0 0 230 105" preserveAspectRatio="xMidYMid slice" focusable="false">'+(coast?sea:island)+'</svg>';
  return span;
}
