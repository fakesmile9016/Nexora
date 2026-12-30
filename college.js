// Student numbers are stable array positions, never display-order indexes.
function blankCollege(){return {students:[],days:[],exams:[],fees:[],classes:[]}}
function validCollege(c,old){
  if(c===undefined)return old===undefined;
  if(!c||!Object.keys(blankCollege()).every(k=>Array.isArray(c[k])))return false;
  const text=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=200;
  const date=s=>text(s)&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s);
  const amount=n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999;
  const unique=rows=>new Set(rows).size===rows.length;
  if(c.students.some(s=>!text(s?.name)||!text(s.roll)||!text(s.group)||!amount(s.fee)))return false;
  if(!unique(c.students.map(s=>s.roll.toLowerCase())))return false;
  if(old&&(old.students.some((s,i)=>c.students[i]?.roll!==s.roll||c.students[i].group!==s.group)||
    old.fees.some((f,i)=>JSON.stringify(f)!==JSON.stringify(c.fees[i]))))return false;
  const remaining=c.students.map(s=>s.fee);
  for(const f of c.fees){
    if(!Number.isInteger(f?.id)||!c.students[f.id]||!date(f.date)||!text(f.method)||!amount(f.amount)||!f.amount||(remaining[f.id]-=f.amount)<0)return false;
  }
  const groups=new Set(c.students.map(s=>s.group));
  const validRows=(r,check)=>groups.has(r?.group)&&Array.isArray(r.rows)&&r.rows.length>0&&
    r.rows.every(pair=>Array.isArray(pair)&&Number.isInteger(pair[0])&&c.students[pair[0]]?.group===r.group&&check(pair[1]))&&unique(r.rows.map(p=>p[0]));
  if(c.days.some(d=>!date(d?.date)||!validRows(d,v=>['Present','Absent','Leave'].includes(v))))return false;
  if(c.exams.some(e=>!text(e?.title)||!text(e.subject)||!Number.isInteger(e.max)||e.max<1||e.max>10000||
    !Number.isInteger(e.pass)||e.pass<0||e.pass>e.max||!validRows(e,v=>Number.isInteger(v)&&v>=0&&v<=e.max)))return false;
  if(c.classes.some(t=>!groups.has(t?.group)||!text(t.subject)||!text(t.teacher)||!text(t.room)||
    !Number.isInteger(t.day)||t.day<0||t.day>6||!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time)))return false;
  return unique(c.days.map(d=>JSON.stringify([d.group,d.date])))&&
    unique(c.exams.map(e=>JSON.stringify([e.group,e.title,e.subject.toLowerCase()])))&&
    ['room','teacher','group'].every(k=>unique(c.classes.map(t=>JSON.stringify([t[k].toLowerCase(),t.day,t.time]))));
}
function collegeResult(exams,id){
  const rows=exams.map(e=>[e,e.rows.find(p=>p[0]===id)?.[1]]);
  let marks=0,max=0,failed=false,incomplete=false;
  for(const [e,score] of rows){
    if(score===undefined)incomplete=true;
    else if(score<e.pass)failed=true;
    marks+=score||0;max+=e.max;
  }
  return {rows,total:incomplete?'—':marks+' / '+max,percent:incomplete||!max?'—':(marks*100/max).toFixed(2)+'%',
    status:incomplete||!max?'Incomplete':failed?'Fail':'Pass'};
}
if(typeof module!=='undefined')module.exports={validCollege,collegeResult};

