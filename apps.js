// Original two-tone app marks, shared by the catalogue and workspace.
const catalog = (() => {
  const path=(fill,d)=>`<path fill="${fill}" d="${d}"/>`;
  const rect=(fill,x,y,w,h,r=3)=>`<rect fill="${fill}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
  const dot=(fill,x,y,r)=>`<circle fill="${fill}" cx="${x}" cy="${y}" r="${r}"/>`;
  const line=(color,d,width=3)=>`<path stroke="${color}" stroke-width="${width}" fill="none" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
  const white='#fff', purple='#7854ea', plum='#4b2aab', lilac='#b291ff', teal='#0cbaa0', sea='#087c87',
    mint='#63e0bb', orange='#ff9141', red='#ed5059', pink='#f46da6', rose='#bc3676', sky='#49c5f9', blue='#3675e8', navy='#28449f', gold='#ffcf50';
  const sheet=(a,b)=>path(a,'M12 3h17l10 10v28q0 4-4 4H12q-4 0-4-4V7q0-4 4-4')+path(b,'M29 3v7q0 4 4 4h6v9l-10-9z')+path(white,'M29 3v7q0 4 4 4h6z');
  const person=(x,y,c1,c2)=>dot(c1,x,y,7)+path(c2,`M${x-12} ${y+21}a12 12 0 0 1 24 0q0 2-2 2h-20q-2 0-2-2`);
  const check=line(white,'M15 24l6 6 12-13',4);
  const calendar=rect(purple,4,9,40,34,6)+path(lilac,'M4 18v-4q0-6 6-6h28q6 0 6 6v4z')+line(plum,'M14 5v7m20-7v7',5);
  const entries=[
    ['college','College','Education',path(plum,'M9 21v14q15 12 30 0V21z')+path(purple,'M1 17L24 5l23 12-23 12z')+line(gold,'M24 17l18 5v13',3)+dot(gold,42,36,3)],
    ['leads','CRM','Sales',dot(gold,33,12,9)+path(lilac,'M2 38L16 13q2-4 5 0l15 29H5q-5 0-3-4')+path(purple,'M13 42l14-23q3-5 6 0l13 19q2 4-3 4z')+path(plum,'M13 42l12-20 11 20z')],
    ['orders','Sales','Sales',rect(mint,4,26,10,16)+rect(teal,18,19,10,23)+rect(sea,32,6,10,36)+line('#0c695f','M5 21L20 9h-9m9 0v9',4)],
    ['billing','Invoicing','Finance',sheet(orange,red)+line(white,'M15 17h7m-7 7h17m-17 7h10')+dot(red,34,35,11)+line(white,'M30 31h8m-8 3h8m-5-3c5 0 4 6-2 6l5 4',1.8)],
    ['products','Inventory','Operations',path(sky,'M3 13L24 2l21 11v22L24 46 3 35z')+path(blue,'M3 13l21 11v22L3 35z')+path(navy,'M45 13L24 24v22l21-11z')+path('#9be7ff','M11 9l21 11v9l6-3v-9L17 6z')],
    ['projects','Projects','Services',path(rose,'M3 12q0-5 5-5h10l6 6h15q5 0 5 5v19H3z')+rect(pink,8,16,32,22)+path('#f95585','M4 24q0-4 4-4h34q5 0 4 5l-3 12q-1 5-6 5H9q-5 0-6-5L1 25q0-5 3-1')+line(white,'M16 30l5 5 10-10',3.5)],
    ['pos','Point of Sale','Sales',rect(plum,4,10,40,24,5)+rect(lilac,9,15,30,13)+rect(purple,9,36,30,6)+path(gold,'M16 4h17v16l-4-3-4 3-4-3-5 3z')+line(orange,'M21 9h7m-7 4h4',2)],
    ['employees','Employees','People',person(32,12,orange,red)+person(16,16,gold,orange)+path('#eb5f36','M20 26q8 2 8 10h-8a12 12 0 0 1 0-10')],
    ['reports','Reports','Finance',path(teal,'M21 5a20 20 0 1 0 22 22H21z')+path(sea,'M21 27h22a20 20 0 0 1-32 14z')+path(gold,'M26 2a21 21 0 0 1 20 20H26z')],
    ['appointments','Appointments','Services',calendar+dot(gold,15,26,3)+dot(white,24,26,3)+dot(white,33,26,3)+dot(white,15,35,3)+dot(white,24,35,3)],
    ['purchases','Purchase','Operations',path(teal,'M6 9h34q6 0 4 6l-5 14H12z')+path(mint,'M16 9h19L22 29H12z')+line(sea,'M3 6h5l7 27h22',4)+dot(sea,17,40,4)+dot(sea,34,40,4)],
    ['tasks','Tasks','Services',rect(blue,7,6,34,39,6)+rect(sky,15,2,18,10,4)+line(white,'M14 21l3 3 5-6m5 3h7M14 33l3 3 5-6m5 3h7')],
    ['expenses','Expenses','Finance',path(rose,'M3 18q0-5 5-6L34 4l4 19H3z')+rect(pink,3,14,40,28,5)+rect(rose,25,21,21,14,5)+dot(gold,32,28,3)],
    ['production','Manufacturing','Operations',rect(red,30,4,10,32)+path(orange,'M3 42V23l13-9v9l14-9v9l14-9v28z')+path(red,'M3 42l13-19v19zm14 0 13-19v19z')+line(white,'M9 33h2m10 0h2m11 0h2',4)],
    ['tickets','Helpdesk','Services',line(navy,'M6 28v-5a18 18 0 0 1 36 0v6q0 12-16 12',5)+rect(sky,2,19,12,17,5)+rect(blue,34,19,12,17,5)+rect(navy,18,38,12,7)],
    ['timesheets','Timesheets','People',dot(sea,24,24,21)+path(mint,'M24 3a21 21 0 0 1 19 30L24 24z')+line(white,'M24 12v13l9 5',4)],
    ['knowledge','Knowledge','Services',path(plum,'M3 8q12-2 21 5 9-7 21-5v31q-12-2-21 5-9-7-21-5z')+path(purple,'M3 8q12-2 21 5v31q-9-7-21-5z')+path(lilac,'M10 3q10 1 14 10v28q-4-9-14-10zm28 0q-10 1-14 10v28q4-9 14-10z')],
    ['vendors','Suppliers','Operations',rect(sea,6,15,36,28)+rect(mint,12,26,10,17,1)+path(teal,'M8 6h32l6 12q0 9-11 4-5 5-11 0-6 5-11 0Q2 27 2 18z')+path(mint,'M16 6h8v16q-6 5-11 0zM32 6h8l6 12q0 9-11 4z')],
    ['leave','Time Off','People',line(rose,'M24 5v32a6 6 0 0 0 12 0',4)+path(pink,'M2 26a22 19 0 0 1 44 0q-6-5-12 0-10-5-20 0-6-5-12 0')+path(red,'M14 26Q13 12 24 7q11 5 10 19-10-5-20 0')],
    ['payroll','Payroll','Finance',sheet(teal,sea)+line(white,'M15 17h7m-7 6h11m-11 6h6')+dot(gold,34,34,11)+dot(orange,34,34,6)],
    ['journals','Journal Entries','Finance',rect(blue,6,4,36,40,5)+rect(navy,6,4,10,40)+line(white,'M22 15h12m-12 7h12m-12 7h7')],
    ['subscriptions','Subscriptions','Sales',line(purple,'M6 17a19 19 0 0 1 33-3l3 5m0-11v11H31',5)+line(teal,'M42 31A19 19 0 0 1 9 34l-3-5m0 11V29h11',5)],
    ['recruitment','Recruitment','People',line(navy,'M30 30l13 13',7)+dot(blue,20,20,18)+dot(sky,20,20,13)+line(white,'M20 14v12m-6-6h12',4)],
    ['maintenance','Maintenance','Operations',path(purple,'M3 36l16-16A15 15 0 0 1 37 3L27 13l8 8 10-10a15 15 0 0 1-17 18L12 45z')+dot(lilac,12,36,3)],
    ['quality','Quality','Operations',path(teal,'M4 9l20-7 20 7v12q0 16-20 25Q4 37 4 21z')+path(sea,'M24 2l20 7v12q0 16-20 25z')+check],
    ['fieldservice','Field Service','Services',path(red,'M24 46Q5 29 5 21a19 19 0 1 1 38 0q0 8-19 25')+dot(orange,24,20,13)+dot(white,24,20,6)],
    ['fleet','Fleet','Operations',path(navy,'M5 25l6-17h26l6 17z')+path(sky,'M11 22l4-10h18l4 10z')+rect(navy,5,31,9,12)+rect(navy,34,31,9,12)+rect(blue,2,21,44,16,6)+line(white,'M9 29h5m20 0h5',4)],
    ['events','Events','Services',calendar+path(gold,'M24 17l3 7 8 1-6 6 2 8-7-4-7 4 2-8-6-6 8-1z')],
    ['registrations','Registrations','Services',path(orange,'M2 9h44v10a6 6 0 0 0 0 12v9H2v-9a6 6 0 0 0 0-12z')+line(red,'M31 10v5m0 7v5m0 7v5',4)+line(white,'M11 25l4 4 9-10')],
    ['rentals','Rentals','Sales',line(rose,'M20 20l22 22m-8-8 7-7',7)+dot(pink,17,17,15)+dot(white,17,17,6)]
  ];
  const groups=[...new Set(entries.map(entry=>entry[2]))];
  function icon(key){
    const entry=entries.find(app=>app[0]===key);
    return `<svg aria-hidden="true" viewBox="0 0 48 48" width="48" height="48">${entry[3]}</svg>`;
  }
  function tile([key,name],prefix=''){
    const a=document.createElement('a');
    a.className='tile';a.href=prefix+'#'+key;
    a.innerHTML='<span class="tile-icon">'+icon(key)+'</span>';
    a.append(name);return a;
  }
  const academic=[['students','Student register & fee totals'],['attendance','Attendance'],['results','Results'],['fees','College fees'],['schedule','Timetable']];
  const permissions=[...entries.filter(([key])=>key!=='college'),...academic.map(([key,label])=>[key,label,'Education'])];
  const requires={orders:['products','billing'],production:['products'],purchases:['products'],rentals:['products']};
  return {entries,groups,icon,tile,permissions,requires,academic};
})();
if(typeof module!=='undefined')module.exports=catalog;

