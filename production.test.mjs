import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('Disk SQLite: restart, authenticated snapshots, recovery, suspension, CSP and request limits',{timeout:40000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'nexora-db-'));
  const admin={email:'admin@example.invalid',password:randomUUID()};
  const user={email:'owner@example.invalid',password:randomUUID()};
  let proc,base;
  async function start(){
    proc=spawn(process.execPath,['server.mjs','--local-sqlite'],{cwd:new URL('.',import.meta.url),
      env:{...process.env,PORT:'0',KHATA_DB:join(dir,'store.sqlite'),ADMIN_EMAIL:admin.email,ADMIN_PASSWORD:admin.password,
        TREND_AGENT_URL:'http://127.0.0.1:1',X_ZOHO_CATALYST_LISTEN_PORT:''}});
    const [line]=await once(proc.stdout,'data');
    base='http://127.0.0.1:'+String(line).match(/port (\d+)/)[1];
  }
  async function stop(){if(proc&&proc.exitCode===null&&!proc.killed){const exited=once(proc,'exit');proc.kill();await exited}}
  t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true})});
  function client(){
    let cookie='';
    return async(path,data,status=200,headers={})=>{
      const r=await fetch(base+path,{method:data?'POST':'GET',redirect:'manual',body:JSON.stringify(data),
        headers:{cookie,'Content-Type':'application/json',...headers}});
      if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
      assert.equal(r.status,status,path);
      if(status===429)assert.ok(r.headers.get('retry-after'));
      return r.json();
    };
  }
  await start();
  const owner=client(),root=client(),guest=client();
  for(const path of ['/login','/home','/resources/contact','/admin','/explore']){
    const response=await fetch(base+path),policy=response.headers.get('Content-Security-Policy');
    assert.match(policy,/frame-ancestors 'none'/);assert.ok(!policy.includes('unsafe-inline'));
    assert.equal(response.headers.get('X-Content-Type-Options'),'nosniff');
    const page=await response.text();
    assert.ok(!page.includes('<script>'));
  }
  await guest('/admin/accounts',undefined,401);
  await guest('/workspace',undefined,401);
  await guest('/signup',{...user,terms:'v1',name:'Site',website:'spam'},400);
  await guest('/signup',{...user,terms:'v1',name:'<script>'},400);
  await guest('/signup',{...user,terms:'v1',name:'Site'},403,{origin:'https://other.invalid'});
  await guest('/signup',JSON.parse('{"__proto__":{}}'),400);
  await owner('/signup',{...user,terms:'v1',name:'Test Shop'});
  await owner('/admin/accounts',undefined,401);
  await guest('/portal',undefined,403);
  await owner('/team',{role:'customer',email:'client@example.invalid',password:randomUUID()},403);
  await owner('/workspace',{version:0,state:{customers:[{name:'First'}],docs:[]}});
  await stop();await start();
  assert.equal((await owner('/workspace')).state.customers[0].name,'First');
  await root('/admin/login',admin);
  const enquiry=await guest('/enquiries',{topic:'support',email:'visitor@example.invalid',name:'Visitor',message:'Help with billing'},201);
  await owner('/admin/enquiries',{id:enquiry.id,status:'Resolved'},401);
  await root('/admin/enquiries',{id:enquiry.id,status:'Invalid'},400);
  assert.match(enquiry.reference,/^NXR-[A-F0-9]{16}$/);
  const lookup={reference:enquiry.reference,email:'visitor@example.invalid'};
  await guest('/enquiries/track',{...lookup,email:'other@example.invalid'},404);
  assert.equal((await guest('/enquiries/track',lookup)).status,'New');
  await root('/admin/enquiries',{id:enquiry.id,status:'Resolved',note:'Internal only',update:'Invoice corrected'});
  const tracked=await guest('/enquiries/track',{...lookup,reference:enquiry.id});
  assert.equal(tracked.status,'Resolved');
  assert.equal(tracked.update,'Invoice corrected');
  assert.equal(tracked.note,undefined);
  assert.equal(tracked.email,undefined);
  assert.equal((await root('/admin/enquiries?q='+enquiry.reference))[0].id,enquiry.id);
  assert.equal((await root('/admin/enquiries?status=Resolved&q=billing'))[0].id,enquiry.id);
  assert.equal((await root('/admin/counts'))[0].status,'Resolved');
  const [account]=await root('/admin/accounts');
  await guest('/admin/analytics',undefined,401);
  await owner('/admin/security',undefined,401);
  await owner('/admin/site',{banner:'Unauthorized'},401);
  const site={banner:'Scheduled update',intro:'',question:'How to start?',answer:'Sign in.'};
  await root('/admin/site',site);
  assert.deepEqual(await guest('/site-content'),site);
  assert.ok((await root('/admin/security')).some(e=>e.event==='Admin signed in'));
  assert.equal((await root('/admin/analytics')).days.length,7);
  const config={owner:account.id,version:account.version,email:user.email,operation:'Limits',verified:true};
  await root('/admin/manage',{...config,staffLimit:0});
  await owner('/team',{role:'viewer',email:'staff@example.invalid',password:randomUUID()},403);
  await root('/admin/manage',{...config,staffLimit:null});
  await root('/admin/enquiries',{id:enquiry.id,status:'In progress',priority:'High',assignee:'Team',note:'Follow up'});
  assert.equal((await root('/admin/enquiries?q=Team'))[0].priority,'High');
  const action=(operation,version,backup,status=200)=>root('/admin/manage',{operation,version,backup,owner:account.id,email:user.email},status);
  await action('Backup',1);
  const list=()=>root('/admin/backups?owner='+account.id);
  const checkpoint=(await list()).find(r=>r.reason==='Manual');
  await owner('/workspace',{version:1,state:{customers:[{name:'First'},{name:'Second'}],docs:[]}});
  await action('Restore',1,checkpoint.id,409);
  await action('Restore',2,checkpoint.id);
  await owner('/workspace',undefined,401);await owner('/login',user);
  assert.equal((await owner('/workspace')).state.customers.length,1);
  assert.ok((await list()).some(r=>r.reason==='Before restore'));
  await action('Suspend',3);
  await owner('/login',user,403);
  await action('Resume',3);
  await owner('/login',user);
  const help=await guest('/api/chat',{message:'How do I scan a barcode?'});
  assert.equal(help.mode,'help');assert.match(help.reply,/USB/);
  for(let i=0;i<11;i++)await guest('/login',{email:'unknown@example.invalid',password:'not-a-password'},i===10?429:401);
});
