import { canUndoCare, carePlan, careSnapshot, postCare, undoCare, vacantPosts, type CareRow } from '../sim/care-plan.ts';
import type { App } from './app.ts';
import { careTrip } from './care-trip.ts';
import { helpFor } from '../sim/staff-jobs.ts';
import { h, fill } from './dom.ts';
import { guestMap } from './guest-map.ts';
import { icon, type IconId } from './icons.ts';
import { btn, iconBtn, mealsLeft } from './parts.ts';
import { plural, ROLE, taskWord } from './text.ts';
import type { CareMemory, LeaveSheet } from './sheet-memory.ts';
import './care-rounds.css';

const urgent = (r: CareRow) => r.sick.length || r.hungry || r.empty || r.foul || r.e.dirt >= 75;
const colors = { urgent: '#ff9270', soon: '#f6cd65', clear: '#90dbae' };
const color = (r: CareRow) => urgent(r) ? colors.urgent : r.rank ? colors.soon : colors.clear;
const concerns = (r: CareRow) => [
  r.sick.length && r.sick.length + ' sick', r.empty && 'No meals', r.hungry && 'Hungry',
  r.foul && 'Poor water', r.dirty && 'Dirty', r.tight ? 'Short on space' : r.growth && 'Needs room to grow'
].filter(Boolean).join(' · ');
const line = (label: string, value: string, warn = false) =>
  h('div', { class: 'gm-line' + (warn ? ' cr-warn' : '') }, h('span', null, label), h('strong', null, value));

/** Keep the ring inside the exhibit, even if the average tile is in a hole. */
function marker(r: CareRow, width: number) {
  const tiles = r.e.tiles;
  let x = 0, y = 0;
  for (const t of tiles) { x += t % width; y += Math.floor(t / width); }
  x /= tiles.length; y /= tiles.length;
  const distance = (t: number) => (t % width - x)**2 + (Math.floor(t / width) - y)**2;
  return tiles.reduce((a,b) => distance(a) <= distance(b) ? a : b);
}

