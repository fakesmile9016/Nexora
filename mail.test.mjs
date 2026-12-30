import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {once} from 'node:events';
import nodemailer from 'nodemailer';
import {openDatabase} from './database.mjs';
import {authRoutes} from './auth.mjs';
import {scryptSync} from 'node:crypto';

test('Company and staff reset: local SMTP delivery, cooldown, one-time code and session revocation',async t=>{
  const db=await openDatabase(':memory:');
  const messages=[];
  const smtp=createServer(socket=>{
    socket.setEncoding('utf8');socket.write('220 localhost ESMTP\r\n');
    let buffer='',message=null;
    socket.on('data',chunk=>{
      buffer+=chunk;
      while(buffer.includes('\r\n')){
        const i=buffer.indexOf('\r\n'),line=buffer.slice(0,i);buffer=buffer.slice(i+2);
        if(message!==null){
          if(line!=='.'){message+=line+'\n';continue}
          messages.push(message);message=null;
        }else if(line==='DATA'){message='';socket.write('354 Send message\r\n');continue}
        else if(line==='QUIT'){socket.end('221 Bye\r\n');return}
        socket.write('250 OK\r\n');
      }
    });
  });
  smtp.listen(0,'127.0.0.1');await once(smtp,'listening');
  t.after(()=>{smtp.close();db.close()});
  process.env.OTP_FROM_EMAIL='support@example.invalid';
  const mailer=nodemailer.createTransport({host:'127.0.0.1',port:smtp.address().port,secure:false,ignoreTLS:true});
  const auth=authRoutes(db,(status,message)=>{throw Object.assign(Error(message),{status})},()=>assert.fail(),mailer);
  for(const role of ['owner','editor']){
    const email=role+'@example.invalid';
    const {lastInsertRowid:id}=await db.prepare('INSERT INTO accounts(email,name,salt,hash,role) VALUES(?,?,?,?,?)').run(email,'Test','old',Buffer.alloc(64),role);
    await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(role,id,Date.now()+60000);
    let retry;
    async function call(step,body={}){
      let data;
      await auth({url:'/auth/reset/'+step,method:'POST',headers:{},socket:{remoteAddress:'local'}},
        {setHeader:(name,value)=>{if(name==='Retry-After')retry=Number(value)}},{email,...body},(_,result)=>data=result);
      return data;
    }
    const {retryAfter}=await call('send');
    assert.ok(retryAfter>0&&retryAfter<=60);
    await assert.rejects(call('send'),{status:429});assert.ok(retry<=retryAfter&&retry>0);
    const message=messages.at(-1);assert.ok(message.includes(email));
    const code=message.match(/reset code: (\d{6})/)[1],password='replacement password';
    await call('check',{code,password});
    await assert.rejects(call('check',{code,password}),{status:401});
    const account=await db.prepare('SELECT salt,hash FROM accounts WHERE id=?').get(id);
    assert.ok(scryptSync(password,account.salt,64).equals(account.hash));
    assert.equal(await db.prepare('SELECT * FROM sessions WHERE account=?').get(id),undefined);
  }
});
