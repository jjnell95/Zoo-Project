import { FIELD_TOTAL } from '../core/field-moments.ts';
import { columns, side } from './art/index.ts';

type Portrait={image:HTMLImageElement;index:number};
const circle=Math.PI*2;

/** The margin and the stamp are outside the photograph, in thousandths
 * of its width. An earned seal travels with the exported JPEG. */
export function fieldStamp(c:CanvasRenderingContext2D,w:number,h:number,portrait:Portrait,
  moment:string,marine:boolean,complete:boolean){
  c.save();
  c.scale(w/1000,w/1000);
  const bottom=h*1000/w,ink=marine?'#12495d':'#17533c';
  c.strokeStyle=complete?'#ab6418':ink;
  c.lineWidth=2.5;
  c.strokeRect(-12,-12,1024,bottom+158);
  c.strokeStyle='#ca903d';
  c.lineWidth=1;
  c.strokeRect(-8,-8,1016,bottom+150);

  // Two rows of perforations and a fine gilt line echo a postage stamp.
  c.translate(668,bottom+12);
  const paper=c.createLinearGradient(0,0,330,0);
  paper.addColorStop(0,ink);
  paper.addColorStop(1,marine?'#217990':'#41814a');
  c.fillStyle=paper;c.fillRect(0,0,330,120);
  c.fillStyle='#fff5d8';c.beginPath();
  for(let x=5;x<330;x+=10)for(const y of [0,120]){
    c.moveTo(x+2.4,y);c.arc(x,y,2.4,0,circle);
  }
  for(let y=5;y<120;y+=10)for(const x of [0,330]){
    c.moveTo(x+2.4,y);c.arc(x,y,2.4,0,circle);
  }
  c.fill();
  c.lineWidth=1.5;c.strokeStyle='#e8c575';c.strokeRect(7,7,316,106);
  c.save();c.beginPath();c.rect(8,8,314,104);c.clip();
  c.lineWidth=2;c.strokeStyle='#fff8c52e';
  if(marine){
    for(let y=67;y<170;y+=10){
      c.beginPath();c.moveTo(0,y);
      c.bezierCurveTo(110,y+73,208,y-77,338,y-47);c.stroke();
    }
  }else{
    for(let k=0;k<15;k++){
      c.beginPath();c.moveTo(342,124);
      c.quadraticCurveTo(255-10*k,112-3*k,63+24*k,124-13*k);c.stroke();
    }
  }
  c.restore();

  function star(x:number,y:number,r:number){
    c.beginPath();
    for(let k=0;k<10;k++){
      const angle=k*circle/10,d=k%2?r*.5:r;
      c.lineTo(x+Math.sin(angle)*d,y-Math.cos(angle)*d);
    }
    c.closePath();c.fillStyle='#ffcf62';c.fill();
    c.strokeStyle='#fff2b3';c.lineJoin='round';c.lineWidth=1.5;c.stroke();
  }
  const cx=271,cy=60;
  c.fillStyle='#fff8d8';c.beginPath();c.arc(cx,cy,46,0,circle);c.fill();
  c.lineWidth=3;c.strokeStyle='#eabd60';c.stroke();
  const {image,index}=portrait;
  c.drawImage(image,index%columns*side,Math.floor(index/columns)*side,side,side,cx-42,cy-42,84,84);
  star(40,39,17);
  if(complete){star(234,91,10);star(251,99,8);star(270,102,7);}
  c.fillStyle='#ffe9a3';c.font='700 24px Signika, sans-serif';
  c.fillText(complete?'ALL '+FIELD_TOTAL+' STARS':'FIELD STAR',64,47,146);
  c.fillStyle='#fff9e7';c.font='400 27px "Lilita One", sans-serif';
  c.fillText(moment,25,89,190);
  c.restore();
}