/** `away` shuts the sheet and leaves a way back to it. */
export function careRounds(app: App, away: LeaveSheet, m: CareMemory) {
  const s = app.sim(), st = s.state;
  let task=m.spot.task??'';
  let rows = careSnapshot(s), selected = rows.find(r => r.e.id === m.spot.exhibit) ?? rows[0], filter = m.look.filter ?? 0, planning = false;
  m.keep = () => { m.look = { filter }; m.spot = { exhibit: selected?.e.id, plan: planning,task }; };
  const tabs = h('div', { class: 'gm-tabs' }), body = h('div'), info = h('div', { class: 'gm-top' });
  const status = h('div', { role: 'status', class: 'cr-status' });
  const leave = (f: () => void) => () => { away(); f(); };
  const vacant = vacantPosts(s,rows);
  const tab = (name: string, pic: IconId, action: () => void) => h('button', { onclick: action }, icon(pic), name);
  const overview = tab('Care map', 'map', mapPage), assignments = tab('Local assignments', 'person', () => planPage());
  if (vacant.length) assignments.append(h('span',{class:'cr-count',title:'Staff assigned only to empty exhibits'},vacant.length));
  fill(tabs, overview, assignments, tab('Path cleanup', 'trash', () => {away('report');app.manageGuests('clean');}));
  function switchPage(plan: boolean) {
    planning = plan;
    overview.setAttribute('aria-pressed', String(!plan));
    assignments.setAttribute('aria-pressed', String(plan));
    status.textContent = '';
  }
  const metric = (n: number, label: string) => h('div', null, h('strong', null, n), h('span', null, n === 1 ? label : label + 's'));
  const sickTotal = st.animals.filter(a => a.sick).length;
  const patients = metric(sickTotal,'Sick animal');
  if (sickTotal) {
    const link = h('button',{class:'cr-sick',onclick:leave(() => app.list('animals','sick')),title:'View all sick animals'});
    link.append(...patients.childNodes);
    patients.append(link);
  }
  fill(info, h('div', { class: 'gm-title' }, icon('heart'), h('div', null,
    h('b', null, plural(rows.length,'exhibit')), h('span', null, plural(st.animals.length,'animal') + ' · ' + st.staff.length + ' staff'))),
    patients,
    metric(rows.filter(r => r.hungry || r.empty).length, 'Food alert'),
    metric(rows.filter(r => r.dirty || r.foul).length, 'Cleanup alert'),
    metric(rows.filter(r => r.growth).length, 'Space alert'));

  function mapPage() {
    switchPage(false);
    if (!rows.length) {
      fill(body, h('p', { class: 'empty' }, 'Build an exhibit to start tracking meals, cleaning and animal health.'));
      return;
    }
    // Only the path outlines are needed. Skip guest service distance fields.
    const paths: number[] = [];
    st.world.path.forEach((v,t) => { if (v) paths.push(t); });
    const map = guestMap(s,{paths},() => {});
    const byId = new Map(rows.map(r => [r.e.id, r]));
    const numbers = new Map(rows.map((r,i) => [r, i + 1]));
    const centers = new Map(rows.map(r => [r, marker(r,st.world.w)]));
    const rowAt = (t: number) => byId.get(s.d.exhibitAt[t]);
    const filters: [string,(r: CareRow) => boolean][] = [
      ['All exhibits', () => true], ['Exhibits with sick animals', r => !!r.sick.length], ['Food', r => r.hungry || r.empty],
      ['Cleanup', r => r.dirty || r.foul], ['Space', r => r.growth]
    ];
    const detail = h('div', { class: 'gm-detail cr-card' });
    const view = h('select', { 'aria-label': 'Filter exhibits by need' }, filters.map(([label,test],i) => {
      const n = rows.filter(test).length;
      return h('option', { value: i, disabled: !n }, label + ' (' + n + ')');
    }));
    let visible = rows;
    view.onchange = () => { filter = +view.value; show(rows.filter(filters[filter][1])[0]); };
    const choose = h('select', { 'aria-label': 'Choose an exhibit' });
    choose.onchange = () => show(byId.get(+choose.value)!);
    const shift = (d: number) => show(visible[(visible.indexOf(selected) + d + visible.length) % visible.length]);
    const prev = iconBtn('left','Previous exhibit',() => shift(-1));
    const next = iconBtn('right','Next exhibit',() => shift(1));
    const key = (shade: string, label: string) => h('span',null,h('i',{style:'--swatch:'+shade}),label);
    fill(body,h('div',{class:'gm-plan'},h('div',{class:'gm-figure'},map.el,
      h('div',{class:'gm-key'},key(colors.urgent,'Urgent'),key(colors.soon,'Check soon'),key(colors.clear,'No alerts')),
      h('small',null,'Choose an exhibit on the map or step through the list in order of need.')),
      h('div',{class:'gm-side'},view,h('div',{class:'cr-select'},prev,choose,next),detail)));
    function show(r: CareRow,restoreFocus=false) {
      if (!r) return;
      if(selected!==r)task='';
      selected = r;
      if (!filters[filter][1](r)) filter = 0;
      view.value = String(filter);
      visible = rows.filter(filters[filter][1]);
      const included = new Set(visible);
      fill(choose,visible.map(q => h('option',{value:q.e.id},numbers.get(q) + '. ' + q.e.name)));
      choose.value = String(r.e.id);
      prev.disabled = next.disabled = visible.length < 2;
      const { e, low, sick, room, assigned, active } = r;
      const focus = sick[0] ?? low, space = e.tiles.length;
      const trip=careTrip(app,r,task,v=>{task=v;show(r,true);},leave);
      task=trip.name;
      const patients = sick.map(a => {
        const vet = helpFor(s,'heal',a.id);
        const note = vet.state === 'none' ? 'Hire a vet' : vet.state === 'unassigned' ? 'Assign a vet' :
          vet.state === 'blocked' ? 'Vet route blocked' : vet.state === 'coming' ? 'Vet on the way' :
          vet.state === 'working' ? 'In treatment' : 'Waiting for a vet';
        return h('button',{class:'gm-list-link cr-patient',onclick:leave(() => app.show({type:'animal',id:a.id}))},
          icon('heart'),a.name + ' · ' + a.sick + ' · ' + note);
      });
      fill(detail,
        h('div',{class:'cr-title'}, focus ? app.portrait('species',focus.species) : icon(e.tank?'wave':'yard'),
          h('div',null,h('h3',null,e.name),h('small',null,plural(r.herd.length,'animal') + ' · ' + (e.tank?'Tank':'Land')))),
        h('div',{class:'cr-flag',style:'--flag:'+color(r)},concerns(r) || 'No alerts'),
        line('Food',mealsLeft(e),r.empty),
        low && line('Lowest fullness',Math.round(low.hunger)+'% · '+low.name,r.hungry),
        line('Dirt',Math.round(e.dirt)+'%',r.dirty),
        e.tank && line('Water quality',Math.round(e.waterQuality)+'%',r.foul),
        line('Space needed',room.now+' of '+plural(space,'tile'),r.tight),
        room.grown > room.now && line('When grown',plural(room.grown,'tile'),r.growth),
        trip.el,
        h('div',{class:'cr-team'}, h('b',null,assigned.length ? 'Assigned · '+assigned.map(p => p.name).join(', ') :
          st.staff.some(p => p.role === (e.tank?'aquarist':'keeper') && !p.assigned.length)
            ? 'Roaming '+(e.tank?'marine biologists':'zookeepers') : 'No carer available'),
          active.filter(p=>p.task.type+'-'+p.task.id!==task).map(p => h('button',{class:'gm-list-link',onclick:leave(() => app.show({type:'staff',id:p.id}))},
            p.name + ' · ' + taskWord(p))),
          patients),
        h('div',{class:'gm-acts'},
          btn('View exhibit',leave(() => app.show({type:'exhibit',id:e.id})),{kind:'main',icon:'eye'}),
          btn('Feeding spot',leave(() => app.feedingSpot(e.id,true)),{icon:'food'}),
          btn('Resize',leave(() => app.resizeExhibit(e.id,true)),{icon:'expand'})));
      if(restoreFocus)trip.el.querySelector('select')?.focus({preventScroll:true});
      map.overlay({
        label:'Care map. Select an exhibit, drag to pan or use the arrow keys. Use plus or minus to zoom.',
        color:() => '#ecd5a1',
        plot:{hide:new Set(byId.keys()),pick:t => { const q = rowAt(t); if (q) show(q); },title:t => {
          const q = rowAt(t); return q ? q.e.name + ' · ' + (concerns(q) || 'No alerts') : '';
        }},
        draw(g,x,y,k) {
          g.save();
          for (const q of rows) {
            g.fillStyle = included.has(q) ? color(q) : '#798c78';
            for (const i of q.e.tiles) g.fillRect(Math.floor(x(i)-k/2),Math.floor(y(i)-k/2),Math.ceil(k+.1),Math.ceil(k+.1));
          }
          g.textAlign='center'; g.textBaseline='middle'; g.font='bold 24px Signika, sans-serif';
          for (const q of visible) {
            const t = centers.get(q)!;
            if (q === r || k*Math.sqrt(q.e.tiles.length) < 35) continue;
            g.fillStyle='#1e362d'; g.fillText(String(numbers.get(q)),x(t),y(t));
          }
          g.restore();
          trip.plot?.(g,x,y,k);
        }
      },centers.get(r)!);
    }
    // Whoever was looked after in the meantime makes room for the next in need.
    if (!filters[filter][1](selected)&&!m.spot.exhibit) selected = rows.find(filters[filter][1]) ?? selected;
    show(selected);
  }

  function planPage(message = '') {
    switchPage(true);
    const id = selected?.e.id;
    rows = careSnapshot(s);
    selected = rows.find(r => r.e.id === id) ?? rows[0];
    const plan = carePlan(s,rows), chosen = new Set(plan);
    const remain = h('b'), label = h('span');
    const apply = btn(label,() => {
      const ok = postCare(s,[...chosen]);
      if (ok) app.sfx('place');
      planPage(ok ? plural(chosen.size,'assignment')+' applied. Staff will finish their current jobs first.' : 'Staff changed. Review the new suggestions.');
    },{icon:'check',kind:'main'});
    const undo = btn('Undo last batch',() => {
      if (undoCare(s)) planPage('Previous assignments restored.');
    },{icon:'undo'});
    const rovers = st.staff.filter(p => !p.assigned.length && (p.role === 'keeper' || p.role === 'aquarist'));
    const refresh = () => {
      label.textContent = 'Apply ' + plural(chosen.size,'assignment');
      remain.textContent = (rovers.length - chosen.size) + ' of ' + rovers.length + ' will keep roaming';
      apply.disabled = !chosen.size;
      toggleLabel.textContent = chosen.size === plan.length ? 'Select none' : 'Select all';
    };
    const list = h('div',{class:'cr-posts'});
    for (const order of plan) {
      const p = s.d.byId.staff(order.staff)!, r = rows.find(q => q.e.id === order.exhibit)!;
      const tick = h('input',{type:'checkbox',checked:true});
      tick.onchange = () => { if (tick.checked) chosen.add(order); else chosen.delete(order); refresh(); };
      list.append(h('label',null,tick,h('div',null,h('b',null,r.e.name),
        h('small',null,plural(r.herd.length,'animal') + ' · ' + Math.round(r.e.dirt) + '% dirt' + (r.empty ? ' · No meals' : ''))),
        h('div',null,h('b',null,p.name),h('small',null,ROLE[p.role].name))));
    }
    const toggleLabel = h('span');
    const toggle = btn(toggleLabel,() => {
      const all = chosen.size !== plan.length;
      for (const input of list.querySelectorAll('input')) input.checked = all;
      chosen.clear();
      if (all) for (const o of plan) chosen.add(o);
      refresh();
    });
    const review = vacant.length > 0 && h('div',{class:'cr-vacant'},
      h('strong',null,'Assigned only to empty exhibits'),
      h('p',null,'Keep these assignments for future arrivals or review a worker and uncheck all exhibits to let them roam.'),
      h('div',null,vacant.map(p=>btn([h('b',null,p.name),h('small',null,
        ROLE[p.role].name+' · '+p.assigned.map(id=>s.d.byId.exhibit(id)?.name).join(', '))],
        leave(()=>app.show({type:'staff',id:p.id},undefined,'route')),{icon:'person',title:'Review assignments for '+p.name}))));
    fill(body,review,h('p',null,'Choose nearby zookeepers and marine biologists for busy exhibits. Suggestions preserve existing assignments and keep a quarter of each team free to roam.'),
      h('div',{class:'cr-tools'},remain,h('div',{class:'gm-acts'},plan.length ? toggle : null,canUndoCare(s) && undo,plan.length ? apply : null)),
      plan.length ? list : h('div',{class:'gm-detail'},'No new matches. Suggestions need an occupied exhibit without a local carer and enough staff to keep a roaming reserve. ',
        btn('View staff',leave(() => app.list('staff')),{icon:'person'})));
    refresh();
    status.textContent = message;
  }
  if (m.spot.plan) planPage(); else mapPage();
  return h('div',{class:'gm-sheet'},info,tabs,status,body);
}
