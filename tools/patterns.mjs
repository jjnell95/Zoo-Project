// Original side elevations for the animal rigs. Rebuild the plate with
// CHROMIUM_PATH=/usr/bin/chromium node tools/patterns.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)('playwright');
const meta = await build({entryPoints: ['src/render/patterns.ts'], bundle: true, format: 'esm', write: false});
const { PATTERNS, PATTERN_SIDE, PATTERN_SMALL, PATTERN_COLS } = await import('data:text/javascript;base64,' + Buffer.from(meta.outputFiles[0].text).toString('base64'));
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
try {
  const page = await browser.newPage();
  // Keep the original supersampled painting and random sequence. The two
  // resolutions must agree down to the placement of each spot and hair.
  const files = await page.evaluate(draw, {frames: PATTERNS, size: 640, cols: PATTERN_COLS,
    profiles:[['patterns',PATTERN_SIDE,.86,31],['patterns-small',PATTERN_SMALL,.84,15]]});
  for(const [name,bytes] of files){
    const data=Buffer.from(bytes.split(',')[1],'base64');
    writeFileSync('src/render/'+name+'.webp',data);
    console.log(name,data.length);
  }
} finally { await browser.close(); }

function draw({frames, size, cols, profiles}) {
  const sheet = document.createElement('canvas'), c = sheet.getContext('2d');
  sheet.width = size * cols; sheet.height = size * Math.ceil(Object.keys(frames).length / cols);
  let seed = 46604;
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const near = r => r * (rand() - .5);
  const mix = (a,b,t) => a * (1-t) + b * t;
  const clamp = n => Math.max(0, Math.min(1,n));
  const ellipse = (x,y,w,h,a,col) => {
    c.beginPath(); c.ellipse(x,y,w,h,a,0,Math.PI*2); c.fillStyle = col; c.fill();
  };
  function wash(x,y,w,h,col) {
    c.save(); c.translate(x,y); c.scale(w,h);
    const f = c.createRadialGradient(0,0,0,0,0,1);
    f.addColorStop(0,col); f.addColorStop(1,col.slice(0,7)+'00');
    c.fillStyle=f; c.fillRect(-1,-1,2,2); c.restore();
  }
  function base(lo, mid, hi, a, b) {
    const g = c.createLinearGradient(0,a,0,b);
    g.addColorStop(0,lo); g.addColorStop(.47,mid); g.addColorStop(1,hi);
    c.fillStyle = g; c.fillRect(-2,-2,5,8);
  }
  // Painted tapered bands, interpolating position and width independently.
  // The small changes of direction that interrupt a stripe are intentional.
  function stroke(points, ink, rag = .002) {
    const path = [[],[]], at = i => points[Math.min(points.length-1,Math.max(0,i))];
    for (let i=0; i<points.length-1; i++) {
      const a = at(i-1), b = at(i), d = at(i+1), e = at(i+2);
      const n = Math.max(5,Math.ceil(Math.hypot(d[0]-b[0], d[1]-b[1]) * 114));
      for (let k=0; k<n+(i===points.length-2); k++) {
        const t = k/n;
        const val = (j,u=t) => b[j]+u*.5*((d[j]-a[j])+u*((2*a[j]-5*b[j]+4*d[j]-e[j])+u*(3*(b[j]-d[j])+e[j]-a[j])));
        const angle = Math.atan2(val(1,t+.001)-val(1,t-.001),val(0,t+.001)-val(0,t-.001));
        for (let side of [0,1]) {
          const r = (side ? 1 : -1) * Math.max(.0001,val(2)*.5+near(rag));
          path[side].push([val(0)-Math.sin(angle)*r,val(1)+Math.cos(angle)*r]);
        }
      }
    }
    c.beginPath();
    for (let [x,y] of [...path[0],...path[1].reverse()]) c.lineTo(x,y);
    c.closePath(); c.fillStyle = ink; c.fill();
  }
  // Grevy's zebra has a clear white belly, thin upright bars through
  // the ribs, bands that sweep around the hindquarters and a striped mane.
  function grevy() {
    const k = '#211A19';
    base('#ceb598','#fffbee','#ece0cc',.21,1.51);
    wash(.05,.76,.57,.26,'#fffef9');
    // The upright bars stop at the shoulder. From there bands lean forward the way those of the neck do, so the two
    // never cross: where they did, the shoulder was a black thicket.
    for (let i=0;i<7;i++) {
      const y=1.375-i*.065, band=[[.262,y+.012,.004],[.335,y-.06,.027],[.425,y-.15,.027],[.487,y-.28,.023],[.53,y-.42,.004]].filter(q => q[1]>.87);
      if (band.length>1) { band[band.length-1][2]=.004; stroke(band,k); }
    }
    for (let j=0;j<13;j++) {
      const x=-.382+j*.051;
      const drift=.048*Math.sin(j*.28);
      stroke([[x,1.5,.033],[x+.009,1.205,.033],[x+drift*.4,1.061,.028],
        [x+drift,.93,.025],[x+drift-.016,.834+.101*Math.cos(j*.58),.002]],k);
    }
    for(let j=0;j<14;j++) {
      const v=j*.047;
      stroke([[-.883,.733+v,.04],[-.684,.724+v,.029],[-.538,.682+v,.019],[-.388,.72+v+.009*j,.024],[-.32,.766+v*1.26,0]],k);
      const x=.198+j*.045, y=1.37+j*.047;
      stroke([[x-.018,y+.148,.032],[x+.093,y+.052,.039],[x+.218,y-.058,.032],[x+.288,y-.199,.029],[x+.347,y-.362,.007]],k);
    }
    // The breast carries the same thin bars as the neck above it, laid level.
    for (let i=0;i<6;i++) { const y=.842+i*.047; stroke([[.575+i*.012,y+.004,.003],[.64+i*.01,y,.024],[.72+i*.012,y-.004,.022],[.79+i*.014,y-.014,.003]],k); }
    for(const [cx,sign] of [[-.486,-1],[.45,1]]) {
      for (let i=0;i<16;i++) {
        const y=.129+i*.048, a=sign*.021*Math.sin(i*.5);
        stroke([[cx-.212,y-.025,.018],[cx-.129,y+a,.025],[cx,y,.028],[cx+.103,y-.016,.024],[cx+.207,y-.057,.003]],k);
      }
    }
  }

  function zebra() {
    const k = '#251e1d', ash = '#a28870';
    base('#dbbfa2','#fbf7e9','#d9cdb9',.24,1.56);
    wash(.12,.73,.56,.25,'#fffffb'); wash(-.52,.9,.31,.3,'#a5907955');
    // Barrel, shoulder and rump, with the paler shadow stripes of a plains zebra.
    for (const p of [
      [[.23,1.44,.067],[.244,1.25,.065],[.225,1.08,.083],[.269,.94,.078],[.36,.8,.024]],
      [[.075,1.39,.096],[.092,1.22,.077],[.075,1.02,.067],[.083,.93,.078],[.134,.78,.046],[.168,.693,.003]],
      [[-.088,1.41,.11],[-.04,1.23,.085],[-.048,1.09,.077],[-.023,.96,.07],[-.013,.84,.062],[.003,.693,.008]],
      [[-.273,1.415,.11],[-.2,1.26,.089],[-.177,1.14,.084],[-.153,1.02,.062],[-.141,.89,.062],[-.118,.72,.005]],
      [[-.504,1.41,.103],[-.414,1.287,.093],[-.34,1.18,.085],[-.294,1.085,.059],[-.254,.943,.065],[-.215,.825,.006]],
      [[-.695,1.39,.11],[-.593,1.273,.081],[-.492,1.17,.088],[-.42,1.116,.079],[-.36,.99,.055],[-.297,.92,.005]],
      [[-.84,1.26,.082],[-.712,1.176,.079],[-.56,1.091,.085],[-.467,1.02,.068],[-.387,.977,.02]],
      [[-.864,1.116,.079],[-.68,1.047,.067],[-.556,.985,.055],[-.441,.92,.067],[-.285,.895,.01]],
      [[.087,1.19,.018],[.151,1.082,.032],[.146,.958,.015],[.171,.84,.001]],
      [[-.384,1.24,.01],[-.316,1.179,.032],[-.3,1.116,.002]],
    ]) stroke(p,k,.006);
    for (let i = 0; i<3; i++) {
      const x = -.518 - i*.174;
      stroke([[x-.07,1.42-i*.092,0],[x+.023,1.28-i*.078,.024],[x+.12,1.189-i*.068,.025],[x+.204,1.094-i*.055,0]],ash);
    }
    // From the withers forward the stripes fan round, from upright on the barrel to square across the neck. Each starts
    // above the mane, so the mane is striped with the neck, and turns level as it reaches the breast or the throat: seen
    // from in front, where one column of this painting is drawn out across the chest, that leaves clean bars.
    const crest = f => [.183+.535*f, 1.449+.505*f];
    const front = g => g<.2 ? [mix(.56,.70,g/.2), mix(.8,.93,g/.2)] : g<.35 ? [mix(.70,.745,(g-.2)/.15), mix(.93,1.1,(g-.2)/.15)] : [mix(.745,1.01,(g-.35)/.65), mix(1.1,1.57,(g-.35)/.65)];
    const fan = [[.03,.05],[.15,.17],[.268,.42],[.386,.56],[.504,.69],[.622,.81],[.74,.92],[.858,1.03],[.976,1.14]];
    for (const [i,[f,g]] of fan.entries()) {
      const a = crest(f), b = front(g), at = (u,bow=.028) => [mix(a[0],b[0],u)+.608*bow*Math.sin(Math.PI*u), mix(a[1],b[1],u)+.794*bow*Math.sin(Math.PI*u)];
      const w = .072-.003*i, hook = g<.5 ? [b[0]+.1,b[1]-.012] : [b[0]+.05,b[1]-.035];
      stroke([[...at(0),w*.5],[...at(.22),w],[...at(.5),w*.96],[...at(.78),w*.8],[...at(1,0),w*.62],[...hook,.004]],k,.006);
    }
    // Level bars down the breast below the throat, which the fan passes by: one column of them is all a chest seen from in front shows.
    for (const [y,x0,x1] of [[.985,.615,.8],[1.062,.655,.81]]) stroke([[x0,y+.004,.004],[mix(x0,x1,.3),y,.038],[mix(x0,x1,.7),y-.004,.036],[x1,y-.012,.004]],k);
    // One thin stripe in the pale band the fan leaves where the neck runs into the chest. Thin, because the slope of the shoulder
    // under the neck lies along it and shows the whole of it when the head is turned away.
    { const a = crest(.212), b = [.725,1.035], at = u => [mix(a[0],b[0],u)+.017*Math.sin(Math.PI*u), mix(a[1],b[1],u)+.022*Math.sin(Math.PI*u)];
      stroke([[...at(0),.02],[...at(.25),.034],[...at(.55),.036],[...at(.82),.034],[...at(1),.026],[b[0]+.07,b[1]-.02,.004]],k,.005); }
    // The gap the fan leaves over the elbow is the triangle where the bars of the foreleg run up into the shoulder.
    stroke([[.275,1.215,.004],[.325,1.16,.04],[.385,1.15,.036],[.43,1.2,.004]],k);
    stroke([[.27,1.07,.004],[.33,1.035,.048],[.43,1.03,.046],[.51,1.075,.004]],k);
    // Tighter, wraparound markings on the forelegs and haunches.
    for(const side of [-1,1]) for(let j=0; j<9; j++) {
      const y=(side<0?.905:.946)-j*.088, x=side<0?-.55:.42;
      const w=.061-j*.004, e=side<0?.29-j*.013:.188-j*.006;
      stroke([[x-e,y+.049,w*.97],[x-e*.47,y+.007,w],[x+.027,y-.009,w*.89],[x+e*.71,y-.03,w*.64],[x+e,y-.066,.001]],k,.005);
    }
    wash(-.57,.13,.22,.26,'#b7a58a99'); wash(.43,.13,.18,.25,'#b7a58a99');
    // Where the first painting of this plate left the dice, so that every plate after it keeps the spots it has.
    seed = 2386882194;
  }

  // The pale flanks, deep white bib and widely separated, forked bars
  // of a northern tiger. The stripes curl under the elbows and hips.
  function amur() {
    const dark='#30221d';
    base('#fff4de','#f3a951','#ad5b26',.53,1.33);
    wash(.06,.615,.6,.192,'#fffbee');
    wash(.724,.626,.22,.316,'#fffcf5');
    wash(.88,.938,.18,.43,'#fff3df');
    wash(.48,.386,.135,.47,'#ee8f3b');
    wash(-.56,.342,.19,.5,'#d48438');
    for(const [i,x] of [-.796,-.704,-.563,-.425,-.326,-.15,-.01,.126,.302,.39,.536,.71,.868,.968].entries()){
      const y=1.12+near(.03)+Math.max(0,x-.5)*.53,dir=i<8?1:-1;
      const w=.04+near(.019),end=y-(i<3?.232:i>9?.29:.396)+near(.144);
      const u=(d)=>x+d*dir;
      stroke([[u(-.061),y+.157,.038],[x,y,w],[u(.049),y-.118,w*.87],[u(.038),mix(y-.118,end,.45),w*.64],[u(.088),end,.003]],dark,.006);
      if(i%2)stroke([[u(.049),y-.083,w*.63],[u(.092),y-.149,w*.58],[u(.097),y-.209,0]],dark,.006);
      if(i>3&&i<10&&i%3)stroke([[u(-.031),end+.156,0],[u(-.024),end+.033,.022],[u(.002),end-.075,0]],dark,.005);
    }
    for(let j=0;j<5;j++){
      const y=.861-j*.097;
      stroke([[-.869,y+.045,0],[-.693,y,.039],[-.558,y-.077,.06-j*.004],[-.46,y-.084,.034],[-.346,y-.04,0]],dark,.008);
    }
    for(let j=0;j<4;j++){
      const y=.76-j*.096;
      stroke([[.366,y+.04,0],[.461,y,.039],[.59,y-.04,.044],[.721,y-.027,0]],dark,.005);
    }
    for(const x of [-.6,.49])for(let j=0;j<3;j++){
      const y=.367-.065*j;
      stroke([[x-.12,y,0],[x-.047,y-.024,.026],[x+.033,y-.041,.024],[x+.106,y-.02,0]],dark,.006);
    }
  }

  function aardwolf(){
    base('#332d2c','#e1b477','#a76b3e',.146,.67);
    wash(.3,.416,.18,.14,'#f9e5b9');
    wash(.053,.29,.23,.086,'#f9e6b9');
    for(const [x,drift] of [[-.355,.12],[-.24,.11],[-.118,.056],[.01,.008],[.118,-.055],[.259,-.113],[.381,-.093]]){
      const y=.546+x*.22;
      stroke([[x-.063,y+.18,.026],[x,y,.041],[x+drift*.54,y-.091,.046],[x+drift,y-.217,.018],[x+drift*1.4,y-.262,.001]],'#322729',.006);
    }
    for(const x of [-.246,.246])for(let j=0;j<3;j++){
      const y=.326-j*.05;
      stroke([[x-.111,y+.027,0],[x-.052,y-.003,.022],[x+.024,y-.014,.026],[x+.116,y,0]],'#332c2a',.004);
    }
  }

  function speckles(){
    base('#282530','#504d51','#242331',.09,.5);
    for(let j=0;j<17;j++)for(let i=0;i<26;i++){
      const x=-.341+i*.026+(j%2)*.011,y=.133+j*.022+Math.sin(i*.31+j*.11)*.006;
      ellipse(x,y,.0045+rand()*.003,.005,0,'#fff7dd');
    }
  }
  function tiger(island=false) {
    const k = '#281c18';
    if(island)base('#ffebd1','#d75f23','#8f3118',.43,1.16);
    else base('#fce6c4','#dd8132','#9f4821',.43,1.16);
    wash(-.53,.29,.18,.61,'#ce6d21'); wash(.52,.36,.23,.64,'#d97020');
    wash(.88,1.07,.3,.32,'#dd7832'); wash(0,.48,.44,.14,'#fffdf4');
    wash(-.2,.55,.23,.12,'#fffcf5'); wash(.67,.61,.13,.21,'#fffae1');
    const bars=island?[-.78,-.717,-.64,-.577,-.515,-.44,-.349,-.28,-.203,-.161,-.09,-.016,.061,.14,.203,.266,.325,.412,.472,.534,.606,.687,.76,.826,.908,.967]:
      [-.78,-.704,-.61,-.49,-.397,-.268,-.182,-.04,.033,.184,.306,.403,.492,.6,.702,.779,.855,.945];
    for(const [i,x] of bars.entries()) {
      const run = island ? (x<-.43||x>.48?.25:.389) : i<4? .21 : i>11 ? .21 : .35;
      const w=island?.032+near(.013):.039+near(.022), h=1.033+near(.062)+(x>.699?.15:0);
      const dx=island?.047+near(.05):.07+near(.083), b=h-run-near(.136);
      stroke([[x-.04,h+.12,w*.8],[x,h,w],[x+.036,h-.1,w*.92],[x+dx,h-.185,w*.86],
        [x+dx-.033,mix(h-.185,b,.58),w*.57],[x+dx-.065,b,0]],k,.007);
      if (i%3===1) stroke([[x+dx,h-.16,w*.51],[x+dx+.036,h-.24,w*.56],[x+dx+.052,h-.302,.001]],k,.006);
      if((island?x>-.48&&x<.61:i>3 && i<12) && i%2) stroke([[x+.008,b+.16,0],[x-.018,b+.021,.016],[x-.054,b-.04,.026],[x-.1,b-.09,.003]],k,.005);
    }
    for (let i=0; i<5; i++) {
      const y=.761-i*.082,x=-.69+.019*i;
      stroke([[x-.04,y,.015],[x+.061,y-.006,.042],[x+.162,y-.046,.04],[x+.247,y-.047,.021],[x+.323,y+.016,.003]],k,.007);
    }
    for(let i=0;i<3;i++) {
      const y=.746-i*.089;
      stroke([[.319,y+.005,.002],[.393,y-.062,.031],[.475,y-.087,.035],[.613,y-.076,.006]],k,.006);
    }
    for(const side of [-1,1]) for(let j=0; j<3; j++) {
      const x=side*.55,y=.423-j*.074;
      stroke([[x-.154,y+.014,0],[x-.078,y-.01,.02],[x+.01,y-.043,.018],[x+.065,y-.037,.001]],k,.006);
    }
  }

  // Irregular tiles, bounded by the perpendicular bisectors of their
  // neighbours. Clip, shrink and round the corners leaving pale channels.
  function giraffe() {
    base('#edd3a2','#fbe7c2','#eed6ad',.5,4.8);
    const pts=[];
    for (let j=0;j<17;j++) for (let i=0;i<10;i++) {
      const x=-1.46+.38*i+(j%2)*.19+near(.25);
      const y=j*.345+.69+near(.23);
      pts.push([x,y]);
    }
    for(const [x,y] of pts) {
      let poly=[[-.52,-.52],[.52,-.52],[.52,.52],[-.52,.52]];
      for (const [u,v] of pts) {
        const a=u-x, b=v-y, d=a*a+b*b;
        if (d<.00001 || d>.63) continue;
        const dist = q => q[0]*a+q[1]*b-d*.5;
        const next=[];
        for(let i=0; i<poly.length; i++) {
          const p=poly[i], q=poly[(i+1)%poly.length], f=dist(p), g=dist(q);
          if(f<0) next.push(p);
          if((f<0)!==(g<0)) next.push([mix(p[0],q[0],f/(f-g)),mix(p[1],q[1],f/(f-g))]);
        }
        poly=next;
      }
      const strength=clamp((y-.83)/.8)*clamp((5.06-y)/.55);
      const r = (.9+near(.06))*Math.sqrt(strength);
      if(!r || !poly.length) continue;
      const tint=['#a04e1f','#90441f','#96421c','#a8551f','#8c4520'][Math.floor(5*rand())];
      c.save(); c.translate(x,y); c.scale(r,r);
      c.beginPath();
      const mid = (p,q,t) => [mix(p[0],q[0],t),mix(p[1],q[1],t)];
      for(let i=0; i<poly.length; i++) {
        const p=poly[i], q=poly[(i+1)%poly.length], n=poly[(i+2)%poly.length];
        if(!i) c.moveTo(...mid(p,q,.16));
        c.bezierCurveTo(...mid(p,q,.33).map(t=>t+near(.014)),...mid(p,q,.67).map(t=>t+near(.021)), ...mid(p,q,.83));
        c.quadraticCurveTo(...q,...mid(q,n,.16));
      }
      c.closePath(); c.fillStyle=tint; c.fill(); c.clip();
      wash(0,0,.116,.124,'#632e2066');
      for(let j=0;j<4;j++) wash(near(.35),near(.35),.053,.058,'#7e361b63');
      c.restore();
    }
    // Where the first painting of this plate left the dice, as for the zebra above.
    seed = 96110652;
  }

  function smallCat(serval) {
    const ink='#211A18',h=serval?.654:.444,coats=serval?'#E4AB4D':'#CF9554';
    base('#FFF7DF',coats,serval?'#BB782A':'#AC6935',h-.264,h+.061);
    for(const x of [-.36,.308]) wash(x,h-.352,.211,.213,'#E3A9589A');
    for (let i=0; i<12; i++) for (let j=0;j<8;j++) {
      const x=-.495+i*.091+near(.043),y=(j+.41)*.084+near(.022);
      if(y>h-.245)continue;
      ellipse(x,y,.011+rand()*.017,.008+rand()*.013,near(1),ink);
    }
    for(let j=0;j<5;j++) {
      const d=serval?.067:.135;
      for (let i=0; i<.91/d+.25;i++) {
        const x=-.46+(i+(j%2)*.48)*d+near(d*.48);
        const y=h-.232+.063*j+near(.046)+.026*Math.sin(4*x+j*.53);
        if (serval) {
          const r=.013+rand()*.012, a=near(1.3);
          ellipse(x,y,r,r*(.92+rand()*.39),a,ink);
          if(rand()>.37) ellipse(x+r*.54,y+r*.39,r*.47,r*.94,a,ink);
        } else {
          const w=.033+rand()*.043;
          const line=[[x-w,y-.018,.012],[x-w*.5,y+.003,.051],[x,y,.042],[x+w*.48,y+.013,.049],[x+w,y+.019,.006]];
          c.save(); c.translate(x,y); c.rotate(near(.72)); c.scale(1,.71+.52*rand()); c.translate(-x,-y);
          stroke(line,ink,.009);
          stroke(line.map(([x,y,r])=>[x+near(.005),y+near(.006),r*rand()*.87]),'#A76339',.006);
          c.restore();
        }
      }
    }
    for (let i=0;i<4;i++) {
      const x=.17+.071*i;
      stroke([[x,h+.02,.007],[x+.09,h-.01,.033],[x+.2,h+.056,.021],[x+.294,h+.14,.018]],ink);
    }
  }

  function rosettes(name) {
    const snow = name==='snow_leopard', cheetah=name==='cheetah', jag=name==='jaguar', cloud=name==='clouded_leopard';
    const h=snow?.64:cheetah?.82:jag?.75:cloud?.465:.7;
    const black=name==='black_panther';
    const dark=black?'#161218':snow?'#48413d':'#261d19';
    const d=(cheetah?.057:cloud?.125:jag?.106:snow?.115:.096)*h/.75;
    const col=snow?'#d6d2c7':cheetah?'#dcab56':cloud?'#aa895d':jag?'#dd9539':'#d79c46';
    if(black)base('#54464A','#352F33','#30292A',h*.41,h*1.14);
    else{
      base('#fff8ea',col,snow?'#918e88':cloud?'#735139':'#ad6628',h*.41,h*1.14);
      for (let s of [-1,1]) wash(s*h*.56,h*.39,h*.25,h*.43,col);
    }
    for(let j=0; j<1.55*h/d+.5; j++) for(let i=0; i<1.96*h/d; i++) {
      const x=-h*.87+(i+(j%2)*.46)*d+near(.31*d);
      const y=(j+.5)*d+near(.34*d), axis=rand()*Math.PI;
      const dots=cheetah || y<h*.52 || x>.65*h || y>h*.94;
      const r=d*(dots ? .27 : .376) * (.69+rand()*.5);
      if(dots) {
        ellipse(x,y,r,r*(.72+rand()*.25),axis,dark);
        if(rand()>.6) ellipse(x+.41*r,y+.42*r,r*.77,r*.47,axis,dark);
      } else {
        c.save(); c.translate(x,y); c.rotate(axis); c.scale(1,.7+rand()*.34);
        ellipse(0,0,r,r,0,black?'#2E282E':snow?'#afa99c':cloud?'#674426':jag?'#c67424':'#b5742a');
        const n=cloud?13:7+Math.floor(rand()*4);
        for(let k=0;k<n;k++) {
          if(!cloud && rand()<.18) continue;
          const t=k*2*Math.PI/n, R=r*(1+near(.19));
          ellipse(R*Math.cos(t),R*Math.sin(t),r*(.17+rand()*.19),r*(.26+rand()*.3),t+near(.71),dark);
        }
        if(jag || rand()<.22) ellipse(near(r*.65),near(r*.65),.23*r,.19*r,axis,dark);
        c.restore();
      }
    }
    if(cloud)return;
    const next=seed;
    catHair(h,black,snow);
    seed=next;
  }
  // A hint of the direction of the coat. The back of the upper leg
  // has short fur running toward the inside of the hock.
  function catHair(h,black=false,snow=false){
    for(let i=0;i<19981;i++){
      const x=(rand()*2.274-1.043)*h,y=(.092+rand()*1.411)*h;
      const low=y<h*.45,flank=(x/h<.242&&x/h>-.44)&&!low;
      const a=near(.453)+(flank?-2.848+.317*Math.cos(9*x/h):x<0||low?-1.64:-2.172);
      const l=h*(.002+rand()*(low?.009:snow?.047:.023));
      const col=black||snow?['#F0D5BA24','#EDEAE020','#26201D2F','#1713182A']:
        ['#FFF1D625','#FEDEB444','#522C2136','#30242330'];
      ellipse(x,y,l,h*(.00051+rand()*.00127),a,col[i%4]);
    }
  }
  function lion(){
    wash(-.259,.56,.592,.249,'#FFE4BE68');
    wash(-.35,.891,.412,.198,'#F7BE6B43');
    wash(-.034,1.055,.47,.212,'#73361638');
    wash(.114,.579,.341,.147,'#FFF3C895');
    wash(.41,.532,.153,.612,'#A665293D');
    wash(.428,.337,.175,.377,'#E4B46F64');
    stroke([[.162,.538,.004],[.221,.724,.061],[.31,.936,.018],[.433,1.105,0]],'#70361545',.008);
    stroke([[-.174,.714,.006],[-.232,.87,.035],[-.309,.988,.012],[-.411,1.112,0]],'#77361C49',.012);
    stroke([[-.409,.59,.017],[-.335,.442,.036],[-.518,.253,.056],[-.468,.07,.012]],'#E7C27C83',.006);
    for(let i=0;i<96;i++){
      const x=near(.935),y=.472+rand()*.471;
      ellipse(x,y,.019*rand(),.013*rand(),near(3),'#81442C36');
    }
    catHair(1.096);
  }
  // The surface of a thick hide is made of uneven islands, each with a
  // darker seam and a thin lit lip. A translucent plate leaves the actual
  // skin colour, including juvenile and regional differences, underneath.
  function hide(name){
    const [x0,y0,x1,y1]=frames[name],elephant=name==='elephant',hippo=name==='hippo';
    const side=document.createElement('canvas');
    side.width=side.height=size;
    const ctx=side.getContext('2d'),pixels=ctx.createImageData(size,size);
    const cells=elephant?57:hippo?104:68;
    const h=cells*(y1-y0)/(x1-x0);
    const grid=Array.from({length:cells+10},(_,i)=>Array.from({length:Math.ceil(h)+10},(_,j)=>
      [i-5+.5+near(.94),j-5+.5+near(.94),rand()]));
    for(let y=0,k=0;y<size;y++)for(let x=0;x<size;x++,k+=4){
      const s=x/size,t=y/size;
      const u=s*cells+Math.sin(19*t+s*6)*.88+Math.cos(t*48+s*43)*.21;
      const v=t*h+.71*Math.cos(28*s+t*6)+.32*Math.sin(t*34+19*s);
      let a=100,b=100,m=0;
      for(let i=Math.floor(u)+4;i<=Math.floor(u)+6;i++)for(let j=Math.floor(v)+4;j<=Math.floor(v)+6;j++){
        const q=grid[i][j],dist=(u-q[0])**2+(v-q[1])**2;
        if(dist<a){b=a;a=dist;m=q[2];}
        else if(dist<b)b=dist;
      }
      const d=Math.sqrt(b)-Math.sqrt(a);
      const f=.24*Math.sin(31*s+4*Math.cos(25*t))+.11*Math.sin(97*t+16*s)+m*.68+rand()*.31;
      const seam=d<.075,light=!seam&&d<.166;
      const ash=seam?38:light?184:Math.round(90+62*f);
      pixels.data[k]=ash+(hippo?34:12);pixels.data[k+1]=ash-(hippo?11:2);pixels.data[k+2]=ash-(hippo?8:9);
      pixels.data[k+3]=elephant?67:hippo?16:48;
    }
    ctx.putImageData(pixels,0,0);
    c.drawImage(side,x0,y0,x1-x0,y1-y0);
    function folds(points,n,dx,dy,color,shine){
      for(let i=0;i<n;i++){
        const curve=points.map(([x,y,w])=>[x+i*dx+near(.016),y+i*dy+near(.017),w*(1.18-.73*i/n)]);
        stroke(curve,color,elephant?.006:.0028);
        const lip=curve.map(([x,y,w])=>[x+(dx?Math.sign(dx)*w*.7:0),y+(dy?Math.sign(dy)*w*.68:0),w*.53]);
        stroke(lip,shine,.003);
      }
    }
    if(elephant){
      // Shallow transverse grooves get closer together toward the tip.
      for(let i=0;i<40;i++){
        const y=.54+2.003*(i/40)**1.133,x=2.38-.037*y-.026*y*y*y;
        const w=.102+y*.097,d=.007+y*.0032;
        const q=near(.021);
        stroke([[x-w,y+.059,d*.3],[x-.033,y+.01,d],[x+.049,y-.006,d],[x+w,y+q,.002]],'#3C3330a1',.002);
        stroke([[x-w,y+.073,.001],[x+.015,y+.016,d*.88],[x+w,y+q+.021,.002]],'#D8C4AF50',.001);
      }
      wash(-.93,1.41,.69,.78,'#55463a59');wash(.61,1.7,.86,.91,'#4d393257');
      wash(-1.25,2.77,.79,.76,'#cda27637');
      for(let i=0;i<24;i++){
        const x=-1.78+i*.132+near(.088),y=2.16+near(.74),r=.29+rand()*.62,d=near(.21);
        folds([[x,y-r,0],[x-d+.055,y-.37*r,.018],[x+.087,y+.28*r,.011],[x-d,y+.59*r,0]],3,.038,0,'#453e374f','#e1c69f38');
      }
      folds([[-1.17,2.69,0],[-.95,2.42,.028],[-.74,2.05,.046],[-.69,1.69,.036],[-.85,1.19,0]],5,-.052,0,'#40383267','#ead9c749');
      folds([[.73,2.7,0],[.42,2.28,.028],[.35,1.84,.046],[.415,1.53,.032],[.68,1.011,0]],4,.066,0,'#40373364','#d9bfa554');
      folds([[.922,1.51,0],[.215,1.316,.017],[-.18,1.29,.026],[-.65,1.39,0]],5,0,-.064,'#44362b87','#eedfce47');
      for(const x of [-1.13,.91]){
        folds([[x-.29,.764,0],[x-.141,.677,.024],[x+.137,.73,.018],[x+.277,.698,0]],8,0,.043,'#473d388f','#e7d1bf3a');
        folds([[x-.243,.148,0],[x-.029,.202,.025],[x+.109,.216,.019],[x+.235,.191,0]],5,0,.046,'#4c3e3586','#e9d6c044');
      }
    }else if(hippo){
      wash(-.93,.72,.66,.47,'#aa635753');wash(.608,.682,.51,.34,'#bd77665c');
      wash(-.228,1.34,1.061,.777,'#71555c43');
      folds([[.838,1.387,0],[.896,1.14,.037],[.815,.87,.033],[.967,.658,0]],4,.047,0,'#482e3492','#ddb4a13f');
      folds([[-.93,1.055,0],[-.668,.741,.016],[-.642,.485,.029],[-.557,.361,0]],3,-.04,0,'#582b368b','#e2bcb143');
      for(let i=0;i<1310;i++){
        const x=x0+rand()*(x1-x0),y=rand()*1.5,r=.0016+rand()*.0081;
        ellipse(x,y,r*1.2,r,near(2),y<.9?'#d8937852':'#3f293133');
      }
    }else{
      wash(-.922,.824,.57,.52,'#724a3753');wash(.56,.39,.68,.83,'#5c42342e');
      wash(-.22,1.37,1.031,.56,'#ddbf9133');
      folds([[-.86,1.538,0],[-.71,1.26,.018],[-.764,.95,.023],[-.734,.726,.014],[-.569,.53,0]],
        4,-.041,0,'#3f352da4','#d7bea04f');
      folds([[.722,1.55,0],[.446,1.31,.022],[.39,1.093,.031],[.462,.806,.024],[.581,.671,0]],
        4,-.043,0,'#473c35a6','#dbc3a94f');
      folds([[1.16,1.512,0],[1.134,1.298,.018],[1.172,1.05,.04],[1.232,.9,.033],[1.463,.803,0]],
        5,-.045,0,'#3f352d98','#dccbb534');
      for(const x of [-1.116,.737]){
        folds([[x-.214,.34,0],[x-.106,.337,.016],[x+.068,.327,.013],[x+.172,.382,0]],4,0,.037,'#55423886','#d2c7b642');
        folds([[x-.158,.131,0],[x-.022,.153,.014],[x+.143,.136,0]],3,0,.029,'#4a3e3287','#dcc3a54f');
      }
    }
    // A lighter coat of dried mud just above the feet.
    for(let i=0;i<1850;i++){
      const x=x0+rand()*((elephant?1.6:x1)-x0),y=rand()**2*(elephant?1.23:.74),r=(.002+rand()*.012)*(elephant?1.39:1);
      ellipse(x,y,r,r*(.55+rand()),near(2),hippo?'#bc745d64':i%3?'#84573566':'#d5b68b70');
    }
  }
  function chital(){
    // Rows of ivory dots run along the spine, breaking into loose
    // rosettes across the shoulder. Keep the winter coat underneath.
    wash(-.07,.821,.612,.354,'#CB662961');
    stroke([[-.622,.683,.015],[-.371,.641,.023],[.068,.593,.026],[.325,.617,.013],[.442,.687,0]],'#FFF3C4AE');
    for(let row=0;row<6;row++){
      const fine=row===5,step=fine?.057:.086;
      for(let i=0;i<23;i++){
        const x=-.596+step*i+near(.027)+(row%2)*step*.421;
        const y=.674+.077*row+.037*Math.sin(x*7+row*.14)+near(.039);
        if(x>.483-.122*row/6||(x<-.51&&y>.94)||(!fine&&rand()<.14))continue;
        const w=(fine?.013:.019)+rand()*.009;
        ellipse(x,y,w*1.162,w,near(.78),'#66331763');
        ellipse(x-.003,y+.004,w*1.074,w*.853,near(.68),rand()<.35?'#FFF3D6E8':'#FFFCED');
      }
    }
    for(let i=0;i<51;i++){
      const x=-.577+rand()*.991,y=.414+rand()*.234;
      if(Math.abs(x)<.214||y<.461&&x<0)continue;
      ellipse(x,y,.01+rand()*.014,.011+rand()*.01,near(.69),'#FFF8E7E0');
    }
    for(let i=0;i<7;i++)ellipse(.38+.033*i,.92+.044*i,.019,.012,.69,'#FFF4D1');
  }
  function fishingCat(){
    // Long streaks at the nape, short lined spots on the flanks
    // and broken rings down the forelegs.
    const brown='#342924',ink='#211F1D';
    base('#F4E9CF','#AC966B','#766D59',.119,.464);
    wash(.43,.196,.22,.235,'#FFF5D9');
    wash(-.184,.287,.355,.18,'#BA9F6FCC');
    for(let row=0;row<6;row++){
      const y=.218+row*.05;
      for(let i=0;i<11;i++){
        const x=-.446+i*.075+near(.017)+row%2*.025;
        if(x>.261&&y>.336)continue;
        const p=y+.026*Math.sin(x*7+row*.48)+near(.012);
        const w=.013+rand()*.016,h=.007+.005*rand();
        ellipse(x,p,w*1.22,h*1.23,.05,'#3F2D2092');
        ellipse(x,p,w,h,near(.65)+.19,brown);
      }
    }
    for(let j=0;j<3;j++)stroke([[.127+j*.023,.49-j*.042,0],[.306,.456-j*.043,.011],
      [.38,.462-j*.032,.009],[.463,.487-j*.038,.008],[.524,.495-j*.041,0]],ink,.001);
    for(const side of [-1,1])for(let row=0;row<5;row++){
      const x=side*(row<3?.296:.32),y=.087+.039*row;
      stroke([[x-.071,y+.004,.001],[x-.016,y-.003,.008],[x+.033,y+.007,.009],[x+.077,y+.017,0]],brown,.001);
      ellipse(x-.069,y-.012,.013,.008,.12,ink);
    }
  }
  // A timber wolf's guard hairs break up a pepper-gray saddle, running
  // back over the spine, down off the shoulder and through the brush.
  function wolf(){
    wash(-.1,.824,.68,.26,'#322f36d3');
    wash(.289,.768,.271,.239,'#373943a0');
    wash(.23,.589,.213,.188,'#C8AE87bc');
    wash(.488,.793,.205,.232,'#DED1B9c1');
    wash(.426,.614,.125,.231,'#F3E6CEE8');
    wash(.246,.374,.122,.174,'#F2DCB997');
    wash(-.416,.537,.274,.245,'#BA9876c8');
    wash(.31,.38,.111,.316,'#E3CCA1b4');
    stroke([[-.39,.735,.028],[-.214,.709,.044],[-.038,.748,.053],[.171,.752,.029],[.36,.849,.046],[.518,.99,.009]],'#47423F83',.025);
    stroke([[.39,.804,.004],[.313,.751,.019],[.202,.648,.023],[.168,.536,.009]],'#312E3283',.014);
    stroke([[.594,.881,.012],[.497,.796,.037],[.453,.724,.105],[.451,.597,.078],[.38,.502,.015]],'#FDF1D398',.02);
    const palette=['#EEEEDE','#F8E6C8','#BBAC95','#E0D7C8','#836957','#443737','#322E34','#514F50'];
    for(let i=0;i<17827;i++){
      const x=rand()*1.421-.739,y=rand()*1.034+.085;
      const brush=x<-.46,guard=y>.674+.063*Math.sin(16*x)+(x>.38?.73*(x-.38):0);
      const leg=y<.389&&!brush;
      const dir=(brush?-1.923:leg?-1.473:x>.363?-2.436:-2.864)+near(.66)+.148*Math.sin(y*14+x*6.3);
      const l=(.012+rand()*.075)*(leg?.51:1);
      const r=.0005+rand()*.0034;
      const dr=rand();
      const dark=dr<(guard?.56:leg?.13:.26);
      const index=(dark?4:0)+Math.floor(4*rand());
      const alpha=leg?'35':x>.48?'37':dark?'61':'5C';
      c.beginPath();c.moveTo(x,y);
      c.lineTo(x-Math.sin(dir)*r,y+Math.cos(dir)*r);
      c.quadraticCurveTo(x+l*.42*Math.cos(dir+.131),y+l*.407*Math.sin(dir+.131),x+l*Math.cos(dir),y+l*Math.sin(dir));
      c.fillStyle=palette[index]+alpha;c.fill();
    }
  }
  // Guard hairs fall in little waves on the rump, lie flat on the
  // foreleg and fan out from the high point of each shoulder. Pale
  // tips give the brown bear its grizzled collar even in deep shadow.
  function bear(name){
    const snow=name==='polar_bear',grizzly=name==='brown_bear';
    c.save();
    c.scale(snow?1.203:grizzly?1:.817,snow?1.081:grizzly?1:.834);
    const dark=snow?'#987B5D':grizzly?'#2E1D1C':'#161625';
    const light=snow?'#FFFFF4':grizzly?'#EFCCA1':'#827462';
    wash(-.41,.574,.391,.526,dark+(snow?'48':'7B'));
    wash(-.468,.879,.277,.131,light+(snow?'9F':grizzly?'55':'32'));
    wash(.317,.684,.231,.443,dark+(snow?'23':'67'));
    wash(.366,.937,.31,.229,light+(snow?'AB':grizzly?'A3':'31'));
    wash(.55,.53,.309,.413,dark+(snow?'4A':'71'));
    wash(.433,.306,.285,.412,dark+(snow?'52':'A6'));
    wash(-.301,.288,.345,.274,dark+(snow?'51':'7D'));
    stroke([[-.563,.923,.016],[-.315,.809,.04],[-.211,.611,.041],[-.211,.517,.007]],dark+'46',.023);
    stroke([[.309,1.066,.009],[.139,.88,.045],[.157,.698,.066],[.273,.51,.009]],dark+'38',.017);
    const palette=snow?['#FFFDF4','#F9FCF4','#FFF4C4','#E8D4A2','#BCA17B','#EEE0C5','#BEA883','#8F7759']:
      grizzly?['#F9DAB4','#E0AA6D','#B2885A','#E9D1A4','#8E4B2B','#553C2C','#402614','#2A1F22']:
      ['#80675C','#654943','#786D66','#98795E','#332629','#221F1F','#191925','#181617'];
    for(let i=0;i<18908;i++){
      const x=rand()*1.94-.834,y=rand()*1.35+.02,leg=y<.442;
      const shoulder=Math.hypot((x-.31)*1.45,y-.924);
      const streak=.196*Math.sin(14*y+3*x)+.103*Math.sin(x*27-y*8.2);
      const dir=near(.25)+(leg?-1.663:x<-.4?-1.978:x>.258?-2.115:y>.835?-2.966:-2.466)+streak;
      const long=(.017+rand()*.085)*(leg?.67:1),w=.0012+rand()*.0047;
      const ink=palette[(rand()>(leg?.243:shoulder<.261?.571:y>.715?.422:.322)?4:0)+Math.floor(rand()*4)];
      c.fillStyle=ink+(snow?'2F':grizzly?'2C':'2F');
      const shade=rand();
      for(let j=0;j<2;j++){
        const a=dir+j*.062,q=long*(j?.72+.51*shade:1);
        c.beginPath();
        c.moveTo(x,y);
        c.lineTo(x-Math.sin(a)*w,y+Math.cos(a)*w);
        c.quadraticCurveTo(x+q*.39*Math.cos(a+.2),y+q*.39*Math.sin(a+.2),x+q*Math.cos(a),y+q*Math.sin(a));
        c.fill();
      }
    }
    c.restore();
  }
  // Leave the ground color visible. On a young hyena the first spots
  // are very hard to see through its chocolate coat.
  function hyena(){
    wash(-.026,.594,.533,.371,'#D6A05628');
    wash(.436,.724,.217,.271,'#D3B3792B');
    wash(-.303,.257,.179,.196,'#49302387');
    wash(.312,.267,.16,.213,'#51312586');
    // Uneven charcoal spots, concentrated on the shoulders and rump.
    const spots=[];
    for(let i=0;i<1300;i++){
      const x=-.526+rand()*1.14,y=.304+rand()*.769;
      if(x>.435&&y>.879||y>.98&&x<.19)continue;
      const h=.938+.255*(x-.154);
      const edge=y>h-.064 || y<.445 || x>.394;
      const r=(.011+rand()*.022)*(edge?.708:1.068);
      if(spots.some(([u,v,p])=>(x-u)**2+(y-v)**2<(p+r+(edge?.031:.036))**2))continue;
      spots.push([x,y,r]);
      const a=near(2.7),w=r*(.918+rand()*.43),t=r*(.737+rand()*.293);
      ellipse(x,y,w*1.16,t*1.17,a,'#51321D8C');
      ellipse(x,y,w,t,a,rand()<.36?'#402D22C9':'#241D19E4');
      for(let j=0;j<24;j++){
        const u=near(2)*w,v=near(2)*t;
        if(u*u/w/w+v*v/t/t>1.21)continue;
        ellipse(x+u*Math.cos(a)-v*Math.sin(a),y+v*Math.cos(a)+u*Math.sin(a),r*.151,r*.052,.499+near(.72),'#291E18DC');
      }
    }
    stroke([[-.345,.736,.012],[-.006,.863,.036],[.245,.92,.067],[.389,1.018,.08],[.595,1.099,.056]],'#4A352665',.012);
    for(let i=0;i<13871;i++){
      const x=-.553+rand()*1.241,y=.105+rand()*1.06,low=y<.378;
      const a=(low?-1.47:x>.325?-2.277:-2.752)+near(.601);
      const l=.003+rand()*(low?.011:.032);
      ellipse(x,y,l,.00077+rand()*.00145,a,['#21191649','#3527183F','#7D532842','#FFD89648','#E9C89142'][i%5]);
    }
  }
  // Broad, unbroken stripes on the sides with a dark spinal line.
  // The tail has its own articulated rings so the line stops at the root.
  function wildcat(){
    base('#DAC6A3','#9F9078','#766950',.142,.395);
    wash(-.12,.184,.226,.049,'#F8E6CA');
    wash(.18,.306,.107,.146,'#C79E65A8');
    wash(-.219,.262,.172,.135,'#CAB5936A');
    const band=(points,tone='#312A25D9')=>{
      stroke(points.map(([x,y,w])=>[x+.001,y,w*1.62]),'#70533555',.0018);
      stroke(points,tone,.0013);
    };
    // Back and shoulders. The height includes the distance over the top
    // of the spine in the coat projection, above the side elevation.
    band([[-.265,.358,.011],[-.206,.396,.026],[-.14,.404,.035],[.014,.392,.037],
      [.13,.397,.038],[.208,.409,.023],[.243,.411,.005]],'#2C2925');
    for(let i=0;i<9;i++){
      const x=-.213+i*.05+near(.012),q=Math.sin(i*.54),sway=x<-.105?.026:x<.071?-.013:-.042;
      const y=.202+.029*q+near(.036);
      band([[x,.395,.011],[x+sway*.41,.348+near(.016),.021],
        [x+sway-.01*q,.292,.017],[x+sway+.009,.258,.009],[x+1.29*sway,y,0]],i%4?'#3B332ED6':'#3A322EAE');
    }
    for(let i=0;i<3;i++){
      const y=.297+.024*i;
      band([[.149,y-.084,.002],[.178,y-.064,.012],[.261,y-.016,.013],[.345,y+.003,0]]);
    }
    for(const [x,a] of [[-.174,-1],[.177,1]]){
      for(let i=0;i<4;i++){
        const y=.093+i*.031,d=a*(i-1)*.009;
        band([[x-.1,y+.031,.001],[x-.038+d,y+.003,.009+i*.002],
          [x+.014+d,y-.003,.011+i*.002],[x+.077,y+.014,.002]],i?'#3B3228E6':'#534131AA');
      }
    }
    catHair(.331,false,true);
  }
  function sandCat(){
    base('#F8E8C8','#E3B574','#CE9956',.088,.313);
    wash(-.016,.111,.163,.039,'#FFFAE2');
    for(let i=0;i<6;i++){
      const x=-.161+i*.058;
      stroke([[x,.322,.007],[x-.023,.21,.016],[x-.017,.123,0]],'#82532E52',.0014);
    }
    // Sandy flanks, conspicuous black bracelets above the forefeet.
    for(const side of [-1,1])for(let i=0;i<3;i++){
      const x=side*.152,y=.075+i*.035+(side<0?.022:0);
      stroke([[x-.076,y+.011,.007],[x-.015,y,.014],[x+.022,y-.003,.019],[x+.061,y+.008,.012]],
        side===1&&i<2?'#35241E':'#73493084',.0011);
    }
    catHair(.257);
  }
  function fallow(){
    // Pale lateral line, a dark ridge above it and staggered rows of
    // creamy spots. The underlying fawn or adult fur shows through.
    wash(-.16,.71,.71,.38,'#CC71375E');
    stroke([[-.548,.672,.003],[-.331,.639,.027],[-.107,.597,.03],[.225,.589,.03],[.484,.64,0]],'#FFF5D7D9');
    stroke([[-.526,.701,.004],[-.284,.662,.016],[.012,.632,.028],[.428,.655,.007]],'#69392589');
    stroke([[-.611,1.073,.023],[-.402,1.16,.068],[.04,1.092,.06],[.449,1.138,.022]],'#46291FBD');
    for(let j=0;j<6;j++)for(let i=0;i<16;i++){
      const x=-.594+i*.074+(j%2)*.034+near(.027),y=.708+.081*j+.035*Math.sin(6*x+.43*j)+near(.03);
      if(x>.462-(j>2?(j-2)*.04:0)||rand()<.139)continue;
      const w=.014+.014*rand(),h=.011+.012*rand();
      ellipse(x,y,w*1.36,h*1.1,0,'#ECCE9B59');
      ellipse(x,y,w,h,near(.7),'#FFF8D9DF');
    }
    for(let j=0;j<12;j++){
      const x=-.562+.127*rand();
      ellipse(x,.522+.176*rand(),.017,.022,near(.394),'#FEF1CBD8');
    }
    catHair(.937);
  }
  function okapi() {
    base('#e5d8bf','#58332a','#382625',.41,1.23);
    wash(.49,1.46,.68,.88,'#462924'); wash(-.45,.92,.27,.34,'#271d1c');
    for(let i=0;i<11;i++) {
      const y=1.339-i*.071, x=-.88;
      stroke([[x,y,.048],[x+.21,y-.069,.04],[x+.399,y-.149,.031],[x+.63-i*.029,y-.183,.001]],'#f9ead0',.006);
      if(i>5) stroke([[.24,y-.08,0],[.37,y-.122,.039],[.5,y-.13,.032],[.647,y-.104,0]],'#ffedd0',.002);
    }
  }
  for (const [i,[name,[x0,y0,x1,y1]]] of Object.entries(frames).entries()) {
    c.save();
    c.translate((i%cols)*size,Math.floor(i/cols)*size);
    c.beginPath(); c.rect(0,0,size,size); c.clip();
    c.scale(size/(x1-x0),size/(y1-y0)); c.translate(-x0,-y0);
    if (name==='zebra') zebra();
    else if(name==='grevy') grevy();
    else if(name==='amur_tiger')amur();
    else if(name==='sumatran_tiger')tiger(true);
    else if(name==='guineafowl')speckles();
    else if(name==='aardwolf')aardwolf();
    else if(name==='chital')chital();
    else if(name==='gray_wolf')wolf();
    else if(name==='hyena')hyena();
    else if(name==='lion')lion();
    else if(name.endsWith('_bear'))bear(name);
    else if(name==='scottish_wildcat')wildcat();
    else if(name==='sand_cat')sandCat();
    else if(name==='fallow_deer')fallow();
    else if(name==='fishing_cat')fishingCat();
    else if (name==='tiger') tiger();
    else if (name==='giraffe') giraffe();
    else if (name==='okapi') okapi();
    else if(name==='serval'||name==='ocelot') smallCat(name==='serval');
    else if(name==='white_rhino'||name==='hippo'||name==='elephant')hide(name);
    else rosettes(name);
    // Taper into the existing foot colour below each ankle.
    const ankle=(name==='scottish_wildcat'||name==='sand_cat')?.031:(name==='serval'||name==='ocelot')?.057:name==='giraffe'?.66:(name==='zebra'||name==='grevy')?.135:name==='okapi'?.46:.09;
    const fade=c.createLinearGradient(0,ankle*.7,0,ankle*1.42);
    fade.addColorStop(0,'#000'); fade.addColorStop(1,'#0000');
    c.globalCompositeOperation='destination-out'; c.fillStyle=fade;
    c.fillRect(-2,-2,5,7);
    c.restore();
  }
  return profiles.map(([name,side,quality,levels])=>{
    const target=document.createElement('canvas');
    target.width=cols*side;target.height=sheet.height*side/size;
    const ctx=target.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(sheet,0,0,target.width,target.height);
    // WebP stores alpha losslessly. Discard only low-opacity precision,
    // preserving opaque and transparent areas exactly.
    const image=ctx.getImageData(0,0,target.width,target.height);
    for(let i=3;i<image.data.length;i+=4)image.data[i]=Math.round(image.data[i]*levels/255)*255/levels;
    ctx.putImageData(image,0,0);
    return [name,target.toDataURL('image/webp',quality)];
  });
}
