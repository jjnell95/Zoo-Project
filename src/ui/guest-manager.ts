import { picnicPanel } from './picnic.ts';
import { guestQueues } from './guest-queues.ts';
import { gardenWalk } from './garden-walk.ts';
import { staffCoverage } from './staff-coverage.ts';
import { guestRoutes } from './guest-routes.ts';
import { guestMood, type OpenReport } from './guest-mood.ts';
import { parkOffice } from './park-office.ts';
import { guestTrails } from './guest-trails.ts';
import { guestCleaning } from './guest-cleaning.ts';
import { planServices } from './service-plan.ts';
import { guestEvents } from './guest-events.ts';
import { guestExhibits } from './guest-exhibits.ts';
import { guestSites, type GuestSite } from '../sim/guest-sites.ts';
import { fromDollars } from '../core/money.ts';
import { DOLLARS, MAX_GUEST_LIMIT, TICKS_PER_SEC, type BuildingId, type GuestNeed } from '../core/types.ts';
import { BUILDINGS } from '../content/index.ts';
import { available, gateLimit, mostParties, CROWDS, type CrowdSize, inGrounds } from '../sim/admissions.ts';
import { SERVICE_REACH, serves } from '../sim/guest-services.ts';
import { fairPrice } from '../sim/economy.ts';
import { serviceCapacity, queueLimit, coveragePercent, impact, NEARBY, needs, suggest, visitorReport, type Desk } from '../sim/guest-report.ts';
import { FAR } from '../sim/paths.ts';
import type { App } from './app.ts';
import { itemOf, lockReason } from './catalogue.ts';
import { h, fill, type Child } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { btn } from './parts.ts';
import { cash, money, num, price } from './text.ts';
import type { GuestMemory, LeaveSheet } from './sheet-memory.ts';
import { guestMap, TINT } from './guest-map.ts';

export type GuestPage=Tab|'mood'|'reach'|'coverage'|'garden'|'queues'|'picnic';
type Tab='office'|'trails'|'clean'|'map'|'facilities'|'gate'|'exhibits'|'events';
const layers:Record<GuestNeed,{label:string;icon:IconId;filter:string;choices:BuildingId[]}>={
  hunger:{label:'Food',icon:'food',filter:'hungry',choices:['snack_kiosk','orchard_cart','rainforest_cafe','steppe_kitchen','cedar_terrace','valley_market','pizza_stand']},
  thirst:{label:'Drinks',icon:'drop',filter:'thirsty',choices:['drinking_fountain','refill_station','lemonade','soda_fountain','spring_washrooms']},
  bladder:{label:'Restrooms',icon:'house',filter:'restroom',choices:['restroom','family_room','trail_lodge','spring_washrooms']},
  energy:{label:'Rest',icon:'moon',filter:'tired',choices:['bench','quiet_garden','orchid_court','forest_table','picnic_table']}
};
const pages:Record<Tab,[string,IconId]>={office:['Park office','chart'],map:['Service map','map'],exhibits:['Exhibits','paw'],trails:['Trails','signpost'],facilities:['Facilities','house'],events:['Events','calendar'],clean:['Cleanliness','trash'],gate:['Gate & tickets','ticket']};
const shortPage:Record<Tab,string>={office:'Office',map:'Map',exhibits:'Exhibits',trails:'Trails',facilities:'Facilities',events:'Events',clean:'Cleanup',gate:'Tickets'};
const line=(name:string,value:Child)=>h('div',{class:'gm-line'},h('span',null,name),h('strong',null,value));
const time=(n:number)=>Math.ceil(n/TICKS_PER_SEC)+' s';
 const options=(labels:Record<string,string>,selected:string,change:(key:string)=>void,aria:string)=>{
  const select=h('select',{'aria-label':aria},Object.entries(labels).map(([k,name])=>h('option',{value:k},name)));
  select.value=selected;
  select.onchange=()=>change(select.value);
  return select;
};

