'use strict';
const demo=['/demo','/explore'].includes(location.pathname);
const offline=location.protocol==='file:';
const storageKey='khatadesk-v1';
const {calculateLine}=ledger;
const modules={
  leads:['Sales leads',['Customer:customers','Opportunity','Expected value:money'],['New','Contacted','Proposal','Won','Lost']],
  vendors:['Suppliers',['Supplier name','Phone:tel'],[]],
  products:['Stock',['Product name','Selling price:money','Opening units:units'],[]],
  purchases:['Purchase orders',['Supplier:vendors','Product:products','Quantity:qty','Unit cost:money'],['Ordered','Received']],
  orders:['Product sales',['Customer:customers','Product:products','Quantity:qty'],[]],
  projects:['Projects',['Project name','Customer:customers','Due date:date'],['Active','Completed']],
  employees:['Employees',['Employee name','Department'],[]],
  tasks:['Project tasks',['Project:projects','Task name','Assigned to:employees','Due date:date'],['Open','In progress','Done']],
  leave:['Time off',['Employee:employees','From:date','Until:date','Reason'],['Requested','Approved']],
  expenses:['Expenses',['Description','Category','Amount:money','Date:date'],['Submitted','Approved']],
  tickets:['Support',['Customer:customers','Issue','Priority:priority'],['Open','In progress','Resolved']],
  payroll:['Payroll register',['Employee:employees','Pay period','Gross pay:money','Deductions:money'],['Draft','Paid']],
  production:['Production',['Material:products','Units consumed:qty','Finished product:products','Units made:qty'],['Planned','Completed']],
  journals:['Journal entries',['Date:date','Description','Debit account','Credit account','Amount:money'],[]],
  subscriptions:['Customer subscriptions',['Customer:customers','Plan','Monthly fee:money','Renewal date:date'],['Active','Cancelled']],
  timesheets:['Timesheets',['Employee:employees','Project:projects','Date:date','Minutes:qty','Work done'],['Submitted','Approved']],
  recruitment:['Recruitment',['Candidate name','Position','Interview date:date'],['Applied','Interview','Offer','Hired']],
  maintenance:['Maintenance',['Equipment','Problem','Technician:employees','Scheduled date:date'],['Requested','Scheduled','Repaired']],
  quality:['Quality checks',['Product:products','Batch reference','Check performed','Inspector:employees'],['Pending','Inspected']],
  appointments:['Appointments',['Customer:customers','Assigned to:employees','Date:date','Time:time','Purpose'],['Booked','Completed']],
  fieldservice:['Field service',['Customer:customers','Technician:employees','Visit date:date','Service address','Work requested'],['Booked','On site','Completed']],
  fleet:['Fleet',['Registration','Vehicle','Driver:employees','Next service:date'],['Active','Retired']],
  knowledge:['Knowledge base',['Article title','Category','Instructions:longtext'],[]],
  events:['Events',['Event name','Date:date','Venue','Capacity:qty'],['Planned','Open','Closed']],
  registrations:['Event registrations',['Event:events','Customer:customers'],['Registered','Attended']],
  rentals:['Rentals',['Customer:customers','Product:products','Quantity:qty','From:date','Until:date'],['Booked','Collected','Returned']],
  pos:['POS checkout',[],[]],
  reports:['Reports',[],[]]
};
const records=(state,key)=>state.erp?.[key]||[];
const appTitle=key=>catalog.entries.find(a=>a[0]===key)?.[1];
const profile=()=>({name:company,...data.profile});
let assigned=null,readOnlyApps=[],accessRevision=0,staffName='',accessUntil=null;
const permitted=key=>!assigned||assigned.includes(key);
const editable=key=>role!=='viewer'&&permitted(key)&&!readOnlyApps.includes(key);
const canWrite=()=>editable(active==='college'?(view==='salary'?'payroll':view):active);
function allowedApp(key){
  if(key==='apps')return true;
  if(key==='company')return role==='owner';
  if(key==='college')return catalog.academic.some(([k])=>permitted(k))||permitted('payroll');
  return permitted(key);
}
const fieldParts=spec=>spec.split(':');
let data,company='Nexora CRM',role='owner',version=0;
let active='',view='',saving=false,toastTimer;
function displayValue(spec,value){
  const [,type]=fieldParts(spec);
  if(type==='customers')return data.customers[value]?.name||'—';
  if(modules[type])return records(data,type)[value]?.values[0]||'—';
  return type==='money'?money(value):type==='date'?dateText(value):String(value);
}

