// Original side elevations for the animal rigs. Rebuild the plate with
// CHROMIUM_PATH=/usr/bin/chromium node tools/patterns.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)('playwright');
const meta = await build({entryPoints: ['src/render/patterns.ts'], bundle: true, format: 'esm', write: false});
const { PATTERNS, PATTERN_SIDE, PATTERN_COLS } = await import('data:text/javascript;base64,' + Buffer.from(meta.outputFiles[0].text).toString('base64'));
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
try {
  const page = await browser.newPage();
  const bytes = await page.evaluate(draw, {frames: PATTERNS, size: PATTERN_SIDE, cols: PATTERN_COLS});
  writeFileSync('src/render/patterns.webp', Buffer.from(bytes.split(',')[1], 'base64'));
} finally { await browser.close(); }

function draw({frames, size, cols}) {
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

  function tiger() {
    const k = '#281c18';
    base('#fce6c4','#dd8132','#9f4821',.43,1.16);
    wash(-.53,.29,.18,.61,'#ce6d21'); wash(.52,.36,.23,.64,'#d97020');
    wash(.88,1.07,.3,.32,'#dd7832'); wash(0,.48,.44,.14,'#fffdf4');
    wash(-.2,.55,.23,.12,'#fffcf5'); wash(.67,.61,.13,.21,'#fffae1');
    for(const [i,x] of [-.78,-.704,-.61,-.49,-.397,-.268,-.182,-.04,.033,.184,.306,.403,.492,.6,.702,.779,.855,.945].entries()) {
      const run = i<4? .21 : i>11 ? .21 : .35;
      const w=.039+near(.022), h=1.033+near(.062)+(i>13?.15:0);
      const dx=.07+near(.083), b=h-run-near(.136);
      stroke([[x-.04,h+.12,w*.8],[x,h,w],[x+.036,h-.1,w*.92],[x+dx,h-.185,w*.86],
        [x+dx-.033,mix(h-.185,b,.58),w*.57],[x+dx-.065,b,0]],k,.007);
      if (i%3===1) stroke([[x+dx,h-.16,w*.51],[x+dx+.036,h-.24,w*.56],[x+dx+.052,h-.302,.001]],k,.006);
      if(i>3 && i<12 && i%2) stroke([[x+.008,b+.16,0],[x-.018,b+.021,.016],[x-.054,b-.04,.026],[x-.1,b-.09,.003]],k,.005);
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
    const dark=snow?'#48413d':'#261d19';
    const d=(cheetah?.057:cloud?.125:jag?.106:snow?.115:.096)*h/.75;
    const col=snow?'#d6d2c7':cheetah?'#dcab56':cloud?'#aa895d':jag?'#dd9539':'#d79c46';
    base('#fff8ea',col,snow?'#918e88':cloud?'#735139':'#ad6628',h*.41,h*1.14);
    for (let s of [-1,1]) wash(s*h*.56,h*.39,h*.25,h*.43,col);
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
        ellipse(0,0,r,r,0,snow?'#afa99c':cloud?'#674426':jag?'#c67424':'#b5742a');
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
    else if (name==='tiger') tiger();
    else if (name==='giraffe') giraffe();
    else if (name==='okapi') okapi();
    else if(name==='serval'||name==='ocelot') smallCat(name==='serval');
    else rosettes(name);
    // Taper into the existing foot colour below each ankle.
    const ankle=(name==='serval'||name==='ocelot')?.057:name==='giraffe'?.66:(name==='zebra'||name==='grevy')?.135:name==='okapi'?.46:.09;
    const fade=c.createLinearGradient(0,ankle*.7,0,ankle*1.42);
    fade.addColorStop(0,'#000'); fade.addColorStop(1,'#0000');
    c.globalCompositeOperation='destination-out'; c.fillStyle=fade;
    c.fillRect(-2,-2,5,7);
    c.restore();
  }
  return sheet.toDataURL('image/webp',.95);
}
