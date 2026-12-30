import {scheduleBackups} from './backup.mjs';
import {authRoutes} from './auth.mjs';
import http from 'node:http';
import {isDeepStrictEqual} from 'node:util';
import ledger from './ledger.js';
import {validCollege} from './college.js';
import catalog from './apps.js';
function validLauncher(keys){
  return Array.isArray(keys)&&keys.length>0&&keys.length<=catalog.entries.length&&
    new Set(keys).size===keys.length&&keys.every(k=>catalog.entries.some(([id])=>id===k));
}
import {staffPolicy,unavailable,staffView,mergeStaff} from './access.mjs';
import {html,setHeaders,validBody,validRecords,cleanEmail,limit} from './security.mjs';
import {snapshot,setting,loginEvent} from './admin-tools.mjs';
import {resourcePage} from './resources.mjs';
import {chatGateway} from './chat-gateway.mjs';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
if(process.argv.includes('--appsail')&&!process.env.X_ZOHO_CATALYST_LISTEN_PORT){
  process.env.X_ZOHO_CATALYST_LISTEN_PORT='9000';
}
if(!process.env.X_ZOHO_CATALYST_LISTEN_PORT){
  try{process.loadEnvFile('.env')}catch(e){if(e.code!=='ENOENT')throw e}
  if(process.argv.includes('--local-sqlite')){
    delete process.env.DATABASE_URL;
    process.env.PUBLIC_ORIGIN='http://127.0.0.1:'+(process.env.PORT||4173);
  }
}
const appSailPort=process.env.X_ZOHO_CATALYST_LISTEN_PORT;
let publicOrigin;
if(process.env.PUBLIC_ORIGIN&&URL.canParse(process.env.PUBLIC_ORIGIN)){
  const url=new URL(process.env.PUBLIC_ORIGIN.trim());
  if(url.protocol==='https:'||(!appSailPort&&url.protocol==='http:')){
    publicOrigin=url.origin;
    process.env.PUBLIC_ORIGIN=publicOrigin;
  }
}
function allowedOrigin(req){
  const origin=req.headers.origin;
  // Non-browser clients may omit Origin. JSON is still required.
  if(req.headers['sec-fetch-site']==='cross-site')return false;
  if(origin===undefined)return true;
  if(appSailPort||publicOrigin?.startsWith('https:'))return origin===publicOrigin;
  return (origin==='http://'+req.headers.host&&/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host))||origin===publicOrigin||
    (process.argv.includes('--local-sqlite')&&origin===process.env.GOOGLE_TUNNEL_ORIGIN);
}
const derive = promisify(scrypt);
let db,handleAuth,initializing,retryAfter=0;
let status='starting';
function startupFailure(error){
  if(!process.env.DATABASE_URL&&process.env.X_ZOHO_CATALYST_LISTEN_PORT)return 'DATABASE_URL_MISSING';
  const code=error.errors?.[0]?.code||error.code;
  if(error instanceof URIError||code==='ERR_INVALID_URL')return 'DATABASE_URL_INVALID';
  if(code==='POOLER_USER_INVALID')return code;
  if(/tenant or user not found/i.test(error.message))return 'POOLER_PROJECT_OR_USER_INVALID';
  if(['28P01','28000'].includes(code))return 'DATABASE_AUTH_FAILED';
  if(['ENOTFOUND','EAI_AGAIN'].includes(code))return 'DATABASE_DNS_FAILED';
  if(['ENETUNREACH','EHOSTUNREACH','ECONNREFUSED','ECONNRESET'].includes(code))return 'DATABASE_UNREACHABLE';
  if(code==='ETIMEDOUT'||/timeout/i.test(error.message))return 'DATABASE_TIMEOUT';
  if(/CERT|TLS|SSL|ISSUER/.test(code))return 'DATABASE_TLS_FAILED';
  if(code==='42501')return 'DATABASE_PERMISSION_DENIED';
  if(code==='53300'||/max clients/i.test(error.message))return 'DATABASE_CONNECTION_LIMIT';
  if(['ENOENT','ERR_MODULE_NOT_FOUND'].includes(code))return 'BUILD_FILE_MISSING';
  return 'initialization_failed';
}
async function initialize(){
  if(handleAuth||Date.now()<retryAfter)return;
  if(initializing)return initializing;
  initializing=(async()=>{
    try{
      const {openDatabase}=await import('./database.mjs');
      db=await openDatabase();
      handleAuth=authRoutes(db,bad,login);
      scheduleBackups(db);
      status='ready';
    }catch(error){
      status=startupFailure(error);
      console.error('Nexora startup:',status,error.code||error.name);
      retryAfter=Date.now()+30000;
    }finally{initializing=null}
  })();
  return initializing;
}
const bad = (status,message)=>{throw Object.assign(new Error(message),{status})};
const legacyPortal=process.env.ENABLE_LEGACY_PORTAL==='true';
async function login(res,id){
      if(!legacyPortal&&await db.prepare("SELECT id FROM accounts WHERE id=? AND role='customer'").get(id))bad(403,'Customer sign-in is disabled. Contact the issuing business.');
      if(await db.prepare('SELECT owner FROM suspended WHERE owner=(SELECT coalesce(owner_id,id) FROM accounts WHERE id=?)').get(id))bad(403,'This workspace is suspended. Contact support.');
      const member=await db.prepare("SELECT state FROM accounts WHERE id=? AND role IN ('editor','viewer')").get(id);
      if(member&&unavailable(JSON.parse(member.state)))bad(403,'Staff access paused or expired. Contact your company admin.');
      const token=randomBytes(32).toString('hex');
      await db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
      const actor=await db.prepare('SELECT email FROM accounts WHERE id=?').get(id);
      await loginEvent(db,actor.email,'Signed in');
      await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(token,id,Date.now()+86400000);
      res.setHeader('Set-Cookie','khata='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400'+(res.secureSession?'; Secure':''));
}
const assets=new Map([['/app.css','text/css; charset=utf-8'],['/app.webmanifest','application/manifest+json'],['/sw.js','text/javascript'],['/icon-192.png','image/png'],['/icon-512.png','image/png']]);
for(const file of ['apps','workspace','documents','demo','portal','ledger','dashboard','college','staff','toolkit']){
  assets.set('/'+file+'.js','text/javascript; charset=utf-8');
}
assets.set('/workspace.css','text/css; charset=utf-8');
assets.set('/brand.svg','image/svg+xml');
assets.set('/nexora-logo.png','image/png');
assets.set('/chat.js','text/javascript; charset=utf-8');
assets.set('/chat.css','text/css; charset=utf-8');
assets.set('/pos.js','text/javascript; charset=utf-8');
assets.set('/pos.css','text/css; charset=utf-8');
const sessionToken=req=>/(?:^|; *)khata=([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1]||'';
const destination=role=>role==='customer'?'/portal':'/app';
const profileFields=['name','address','phone','email','gstin','terms'];
function pick(source,keys){
  return Object.fromEntries(keys.filter(key=>source?.[key]!==undefined).map(key=>[key,source[key]]));
}
// Never send the company state to a portal user. Keep the original invoice numbers.
function customerView(user){
  const state=JSON.parse(user.state);
  const {customerKey}=JSON.parse(user.link);
  const index=state.customers.findIndex(c=>customerKey && c.portalId===customerKey);
  if(index<0||state.customers[index].walkIn)bad(403,'Customer access is no longer available.');
  const docs=[];
  state.docs.forEach((doc,i)=>{
    if(String(doc.client)!==String(index))return;
    const item=pick(doc,['item','amount','stage','brand','created','due','source','tendered']);
    item.number=i+1;
    item.lines=doc.lines?.map(line=>pick(line,['description','qty','rate','off','discount','tax','levy','total']));
    item.payments=doc.payments?.map(payment=>pick(payment,['date','amount','method','reference']));
    docs.push(item);
  });
  return {company:user.name,profile:pick(state.profile,profileFields),
    customer:pick(state.customers[index],['name','phone','address','gstin']),docs};
}
const server=http.createServer(async(req,res)=>{
  res.secureSession=!!(appSailPort||publicOrigin?.startsWith('https:')||req.headers.origin?.startsWith('https:')||req.headers.host?.endsWith('.devtunnels.ms'));
  setHeaders(res,!!(appSailPort||publicOrigin?.startsWith('https:')));
  const json=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value))};
  try{
    if(req.method==='GET' && assets.has(req.url)){
      res.setHeader('Content-Type',assets.get(req.url));
      return res.end(await readFile(new URL('.'+req.url,import.meta.url)));
    }
    const pathname=new URL(req.url,'http://localhost').pathname;
    const address=req.socket.remoteAddress;
    if(req.method==='POST'){
      limit(res,'post:'+address,300,60000,bad);
      if(pathname==='/signup')limit(res,'signup:'+address,12,600000,bad);
      if(pathname==='/login')limit(res,'login:'+address,40,60000,bad);
      if(pathname.startsWith('/team'))limit(res,'team:'+address,60,60000,bad);
    }
    if(!legacyPortal&&['/portal','/portal/login','/portal/data'].includes(pathname))return json(403,{error:'Customer sign-in is disabled.'});
    if(req.method==='GET'&&pathname==='/barcode-reader.js'){
      res.setHeader('Content-Type','text/javascript; charset=utf-8');
      return res.end(await readFile(new URL('./node_modules/@zxing/browser/umd/zxing-browser.min.js',import.meta.url)));
    }
    const page=async file=>{
      html(res,await readFile(new URL('./'+file,import.meta.url),'utf8'));
    };
    const redirect=to=>{res.writeHead(303,{Location:to});res.end()};
    if(req.method==='GET'){
      if(pathname.startsWith('/resources/')){
        const resource=resourcePage(pathname.slice('/resources/'.length));
        if(!resource)return json(404,{error:'Resource not found'});
        return html(res,resource);
      }
      if(pathname==='/sample-invoice.pdf'){
        res.setHeader('Content-Type','application/pdf');
        res.setHeader('Content-Disposition','attachment; filename="Nexora-Sample-Invoice.pdf"');
        return res.end(await readFile(new URL('./Nexora-Sample-Invoice.pdf',import.meta.url)));
      }
      if(pathname==='/')return sessionToken(req)?redirect('/app'):await page('home.html');
      if(pathname==='/home')return await page('home.html');
      if(pathname==='/explore'||pathname==='/demo')return await page('index.html');
      if(pathname==='/signup')return redirect('/login?signup=1');
      if(pathname==='/portal/login')return redirect('/login?portal=1');
    }
    if(req.method==='GET'&&pathname==='/health'){
      if(!handleAuth)void initialize();
      return json(200,{server:'running',startup:status,build:'db-check-1'});
    }
    if(req.method==='GET' && (pathname==='/login'||pathname==='/login.html')){
      res.setHeader('Content-Type','text/html; charset=utf-8');
      const env=process.env;
      const methods={
        google:env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET,
        email:env.SMTP_USER&&env.SMTP_PASS,
        sms:env.TWILIO_ACCOUNT_SID&&env.TWILIO_AUTH_TOKEN&&env.TWILIO_VERIFY_SERVICE_SID
      };
      const page=await readFile(new URL('./login.html',import.meta.url),'utf8');
      return html(res,page.replace(/data-method="(google|email|sms)" hidden/g,
        (match,key)=>methods[key]?'data-method="'+key+'"':match));
    }
    if(pathname==='/api/chat'||pathname==='/api/chat/status'){
      if(!allowedOrigin(req))bad(403,'This site is not authorised.');
      return await chatGateway(req,pathname,json);
    }
    if(!handleAuth)await initialize();
    if(!handleAuth)return json(503,{error:'The service is temporarily unavailable. Please try again later.'});
    let body={};
    if(req.method==='POST'){
      if(req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/json')bad(415,'Expected a JSON request.');
      if(!allowedOrigin(req))bad(403,'This site address is not authorized. Check PUBLIC_ORIGIN in the server settings.');
      const chunks=[];let size=0;
      const max=pathname==='/workspace'?2000000:16384;
      for await(const chunk of req){size+=chunk.length;if(size>max)bad(413,'Record limit exceeded');chunks.push(chunk)}
      try{body=JSON.parse(Buffer.concat(chunks).toString())}catch{bad(400,'Invalid JSON')}
      if(!validBody(body))bad(400,'Invalid request');
    }
    if(await handleAuth(req,res,body,json))return;
    const route=req.method+' '+req.url;
    if(route==='POST /signup'||route==='POST /login'){
      if(body.website)bad(400,'Unable to process this request.');
      const email=cleanEmail(body.email),password=body.password;
      if(!email||typeof password!=='string'||!password.length||password.length>256)bad(400,'Check your email address and password.');
      if(route==='POST /login')limit(res,'account:'+address+':'+email,10,300000,bad);
      let account=await db.prepare('SELECT id,salt,hash,role FROM accounts WHERE email=?').get(email);
      if(route==='POST /signup'){
        if(body.terms!=='v1')bad(400,'Accept the Terms & Conditions to create an account.');
        const name=typeof body.name==='string'?body.name.trim():'';
        if(!name||name.length>100||/[<>\u0000-\u001f\u007f]/.test(name))bad(400,'Enter a valid company or shop name.');
        if(password.length<10||!password.trim())bad(400,'Use a password of at least 10 characters.');
        const salt=randomBytes(16).toString('hex'),hash=await derive(password,salt,64);
        if(body.launchApps!==undefined&&!validLauncher(body.launchApps))bad(400,'Choose valid apps.');
        const initial=JSON.stringify({customers:[],docs:[],launchApps:body.launchApps});
        const inserted=await db.prepare('INSERT INTO accounts(email,name,salt,hash,terms_version,accepted_at,state) VALUES(?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING').run(email,name,salt,hash,body.terms,new Date().toISOString(),initial);
        if(!inserted.changes)bad(409,'This email is already registered. Sign in with your existing account.');
        account={id:inserted.lastInsertRowid};
      }else{
        const hash=await derive(password,account?.salt||'missing-account',64);
        if(!account||!timingSafeEqual(hash,account.hash)){
          await loginEvent(db,email,'Failed sign-in');
          bad(401,'Incorrect email or password.');
        }
      }
      await login(res,account.id);
      return json(200,{ok:true,redirect:destination(account.role)});
    }
    const token=sessionToken(req);
    if(route==='GET /workspace/access'){
      const row=await db.prepare("SELECT a.role,a.version,a.state FROM accounts a JOIN sessions s ON s.account=a.id WHERE s.token=? AND s.expires>? AND a.role IN ('editor','viewer')").get(token,Date.now());
      if(!row)bad(401,'Staff session ended.');
      if(unavailable(JSON.parse(row.state)))bad(403,'Staff access is inactive.');
      return json(200,{role:row.role,revision:row.version});
    }
    const user=await db.prepare("SELECT w.id,w.name,w.state,w.version,a.role,a.id AS actor,a.version AS revision,CASE WHEN a.owner_id IS NOT NULL THEN a.state END AS link FROM accounts a JOIN accounts w ON w.id=coalesce(a.owner_id,a.id) JOIN sessions s ON a.id=s.account WHERE s.token=? AND s.expires>?").get(token,Date.now());
    if(!legacyPortal&&user?.role==='customer'&&route!=='POST /logout')return json(403,{error:'Customer sign-in is disabled.'});
    if(req.method==='GET'&&pathname==='/company'){
      if(!user)return redirect('/login?company=1');
      if(user.role!=='owner')return redirect(destination(user.role));
      return await page('index.html');
    }
    if(req.method==='GET'&&(pathname==='/app'||pathname==='/portal')){
      if(!user)return redirect(pathname==='/portal'?'/portal/login':'/login');
      if(pathname!==destination(user.role))return redirect(destination(user.role));
      return await page(user.role==='customer'?'portal.html':'index.html');
    }
    if(!user)bad(401,'Sign in to continue.');
    if(await db.prepare('SELECT owner FROM suspended WHERE owner=?').get(user.id))bad(403,'This workspace is suspended.');
    if(route==='POST /logout'){
      await db.prepare('DELETE FROM sessions WHERE token=?').run(token);
      res.setHeader('Set-Cookie','khata=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');
      return json(200,{ok:true});
    }
    if(user.role==='customer'){
      if(route==='GET /portal/data')return json(200,customerView(user));
      bad(403,'Customer portal access only.');
    }
    if(!['owner','editor','viewer'].includes(user.role))bad(403,'Invalid workspace role.');
    const policy=staffPolicy({},user.role==='owner'?{}:JSON.parse(user.link),bad);
    if(unavailable(policy))bad(403,'Staff access expired or paused.');
    if(route==='GET /workspace')return json(200,{name:user.name,role:user.role,...policy,revision:user.revision,state:staffView(JSON.parse(user.state),policy.modules),version:user.version});
    if(req.url.startsWith('/team')){
      if(user.role!=='owner')bad(403,'Only the company owner can manage access.');
      const audit=(tx,email,event,details)=>tx.prepare('INSERT INTO access_log(owner,email,event,details,created) VALUES(?,?,?,?,?)')
        .run(user.id,email,event,JSON.stringify(details),new Date().toISOString());
      if(route==='GET /team/history'){
        const rows=await db.prepare('SELECT email,event,details,created FROM access_log WHERE owner=? ORDER BY id DESC LIMIT 100').all(user.id);
        return json(200,rows.map(r=>({...r,details:JSON.parse(r.details)})));
      }
      if(route==='GET /team'){
        const rows=await db.prepare('SELECT a.id,a.email,a.role,a.state,a.version,(SELECT count(*) FROM sessions s WHERE s.account=a.id AND s.expires>?) AS devices FROM accounts a WHERE a.owner_id=? ORDER BY a.email').all(Date.now(),user.id);
        return json(200,rows.map(({state,...r})=>({...r,devices:Number(r.devices),...staffPolicy({},JSON.parse(state),bad)})));
      }
      if(route==='POST /team'){
        const email=cleanEmail(body.email),{role,password}=body;
        if(!email||!['editor','viewer','customer'].includes(role)||typeof password!=='string'||!password.trim()||password.length<10||password.length>256)bad(400,'Enter a valid email, role and a password of at least 10 characters.');
        const salt=randomBytes(16).toString('hex'),hash=await derive(password,salt,64);
        const state=JSON.parse(user.state),link={};
        if(role==='customer'&&!legacyPortal)bad(403,'Customer sign-in is disabled.');
        if(role!=='customer')Object.assign(link,staffPolicy(body,{},bad));
        if(role==='customer'){
          if(!Number.isSafeInteger(body.customer)||!state.customers[body.customer])bad(400,'Select a customer.');
          if(body.version!==user.version)bad(409,'Workspace changed. Reload before granting access.');
          const client=state.customers[body.customer];
          if(client.walkIn)bad(400,'Walk-in sales cannot be shared with a customer account.');
          client.portalId??=randomBytes(16).toString('hex');
          link.customerKey=client.portalId;
        }
        await db.transaction(async tx=>{
          if(role==='customer'){
            const updated=await tx.prepare('UPDATE accounts SET state=?,version=version+1 WHERE id=? AND version=?').run(JSON.stringify(state),user.id,user.version);
            if(!updated.changes)bad(409,'Workspace changed. Reload before granting access.');
          }
          if(role!=='customer'){
            await tx.prepare('UPDATE accounts SET version=version WHERE id=?').run(user.id);
            const {staffLimit}=await setting(tx,'limits:'+user.id);
            if(staffLimit!=null){
              const count=await tx.prepare("SELECT count(*) AS total FROM accounts WHERE owner_id=? AND role IN ('viewer','editor')").get(user.id);
              if(Number(count.total)>=staffLimit)bad(403,'Staff limit reached. Contact support.');
            }
          }
          const added=await tx.prepare('INSERT INTO accounts(email,name,salt,hash,owner_id,role,state) VALUES(?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING').run(email,email,salt,hash,user.id,role,JSON.stringify(link));
          if(!added.changes)bad(409,'This email is already registered.');
          await audit(tx,email,'Added',role==='customer'?{role}:{role,...link});
        });
        return json(201,{ok:true});
      }
      if(['POST /team/role','POST /team/remove','POST /team/signout'].includes(route)){
        if(!Number.isSafeInteger(body.id))bad(400,'Invalid member.');
        await db.transaction(async tx=>{
          const member=await tx.prepare('SELECT id,email,role,state,version FROM accounts WHERE id=? AND owner_id=?').get(body.id,user.id);
          if(!member)bad(404,'Member not found.');
          if(body.version!==undefined&&body.version!==member.version)bad(409,'Access changed. Reload and try again.');
          const previous={role:member.role,...staffPolicy({},JSON.parse(member.state),bad)};
          if(route==='POST /team/role'){
            if(member.role==='customer'||!['viewer','editor'].includes(body.role))bad(400,'Invalid staff access.');
            const next=staffPolicy(body,previous,bad);
            const result=await tx.prepare('UPDATE accounts SET role=?,state=?,version=version+1 WHERE id=? AND owner_id=? AND version=?')
              .run(body.role,JSON.stringify(next),member.id,user.id,member.version);
            if(!result.changes)bad(409,'Staff access changed. Reload first.');
            if(!isDeepStrictEqual(previous.modules,next.modules))await tx.prepare('UPDATE accounts SET version=version+1 WHERE id=?').run(user.id);
            if(unavailable(next)||unavailable(previous))await tx.prepare('DELETE FROM sessions WHERE account=?').run(member.id);
            await audit(tx,member.email,'Access updated',{previous,role:body.role,...next});
            return;
          }
          await tx.prepare('DELETE FROM sessions WHERE account=?').run(member.id);
          if(route==='POST /team/remove'){
            await tx.prepare('DELETE FROM identities WHERE account=?').run(member.id);
            await tx.prepare('DELETE FROM accounts WHERE id=? AND owner_id=?').run(member.id,user.id);
          }
          await audit(tx,member.email,route==='POST /team/remove'?'Removed':'Signed out',previous);
        });
        return json(200,{ok:true});
      }
    }
    if(route==='POST /workspace'){
      if(user.role==='viewer')bad(403,'Read-only access.');
      if(!Array.isArray(body.state?.customers)||!Array.isArray(body.state.docs)||!Number.isSafeInteger(body.version))bad(400,'Invalid workspace');
      if(body.version!==user.version)bad(409,'The workspace has changed. Reload and try again.');
      const previous=JSON.parse(user.state);
      const state=mergeStaff(previous,body.state,policy.modules,bad,policy.readOnly);
      if(user.role!=='owner'&&!isDeepStrictEqual(previous.launchApps,state.launchApps))bad(403,'Only owners can change the app selection.');
      if(state.launchApps!==undefined&&!validLauncher(state.launchApps))bad(400,'Invalid app selection.');
      if(!validRecords(state))bad(400,'Check customer and app record fields.');
      if(Buffer.byteLength(JSON.stringify(state))>1999800)bad(413,'Workspace size limit reached.');
      if(!validCollege(state.college,previous.college))bad(400,'Check student IDs, attendance, marks, timetable and fee records.');
      if(user.role!=='owner' && JSON.stringify(previous.profile)!==JSON.stringify(state.profile))bad(403,'Only the company head can change billing details.');
      if(state.profile!==undefined){
        if(typeof state.profile?.name!=='string'||!state.profile.name.trim()||state.profile.name.length>100||
          Object.entries(state.profile).some(([k,v])=>!profileFields.includes(k)||typeof v!=='string'||v.length>600))bad(400,'Check company details.');
      }
      // Existing documents and ERP relations use append-only customer indices.
      if(state.customers.length<previous.customers.length||state.customers.some((c,i)=>
        typeof c?.name!=='string'||c.portalId!==previous.customers[i]?.portalId||
        (c.walkIn!==undefined&&typeof c.walkIn!=='boolean')||
        (previous.customers[i] && (c.name!==previous.customers[i].name||c.walkIn!==previous.customers[i].walkIn))))bad(400,'Invalid customer reference.');
      if(state.docs.length<previous.docs.length||state.docs.some((d,i)=>
        !Number.isSafeInteger(Number(d?.client))||!state.customers[d.client]||
        (previous.docs[i] && String(d.client)!==String(previous.docs[i].client))))bad(400,'Invalid document reference.');
      const issued=new Date().toISOString();
      const stock=state.erp?.products??[];
      if(!Array.isArray(stock))bad(400,'Invalid inventory.');
      const barcodes=new Set();
      for(const product of stock){
        const code=product?.barcode;
        if(!Array.isArray(product?.values)||typeof product.values[0]!=='string'||!product.values[0].trim()||
           !Number.isSafeInteger(product.values[1])||product.values[1]<0||
           !Number.isSafeInteger(product.values[2])||product.values[2]<0)bad(400,'Invalid stock item.');
        if(code===undefined||code==='')continue;
        if(typeof code!=='string'||code.trim()!==code||code.length>80||barcodes.has(code))bad(400,'Invalid or duplicate barcode.');
        barcodes.add(code);
      }
      const sales=state.docs.slice(previous.docs.length).filter(doc=>doc.source==='pos');
      if(sales.length){
        const before=previous.erp?.products||[];
        const left=before.map(p=>p.values[2]);
        for(const sale of sales){
          if(!Array.isArray(sale.lines)||sale.stage!=='Paid'||sale.payments?.length!==1||
             !ledger.methods.includes(sale.payments[0]?.method)||
             ((sale.payments[0].method==='Cash')!==(sale.tendered!==undefined))||
             (sale.tendered!==undefined&&(!Number.isSafeInteger(sale.tendered)||sale.tendered<sale.amount)))bad(400,'Invalid POS payment.');
          for(const line of sale.lines){
            const i=line?.product,p=before[i];
            if(!Number.isInteger(i)||!p||line.rate!==p.values[1]||line.description!==p.values[0]||
               line.tax!==0||line.discount!==0||!Number.isSafeInteger(line.qty)||line.qty<1||line.qty>left[i])bad(400,'Check POS items and stock.');
            left[i]-=line.qty;
          }
        }
        if(stock.length!==left.length||stock.some((p,i)=>p.values[2]!==left[i]||p.barcode!==before[i].barcode||
          p.values[0]!==before[i].values[0]||p.values[1]!==before[i].values[1]))bad(400,'Stock does not match the sale.');
      }
      for(const [index,doc] of state.docs.entries()){
        const old=previous.docs[index];
        if(old){
          // Older clients might still have their local issue timestamp after a save.
          const {stage,payments=[],created,brand,...fixed}=old;
          const {stage:target,payments:next=[],created:localDate,brand:localBrand,...submitted}=doc;
          if(!isDeepStrictEqual(fixed,submitted)||!Array.isArray(next)||
            !isDeepStrictEqual(payments,next.slice(0,payments.length)))bad(400,'Existing document details and payments cannot be changed.');
          doc.brand=brand;doc.created=created;
          if(stage===target&&next.length===payments.length)continue;
          if(stage==='Quotation'&&target==='Bill')doc.created=issued;
          else if(stage!=='Bill'||!['Bill','Paid'].includes(target))bad(400,'Invalid document status.');
        }else{
          if(!ledger.validLines(doc))bad(400,'Check item quantities, rates and total.');
          doc.created=issued;
          doc.brand=state.profile?.name||user.name;
        }
        if(!ledger.validPayments(doc))bad(400,'Check payment details and outstanding balance.');
      }
      await db.transaction(async tx=>{
        const updated=await tx.prepare('UPDATE accounts SET state=?,version=version+1 WHERE id=? AND version=? AND EXISTS (SELECT 1 FROM sessions s JOIN accounts a ON a.id=s.account WHERE s.token=? AND a.id=? AND a.version=? AND a.role=?)')
          .run(JSON.stringify(state),user.id,body.version,token,user.actor,user.revision,user.role);
        if(!updated.changes)bad(409,'The workspace has changed. Reload and try again.');
        await snapshot(tx,user,'Automatic');
      });
      return json(200,{version:body.version+1,issued,...(policy.modules?{state:staffView(state,policy.modules),number:state.docs.length}:{})});
    }
    bad(404,'Not found');
  }catch(error){json(error.status||500,{error:error.status?error.message:'Server error'})}
});
server.listen(Number(appSailPort||process.env.PORT||4173),appSailPort?'0.0.0.0':'127.0.0.1',()=>{
  console.log('Nexora listening on port',server.address().port);
  void initialize();
});