function toast(message){
  clearTimeout(toastTimer);el('toast').textContent=message;el('toast').hidden=false;
  toastTimer=setTimeout(()=>el('toast').hidden=true,3200);
}
async function load(){
  const result=await api('/workspace');
  data=result.state;company=result.name;role=result.role;version=result.version;
  assigned=result.modules??null;readOnlyApps=result.readOnly??[];accessRevision=result.revision;
  staffName=result.label||'';accessUntil=result.until;
}
async function syncAccess(){
  if(document.hidden||role==='owner'||offline||demo)return;
  try{
    const access=await api('/workspace/access');
    if(access.revision!==accessRevision||access.role!==role)location.reload();
  }catch(error){
    if([401,403].includes(error.status))location.replace('/login?staff=1');
  }
}
async function save(next){
  if(!canWrite()||saving)return false;
  saving=true;
  try{
    for(const doc of next.docs.slice(data.docs.length)){
      doc.created=new Date().toISOString();doc.brand=profile().name;
    }
    if(offline)localStorage.setItem(storageKey,JSON.stringify(next));
    else if(!demo){
      const result=await api('/workspace',{state:next,version});
      version=result.version;
      if(result.state){
        data=result.state;el('editor').close();render();toast('Changes saved');return result;
      }
      for(const [i,doc] of next.docs.entries()){
        if(!data.docs[i]||(data.docs[i].stage==='Quotation'&&doc.stage==='Bill'))doc.created=result.issued;
      }
    }
    data=next;el('editor').close();render();toast(demo?'Preview updated. Changes will reset when you refresh.':'Changes saved');return true;
  }catch(error){
    alert(error.message);
    if([401,403,409].includes(error.status))location.reload();
    return false;
  }finally{saving=false}
}
function modal(title){
  el('formTitle').textContent=title;
  const form=node('form');el('formBody').replaceChildren(form);
  el('editor').showModal();el('editor').scrollTop=0;
  return form;
}
el('close').onclick=()=>el('editor').close();
function field(form,title,name,type='text',value='',required=true){
  const label=node('label',title);
  const input=node(['select','textarea'].includes(type)?type:'input');
  if(input.tagName==='INPUT')input.type=type;
  input.name=name;input.required=required;input.value=value??'';
  if(['text','tel','email','textarea'].includes(type))input.maxLength=type==='textarea'?600:200;
  label.append(input);form.append(label);return input;
}
function submit(form,label,action){
  const item=node('button',label);item.type='submit';form.append(item);
  form.onsubmit=async e=>{
    e.preventDefault();if(item.disabled)return;
    item.disabled=true;
    try{await action(new FormData(form))}catch(error){alert(error.message)}
    finally{item.disabled=false}
  };
  if(form.closest('dialog'))form.querySelector('input,select,textarea')?.focus();
}
function action(text,handler,cls){
  if(canWrite())el('actions').append(button(text,handler,cls));
}
function matches(...values){
  return values.join(' ').toLowerCase().includes(el('filter').value.trim().toLowerCase());
}
function tabs(entries){
  const strip=el('tabs');strip.replaceChildren();
  if(!entries.some(([key])=>key===view))view=entries[0]?.[0]||'';
  if(active==='billing'||active==='reports'||active==='college'||active==='company'){
    const hash='#'+active+(view===entries[0][0]?'':'/'+view);
    if(hash!==location.hash)history.replaceState(null,'',hash);
  }
  for(const [key,label] of entries){
    const b=button(label,()=>{
      if(active==='company'&&view===key)return;
      if(!leaveProfile())return;
      view=key;render();
    });
    b.setAttribute('aria-pressed',String(view===key));strip.append(b);
  }
}
function empty(text){return node('p',text,'empty')}
function heading(text){el('pageTitle').textContent=text;document.title=text+' · Nexora'}
let stopSaleObserver=()=>{};
let refreshReminders=()=>{};
function render(){
  stopSaleObserver();
  refreshReminders();
  const panel=el('content');
  for(const id of ['actions','summary','tabs','content'])el(id).replaceChildren();
  const business=profile().name;
  el('companyMark').textContent=business;
  const roleLabel=({owner:'Owner',viewer:'Viewer',editor:'Staff'})[role];
  el('mode').textContent=[active==='apps'?'':business,staffName,roleLabel].filter(Boolean).join(' · ');
  el('settings').hidden=role!=='owner';
  if(!demo&&!offline)el('settings').href='/company';
  for(const a of document.querySelectorAll('.bar a'))a.classList.toggle('current',a.hash==='#'+active);
  el('workspace').classList.toggle('home',active==='apps');
  for(const a of el('quick').querySelectorAll('a'))a.hidden=!allowedApp(a.hash.slice(1));
  if(assigned)document.querySelector('.bar .brand').href='#apps';
  el('workspace').classList.toggle('admin-space',active==='company');
  el('searchbox').hidden=['company','overview','reports','pos','college'].includes(active);
  el('filter').placeholder=active==='apps'?'Search apps…':'Search records…';
  el('filter').setAttribute('aria-label',el('filter').placeholder.slice(0,-1));
  heading(appTitle(active)||'Applications');
  if(active==='overview')overview(panel);
  else if(active==='college')renderCollege(panel);
  else if(active==='apps')launcher(panel);
  else if(active==='company')companySettings(panel);
  else if(active==='billing')billing(panel);
  else if(active==='reports')reports(panel);
  else if(active==='pos')renderCheckout(panel);
  else if(active==='leads')pipeline(panel);
  else moduleList(panel);
  if(assigned&&role==='editor'&&active!=='apps'&&!canWrite())el('mode').textContent+=' · Read only';
}
function route(){
  if(!leaveProfile()){history.replaceState(null,'','#company/profile');return}
  stopPosCamera();
  const [name,subpage]=location.hash.slice(1).split(/\/|%2f/i);
  if(location.pathname==='/company'&&name&&name!=='company'){
    location.replace('/app'+location.hash);return;
  }
  if(!name&&location.pathname==='/company'&&role==='owner'){
    active='company';view='';render();return;
  }
  active=!name&&role==='owner'&&data.launchApps?.length?'apps':!name||name==='overview'?'overview':(appTitle(name)||name==='company'&&role==='owner')?name:'apps';
  if(!allowedApp(active)){
    active='apps';history.replaceState(null,'','#apps');
    if(name&&name!=='overview')toast('This app is not assigned to you.');
  }
  view=subpage||'';el('filter').value='';el('editor').close();
  render();window.scrollTo(0,0);
}
function launcher(panel){
  heading(assigned?'My apps':'Applications');
  const business=profile().name.trim()||'Workspace';
  const initials=business.split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase();
  const monogram=node('b',initials);monogram.setAttribute('aria-hidden','true');
  el('mode').replaceChildren(monogram,node('span',business),node('small',el('mode').textContent));
  const available=catalog.entries.filter(([key])=>allowedApp(key));
  const groups=catalog.groups.filter(group=>available.some(a=>a[2]===group));
  const selected=role==='owner'?data.launchApps:null;
  tabs([...(selected?.length?['My apps']:[]),'All apps',...groups].map(group=>[group,group]));
  if(role==='owner'){
    const tools=node('div',undefined,'picker-launch');
    tools.append(button('Choose apps',()=>chooseApps(selected||[],async keys=>{
      const next=structuredClone(data);next.launchApps=keys;
      if(!await save(next))return false;
      view='My apps';el('filter').value='';render();
    },{entries:available,note:'This changes your shortcuts, not staff permissions.'}),'secondary'));
    panel.append(tools);
  }
  const grid=node('div',undefined,'tiles');
  const query=el('filter').value.trim();
  if(query&&role==='owner'&&/^(paisa|payment|payments|पैसा)$/i.test(query))grid.append(catalog.tile(['billing','Payments']));
  if(grid.firstChild)grid.firstChild.href='#company/payments';
  for(const entry of available.sort((a,b)=>appScore(query,b[0],b[1])-appScore(query,a[0],a[1]))){
    const key=entry[0];
    const parts=key==='college'?[...catalog.academic,['payroll','Salary']].filter(([k])=>permitted(k)):[];
    if((view==='All apps'||view===entry[2]||view==='My apps'&&selected?.includes(key))&&appScore(query,key,entry[1],[entry[2],...parts.map(([,name])=>name)].join(' '))){
      const tile=catalog.tile(entry);
      if(assigned){
        const writable=key==='college'?parts.some(([k])=>editable(k)):editable(key);
        tile.append(node('small',writable?'Edit':'View','badge '+(writable?'good':'')));
      }
      grid.append(tile);
    }
  }
  if(accessUntil)panel.append(node('p','Access expires '+new Date(accessUntil).toLocaleString('en-IN'),'muted'));
  panel.append(grid.childElementCount?grid:empty('No apps match this search.'));
}
el('filter').oninput=render;
el('filter').onkeydown=e=>{if(e.key==='Enter'&&active==='apps')document.querySelector('.tile')?.click()};
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!el('editor').open&&!el('preview')&&!el('searchbox').hidden&&!e.target.matches('textarea,select,input')){
    e.preventDefault();el('filter').focus();
  }
});
async function start(){
  if(demo){data=sampleWorkspace();el('exit').hidden=el('sample').hidden=false}
  else if(offline)data=JSON.parse(localStorage.getItem(storageKey)||'{"customers":[],"docs":[]}');
  else{
    await load();el('logout').hidden=false;el('logout').onclick=signOut;
    if(role==='owner'&&sessionStorage.getItem('signupApps')){
      const requested=sessionStorage.getItem('signupApps').split(',');
      sessionStorage.removeItem('signupApps');
      if(!data.launchApps&&requested.every(k=>appTitle(k)))chooseApps(requested,async keys=>{
        const next=structuredClone(data);next.launchApps=keys;
        if(!await save(next))return false;
        location.hash='apps';
      });
    }
    if(role!=='owner'){
      document.addEventListener('visibilitychange',syncAccess);
      window.addEventListener('focus',syncAccess);
      setInterval(syncAccess,30000);
    }
    if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
  }
  refreshReminders=workspaceTools();window.onhashchange=route;route();
  el('loading').hidden=true;el('workspace').hidden=false;
}

