import * as THREE from 'three';
import type { Stage } from '../view.ts';
import { GLYPH } from '../view-faces.ts';

// On a software adapter, sending an already shaded picture AND a float
// depth texture through another software GPU is often more expensive than
// all the geometry. Present the pixels directly when no WebGL overlays are
// required. Keep the game's one input canvas, coordinate system and camera.
export class Display {
  private context?: CanvasRenderingContext2D|null;
  private source?:HTMLCanvasElement;
  private point=new THREE.Vector3();
  show(source:HTMLCanvasElement, bytes:Uint8ClampedArray<ArrayBuffer>, s:Stage) {
    if (this.context===undefined) {
      if(source.id!=='c'||!source.isConnected)return false;
      const canvas=source.ownerDocument.createElement('canvas');
      canvas.setAttribute('aria-hidden','true');
      canvas.className='park-pixels';
      canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;transform:scaleY(-1)';
      this.context=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
      if(!this.context)return false;
      this.source=source;
      source.after(canvas);
    }
    const ctx=this.context;
    if(!ctx)return false;
    const {width:w,height:h}=source, {canvas}=ctx;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    if (canvas.hidden)canvas.hidden=false;
    if(!source.classList.contains('park-input'))source.classList.add('park-input');
    ctx.putImageData(new ImageData(bytes,w,h),0,0);
    const mesh=s.faces.bubbles;
    if(mesh.visible) {
      const g=mesh.geometry as THREE.InstancedBufferGeometry, d=g.attributes.aAt.array;
      for(let i=0;i<g.instanceCount*8;i+=8) {
        const at=this.point.set(d[i],d[i+1],d[i+2]).project(s.rig.camera);
        const x=Math.floor((at.x+1)*w/2),y=Math.floor((at.y+1)*h/2)+d[i+3], r=d[i+5];
        if(x<-r||x>w+r||y<-r||y>h+r)continue;
        ctx.save();
        ctx.translate(x,y);ctx.scale(r/12,-r/12);
        ctx.globalAlpha=d[i+6];glyph(ctx,d[i+4]);ctx.restore();
      }
    }
    return true;
  }
  /** A save-slot picture can use the park already on screen. Avoid a
   * second full WebGL render just to downsample it to a thumbnail. */
  thumbnail(){
    const source=this.context?.canvas;
    if(!source||source.hidden||!source.width||!source.height)return '';
    const tiny=source.ownerDocument.createElement('canvas');
    tiny.width=240; tiny.height=150;
    const ctx=tiny.getContext('2d');
    if(!ctx)return '';
    const scale=Math.max(240/source.width,150/source.height);
    const w=source.width*scale,h=source.height*scale;
    ctx.translate(120,75);ctx.scale(1,-1);
    ctx.drawImage(source,-w*.5,-h*.5,w,h);
    return tiny.toDataURL('image/jpeg',.8);
  }
  hide(){
    const dest=this.context?.canvas;
    if(dest&&!dest.hidden){
      dest.hidden=true;
      this.source?.classList.remove('park-input');
    }
  }
  dispose(){this.hide();this.context?.canvas.remove();this.context=undefined;this.source=undefined;}
}

/** Match the expressions and need indicators in view-faces. */
function glyph(c:CanvasRenderingContext2D,n:number) {
  const circle=(x:number,y:number,r:number,fill:string)=>{
    c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  };
  c.lineJoin='round';c.lineCap='round';c.lineWidth=1.8;
  if(n<=GLYPH.frown) {
    const smile=n===GLYPH.smile, ink=smile?'#1b5011':'#891d19';
    circle(0,1,12.5,'#0004');circle(0,0,12,ink);circle(0,0,10.4,smile?'#83df40':'#fb6652');
    circle(-3.6,-2.7,1.7,ink);circle(3.6,-2.7,1.7,ink);
    c.strokeStyle=ink;c.beginPath();
    c.moveTo(-5,smile?2:5);c.quadraticCurveTo(0,smile?9:-1,5,smile?2:5);c.stroke();return;
  }
  circle(0,-1,12,'#59371f');circle(0,-1,10.8,'white');
  c.beginPath();c.moveTo(-2.6,7);c.lineTo(0,12);c.lineTo(2.6,7);c.fill();
  if(n===GLYPH.heart) {
    c.fillStyle='#ee3154';c.beginPath();c.moveTo(0,5.4);
    c.bezierCurveTo(-13,-4,-3,-10,0,-5);c.bezierCurveTo(3,-10,13,-4,0,5.4);c.fill();
  } else if(n===GLYPH.food) {
    circle(0,-1,6,'#eaa03f');c.fillStyle='#804523';c.fillRect(-7,-2,14,3);
    c.fillStyle='#53ae43';c.fillRect(-6,1,12,1.8);
  } else if(n===GLYPH.drink) {
    c.strokeStyle='#da3932';c.beginPath();c.moveTo(0,0);c.lineTo(2,-7);c.lineTo(5,-8);c.stroke();
    c.fillStyle='#3189d2';c.fillRect(-5,-4,10,9);c.fillStyle='#97e0f7';c.fillRect(-6,-4,12,2);
  } else {
    const wc=n===GLYPH.restroom;
    c.fillStyle=wc?'#266eb7':'#664cad';c.font='bold 9px sans-serif';c.textAlign='center';
    c.fillText(wc?'WC':'Zz',0,2);
  }
}
