// Fixed service boundary: only text turns, never browser headers, cookies or workspace data.
import {help} from './trend-agent/guide.mjs';
const limits=new Map();
const cleanup=setInterval(()=>{
  for(const [k,v] of limits)if(v.until<=Date.now())limits.delete(k);
},60000);
cleanup.unref();
function withinLimit(key,max){
  let entry=limits.get(key);
  if(!entry||entry.until<=Date.now()){
    entry={until:Date.now()+60000,count:0};limits.set(key,entry);
  }
  return ++entry.count<=max;
}
function cleanRequest(body){
  if(typeof body?.message!=='string'||!body.message.trim()||body.message.length>2000)return;
  const history=body.history??[];
  if(!Array.isArray(history)||history.length>8||history.length%2)return;
  const turns=[];
  for(const [i,turn] of history.entries()){
    if(turn?.role!==(i%2?'assistant':'user')||typeof turn.content!=='string'||turn.content.length>2000)return;
    turns.push({role:turn.role,content:turn.content});
  }
  return {message:body.message.trim(),history:turns};
}
export async function chatGateway(req,path,json){
  const status=path==='/api/chat/status';
  if(req.method!==(status?'GET':'POST'))return json(405,{error:'Method not allowed.'});
  if(!withinLimit((status?'s:':'c:')+req.socket.remoteAddress,status?60:18)||!withinLimit('total',150))
    return json(429,{error:'Please wait a minute before trying again.'});
  let request;
  if(!status){
    if(req.headers['content-type']?.split(';')[0].trim()!=='application/json')return json(415,{error:'Expected JSON.'});
    const chunks=[];let size=0;
    for await(const chunk of req){
      if((size+=chunk.length)>80000)return json(413,{error:'Message too long.'});
      chunks.push(chunk);
    }
    try{request=cleanRequest(JSON.parse(Buffer.concat(chunks).toString('utf8')))}catch{}
    if(!request)return json(400,{error:'Check the message length or start a new chat.'});
  }
  const offline=()=>json(200,status?{mode:'help'}:{mode:'help',reply:help(request.message)});
  try{
    const base=new URL(process.env.TREND_AGENT_URL||'http://127.0.0.1:8787');
    const token=process.env.TREND_AGENT_TOKEN;
    const local=['localhost','127.0.0.1','[::1]'].includes(base.hostname);
    if(!local&&(!token||base.protocol!=='https:'))return offline();
    const headers={'Content-Type':'application/json'};
    if(token)headers.Authorization='Bearer '+token;
    const res=await fetch(new URL(status?'/health':'/v1/chat',base),{
      method:req.method,headers,body:status?undefined:JSON.stringify(request),
      signal:AbortSignal.timeout(status?3000:35000),redirect:'error'
    });
    if(res.status===429)return json(429,{error:'Nexora AI is busy. Please try again later.'});
    if(!res.ok)return offline();
    const data=await res.json();
    const mode=data.mode==='help'?'help':'ai';
    if(status)return json(200,{mode});
    if(typeof data.reply!=='string'||!data.reply.trim())return offline();
    return json(200,{mode,reply:data.reply.slice(0,10000)});
  }catch{return offline()}
}
