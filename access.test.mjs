import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';

test('Company, staff and customer portal stay separate', {timeout:20000}, async t=>{
  const server=spawn(process.execPath,['server.mjs','--local-sqlite'],{
    cwd:new URL('.',import.meta.url),
    env:{...process.env,PORT:'0',ENABLE_LEGACY_PORTAL:'true',KHATA_DB:':memory:',X_ZOHO_CATALYST_LISTEN_PORT:''}
  });
  t.after(()=>server.kill());
  const [line]=await once(server.stdout,'data');
  const base='http://127.0.0.1:'+String(line).match(/port (\d+)/)[1];
  const password=randomUUID();
  function browser(){
    let cookie='';
    return async(path,status=200,body)=>{
      const response=await fetch(base+path,{
        method:body?'POST':'GET',headers:{cookie,'content-type':'application/json'},
        redirect:'manual',body:body?JSON.stringify(body):undefined
      });
      assert.equal(response.status,status,path);
      if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
      if(status===303)return response.headers.get('location');
      if(response.headers.get('content-type').includes('json'))return response.json();
      return response.text();
    };
  }
  const head=browser(),other=browser(),customer=browser(),staff=browser(),viewer=browser();
  const account=key=>({email:key+'@example.invalid',password});
  assert.equal(await head('/app',303),'/login');
  assert.equal(await head('/company',303),'/login?company=1');
  await head('/signup',400,{...account('owner'),name:'Company A'});
  await head('/signup',200,{terms:'v1',...account('owner'),name:'Company A'});
  await other('/signup',200,{terms:'v1',...account('other'),name:'Company B'});
  await head('/company');
  const state={profile:{name:'Shop A',phone:'123'},customers:[{name:'First',follow:'private'},{name:'Second'}],
    docs:[{client:1,item:'Private',amount:200,stage:'Bill'},{client:0,item:'Visible',amount:300,stage:'Bill'}],
    erp:{notes:['private']}};
  await head('/workspace',200,{state,version:0});
  await head('/team',201,{...account('customer'),customer:0,role:'customer',version:1});
  await head('/team',201,{...account('editor'),role:'editor'});
  await head('/team',201,{...account('viewer'),role:'viewer'});
  assert.equal((await customer('/login',200,account('customer'))).redirect,'/portal');
  assert.equal(await customer('/app',303),'/portal');
  assert.equal(await head('/portal',303),'/app');
  const portal=await customer('/portal/data');
  assert.equal(portal.docs.length,1);
  assert.equal(portal.docs[0].number,2);
  assert.equal(portal.docs[0].item,'Visible');
  assert.equal(portal.profile.name,'Shop A');
  assert.deepEqual(portal.customer,{name:'First'});
  assert.equal(portal.erp,undefined);
  await customer('/workspace',403);
  await customer('/workspace',403,{state,version:2});
  await customer('/team',403);
  await staff('/login',200,account('editor'));
  await viewer('/login',200,account('viewer'));
  assert.equal(await viewer('/company',303),'/app');
  assert.equal(await staff('/company',303),'/app');
  assert.equal(await customer('/company',303),'/portal');
  const editor=(await head('/team')).find(m=>m.role==='editor');
  await other('/team/role',404,{id:editor.id,role:'viewer'});
  await staff('/team/role',403,{id:editor.id,role:'viewer'});
  await head('/team/role',400,{id:editor.id,role:'owner'});
  await head('/team/role',200,{id:editor.id,role:'viewer'});
  assert.equal((await staff('/workspace')).role,'viewer');
  await staff('/workspace',403,await staff('/workspace'));
  await head('/team/role',200,{id:editor.id,role:'editor'});
  const saved=await staff('/workspace');
  await viewer('/workspace',403,saved);
  await staff('/team',403);
  await staff('/workspace',403,{...saved,state:{...saved.state,profile:{name:'Other'}}});
  await staff('/workspace',200,saved);
  const invoice=await staff('/workspace');
  const partial={amount:100,date:new Date().toISOString(),method:'UPI',reference:'Sample receipt'};
  const bill=invoice.state.docs[1];
  bill.payments=[{...partial,amount:301}];
  await staff('/workspace',400,invoice);
  bill.payments=[partial];
  await staff('/workspace',200,invoice);
  assert.deepEqual((await customer('/portal/data')).docs[0].payments,[partial]);
  await staff('/workspace',409,invoice);
  const final=await head('/workspace');
  const updated=final.state.docs[1];
  updated.payments=[];
  await head('/workspace',400,final);
  updated.payments=[partial,{...partial,amount:200}];
  updated.stage='Paid';
  await head('/workspace',200,final);
  assert.equal((await customer('/portal/data')).docs[0].stage,'Paid');
  assert.deepEqual((await other('/workspace')).state.customers,[]);
  const member=(await head('/team')).find(m=>m.role==='customer');
  await other('/team/remove',404,{id:member.id});
  await head('/team/remove',200,{id:member.id});
  await customer('/portal/data',401);
});
