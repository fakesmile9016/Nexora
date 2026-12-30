import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {openDatabase} from './database.mjs';
import {backup,restore} from './backup.mjs';

test('Encrypted archive round-trip to independent storage and fresh disk SQLite',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'nexora-recovery-')),db=await openDatabase(join(dir,'live.db'));
  t.after(async()=>{db.close();await rm(dir,{recursive:true,force:true})});
  const key=randomBytes(32),hash=randomBytes(64),email='test@example.invalid';
  await db.prepare('INSERT INTO accounts(email,name,salt,hash) VALUES(?,?,?,?)').run(email,'Sample','salt',hash);
  await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run('active',1,Date.now()+50000);
  let remote;
  const send=async(url,opts)=>{
    assert.equal(url.host,'storage.invalid');
    assert.equal(opts.redirect,'error');
    if(opts.method==='PUT')remote=Buffer.from(opts.body);
    return new Response(remote);
  };
  const file=await backup(db,{dir,key,url:'https://storage.invalid/archives',token:'test',send});
  assert.deepEqual(await readFile(join(dir,file)),remote);
  assert.ok(!remote.includes(email));
  await assert.rejects(restore(remote,randomBytes(32)));
  const dest=join(dir,'restored.sqlite');
  assert.equal(await restore(remote,key,dest),1);
  await assert.rejects(restore(remote,key,dest),{code:'EEXIST'});
  const restored=await openDatabase(dest);
  try{
    assert.deepEqual(Buffer.from((await restored.prepare('SELECT hash FROM accounts WHERE email=?').get(email)).hash),hash);
    assert.equal((await restored.prepare('SELECT count(*) AS n FROM sessions').get()).n,0);
  }finally{restored.close()}
  remote[32]^=1;await assert.rejects(restore(remote,key));
});
