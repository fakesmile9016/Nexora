import {backupStatus} from './backup.mjs';
﻿import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {randomInt} from 'node:crypto';
import nodemailer from 'nodemailer';
import {acceptsEnquiry} from './resources.mjs';
import {html,cleanEmail} from './security.mjs';
import {scrypt} from 'node:crypto';
import {promisify} from 'node:util';
import {adminAction,configure,setting,loginEvent} from './admin-tools.mjs';

export function authRoutes(db,bad,login,mailer){
  const env=process.env,origin=env.PUBLIC_ORIGIN||'http://127.0.0.1:'+(env.PORT||4173);
  const secure=origin.startsWith('https:')?'; Secure':'';
  const nonce=()=>randomBytes(32).toString('hex');
  const states=new Map(),admins=new Map(),limits=new Map(),codes=new Map();
  const cleanup=setInterval(()=>{for(const map of [states,admins,limits,codes])for(const [k,v] of map)if(v.until<=Date.now())map.delete(k)},60000);
  cleanup.unref();
  function limit(k,max,ms,res){
    let slot=limits.get(k);
    if(!slot||slot.until<=Date.now()){slot={n:0,until:Date.now()+ms};limits.set(k,slot)}
    if(++slot.n>max){res?.setHeader?.('Retry-After',String(Math.max(1,Math.ceil((slot.until-Date.now())/1000))));bad(429,'Too many attempts. Please try again later.')}
    return slot.until;
  }
  async function identity(provider,subject,email,name,terms){
    return db.transaction(async db=>{
    const found=await db.prepare('SELECT account FROM identities WHERE provider=? AND subject=?').get(provider,subject);
    if(found)return found.account;
    if(provider==='google'&&email.endsWith('@gmail.com')){
      const verified=await db.prepare("SELECT account FROM identities WHERE provider='email' AND subject=?").get(email);
      if(verified){
        await db.prepare('INSERT INTO identities VALUES(?,?,?)').run(provider,subject,verified.account);
        return verified.account;
      }
    }
      if(await db.prepare('SELECT id FROM accounts WHERE email=?').get(email))bad(409,'This email is already registered. Use your original sign-in method.');
      if(terms!=='v1')bad(428,'Select Create account and accept the Terms & Conditions first.');
      const inserted=await db.prepare('INSERT INTO accounts(email,name,salt,hash,terms_version,accepted_at) VALUES(?,?,?,?,?,?)').run(email,name,nonce(),randomBytes(64),terms,new Date().toISOString());
      await db.prepare('INSERT INTO identities VALUES(?,?,?)').run(provider,subject,inserted.lastInsertRowid);
      return inserted.lastInsertRowid;
    });
  }
  const digest=value=>createHash('sha256').update(value).digest();
  return async function handle(req,res,body,json){
    const url=new URL(req.url,'http://localhost'),route=req.method+' '+url.pathname;
    const cookie=name=>(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1);
    const ip=req.socket.remoteAddress;
    if(route==='GET /site-content'){json(200,await setting(db,'site'));return true}
    const reference=id=>'NXR-'+id.toUpperCase();
    const normalize=value=>value.trim().toLowerCase().replace(/^#?\s*(?:nxr-)?/,'');
    if(route==='POST /enquiries/track'){
      limit('track:'+ip,20,60000,res);
      const id=normalize(typeof body.reference==='string'?body.reference:'');
      const email=cleanEmail(body.email);
      const ticket=/^[a-f0-9]{16}$/.test(id)&&email&&await db.prepare('SELECT status,created FROM enquiries WHERE id=? AND lower(email)=?').get(id,email);
      if(!ticket)bad(404,'No match. Check your reference number and the email used to submit the request.');
      const info=await setting(db,'ticket:'+id);
      json(200,{reference:reference(id),status:ticket.status,created:Number(ticket.created),updated:info.updated||null,update:info.update||''});
      return true;
    }
    if(route==='POST /enquiries'){
      limit('enquiries:'+ip,8,600000,res);
      const {topic}=body;
      const [name,email,message]=[body.name,body.email,body.message].map(value=>typeof value==='string'?value.trim():'');
      if(!acceptsEnquiry(topic)||!name||name.length>80||!cleanEmail(email)||!/^\S+@\S+\.\S+$/.test(email)||
        message.length<5||message.length>2000)bad(400,'Check your name, email and message.');
      const id=randomBytes(8).toString('hex');
      await db.prepare('INSERT INTO enquiries(id,topic,name,email,message,created) VALUES(?,?,?,?,?,?)')
        .run(id,topic,name,email,message,Date.now());
      json(201,{id,reference:reference(id)});return true;
    }
    if(route==='GET /admin'){
      html(res,await readFile(new URL('./admin.html',import.meta.url),'utf8'));return true;
    }
    if(route==='POST /admin/login'){
      limit('admin:'+ip,12,300000,res);
      if(!env.ADMIN_EMAIL||!env.ADMIN_PASSWORD||env.ADMIN_PASSWORD.length<12)bad(503,'Administrator sign-in is not configured.');
      if(typeof body.password!=='string'||!timingSafeEqual(digest(body.password),digest(env.ADMIN_PASSWORD))||String(body.email).trim().toLowerCase()!==env.ADMIN_EMAIL.toLowerCase()){
        await loginEvent(db,cleanEmail(body.email)||'Unknown','Admin sign-in failed');
        bad(401,'Incorrect sign-in details.');
      }
      await loginEvent(db,env.ADMIN_EMAIL,'Admin signed in');
      const token=nonce();admins.set(token,{until:Date.now()+3600000});
      res.setHeader('Set-Cookie','kd_admin='+token+'; Path=/admin; Max-Age=3600; HttpOnly; SameSite=Strict'+(res.secureSession?'; Secure':secure));
      json(200,{ok:true});return true;
    }
    if(url.pathname.startsWith('/admin/')){
      const token=cookie('kd_admin');if(!(admins.get(token)?.until>Date.now()))bad(401,'Sign in as a platform administrator.');
      if(route==='GET /admin/backup-status'){json(200,backupStatus);return true}
      if(route==='GET /admin/counts'){
        json(200,await db.prepare('SELECT status,count(*) AS total FROM enquiries GROUP BY status').all());return true;
      }
      if(route==='POST /admin/enquiries'){
        const {id,status}=body;
        const {priority='Normal',assignee='',note='',update=''}=body;
        if(typeof update!=='string'||update.length>600)bad(400,'Customer update must be 600 characters or fewer.');
        if(!['Low','Normal','High','Urgent'].includes(priority)||typeof assignee!=='string'||assignee.length>80||typeof note!=='string'||note.length>1500)bad(400,'Invalid ticket details.');
        if(typeof id!=='string'||!['New','In progress','Resolved'].includes(status))bad(400,'Invalid request status.');
        await db.transaction(async tx=>{
          const ticket=await tx.prepare('SELECT email FROM enquiries WHERE id=?').get(id);
          if(!ticket)bad(404,'Request not found.');
          await tx.prepare('UPDATE enquiries SET status=? WHERE id=?').run(status,id);
          await configure(tx,'ticket:'+id,{priority,assignee:assignee.trim(),note:note.trim(),update:update.trim(),updated:Date.now()});
          await tx.prepare('INSERT INTO platform_log(id,email,operation,created) VALUES(?,?,?,?)').run(nonce(),ticket.email,'Request '+id+' · '+status,Date.now());
        });
        json(200,{ok:true});return true;
      }
      if(route==='GET /admin/enquiries'){
        const offset=Number(url.searchParams.get('offset')||0);
        if(!Number.isSafeInteger(offset)||offset<0)bad(400,'Invalid offset.');
        const state=url.searchParams.get('status')||'',q=normalize(url.searchParams.get('q')||'').slice(0,120);
        const rows=await db.prepare(`SELECT id,topic,name,email,message,created,status,payload FROM enquiries
          LEFT JOIN platform_settings ON k='ticket:'||id
          WHERE (?='' OR status=?) AND lower(name||' '||email||' '||topic||' '||id||' '||message||' '||coalesce(payload,'')) LIKE ?
          ORDER BY created DESC,id LIMIT 25 OFFSET ?`).all(state,state,'%'+q+'%',offset);
        json(200,rows.map(({payload,...r})=>({...r,reference:reference(r.id),...JSON.parse(payload||'{}')})));return true;
      }
      if(route==='GET /admin/accounts'){
        const rows=await db.prepare(`SELECT a.id,a.version,a.name,a.email,payload,
        (SELECT count(*) FROM suspended b WHERE b.owner=a.id) AS blocked,
        (SELECT count(*) FROM snapshots b WHERE b.owner=a.id) AS backups,
        (SELECT count(*) FROM accounts t WHERE t.owner_id=a.id AND t.role IN ('editor','viewer')) AS members,
        (SELECT count(*) FROM accounts t WHERE t.owner_id=a.id AND t.role='customer') AS customers
        FROM accounts a LEFT JOIN platform_settings ON k='limits:'||a.id WHERE a.owner_id IS NULL ORDER BY a.id DESC`).all();
        json(200,rows.map(({payload,...r})=>({...r,...JSON.parse(payload||'{}')})));
      }
      else if(route==='POST /admin/logout'){admins.delete(token);res.setHeader('Set-Cookie','kd_admin=; Path=/admin; Max-Age=0; HttpOnly; SameSite=Strict'+secure);json(200,{ok:true})}
      else json(200,await adminAction(db,route,url,body,bad));
      return true;
    }
    const reset=route==='POST /auth/reset/send'||route==='POST /auth/reset/check';
    if(reset||route==='POST /auth/email/send'||route==='POST /auth/email/check'){
      const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
      if(email.length>254||!/^[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email))bad(400,'Enter a valid email address.');
      const key=(reset?'reset:':'otp:')+email;
      if(route.endsWith('/send')){
        if(!mailer){
          if(!env.SMTP_USER||!env.SMTP_PASS)bad(503,'Email verification is not configured.');
          mailer=nodemailer.createTransport({
            host:env.SMTP_HOST||'smtp.gmail.com',port:Number(env.SMTP_PORT||587),
            secure:env.SMTP_SECURE==='true',requireTLS:true,connectionTimeout:10000,
            greetingTimeout:10000,socketTimeout:15000,
            auth:{user:env.SMTP_USER,pass:env.SMTP_PASS}
          });
        }
        limit('mail-ip:'+ip,10,600000,res);
        const until=limit('mail:'+email,1,60000,res);
        limit('mail-hour:'+email,5,3600000,res);
        const code=String(randomInt(100000,1000000));
        codes.delete(key);
        const target=reset?await db.prepare("SELECT id FROM accounts WHERE email=? AND role IN ('owner','viewer','editor')").get(email):null;
        if(reset&&!target){
          json(200,{ok:true,retryAfter:Math.max(0,Math.ceil((until-Date.now())/1000))});return true;
        }
        try{
          const receipt=await mailer.sendMail({from:env.OTP_FROM_EMAIL||env.SMTP_USER,to:{address:email},
            subject:reset?'Nexora password reset':'Nexora sign-in code',text:(reset?'Your password reset code: ':'Your sign-in code: ')+code+'. It expires in five minutes. Do not share it.'});
          if(receipt?.rejected?.length)throw Error('Rejected');
        }catch{
          res.setHeader?.('Retry-After',String(Math.max(1,Math.ceil((until-Date.now())/1000))));
          bad(502,'Email could not be sent. Please try again later.');
        }
        codes.set(key,{account:target?.id,hash:digest(code),until:Date.now()+300000,tries:5});
        json(200,{ok:true,retryAfter:Math.max(0,Math.ceil((until-Date.now())/1000))});return true;
      }else{
        limit('check-mail:'+ip,40,600000,res);
        const entry=codes.get(key);
        if(!entry||entry.until<=Date.now())bad(401,'The code is invalid or has expired.');
        if(--entry.tries===0)codes.delete(key);
        if(typeof body.code!=='string'||!/^\d{6}$/.test(body.code)||!timingSafeEqual(entry.hash,digest(body.code)))bad(401,'The code is invalid or has expired.');
        codes.delete(key);
        const account=await db.prepare('SELECT id FROM accounts WHERE email=?').get(email);
        if(reset){
          if(!account||entry.account!==account.id)bad(400,'Request a new password reset code.');
          if(typeof body.password!=='string'||!body.password.trim()||body.password.length<10||body.password.length>256)bad(400,'Use a password of 10 to 256 characters.');
          const salt=randomBytes(16).toString('hex'),hash=await promisify(scrypt)(body.password,salt,64);
          await db.transaction(async tx=>{
            await tx.prepare('UPDATE accounts SET salt=?,hash=? WHERE id=? AND email=?').run(salt,hash,account.id,email);
            await tx.prepare('DELETE FROM sessions WHERE account=?').run(account.id);
          });
          codes.delete('otp:'+email);
          json(200,{ok:true});return true;
        }
        await login(res,account?.id??await identity('email',email,email,email,body.terms));
      }
      json(200,{ok:true});return true;
    }
    if(route==='POST /auth/google'){
      if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET)bad(503,'Google sign-in is not configured.');
      limit('google:'+ip,30,60000,res);
      // Use only the configured tunnel, never a caller-supplied host or forwarding header.
      const tunnel=process.argv.includes('--local-sqlite')&&env.GOOGLE_TUNNEL_ORIGIN;
      const site=tunnel&&tunnel.startsWith('https://')&&body.origin===tunnel?tunnel:origin;
      const callback=site+'/auth/google/callback';
      const state=nonce();states.set(state,{callback,terms:body.terms,until:Date.now()+600000});
      res.setHeader('Set-Cookie','kd_state='+state+'; Path=/auth/google; Max-Age=600; HttpOnly; SameSite=Lax'+(site.startsWith('https:')?'; Secure':''));
      const params=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:callback,response_type:'code',scope:'openid email profile',state});
      json(200,{url:'https://accounts.google.com/o/oauth2/v2/auth?'+params});return true;
    }
    if(route==='GET /auth/google/callback'){
      try{
        const state=url.searchParams.get('state'),valid=state&&state===cookie('kd_state')&&states.get(state)?.until>Date.now();
        if(!valid)throw Error();const {terms,callback}=states.get(state);states.delete(state);
        if(!url.searchParams.get('code'))throw Error();
        const exchange=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:callback,grant_type:'authorization_code',code:url.searchParams.get('code')}),signal:AbortSignal.timeout(10000)});
        if(!exchange.ok)throw Error();const tokens=await exchange.json();if(!tokens.access_token)throw Error();
        const profile=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+tokens.access_token},signal:AbortSignal.timeout(10000)});
        const user=await profile.json();if(!profile.ok||!user.sub||user.email_verified!==true||!user.email)throw Error();
        await login(res,await identity('google',user.sub,user.email.toLowerCase(),user.name||user.email,terms));
        res.writeHead(303,{Location:'/'});res.end();
      }catch(e){res.writeHead(303,{Location:e.status===428?'/login?signup=1&terms=1':e.status===409?'/login?signin=existing':'/login?signin=failed'});res.end()}return true;
    }
    if(route==='POST /auth/otp/send'||route==='POST /auth/otp/check'){
      if(!env.TWILIO_ACCOUNT_SID||!env.TWILIO_AUTH_TOKEN||!env.TWILIO_VERIFY_SERVICE_SID)bad(503,'SMS sign-in is not configured.');
      const {phone,code}=body,send=route.endsWith('/send');
      if(typeof phone!=='string'||!/^\+[1-9]\d{7,14}$/.test(phone)||(!send&&(typeof code!=='string'||!/^\d{4,10}$/.test(code))))bad(400,'Check your country code, phone number and verification code.');
      limit(route+ip,send?10:40,600000,res);const until=limit(route+phone,send?1:6,send?60000:600000,res);
      const endpoint='https://verify.twilio.com/v2/Services/'+encodeURIComponent(env.TWILIO_VERIFY_SERVICE_SID)+(send?'/Verifications':'/VerificationCheck');
      const response=await fetch(endpoint,{method:'POST',headers:{Authorization:'Basic '+Buffer.from(env.TWILIO_ACCOUNT_SID+':'+env.TWILIO_AUTH_TOKEN).toString('base64')},body:new URLSearchParams(send?{To:phone,Channel:'sms'}:{To:phone,Code:code}),signal:AbortSignal.timeout(10000)});
      const result=await response.json();
      if(!response.ok||result.status!==(send?'pending':'approved')||result.to!==phone)bad(send?502:401,send?'Could not send the message.':'The code is invalid or has expired.');
      if(send){json(200,{ok:true,retryAfter:Math.max(0,Math.ceil((until-Date.now())/1000))});return true}
      if(!send)await login(res,await identity('phone',phone,phone,'Business '+phone.slice(-4),body.terms));
      json(200,{ok:true});return true;
    }
    return false;
  };
}

