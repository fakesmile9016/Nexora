const appTerms={
  products:'stock saman samaan warehouse barcode सामान स्टॉक माल',
  payroll:'salary payslip wages vetan वेतन सैलरी तनख्वाह',
  tickets:'support complaint issue help सहायता शिकायत',
  billing:'bill invoice invoices customer customers quotation receipt due payment paisa बिल पैसा ग्राहक',
  leads:'lead leads customer customers deals pipeline ग्राहक',
  pos:'pos cash counter checkout cashier बिक्री',leave:'leave leaves chutti chhutti छुट्टी',
  expenses:'expense kharcha kharch खर्च खर्चा',employees:'employee staff team कर्मचारी',
  purchases:'purchase buying kharid खरीद',reports:'account accounts analytics हिसाब',
  college:'college campus university शिक्षा',vendors:'vendor supplier',orders:'order sale'
};
function nearWord(a,b){
  if(a.length<4||Math.abs(a.length-b.length)>1)return false;
  if(a.length>b.length)return nearWord(b,a);
  let i=0;while(i<a.length&&a[i]===b[i])i++;
  if(a.length!==b.length)return a.slice(i)===b.slice(i+1);
  return a.slice(i+1)===b.slice(i+1)||a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2);
}
function appScore(query,key,title,extra=''){
  const words=query.toLowerCase().trim().split(/\s+/);
  const name=title.toLowerCase(),aliases=(appTerms[key]||'').split(' ');
  const tokens=[key,...name.split(/\s+/),...aliases];
  let score=0;
  for(const w of words){
    if(!w)continue;
    if(key===w||name===w)score+=10;
    else if(name.startsWith(w))score+=9;
    else if(tokens.includes(w))score+=8;
    else if(tokens.some(t=>t.startsWith(w)))score+=6;
    else if(tokens.some(t=>nearWord(w,t)))score+=4;
    else if((name+' '+extra).toLowerCase().includes(w))score+=2;
    else return 0;
  }
  return score||1;
}
if(typeof module!=='undefined')module.exports={appScore};
// Search and reminders operate on the signed-in user's filtered workspace only.
function workspaceTools(){
  try{document.documentElement.classList.toggle('night',localStorage.getItem('nexora-theme')==='dark')}catch{}
  const tools=node('div',undefined,'desk-tools');
  const icon=(title,path,fn)=>{
    const b=button('',fn,'light');
    b.title=title;b.setAttribute('aria-label',title);
    b.innerHTML='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
    tools.append(b);return b;
  };
  el('settings').before(tools);
  icon('Smart search (Ctrl+K)','M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6',search);
  const bell=icon('Notifications','M3 18h18l-2-3V9a7 7 0 0 0-14 0v6zM10 21q2 2 4 0',notifications);
  const theme=icon('Dark mode','M21 13a9 9 0 1 1-10-10 8 8 0 0 0 10 10z',()=>{
    const dark=document.documentElement.classList.toggle('night');
    theme.setAttribute('aria-pressed',String(dark));
    try{localStorage.setItem('nexora-theme',dark?'dark':'light')}catch{}
  });
  theme.setAttribute('aria-pressed',String(document.documentElement.classList.contains('night')));
  const seen=new Set();
  const recent=[];
  function jump(key,query=''){
    el('editor').close();
    if(!leaveProfile())return;
    const hash='#'+key;
    if(location.pathname==='/company'&&!key.startsWith('company')){location.assign('/app'+hash);return}
    history.pushState(null,'',hash);route();
    if(query&&!el('searchbox').hidden){el('filter').value=query;render()}
  }
  function row(parent,title,subtitle,fn){
    const b=button('',fn,'tool-result');b.append(node('b',title),node('small',subtitle));parent.append(b);
  }
  function search(){
    if(el('editor').open||el('preview'))return;
    stopPosCamera();
    const form=modal('Smart search'),input=field(form,'Search your workspace','q','search','',false);
    input.placeholder='App, customer, invoice, item or student…';
    const list=node('div',undefined,'tool-results');form.append(list);
    const suggestions=node('div',undefined,'inline');form.insertBefore(suggestions,list);
    for(const word of recent)suggestions.append(button(word,()=>{input.value=word;draw();input.focus()},'secondary'));
    const entries=[];
    const add=(title,where,key,filter='',extra='')=>entries.push({title,where,key,filter,hay:[title,where,key,extra].join(' ').toLowerCase()});
    for(const [key,name,group] of catalog.entries){
      if(!allowedApp(key))continue;
      add(name,'App · '+group,key);
      if(!modules[key])continue;
      for(const item of records(data,key)){
        const values=item.values.map((v,i)=>displayValue(modules[key][1][i]||'',v));
        const title=key==='leads'?values[1]:values[0];
        add(title,name+' · '+(item.stage||item.barcode||values[1]||''),key,title,[...values,item.barcode,item.stage].join(' '));
      }
    }
    if(role==='owner'){
      add('Staff permissions','Company Admin','company/team');
      add('Payments','Company Admin','company/payments','','paisa payment पैसा');
    }
    if(permitted('billing'))for(const c of data.customers)add(c.name,'Customer','billing/customers',c.name,[c.phone,c.address].join(' '));
    if(permitted('billing')||permitted('reports'))data.docs.forEach((doc,i)=>{
      const id=docNumber(doc,i+1);
      add(id+' · '+data.customers[doc.client].name,doc.stage+' · '+money(doc.amount),permitted('billing')?'billing':'reports/docs',id,doc.item);
    });
    for(const [k,name] of catalog.academic)if(permitted(k))add(name,'College','college/'+k);
    if(permitted('students'))for(const s of data.college?.students||[])add(s.name,s.roll+' · '+s.group,'college/students',s.roll);
    function draw(){
      list.replaceChildren();
      const words=input.value.trim().toLowerCase().split(/\s+/);
      const hits=entries.map(r=>{
        const score=r.where.startsWith('App ·')?appScore(input.value,r.key,r.title,r.where):
          words.every(w=>r.hay.includes(w))?(r.key==='company/payments'?9:3):0;
        return {...r,score};
      }).filter(r=>r.score).sort((a,b)=>b.score-a.score).slice(0,40);
      for(const r of hits)row(list,r.title,r.where,()=>{
        const term=input.value.trim().slice(0,48);
        if(term&&!recent.includes(term)){recent.unshift(term);recent.splice(5)}
        if(r.key==='college/students'&&r.filter){
          campus.group=data.college.students.find(s=>s.roll===r.filter)?.group;
          jump(r.key);const f=el('content').querySelector('[name=find]');if(f){f.value=r.filter;f.oninput()}
        }else jump(r.key,r.filter);
      });
      if(!hits.length)list.append(empty('No matching records or apps.'));
    }
    input.oninput=draw;
    input.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();el('editor').close()}};
    form.onsubmit=e=>{e.preventDefault();list.querySelector('button')?.click()};
    draw();input.focus();
  }
  function reminders(){
    const items=[],today=dayKey();
    function add(id,title,where,key){items.push({id,title,where,key})}
    if(permitted('billing')||permitted('reports'))for(const {doc,i} of openInvoices()){
      if(doc.due&&doc.due<today)add('bill'+i+':'+balance(doc),docNumber(doc,i+1)+' is overdue',money(balance(doc))+' outstanding',permitted('reports')?'reports/late':'billing');
    }
    if(permitted('billing'))data.customers.forEach((c,i)=>{if(c.follow&&c.follow<=today)add('follow'+i+c.follow,c.name,'Follow-up due · '+dateText(c.follow),'billing/customers')});
    if(permitted('products'))records(data,'products').forEach(({values:v},i)=>{if(v[2]<=5)add('stock'+i+':'+v[2],v[0],v[2]+' units left · Low stock','products')});
    for(const [k,stage,name] of [['leave','Requested','Leave request'],['expenses','Submitted','Expense claim'],['payroll','Draft','Salary draft'],['tickets','Open','Support ticket']]){
      if(!permitted(k))continue;
      records(data,k).forEach((r,i)=>{if(r.stage===stage)add(k+i,name,displayValue(modules[k][1][0],r.values[0])+' · '+stage,k)});
    }
    if(permitted('tasks'))records(data,'tasks').forEach(({values:v,stage},i)=>{if(stage!=='Done'&&v[3]<=today)add('task'+i+v[3],v[1],'Task due · '+dateText(v[3]),'tasks')});
    return items;
  }
  function refresh(){
    const n=reminders().filter(r=>!seen.has(r.id)).length;
    bell.dataset.count=n?String(n):'';bell.title='Notifications · '+n+' unread';
  }
  function notifications(){
    stopPosCamera();
    const form=modal('Notification center');
    const list=node('div',undefined,'tool-results'),items=reminders();
    function draw(){
      list.replaceChildren();
      for(const r of items)row(list,(seen.has(r.id)?'':'● ')+r.title,r.where,()=>{seen.add(r.id);refresh();jump(r.key)});
      if(!items.length)list.append(empty('You’re all caught up.'));
    }
    if(items.length)form.append(button('Mark all as read',()=>{items.forEach(r=>seen.add(r.id));draw();refresh()},'secondary'));
    form.append(list);draw();
  }
  document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}});
  refresh();return refresh;
}
