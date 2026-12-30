// Prices are integer paise; tax and discount rates are in hundredths of a percent.
const ledger=(()=>{
  function calculateLine(description,qty,rate,discount,tax){
    const gross=qty*rate;
    // Keep the multiply exact even at the upper end of supported quantities.
    const percent=(base,bps)=>Math.floor(base/10000)*bps+Math.round((base%10000)*bps/10000);
    const off=percent(gross,discount),base=gross-off,levy=percent(base,tax);
    return {description,qty,rate,discount,tax,off,levy,total:base+levy};
  }
  const positive=n=>Number.isSafeInteger(n)&&n>0;
  const rateOk=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000;
  const methods=['Cash','UPI','Bank transfer','Card','Cheque','Other'];
  function validLines(doc){
    if(!positive(doc.amount))return false;
    if(doc.lines===undefined)return typeof doc.item==='string'&&!!doc.item.trim();
    if(!Array.isArray(doc.lines)||!doc.lines.length)return false;
    let sum=0;
    for(const line of doc.lines){
      const {description,qty,rate,discount,tax}=line||{};
      if(typeof description!=='string'||!description.trim()||!positive(qty)||!positive(rate)||
        !Number.isSafeInteger(qty*rate)||!rateOk(discount)||!rateOk(tax))return false;
      const calc=calculateLine(description,qty,rate,discount,tax);
      if(calc.off!==line.off||calc.levy!==line.levy||calc.total!==line.total)return false;
      sum+=calc.total;
    }
    return sum===doc.amount;
  }
  function validPayments(doc){
    const payments=doc.payments===undefined?[]:doc.payments;
    if(!Array.isArray(payments))return false;
    let total=0;
    for(const payment of payments){
      if(!positive(payment?.amount)||typeof payment.date!=='string'||!Number.isFinite(Date.parse(payment.date)))return false;
      if(payment.method!==undefined&&!methods.includes(payment.method))return false;
      if(payment.reference!==undefined&&(typeof payment.reference!=='string'||payment.reference.length>80))return false;
      total+=payment.amount;
    }
    if(doc.stage==='Quotation')return !total;
    if(doc.stage==='Bill')return total<doc.amount;
    return doc.stage==='Paid'&&total===doc.amount;
  }
  return {calculateLine,methods,validLines,validPayments};
})();
if(typeof module!=='undefined')module.exports=ledger;