function chooseApps(initial,complete,options={}){
  const entries=options.entries||catalog.entries;
  const selected=new Set(entries.filter(([id])=>initial.includes(id)).map(([id])=>id));
  const dialog=document.createElement('dialog');
  dialog.className='picker';dialog.setAttribute('aria-labelledby','pickerTitle');
  dialog.innerHTML=`<div class="picker-head"><div><h2 id="pickerTitle">Choose your apps</h2>
    <small>Personalize your workspace. You can change your selection later.</small></div>
    <button type="button" class="secondary" aria-label="Close app picker">×</button></div>
    <div class="picker-body"><section><div class="picker-tools"><input type="search" aria-label="Search available apps" placeholder="Search apps or categories">
    <button class="secondary">Select all</button></div><div class="picker-groups"></div></section>
    <aside><div class="picker-count"><strong aria-live="polite"></strong><button class="plain">Clear</button></div>
    <div class="picker-picks"></div><p></p><button class="picker-go">Continue →</button></aside></div>`;
  const find=s=>dialog.querySelector(s),grid=find('.picker-groups'),input=find('input'),go=find('.picker-go'),picks=find('.picker-picks');
  const buttons=new Map();
  for(const group of catalog.groups){
    const block=document.createElement('section'),title=document.createElement('h3');
    title.textContent=group;block.append(title);
    for(const [id,name,category] of entries){
      if(category!==group)continue;
      const item=document.createElement('button');
      item.innerHTML=catalog.icon(id);item.append(name);
      item.onclick=()=>{if(selected.has(id))selected.delete(id);else selected.add(id);draw()};
      buttons.set(id,item);block.append(item);
    }
    if(block.childElementCount>1)grid.append(block);
  }
  function draw(){
    picks.replaceChildren();
    for(const [id,name] of entries){
      const included=selected.has(id);
      buttons.get(id).setAttribute('aria-pressed',String(included));
      if(!included)continue;
      const remove=document.createElement('button');
      remove.innerHTML=catalog.icon(id);remove.append(name);remove.setAttribute('aria-label','Remove '+name);
      remove.onclick=()=>{selected.delete(id);draw()};picks.append(remove);
    }
    find('strong').textContent=selected.size+' app'+(selected.size===1?'':'s')+' selected';
    find('aside p').textContent=selected.size?(options.note||'Your selection will appear under My apps.'):'Choose at least one app.';
    go.disabled=!selected.size;
  }
  function filter(){
    const q=input.value.toLowerCase().trim();
    for(const [id,name,group] of entries)buttons.get(id).hidden=![id,name,group].join(' ').toLowerCase().includes(q);
    for(const block of grid.children)block.hidden=!block.querySelector('button:not([hidden])');
    grid.classList.toggle('no-match',![...buttons.values()].some(b=>!b.hidden));
  }
  input.oninput=filter;
  find('.picker-tools button').onclick=()=>{for(const [id,b] of buttons)if(!b.hidden)selected.add(id);draw()};
  find('.plain').onclick=()=>{selected.clear();draw()};
  find('.picker-head button').onclick=()=>dialog.close();
  go.onclick=async()=>{
    go.disabled=true;
    try{if(await complete([...selected])!==false)dialog.close()}
    catch{find('aside p').textContent='Could not save. Please try again.'}
    finally{go.disabled=!selected.size}
  };
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);draw();dialog.showModal();
}
