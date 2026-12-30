self.addEventListener('fetch',event=>{
  if(event.request.mode!=='navigate')return;
  event.respondWith(fetch(event.request).catch(()=>new Response(
    '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nexora CRM offline</title><main style="font:18px system-ui;padding:2rem"><h1>Nexora CRM</h1><p>Connect to the internet to open your workspace.</p><a href="/">Try again</a></main>',
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});

