import type { Blueprint } from '../core/blueprint.ts';
import { idx } from '../core/grid.ts';
import type { Stop } from '../core/types.ts';
import { WALK_TO_STOP } from '../content/zoo-design.ts';
import { habitatSites, atSite, type HabitatSite } from '../sim/habitat-sites.ts';
import { connected } from '../sim/paths.ts';
import type { App } from './app.ts';
import { btn, iconBtn } from './parts.ts';
import { h, fill } from './dom.ts';
import { money, plural } from './text.ts';

let serial=0;
interface Controls {
  fit(tiles:number[]):void;
  edit():void;
  back():void;
  leave():void;
}

/** The designer has closed. Compare sites with the actual park in view.
 * All proposals are single stamps so normal pricing and undo apply. */
export function stationHabitat(app:App,stop:Stop,draft:Blueprint,adopt:boolean,
  body:HTMLElement,foot:HTMLElement,controls:Controls) {
  const sim=app.sim(),view=app.game.view,w=sim.state.world;
  let sites:HabitatSite[]=[],i=0,lastMoney=NaN;
  let width=0,height=0;
  const clear=h('input',{type:'checkbox',onchange:()=>search()});
  const status=h('b',{role:'status'}),details=h('div',{class:'tr-help'});
  const funds=h('div',{class:'tr-funds'}),note=h('p',{class:'tr-invalid',role:'status'});
  const next=iconBtn('right','Next site',()=>show(i+1));
  const prev=iconBtn('left','Previous site',()=>show(i-1));
  const build=btn('Build habitat',()=>{
    const site=sites[i];
    if(!site||!update(true))return;
    if(!app.run(atSite(site),'place').ok)return;
    const {x,y,print}=site, id=print.rooms[0].species;
    controls.leave();
    const t=print.rooms[0].at;
    const exhibit=sim.d.exhibitAt[(y+Math.floor(t/print.w))*w.w+x+t%print.w];
    if(adopt&&(print.rooms[0].community||print.rooms[0].groups)&&exhibit)app.arrivals(exhibit);
    else if(adopt && id)app.tools.adoptGroup(id,print.rooms[0].family);
    else app.toast('Habitat built near '+stop.name+'.','good');
    app.fit({x,y,w:print.w,h:print.h},adopt);
  },{kind:'main',icon:'check'});
  const hand=btn('Place by hand',()=>{
    controls.leave();app.dock('blueprints');
    app.tools.take({id:'hs'+(++serial),print:draft,edits:sim.edits,adopt});
    app.toast('Place the habitat and connect its viewing path to the station.');
  });
  function update(force=false){
    const site=sites[i], cash=sim.state.money;
    if(!force && (lastMoney===cash || sim.state.freeBuild))return !build.disabled;
    lastMoney=cash;
    const offer=site && sim.preview(atSite(site));
    build.disabled=!offer?.ok;
    note.textContent=offer && !offer.ok ? offer.reason??'Check this site.':'';
    fill(funds,offer && [sim.state.freeBuild?'Unlimited funds':money(cash)+' available',h('b',null,money(offer.cost))]);
    return !build.disabled;
  }
  function focus(){
    width=innerWidth;height=innerHeight;
    const site=sites[i];
    if(!site){controls.fit([stop.tile]);return;}
    const {x,y,print}=site;
    controls.fit([idx(w,x,y),idx(w,x+print.w-1,y),idx(w,x,y+print.h-1),idx(w,x+print.w-1,y+print.h-1),stop.tile]);
  }
  function show(index:number){
    i=sites.length?(index+sites.length)%sites.length:0;
    const site=sites[i];
    prev.disabled=next.disabled=sites.length<2;
    if(site){
      const {x,y,print,clearing,steps}=site;
      status.textContent='Site '+(i+1)+' of '+sites.length;
      details.textContent=(steps?plural(steps,'tile')+' from the platform to a viewing spot. ':'Guests can see the habitat from the stop. ')+
        (clearing?'Clears '+plural(clearing,'plant or rock','plants or rocks')+'.':'Keeps existing plants and rocks.');
      view.setGhost({kind:'stamp',print,x,y,ok:true});
    }else{
      status.textContent='No site found';
      details.textContent='Try a smaller habitat or a path all around. '+(clear.checked?
        'You can place it by hand and connect the path yourself.':'Allow clearing to search wooded land.');
      view.setGhost(null);
    }
    update(true);focus();
  }
  function search(){
    sites=habitatSites(sim,stop.tile,draft,clear.checked);
    show(0);
  }
  const reachable=connected(sim,stop.tile);
  fill(body,h('div',{class:'tr-sub'},draft.name,iconBtn('map','Show site',focus)),
    h('p',{class:'tr-help'},'Within '+WALK_TO_STOP+' walking tiles of '+stop.name+'. Existing paths and water stay in place.'),
    h('div',{class:'tr-sites'},prev,status,next),details,
    h('label',{class:'tr-loop'},clear,'Allow clearing plants and rocks'),
    !reachable && h('p',{class:'tr-alert'},'Connect this stop to the entrance before opening.'),
    h('div',{class:'tr-actions'},btn('Edit habitat',controls.edit,{icon:'pencil'}),hand));
  fill(foot,funds,note,h('div',{class:'tr-actions'},btn('Cancel',controls.back),build));
  body.scrollTop=0;search();
  return ()=>{
    update();
    if(width!==innerWidth || height!==innerHeight)focus();
  };
}
