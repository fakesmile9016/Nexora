// Calendar dates use the operator's local time, including near midnight.
function dayKey(value=new Date()){
  if(!value)return '';
  if(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
  const d=new Date(value);
  if(!Number.isFinite(d.getTime()))return '';
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function cashSeries(docs,period,now=new Date()){
  const today=dayKey(now);
  const monthly=period==='6m',size=monthly?6:period==='30d'?10:7;
  const slots=Array.from({length:size},(_,i)=>{
    const back=size-1-i;
    const date=monthly?new Date(now.getFullYear(),now.getMonth()-back,1):
      new Date(now.getFullYear(),now.getMonth(),now.getDate()-back*(size===10?3:1)-(size===10?2:0));
    const format=monthly?{month:'short'}:{day:'numeric',month:'short'};
    return {start:dayKey(date),label:date.toLocaleDateString('en-IN',format),billed:0,received:0};
  });
  function include(value,amount,field){
    if(!value)return;
    const day=dayKey(value);
    if(day>today)return;
    const bucket=slots.findLast(slot=>slot.start<=day);
    if(bucket)bucket[field]+=amount;
  }
  for(const doc of docs){
    if(doc.stage==='Quotation')continue;
    include(doc.created,doc.amount,'billed');
    for(const p of doc.payments||[])include(p.date,p.amount,'received');
  }
  return slots;
}
function csvText(rows){
  function cell(value){
    let text=String(value??'');
    if(typeof value==='string'&&/^(?:\s*[=+@-]|[\t\r\n])/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  }
  return '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n');
}
function downloadCsv(name,rows){
  const blob=new Blob([csvText(rows)],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=node('a');
  a.href=url;a.download='Nexora-'+name+'-'+dayKey()+'.csv';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function reportCard(title,link,label){
  const section=node('section',undefined,'report-card');
  const head=node('div',undefined,'report-head');
  head.append(node('h2',title));
  if(link){
    const a=node('a',label+' →');a.href=link;head.append(a);
  }
  section.append(head);return section;
}
function cashChart(){
  const card=reportCard('Invoiced vs collected');
  const period=node('select');
  period.setAttribute('aria-label','Chart period');
  for(const [key,title] of [['7d','Last 7 days'],['30d','Last 30 days'],['6m','Last 6 months']])period.add(new Option(title,key));
  card.firstChild.append(period);
  const legend=node('div',undefined,'chart-legend'),plot=node('div',undefined,'chart-plot');
  const output=node('p',undefined,'chart-detail');output.setAttribute('aria-live','polite');
  card.append(legend,plot,output);
  function draw(){
    const slots=cashSeries(data.docs,period.value);
    const max=Math.max(1,...slots.flatMap(s=>[s.billed,s.received]));
    legend.replaceChildren();
    for(const [field,label] of [['billed','Invoiced'],['received','Collected']]){
      const key=node('span',label,field);
      key.append(node('b',money(slots.reduce((n,s)=>n+s[field],0))));legend.append(key);
    }
    plot.replaceChildren();
    const scale=node('div',undefined,'chart-scale');
    const short=new Intl.NumberFormat('en-IN',{notation:'compact',maximumFractionDigits:1});
    for(const part of [1,.75,.5,.25,0])scale.append(node('span','₹'+short.format(max*part/100)));
    plot.append(scale);
    const columns=node('div',undefined,'chart-columns');plot.append(columns);
    let selected;
    slots.forEach((slot,i)=>{
      const group=button('',select,'bar-group');
      const caption=period.value==='30d'?slot.label.split(' ')[0]:slot.label;
      const when=period.value==='30d'?'3 days from '+slot.label:slot.label;
      const text=when+' · Invoiced '+money(slot.billed)+' · Collected '+money(slot.received);
      group.setAttribute('aria-label',text);
      for(const key of ['billed','received']){
        const bar=node('span',undefined,key);
        bar.style.height=(100*slot[key]/max)+'%';group.append(bar);
      }
      group.append(node('small',caption));columns.append(group);
      function select(){
        selected?.classList.remove('selected');group.classList.add('selected');selected=group;
        output.textContent=text;
      }
      group.onfocus=group.onmouseenter=select;
      if(slot.billed||slot.received||i===0)select();
    });
    if(max===1&&!slots.some(s=>s.billed||s.received)){
      plot.replaceChildren(empty('No invoices or payments dated in this period.'));output.textContent='';
    }
  }
  period.onchange=draw;draw();return card;
}
function followUps(){
  const card=reportCard('Customer follow-ups','#billing/customers','Customers');
  const tasks=data.customers.map((c,i)=>({...c,i})).filter(c=>c.follow).sort((a,b)=>a.follow.localeCompare(b.follow));
  const today=dayKey();
  if(!tasks.length)card.append(empty('Set a follow-up date in Customers to see it here.'));
  for(const c of tasks.slice(0,5)){
    const row=node('div',undefined,'work-row');
    const info=node('div');
    info.append(node('b',c.name),node('small',c.follow===today?'Today':dateText(c.follow),c.follow<today?'late':''));
    row.append(info);
    if(canWrite()){
      row.append(button('Edit',()=>addCustomer(null,c.i),'plain'),button('Done',async()=>{
        const next=structuredClone(data);next.customers[c.i].follow='';await save(next);
      },'secondary'));
    }
    card.append(row);
  }
  return card;
}
function pipelineSummary(){
  const card=reportCard('Sales pipeline','#leads','Open CRM');
  const deals=records(data,'leads');
  const amounts=modules.leads[2].map(stage=>{
    const group=deals.filter(d=>d.stage===stage);
    return {stage,count:group.length,total:group.reduce((n,d)=>n+d.values[2],0)};
  });
  const max=Math.max(1,...amounts.map(s=>s.total));
  for(const {stage,count,total} of amounts){
    const row=node('div',undefined,'stage-line');
    const bar=node('div',undefined,'stage-track'),fill=node('span');
    fill.style.width=(100*total/max)+'%';bar.append(fill);
    row.append(node('span',stage+' · '+count),node('b',money(total)),bar);card.append(row);
  }
  return card;
}
function openInvoices(){
  return data.docs.map((doc,i)=>({doc,i})).filter(({doc})=>doc.stage==='Bill'&&balance(doc)>0)
    .sort((a,b)=>(a.doc.due||'9999').localeCompare(b.doc.due||'9999'));
}
function dueLabel(doc){
  if(!doc.due)return 'No due date';
  const date=dayKey();
  return doc.due===date?'Due today':(doc.due<date?'Overdue · ':'Due ')+dateText(doc.due);
}
function collections(){
  const card=reportCard('Outstanding invoices','#reports/dues','See all');
  const unpaid=openInvoices();
  if(!unpaid.length)card.append(empty('No outstanding invoices.'));
  for(const {doc,i} of unpaid.slice(0,5)){
    const c=data.customers[doc.client],row=node('div',undefined,'work-row');
    const info=node('div');
    info.append(button(c.name,()=>documentPreview(doc,i+1,c,profile()),'deal-link'),
      node('small',docNumber(doc,i+1)+' · '+dueLabel(doc),doc.due&&doc.due<dayKey()?'late':''));
    row.append(info,node('strong',money(balance(doc))));
    if(canWrite())row.append(button('Collect',()=>recordPayment(i),'secondary'));
    card.append(row);
  }
  return card;
}
function overview(panel){
  heading('Business overview');
  action('+ New opportunity',()=>opportunity(),'secondary');
  action('+ New invoice',()=>quotation('','',0,true));
  const due=openInvoices(),today=dayKey();
  const totals=due.reduce((s,{doc})=>{
    s.open+=balance(doc);
    if(doc.due&&doc.due<today){s.late+=balance(doc);s.count++}
    return s;
  },{open:0,late:0,count:0});
  const leads=records(data,'leads').filter(d=>!['Won','Lost'].includes(d.stage));
  const count=(n,label)=>n+' '+label+(n===1?'':'s');
  for(const [label,amount,hint,link] of [
    ['Open pipeline',money(leads.reduce((n,r)=>n+r.values[2],0)),count(leads.length,'active deal'),'#leads'],
    ['Outstanding',money(totals.open),count(due.length,'open invoice'),'#reports/dues'],
    ['Overdue',money(totals.late),totals.count+' past due','#reports/late'],
    ['Customers',data.customers.length,count(data.customers.filter(c=>c.follow&&c.follow<=today).length,'follow-up')+' due','#billing/customers']
  ]){
    const tile=node('a',undefined,'overview-stat');tile.href=link;
    tile.append(node('span',label),node('strong',amount),node('small',hint+' ↗'));el('summary').append(tile);
  }
  const grid=node('div',undefined,'dashboard-grid');
  grid.append(cashChart(),pipelineSummary(),collections(),followUps());panel.append(grid);
}

function financeReport(panel,view){
  const all=data.docs.map((doc,i)=>({doc,i})).reverse();
  const rows=view==='docs'?all:openInvoices().filter(({doc})=>view==='dues'||doc.due&&doc.due<dayKey());
  const total=rows.reduce((n,{doc})=>n+(doc.stage==='Quotation'?0:balance(doc)),0);
  const caption=node('div',undefined,'report-head');
  caption.append(node('h2',rows.length+(rows.length===1?' document':' documents')+' · Balance '+money(total)));
  const list=table(['Number','Customer','Issued','Due','Status','Amount','Balance','']);
  const csv=[['Number','Customer','Issued','Due','Status','Amount (INR)','Paid (INR)','Balance (INR)']];
  const rupees=n=>(n/100).toFixed(2);
  for(const {doc,i} of rows){
    const customer=data.customers[doc.client],quote=doc.stage==='Quotation';
    const id=docNumber(doc,i+1),status=badge(doc.stage,doc);
    const preview=button(id,()=>documentPreview(doc,i+1,customer,profile()),'plain');
    const open=doc.stage==='Bill',late=open&&doc.due&&doc.due<dayKey();
    const due=node('span',dateText(doc.due),late?'late':'');
    list.add(preview,customer.name,dateText(doc.created),due,status,money(doc.amount),quote?'—':money(balance(doc)),
      canWrite()&&editable('billing')&&open?button('Collect',()=>recordPayment(i),'secondary'):'');
    csv.push([id,customer.name,doc.created?dayKey(doc.created):'',doc.due,status.textContent,rupees(doc.amount),
      quote?'':rupees(doc.amount-balance(doc)),quote?'':rupees(balance(doc))]);
  }
  if(rows.length)caption.append(button('Export CSV',()=>downloadCsv(view,csv),'secondary'));
  panel.append(caption,rows.length?list.wrap:empty('No documents in this report.'));
}
if(typeof module!=='undefined')module.exports={dayKey,cashSeries,csvText};