/** `away` shuts the sheet and leaves a way back to it. */
export function guestManager(app:App,away:LeaveSheet,m:GuestMemory,open?:GuestPage,first?:GuestNeed,exhibit?:number){
  const s=app.sim(),st=s.state,w=st.world;
  let lunchAt:number|undefined;
  let moodGuest=open==='mood'?exhibit:undefined;
  if(open==='mood')exhibit=undefined;
  let r=visitorReport(s);
  const initial=needs.slice().sort((a,b)=>{
    const rank=(key:GuestNeed)=>r.service[key].missed*5+r.service[key].longWalk*2+r.service[key].needing-r.service[key].seeking;
    return rank(b)-rank(a);
  });
  let previous=m.spot.previous??false;
  const problems=(d:Desk)=>previous?d.service.b.linesLast:d.service.b.lines;
  const lost=(d:Desk)=>(problems(d)?.full??0)+(problems(d)?.left??0)+(problems(d)?.price??0);
  const priority=(d:Desk)=>(d.isolated?3000:0)+d.waiting*42+lost(d)*3+(d.busy?40:0);
  const revenue=(d:Desk)=>previous?d.service.b.incomeLast:d.service.b.income;
  let page:GuestPage=open??m.look.page??'map',need=first??m.spot.need??initial[0],pick=m.spot.pick??-1;
  if(!r.paths.includes(pick))pick=-1;
  let filter=m.look.filter??'all',sort=m.look.sort??'issue',selected=open==='facilities'&&exhibit?exhibit:m.spot.selected??0,query=m.spot.query??'';
  m.keep=()=>{m.look={page,filter,sort};m.spot={need,pick,selected,query,previous};};
  const info=h('div',{class:'gm-top'}),tabs=h('div',{class:'gm-tabs'});
  const sheet=h('div',{class:'gm-content'}),status=h('small',{role:'status',class:'gm-notice'});
  const metric=(value:Child,label:string)=>h('div',null,h('strong',null,value),h('span',null,label));
  const gate=st.buildings.find(b=>b.def==='entrance');
  function header(){
    const full=available(st)===0,limit=gateLimit(st);
    const active=gate&&!gate.open?'Closed':st.planning?'Planning':full?'Holding arrivals':'Open';
    fill(info,h('div',{class:'gm-title'},icon('crowd'),h('div',null,h('b',null,st.zooName),
      h('span',null,active,limit?' · Limit '+num(limit):'', ' · '+num(st.guests.length)+' groups'))),
      metric(num(inGrounds(st)),'On site'),metric(num(r.visiting),'Visiting'),
      h('div',null,h('button',{class:'mc-open',onclick:()=>show('queues'),'aria-label':'Guest queues'},
        h('strong',null,num(r.waiting)),h('span',null,'In line'))),
      h('div',null,h('button',{class:'mc-open',onclick:()=>show('mood'),'aria-label':'Guest mood breakdown'},
        h('strong',null,r.mood===null?'—':r.mood+'/100'),h('span',null,'Mood details'))));
    fill(tabs,(Object.keys(pages) as Tab[]).map(key=>{
      const [label,symbol]=pages[key];
      return h('button',{'aria-pressed':String(page===key || page==='picnic'&&key==='map'|| (page==='reach'||page==='garden')&&key==='exhibits' || (page==='mood'||page==='coverage'||page==='queues')&&key==='office'),'aria-label':label,onclick:()=>show(key)},
        icon(symbol),h('span',{class:'gm-tab-wide'},label),h('span',{class:'gm-tab-small'},shortPage[key]));
    }));
  }
  const depart:LeaveSheet=destination=>{
    away(destination);
    if(!destination){app.book(null);app.list(null);}
  };
  const moveTo=(tile:number)=>{
    const x=tile%w.w,y=Math.floor(tile/w.w);
    app.go(x+.5,y+.5);
    app.fit({x:x-3,y:y-3,w:7,h:7},true);
  };
  function plan(){
    const map=guestMap(s,r,choose);
    const options=h('div',{class:'gm-layers'}),data=h('div',{class:'gm-detail'});
    const what=h('div',{class:'gm-preview','aria-live':'polite'});
    const key=(color:string,text:string,cls='')=>h('span',null,h('i',{class:cls,style:'--swatch:'+color}),text);
    const legend=h('div',{class:'gm-key'},
      key(TINT.short,'Short walk'),key(TINT.far,'Long walk'),key(TINT.none,'No service'),
      key(TINT.proposal,'New coverage'),key('#fe9c5c','Needs help','circle'),key('#145546','Open door','square'));
    const note=h('small',{role:'status',class:'gm-hint'});
    let tool:BuildingId|undefined,index=0;
    let sites:GuestSite[]=[];
    let many=false;
    const side=h('div',{class:'gm-side'},options,data,what);
    const several=btn('Plan several',()=>{many=true;update();},{icon:'plus',
      title:'Cover long walks with a group of facilities'});
    function choose(origin:number){
      if(origin>=0&&(!r.paths.includes(origin))) {note.textContent='Choose a path connected to the gate.';return;}
      pick=origin;index=0;
      sites=tool?guestSites(s,r,need,tool,origin):[];
      compare();
    }
    function compare(){
      const site=sites[index],i=site?.door??pick;
      const p=impact(s,r,need,i);
      if(i>=0&&!p){note.textContent='Choose a path connected to the gate.';return;}
      note.textContent='Click any connected path to compare a new doorway. Drag to pan.';
      map.show(need,i,p?.walk,site);
      const manual=(id:BuildingId)=>{
        const item=itemOf('u:'+id);
        if(!item)return;
        depart();app.dock(item.cat,item.key);
        if(site)app.tools.setOpts({rot:site.cmd.rot,rotSet:true});
        moveTo(i);
      };
      const build=()=>{
        if(!site)return;
        const name=BUILDINGS[site.cmd.def].name,was=r.service[need].covered;
        const outcome=app.run(site.cmd,'place');
        if(!outcome.ok){status.textContent=outcome.reason??'Choose a new location.';return;}
        r=visitorReport(s);
        const gain=r.service[need].covered-was;
        status.textContent=name+' built at '+i%w.w+', '+Math.floor(i/w.w)+'. '+
          (gain>0?num(gain)+' more path tiles within '+NEARBY+' steps.':'')+' You can undo this in the park.';
        pick=i;render();
      };
      const actions=tool?h('div',{class:'gm-offer'},
        site?h('div',{class:'gm-fit'},
          h('span',null,h('b',null,site.steps?site.steps+' step'+(site.steps>1?'s':'')+' away':'At your marker'),
            ' · '+(index+1)+' of '+sites.length),
          sites.length>1?btn('Next site',()=>{index=(index+1)%sites.length;compare();},{icon:'right'}):null):
          h('p',{class:'gm-alert'},'No site within five steps. Pick another path or place it by hand.'),
        site?h('small',{class:site.trees?'gm-trees':''},
          !site.props&&!site.grading?'Keeps plants and terrain intact.':
          [site.props?'Clears '+num(site.props)+' scenery item'+(site.props===1?'':'s')+(site.trees?' including '+num(site.trees)+' tree'+(site.trees>1?'s':''):'')+'.':'',
           site.grading?'Levels ground.':''].filter(Boolean).join(' ')):null,
        h('div',{class:'gm-acts'},site?btn(st.freeBuild?'Build here':'Build · '+money(site.cost),build,
          {icon:'check',kind:'main',title:'Build '+BUILDINGS[tool].name+' at the highlighted site'}):null,
          btn('Place by hand',()=>manual(tool!),{icon:'crosshair'}))):null;
      const current=r.service[need].distance[i];
      const distance=current===FAR?'No route':current>SERVICE_REACH?'Out of reach':current+' steps';
      const go=btn('Go here',()=>{depart();moveTo(pick);},{icon:'crosshair'});
      const best=btn('Find a gap',()=>{
        const at=suggest(s,r,need);
        if(at<0)note.textContent='No gap found within the current path network.';
        else choose(at);
      },{icon:'search'});
      const it=layers[need];
      const tools=it.choices.map(id=>itemOf('u:'+id)!).filter(d=>d&&!lockReason(s,d)).slice(0,3);
      fill(what,
        h('div',{class:'gm-at'},h('b',null,p?'Doorway at '+(i%w.w)+', '+Math.floor(i/w.w):'Check a new location'),best),
        p?[line('Nearest open service',distance),
          line('New path tiles within '+NEARBY+' steps','+'+num(p.newPath)),
          line('Guests with a shorter walk',num(p.closer)),
          p.missed>0?line('Recently missed out nearby',num(p.missed)):null]
          :h('p',null,r.paths.length?'Every connected path has a short walk. Choose another point to compare.':'Connect a guest path to the entrance to get started.'),
        p&&h('div',{class:'gm-tools'},tools.map(item=>{
          const id=item.key.slice(2) as BuildingId;
          return h('button',{title:'Preview '+item.name,'aria-pressed':String(tool===id),
            onclick:()=>{tool=tool===id?undefined:id;status.textContent='';choose(pick);}},
            app.portrait('building',id),h('span',null,item.name));
        })),
        p&&actions,
        p&&!tool&&h('div',{class:'gm-acts'},go,btn('See guests',()=>{away();app.book(null);app.list('guests',it.filter);},{icon:'crowd'})),
        p&&!tool&&h('small',null,'Select a facility above to preview a site, check the cost and build.'));
    }
    function update(){
      const d=r.service[need];
      fill(options,needs.map(key=>{
        const v=r.service[key],k=layers[key],n=v.needing-v.seeking;
        return h('button',{onclick:()=>{need=key;tool=undefined;status.textContent='';update();},'aria-pressed':String(key===need)},
          icon(k.icon),h('b',null,k.label),h('span',null,num(n),' unmet'));
      }));
      const ids=layers[need].choices.filter(id=>{
        const tool=itemOf('u:'+id);
        return tool&&!lockReason(s,tool);
      });
      if(many&&ids.length){
        note.textContent='Click numbered sites to include or leave them out. Use the targets to inspect each location.';
        const panel=planServices(app,r,need,ids,map,()=>{many=false;update();},text=>{
          r=visitorReport(s);pick=-1;status.textContent=text;render();
        });
        fill(side,options,panel);
        return;
      }
      many=false;
      several.disabled=!ids.length||!r.paths.length;
      fill(side,options,data,what);
      const fraction=coveragePercent(d.covered,r.paths.length);
      fill(data,h('div',{class:'gm-score'},h('strong',null,r.paths.length?fraction+'%':'—'),
        h('span',null,'of paths within '+NEARBY+' steps of an open service'),h('progress',{value:fraction,max:100})),
        line('Guests with this need',num(d.needing)),line('Heading there, in line or served',num(d.seeking)),
        line('Couldn’t find service recently',num(d.missed)),
        h('div',{class:'gp-entry'},h('button',{class:'gm-list-link',onclick:()=>{filter=need;query='';page='facilities';selected=0;render();}},
          num(d.accessible.length),' open and reachable',icon('right')),several),
        (need==='energy'||need==='hunger')&&btn('Picnic tables',()=>link('picnic'),{icon:'food'}));
      choose(pick>=0?pick:suggest(s,r,need));
    }
    update();
    return h('div',{class:'gm-plan'},h('div',{class:'gm-figure'},map.el,legend,note),side);
  }
  function facilities(){
    const list=h('div',{class:'gm-list'}),card=h('div',{class:'gm-facility'});
    // Keep the live DOM small even in a park with hundreds of doors.
    // Filter, loss map and bulk actions always use the complete report.
    const batch=32,nav=h('div',{class:'gm-pages'});
    const search=h('input',{type:'search',placeholder:'Find a facility',value:query,'aria-label':'Find a facility'});
    search.oninput=()=>{query=search.value;selected=0;list.scrollTop=0;refresh();};
    const layer=h('div',{class:'gm-lossmap',hidden:true});
    let overlay:ReturnType<typeof guestMap>|undefined;
    const codes=['full','left','price'] as const;
    const lossKey=()=>codes.find(k=>k===filter);
    const loss=(d:Desk,k:typeof codes[number])=>problems(d)?.[k]??0;
    const focus=(d:Desk)=>{
      const {b,def}=d.service,hist=problems(d);
      const chooseLoss=(k:typeof codes[number],name:string)=>{
        const n=loss(d,k);
        if(!n)return line(name,'—');
        return h('button',{class:'gm-loss','aria-pressed':String(filter===k),title:'Map facilities with these reports',
          onclick:()=>{
            query='';search.value='';filter=filter===k?'all':k;selected=b.id;
            controls.value=filter;refresh();
            if(filter===k){layer.scrollIntoView({block:'nearest'});layer.querySelector('canvas')?.focus({preventScroll:true});}
          }},icon('map'),h('span',null,name),h('b',null,num(n)));
      };
      const edit=h('input',{type:'number',min:0,max:10*DOLLARS,step:.1,value:Math.round(b.price*DOLLARS*100)/100,'aria-label':'New price'});
      const same=r.doors.filter(o=>o.service.b.def===b.def);
      const setPrice=(all:boolean)=>{
        const n=fromDollars(edit.valueAsNumber);
        if(!(n>=0&&n<=10)){status.textContent='Enter a price from $0 to $100.';edit.focus();return;}
        for(const v of all?same:[d])app.run({type:'setPrice',building:v.service.b.id,price:n},'click');
        refresh();
        status.textContent=(all?same.length+' matching facilities':def.name)+' · '+price(b.price);
      };
      fill(card,h('div',{class:'gm-name'},app.portrait('building',b.def),
        h('div',null,h('h3',null,def.name),h('span',null,location(d)))),
        h('div',{class:'gm-acts'},btn('Go there',()=>{depart();app.show({type:'building',id:b.id});},{icon:'crosshair'}),
          btn(b.open?'Close doors':'Open doors',()=>{
            app.run({type:'setOpen',building:b.id,open:!b.open},'click');
            r=visitorReport(s);header();refresh();
            status.textContent=def.name+(b.open?' opened.':' closed.');
          },{icon:'gate'})),
        d.isolated?h('p',{class:'gm-alert'},'Connect its entrance to a path from the gate.'):
          d.busy||d.waiting>0?h('p',{class:'gm-alert'},d.wait?'Longest current wait is '+time(d.wait)+'.':'All places are taken or spoken for.'):null,
        h('div',{class:'gm-service'},line('Walking here',d.coming),line('Being served',d.using),
          line('Waiting',d.waiting),line('Groups inside',d.parties+' / '+serviceCapacity(d.service)),
          line('Groups in line',d.queue+' / '+queueLimit(d.service))),
        h('h4',null,previous?'Last month · recorded':'This month · recorded'),
        chooseLoss('full','Turned away when full'),chooseLoss('left','Left the line'),
        line('Average time in line',hist?.count?time(hist.wait/hist.count):'—'),
        def.price!==undefined?[chooseLoss('price','Left without buying'),line('Earnings',price(revenue(d))),
          previous&&h('small',null,'The queue and price controls show the current facility.'),
          h('div',{class:'gm-prices'},h('label',null,'Price ($)',edit),btn('Set price',()=>setPrice(false))),
          same.length>1?btn('Set for all '+same.length+' of this type',()=>setPrice(true),{cls:'gm-wide'}):null]:null);
    };
    const location=(d:Desk)=>[d.service.b.x+1,d.service.b.y+1].join(', ')+' · '+
      (!d.service.b.open?'Closed':d.isolated?'No path':d.busy?'Full':d.waiting?time(d.wait)+' waiting':'Open');
    const filters:Record<string,string>={all:'All facilities',full:'Loss · Full',left:'Loss · Left line',price:'Loss · No sale',flag:'Full or in line',off:'Closed or cut off',
      hunger:'Food',thirst:'Drinks',bladder:'Restrooms',energy:'Rest',other:'Shops & attractions'};
    const sortBy:Record<string,string>={issue:'Needs attention',wait:'Longest wait',out:'Lost visits',income:'Earnings',name:'Name'};
    function refresh(){
      const phrase=query.trim().toLowerCase();
      const rows=r.doors.filter(d=>{
        const {def,b}=d.service;
        if(phrase&&!def.name.toLowerCase().includes(phrase))return false;
        if(filter==='all')return true;
        const by=lossKey();if(by)return !!loss(d,by);
        if(filter==='flag')return d.busy||d.waiting>0;
        if(filter==='off')return d.isolated||!b.open;
        if(filter==='other')return !needs.some(key=>serves(def,key));
        return serves(def,filter as GuestNeed);
      });
      const value=(d:Desk)=>sort==='issue'?priority(d):sort==='wait'?d.wait:sort==='out'?lost(d):sort==='income'?revenue(d):0;
      rows.sort((a,b)=>value(b)-value(a)||a.service.def.name.localeCompare(b.service.def.name)||a.service.b.id-b.service.b.id);
      const index=Math.max(0,rows.findIndex(d=>d.service.b.id===selected));
      const active=rows[index],start=Math.floor(index/batch)*batch;
      const reason=lossKey(),y=list.scrollTop;
      const move=(first:number)=>{
        selected=rows[first].service.b.id;list.scrollTop=0;status.textContent='';refresh();
      };
      nav.hidden=rows.length<=batch;
      if(!nav.hidden){
        const previous=btn('Previous',()=>move(start-batch),{icon:'left'});
        const next=btn('Next',()=>move(start+batch),{icon:'right'});
        previous.disabled=start===0;next.disabled=start+batch>=rows.length;
        previous.setAttribute('aria-label','Previous facilities');next.setAttribute('aria-label','Next facilities');
        fill(nav,previous,h('span',{'aria-live':'polite'},num(start+1)+'–'+num(Math.min(start+batch,rows.length))+' of '+num(rows.length)),next);
      }
      fill(list,rows.slice(start,start+batch).map(d=>{
        const {def,b}=d.service;
        const label=reason?num(loss(d,reason))+' reports':sort==='income'?cash(revenue(d)):sort==='out'?lost(d)+' lost':d.waiting?d.waiting+' in line':d.using+' inside';
        const el=h('button',{'aria-pressed':String(active===d),onclick:()=>{
          if(selected===b.id)return;
          selected=b.id;status.textContent='';
          if(reason){refresh();return;}
          // Only the detail card and two pressed states changed. Preserve
          // focus on this same row and do not sort or lay out the others.
          list.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
          el.setAttribute('aria-pressed','true');focus(d);
        }},h('span',null,h('b',null,def.name),h('small',null,location(d))),h('strong',null,label),icon('right'));
        return el;
      }));
      layer.hidden=!active||!reason;
      if(active&&reason){
        const tile=(q:Desk)=>q.service.door>=0?q.service.door:q.service.b.y*w.w+q.service.b.x;
        const pins=new Map<number,Desk>();
        for(const q of rows)if(!pins.has(tile(q)))pins.set(tile(q),q);
        const label=(q:Desk)=>q.service.def.name+' · '+num(loss(q,reason))+' reports · '+location(q);
        if(!overlay)overlay=guestMap(s,{paths:r.paths},()=>{});
        overlay.overlay({
          label:'Loss reports. Select a doorway to check the current queue.',
          color:()=>TINT.short, markers:Array.from(pins.keys()),
          plot:{hide:new Set(),pick:i=>{const q=pins.get(i);if(q){selected=q.service.b.id;refresh();}},title:i=>pins.has(i)?label(pins.get(i)!):'Choose a marked doorway'},
          draw(g,x,y){
            for(const [t,q] of pins){
              g.beginPath();g.arc(x(t),y(t),Math.min(18,13+Math.sqrt(loss(q,reason))),0,2*Math.PI);
              g.fillStyle='#fa6526';g.strokeStyle='#362409';g.lineWidth=5;g.fill();g.stroke();
              g.lineWidth=2;g.strokeStyle='#ffe89a';g.stroke();
            }
          }
        },tile(active));
        fill(layer,h('small',null,(previous?'Last month':'This month')+' · '+filters[reason]+' · Locations and queues as of today'),overlay.el);
      }
      if(active){selected=active.service.b.id;focus(active);}
      else{fill(card);fill(list,h('p',null,'No matching facilities.'));}
      list.scrollTop=y;
    }
    const controls=options(filters,filter,x=>{filter=x;selected=0;list.scrollTop=0;refresh();},'Show facilities');
    const month=options({now:'This month',last:'Last month'},previous?'last':'now',x=>{previous=x==='last';refresh();},'Facility report period');
    refresh();
    return h('div',{class:'gm-facilities'},
      h('div',{class:'gm-counters'},h('div',{class:'gm-toolbar'},search,
        controls,
        options(sortBy,sort,x=>{sort=x;selected=0;list.scrollTop=0;refresh();},'Order facilities')),month,layer,nav,list),card);
  }
  function entrance(){
    const n=h('input',{type:'number',value:gateLimit(st)??'',placeholder:'No limit',step:1,min:0,max:MAX_GUEST_LIMIT,'aria-label':'Guest limit'});
    const fee=h('input',{type:'number',value:Math.round(st.admission*DOLLARS*100)/100,step:.1,min:0,max:20*DOLLARS,'aria-label':'Admission price'});
    const set=(value:number)=>{
      if(!app.run({type:'guestLimit',limit:value},'click').ok){status.textContent='Use a whole number from 0 to 20,000.';return;}
      render();status.textContent=value?'Guest limit set to '+num(value)+'.':'Guest limit removed.';
    };
    const charge=(value:number)=>{
      if(!(value>=0&&value<=20)){status.textContent='Choose a price between $0 and $200.';return;}
      app.run({type:'setAdmission',price:value},'click');render();status.textContent='Admission · '+price(st.admission);
    };
    const here=inGrounds(st),now=st.crowd??'usual';
    const crowds:[CrowdSize,string][]=[['usual','Usual'],['busy','Busy'],['packed','Packed']];
    const size=h('div',{class:'gm-acts',role:'group','aria-label':'Crowd size'},crowds.map(([id,name])=>{
      const b=btn(name+' · '+num(CROWDS[id])+' groups',()=>{
        app.run({type:'crowd',size:id},'click');render();
        status.textContent=id==='usual'?'The paths go back to the usual crowd as people head home.':'Up to '+num(CROWDS[id])+' groups can now be out at once. They arrive over the next days.';
      },{kind:id===now?'main':undefined});
      b.setAttribute('aria-pressed',String(id===now));return b;
    }));
    return h('div',{class:'gm-admit'},
      h('section',null,h('h3',null,icon('gate'),'Guest capacity'),
        line('Approaching the gate',r.arriving),line('Visiting',r.visiting),line('Leaving',r.leaving),
        line('Spaces remaining',gateLimit(st)?num(available(st)):'Unlimited'),
        st.growth && h('p',null,'Gradual growth is on. Setting a limit or changing crowd size ends the plan.'),
        btn(st.growth?'Review target · '+num(st.growth.target):'Grow gradually',()=>show('office'),{icon:'chart'}),
        h('div',{class:'gm-prices'},h('label',null,'Guest limit',n),btn('Apply limit',()=>set(n.value===''?0:n.valueAsNumber),{kind:'main'})),
        h('div',{class:'gm-acts'},here>0&&btn('Cap at '+num(here),()=>set(here)),btn('Remove limit',()=>set(0))),
        h('p',null,'Count everyone on site, including people approaching the gate. Families enter together. Current guests can finish their day.'),
        gate&&btn(gate.open?'Close the gate':'Reopen the gate',()=>{
          app.run({type:'setOpen',building:gate.id,open:!gate.open},'click');render();
          status.textContent=gate.open?'The gate is open.':'New arrivals are paused.';
        },{icon:'gate'})),
      h('section',null,h('h3',null,icon('ticket'),'Admission'),
        line('Admitted this month',num(st.counters.guestsThisMonth)),
        line('Admitted last month',num(st.counters.guestsLastMonth)),
        line('Declined this month’s price',num(st.refused??0)),
        line('Fair price today',price(fairPrice(s))),
        h('div',{class:'gm-prices'},h('label',null,'Per person ($)',fee),btn('Apply price',()=>charge(fromDollars(fee.valueAsNumber)),{kind:'main'})),
        btn('Use '+price(fairPrice(s)),()=>charge(fairPrice(s))),
        h('p',null,'Guests weigh the ticket against your rating and the animals on show. Lower prices leave more money for food, souvenirs and rides.'),
        h('h3',null,icon('crowd'),'Crowd size'),line('Groups on the paths',num(st.guests.length)+' / '+num(mostParties(st))),size,
        h('p',null,'A popular zoo fills up to this many groups. A bigger crowd brings more guests and income, with longer lines and more litter. It also asks more of your computer.')));
  }
  const link:OpenReport=(to,id,category)=>{
    if(to==='picnic'){
      lunchAt=id;
    }else if(to==='map' && category){
      need=category;pick=id!==undefined&&r.paths.includes(id)?id:-1;
    }else if(to==='facilities'){
      selected=id??0;query='';filter='all';previous=false;
    }else if(to==='exhibits' || to==='reach' || to==='trails' || to==='garden'){
      exhibit=id;
      if(to==='exhibits')m.spot.exhibits=undefined;
      if(to==='reach'&&page!=='garden')m.spot.reach=undefined;
      if(to==='reach'&&page==='garden'&&m.spot.reach?.id!==id)m.spot.reach=undefined;
      if(to==='garden')m.spot.garden=undefined;
      if(to==='trails')m.spot.trail=undefined;
    }
    show(to,to==='clean'&&id!==undefined?[id]:undefined);
  };
  function show(next:GuestPage,spots?:number[]){
    if (page!==next) m.page?.();
    if(spots?.length)m.spot.clean={tile:spots[0],spots};
    page=next;status.textContent='';render();
  }
  function render(){
    if(page==='office')r=visitorReport(s);
    header();m.page=undefined;
    if(page==='picnic'){
      fill(sheet,picnicPanel(app,depart,r,status,link,lunchAt,()=>{r=visitorReport(s);header();return r;}));
      return;
    }
    if(page==='queues'){
      fill(sheet,guestQueues(app,depart,r,status,link,()=>{r=visitorReport(s);header();return r;}));
      return;
    }
    if(page==='garden'){
      fill(sheet,gardenWalk(app,depart,r,status,link,m,exhibit,()=>{r=visitorReport(s);header();return r;}));
      return;
    }
    if(page==='coverage'){
      fill(sheet,staffCoverage(app,depart,r,status,link,m));
      return;
    }
    if(page==='reach'){
      fill(sheet,guestRoutes(app,depart,r,status,link,m,exhibit));
      return;
    }
    if(page==='mood'){
      fill(sheet,guestMood(app,depart,r,link,m,moodGuest));
      moodGuest=undefined;
      return;
    }
    if(page==='office'){
      fill(sheet,parkOffice(app,r,status,depart,show));
      return;
    }
    fill(sheet,page==='trails'?guestTrails(app,depart,status,r,exhibit,need=>layers[need].choices,()=>{r=visitorReport(s);header();return r;},m):page==='clean'?guestCleaning(app,depart,status,r,exhibit,m):page==='events'?guestEvents(app,depart,status,r,exhibit,m):page==='map'?plan():page==='exhibits'?guestExhibits(app,depart,status,exhibit,m):page==='gate'?entrance():facilities());
  }
  render();
  return h('div',{class:'gm-sheet'},info,tabs,sheet,status);
}
