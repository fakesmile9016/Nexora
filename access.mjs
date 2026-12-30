import {isDeepStrictEqual as same} from 'node:util';
import catalog from './apps.js';

const allowed=new Set(catalog.permissions.map(([key])=>key));
const tables=catalog.entries.map(([key])=>key).filter(key=>!['pos','billing','college','reports'].includes(key));
const school={students:'students',days:'attendance',exams:'results',fees:'fees',classes:'schedule'};
const relations={
  employees:['tasks','payroll','leave','timesheets','maintenance','quality','appointments','fieldservice','fleet'],
  projects:['tasks','timesheets'],vendors:['purchases'],events:['registrations'],products:['quality']
};
const customerApps=['leads','pos','projects','tickets','subscriptions','appointments','fieldservice','registrations','rentals'];
export function checkModules(modules,bad){
  if(modules===null)return null;
  if(!Array.isArray(modules)||!modules.length||modules.length>allowed.size||new Set(modules).size!==modules.length||
     modules.some(k=>!allowed.has(k)||catalog.requires[k]?.some(dep=>!modules.includes(dep))))
    bad(400,'Choose valid apps and their required modules.');
  return modules;
}

// Only send linked names needed by selectors, not the underlying private records.
export function staffView(state,modules){
  if(!modules)return state;
  const has=k=>modules.includes(k);
  const finance=has('billing')||has('reports');
  const out={customers:[],docs:finance?state.docs:[],erp:{}};
  if(state.profile)out.profile=state.profile;
  if(has('billing'))out.customers=state.customers;
  else if(finance||customerApps.some(has))out.customers=state.customers.map(c=>({name:c.name,...(c.walkIn?{walkIn:true}:{})}));
  for(const k of tables){
    const rows=state.erp?.[k];
    if(!rows)continue;
    if(has(k)||k==='products'&&has('pos'))out.erp[k]=rows;
    else if(relations[k]?.some(has))out.erp[k]=rows.map(r=>({values:[r.values[0]]}));
  }
  if(Object.values(school).some(has)){
    out.college={};
    for(const [k,permission] of Object.entries(school)){
      const rows=state.college?.[k]||[];
      if(k==='students')out.college.students=has('students')||has('fees')?rows:
        rows.map(({roll,name,group})=>({roll,name,group,fee:0}));
      else out.college[k]=has(permission)?rows:[];
    }
  }
  return out;
}

// Start from the authoritative workspace. Never replace hidden tables with placeholders.
export function mergeStaff(previous,input,modules,bad,readOnly=[]){
  if(!modules)return input;
  const has=k=>modules.includes(k)&&!readOnly.includes(k);
  const deny=()=>bad(403,'This change is outside your assigned apps. Reload the workspace.');
  const visible=staffView(previous,modules);
  const next=structuredClone(previous);
  if(!input.erp||Array.isArray(input.erp)||typeof input.erp!=='object')deny();
  const appended=input.docs.slice(visible.docs.length);
  if(appended.some(d=>d?.source==='pos'?!has('pos'):!has('billing')))deny();
  if(has('billing')){
    next.customers=input.customers;
    next.docs=input.docs;
  }else{
    // A cashier may issue a new paid receipt but never edit existing invoices.
    if(appended.length>1)deny();
    next.docs.push(...appended);
    if(input.customers.length>visible.customers.length){
      const added=input.customers.slice(visible.customers.length);
      const walkIn=added.length===1&&appended.length&&same(added[0],{name:'Walk-in customer',walkIn:true})&&
        appended[0].client===previous.customers.length&&!previous.customers.some(c=>c.walkIn);
      if(!walkIn&&(!has('leads')||added.some(c=>!same(c,{name:c?.name}))))deny();
      next.customers.push(...added);
    }
  }
  for(const k of tables){
    if(!has(k)||!Object.hasOwn(input.erp,k))continue;
    if(!Array.isArray(input.erp[k]))deny();
    next.erp??={};next.erp[k]=input.erp[k];
  }
  if(has('pos')&&!has('products')&&appended.length){
    // Existing POS validation checks each stock delta against the receipt.
    if(!Array.isArray(input.erp.products)||!next.erp?.products)deny();
    next.erp.products.forEach((p,i)=>p.values[2]=input.erp.products[i]?.values?.[2]);
  }
  if(visible.college){
    if(!input.college)deny();
    next.college??={students:[],days:[],fees:[],exams:[],classes:[]};
    for(const [k,permission] of Object.entries(school)){
      if(!has(permission))continue;
      if(!Array.isArray(input.college[k]))deny();
      next.college[k]=input.college[k];
    }
  }
  // Reject extra fields, modified read-only dependencies and omitted tables.
  const expected=staffView(next,modules);
  if(!modules.includes('billing')&&!modules.includes('reports'))expected.docs=appended;
  if(!same(expected,input))deny();
  return next;
}

export function staffPolicy(body,old,bad){
  const modules=checkModules(body.modules===undefined?old.modules??null:body.modules,bad);
  const readOnly=body.readOnly??(old.readOnly||[]).filter(k=>modules?.includes(k));
  const label=body.label??old.label??'';
  const paused=body.paused??old.paused??false;
  const until=body.until===undefined?old.until??null:body.until;
  if(typeof label!=='string'||label.length>80||typeof paused!=='boolean'||
    (until!==null&&(!Number.isSafeInteger(until)||until<1||until>8640000000000000)))bad(400,'Invalid name or expiry.');
  if(!Array.isArray(readOnly)||new Set(readOnly).size!==readOnly.length||
     readOnly.some(k=>!modules?.includes(k))||
     modules?.some(k=>!readOnly.includes(k)&&catalog.requires[k]?.some(dep=>readOnly.includes(dep))))
    bad(400,'Editing a workflow requires edit access to its dependencies.');
  return {modules,readOnly,label:label.trim(),paused,until};
}
export const unavailable=s=>s.paused||s.until!=null&&s.until<=Date.now();
