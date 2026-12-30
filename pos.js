// A scanner in keyboard mode types its code followed by Enter.
// The basket is tab-local. Only a completed sale changes the workspace.
const sale={lines:new Map(),customer:'',method:'Cash',cash:'',reference:''};
let readerLoader,stopPosCamera=()=>{};
window.addEventListener('pagehide',()=>stopPosCamera());
function scanReader(){
  if(!readerLoader)readerLoader=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='/barcode-reader.js';
    script.onload=()=>resolve(new ZXingBrowser.BrowserMultiFormatReader());
    script.onerror=()=>{readerLoader=null;reject(Error('Scanner unavailable'))};
    document.head.append(script);
  });
  return readerLoader;
}
function productForm(index,barcode='',after){
  stopPosCamera();
  const product=records(data,'products')[index];
  const form=modal(product?'Edit item':'Add item');
  const name=field(form,'Item name','name','text',product?.values[0]);
  const code=field(form,'Barcode / SKU','barcode','text',product?.barcode||barcode,false);
  code.maxLength=80;code.autocomplete='off';code.placeholder='Scan or type a code';
  const rate=field(form,'Selling price (₹)','price','number',product?product.values[1]/100:'');
  Object.assign(rate,{min:'0.01',max:'9999999',step:'0.01'});
  const stock=field(form,product?'Units in stock':'Opening units','stock','number',product?.values[2]??1);
  Object.assign(stock,{min:'0',max:'9999999',step:'1'});
  const message=node('p','','pos-note');message.setAttribute('role','status');form.append(message);
  code.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();rate.focus()}};
  submit(form,'Save item',async()=>{
    const id=code.value.trim();
    if(!name.value.trim()){message.textContent='Enter the item name.';return}
    if(id&&records(data,'products').some((p,i)=>i!==index&&p.barcode===id)){
      message.textContent='That barcode is already assigned to an item.';code.focus();return;
    }
    const next=structuredClone(data);next.erp??={};next.erp.products??=[];
    const i=index??next.erp.products.length;
    next.erp.products[i]={...product,stage:'',barcode:id,values:[name.value.trim(),Math.round(rate.valueAsNumber*100),stock.valueAsNumber]};
    if(await save(next)){after?.(i);el('scanCode')?.focus()}
  });
}
// Native vector artwork: no product data is inserted as markup.
function posIcon(key){
  const paths={
    scan:'M3 8V4h4m10 0h4v4m0 8v4h-4M7 20H3v-4M7 8v8m3-8v8m4-8v8m3-8v8',
    camera:'M9 5l1-2h4l1 2h4q2 0 2 2v11q0 2-2 2H5q-2 0-2-2V7q0-2 2-2z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    photo:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M3 17l5-5 4 4 4-5 5 5M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
    cart:'M2 4h3l3 12h11l3-9H6M10 20h.1m7.9 0h.1',
    receipt:'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 5h4',
    stock:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10m-5-17 10 5',
    plus:'M12 5v14M5 12h14', arrow:'M4 12h16m-6-6 6 6-6 6'
  };
  return '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
}
function productArt(name){
  const art=node('div',undefined,'item-art');
  art.setAttribute('aria-hidden','true');
  const path=(fill,d)=>'<path fill="'+fill+'" d="'+d+'"/>';
  const stroke=(color,width,d)=>'<path fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" d="'+d+'"/>';
  const metal='#35374f',edge='#14182f';
  let shape,tone;
  if(/\b(desk|table)$/i.test(name)){
    tone='peach';
    shape=stroke(metal,5,'M33 46v38l28-9V39m58 0v39l-28 9V52')+
      path('#aa6134','M24 43l72 9 34-13v6L96 58l-72-9z')+
      path('#6b392c','M96 52l34-13v6L96 58z')+
      path('#f3b976','M24 43l35-12 71 8-34 13z')+
      path('#d88a4b','M37 42l26-9 44 5-25 9z')+
      path('#4d4c62','M56 39l17-5 26 3-17 6z')+
      path('#22283f','M73 34l3-20 27 3-4 20z')+
      path('#9aa7c1','M74 34l4-20 26 3-4 20z')+
      path('#eaf6ff','M87 23a2 2 0 1 0 .1 4 2 2 0 0 0-.1-4')+
      path('#29775e','M51 34Q39 28 40 22Q50 24 51 34Q52 20 59 21Q58 30 51 34')+
      path('#fffcf3','M45 32h12l-2 8h-8z');
  }else if(/\b(chair|seat)\b/i.test(name)){
    tone='lilac';
    shape=stroke(metal,5,'M76 58v19M55 83l21-7 21 5M76 76l3 10')+
      stroke(edge,6,'M55 85h1m41-2h1m-19 5h1')+
      path('#493485','M72 17Q72 9 97 12Q106 13 104 25L99 52Q98 60 84 59L69 54Z')+
      path('#8663cf','M66 18Q67 9 92 12Q101 13 99 24L94 49Q93 56 77 53L65 49Z')+
      path('#ac8bea','M67 18Q68 12 92 13L69 22 65 43Z')+
      stroke(metal,4,'M60 52V38l10-1')+
      path('#54399d','M49 52Q51 46 69 46L98 51Q103 60 88 65L57 62Q46 60 49 52')+
      path('#9975e3','M49 51Q55 44 73 45L98 50Q95 56 81 58L53 56Q46 55 49 51')+
      stroke(metal,4,'M80 61h8l5-19-10 1');
  }else if(/\b(lamp|light)\b/i.test(name)){
    tone='mint';
    shape=path('#164659','M43 81Q43 75 65 75T87 81V84Q65 91 43 84Z')+
      path('#228583','M43 81a22 5 0 1 0 44 0 22 5 0 1 0-44 0')+
      stroke('#155462',4,'M64 81V36Q64 6 88 14Q97 16 98 28')+
      stroke('#eca84a',6,'M98 23v6')+
      path('#21716e','M76 46Q78 24 99 26Q117 27 119 46Z')+
      path('#3db8ac','M76 46Q78 24 99 26Q90 29 88 46Z')+
      path('#ffda86','M76 46a21.5 4 0 1 0 43 0 21.5 4 0 1 0-43 0')+
      path('#fff9df','M91 46a7 7 0 0 0 14 0z');
  }else if(/\bmonitor\b/i.test(name)){
    tone='blue';
    shape=path('#929db3','M68 55h14l2 22 9 3v3H56v-3l10-3z')+
      path(metal,'M31 16h88q4 0 4 4v42q0 4-4 4H31q-4 0-4-4V20q0-4 4-4')+
      path('#8fc7ff','M31 20h88v39H31Z')+path('#5575d9','M31 47Q65 56 77 36T119 22v37H31Z')+
      path('#393995','M46 59Q70 54 81 44T119 35V59Z');
  }else if(/\bplant\b/i.test(name)){
    tone='rose';
    shape=stroke('#295f59',2,'M74 65L63 29m14 36 10-36M76 65l23-19')+
      path('#207765','M72 55Q35 57 41 34Q65 34 72 55M85 39Q75 16 99 8Q109 29 85 39')+
      path('#49a575','M68 40Q39 19 61 10Q82 17 68 40M84 57Q92 32 114 37Q112 56 84 57')+
      path('#c46c51','M55 56h42l-7 28q-14 6-28 0Z')+path('#ee9770','M55 56h25l-2 31-16-3Z')+
      path('#ffb68d','M53 54h46v8H53Z');
  }else{
    tone='sand';
    shape=path('#d9954e','M38 30l38 12v43L38 71z')+path('#b37241','M76 42l36-13v42L76 85z')+
      path('#f6c37d','M38 30l36-14 38 13-36 14z')+path('#fff1c8','M53 24l11-4 37 13v15l-10 4V37z')+
      path('#fff5db','M46 51l19 7v13l-19-7z');
  }
  art.classList.add(tone);
  art.innerHTML='<svg viewBox="0 0 150 100" aria-hidden="true"><ellipse cx="76" cy="84" rx="46" ry="6" fill="#363150" opacity=".1"/>'+shape+'</svg>';
  return art;
}
function renderCheckout(panel){
  if(!canWrite()){
    const grid=table(['Item','Barcode','Price','In stock']);
    for(const item of records(data,'products')){
      if(matches(item.barcode,...item.values))grid.add(item.values[0],item.barcode||'—',money(item.values[1]),item.values[2]);
    }
    el('searchbox').hidden=false;
    panel.append(node('p','Read-only catalogue · Checkout requires edit access.','muted'),grid.wrap);
    return;
  }
  heading('Point of Sale');
  const products=records(data,'products');
  const lookup=new Map();
  products.forEach((p,i)=>{if(p.barcode)lookup.set(p.barcode,i)});
  if(permitted('products')){
    action('Inventory',()=>location.hash='products','secondary');
    el('actions').firstChild.insertAdjacentHTML('afterbegin',posIcon('stock'));
  }
  if(editable('products')){
    action('Add item',()=>productForm());
    el('actions').lastChild.insertAdjacentHTML('afterbegin',posIcon('plus'));
  }
  const layout=node('div',undefined,'register');
  const shelf=node('section',undefined,'shelf'),cart=node('section',undefined,'basket');
  panel.append(layout);layout.append(shelf,cart);
  shelf.innerHTML=`
    <div class="catalog-head"><label for="scanCode">Scan barcode or search items</label><span id="catalogCount"></span></div>
    <div class="scan-tools">
      <div class="scan-input">${posIcon('scan')}<input id="scanCode" placeholder="Barcode or item name" autocomplete="off" spellcheck="false" maxlength="80"></div>
      <button id="scanAdd">Add</button>
      <button id="cameraBtn" class="secondary">${posIcon('camera')}<span>Camera</span></button>
      <button id="photoBtn" class="secondary">${posIcon('photo')}Photo</button>
      <input id="photoFile" type="file" accept="image/*" hidden>
    </div>
    <video id="scanFeed" muted playsinline hidden></video>
    <div id="scanStatus" role="status"></div>
    <div id="items"></div>`;
  cart.innerHTML=`
    <div class="basket-head"><h2>${posIcon('cart')}Current sale</h2><button class="plain" id="clearSale">Clear</button></div>
    <label>Customer<select id="buyer"><option value="">Walk-in customer</option></select></label>
    <div id="basketLines"></div>
    <div class="basket-head total"><span id="units"></span><strong id="saleTotal"></strong></div>
    <label>Payment method<select id="payMode"></select></label>
    <label id="cashLabel">Cash received (₹)<input type="number" id="tender" min="0" step="0.01" placeholder="Exact amount"></label>
    <label id="refLabel" hidden>Payment reference<input id="saleRef" maxlength="80" placeholder="Optional · visible on receipt"></label>
    <p id="changeDue" role="status"></p>
    <button id="finishSale">${posIcon('receipt')}Confirm payment &amp; print receipt</button>`;
  el('catalogCount').textContent=products.length+' product'+(products.length===1?'':'s');
  const jump=button('',()=>cart.scrollIntoView({block:'end'}),'sale-jump');
  const count=node('span'),sum=node('strong');
  jump.innerHTML=posIcon('cart')+' View sale';
  jump.append(count,sum);jump.insertAdjacentHTML('beforeend',posIcon('arrow'));
  layout.append(jump);
  const observer=new IntersectionObserver(([entry])=>{
    jump.hidden=entry.isIntersecting||entry.boundingClientRect.top<0;
  },{rootMargin:'0px 0px -84px 0px'});
  observer.observe(cart.querySelector('.total'));
  stopSaleObserver=()=>observer.disconnect();
  const input=el('scanCode'),notice=el('scanStatus'),buyer=el('buyer'),mode=el('payMode');
  const tender=el('tender'),reference=el('saleRef'),finish=el('finishSale');
  const hint='USB scanner: use Enter after each barcode.';
  notice.textContent=hint;
  data.customers.forEach((c,i)=>{if(!c.walkIn)buyer.add(new Option(c.name,String(i)))});
  buyer.value=sale.customer;buyer.onchange=()=>sale.customer=buyer.value;
  for(const key of ledger.methods)mode.add(new Option(key,key));
  mode.value=sale.method;tender.value=sale.cash;reference.value=sale.reference;
  reference.oninput=()=>sale.reference=reference.value;
  tender.oninput=()=>{sale.cash=tender.value;changeDue()};
  mode.onchange=()=>{sale.method=mode.value;changeDue()};
  let amount=0,invalid=false;
  function changeDue(){
    const cash=mode.value==='Cash';
    el('cashLabel').hidden=!cash;el('refLabel').hidden=cash;
    const change=tender.value===''?0:Math.round(tender.valueAsNumber*100)-amount;
    el('changeDue').textContent=cash?(change<0?'Short by '+money(-change):'Change: '+money(change)):'Confirm receipt of funds separately. This records payment only.';
    finish.disabled=invalid||amount<=0||!Number.isSafeInteger(amount)||cash&&(!tender.validity.valid||change<0);
  }
  function adjust(i,delta){
    const [name,price,stock]=products[i].values;
    const qty=(sale.lines.get(i)||0)+delta;
    if(qty>stock&&delta>0){notice.textContent=name+' · Only '+stock+' in stock.';return}
    if(qty>0&&price<=0){notice.textContent='Set a selling price in Inventory.';return}
    if(qty<=0)sale.lines.delete(i);else sale.lines.set(i,qty);
    notice.textContent=name+(qty>0?' × '+qty+' in cart':' removed');
    input.value='';draw();showItems();
    if(matchMedia('(pointer:fine)').matches)input.focus({preventScroll:true});
  }
  function draw(){
    const lines=el('basketLines');lines.replaceChildren();amount=0;invalid=false;
    let units=0;
    for(const [i,qty] of sale.lines){
      const [name,price,stock]=products[i].values;
      const line=node('div',undefined,'basket-line'),info=node('div');
      info.append(node('b',name),node('small',money(price)+' each'));
      const controls=node('div',undefined,'quantity');
      const minus=button('−',()=>adjust(i,-1),'secondary'),plus=button('+',()=>adjust(i,1),'secondary');
      minus.setAttribute('aria-label','Decrease '+name);plus.setAttribute('aria-label','Increase '+name);
      const remove=button('×',()=>adjust(i,-qty),'plain');remove.setAttribute('aria-label','Remove '+name);
      plus.disabled=qty>=stock;
      controls.append(minus,node('b',qty),plus);
      line.append(info,controls,node('strong',money(qty*price)),remove);lines.append(line);
      if(qty>stock){invalid=true;lines.append(node('small','Only '+stock+' left. Reduce quantity.','late'))}
      units+=qty;amount+=qty*price;
    }
    if(!units){
      const start=empty('Scan or select a product to begin.');
      start.insertAdjacentHTML('afterbegin',posIcon('cart'));lines.append(start);
    }
    el('units').textContent=units+' item'+(units===1?'':'s');
    el('saleTotal').textContent=money(amount);
    count.textContent=el('units').textContent;sum.textContent=money(amount);
    jump.disabled=!units;
    el('clearSale').disabled=!units;changeDue();
  }
  let filterTimer;
  function showItems(limit=60){
    clearTimeout(filterTimer);
    const grid=el('items'),query=input.value.trim().toLowerCase();
    grid.replaceChildren();
    for(const [i,p] of products.entries()){
      const [name,price,stock]=p.values;
      if(![name,p.barcode||''].some(s=>s.toLowerCase().includes(query)))continue;
      if(grid.childElementCount===limit){
        grid.append(button('More items',()=>showItems(limit+60),'secondary'));break;
      }
      const item=button('',()=>adjust(i,1),'pos-item');
      const art=productArt(name);
      const units=node('span',stock?stock+' in stock':'Out of stock','availability');
      const qty=sale.lines.get(i);
      if(qty)item.classList.add('selected');
      item.append(art,units,node('b',name),node('small',p.barcode||'No barcode'),node('strong',money(price)));
      const plus=node('span',qty||'+','add-unit');plus.setAttribute('aria-hidden','true');item.append(plus);
      item.disabled=stock<=0;grid.append(item);
    }
    if(!grid.childElementCount)grid.append(editable('products')?button('+ Add new item',()=>createItem(input.value.trim()),'secondary'):empty('No match. Ask Inventory staff to add this item.'));
  }
  function createItem(code){
    productForm(undefined,code,i=>{
      const item=records(data,'products')[i];
      if(item.values[2]>0){sale.lines.set(i,1);render();toast('Item added to cart')}
    });
  }
  function scan(raw){
    const code=raw.trim();
    if(!code)return;
    const i=lookup.get(code);
    if(i!==undefined){input.value='';adjust(i,1);return}
    input.value=code;showItems();
    const names=products.map((p,i)=>p.values[0].toLowerCase()===code.toLowerCase()?i:null).filter(i=>i!==null);
    if(names.length===1){adjust(names[0],1);return}
    notice.textContent='No exact match. ';
    if(editable('products'))notice.append(button('Register barcode '+code,()=>createItem(code),'plain'));
    input.select();
  }
  el('scanAdd').onclick=()=>scan(input.value);
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();scan(input.value)}};
  input.oninput=()=>{
    notice.textContent=hint;clearTimeout(filterTimer);
    filterTimer=setTimeout(()=>{if(input.isConnected)showItems()},80);
  };
  const camera=el('cameraBtn'),video=el('scanFeed'),file=el('photoFile');
  let controls,generation=0;
  stopPosCamera=()=>{
    generation++;controls?.stop();controls=null;
    video.srcObject?.getTracks().forEach(t=>t.stop());video.srcObject=null;
    video.hidden=true;camera.lastElementChild.textContent='Camera';
  };
  camera.onclick=async()=>{
    if(!video.hidden){stopPosCamera();notice.textContent=hint;return}
    if(!navigator.mediaDevices?.getUserMedia){
      notice.textContent='Camera requires HTTPS or localhost. Try Photo or a USB scanner.';return;
    }
    const current=++generation;
    video.hidden=false;camera.lastElementChild.textContent='Stop';
    notice.textContent='Centre one barcode in the camera.';
    try{
      const reader=await scanReader();
      if(current!==generation)return;
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}});
      if(current!==generation){stream.getTracks().forEach(t=>t.stop());return}
      video.srcObject=stream;
      const session=await reader.decodeFromStream(stream,video,(result,error,ctrl)=>{
        if(!result||current!==generation)return;
        ctrl.stop();stopPosCamera();scan(result.getText());
      });
      if(current===generation)controls=session;else session.stop();
    }catch{
      if(current===generation){stopPosCamera();notice.textContent='Camera unavailable. Allow camera access or use Photo.'}
    }
  };
  el('photoBtn').onclick=()=>{stopPosCamera();file.click()};
  file.onchange=async()=>{
    const image=file.files[0];file.value='';if(!image)return;
    if(image.size>12000000){notice.textContent='Choose a photo under 12 MB.';return}
    const url=URL.createObjectURL(image),current=++generation;
    notice.textContent='Reading barcode…';
    try{
      const result=await (await scanReader()).decodeFromImageUrl(url);
      if(current===generation)scan(result.getText());
    }catch{
      if(current===generation)notice.textContent='No readable barcode. Try a closer photo or type the code.';
    }finally{URL.revokeObjectURL(url)}
  };
  function resetSale(){
    sale.lines.clear();sale.customer='';sale.method='Cash';sale.cash='';sale.reference='';
  }
  el('clearSale').onclick=()=>{
    resetSale();buyer.value='';mode.value='Cash';tender.value=reference.value=input.value='';
    notice.textContent=hint;draw();showItems();input.focus();
  };
  finish.onclick=async()=>{
    if(finish.disabled||saving)return;
    stopPosCamera();
    const next=structuredClone(data),lines=[];
    for(const [i,qty] of sale.lines){
      const [name,rate,stock]=next.erp.products[i].values;
      if(qty>stock||qty<=0)return;
      next.erp.products[i].values[2]-=qty;
      lines.push({...calculateLine(name,qty,rate,0,0),product:i});
    }
    let client=buyer.value===''?next.customers.findIndex(c=>c.walkIn):Number(buyer.value);
    if(client<0)client=next.customers.push({name:'Walk-in customer',walkIn:true})-1;
    const payment={amount,date:new Date().toISOString(),method:mode.value,reference:mode.value==='Cash'?'':reference.value.trim()};
    const doc={client,amount,lines,item:lines.map(l=>l.description).join(', '),stage:'Paid',source:'pos',payments:[payment]};
    if(mode.value==='Cash')doc.tendered=tender.value===''?amount:Math.round(tender.valueAsNumber*100);
    next.docs.push(doc);
    layout.inert=true;finish.disabled=true;
    const result=await save(next);
    if(result){
      resetSale();
      if(active==='pos'){render();documentPreview(doc,result.number??next.docs.length,next.customers[client],profile())}
    }else{layout.inert=false;finish.disabled=false}
  };
  draw();showItems();
  if(matchMedia('(pointer:fine)').matches)input.focus();
}
