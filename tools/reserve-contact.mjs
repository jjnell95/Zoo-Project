// Render a contact sheet from the original game snapshots. No art substitutes.
import {readFileSync,writeFileSync} from 'node:fs';
import {launch} from './release-browser.mjs';
const dir=process.argv[2]||'.tmp/actions';
const shots=JSON.parse(readFileSync(dir+'/index.json','utf8'));
const rows=[
  ['Humboldt penguin','Below the surface','Breaking clear','01-below-surface','02-porpoising'],
  ['Lowland tapir','On a forest slope','Wading in','03-bank','04-pool'],
  ['Tufted capuchin','A treat rolls out','Turning it over','05-barrel','06-kernel'],
  ['Black howler monkey','A call from the clearing','Across the canopy','07-call','08-canopy'],
  ['Atlantic horseshoe crab','Jointed shield','Walking on the sand','09-shield','10-bottom'],
  ['Quetzalcoatlus','Folded wings','Crossing the clearing','11-folded','13-crossing'],
];
const frames=rows.flatMap(r=>r.slice(3).map(name=>({...shots.find(q=>q.name===name),src:'data:image/jpeg;base64,'+readFileSync(dir+'/'+name+'.jpg').toString('base64')})));
const browser=await launch(),page=await browser.newPage({offline:true});
try{
  const data=await page.evaluate(async({frames,rows})=>{
    const sheet=document.createElement('canvas');
    const margin=52,gap=18,w=690,h=431;
    sheet.width=margin*2+w*2+gap;sheet.height=205+rows.length*(h+140)+34;
    const g=sheet.getContext('2d');
    g.fillStyle='#f6f3e6';g.fillRect(0,0,sheet.width,sheet.height);
    g.fillStyle='#16382f';g.fillRect(0,0,sheet.width,177);
    g.font='bold 21px Arial';g.fillStyle='#ebc277';g.fillText('ZOO DIRECTOR    /    WILDLIFE CAMERA',margin,58);
    g.font='bold 62px Georgia, serif';g.fillStyle='#fffaf0';g.fillText('A day among the new arrivals',margin,133);
    g.imageSmoothingQuality='high';
    for(const [i,r] of rows.entries()){
      const y=205+i*(h+140);
      g.font='bold 37px Georgia, serif';g.fillStyle='#1b4134';
      g.fillText(r[0],margin,y+48);
      for(let j=0;j<2;j++){
        const at=frames[2*i+j],img=new Image();img.src=at.src;await img.decode();
        const x=margin+j*(w+gap);
        g.drawImage(img,x,y+70,w,h);
        g.fillStyle='#174436';g.font='bold 22px Arial';g.fillText(r[j+1],x,y+h+107);
        g.fillStyle='#506054';g.font='19px Arial';g.textAlign='right';
        g.fillText('Tick '+at.tick,x+w,y+h+107);g.textAlign='left';
      }
    }
    return sheet.toDataURL('image/jpeg',.951);
  },{frames,rows});
  writeFileSync(dir+'/Wildlife-in-motion.jpg',Buffer.from(data.split(',')[1],'base64'));
}finally{await browser.close();}

