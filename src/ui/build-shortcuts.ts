import type { App } from './app.ts';
import { h } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { toolArt } from './tool-art.ts';
import { savePrefs } from './prefs.ts';

/** A direct way into the designers. Give the whole view back while placing things. */
export function buildShortcuts(app:App) {
  const shortcut=(name:string,title:string,image:HTMLElement,run:()=>void)=>
    h('button',{class:'bd-key',title,onclick:run},image,h('b',null,name));
  const keys=h('div',{class:'bd-keys'},
    shortcut('Habitats','Design an animal enclosure (Shift + L)',toolArt(app,'habitat'),()=>app.habitat()),
    shortcut('Paths','Draw paths and choose paving and borders (Y)',toolArt(app,'path'),()=>app.dock('paths')),
    shortcut('Workshop','Customize shops, buildings and the entrance (Shift + H)',toolArt(app,'workshop'),()=>app.workshop()),
    shortcut('Plazas','Arrange a plaza or garden (Shift + J)',toolArt(app,'plaza'),()=>app.plaza()),
    shortcut('Transport','Route monorails and gondolas (Shift + T)',toolArt(app,'transit'),()=>app.transport()),
    shortcut('Park office','Manage crowds and check staff workload (Shift + P)',toolArt(app,'office'),()=>app.manageGuests('office')));
  const more=btn('Build tools',()=>fold(false),{icon:'brush',cls:'bd-more'}),
    less=iconBtn('minus','Minimize build tools',()=>fold(true),'sm bd-less');
  const el=h('nav',{class:'build-shortcuts wood',hidden:true,'aria-label':'Build tools'},more,keys,less);
  function render() {
    const small=!!app.prefs.compactBuild;
    less.hidden=keys.hidden=small;
    more.hidden=!small;
  }
  function fold(small:boolean) {
    app.sfx(small?'close':'open');
    app.prefs.compactBuild=small;
    savePrefs(app.prefs);
    render();
    (small?more:less).focus({preventScroll:true});
  }
  app.root.append(el);
  return (play:boolean)=>{
    const s=app.game.sim;
    const wanted=play && s && (s.state.design || (s.scenario.id==='sandbox' && !s.state.exhibits.length));
    el.hidden=!wanted;
    if(wanted) render();
  };
}