function customerSelect(form,title='Customer',selected=''){
  const select=field(form,title,'client','select');
  select.add(new Option('Select a customer',''));
  data.customers.forEach((c,i)=>{
    if(active!=='company'||!c.walkIn)select.add(new Option(c.name,String(i)));
  });
  select.value=selected;return select;
}
function addCustomer(after,index){
  const current=data.customers[index];
  const form=modal(current?'Edit contact':'New customer');
  field(form,'Full name / company','name','text',current?.name).readOnly=!!current;
  field(form,'Phone','phone','tel',current?.phone,false);
  field(form,'Billing address','address','textarea',current?.address,false);
  field(form,'GSTIN','gstin','text',current?.gstin,false).maxLength=15;
  field(form,'Next follow-up','follow','date',current?.follow,false);
  submit(form,'Save customer',async fields=>{
    const customer=Object.fromEntries(fields);customer.name=current?.name??customer.name.trim();
    if(!customer.name)return alert('Enter a customer name.');
    const next=structuredClone(data),key=index??next.customers.length;
    next.customers[key]={...current,...customer};
    if(await save(next))after?.(key);
  });
}
function opportunity(index,stage){
  const current=records(data,'leads')[index];
  const form=modal(current?'Edit opportunity':'New opportunity');
  const client=customerSelect(form,'Customer',current?.values[0]??'');
  client.add(new Option('+ New customer','new'));
  const name=field(form,'New customer name','name');
  client.onchange=()=>{name.parentElement.hidden=client.value!=='new';name.required=!name.parentElement.hidden};
  if(!data.customers.length)client.value='new';
  client.onchange();
  field(form,'Opportunity','title','text',current?.values[1]);
  const value=field(form,'Expected value (₹)','amount','number',current?current.values[2]/100:'');
  value.min='0';value.max='9999999';value.step='0.01';
  const status=field(form,'Stage','stage','select');
  for(const s of modules.leads[2])status.add(new Option(s,s));
  status.value=stage||current?.stage||'New';
  const reasons=['Price too high','Competitor selected','Customer not interested','Budget issue','No response'];
  const lost=field(form,'Loss reason','reason','select');
  lost.add(new Option('Select a reason',''));
  for(const reason of [...reasons,'Custom reason'])lost.add(new Option(reason,reason));
  const custom=field(form,'Describe the reason','custom','text','',false);
  if(current?.lossReason){
    lost.value=reasons.includes(current.lossReason)?current.lossReason:'Custom reason';
    if(lost.value==='Custom reason')custom.value=current.lossReason;
  }
  status.onchange=lost.onchange=()=>{
    lost.required=status.value==='Lost';lost.parentElement.hidden=!lost.required;
    custom.required=lost.required&&lost.value==='Custom reason';custom.parentElement.hidden=!custom.required;
  };
  status.onchange();
  submit(form,current?'Save changes':'Add opportunity',async fields=>{
    const title=fields.get('title').trim();
    if(!title||(client.value==='new'&&!name.value.trim()))return alert('Enter a name and opportunity.');
    const next=structuredClone(data);next.erp??={};next.erp.leads??=[];
    const customer=client.value==='new'?String(next.customers.push({name:name.value.trim()})-1):client.value;
    const record={...current,values:[customer,title,Math.round(value.valueAsNumber*100)],stage:status.value};
    if(custom.required&&!custom.value.trim())return alert('Enter a loss reason.');
    if(lost.required)record.lossReason=custom.required?custom.value.trim():lost.value;
    else delete record.lossReason;
    next.erp.leads[index??next.erp.leads.length]=record;
    await save(next);
  });
}
async function moveDeal(i,stage){
  if(!canWrite()||!Number.isInteger(i)||!records(data,'leads')[i]||!modules.leads[2].includes(stage))return;
  const next=structuredClone(data);
  if(next.erp.leads[i].stage===stage)return;
  if(stage==='Lost')return opportunity(i,stage);
  delete next.erp.leads[i].lossReason;
  next.erp.leads[i].stage=stage;await save(next);
}
function pipeline(panel){
  heading('Sales pipeline');tabs([['board','Board'],['list','List']]);
  action('+ New opportunity',()=>opportunity());
  const list=records(data,'leads').map((item,i)=>({...item,i,customer:data.customers[item.values[0]].name}))
    .filter(r=>matches(r.customer,r.values[1],r.stage,r.values[2]/100));
  const stages=modules.leads[2],sum=deals=>money(deals.reduce((n,d)=>n+d.values[2],0));
  const board=node('div',undefined,'board');
  const grid=table(['Opportunity','Customer','Expected value','Stage','Actions','Loss reason']);
  let dragging;
  for(const stage of stages){
    const deals=list.filter(item=>item.stage===stage);
    const col=node('section',undefined,'lane'),head=node('div',undefined,'lane-title');
    head.append(node('b',stage),node('small',deals.length));
    if(canWrite())head.append(button('+',()=>opportunity(undefined,stage),'plain'));
    col.append(head,node('p',sum(deals),'lane-total'));board.append(col);
    col.ondragover=e=>{if(dragging!==undefined){e.preventDefault();col.classList.add('over')}};
    col.ondragleave=e=>{if(!col.contains(e.relatedTarget))col.classList.remove('over')};
    col.ondrop=e=>{e.preventDefault();col.classList.remove('over');moveDeal(dragging,stage)};
    if(!deals.length)col.append(empty('No opportunities'));
    for(const deal of deals){
      const {values,i,customer}=deal;
      const title=canWrite()?button(values[1],()=>opportunity(i),'deal-link'):node('b',values[1]);
      let status=badge(stage);
      const actions=node('div',undefined,'deal-actions');
      if(canWrite()){
        status=node('select');status.setAttribute('aria-label','Stage for '+values[1]);
        for(const s of stages)status.add(new Option(s,s));
        status.value=stage;status.onchange=()=>{const target=status.value;status.value=stage;moveDeal(i,target)};
        if(editable('billing'))actions.append(button('Quote ↗',()=>quotation(values[0],values[1],values[2]),'plain'));
      }
      if(view==='list'){grid.add(title,customer,money(values[2]),status,actions,deal.lossReason||'—');continue}
      const card=node('article',undefined,'deal');
      card.draggable=canWrite();
      card.ondragstart=e=>{dragging=i;e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move'};
      card.ondragend=()=>{dragging=undefined;board.querySelectorAll('.over').forEach(c=>c.classList.remove('over'))};
      const client=node('div',undefined,'client');
      client.append(node('span',customer.slice(0,1).toUpperCase()),customer);
      card.append(title,node('strong',money(values[2])),client);
      if(deal.lossReason)card.append(node('small',deal.lossReason));
      if(canWrite()){actions.prepend(status);card.append(actions)}
      col.append(card);
    }
  }
  panel.append(view==='board'?board:list.length?grid.wrap:empty('No opportunities'));
}

function quotation(selected='',description='',rate=0,invoice=false){
  if(!data.customers.length)return addCustomer(i=>quotation(i,description,rate,invoice));
  const form=modal(invoice?'New invoice':'New quotation');
  const client=customerSelect(form,'Customer',selected);
  const lines=node('div'),total=node('output');
  lines.id='lines';
  function items(){
    return [...lines.children].map(group=>{
      const i=group.elements;
      return calculateLine(i.description.value.trim(),Number(i.qty.value),Math.round(i.rate.value*100),
        Math.round(i.discount.value*100),Math.round(i.tax.value*100));
    });
  }
  function refresh(){total.textContent='Total: '+money(items().reduce((n,l)=>n+l.total,0))}
  function addLine(){
    const group=node('fieldset');
    field(group,'Product or service','description').maxLength=160;
    for(const [name,label,value,min,max,step] of [['qty','Quantity',1,1,100000,1],['rate','Unit rate (₹)','',.01,9999999,.01],['discount','Discount (%)',0,0,100,.01],['tax','Tax (%)',0,0,100,.01]]){
      Object.assign(field(group,label,name,'number',value),{min,max,step});
    }
    group.append(button('Remove item',()=>{if(lines.childElementCount>1){group.remove();refresh()}},'plain'));
    lines.append(group);return group;
  }
  const first=addLine();first.elements.description.value=description;first.elements.rate.value=rate?rate/100:'';
  lines.oninput=refresh;refresh();
  form.append(lines,button('+ Add item',()=>addLine().elements.description.focus(),'secondary'));
  const due=field(form,invoice?'Payment due date':'Quotation valid until','due','date','',false);form.append(total);
  submit(form,invoice?'Save invoice':'Save quotation',async()=>{
    const rows=items(),amount=rows.reduce((n,l)=>n+l.total,0);
    if(!Number.isSafeInteger(amount)||amount<=0||rows.some(l=>!l.description))return alert('Check quantities, rates and descriptions.');
    const next=structuredClone(data);
    next.docs.push({client:Number(client.value),lines:rows,item:rows.map(l=>l.description).join(', '),amount,stage:invoice?'Bill':'Quotation',due:due.value});
    if(await save(next)){
      el('filter').value='';
      if(active!=='billing')location.hash='billing';
      else{view='docs';render()}
    }
  });
}

function recordPayment(i){
  const doc=data.docs[i],remaining=balance(doc);
  const form=modal('Payment · '+docNumber(doc,i+1));
  form.append(node('p',data.customers[doc.client].name+' · Balance '+money(remaining)));
  const value=field(form,'Payment received (₹)','amount','number',remaining/100);
  Object.assign(value,{min:'0.01',max:String(remaining/100),step:'0.01'});
  const method=field(form,'Payment method','method','select');
  for(const m of ledger.methods)method.add(new Option(m,m));
  const reference=field(form,'Receipt / reference (visible to customer)','reference','text','',false);
  reference.maxLength=80;
  submit(form,'Record payment',async()=>{
    const amount=Math.round(value.valueAsNumber*100);
    if(!Number.isSafeInteger(amount)||amount<=0||amount>remaining)return;
    const next=structuredClone(data),invoice=next.docs[i];
    (invoice.payments??=[]).push({amount,date:new Date().toISOString(),method:method.value,reference:reference.value.trim()});
    if(amount===remaining)invoice.stage='Paid';
    await save(next);
  });
}
function metrics(){
  const bills=data.docs.filter(d=>d.stage!=='Quotation');
  const total=bills.reduce((n,d)=>n+d.amount,0),due=bills.reduce((n,d)=>n+balance(d),0);
  el('summary').append(metric('Customers',data.customers.length),metric('Invoiced',money(total)),
    metric('Payments received',money(total-due)),metric('Outstanding',money(due)));
}
function billing(panel){
  metrics();
  action('+ Customer',()=>addCustomer(()=>{view='customers';el('filter').value='';render()}),'secondary');
  action('+ New quotation',()=>quotation(),'secondary');
  action('+ New invoice',()=>quotation('','',0,true));
  tabs([['docs','Quotations & invoices'],['customers','Customers'],['statement','Statement']]);
  if(view==='customers'){
    const list=table(['Customer','Phone','Follow-up','Outstanding','']);
    let count=0;
    data.customers.forEach((c,i)=>{
      if(!matches(c.name,c.phone,c.address))return;
      const due=data.docs.filter(d=>Number(d.client)===i&&d.stage==='Bill').reduce((n,d)=>n+balance(d),0);
      const actions=node('div',undefined,'inline');
      actions.append(button('Statement',()=>{view='statement';el('filter').value='';render();el('statementClient').value=i;el('statementClient').onchange()},'secondary'));
      if(canWrite())actions.append(button('Edit',()=>addCustomer(null,i),'plain'),button('Quote',()=>quotation(i),'plain'));
      list.add(c.name,c.phone||'—',dateText(c.follow),money(due),actions);count++;
    });
    panel.append(count?list.wrap:empty('No customers to show.'));return;
  }
  if(view==='statement'){
    el('searchbox').hidden=true;
    const select=customerSelect(panel),area=node('div');panel.append(area);
    select.id='statementClient';
    select.onchange=()=>{
      area.replaceChildren();if(!select.value)return;
      const customer=data.customers[select.value];let due=0;
      const list=table(['Date','Entry','Invoice','Paid','Balance','']);
      data.docs.forEach((d,i)=>{
        if(Number(d.client)!==Number(select.value)||d.stage==='Quotation')return;
        due+=balance(d);
        let reminder='';
        if(balance(d)>0){
          reminder=node('a','WhatsApp reminder');
          let phone=(customer.phone||'').replace(/\D/g,'');
          if(phone.length===10)phone='91'+phone;
          const message='Hello '+customer.name+', your balance for '+docNumber(d,i+1)+' from '+profile().name+' is '+money(balance(d))+'.'+(d.due?' Due: '+d.due+'.':'');
          reminder.href='https://wa.me/'+phone+'?text='+encodeURIComponent(message);
          reminder.target='_blank';reminder.rel='noopener noreferrer';
        }
        list.add(dateText(d.created),docNumber(d,i+1),money(d.amount),money(d.amount-balance(d)),money(balance(d)),reminder);
        for(const p of d.payments||[])list.add(dateText(p.date),'↳ '+paymentLabel(p),'',money(p.amount),'','');
      });
      area.append(node('h3','Total outstanding: '+money(due)),list.wrap);
    };
    if(data.customers.length){select.value='0';select.onchange()}
    return;
  }
  const list=table(['Document','Customer','Due date','Status','Total','Balance','Actions']);
  let count=0;
  for(let i=data.docs.length-1;i>=0;i--){
    const doc=data.docs[i],c=data.customers[doc.client],id=docNumber(doc,i+1);
    if(!matches(id,c.name,doc.stage,doc.item,doc.amount/100,...(doc.payments||[]).map(paymentLabel)))continue;
    const buttons=node('div',undefined,'inline'),quote=doc.stage==='Quotation';
    const preview=()=>documentPreview(doc,i+1,c,profile());
    buttons.append(button('View / PDF',preview,'secondary'));
    if(canWrite()&&quote)buttons.append(button('Create invoice',async()=>{
      const next=structuredClone(data);next.docs[i].stage='Bill';
      next.docs[i].created=new Date().toISOString();await save(next);
    }));
    if(canWrite()&&doc.stage==='Bill')buttons.append(button('Record payment',()=>recordPayment(i)));
    list.add(button(id,preview,'plain'),c.name,dateText(doc.due),badge(doc.stage,doc),money(doc.amount),quote?'—':money(balance(doc)),buttons);
    count++;
  }
  panel.append(count?list.wrap:empty('No matching documents. New quotations and invoices appear here.'));
}
function reports(panel){
  heading('Business reports');
  tabs([['summary','Summary'],['docs','All documents'],['dues','Outstanding'],['late','Overdue']]);
  if(view!=='summary')return financeReport(panel,view);
  metrics();
  const total=(key,stage,value)=>records(data,key).filter(r=>r.stage===stage).reduce((n,r)=>n+value(r.values),0);
  const list=table(['Category','Value']);
  if(permitted('expenses'))list.add('Approved expenses',money(total('expenses','Approved',v=>v[2])));
  if(permitted('purchases'))list.add('Purchases received',money(total('purchases','Received',v=>v[2]*v[3])));
  if(permitted('leads'))list.add('Won opportunities',money(total('leads','Won',v=>v[2])));
  if(permitted('products'))list.add('Current stock at selling price',money(records(data,'products').reduce((n,r)=>n+r.values[1]*r.values[2],0)));
  const grid=node('div',undefined,'dashboard-grid');
  const details=reportCard('Business totals');
  details.append(list.wrap);
  grid.append(cashChart(),details);
  panel.append(grid);
}

function companyHub(panel){
  metrics();
  const live=!demo&&!offline;
  function shortcut(hash,title,hint){
    const a=node('a');a.href='#'+hash;
    const label=node('span');
    label.append(node('b',title),node('small',hint));
    a.append(label,node('strong','→'));return a;
  }
  const layout=node('div',undefined,'owner-grid');
  const operations=reportCard('Company controls'),work=reportCard('Review & approve');
  const controls=node('div',undefined,'owner-links'),queue=node('div',undefined,'owner-links');
  controls.append(shortcut('company/profile','Business details','Company name, GSTIN & invoice settings'),
    shortcut('company/payments','Payments','Receipts, salary payments & outstanding bills'));
  if(live){
    const staff=shortcut('company/team','Staff ID','Create staff logins and manage permissions');
    controls.append(staff);
    api('/team').then(rows=>{
      const count=rows.filter(r=>r.role==='customer').length;
      staff.querySelector('small').textContent=(rows.length-count)+' staff accounts · Manage roles';

    }).catch(()=>toast('Could not load account counts.'));
  }else controls.append(shortcut('company/team','Staff permissions','Explore role presets & app access'));
  for(const [key,title,stage] of [['payroll','Salary drafts','Draft'],['expenses','Expense claims','Submitted'],['leave','Leave requests','Requested'],['purchases','Purchase orders','Ordered']]){
    const count=records(data,key).filter(r=>r.stage===stage).length;
    queue.append(shortcut(key,title,count+' pending'));
  }
  operations.append(controls);work.append(queue);
  layout.append(operations,work);
  const apps=node('div',undefined,'owner-apps');
  for(const group of catalog.groups){
    const section=reportCard(group);
    for(const [key,name,category] of catalog.entries){
      if(category!==group)continue;
      const link=node('a',name);link.href='#'+key;
      link.insertAdjacentHTML('afterbegin',catalog.icon(key));section.append(link);
    }
    if(group==='Education'){
      for(const [key,label] of [['salary','Staff & salary'],['attendance','Attendance'],['results','Results'],['fees','Student fees'],['schedule','Timetable']]){
        const a=node('a',label);a.href='#college/'+key;section.append(a);
      }
    }
    apps.append(section);
  }
  panel.append(layout,node('h2','Manage all apps','owner-title'),apps);
}

function companyPayments(panel){
  const rows=[];
  data.docs.forEach((doc,i)=>{
    if(doc.stage==='Quotation')return;
    const customer=data.customers[doc.client];
    const payments=doc.payments?.length?doc.payments:doc.stage==='Paid'?[{amount:doc.amount,date:doc.created}]:[];
    for(const p of payments){
      rows.push([dayKey(p.date),doc.source==='pos'?'POS':'Invoice',customer.name,docNumber(doc,i+1),
        p.method||'Unspecified',p.reference||'',p.amount,()=>documentPreview(doc,i+1,customer,profile())]);
    }
  });
  data.college?.fees.forEach((f,i)=>{
    rows.push([f.date,'College fee',data.college.students[f.id].name,'F-'+String(i+1).padStart(4,'0'),f.method,'',f.amount]);
  });
  for(const p of records(data,'payroll')){
    if(p.stage!=='Paid')continue;
    const [id,period,gross,deductions]=p.values;
    rows.push([dayKey(p.paidAt),'Salary',records(data,'employees')[id]?.values[0]||'Staff',period,'Unspecified','',-(gross-deductions)]);
  }
  rows.sort((a,b)=>b[0].localeCompare(a[0]));
  const total=kind=>rows.reduce((sum,r)=>sum+(r[1]===kind?r[6]:0),0);
  const due=openInvoices();
  el('summary').append(metric('Invoices & POS',money(total('Invoice')+total('POS'))),
    metric('College fees received',money(total('College fee'))),metric('Salaries paid',money(Math.abs(total('Salary')))),
    metric('Invoice dues',money(due.reduce((n,{doc})=>n+balance(doc),0))));
  const box=node('div',undefined,'owner-grid');
  box.append(collections(),cashChart());
  const controls=node('div',undefined,'toolbar'),results=node('div');
  const type=node('select'),search=node('input');
  type.setAttribute('aria-label','Payment type');
  for(const name of ['All payments','Invoice','POS','College fee','Salary'])type.add(new Option(name,name));
  search.type='search';search.placeholder='Name, method or reference';search.setAttribute('aria-label','Search payments');
  let csv;
  controls.append(type,search,button('Export CSV',()=>downloadCsv('Payments',csv),'secondary'));
  controls.classList.add('payment-tools');
  function refresh(){
    const headers=['Date','Type','Name','Document / period','Method','Reference','Amount (INR)'];
    const grid=table([...headers,'']);
    csv=[headers];
    for(const r of rows){
      if(type.selectedIndex&&r[1]!==type.value)continue;
      if(!r.slice(0,6).join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))continue;
      const cells=[r[0]||'—',...r.slice(1,6)];
      csv.push([...cells,(r[6]/100).toFixed(2)]);
      grid.add(...cells,(r[6]<0?'−':'')+money(Math.abs(r[6])),r[7]?button('View',r[7],'secondary'):'');
    }
    results.replaceChildren(csv.length>1?grid.wrap:empty('No matching payments.'));
  }
  type.onchange=search.oninput=refresh;refresh();
  panel.append(box,node('h2','Payment history','owner-title'),
    node('p','Recorded payments only. Confirm funds separately before marking a payment as received or paid.','muted'),controls,results);
}

