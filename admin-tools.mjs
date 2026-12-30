import {randomBytes} from 'node:crypto';

const uid=()=>randomBytes(16).toString('hex');
export async function setting(db,key){
  const r=await db.prepare('SELECT payload FROM platform_settings WHERE k=?').get(key);
  return r?JSON.parse(r.payload):{};
}
export async function configure(db,key,data){
  await db.prepare('INSERT INTO platform_settings(k,payload) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET payload=excluded.payload').run(key,JSON.stringify(data));
}
export async function loginEvent(db,email,event){
  await db.prepare('INSERT INTO login_events(id,email,event,created) VALUES(?,?,?,?)').run(uid(),email,event,Date.now());
  await db.prepare('DELETE FROM login_events WHERE created<?').run(Date.now()-30*86400000);
}
export async function snapshot(tx,owner,reason){
  await tx.prepare('INSERT INTO snapshots(id,owner,revision,created,reason,payload) VALUES(?,?,?,?,?,?)')
    .run(uid(),owner.id,owner.version,Date.now(),reason,owner.state);
  await tx.prepare('DELETE FROM snapshots WHERE owner=? AND id NOT IN (SELECT id FROM snapshots WHERE owner=? ORDER BY created DESC,id DESC LIMIT 30)').run(owner.id,owner.id);
}
export async function adminAction(db,path,url,body,bad){
  if(path==='GET /admin/analytics'){
    const day=86400000,now=Date.now(),start=now-30*day;
    const active=await db.prepare('SELECT count(*) AS total,count(DISTINCT account) AS users FROM sessions WHERE expires>?').get(now);
    const rows=await db.prepare("SELECT email,max(created) AS latest FROM login_events WHERE event='Signed in' AND created>=? GROUP BY email").all(start);
    const registrations=await db.prepare("SELECT accepted_at FROM accounts WHERE owner_id IS NULL AND accepted_at IS NOT NULL AND accepted_at>=?").all(new Date(start).toISOString());
    const days=Array.from({length:7},(_,i)=>({date:new Date(now-(6-i)*day).toISOString().slice(0,10),total:0}));
    for(const r of registrations){const d=days.find(d=>r.accepted_at.startsWith(d.date));if(d)d.total++}
    return {active,days,signins:[1,7,30].map(n=>rows.filter(r=>Number(r.latest)>=now-n*day).length)};
  }
  if(path==='GET /admin/security')return db.prepare('SELECT email,event,created FROM login_events ORDER BY created DESC LIMIT 100').all();
  if(path==='GET /admin/site')return setting(db,'site');
  if(path==='POST /admin/site'){
    const config={};
    for(const [k,max] of Object.entries({banner:160,intro:240,question:150,answer:600})){
      if(typeof body[k]!=='string'||body[k].length>max)bad(400,'Check content length.');
      config[k]=body[k].trim();
    }
    if(Boolean(config.question)!==Boolean(config.answer))bad(400,'Complete both FAQ fields.');
    await db.transaction(async tx=>{
      await configure(tx,'site',config);
      await tx.prepare('INSERT INTO platform_log(id,email,operation,created) VALUES(?,?,?,?)').run(uid(),'Nexora','Website updated',Date.now());
    });
    return {ok:true};
  }
  if(path==='GET /admin/history')return db.prepare('SELECT * FROM platform_log ORDER BY created DESC LIMIT 100').all();
  if(path==='GET /admin/backups'){
    const id=Number(url.searchParams.get('owner'));
    if(!Number.isSafeInteger(id))bad(400,'Invalid workspace.');
    return db.prepare('SELECT id,created,revision,reason FROM snapshots WHERE owner=? ORDER BY created DESC').all(id);
  }
  if(path!=='POST /admin/manage')bad(404,'Unknown operation.');
  const {owner,operation,version,backup,email}=body;
  if(!Number.isSafeInteger(owner)||!['Suspend','Resume','Sign out','Backup','Restore','Limits'].includes(operation))bad(400,'Invalid operation.');
  await db.transaction(async tx=>{
    const row=await tx.prepare('SELECT id,email,state,version FROM accounts WHERE id=? AND owner_id IS NULL').get(owner);
    if(!row||row.email!==email)bad(400,'Confirm the company email.');
    if(row.version!==version)bad(409,'Workspace changed. Refresh and try again.');
    if(operation==='Limits'){
      const {staffLimit,verified}=body;
      if(typeof verified!=='boolean'||staffLimit!==null&&(!Number.isInteger(staffLimit)||staffLimit<0||staffLimit>100000))bad(400,'Invalid company settings.');
      await configure(tx,'limits:'+owner,{staffLimit,verified});
    }
    if(operation==='Backup')await snapshot(tx,row,'Manual');
    if(operation==='Restore'){
      if(typeof backup!=='string')bad(400,'Select a restore point.');
      const item=await tx.prepare('SELECT payload FROM snapshots WHERE id=? AND owner=?').get(backup,owner);
      if(!item)bad(404,'Restore point not found.');
      const data=JSON.parse(item.payload);
      if(!Array.isArray(data.customers)||!Array.isArray(data.docs))bad(400,'Invalid restore point.');
      await snapshot(tx,row,'Before restore');
      const result=await tx.prepare('UPDATE accounts SET state=?,version=version+1 WHERE id=? AND version=?').run(item.payload,owner,version);
      if(!result.changes)bad(409,'Refresh before restoring.');
    }
    if(operation==='Suspend')await tx.prepare('INSERT INTO suspended(owner) VALUES(?) ON CONFLICT(owner) DO NOTHING').run(owner);
    if(operation==='Resume')await tx.prepare('DELETE FROM suspended WHERE owner=?').run(owner);
    if(['Suspend','Sign out','Restore'].includes(operation))
      await tx.prepare('DELETE FROM sessions WHERE account IN (SELECT id FROM accounts WHERE id=? OR owner_id=?)').run(owner,owner);
    await tx.prepare('INSERT INTO platform_log(id,email,operation,created) VALUES(?,?,?,?)').run(uid(),row.email,operation,Date.now());
  });
  return {ok:true};
}
