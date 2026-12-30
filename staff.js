const presets=[
  ['Cashier',['pos']],['Accountant',['billing','reports','expenses','journals']],
  ['Teacher',['attendance','results','schedule']],['Admissions',['students','fees']],
  ['Stock manager',['products','vendors','purchases','quality']],
  ['HR & payroll',['employees','payroll','leave','recruitment','timesheets']],
  ['Sales desk',['leads','billing','orders','products']]
];
const appLabel=k=>catalog.permissions.find(([key])=>key===k)?.[1]||k;
function scopeText(m){
  return m.modules?m.modules.map(k=>appLabel(k)+(m.readOnly?.includes(k)?' (view)':'')).join(', '):'All workspace apps';
}
function accessEditor(member){
  const preview=demo||offline;
  const form=modal(preview?'Preview permissions':member?'Manage Staff ID':'Create Staff ID');
  form.className='staff-editor';
  if(member)form.append(node('b',member.email));
  else if(!preview){
    field(form,'Staff ID (email address)','email','email').autocomplete='off';
    const pwd=field(form,'Initial password (10+ characters)','password','password');
    pwd.minLength=10;pwd.maxLength=256;pwd.autocomplete='new-password';
  }
  const label=field(form,'Name or employee ID (optional)','label','text',member?.label||'',false);
  label.maxLength=80;
  const expiry=node('section',undefined,'expiry-panel');
  const choices=node('div',undefined,'expiry-choices'),inputs=node('div',undefined,'expiry-fields');
  const summaryDate=node('small');summaryDate.setAttribute('aria-live','polite');
  expiry.append(node('b','Access duration'),choices,inputs,summaryDate);form.append(expiry);
  const date=field(inputs,'End date','endDate','date','',false);
  const time=field(inputs,'End time','endTime','time','',false);
  const expiration=()=>inputs.hidden?null:new Date(date.value+'T'+time.value).getTime();
  function highlight(id){
    for(const b of choices.children)b.setAttribute('aria-pressed',String(b.dataset.id===id));
    const value=expiration();
    summaryDate.textContent=value===null?'Access stays active until you pause or remove it.':
      !Number.isFinite(value)?'Choose a date and time.':'Ends '+new Date(value).toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true})+' · '+Intl.DateTimeFormat().resolvedOptions().timeZone;
  }
  function duration(id,initial){
    inputs.hidden=id==='none';
    date.disabled=time.disabled=inputs.hidden;date.required=time.required=!inputs.hidden;
    if(!inputs.hidden&&(initial||id!=='custom'||!date.value)){
      const d=initial?new Date(initial):new Date();
      if(!initial)d.setDate(d.getDate()+(id==='custom'?1:Number(id)));
      const local=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString();
      date.value=local.slice(0,10);time.value=local.slice(11,16);
    }
    highlight(id);
  }
  for(const [id,text] of [['none','No expiry'],['7','7 days'],['30','30 days'],['custom','Custom']]){
    const b=button(text,()=>duration(id),'secondary');b.dataset.id=id;choices.append(b);
  }
  inputs.oninput=()=>highlight('custom');
  duration(member?.until?'custom':'none',member?.until);
  const role=field(form,'Access level','role','select');
  role.add(new Option('Viewer · Read only','viewer'));role.add(new Option('Editor · Custom app permissions','editor'));
  role.value=member?.role||'viewer';
  function toggle(text,checked){
    const line=node('label',undefined,'staff-toggle'),check=node('input');
    check.type='checkbox';check.checked=!!checked;line.append(check,text);form.append(line);return check;
  }
  const pause=member&&!preview?toggle('Pause access and end all sessions',member.paused):null;
  const shortcuts=node('div',undefined,'preset-list');
  form.append(node('b','Permission presets'),shortcuts);
  const all=toggle('All workspace apps, including future apps',member?.modules===null);
  const summary=node('div',undefined,'access-summary'),options=node('div',undefined,'scope-tree');
  summary.setAttribute('aria-live','polite');
  const levels=new Map(),note=node('small');
  form.append(summary,note,options);
  for(const group of catalog.groups){
    const section=node('section');section.append(node('h3',group));options.append(section);
    for(const [key,title,category] of catalog.permissions){
      if(group!==category)continue;
      const row=node('label',title),level=node('select');
      for(const [value,name] of [['off','Off'],['view','View'],['edit','Edit']])level.add(new Option(name,value));
      level.setAttribute('aria-label',title+' permission');level.onchange=refresh;
      row.append(level);section.append(row);levels.set(key,level);
    }
  }
  function selected(mode){
    return [...levels].filter(([,s])=>mode?s.value===mode:s.value!=='off').map(([k])=>k);
  }
  function refresh(){
    const viewer=role.value==='viewer';
    for(const [key,s] of levels){
      s.options[2].disabled=viewer;
      if(viewer&&s.value==='edit')s.value='view';
      s.disabled=false;
    }
    for(const [key,deps] of Object.entries(catalog.requires)){
      const mode=levels.get(key).value;
      if(mode==='off')continue;
      for(const dep of deps){
        const s=levels.get(dep);
        if(mode==='edit'||s.value==='off')s.value=mode;
        if(mode==='edit')s.disabled=true;
      }
    }
    for(const s of levels.values())s.parentElement.dataset.level=s.value;
    const keys=selected(),edits=selected('edit');
    options.hidden=all.checked;
    summary.textContent=all.checked?'All apps · '+(viewer?'Read only':'View and edit'):
      keys.length+' selected · '+edits.length+' edit · '+(keys.length-edits.length)+' view only';
    const tips=[];
    if(all.checked)tips.push('Includes salary, financial and student records.');
    else{
      if(keys.includes('pos'))tips.push(edits.includes('pos')?'POS allows sales and stock deductions. Editing items requires Inventory edit access.':'POS catalogue only. Select Edit for checkout.');
      if(keys.includes('reports'))tips.push('Reports include invoices and receipts.');
      if(keys.some(k=>catalog.requires[k]))tips.push('Stock workflows include Inventory. Sales also requires Invoicing.');
      if(catalog.academic.some(([k])=>keys.includes(k)))tips.push('Selected college sections include student names, roll numbers and batches.');
      if(keys.includes('payroll'))tips.push('Payroll includes salary slips and monthly drafts.');
    }
    note.textContent=tips.join(' ');note.hidden=!tips.length;
    const saveButton=form.querySelector('button[type=submit]');
    if(saveButton)saveButton.disabled=!all.checked&&!keys.length;
    for(const b of shortcuts.children)b.setAttribute('aria-pressed',String(!all.checked&&b.dataset.keys===keys.slice().sort().join(',')));
  }
  function apply(keys,viewOnly=[]){
    all.checked=keys===null;
    for(const [k,s] of levels)s.value=keys?.includes(k)?viewOnly.includes(k)?'view':'edit':'off';
    refresh();
  }
  for(const [title,keys] of presets){
    const b=button(title,()=>apply(keys),'secondary');
    b.dataset.keys=keys.slice().sort().join(',');shortcuts.append(b);
  }
  shortcuts.append(button('Clear',()=>apply([]),'plain'));
  role.onchange=refresh;all.onchange=refresh;
  form.append(node('small','Related apps may show linked names. Company settings and access management are always owner-only.'));
  if(preview)form.append(node('p','Sign in as a company owner to create staff accounts.','muted'),button('Done',()=>el('editor').close()));
  else submit(form,member?'Save permissions':'Create Staff ID',async values=>{
    const until=expiration();
    if(until!==null&&(!Number.isFinite(until)||until<=Date.now())&&!pause?.checked)
      return alert('Choose a future date or clear the expiry.');
    const modules=all.checked?null:selected();
    if(modules&&!modules.length)return alert('Select at least one app.');
    const body={...Object.fromEntries(values),modules,readOnly:modules&&role.value==='editor'?selected('view'):[],until,paused:!!pause?.checked};
    delete body.endDate;delete body.endTime;
    if(member)Object.assign(body,{id:member.id,version:member.version});
    await api(member?'/team/role':'/team',body);
    el('editor').close();await load();render();toast(member?'Permissions saved':'Staff login created');
  });
  apply(member?member.modules:preview?['attendance','results','schedule']:[],member?.readOnly);
}
async function endMember(member,remove){
  if(!confirm(member.email+'\n'+(remove?'Remove login and end all sessions? Business records stay.':'End all sessions? This person can sign in again.')))return;
  try{
    await api(remove?'/team/remove':'/team/signout',{id:member.id,version:member.version});
    render();toast(remove?'Access removed':'Sessions ended');
  }catch(e){alert(e.message)}
}
async function staffCentre(panel){
  const preview=demo||offline;
  action(preview?'Try permissions':'+ Create Staff ID',()=>accessEditor());
  const box=node('div',undefined,'staff-centre'),intro=node('div',undefined,'staff-intro');
  const title=node('div');
  title.append(node('h2','Staff IDs & Permissions'),node('p',preview?'Try a permission set without creating a staff account.':'Staff sign in with their email address and password. Choose which apps they can view or edit.'));
  const signIn=node('a','Staff login ↗','btn secondary');signIn.href='/login?staff=1';signIn.target='_blank';signIn.rel='noopener';
  intro.append(title,signIn);panel.append(box);box.append(intro);
  if(preview){
    const sample=node('section',undefined,'preset-gallery');
    for(const [name,keys] of presets){
      const b=button('',()=>accessEditor({email:name+' · Preview',modules:keys,role:'editor'}),'secondary');
      b.append(node('b',name),node('small',scopeText({modules:keys})));sample.append(b);
    }
    box.append(sample);return;
  }
  let team;
  try{team=(await api('/team')).filter(m=>m.role!=='customer')}
  catch(e){box.append(empty(e.message));return}
  if(!box.isConnected)return;
  const editors=team.filter(m=>m.role==='editor').length;
  el('summary').append(metric('Staff accounts',team.length),metric('Editors',editors),metric('Viewers',team.length-editors),
    metric('Selected apps',team.filter(m=>m.modules).length));
  const tools=node('div',undefined,'staff-tools');
  const search=node('input');search.type='search';search.placeholder='Search name, email, role or app';search.setAttribute('aria-label',search.placeholder);
  const filter=node('select');filter.setAttribute('aria-label','Filter staff by app');
  filter.add(new Option('All staff',''));filter.add(new Option('All apps access','*'));filter.add(new Option('Paused or expired','inactive'));
  for(const [key,label] of catalog.permissions)filter.add(new Option(label,key));
  const list=node('div',undefined,'staff-list');
  tools.append(search,filter,button('Access history',()=>{view='history';render()},'secondary'));
  box.append(tools,list);
  function draw(){
    list.replaceChildren();
    const q=search.value.trim().toLowerCase();
    for(const m of team){
      const inactive=m.paused?'Paused':m.until&&m.until<=Date.now()?'Expired':'';
      if(filter.value==='inactive'?!inactive:filter.value&&m.modules&&!m.modules.includes(filter.value))continue;
      if(![m.label,m.email,m.role,scopeText(m),...(m.modules||catalog.permissions.map(([k])=>k))].join(' ').toLowerCase().includes(q))continue;
      const row=node('article',undefined,'staff-row'),info=node('div'),ops=node('div',undefined,'inline');
      const title=node('div',undefined,'inline');
      title.append(node('b',m.label||m.email),node('span',m.role,'badge '+(m.role==='editor'?'good':'')));
      if(inactive)title.append(node('span',inactive,'badge pending'));
      info.append(title);
      if(m.label)info.append(node('small',m.email));
      info.append(node('small',scopeText(m)),node('small',m.devices+' active session'+(m.devices===1?'':'s')+
        (m.until?' · Expires '+new Date(m.until).toLocaleString('en-IN'):'')));
      ops.append(button('Permissions',()=>accessEditor(m),'secondary'),button('End sessions',()=>endMember(m,false),'plain'),button('Remove',()=>endMember(m,true),'plain'));
      row.append(info,ops);list.append(row);
    }
    if(!list.childElementCount)list.append(empty(team.length?'No matching staff.':'Choose + Create Staff ID to create the first login.'));
  }
  filter.onchange=search.oninput=draw;draw();
}
async function accessHistory(panel){
  const box=node('section',undefined,'staff-list');
  panel.append(node('p','Last 100 account changes for this company, newest first.','muted'),box);
  try{
    const history=await api('/team/history');
    if(!history.length)box.append(empty('No changes recorded yet.'));
    for(const entry of history){
      const row=node('article',undefined,'staff-row'),info=node('div');
      const describe=d=>d.role==='customer'?'Customer access':[d.label,d.role,scopeText(d),d.paused?'Paused':'',d.until?'Until '+new Date(d.until).toLocaleString('en-IN'):''].filter(Boolean).join(' · ');
      const d=entry.details;
      info.append(node('b',entry.event+' · '+entry.email));
      if(d.previous)info.append(node('small','Before: '+describe(d.previous)));
      info.append(node('small',(d.previous?'After: ':'')+describe(d)));
      row.append(info,node('small',new Date(entry.created).toLocaleString('en-IN')));box.append(row);
    }
  }catch(e){box.append(empty(e.message))}
}
