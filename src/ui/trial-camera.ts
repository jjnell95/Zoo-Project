import type { Pick, View } from '../core/types.ts';

/** The transparent surface above the exhibit takes every gesture, keeping
 * both camera movements and clicks out of the construction tools. */
export function trialCamera(panel:HTMLElement,view:View,tracking:()=>boolean,tap:(hit:Pick)=>void){
  const pointers=new Map<number,[number,number]>();
  let pinch=0,moved=false;
  panel.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    view.zoomBy(Math.exp(-Math.max(-160,Math.min(160,e.deltaY))*.0019),e.clientX,e.clientY);
  },{passive:false});
  function distance(){
    const [a,b]=pointers.values();
    return a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):0;
  }
  panel.onpointerdown=e=>{
    if(e.target!==panel||e.button!==0)return;
    panel.focus({preventScroll:true});
    panel.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    pinch=distance();
    moved=pointers.size>1;
  };
  panel.onpointermove=e=>{
    const p=pointers.get(e.pointerId);
    if(!p)return;
    const dx=e.clientX-p[0],dy=e.clientY-p[1];
    if(!moved&&dx*dx+dy*dy<25)return;
    moved=true;
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    if(pointers.size===1){
      if(tracking())view.orbit(dx,dy);
      else view.pan(dx,dy);
    }else{
      const d=distance();
      if(pinch>4&&d>4)view.zoomBy(d/pinch);
      pinch=d;
    }
  };
  panel.onpointerup=e=>{
    if(!pointers.delete(e.pointerId)||moved)return;
    tap(view.pick(e.clientX,e.clientY));
  };
  panel.onlostpointercapture=panel.onpointercancel=e=>{pointers.delete(e.pointerId);};
}
