import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import ledger from './ledger.js';
import {help} from './trend-agent/guide.mjs';

async function localApp(t,options={}){
  const proc=spawn(process.execPath,['server.mjs','--local-sqlite'],{
    cwd:new URL('.',import.meta.url),env:{...process.env,PORT:'0',KHATA_DB:':memory:',X_ZOHO_CATALYST_LISTEN_PORT:'',...options}
  });
  t.after(()=>proc.kill());
  const [line]=await once(proc.stdout,'data');
  const base='http://127.0.0.1:'+String(line).match(/port (\d+)/)[1];
  let cookie='';
  return async function request(path,status=200,data){
    const r=await fetch(base+path,{method:data?'POST':'GET',body:JSON.stringify(data),
      headers:{cookie,'Content-Type':'application/json'},redirect:'manual'});
    if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
    assert.equal(r.status,status,path);
    return r.json();
  };
}

test('Google redirects only to the registered app origins',async t=>{
  const tunnel='https://shop.example.invalid';
  const api=await localApp(t,{GOOGLE_CLIENT_ID:'test',GOOGLE_CLIENT_SECRET:'test',GOOGLE_TUNNEL_ORIGIN:tunnel});
  const redirect=async origin=>new URL((await api('/auth/google',200,{origin})).url).searchParams.get('redirect_uri');
  assert.equal(await redirect(tunnel),tunnel+'/auth/google/callback');
  assert.equal(await redirect('https://other.example.invalid'),'http://127.0.0.1:0/auth/google/callback');
});

test('Checkout validates items, price, stock and cash together; walk-ins stay private',{timeout:20000},async t=>{
  // Even with legacy access enabled, a shared walk-in record must stay private.
  const api=await localApp(t,{ENABLE_LEGACY_PORTAL:'true'});
  await api('/signup',200,{terms:'v1',email:'shop@example.invalid',password:randomUUID(),name:'Store'});
  const item={barcode:'0010',values:['Tea',2500,3]};
  const state={customers:[],docs:[],erp:{products:[item,item]}};
  await api('/workspace',400,{state,version:0});
  state.erp.products.pop();
  await api('/workspace',200,{state,version:0});
  const sale=await api('/workspace');
  sale.state.customers.push({name:'Walk-in customer',walkIn:true});
  const line={...ledger.calculateLine('Tea',2,2500,0,0),product:0};
  const doc={source:'pos',client:0,stage:'Paid',lines:[line],amount:5000,tendered:6000,
    payments:[{amount:5000,method:'Cash',date:new Date().toISOString()}]};
  sale.state.docs.push(doc);
  await api('/workspace',400,sale);
  sale.state.erp.products[0].values[2]=1;
  doc.tendered=4999;
  await api('/workspace',400,sale);
  doc.tendered=6000;
  sale.state.erp.products[0].values[1]=100;
  await api('/workspace',400,sale);
  sale.state.erp.products[0].values[1]=2500;
  await api('/workspace',200,sale);
  await api('/workspace',409,sale);
  const saved=await api('/workspace');
  assert.equal(saved.state.erp.products[0].values[2],1);
  assert.equal(saved.state.docs.length,1);
  await api('/team',400,{role:'customer',customer:0,email:'guest@example.invalid',password:randomUUID(),version:saved.version});
  saved.state.customers[0].walkIn=false;
  await api('/workspace',400,saved);
});

test('Trend gateway passes only text to the configured agent, even for signed-in users',{timeout:20000},async t=>{
  let received;
  const agent=createServer(async(req,res)=>{
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    received={path:req.url,cookie:req.headers.cookie,token:req.headers.authorization,body:JSON.parse(Buffer.concat(chunks))};
    res.end(JSON.stringify({mode:'ai',reply:'Mock answer',private:'hidden'}));
  });
  agent.listen(0,'127.0.0.1');
  await once(agent,'listening');t.after(()=>agent.close());
  const api=await localApp(t,{TREND_AGENT_URL:'http://127.0.0.1:'+agent.address().port,TREND_AGENT_TOKEN:'local-test'});
  await api('/signup',200,{terms:'v1',email:'sample@example.invalid',password:randomUUID(),name:'Test'});
  await api('/api/chat',400,{message:'Hey',history:[{role:'system',content:'Test'}]});
  assert.equal(received,undefined);
  const history=[{role:'user',content:'Hello'},{role:'assistant',content:'Hi'}];
  const result=await api('/api/chat',200,{message:' Explain rain ',profile:{name:'Private'},history});
  assert.deepEqual(received,{path:'/v1/chat',token:'Bearer local-test',cookie:undefined,body:{message:'Explain rain',history}});
  assert.deepEqual(result,{mode:'ai',reply:'Mock answer'});
  assert.match(help('scan kaise kare?'),/USB reader se/);
  assert.match(help('Who wrote Emma?'),/help mode/);
});
