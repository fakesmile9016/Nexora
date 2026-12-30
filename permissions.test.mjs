import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {staffView,mergeStaff,staffPolicy,unavailable} from './access.mjs';
import catalog from './apps.js';
import ledger from './ledger.js';

function sample(){
  return {profile:{name:'Campus'},customers:[{name:'Buyer',phone:'private number'}],
    docs:[{client:0,item:'Private bill',stage:'Bill',amount:1000}],
    erp:{products:[{values:['Tea',2500,4],barcode:'1'}],
      employees:[{values:['Asha','HR']}],payroll:[{values:['0','June',4500000,20000],stage:'Draft'}],
      notes:['private notes']},
    college:{students:[{name:'Amit',roll:'B01',group:'BCA',fee:40000}],days:[],exams:[],classes:[],
      fees:[{id:0,method:'Cash',amount:30000,date:'2026-06-01'}]}};
}
function deny(){throw Error('Access denied')}

test('Every app projection can round-trip without losing other records',()=>{
  for(const [key] of catalog.permissions){
    const original=sample(),modules=[key,...catalog.requires[key]||[]];
    const input=structuredClone(staffView(original,modules));
    assert.deepEqual(mergeStaff(original,input,modules,deny),original,key);
    assert.ok(!JSON.stringify(input).includes('private notes'));
  }
});

test('Reports and relation pickers are read-only without their source modules',()=>{
  const full=sample(),scope=['reports','leave'];
  const input=structuredClone(staffView(full,scope));
  assert.deepEqual(input.erp.employees,[{values:['Asha']}]);
  assert.deepEqual(input.customers,[{name:'Buyer'}]);
  input.docs[0].stage='Paid';
  assert.throws(()=>mergeStaff(full,input,scope,deny),/Access denied/);
  input.docs[0].stage='Bill';input.erp.employees[0].values[0]='Someone';
  assert.throws(()=>mergeStaff(full,input,scope,deny),/Access denied/);
});

test('Invalid scopes, expiry and mixed view/edit permissions',()=>{
  assert.ok(unavailable({until:Date.now()-1}));
  assert.ok(!unavailable({until:Date.now()+60000}));
  assert.throws(()=>staffPolicy({modules:['pos'],readOnly:['billing']},{},deny));
  assert.throws(()=>staffPolicy({modules:['orders','billing','products'],readOnly:['products']},{},deny));
  const full=sample(),scope=['attendance','results'];
  const state=structuredClone(staffView(full,scope));
  state.college.exams.push({title:'Midterm'});
  assert.throws(()=>mergeStaff(full,state,scope,deny,['results']));
});

test('Owner grants, pauses and revokes scoped sessions without exposing hidden data or other tenants',{timeout:30000},async t=>{
  const proc=spawn(process.execPath,['server.mjs','--local-sqlite'],{
    cwd:new URL('.',import.meta.url),env:{...process.env,PORT:'0',KHATA_DB:':memory:',X_ZOHO_CATALYST_LISTEN_PORT:''}
  });
  t.after(()=>proc.kill());
  const [line]=await once(proc.stdout,'data');
  const base='http://127.0.0.1:'+String(line).match(/port (\d+)/)[1];
  function session(){
    let cookie='';
    return async(path,body,status=200)=>{
      const r=await fetch(base+path,{method:body?'POST':'GET',redirect:'manual',
        headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)});
      if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
      assert.equal(r.status,status,path);
      return r.json();
    };
  }
  const head=session(),other=session(),staff=session(),second=session();
  const account={email:'teacher@example.invalid',password:randomUUID()};
  for(const [i,client] of [head,other].entries())await client('/signup',{...account,email:i+'@example.invalid',name:'Company '+i,terms:'v1'});
  await head('/workspace',{state:sample(),version:0});
  for(const modules of [[],['admin'],['orders'],['pos','pos'],'all'])
    await head('/team',{...account,role:'editor',modules},400);
  await head('/team',{...account,role:'editor',modules:['attendance','results']},201);
  await staff('/login',account);await second('/login',account);
  const [member]=await head('/team');
  const id=member.id;
  assert.equal(member.devices,2);
  assert.deepEqual(member.modules,['attendance','results']);
  const teacher=await staff('/workspace');
  assert.deepEqual(teacher.state.customers,[]);
  assert.deepEqual(teacher.state.docs,[]);
  assert.deepEqual(teacher.state.erp,{});
  assert.equal(teacher.state.college.students[0].fee,0);
  assert.deepEqual(teacher.state.college.fees,[]);
  for(const change of [
    s=>s.erp.payroll=[],s=>s.college.students[0].name='Edited',
    s=>s.college.fees=sample().college.fees,s=>s.customers.push({name:'Other'}),
    s=>s.docs.push(sample().docs[0]),s=>s.profile.name='Other',s=>s.college.classes.push({})
  ]){
    const forged=structuredClone(teacher);change(forged.state);
    forged.modules=null;await staff('/workspace',forged,403);
  }
  teacher.state.college.days.push({date:'2026-06-06',group:'BCA',rows:[[0,'Present']]});
  const result=await staff('/workspace',teacher);
  assert.deepEqual(result.state.college.fees,[]);
  const after=(await head('/workspace')).state;
  assert.deepEqual(after.college.fees,sample().college.fees);
  assert.deepEqual(after.erp,sample().erp);
  assert.equal(after.college.days.length,1);
  await staff('/team/history',undefined,403);
  await other('/team/signout',{id},404);
  await other('/team/role',{id,modules:null,role:'editor'},404);
  const stale=await staff('/workspace');
  await head('/team/role',{id,role:'editor',modules:['pos','products'],readOnly:['products'],version:0});
  await head('/team/role',{id,role:'editor',modules:null,version:0},409);
  await staff('/workspace',stale,409);
  const cashier=await staff('/workspace');
  assert.equal(cashier.state.college,undefined);
  assert.deepEqual(cashier.state.docs,[]);
  assert.deepEqual(cashier.state.customers,[{name:'Buyer'}]);
  cashier.state.erp.products[0].values[2]--;
  await staff('/workspace',cashier,403);
  cashier.state.docs.push({client:0,source:'pos',stage:'Paid',amount:2500,tendered:3000,
    lines:[{...ledger.calculateLine('Tea',1,2500,0,0),product:0}],
    payments:[{method:'Cash',amount:2500,date:new Date().toISOString()}]});
  const receipt=await staff('/workspace',cashier);
  assert.equal(receipt.number,2);assert.deepEqual(receipt.state.docs,[]);
  assert.equal((await head('/workspace')).state.docs.length,2);
  await head('/team/role',{id,role:'viewer',modules:['products']});
  await staff('/workspace',await staff('/workspace'),403);
  await head('/team/signout',{id});
  await staff('/workspace',undefined,401);await second('/workspace',undefined,401);
  await staff('/login',account);
  await head('/team/role',{id,role:'viewer',paused:true});
  await staff('/workspace',undefined,401);
  await staff('/login',account,403);
  await head('/team/role',{id,role:'viewer',paused:false,until:Date.now()-1});
  await staff('/login',account,403);
  await head('/team/role',{id,role:'viewer',until:null});
  await staff('/login',account);
  await head('/team/remove',{id});
  await staff('/workspace',undefined,401);
  const log=await head('/team/history');
  assert.equal(log.length,8);assert.equal(log[0].event,'Removed');
  assert.ok(!JSON.stringify(log).includes(account.password));
  assert.deepEqual(await other('/team/history'),[]);
});
