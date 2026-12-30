import test from 'node:test';
import assert from 'node:assert/strict';
import {authRoutes} from './auth.mjs';
import {appScore} from './toolkit.js';
import catalog from './apps.js';
import {openDatabase} from './database.mjs';
import {scryptSync} from 'node:crypto';

test('Search ranks synonyms and spelling corrections before unrelated apps',()=>{
  for(const [term,expected] of Object.entries({stock:'products',saman:'products',salary:'payroll',invoce:'billing',support:'tickets',complaint:'tickets',chutti:'leave',employee:'employees',kharcha:'expenses','वेतन':'payroll',bill:'billing',POS:'pos'})){
    const scores=catalog.entries.map(([key,title])=>[key,appScore(term,key,title)]).sort((a,b)=>b[1]-a[1]);
    assert.equal(scores[0][0],expected,term);
  }
  for(const key of ['billing','leads'])assert.ok(appScore('customer',key,key));
});
test('Password recovery separates OTP purposes, updates the hash and ends sessions',async()=>{
  delete process.env.DATABASE_URL;delete process.env.X_ZOHO_CATALYST_LISTEN_PORT;
  process.env.KHATA_DB=':memory:';
  const db=await openDatabase(),email='test@example.invalid';
  await db.prepare('INSERT INTO accounts(email,name,salt,hash) VALUES(?,?,?,?)').run(email,'Shop','old',Buffer.alloc(64));
  await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run('old',1,Date.now()+50000);
  let code;
  const auth=authRoutes(db,(_,message)=>{throw Error(message)},()=>assert.fail('Unexpected sign-in'),{
    sendMail:async m=>{code=m.text.match(/\d{6}/)[0]}
  });
  const request=(url,body)=>auth({method:'POST',headers:{},socket:{remoteAddress:'local'},url},{},{email,...body},status=>assert.equal(status,200));
  await request('/auth/reset/send',{});
  await assert.rejects(request('/auth/email/check',{code}));
  const password='replacement password';
  await request('/auth/reset/check',{code,password});
  await assert.rejects(request('/auth/reset/check',{code,password}));
  const row=await db.prepare('SELECT salt,hash FROM accounts WHERE email=?').get(email);
  assert.ok(scryptSync(password,row.salt,64).equals(row.hash));
  assert.equal(await db.prepare('SELECT * FROM sessions').get(),undefined);
});
