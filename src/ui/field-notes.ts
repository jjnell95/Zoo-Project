import { SPECIES } from '../content/species.ts';
import { FIELD_TOTAL, momentOf } from '../core/field-moments.ts';
import type { Animal } from '../core/types.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { icon } from './icons.ts';
import { iconBtn } from './parts.ts';

const PAGE=12;
const needs={
  dance:'Choose an adult with an unrelated mate and an open patch of grass.',
  shoal:'Keep at least three healthy koi together with room to turn.',
  observe:'Try an adult of this species.',
  climb:'Connect the climbing poles to a platform.',
  breach:'Leave a long stretch of open water.',
  walkBed:'Leave room to walk on the sand.',
  forage:'Place green star polyps on the reef floor.',
  current_jet:'Place a water jet with room to swim.',
  plankton_spring:'Place a plankton spring with room to swim.',
};

/** Use the same animals and invitation controls as the camera. A large
 * collection only needs a dozen portraits on screen at a time. */
export class FieldNotes {
  readonly panel=h('article',{class:'wild-notes',id:'wild-notes',hidden:true,'aria-label':'Field notes'});
  get stars(){return this.app.fieldStars;}
  private page=0;
  private focus='';
  private drawn='';
  private refreshOffer?:()=>void;

  constructor(private app:App,private close:()=>void,private jump:(id:number)=>void){}

  reset(){
    this.focus=this.drawn='';
    this.refreshOffer=undefined;
    this.panel.replaceChildren();
  }

  // A performance can start while the book is open. Keep the same button
  // and the same page of portraits as the animal becomes available again.
  private offer(a:Animal,key:string,name:string,ask:()=>void){
    const sim=this.app.sim(),game=this.app.game;
    let checked='',waiting='',shown='';
    const button=h('button',{class:'wild-try','aria-live':'polite',onclick:()=>{
      if(waiting){
        // On a phone the notebook covers the usual Play control.
        if(!game.speed()&&!sim.state.planning)game.togglePause();
        refresh();
      }else if(refresh())ask();
    }});
    const refresh=()=>{
      const now=sim.state.tick+'/'+sim.edits;
      if(checked!==now){
        checked=now;
        const quote=sim.preview({type:'animalActivity',id:a.id,key});
        waiting=quote.ok?'':quote.reason||'Wait a moment.';
      }
      const play=!!waiting&&!game.speed()&&!sim.state.planning;
      const label=waiting?(play?'Play · ':'')+waiting:'Invite · '+name;
      if(shown!==label){
        shown=label;
        button.classList.toggle('waiting',!!waiting);
        button.disabled=!!waiting&&!play;
        button.title=waiting?label:'Invite '+a.name+' to '+name.toLowerCase();
        fill(button,icon(waiting?play?'play':'clock':'paw'),label);
      }
      return !waiting;
    };
    this.refreshOffer=refresh;
    refresh();
    return button;
  }

  show(a:Animal,title:string,route:readonly Animal[],activities:HTMLElement){
    if(this.panel.hidden)return;
    const focus=a.id+' '+title;
    const pages=Math.ceil(route.length/PAGE);
    if(focus!==this.focus){
      this.focus=focus;
      this.page=Math.max(0,Math.floor(route.indexOf(a)/PAGE));
      this.panel.scrollTop=0;
    }
    this.page=Math.min(this.page,pages-1);
    const first=this.page*PAGE,stops=route.slice(first,first+PAGE);
    const moment=momentOf(a.species);
    const option=moment&&[...activities.querySelectorAll('option')].find(o=>o.value===moment[0]);
    const name=option?.label;
    const key=[focus,this.stars.count,first,route.length,name,...stops.map(s=>s.id)].join('/');
    if(this.drawn===key){this.refreshOffer?.();return;}
    this.drawn=key;
    this.refreshOffer=undefined;
    const sp=SPECIES[a.species],earned=this.stars.has(a.species);
    const turn=(offset:number)=>{
      this.page=(this.page+offset+pages)%pages;
      this.show(a,title,route,activities);
    };

    const ask=()=>{
      const menu=activities.querySelector('select');
      // Aging or a new sibling may have replaced the activity menu.
      if(!menu||!moment||![...menu.options].some(o=>o.value===moment[0]))return;
      menu.value=moment[0];
      menu.dispatchEvent(new Event('change',{bubbles:true}));
      this.close();
      activities.querySelector('button')?.click();
    };
    const count=this.stars.count+' / '+FIELD_TOTAL;
    const goal=moment&&h('section',{class:'wild-goal'+(earned?' earned':'')},
      h('header',null,icon('star'),h('strong',null,moment[1]),
        h('small',{title:'Field stars collected in this browser'},count)),
      earned?h('small',null,'Star collected! A stamp is ready for your postcards.'):
        name?this.offer(a,moment[0],name,ask):h('small',null,needs[moment[0]]));
    const turnPage=pages>1&&h('div',{class:'wild-pager'},
      iconBtn('left','Previous page of animals',()=>turn(-1)),this.page+1+' / '+pages,
      iconBtn('right','Next page of animals',()=>turn(1)));
    const tray=route.length>1&&h('section',{class:'wild-list'},
      h('header',null,h('strong',null,title),turnPage),
      h('div',{class:'wild-stops',role:'group','aria-label':'Choose an animal'},
        stops.map(stop=>{
          const species=SPECIES[stop.species].name,star=this.stars.has(stop.species);
          const label=species+' · '+stop.name+(star?' · Star collected':'');
          return h('button',{title:label,'aria-label':label,'aria-current':stop===a?'true':undefined,
            onclick:()=>this.jump(stop.id)},this.app.portrait('species',stop.species),star&&icon('star'));
        })));
    const facts=h('section',{class:'wild-facts'},
      h('div',null,h('b',null,sp.name),iconBtn('close','Close field notes',this.close)),
      h('em',null,sp.latin),h('p',null,sp.fact));
    fill(this.panel,facts,goal,tray);
  }
}
