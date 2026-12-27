import { SPECIES } from '../content/index.ts';
import type { Animal, AnimalStudy, Sim, SpeciesId } from '../core/types.ts';
import { api } from './simapi.ts';
import { colorIndex, colorsFor } from '../core/animal-colors.ts';
import { hatches, youngWord } from '../sim/animal-names.ts';
import type { App } from './app.ts';
import { h } from './dom.ts';
import { icon } from './icons.ts';
import { btn, iconBtn } from './parts.ts';
import { BIOME, cap } from './text.ts';
import { modelTable } from './model-table.ts';

export interface StudyOptions {
  color?:number;
  sex?:'m'|'f';
  family?:boolean;
  young?:boolean;
  group?:number;
  choose?:(color:number|undefined)=>void;
}
export const sitter=(id:SpeciesId,sex:'m'|'f',young:boolean,color?:number)=>
  !color && sex==='m' && !young && id!=='anglerfish' ? id : [id,sex,young?'young':'adult',color??0].join(':');

export const residentSitter=(s:Sim,a:Animal)=>sitter(a.species,a.sex,!api.isAdult(s,a),colorIndex(a));

export function animalTable(app:App,look:AnimalStudy,center:HTMLElement=h('span',null,'Drag to turn')){
  const board=h('img',{draggable:false});
  let angle=0,start=0;
  const turn=(q:number)=>{angle+=q;table.draw();};
  const table=modelTable(board,h('div',{class:'kit-turn'},
    iconBtn('turnLeft','Turn animal left',()=>turn(-Math.PI/5)),
    center,iconBtn('turnRight','Turn animal right',()=>turn(Math.PI/5))),
    (light,large)=>app.game.view.study(look,angle,large?960:600,light,()=>table.draw()));
  board.onpointerdown=e=>{board.setPointerCapture(e.pointerId);start=e.clientX;};
  board.onpointermove=e=>{
    if(board.hasPointerCapture(e.pointerId)&&Math.abs(e.clientX-start)>4){
      turn((e.clientX-start)*.014);
      start=e.clientX;
    }
  };
  return {...table,board};
}

/** A view of the real rigs, including young and their mothers. Only the explicit color choice is returned to the adoption tool. */
export function animalStudy(app:App,close:()=>void,id:SpeciesId,opts:StudyOptions={}){
  const sp=SPECIES[id],palette=colorsFor(id);
  const look:AnimalStudy={species:id,sex:opts.sex??(id==='anglerfish'?'f':'m'),stage:opts.family?'family':opts.young?'young':'adult',color:opts.color};
  const table=animalTable(app,look),board=table.board;
  const title=h('b'),description=h('span'),choice=h('b'),footer=h('p');
  let view=opts.family?'family':opts.young?'young':look.sex;
  const views=[['m','Male'],['f','Female'],['young','Young'],['family','Family']] as const;
  const stages=views.map(([key,label])=>h('button',{onclick:()=>{
    view=key;
    if(key==='m'||key==='f'){look.sex=key;look.stage='adult';}
    else look.stage=key;
    update();
  }},key==='m'||key==='f'?icon(key==='m'?'male':'female'):null,label));
  const colors=palette.map((c,i)=>{
    const dot=h('i'); dot.style.backgroundColor=c.swatch;
    return h('button',{title:c.name,'aria-label':c.name,onclick:()=>{
      look.color=i;update();
    }},dot,c.name);
  });
  const natural=h('button',{onclick:()=>{look.color=undefined;update();}},h('i',{class:'study-mix'}),'Natural mix');
  const commit=palette.length && opts.choose ? btn('Use color',()=>{
    opts.choose?.(look.color);close();
  },{kind:'main',icon:'check'}) : btn('Done',close,{kind:'main',icon:'check'});
  function update(){
    const young=youngWord(id);
    stages.forEach((el,i)=>el.setAttribute('aria-pressed',String(views[i][0]===view)));
    colors.forEach((el,i)=>el.setAttribute('aria-pressed',String(look.color===i)));
    natural.setAttribute('aria-pressed',String(look.color===undefined));
    title.textContent=view==='family'?(hatches(id)?'Adult and ':'Mother and ')+young:view==='young'?cap(young):view==='f'?'Adult female':'Adult male';
    description.textContent=view==='family'?'At the same scale':view==='young'?'Still growing':BIOME[sp.biome];
    choice.textContent=look.color===undefined?'':palette[look.color]?.name??'';
    board.alt=sp.name+', '+title.textContent+(choice.textContent?', '+choice.textContent:'');
    if(palette.length && opts.choose){
      const many=(opts.group??1)>1;
      footer.textContent=opts.family?'Choose the adults’ color. The '+young+' inherits its colors from its parents.':
        look.color===undefined?'Natural mix gives each new adult a chance of any color.':
        many?'This color applies to all '+opts.group+' adults in your group.':'This color applies to the adult you adopt.';
    }else footer.textContent=sp.fact;
    table.draw();
  }
  const colorMenu=palette.length?h('div',{class:'study-palette'},
    h('h3',null,id==='peafowl'?'Plumage':'Coat',choice),
    h('div',{class:'study-swatches',role:'group','aria-label':'Color'},opts.choose?natural:null,colors)):null;
  if(!opts.choose && look.color===undefined)look.color=0;
  const panel=h('div',{class:'study-side'},
    h('div',{class:'study-label'},title,description),
    h('div',{class:'study-ages',role:'group','aria-label':'Compare ages and sexes'},stages),
    colorMenu,
    h('div',{class:'study-range'},h('h3',null,'Natural range'),h('p',null,sp.range)),
    footer,h('div',{class:'study-actions'},btn('Hear call',()=>app.sfx('animal',{species:id,sex:look.sex,young:look.stage==='young'}),{icon:'paw'}),commit));
  const content=h('div',{class:'study-box'},table.el,panel);
  update();
  return content;
}
