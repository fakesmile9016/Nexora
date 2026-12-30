import {randomBytes} from 'node:crypto';

export function setHeaders(res,secure){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Permissions-Policy','camera=(self), microphone=(), geolocation=()');
  if(secure)res.setHeader('Strict-Transport-Security','max-age=31536000');
}

// Only application-owned templates pass through this function; never user HTML.
export function html(res,template){
  const nonce=randomBytes(18).toString('base64');
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy',[
    "default-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "object-src 'none'",
    "form-action 'self'", "script-src 'self' 'nonce-"+nonce+"'", "script-src-attr 'none'",
    "style-src 'self' 'nonce-"+nonce+"'", "connect-src 'self'", "font-src 'self'",
    "img-src 'self' data: blob:", "media-src 'self' blob:", "manifest-src 'self'", "worker-src 'self'"
  ].join('; '));
  res.end(template.replace(/<(style|script)>/g,'<$1 nonce="'+nonce+'">'));
}

// Per-process fixed windows. Never trust client-supplied forwarding headers.
const counters=new Map();
setInterval(()=>{for(const [key,item] of counters)if(item.until<=Date.now())counters.delete(key)},60000).unref();
export function limit(res,key,maximum,period,bad){
  const now=Date.now();
  let item=counters.get(key);
  if(!item||item.until<=now){
    if(counters.size>=20000&&!item)bad(429,'Service busy. Try again shortly.');
    item={count:0,until:now+period};counters.set(key,item);
  }
  if(++item.count>maximum){
    res.setHeader('Retry-After',String(Math.ceil((item.until-now)/1000)));
    bad(429,'Too many requests. Wait a moment before trying again.');
  }
}
export function cleanEmail(value){
  if(typeof value!=='string'||value.length>254)return '';
  const email=value.trim().toLowerCase();
  return /^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)?email:'';
}
export function validBody(root){
  if(!root||typeof root!=='object'||Array.isArray(root))return false;
  function visit(value,depth){
    if(depth>24)return false;
    if(typeof value==='number')return Number.isFinite(value);
    if(typeof value==='string')return !value.includes('\u0000');
    if(!value||typeof value!=='object')return true;
    if(Array.isArray(value))return value.every(v=>visit(v,depth+1));
    return Object.keys(value).every(k=>!['__proto__','prototype','constructor'].includes(k)&&!k.includes('\u0000')&&visit(value[k],depth+1));
  }
  return visit(root,0);
}
export function validRecords(state){
  if(state.erp!==undefined&&(!state.erp||Array.isArray(state.erp)||typeof state.erp!=='object'))return false;
  for(const [key,rows] of Object.entries(state.erp||{})){
    if(!Array.isArray(rows))return false;
    if(key==='notes')continue;
    for(const row of rows){
      if(!Array.isArray(row?.values)||!row.values.length||row.values.length>32||
        row.values.some(v=>typeof v!=='string'&&!Number.isSafeInteger(v)||typeof v==='string'&&v.length>10000)||
        row.stage!==undefined&&typeof row.stage!=='string')return false;
    }
  }
  return state.customers.every(c=>typeof c?.name==='string'&&!!c.name.trim()&&c.name.length<=200&&
    ['address','phone','email','follow','gstin'].every(k=>c[k]===undefined||typeof c[k]==='string'&&c[k].length<=600));
}