function leaveProfile(){
  return !document.querySelector('.business-form.changed')||confirm('Discard your unsaved company details?');
}
window.addEventListener('beforeunload',e=>{
  if(document.querySelector('.business-form.changed')){e.preventDefault();e.returnValue=true}
});
function profileStudio(panel,form,initial){
  const layout=node('div',undefined,'business-layout'),rail=node('aside',undefined,'business-rail');
  panel.append(layout);layout.append(form,rail);
  form.className='business-form';
  const identity=node('div',undefined,'business-identity');
  const mark=node('span'),title=node('div'),name=node('h2'),status=node('small');
  title.append(name,status);identity.append(mark,title);form.prepend(identity);
  const card=node('section',undefined,'invoice-studio');
  card.innerHTML=`<div class="studio-title"><h2>Invoice preview</h2><span>Live</span></div>
    <div class="studio-paper">
      <div class="studio-top"><strong></strong><b>INVOICE</b></div>
      <p class="studio-contact"></p>
      <div class="studio-line"><span>Sample customer</span><span>INV-0001</span></div>
      <div class="studio-line"><span>Sample item × 1</span><b>₹1,000.00</b></div>
      <div class="studio-line studio-total"><b>Total (INR)</b><b>₹1,000.00</b></div>
      <p class="studio-terms"></p>
    </div>`;
  const draft=()=>Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
  const preview=button('Preview / Print PDF',()=>{
    if(!form.reportValidity())return;
    documentPreview({stage:'Bill',created:new Date().toISOString(),amount:100000,
      lines:[calculateLine('Sample item',1,100000,0,0)]},1,{name:'Sample customer'},draft(),true);
  },'secondary');
  action('Preview PDF',()=>preview.click(),'secondary');
  card.querySelector('.studio-paper').append(nexoraCredit());
  card.append(preview);
  const shortcuts=reportCard('Quick actions');
  shortcuts.classList.add('studio-links');
  const links=[['Manage workspace','manage','projects'],['Payment history','payments','expenses']];
  if(!demo&&!offline)links.push(['Staff ID','team','employees']);
  for(const [label,key,icon] of links){
    const link=button(label,()=>{if(leaveProfile()){view=key;render();window.scrollTo(0,0)}},'plain');
    link.setAttribute('aria-label',label);
    link.insertAdjacentHTML('afterbegin',catalog.icon(icon));link.append(node('span','→'));shortcuts.append(link);
  }
  rail.append(card,shortcuts);
  const actions=node('div',undefined,'business-actions');
  const reset=button('Discard changes',()=>{
    for(const control of form.elements)if(control.name)control.value=initial[control.name]||'';
    refresh();
  },'secondary');
  const commit=form.lastElementChild;
  actions.append(reset,commit);form.append(actions);
  function refresh(){
    const p=draft(),changed=Object.entries(p).some(([k,v])=>v!==(initial[k]||'').trim());
    form.elements.namedItem('name').setCustomValidity(p.name?'':'Enter a company name.');
    name.textContent=p.name||'Your company';
    mark.textContent=name.textContent.split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase();
    form.classList.toggle('changed',changed);
    status.textContent=changed?'Unsaved changes':demo?'Preview workspace':'Company profile';
    reset.disabled=commit.disabled=!changed;
    card.querySelector('strong').textContent=name.textContent;
    card.querySelector('.studio-contact').textContent=[p.address,p.phone,p.email,p.gstin&&'GSTIN: '+p.gstin].filter(Boolean).join('\n');
    card.querySelector('.studio-terms').textContent=p.terms||'Thank you for your business.';
  }
  form.oninput=refresh;refresh();
}
function companySettings(panel){
  heading('Company Admin');
  const live=!demo&&!offline;
  tabs([['manage','Manage'],['payments','Payments'],['profile','Shop & PDF'],
    ['team','Staff ID'],...(live?[['history','Access log']]:[])]);
  if(view==='team')return staffCentre(panel);
  if(view==='history')return accessHistory(panel);
  if(view==='manage')return companyHub(panel);
  if(view==='payments')return companyPayments(panel);
  const form=node('form',undefined,'panel');
  panel.append(form);
  if(view==='profile'){
    form.append(node('h2','Business details'));
    const p=profile();
    field(form,'Business Name','name','text',p.name).maxLength=100;
    field(form,'Phone','phone','tel',p.phone,false).placeholder='+91 00000 00000';
    field(form,'Business email','email','email',p.email,false).placeholder='billing@company.com';
    field(form,'Billing address','address','textarea',p.address,false).placeholder='Street, city, state and PIN code';
    form.append(node('h2','Invoice settings'));
    const gst=field(form,'GSTIN (optional)','gstin','text',p.gstin,false);
    gst.maxLength=15;gst.placeholder='15-character tax ID';
    field(form,'Invoice notes / payment terms','terms','textarea',p.terms,false).placeholder='Payment due within 15 days of issue.';
    submit(form,'Save changes',async fields=>{
      const next=structuredClone(data);
      next.profile=Object.fromEntries([...fields].map(([key,value])=>[key,value.trim()]));
      if(!next.profile.name)return alert('Enter your shop name.');
      if(await save(next))toast(demo?'Preview updated · Resets on refresh':'Company details saved');
    });
    profileStudio(panel,form,p);
    return;
  }
}

