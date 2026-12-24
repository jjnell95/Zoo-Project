// The entrance plaque is also used while the park is loading.
const f = (v: number) => v.toFixed(1);
/** A broad pointed leaf from (x,y), `l` long, `w` wide, turned by `a` degrees, with a lit half, a shaded half and a rib. */
const leaf = (x: number, y: number, l: number, w: number, a: number, [lit, dark]: readonly [string, string]) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})"><path d="M0 0C${f(l * 0.2)} ${f(-w)} ${f(l * 0.65)} ${f(-w * 0.8)} ${f(l)} 0C${f(l * 0.65)} ${f(w * 0.8)} ${f(l * 0.2)} ${f(w)} 0 0Z" fill="${dark}" stroke="#1D3F12" stroke-width="4" stroke-linejoin="round"/><path d="M0 0C${f(l * 0.2)} ${f(-w)} ${f(l * 0.65)} ${f(-w * 0.8)} ${f(l)} 0Z" fill="${lit}"/><path d="M2 0H${f(l * 0.9)}${[0.25, 0.42, 0.59, 0.75].map(k => `M${f(l * k)} 0l${f(l * 0.12)} ${f(-w * 0.42)}M${f(l * k)} 0l${f(l * 0.12)} ${f(w * 0.42)}`).join('')}" fill="none" stroke="#1D3F12" stroke-opacity=".45" stroke-width="2.6" stroke-linecap="round"/></g>`;
/** A palm frond: narrow leaflets both sides of a bent stalk. */
const frond = (x: number, y: number, l: number, a: number, [lit, dark]: readonly [string, string]) => {
  const N = 9; let s = ''; for (let i = N; i >= 1; i--) { const t = i / N, px = l * t, py = l * 0.16 * t * t, k = l * 0.36 * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.14)); for (const q of [-1, 1]) { const an = (q * (62 - 30 * t) + 14 * t) * Math.PI / 180, ex = px + Math.cos(an) * k, ey = py + Math.sin(an) * k, nx = -Math.sin(an) * k * 0.13, ny = Math.cos(an) * k * 0.13; s += `<path d="M${f(px)} ${f(py)}Q${f((px + ex) / 2 + nx)} ${f((py + ey) / 2 + ny)} ${f(ex)} ${f(ey)}Q${f((px + ex) / 2 - nx)} ${f((py + ey) / 2 - ny)} ${f(px)} ${f(py)}Z" fill="${q < 0 ? lit : dark}" stroke="#1D3F12" stroke-width="2.6" stroke-linejoin="round"/>`; } }
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})">${s}<path d="M0 0Q${f(l * 0.55)} ${f(l * 0.02)} ${f(l)} ${f(l * 0.16)}" fill="none" stroke="#1D3F12" stroke-width="4" stroke-linecap="round"/></g>`;
};
const A = ['#8db54a', '#426f2a'] as const, B = ['#54934a', '#185634'] as const, C = ['#d2d76a', '#77a948'] as const;
const flower = (x: number, y: number, r: number, c: string) => `<g transform="translate(${f(x)} ${f(y)})" stroke="#7A1F12" stroke-width="2.6">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="${f(-r * 0.62)}" rx="${f(r * 0.42)}" ry="${f(r * 0.6)}" transform="rotate(${a})" fill="${c}"/>`).join('')}<circle r="${f(r * 0.3)}" fill="#FFD02E"/></g>`;
/** Two cast paw medallions, level with the top word. */
const badge = (x: number, turn: number) => `<g transform="translate(${x} 140)">
  <circle r="49" fill="#092f28" stroke="url(#lg-brass)" stroke-width="3"/>
  <circle r="43" fill="none" stroke="#dfa957" stroke-dasharray="2 7.65" stroke-width="3" stroke-linecap="round"/>
  <g transform="rotate(${turn}) scale(.82)" fill="url(#lg-brass)">
    <path d="M-24 18Q-24 10-9 0Q0-7 9 0Q24 10 24 18Q24 33 9 29Q0 26-9 29Q-24 33-24 18Z"/>
    ${[[-26, -5, -28], [-10, -21, -10], [10, -21, 10], [26, -5, 28]].map(([a,b,r]) =>
      `<ellipse cx="${a}" cy="${b}" rx="8" ry="12" transform="rotate(${r} ${a} ${b})"/>`).join('')}
  </g></g>`;
const gradient = (id: string, colors: string[]) => `<linearGradient id="lg-${id}" x1="0" y1="0" x2="0" y2="1">${colors.map((c,i) => `<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
function word(text: string, y: number, size: number, face: string) {
  const relief = (depth: number, thickness: number, fill: string) =>
    `<text x="400" y="${y+depth}" font-size="${size}" text-anchor="middle" letter-spacing="1.2" fill="${fill}" stroke="${fill}" stroke-width="${thickness}">${text}</text>`;
  return relief(8, 15, '#07251d') + relief(5, 5, '#99541b') + relief(-1, 3, '#fffbdd') + relief(0, 0, `url(#lg-${face})`);
}
/** Keep the lettering as text in the embedded Lilita One face. */
export function logo(name: string, tagline = '', cls = 'logo'): string {
  const [one, ...rest] = name.split(' '), two = rest.join(' ');
  const arch = 'M95 136Q95 92 135 89L211 81Q400 -39 589 81L665 89Q705 92 705 136V278Q705 318 665 318L400 330L135 318Q95 318 95 278Z';
  return `<svg class="${cls}" viewBox="0 0 800 400" role="img" aria-label="${name}" overflow="visible" xmlns="http://www.w3.org/2000/svg" font-family="'Lilita One','Arial Rounded MT Bold','Trebuchet MS',sans-serif" stroke-linejoin="round">
<defs>
  ${gradient('brass', ['#fff1b0','#e8b055','#f9d882','#c68335','#f9d786'])}
  ${gradient('gold', ['#fff1a6','#ffd666','#ffaf2e'])}
  ${gradient('ivory', ['#fffdf3','#fff0c1','#ffe6a1'])}
  ${gradient('enamel', ['#317c58','#155243','#0b4236','#11352f'])}
</defs>
<g>${frond(150, 96, 150, -160, B)}${frond(650, 96, 150, -36, B)}${frond(150, 286, 136, 160, A)}${frond(650, 288, 136, 8, A)}${leaf(150, 70, 118, 30, -122, A)}${leaf(652, 72, 118, 30, -60, A)}${leaf(118, 150, 104, 28, -176, C)}${leaf(682, 150, 104, 28, -6, C)}${leaf(126, 262, 104, 30, 172, B)}${leaf(676, 260, 104, 30, 20, B)}${leaf(170, 318, 84, 25, 132, C)}${leaf(632, 318, 84, 25, 48, C)}</g>
<path d="${arch}" transform="translate(0 7)" fill="#0a211a" stroke="#122622" stroke-width="18"/>
<path d="${arch}" fill="url(#lg-enamel)" stroke="url(#lg-brass)" stroke-width="13"/>
<path d="${arch}" transform="translate(20 13) scale(.95 .92)" fill="none" stroke="#e3bc70" stroke-width="2.8"/>
<path d="M131 193H201M599 193H669" fill="none" stroke="#cca257" stroke-width="2" opacity=".65"/>
${two ? badge(187,-14) + badge(613,14) + word(one, 172, 163, 'gold') + word(two, 285, 127, 'ivory') : word(one,236,170,'gold')}
${tagline ? `<g stroke="#593414" stroke-width="4">
<path d="M222 323L143 319L168 348L150 379L229 368L220 350M578 323L657 319L632 348L650 379L571 368L580 350" fill="#cd8734"/>
<path d="M193 315Q400 290 607 315L600 369Q400 346 200 369Z" fill="url(#lg-brass)"/>
<path d="M201 322Q400 298 599 322" fill="none" stroke="#ffefa5" stroke-width="3"/>
<path id="lg-tag" d="M206 355Q400 332 594 355" fill="none" stroke="none"/>
<text font-size="29" letter-spacing="1" text-anchor="middle" fill="#273321" stroke="none"><textPath href="#lg-tag" startOffset="50%">${tagline}</textPath></text></g>` : ''}
${flower(110, 326, 25, '#F2553B')}${flower(140, 342, 17, '#FF8A3D')}${leaf(664, 334, 70, 21, -28, A)}${leaf(664, 334, 64, 19, 24, C)}${flower(672, 330, 23, '#F2553B')}
</svg>`;
}
