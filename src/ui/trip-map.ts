import type { World } from '../core/types.ts';
import type { MapView } from './network-map.ts';
import { idx, tx, ty } from '../core/grid.ts';
import { along, sectionOf } from '../core/track.ts';
import { timetable } from '../core/transport.ts';
import type { TripLeg } from '../sim/trip.ts';
import { PAINTS } from '../content/paints.ts';

type Point={x:number;y:number};
const at=(w:World,t:number)=>({x:tx(w,t)+.5,y:ty(w,t)+.5});
const svg=<K extends keyof SVGElementTagNameMap>(tag:K,cls='')=>{
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  if(cls)node.setAttribute('class',cls);
  return node;
};
const coordinates=(w:World,leg:TripLeg)=>{
  if(leg.kind==='walk')return leg.tiles.map(t=>at(w,t));
  const pts=[at(w,leg.tiles[0])], table=timetable(w,leg.line);
  for(let i=1;i<leg.stops.length;i++){
    const from=leg.stops[i-1],to=leg.stops[i],j=sectionOf(leg.line,from,to);
    const section=table.tracks[j], n=Math.max(1,Math.ceil(section.length/1.6));
    for(let k=1;k<=n;k++)pts.push(along(section,from===j?k/n:1-k/n));
  }
  return pts;
};

/** Draw over the park so even short walks under elevated track stay visible. */
export class TripMap {
  readonly el=svg('svg','tr-trip-map');
  private stamp='';
  private segments:{points:Point[];group:SVGGElement;edge:SVGPolylineElement;line:SVGPolylineElement}[]=[];
  private pins:{pos:Point;mark:SVGGElement}[]=[];
  constructor(private camera:()=>MapView,private world:World) {
    this.el.setAttribute('aria-hidden','true');
  }
  show(from:number,to:number,legs:TripLeg[]){
    this.el.replaceChildren();this.stamp='';this.pins=[];
    const w=this.world;
    this.segments=legs.map(leg=>{
      const group=svg('g',leg.kind),edge=svg('polyline','edge'),line=svg('polyline','line');
      if(leg.kind==='ride')group.style.setProperty('--tint',PAINTS[leg.line.color].hex);
      group.append(edge,line);this.el.append(group);
      return {points:coordinates(w,leg),group,edge,line};
    });
    const mark=(tile:number,letter:string)=>{
      if(tile<0)return;
      const mark=svg('g','endpoint'),medal=svg('circle'),label=svg('text');
      medal.setAttribute('r','13');label.setAttribute('y','5');label.textContent=letter;
      mark.append(medal,label);this.el.append(mark);this.pins.push({pos:at(w,tile),mark});
    };
    mark(from,'A');if(to!==from)mark(to,'B');
    this.frame();
  }
  focus(leg=-1) {
    const tiles:number[]=[];
    this.segments.forEach((s,i)=>{
      const on=leg<0||leg===i;
      s.group.classList.toggle('dim',!on);
      if(on)for(const p of s.points)tiles.push(idx(this.world,Math.floor(p.x),Math.floor(p.y)));
    });
    if(!tiles.length)for(const {pos} of this.pins)tiles.push(idx(this.world,Math.floor(pos.x),Math.floor(pos.y)));
    return tiles;
  }
  frame(){
    const view=this.camera(),{x,y,zoom,rot}=view.center();
    const key=[x,y,zoom,rot,innerWidth,innerHeight].join('/');
    if(this.stamp===key)return;
    this.stamp=key;
    const project=(p:Point)=>{
      const q=view.project(p.x,p.y,.12);
      return Math.round(q.x)+','+Math.round(q.y);
    };
    for(const {points,line,edge} of this.segments){
      const text=points.map(project).join(' ');
      line.setAttribute('points',text);edge.setAttribute('points',text);
    }
    for(const {pos,mark} of this.pins)mark.setAttribute('transform','translate('+project(pos)+')');
  }
}
