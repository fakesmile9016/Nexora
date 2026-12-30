// Both the billing desk and the read-only customer portal use this document format.
const el=id=>document.getElementById(id);
const money=n=>'₹'+(n/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const dateText=value=>value?new Date(value).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}):'—';
const balance=doc=>doc.stage==='Paid'?0:doc.amount-(doc.payments||[]).reduce((n,p)=>n+p.amount,0);
const docNumber=(doc,n)=>(doc.stage==='Quotation'?'QT-':'INV-')+String(n).padStart(4,'0');
const paymentLabel=p=>[p.method||'Payment',p.reference].filter(Boolean).join(' · ');
function node(tag,text,cls){
  const element=document.createElement(tag);
  if(text!==undefined)element.textContent=text;
  if(cls)element.className=cls;
  return element;
}
function button(text,action,cls){
  const b=node('button',text,cls);
  b.type='button';b.onclick=action;return b;
}
function metric(label,value){
  const div=node('div');div.append(node('span',label),node('strong',value));return div;
}
function badge(stage,doc){
  const text=stage==='Bill'?(doc?.payments?.length?'Partly paid':'Unpaid'):stage;
  return node('span',text,'badge '+(['Paid','Won','Completed','Approved','Done','Received'].includes(stage)?'good':stage==='Bill'?'pending':''));
}
function table(headings){
  const wrap=node('div',undefined,'table-wrap'),table=node('table'),head=table.createTHead().insertRow(),body=table.createTBody();
  for(const name of headings)head.append(node('th',name));
  wrap.append(table);
  return {wrap,add(...values){
    const tr=body.insertRow();
    values.forEach((value,i)=>{
      const td=tr.insertCell();td.dataset.label=headings[i];td.append(value??'—');
    });
    return tr;
  }};
}
async function api(path,body){
  const response=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const result=await response.json();
  if(!response.ok)throw Object.assign(new Error(result.error),{status:response.status});
  return result;
}
async function signOut(){
  try{await api('/logout',{});location.replace(location.pathname==='/portal'?'/portal/login':'/login')}
  catch(error){alert(error.message)}
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
function nexoraCredit(){
  const credit=node('div','Powered by','nexora-credit');
  const logo=node('img');logo.src='brand.svg';logo.alt='Nexora';
  credit.append(logo);return credit;
}
function documentPreview(doc,number,client,profile,sample=false){
  const quotation=doc.stage==='Quotation',id=docNumber(doc,number);
  const business=profile.name?.trim()||doc.brand||'Business';
  const oldTitle=document.title,active=document.activeElement;
  const preview=node('div');preview.id='preview';preview.setAttribute('role','dialog');
  preview.setAttribute('aria-modal','true');preview.setAttribute('aria-label',id+' preview');
  const tools=node('div',undefined,'paper-tools');
  const paper=node('article');paper.id='receipt';
  const heading=node('div',undefined,'paper-head');
  const contact=node('div'),type=node('div');
  contact.append(node('h1',business));
  function address(parent,info){
    for(const text of [info.address,[info.phone,info.email].filter(Boolean).join('  ·  '),info.gstin&&'GSTIN: '+info.gstin]){
      if(text)parent.append(node('p',text));
    }
  }
  address(contact,profile);
  type.append(node('h2',quotation?'Quotation':doc.source==='pos'?'Receipt':'Invoice'),node('strong',id),badge(doc.stage,doc));
  heading.append(contact,type);
  const details=node('div',undefined,'paper-details'),recipient=node('div'),dates=node('div');
  recipient.append(node('small',quotation?'PREPARED FOR':'BILL TO'),node('h3',client.name));
  address(recipient,client);
  if(doc.created)dates.append(node('p','Issued: '+dateText(doc.created)));
  if(doc.due)dates.append(node('p',(quotation?'Valid until: ':'Due: ')+dateText(doc.due)));
  details.append(recipient,dates);
  const items=table(['#','Product / service','Qty','Rate','Discount','Tax','Amount']);
  let gross=0,discount=0,tax=0;
  if(doc.lines?.length){
    doc.lines.forEach((l,i)=>{
      gross+=l.qty*l.rate;discount+=l.off||0;tax+=l.levy||0;
      items.add(i+1,l.description,l.qty,money(l.rate),l.discount?l.discount/100+'%':'—',l.tax?l.tax/100+'%':'—',money(l.total));
    });
  }else{
    gross=doc.amount;items.add(1,doc.item||'Goods / services','—','—','—','—',money(doc.amount));
  }
  const summary=node('div',undefined,'paper-summary');
  const history=node('div'),totals=node('div');
  if(doc.payments?.length){
    history.append(node('small','PAYMENTS RECEIVED'));
    for(const p of doc.payments)history.append(node('p',dateText(p.date)+' · '+paymentLabel(p)+' · '+money(p.amount)));
  }
  const total=(label,value,cls)=>{
    const pair=node('div',undefined,cls);
    pair.append(node('span',label),node('b',value<0?'−'+money(-value):money(value)));totals.append(pair);
  };
  total('Subtotal',gross);if(discount)total('Discount',-discount);
  if(doc.lines?.length)total('Tax',tax);
  total('Total (INR)',doc.amount,'grand');
  if(!quotation){total('Paid',doc.amount-balance(doc));total('Balance due',balance(doc),'grand')}
  if(doc.tendered!==undefined){total('Cash tendered',doc.tendered);total('Change',doc.tendered-doc.amount)}
  summary.append(history,totals);
  const foot=node('footer');
  if(profile.terms)foot.append(node('small','NOTES & TERMS'),node('p',profile.terms));
  foot.append(node('strong','Thank you for your business.'),node('p','For '+business+' · Authorised signatory','signature'));
  if(sample)paper.append(node('p','SAMPLE · Not a valid invoice','muted'));
  foot.append(nexoraCredit());
  paper.append(heading,details,items.wrap,summary,foot);
  function close(){
    document.title=oldTitle;preview.remove();document.body.classList.remove('preview-open');
    for(const child of siblings)child.inert=false;
    document.removeEventListener('keydown',key);active?.focus();
  }
  function key(event){if(event.key==='Escape')close()}
  const siblings=[...document.body.children].filter(child=>!child.inert);
  for(const child of siblings)child.inert=true;
  const print=button('Print / Save PDF',()=>window.print());
  tools.append(button('← Back',close,'secondary'));
  if(doc.source==='pos'){
    const format=node('select');
    format.setAttribute('aria-label','Receipt paper');
    format.add(new Option('80 mm · Thermal','thermal'));
    format.add(new Option('A4 · PDF','a4'));
    format.onchange=()=>paper.classList.toggle('thermal',format.value==='thermal');
    format.onchange();
    tools.append(format);
  }
  tools.append(print);
  preview.append(tools,paper);document.body.append(preview);
  document.body.classList.add('preview-open');document.title=id+' - '+business;
  document.addEventListener('keydown',key);print.focus();
}
