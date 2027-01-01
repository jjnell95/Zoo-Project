import { footprint } from '../core/grid.ts';
import type { Sim } from '../core/types.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { PAINTS } from '../content/paints.ts';
import type { App } from './app.ts';
import { boxOf, grow, meets, within, type Box } from './boxes.ts';
import { h } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { centreOf, iconBtn } from './parts.ts';
import { savePrefs } from './prefs.ts';

interface Sign {
  el:HTMLButtonElement;
  anchor:()=>{x:number;y:number}|undefined;
  width:number;
  height:number;
}
const PANELS='.side,.bar,.corner,.watch,.emergency:not([hidden]),.legend,.news .line,.news>.back,.build-shortcuts,.view-actions,.pop,.newex,.coach,.bubble';
const IDLE='.playing:not(.has-tool,.has-card,.has-inspect,.has-book,.touring,.following,.more-open,.routing,.shooting,.dock-open,.list-open,.scenic)';

/** Nameplates stay attached to the world through zoom and rotation.
 * While building the player needs to reach every square, so the labels
 * and view switches leave the screen together. */
export class ParkView {
  private names=h('div',{class:'place-names',role:'group','aria-label':'Places in the zoo'});
  private tours=iconBtn('tree','Walks through exhibits',()=>this.app.openWalks(),'view-trails');
  private gallery=iconBtn('wave','Enter the nearest boardwalk or gallery (Shift I)',()=>this.app.enterGallery(),'view-gallery');
  private spotlight=iconBtn('binoculars','Watch must-see animals (Shift V)',()=>this.app.spotlight(),'view-wildlife');
  private toggle=iconBtn('signpost','Place names (Z)',()=>this.toggleNames());
  private full=iconBtn('expand','Hide controls (F2)',()=>this.clear(true));
  private back=iconBtn('shrink','Show controls (F2)',()=>this.clear(false),'restore-controls');
  private signs:Sign[]=[];
  private bounds:Box[]=[];
  private previous?:Sim;
  private edits=-1;
  private age=1;
  private last='';
  private size='';
  private showing=false;
  readonly tools:HTMLElement;
  constructor(private app:App,find:()=>void){
    this.gallery.setAttribute('aria-keyshortcuts','Shift+I');
    this.gallery.hidden=true;
    this.tours.append(h('span',null,'Walks'));
    this.tours.hidden=true;
    this.spotlight.setAttribute('aria-keyshortcuts','Shift+V');
    this.spotlight.append(h('span',null,'Must-see animals'),h('b',null,'Watch'));
    this.toggle.setAttribute('aria-keyshortcuts','Z');
    this.full.setAttribute('aria-keyshortcuts','F2');
    this.back.setAttribute('aria-keyshortcuts','F2 Escape');
    this.tools=h('div',{class:'view-actions wood',role:'group','aria-label':'Park view'},
      this.spotlight,this.tours,this.gallery,iconBtn('search','Find in catalog (/)',find),this.toggle,this.full);
    app.root.append(this.names,this.tools,this.back);
  }
  get clearView(){return this.app.root.classList.contains('scenic');}
  private enabled(){
    const p=this.app.prefs.placeNames;
    return p==='on'||(p!=='off'&&!!this.app.game.sim?.state.design);
  }
  private idle(){
    const root=this.app.root;
    return root.matches(IDLE)&&!root.querySelector('.pop,.newex:not([hidden])');
  }
  toggleNames(){
    if(!this.idle())return;
    const on=!this.enabled();
    this.app.prefs.placeNames=on?'on':'off';
    savePrefs(this.app.prefs);this.app.sfx(on?'open':'close');
    this.age=1;this.frame(0);
  }
  clear(on:boolean){
    if(on&&!this.idle())return;
    const {root}=this.app;
    root.classList.toggle('scenic',on);
    this.app.sfx(on?'close':'open');
    if(!on)this.age=1;
    // Give the camera the arrow keys and Space. Tab still reaches the
    // restore button, and pressing it puts focus back on its counterpart.
    if(!on&&document.activeElement===this.back)this.full.focus({preventScroll:true});
    else if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  }
  reset(){
    this.previous=undefined;this.age=1;this.last='';this.showing=false;
    this.signs=[];this.names.replaceChildren();
    this.app.root.classList.remove('scenic');
    this.toggle.setAttribute('aria-pressed',String(this.enabled()));
  }
  private index(s:Sim){
    const app=this.app,v=app.game.view;
    this.signs=[];this.previous=s;this.edits=s.edits;
    const add=(name:string,kind:IconId,color:string,info:string,anchor:Sign['anchor'],jump:()=>void)=>{
      const el=h('button',{class:'place-name','aria-label':info,title:info,hidden:true,
        onclick:()=>{app.sfx('click');jump();}},
        h('i',null,icon(kind)),h('span',null,name));
      el.style.setProperty('--route',color);
      this.signs.push({el,anchor,width:0,height:0});
    };
    // Stations take precedence at an interchange. Lift exhibit labels
    // above the animals with a little more clearance in larger habitats.
    for(const l of s.state.transport??[])for(const [i,p] of l.stops.entries()){
      add(p.name,l.kind==='monorail'?'train':'cable',PAINTS[l.color].hex,
        'Open '+p.name+' on '+l.name,()=>v.stationPoint?.(l.id,i),()=>app.transport(l.id));
    }
    for(const e of s.state.exhibits){
      if(!e.tiles.length)continue;
      const c=centreOf(s,e),rise=clampRise(e.tiles.length);
      add(e.name,'paw','#24735b','View '+e.name,()=>v.project(c.x,c.y,rise),
        ()=>app.show({type:'exhibit',id:e.id},Math.min(30,Math.max(13,Math.sqrt(e.tiles.length)*2.15))));
    }
    const gate=s.state.buildings.find(b=>b.def==='entrance');
    if(gate){
      const def=BUILDINGS[gate.def],[a,b]=footprint(def,gate.rot);
      add('Entrance','zoo','#98532d','View the entrance',()=>v.project(gate.x+a/2,gate.y+b/2,def.height),
        ()=>app.show({type:'building',id:gate.id},14));
    }
    this.names.replaceChildren(...this.signs.map(s=>s.el));
  }
  private measure(resize:boolean){
    this.bounds=[...this.app.root.querySelectorAll(PANELS)].map(el=>el.getBoundingClientRect())
      .filter(r=>r.width&&r.height).map(r=>grow(boxOf(r),6));
    if(resize){
      for(const sign of this.signs)sign.el.hidden=false;
      for(const sign of this.signs){
        sign.width=sign.el.offsetWidth;sign.height=sign.el.offsetHeight;
      }
    }
    this.age=0;
  }
  frame(dt:number){
    const app=this.app,s=app.sim(),on=this.enabled();
    this.age+=dt;
    const walks=s.state.exhibits.length>0;
    if(this.tours.hidden===walks)this.tours.hidden=!walks;
    const hasGallery=s.state.exhibits.some(e=>e.aviary||e.gallery);
    if(this.gallery.hidden===hasGallery)this.gallery.hidden=!hasGallery;
    if(this.spotlight.hidden===!!s.state.animals.length)this.spotlight.hidden=!s.state.animals.length;
    if(this.toggle.getAttribute('aria-pressed')!==String(on))this.toggle.setAttribute('aria-pressed',String(on));
    const show=on&&this.idle()&&app.overlay()==='none';
    if(!show){
      if(!this.names.hidden)this.names.hidden=true;
      this.showing=false;return;
    }
    if(this.names.hidden)this.names.hidden=false;
    const changed=this.previous!==s||this.edits!==s.edits;
    if(changed)this.index(s);
    const r=app.root.getBoundingClientRect(),view=app.game.view;
    // Two points capture the actual zoom and rotation, including the
    // intermediate frames as the camera swings round a corner.
    const a=view.project(0,0),b=view.project(1,0);
    const size=[r.width,r.height,devicePixelRatio,document.documentElement.classList.contains('mm-large')].join('/');
    const stamp=[size,a.x,a.y,b.x,b.y].join('/');
    if(this.showing&&!changed&&stamp===this.last&&this.age<.24)return;
    const resize=changed||size!==this.size;
    if(!this.showing||resize||this.age>=.24)this.measure(resize);
    this.last=stamp;this.size=size;this.showing=true;
    const page=grow(boxOf(r),-6),taken=this.bounds.slice();
    const limit=Math.min(10,Math.max(2,Math.floor(r.width*r.height/114000)));
    const visible=new Map<HTMLButtonElement,string>();
    for(const {el,anchor,width,height} of this.signs){
      if(visible.size===limit)break;
      const position=anchor();
      if(!position)continue;
      const x=Math.round(position.x-width/2),y=Math.round(position.y-height-14);
      const box={l:x,t:y,r:x+width,b:y+height+14};
      if(!within(box,page)||taken.some(a=>meets(a,box)))continue;
      taken.push(grow(box,6));
      visible.set(el,'translate('+Math.round(x-r.left)+'px,'+Math.round(y-r.top)+'px)');
    }
    // Batch DOM writes after projecting the last point. No need to lay
    // out offscreen signs again until an edit or a viewport change.
    for(const {el} of this.signs){
      const transform=visible.get(el);
      if(!!transform===el.hidden)el.hidden=!transform;
      if(transform&&el.style.transform!==transform)el.style.transform=transform;
    }
  }
}
const clampRise=(area:number)=>Math.max(1.65,Math.min(4.5,Math.sqrt(area)*.35));
