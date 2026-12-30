import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {mkdir,readFile,writeFile,rename,rm,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {openDatabase} from './database.mjs';

// Exclude session tokens: recovered accounts must sign in again.
const tables=['accounts','identities','access_log','enquiries','platform_settings','login_events','snapshots','suspended','platform_log'];
const magic=Buffer.from('NEXORA01');
const localRoot=join(process.env.LOCALAPPDATA||homedir(),'Nexora');
const localKey=join(localRoot,'keys','backup.key');
export const backupStatus={state:'Disabled',remote:'Not configured',lastVerified:null};
async function getKey(create=false){
  let value=process.env.BACKUP_KEY;
  if(!value){
    if(create&&(process.env.BACKUP_URL||process.env.DATABASE_URL&&!localMirror()))throw Error('Set BACKUP_KEY first');
    if(create){
      await mkdir(join(localRoot,'keys'),{recursive:true,mode:0o700});
      try{await writeFile(localKey,randomBytes(32).toString('base64'),{flag:'wx',mode:0o600})}
      catch(e){if(e.code!=='EEXIST')throw e}
    }
    value=await readFile(localKey,'utf8');
  }
  const key=Buffer.from(value.trim(),'base64');
  if(key.length!==32)throw Error('Invalid backup key');
  return key;
}
async function capture(db,key){
  const data=await db.transaction(async tx=>{
    if(db.postgres)await tx.prepare('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY').run();
    const rows={};
    for(const table of tables)rows[table]=await tx.prepare('SELECT * FROM '+table).all();
    for(const r of rows.accounts)r.hash=Buffer.from(r.hash).toString('base64');
    return rows;
  });
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(magic);
  const body=cipher.update(gzipSync(JSON.stringify(data)));
  return Buffer.concat([magic,iv,body,cipher.final(),cipher.getAuthTag()]);
}
export async function restore(bytes,key,target=':memory:'){
  if(!bytes.subarray(0,8).equals(magic))throw Error('Invalid backup');
  const cipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(8,20));
  cipher.setAAD(magic);cipher.setAuthTag(bytes.subarray(-16));
  const data=JSON.parse(gunzipSync(Buffer.concat([cipher.update(bytes.subarray(20,-16)),cipher.final()])));
  if(target!==':memory:')await writeFile(target,'',{flag:'wx',mode:0o600});
  let db;
  try{
    db=await openDatabase(target);
    await db.transaction(async tx=>{
      for(const table of tables){
        const fields=tx.prepare('PRAGMA table_info('+table+')').all().map(r=>r.name);
        const stmt=tx.prepare('INSERT INTO '+table+' ('+fields.join(',')+') VALUES ('+fields.map(()=>'?').join(',')+')');
        for(const row of data[table]){
          if(table==='accounts'){row.hash=Buffer.from(row.hash,'base64');JSON.parse(row.state)}
          stmt.run(...fields.map(k=>row[k]));
        }
        if(tx.prepare('SELECT count(*) AS n FROM '+table).get().n!==data[table].length)throw Error('Incomplete restore');
      }
      if(tx.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Integrity check failed');
    });
    return data.accounts.length;
  }catch(e){
    db?.close();db=null;
    if(target!==':memory:')await rm(target,{force:true});
    throw e;
  }finally{db?.close()}
}
export async function backup(db,{dir,key,url,token,send=fetch}){
  const file='nexora-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomBytes(4).toString('hex')+'.nx';
  const bytes=await capture(db,key);
  await mkdir(dir,{recursive:true,mode:0o700});
  const dest=join(dir,file);
  await writeFile(dest+'.partial',bytes,{flag:'wx',mode:0o600});
  await restore(await readFile(dest+'.partial'),key);
  await rename(dest+'.partial',dest);
  const archives=(await readdir(dir)).filter(n=>/^nexora-[0-9TZ-]+-[a-f0-9]{8}\.nx$/.test(n)).sort();
  for(const name of archives.slice(0,-30))await rm(join(dir,name));
  if(url){
    const endpoint=new URL(url);
    if(endpoint.protocol!=='https:'||!token||endpoint.username||endpoint.password)throw Error('Invalid storage configuration');
    endpoint.pathname=endpoint.pathname.replace(/\/$/,'')+'/'+file;
    const headers={Authorization:'Bearer '+token};
    const request=opts=>send(endpoint,{headers,redirect:'error',signal:AbortSignal.timeout(60000),...opts});
    if(!(await request({method:'PUT',body:bytes})).ok)throw Error('Upload failed');
    const response=await request({method:'GET'});
    if(!response.ok||!bytes.equals(Buffer.from(await response.arrayBuffer())))throw Error('Remote verification failed');
  }
  return file;
}
function localMirror(){
  return process.env.LOCAL_DB_MIRROR==='1'&&!process.env.X_ZOHO_CATALYST_LISTEN_PORT;
}
export function scheduleBackups(db){
  const env=process.env;
  if(!env.BACKUP_DIR&&!env.BACKUP_URL&&(db.postgres?!localMirror():env.KHATA_DB))return;
  const dir=resolve(env.BACKUP_DIR||join(localRoot,db.postgres?'supabase':'backups'));
  let running=false;
  async function run(){
    if(running)return;
    running=true;backupStatus.state='Verifying';
    try{
      const key=await getKey(true);
      await backup(db,{dir,key,url:env.BACKUP_URL,token:env.BACKUP_TOKEN});
      backupStatus.lastVerified=new Date().toISOString();backupStatus.state='Verified';
      if(env.BACKUP_URL)backupStatus.remote='Verified';
    }catch{
      backupStatus.state='Failed';
      if(env.BACKUP_URL)backupStatus.remote='Not verified';
      console.error('Backup failed. Check backup settings and storage access.');
    }finally{running=false}
  }
  void run();setInterval(run,24*3600000).unref();
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [source,target]=process.argv.slice(2);
  if(!source||!target)throw Error('Usage: node backup.mjs archive.nx new-file.sqlite');
  const n=await restore(await readFile(source),await getKey(),target);
  console.log('Restore verified:',n,'accounts. No sessions restored.');
}