const campus={group:'',exam:'',date:'',month:''};
function collegePrint(title,details,headers,rows,summary){
  const preview=node('div');preview.id='preview';
  const paper=node('article');paper.id='receipt';paper.className='academic';
  const tools=node('div',undefined,'paper-tools');
  const focus=document.activeElement;
  function close(){preview.remove();document.body.classList.remove('preview-open');document.removeEventListener('keydown',escape);focus?.focus()}
  function escape(e){if(e.key==='Escape')close()}
  tools.append(button('← Back',close,'secondary'),button('Print / Save PDF',()=>window.print()));
  const grid=table(headers);rows.forEach(r=>grid.add(...r));
  paper.append(node('h1',profile().name),node('h2',title),node('p',details),grid.wrap,node('h3',summary),node('p','Authorised signature','signature'),nexoraCredit());
  preview.append(tools,paper);document.body.append(preview);document.body.classList.add('preview-open');
  document.addEventListener('keydown',escape);tools.lastChild.focus();
}
function renderCollege(panel){
  const sections=[['students','Students'],['attendance','Attendance'],['results','Results'],['fees','Fees'],['schedule','Timetable'],['salary','Staff & Payroll']];
  tabs(sections.filter(([k])=>permitted(k==='salary'?'payroll':k)));
  const c=data.college||blankCollege(),today=dayKey(),write=canWrite();
  const groups=[...new Set(c.students.map(s=>s.group))].sort();
  if(!groups.includes(campus.group))campus.group=groups[0]||'';
  const group=campus.group;
  const list=c.students.map((s,id)=>({...s,id})).filter(s=>s.group===group);
  const payments=id=>c.fees.filter(f=>f.id===id);
  const paid=id=>payments(id).reduce((n,f)=>n+f.amount,0);
  const due=s=>s.fee-paid(s.id);
  const days=c.days.filter(d=>d.group===group);
  const staff=records(data,'employees'),payroll=records(data,'payroll');
  const weekday=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  function update(change){
    const next=structuredClone(data);next.college??=blankCollege();change(next.college);
    if(!validCollege(next.college,data.college))return alert('Check for duplicate roll numbers, conflicting classes, invalid marks or excess fees.');
    return save(next);
  }
  function choose(parent,title,options,value){
    const input=field(parent,title,'choice','select');
    options.forEach(o=>input.add(new Option(o,o)));input.value=value;return input;
  }
  function number(parent,title,key,value,min=0,max=9999999,step='0.01'){
    const input=field(parent,title,key,'number',value);Object.assign(input,{min,max,step});return input;
  }
  function stats(...pairs){for(const pair of pairs)el('summary').append(metric(...pair))}
  const box=node('section',undefined,'campus'),bar=node('div',undefined,'campus-tools');
  panel.append(box);box.append(bar);
  const push=(label,fn)=>bar.append(button(label,fn,'secondary'));
  const exportRows=rows=>push('Export CSV',()=>downloadCsv('College-'+view,rows));
  if(view!=='salary'&&groups.length)choose(bar,'Course / batch',groups,group).onchange=e=>{campus.group=e.target.value;render()};
  function studentForm(s){
    const form=modal(s?'Edit student':'New admission');
    const name=field(form,'Student name','name','text',s?.name);
    const roll=field(form,'Unique roll number','roll','text',s?.roll);
    const batch=field(form,'Course / batch','group','text',group);
    batch.placeholder='BCA · 2026 · A';roll.readOnly=batch.readOnly=!!s;
    const fee=number(form,'Total fee (₹)','fee',(s?.fee||0)/100,s?paid(s.id)/100:0);
    submit(form,'Save student',()=>{
      const record={name:name.value.trim(),roll:roll.value.trim(),group:batch.value.trim(),fee:Math.round(fee.valueAsNumber*100)};
      if(!record.name||!record.roll||!record.group)return alert('Fill all student details.');
      if(c.students.some((p,i)=>i!==s?.id&&p.roll.toLowerCase()===record.roll.toLowerCase()))return alert('Roll number already registered.');
      campus.group=record.group;
      return update(next=>next.students[s?.id??next.students.length]=record);
    });
  }
  if(view!=='salary'&&editable('students'))action('+ Admit student',()=>studentForm());
  if(view==='salary'){
    if(editable('employees'))action('+ Add staff',()=>addRecord('employees'));
    const month=campus.month||today.slice(0,7);
    field(bar,'Salary month','month','month',month).onchange=e=>{campus.month=e.target.value;render()};
    push('Payroll register',()=>location.hash='payroll');
    if(permitted('leave'))push('Staff leave',()=>location.hash='leave');
    const entries=payroll.filter(p=>p.values[1]===month);
    const net=p=>p.values[2]-p.values[3];
    stats(['Staff',staff.length],['Drafts',entries.filter(p=>p.stage==='Draft').length],['Net salary',money(entries.reduce((n,p)=>n+net(p),0))],['Paid',money(entries.filter(p=>p.stage==='Paid').reduce((n,p)=>n+net(p),0))]);
    if(!staff.length){box.append(empty('Add teaching and non-teaching staff to prepare monthly salaries.'));return}
    const form=node('form'),grid=table(['Employee','Gross (₹)','Deductions (₹)','Net','Status','Payslip']);
    box.append(node('p','Enter gross pay for each employee to include. Blank rows are skipped. Mark drafts paid in Payroll only after transferring funds.','muted'),form);
    form.append(grid.wrap);
    const drafts=[];
    staff.forEach(({values:[name,dept]},id)=>{
      const p=entries.find(p=>Number(p.values[0])===id);
      if(p){
        const v=p.values;
        grid.add(name,money(v[2]),money(v[3]),money(net(p)),p.stage,button('View PDF',()=>collegePrint('Salary slip · '+month,name+' · '+dept,['Earnings','Gross pay','Deductions'],[['Salary',money(v[2]),money(v[3])]],p.stage+' · Net salary '+money(net(p))),'secondary'));
      }else if(write){
        const inputs=['Gross','Deductions'].map((label,i)=>{
          const input=node('input');Object.assign(input,{type:'number',min:i?0:0.01,max:9999999,step:0.01,placeholder:i?'0':'Amount'});
          input.setAttribute('aria-label',label+' · '+name);return input;
        });
        const amount=node('b','—');
        const values=()=>inputs.map(i=>Math.round(Number(i.value)*100));
        inputs.forEach(i=>i.oninput=()=>{const [g,d]=values();amount.textContent=money(g-d)});
        drafts.push({id,values});grid.add(name,...inputs,amount,'Not prepared','—');
      }else grid.add(name,'—','—','—','Not prepared','—');
    });
    if(drafts.length)submit(form,'Prepare salary drafts',()=>{
      const next=structuredClone(data);next.erp.payroll??=[];
      for(const {id,values} of drafts){
        const [g,d]=values();if(d>g)return alert('Deductions cannot exceed gross salary.');
        if(g)next.erp.payroll.push({values:[String(id),month,g,d],stage:'Draft'});
      }
      if(next.erp.payroll.length===payroll.length)return alert('Enter a gross salary first.');
      return save(next);
    });
    return;
  }
  const todayRows=days.find(d=>d.date===today)?.rows||[];
  stats(['Students',list.length]);
  if(permitted('attendance'))stats(['Present today',todayRows.filter(p=>p[1]==='Present').length+' / '+list.length]);
  if(permitted('fees'))stats(['Fees collected',money(list.reduce((n,s)=>n+paid(s.id),0))],['Outstanding',money(list.reduce((n,s)=>n+due(s),0))]);
  if(!list.length){box.append(empty('Start with a student admission. Enter a course and batch to create the first class.'));return}
  if(view==='students'){
    const search=field(bar,'Find student','find','search','',false);
    search.placeholder='Name or roll number';
    const headers=['Roll','Student','Present / marked days','Attendance','Fees due'];
    const grid=table([...headers,'']);
    const csv=[headers];
    for(const s of list){
      const marked=days.flatMap(d=>d.rows.filter(p=>p[0]===s.id)),present=marked.filter(p=>p[1]==='Present').length;
      const ratio=marked.length?(present*100/marked.length).toFixed(1)+'%':'—';
      const row=[s.roll,s.name,permitted('attendance')?present+' / '+marked.length:'—',ratio,permitted('fees')?money(due(s)):'—'];
      csv.push(row);
      grid.add(...row,write?button('Edit',()=>studentForm(s),'secondary'):'—');
    }
    search.oninput=()=>Array.from(grid.wrap.querySelectorAll('tbody tr')).forEach((r,i)=>r.hidden=!csv[i+1].slice(0,2).join(' ').toLowerCase().includes(search.value.trim().toLowerCase()));
    exportRows(csv);box.append(grid.wrap);
    box.append(node('small','Attendance counts present days divided by marked days, including leave.'));
  }
  if(view==='attendance'){
    const date=campus.date||today;
    const input=field(bar,'Attendance date','date','date',date);input.max=today;
    input.onchange=()=>{campus.date=input.value&&input.value<=today?input.value:today;render()};
    const existing=days.find(d=>d.date===date);
    const grid=table(['Roll','Student','Status']),controls=[];
    const form=node('form');form.append(grid.wrap);box.append(form);
    for(const s of list){
      const control=node('select');control.setAttribute('aria-label','Attendance · '+s.name);
      for(const v of ['','Present','Absent','Leave'])control.add(new Option(v||'Not marked',v));
      control.value=existing?.rows.find(p=>p[0]===s.id)?.[1]||'';
      control.disabled=!write;control.required=true;controls.push(control);grid.add(s.roll,s.name,control);
    }
    push('Export CSV',()=>downloadCsv('Attendance',[['Date','Roll','Name','Attendance'],...list.map((s,i)=>[date,s.roll,s.name,controls[i].value])]));
    if(write){
      push('All present',()=>controls.forEach(i=>i.value='Present'));
      submit(form,'Save attendance',()=>update(n=>{
        n.days=n.days.filter(d=>d.date!==date||d.group!==group);
        n.days.push({date,group,rows:list.map((s,i)=>[s.id,controls[i].value])});
      }));
    }
  }
  if(view==='results'){
    const titles=[...new Set(c.exams.filter(e=>e.group===group).map(e=>e.title))];
    const title=titles.includes(campus.exam)?campus.exam:titles[0];
    const exams=c.exams.filter(e=>e.group===group&&e.title===title);
    function marks(old){
      const form=modal(old?'Edit marks':'Add subject marks');
      const exam=field(form,'Exam / semester','exam','text',old?.title||title||'');
      const subject=field(form,'Subject','subject','text',old?.subject);
      const max=number(form,'Maximum marks','maximum',old?.max??100,1,10000,1);
      const pass=number(form,'Minimum passing marks','pass',old?.pass??40,0,10000,1);
      const scores=list.map(s=>number(form,s.roll+' · '+s.name,'marks',old?.rows.find(p=>p[0]===s.id)?.[1]??'',0,10000,1));
      submit(form,'Save marks',()=>{
        const record={group,title:exam.value.trim(),subject:subject.value.trim(),max:max.valueAsNumber,pass:pass.valueAsNumber,rows:list.map((s,i)=>[s.id,scores[i].valueAsNumber])};
        if(record.pass>record.max||record.rows.some(p=>p[1]>record.max))return alert('Marks cannot exceed the maximum.');
        campus.exam=record.title;
        return update(n=>n.exams[old?c.exams.indexOf(old):n.exams.length]=record);
      });
    }
    if(write)push('+ Add subject marks',()=>marks());
    if(!title){box.append(empty('Enter marks for each subject under the same exam name to generate marksheets.'));return}
    choose(bar,'Exam',titles,title).onchange=e=>{campus.exam=e.target.value;render()};
    if(write)for(const e of exams)push('Edit '+e.subject,()=>marks(e));
    const headers=['Roll','Student',...exams.map(e=>e.subject+' / '+e.max),'Total','Percentage','Result'];
    const grid=table([...headers,'Marksheet']),csv=[headers];
    for(const s of list){
      const r=collegeResult(exams,s.id);
      const row=[s.roll,s.name,...r.rows.map(p=>p[1]??'—'),r.total,r.percent,r.status];
      csv.push(row);
      grid.add(...row,button('View PDF',()=>collegePrint('Marksheet · '+title,s.name+' · '+s.roll+' · '+group,
        ['Subject','Maximum','Pass mark','Score'],r.rows.map(([e,m])=>[e.subject,e.max,e.pass,m??'—']),r.total+' · '+r.percent+' · '+r.status),'secondary'));
    }
    exportRows(csv);box.append(grid.wrap,node('small','Pass requires the minimum marks in every listed subject. Missing scores are incomplete.'));
  }
  if(view==='fees'){
    const headers=['Roll','Student','Total fee','Received','Due'],grid=table([...headers,'Payments']),csv=[headers];
    for(const s of list){
      const row=[s.roll,s.name,money(s.fee),money(paid(s.id)),money(due(s))];csv.push(row);
      const links=node('div',undefined,'inline');
      if(write&&due(s)>0)links.append(button('Record fee',()=>{
        const form=modal('Fee · '+s.name);
        const amount=number(form,'Amount received (₹)','amount',due(s)/100,0.01,due(s)/100);
        const method=choose(form,'Method',ledger.methods,'Cash');
        const date=field(form,'Payment date','date','date',today);date.max=today;
        form.append(node('small','Only record money already received. This does not initiate a transfer.'));
        submit(form,'Confirm receipt',()=>update(n=>n.fees.push({id:s.id,amount:Math.round(amount.valueAsNumber*100),date:date.value,method:method.value})));
      }));
      payments(s.id).forEach(f=>{
        const ref='F-'+String(c.fees.indexOf(f)+1).padStart(4,'0');
        links.append(button(ref,()=>collegePrint('Fee receipt · '+ref,s.name+' · '+s.roll+' · '+group,
          ['Payment date','Method','Received'],[[f.date,f.method,money(f.amount)]],'Received: '+money(f.amount)),'secondary'));
      });
      grid.add(...row,links);
    }
    exportRows(csv);box.append(grid.wrap);
  }
  if(view==='schedule'){
    if(write)push('+ Add class',()=>{
      const form=modal('Weekly class · '+group);
      const day=choose(form,'Day',weekday,'Monday'),time=field(form,'Start time','time','time','09:00');
      const subject=field(form,'Subject','subject'),teacher=field(form,'Teacher','teacher'),room=field(form,'Room','room');
      submit(form,'Save class',()=>update(n=>n.classes.push({group,day:day.selectedIndex,time:time.value,subject:subject.value.trim(),teacher:teacher.value.trim(),room:room.value.trim()})));
    });
    const rows=c.classes.filter(t=>t.group===group).sort((a,b)=>a.day-b.day||a.time.localeCompare(b.time));
    const grid=table(['Day','Start','Subject','Teacher','Room','']);
    for(const t of rows)grid.add(weekday[t.day],t.time,t.subject,t.teacher,t.room,write?button('Remove',()=>{
      if(confirm('Remove this weekly class?'))update(n=>n.classes.splice(c.classes.indexOf(t),1));
    },'secondary'):'—');
    box.append(rows.length?grid.wrap:empty('Add weekly classes for this batch.'));
  }
}
