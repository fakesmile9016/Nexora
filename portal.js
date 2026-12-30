el('logout').onclick=signOut;
api('/portal/data').then(({company,profile,customer,docs})=>{
  profile.name||=company;
  el('mode').textContent=profile.name+' · Customer Portal';
  el('pageTitle').textContent=customer.name;
  const bills=docs.filter(d=>d.stage!=='Quotation');
  const due=bills.reduce((sum,d)=>sum+balance(d),0);
  el('summary').append(metric('Quotations',docs.length-bills.length),metric('Invoices',bills.length),
    metric('Paid',money(bills.reduce((sum,d)=>sum+d.amount,0)-due)),metric('Balance due',money(due)));
  const list=table(['Document','Issued','Status','Amount','Due','']);
  for(const doc of docs.reverse()){
    list.add(docNumber(doc,doc.number),dateText(doc.created),badge(doc.stage,doc),money(doc.amount),
      doc.stage==='Quotation'?'—':money(balance(doc)),
      button('View / PDF',()=>documentPreview(doc,doc.number,customer,profile),'secondary'));
  }
  el('content').replaceChildren(node('h2','Your documents'),docs.length?list.wrap:node('p','No documents yet.'));
}).catch(error=>{
  if(error.status===401)location.replace('/portal/login');
  else el('content').textContent=error.message;
});