const createLabel={employees:'Add Employee',projects:'New Project',payroll:'Create Payslip',recruitment:'Add Candidate',
  expenses:'Add Expense',tickets:'Create Ticket',purchases:'Purchase Order',events:'Create Event',fleet:'Add Vehicle',
  maintenance:'Maintenance Request',vendors:'Add Supplier',tasks:'New Task',leave:'Request Leave',orders:'New Sale',
  production:'New Production Order',journals:'New Journal Entry',subscriptions:'New Subscription',timesheets:'Log Time',
  quality:'New Quality Check',appointments:'Book Appointment',fieldservice:'Schedule Visit',knowledge:'New Article',
  rentals:'New Rental',registrations:'Register Attendee'};
function addRecord(key){
  const [title,fields,stages]=modules[key];
  const form=modal(createLabel[key]||title);
  const missing=new Set();
  for(const spec of fields){
    const [,type]=fieldParts(spec);
    if(type==='customers'&&!data.customers.length)missing.add('billing');
    else if(modules[type]&&!records(data,type).length)missing.add(type);
  }
  if(missing.size){
    form.append(node('p','First add the missing records:'));
    for(const k of missing)form.append(!editable(k)?node('p','Ask your admin to add records in '+appTitle(k)+'.'):button(k==='billing'?'New customer':appTitle(k),()=>{
      if(k==='billing')addCustomer(()=>addRecord(key));else location.hash=k;
    },'secondary'));
    return;
  }
  const controls=fields.map(spec=>{
    const [labelText,type]=fieldParts(spec),label=document.createElement('label');label.textContent=labelText;
    const relation=type==='customers'||Boolean(modules[type]);
    const input=document.createElement(relation||type==='priority'?'select':type==='longtext'?'textarea':'input');
    if(relation){
      input.add(new Option('Select '+labelText,''));
      const choices=type==='customers'?data.customers.map(c=>c.name):records(data,type).map(r=>r.values[0]);
      choices.forEach((name,i)=>input.add(new Option(name,String(i))));
      if(!choices.length)input.options[0].textContent='Add a record first: '+(type==='customers'?'customer':modules[type][0]);
    }else if(type==='priority'){
      for(const p of ['Normal','High','Urgent'])input.add(new Option(p,p));
    }else if(['money','units','qty'].includes(type)){
      input.type='number';input.step=type==='money'?'.01':'1';input.min=type==='qty'?'1':'0';input.max='9999999';
    }else if(type==='longtext'){input.maxLength=10000;input.rows=6}else{input.type=type||'text';input.maxLength=200}
    input.required=type!=='tel';label.append(input);form.append(label);return input;
  });
  const add=node('button',key==='orders'?'Sell & create bill':createLabel[key]||'Save');form.append(add);
  controls[0].focus();
  form.onsubmit=async e=>{
    e.preventDefault();
    const values=controls.map((input,i)=>{
      const type=fieldParts(fields[i])[1];
      if(type==='money')return Math.round(input.valueAsNumber*100);
      return input.type==='number'?input.valueAsNumber:input.value.trim();
    });
    if(values.some((v,i)=>controls[i].required&&v===''))return;
    if(key==='leave'&&values[2]<values[1])return alert('End date must be on or after the start date.');
    const next=structuredClone(data);next.erp??={};next.erp[key]??=[];
    const record={values,stage:stages[0]||''};
    if(key==='rentals'&&values[4]<values[3])return alert('Check the return date.');
    if(key==='registrations'){
      const event=next.erp.events[values[0]],existing=next.erp[key].filter(r=>r.values[0]===values[0]);
      if(event.stage!=='Open'||existing.length>=event.values[3])return alert('Registration is closed or the event is full.');
      if(existing.some(r=>r.values[1]===values[1]))return alert('Customer is already registered.');
    }
    if(key==='payroll'&&values[3]>values[2])return alert('Deductions exceed gross pay.');
    if(key==='production'&&values[0]===values[2])return alert('Select different materials and finished products.');
    if(key==='journals'&&(values[2].toLowerCase()===values[3].toLowerCase()||!values[4]))return alert('Choose different accounts and enter a positive amount.');
    if(key==='orders'){
      const [client,product,qty]=values,p=next.erp.products[product];
      if(qty>p.values[2])return alert('Insufficient inventory.');
      const amount=qty*p.values[1];
      if(!Number.isSafeInteger(amount)||amount<=0)return alert('Enter a valid price and quantity.');
      p.values[2]-=qty;
      const lines=[calculateLine(p.values[0],qty,p.values[1],0,0)];
      next.docs.push({client:Number(client),item:p.values[0]+' × '+qty,lines,amount,stage:'Bill'});
      record.stage='Bill #'+next.docs.length;
    }
    next.erp[key].push(record);add.disabled=true;try{await save(next)}finally{add.disabled=false}
  };
}
function moduleList(panel){
  const key=active,[title,fields,stages]=modules[key];
  if(key==='products')action('+ Add item',()=>productForm());
  else action('+ '+createLabel[key],()=>addRecord(key));
  const labels=fields.map(f=>fieldParts(f)[0]);
  if(key==='products'){labels[2]='Units in stock';labels.push('Barcode');if(canWrite())labels.push('Action')}
  if(key==='payroll')labels.push('Net pay');
  if(stages.length||key==='orders')labels.push('Status');
  if(stages.length&&canWrite())labels.push('Action');
  const grid=table(labels);
  let count=0;
  records(data,key).forEach((record,i)=>{
    const values=record.values.map((value,j)=>displayValue(fields[j],value));
    if(key==='products')values.push(record.barcode||'—');
    if(!matches(...values,record.stage))return;
    if(key==='products'&&canWrite())values.push(button('Edit item',()=>productForm(i),'secondary'));
    if(key==='payroll')values.push(money(record.values[2]-record.values[3]));
    if(stages.length||key==='orders')values.push(badge(record.stage));
    const target=stages[stages.indexOf(record.stage)+1];
    if(target&&canWrite()){
      const btn=button(({Approved:'Approve',Offer:'Extend Offer','In progress':'Mark as In Progress'})[target]||'Mark as '+target,async()=>{
      const next=structuredClone(data);next.erp[key][i].stage=target;
        if(key==='payroll'&&target==='Paid'){
          if(!confirm('Confirm that this salary has already been paid. No money will be transferred.'))return;
          next.erp[key][i].paidAt=new Date().toISOString();
        }
      if(key==='rentals'){
        const [,product,qty]=record.values,stock=next.erp.products[product].values;
        if(target==='Collected'&&stock[2]<qty)return alert('Insufficient stock.');
        stock[2]+=target==='Collected'?-qty:qty;
      }
      if(key==='production'&&target==='Completed'){
        const [material,used,product,made]=record.values,stock=next.erp.products;
        if(stock[material].values[2]<used)return alert('Insufficient material stock.');
        stock[material].values[2]-=used;stock[product].values[2]+=made;
      }
      if(key==='purchases'&&target==='Received'){
        const [,product,qty]=record.values;next.erp.products[product].values[2]+=qty;
      }
      btn.disabled=true;try{await save(next)}finally{btn.disabled=false}
      },'secondary');
      values.push(btn);
    }else if(stages.length&&canWrite())values.push('—');
    grid.add(...values);count++;
  });
  panel.append(node('h2',title,'list-title'),count?grid.wrap:empty(el('filter').value?'No matching records.':'No records yet.'));
}
start().catch(error=>{
  if(error.status===401||error.status===403)return location.replace('/login');
  el('loading').textContent='Workspace unavailable. '+error.message;
});
