(()=>{
  if(location.protocol==='file:')return;
  const host=document.createElement('div');
  host.id='trend-assistant';
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`<link rel="stylesheet" href="/chat.css">
  <button id="open" aria-expanded="false" aria-controls="box" aria-label="Ask Nexora AI">
    <svg width="25" height="25" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
      <path d="M13 2Q15 14 26 16Q15 18 13 30Q11 18 1 16Q11 14 13 2"/>
      <path fill="#81f7d4" d="M25 0Q26 6 32 7Q26 8 25 14Q24 8 18 7Q24 6 25 0"/>
    </svg><span>Nexora AI</span>
  </button>
  <section id="box" role="dialog" aria-label="Nexora AI" hidden>
    <header><div><img src="/brand.svg#light" alt="Nexora" width="82"><strong>Nexora AI</strong><small id="mode">Connecting…</small></div>
      <button id="clear" type="button">New chat</button><button id="close" aria-label="Close chat">×</button>
    </header>
    <button id="track" type="button">Track complaint →</button>
    <div id="chat" role="log" aria-live="polite"></div>
    <div id="ideas"><button>How do I scan an item?</button><button>Invoice kaise banaye?</button><button>Staff permissions</button></div>
    <form><textarea rows="2" maxlength="2000" aria-label="Message Nexora AI" placeholder="Ask in English, Hindi or Hinglish…" required></textarea><button id="send" aria-label="Send message">↑</button></form>
    <form id="tracking" hidden>
      <strong>Track a complaint</strong>
      <small>Use your original email address. These details go directly to Nexora, not the AI model.</small>
      <label>Reference number<input name="reference" required maxlength="40" placeholder="NXR-…" autocomplete="off"></label>
      <label>Email address<input name="email" type="email" required maxlength="254" autocomplete="email"></label>
      <button type="submit">Check status</button>
      <output role="status"></output>
    </form>
    <footer>Keep confidential information out of chat. <a href="/resources/privacy" target="_blank" rel="noopener">Privacy</a> · <a href="/resources/support">Support</a></footer>
  </section>`;
  document.body.append(host);
  const $=s=>root.querySelector(s);
  const input=$('textarea'),open=$('#open'),box=$('#box'),chat=$('#chat'),form=$('form');
  let history=[],pending,mode='';
  const tracking=$('#tracking'),report=tracking.querySelector('output');
  let lookup;
  function track(on,ref=''){
    lookup?.abort();lookup=null;
    tracking.reset();report.textContent='';tracking.querySelector('button').disabled=false;
    tracking.hidden=!on;chat.hidden=form.hidden=on;
    $('#ideas').hidden=on||history.length>0||!!pending;
    $('#track').textContent=on?'← Back to chat':'Track complaint →';
    tracking.elements.reference.value=ref;
    (on?(ref?tracking.elements.email:tracking.elements.reference):input).focus();
  }
  $('#track').onclick=()=>track(tracking.hidden);
  document.addEventListener('track-request',e=>{if(box.hidden)open.click();track(true,e.detail)});
  tracking.onsubmit=async e=>{
    e.preventDefault();
    const ctrl=lookup=new AbortController(),button=tracking.querySelector('button');
    report.textContent='Checking…';button.disabled=true;
    try{
      const r=await fetch('/enquiries/track',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(Object.fromEntries(new FormData(tracking))),signal:ctrl.signal});
      const data=await r.json();if(lookup!==ctrl)return;
      if(!r.ok){report.textContent=data.error;return}
      const when=t=>new Date(t).toLocaleString('en-IN');
      report.textContent=[data.reference,'Status: '+data.status,'Received: '+when(data.created),
        data.updated?'Updated: '+when(data.updated):'',data.update].filter(Boolean).join('\n');
      report.scrollIntoView({block:'nearest'});
    }catch{if(lookup===ctrl)report.textContent='Could not check the status. Please retry.'}
    finally{if(lookup===ctrl){button.disabled=false;lookup=null}}
  };
  function setMode(value){
    mode=value;
    $('#mode').textContent=value==='ai'?'AI assistant':value==='help'?'Product help · General AI unavailable':'Connection unavailable';
    input.placeholder=value==='help'?'Ask about Nexora…':'Ask in English, Hindi or Hinglish…';
  }
  function bubble(text,type){
    const p=document.createElement('p');p.className=type;p.textContent=text;
    chat.append(p);chat.scrollTop=chat.scrollHeight;return p;
  }
  function reset(){
    track(false);
    pending?.abort();pending=null;history=[];input.value='';$('#send').disabled=false;
    chat.replaceChildren();$('#ideas').hidden=false;
    bubble('Hi! I’m Nexora AI. What can I help you with?','reply');
    input.focus();
  }
  open.onclick=async()=>{
    box.hidden=false;open.hidden=true;open.setAttribute('aria-expanded','true');
    if(!chat.childElementCount)reset();
    input.focus();
    try{
      const response=await fetch('/api/chat/status',{credentials:'omit'});
      if(!pending)setMode(response.ok?(await response.json()).mode:'offline');
    }catch{setMode('offline')}
  };
  $('#close').onclick=()=>{
    if(!tracking.hidden)track(false);
    box.hidden=true;open.hidden=false;open.setAttribute('aria-expanded','false');open.focus();
  };
  $('#clear').onclick=reset;
  root.addEventListener('keydown',e=>{
    if(box.hidden)return;
    e.stopPropagation();
    if(e.key==='Escape')$('#close').click();
    if(e.target===input&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}
  });
  for(const b of $('#ideas').children)b.onclick=()=>{input.value=b.textContent;form.requestSubmit()};
  form.onsubmit=async e=>{
    e.preventDefault();
    const message=input.value.trim();
    if(!message||pending)return;
    const ref=message.match(/\b(?:NXR-)?[a-f0-9]{16}\b/i);
    if(ref||/NXR-|track|complaint|complain|shikayat|शिकायत|ticket status|reference number/i.test(message)){
      input.value='';track(true,ref?.[0]||'');return;
    }
    input.value='';$('#ideas').hidden=true;$('#send').disabled=true;
    bubble(message,'question');const waiting=bubble('Thinking…','waiting');
    const ctrl=new AbortController();pending=ctrl;
    try{
      const r=await fetch('/api/chat',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({message,history}),signal:ctrl.signal});
      const result=await r.json();
      if(pending!==ctrl)return;
      if(!r.ok)throw Error(result.error);
      setMode(result.mode);waiting.remove();bubble(result.reply,'reply');
      history.push({role:'user',content:message},{role:'assistant',content:result.reply.slice(0,2000)});
      history=history.slice(-8);
    }catch(error){
      if(pending!==ctrl)return;
      waiting.textContent='Could not reply. Check the connection or try again shortly.';
      if(!input.value)input.value=message;
    }finally{
      if(pending===ctrl){pending=null;$('#send').disabled=false;if(!box.hidden)input.focus()}
    }
  };
})();
