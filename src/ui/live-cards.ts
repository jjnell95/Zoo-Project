import type { Ref, Sim } from '../core/types.ts';
import type { App } from './app.ts';
import { BUILDINGS } from '../content/index.ts';
import { h,Binds,isPhone } from './dom.ts';
import { icon } from './icons.ts';
import { frontOpen,mealsLeft } from './parts.ts';
import { actWord,plural } from './text.ts';
import './live-cards.css';

const keyOf=(r:Ref)=>r.type+'-'+r.id;
export function cardStatus(s:Sim,r:Ref){
  const d=s.d.byId;
  if(r.type==='animal'){
    const a=d.animal(r.id);if(!a)return;
    const alert=a.escaped?'Loose':a.sick??(a.hunger<35?'Hungry':a.health<60?'Low health':'');
    return {name:a.name,alert:!!alert,text:(alert||actWord(a.act,a.species))+' · '+Math.round(a.happiness)+'% happy',
      detail:Math.round(a.hunger)+'% full · '+Math.round(a.health)+'% health',kind:'species' as const,id:a.species};
  }
  if(r.type==='exhibit'){
    const e=d.exhibit(r.id);if(!e)return;
    const herd=s.d.animalsIn(e.id),ill=herd.filter(a=>a.sick).length;
    return {name:e.name,alert:!!ill||e.dirt>=45||!!herd.length&&e.food<=.05||e.tank&&e.waterQuality<55,
      text:plural(herd.length,'animal')+' · '+(ill?ill+' sick':e.tank&&e.waterQuality<55?'Poor water':Math.round(100-e.dirt)+'% clean'),
      detail:mealsLeft(e,true)+(e.tank?' · Water '+Math.floor(e.waterQuality)+'%':''),
      kind:herd.length?'species' as const:undefined,id:herd[0]?.species};
  }
  if(r.type==='building'){
    const b=d.building(r.id);if(!b)return;
    const def=BUILDINGS[b.def],access=frontOpen(s,b),bin=def.role==='bin';
    const main=!access?'No access':!b.open?'Closed':bin?Math.round(b.litterLoad)+'% full':def.serveTicks?plural(b.used,'guest')+' served':Math.round(b.condition)+'% condition';
    const detail=def.serveTicks?b.queue+' in line':def.needsPath?(access?'Connected':'Check the door'):'X '+(b.x+1)+' · Y '+(b.y+1);
    return {name:b.facade?.sign||def.name,alert:!access||!b.open||bin&&b.litterLoad>=80,text:main,detail,kind:'building' as const,id:b.def};
  }
}

/** One watch list per open zoo. Keep references only. Inspect and
 * unpin work from the keyboard even after the named entity disappears. */
export class LiveCards{
  private refs:Ref[]=[];
  private binds=new Binds();
  private expanded=true;
  private readonly count=h('span');
  private readonly alert=h('span',{class:'lc-alert'});
  private readonly list=h('div',{class:'lc-list'});
  private readonly button=h('button',{class:'lc-toggle','aria-expanded':'true',
    onclick:()=>this.expand(!this.expanded)},icon('pin'),this.count,this.alert);
  readonly el=h('aside',{class:'live-cards','aria-label':'Live cards',hidden:true},this.button,this.list);
  constructor(private app:App){
    this.binds.list(this.list,()=>this.refs,keyOf,(get,b)=>{
      const r=get(),sim=app.sim();
      const first=cardStatus(sim,r)!;
      const picture=first.kind?app.portrait(first.kind,first.id):icon('yard');
      let status=first;
      b.add(()=>{status=cardStatus(sim,r)??status;});
      const show=b.attr(h('button',{class:'lc-show',onclick:()=>{
        if(!cardStatus(sim,r)){this.update();return;}
        if(isPhone())this.expand(false);
        app.show(r, r.type==='exhibit'?19:10,'now');
        document.querySelector<HTMLElement>('.inspect:not([hidden])')?.focus({preventScroll:true});
      }},picture,h('span',null,b.text(h('b'),()=>status.name),b.text(h('small'),()=>status.text),b.text(h('small'),()=>status.detail))),
        'aria-label',()=>'Inspect '+status.name);
      const remove=b.attr(h('button',{class:'lc-remove',onclick:()=>this.toggle(r,true)},icon('close')),'aria-label',()=>'Unpin '+status.name);
      return b.cls(h('div',{class:'lc-card'},show,remove),'attention',()=>status.alert);
    });
    this.el.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&this.expanded){this.expand(false);this.button.focus();e.stopPropagation();}
    });
  }
  private expand(value:boolean){
    this.expanded=value;this.button.setAttribute('aria-expanded',String(value));this.list.hidden=!value;
  }
  reset(){this.refs=[];this.expand(true);this.update();}
  private has(r:Ref){return this.refs.some(q=>keyOf(q)===keyOf(r));}
  private toggle(r:Ref,fromCard=false){
    const app=this.app;
    if(this.has(r))this.refs=this.refs.filter(q=>keyOf(r)!==keyOf(q));
    else{
      if(this.refs.length>=4){
        this.expand(true);
        app.toast('Four cards are pinned. Unpin one to add another.','info');return;
      }
      this.refs.push({...r});this.expand(!isPhone());
    }
    this.update();
    if(fromCard){
      const next=this.refs.length?this.button:app.root.querySelector<HTMLElement>('.lc-pin, .cell-animals');
      next?.focus({preventScroll:true});
    }
  }
  pin(r:Ref|null,b:Binds){
    if(!r||!['animal','exhibit','building'].includes(r.type))return null;
    const label=()=>this.has(r)?'Unpin live card':'Pin live card';
    const el=h('button',{class:'head-b lc-pin',onclick:()=>{this.toggle(r);b.update();}},icon('pin'));
    b.attr(el,'title',label);b.attr(el,'aria-label',label);
    return b.attr(el,'aria-pressed',()=>String(this.has(r)));
  }
  update(){
    let n=0;
    if(this.refs.length)this.refs=this.refs.filter(r=>{
      const status=cardStatus(this.app.sim(),r);
      if(status?.alert)n++;
      return !!status;
    });
    const quantity=this.refs.length;
    const title='Pinned · '+quantity,notice=n?'! '+n:'';
    if(this.count.textContent!==title)this.count.textContent=title;
    if(this.alert.textContent!==notice)this.alert.textContent=notice;
    this.alert.hidden=!n;this.el.hidden=!quantity;
    this.binds.update();
  }
}
