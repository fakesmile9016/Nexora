// This dataset lives only in the demo tab; it has no server credentials or storage.
function sampleWorkspace(){
  const days=n=>{const d=new Date();d.setDate(d.getDate()+n);return dayKey(d)};
  const profile={name:'Iris Office Studio',address:'24 Orchard Lane, Indiranagar\nBengaluru, Karnataka 560038',email:'studio@example.invalid',terms:'Please mention the invoice number when making a payment.'};
  const customers=['Aster Labs','Meera Kapoor','Pine & Clay','Northstar Media','Riverbend Café','Canopy Labs','Paper Moon','Studio Luma'].map((name,i)=>({name,follow:days(i-1)}));
  const leads=[
    [0,'Studio furniture',84500,'New'],[2,'Custom display units',36000,'New'],[3,'Office lighting',21500,'New'],
    [1,'Home office setup',52400,'Contacted'],[4,'Café seating',73000,'Contacted'],
    [6,'Store shelving',48600,'Proposal'],[5,'Conference room',128000,'Proposal'],
    [7,'Design consultation',22000,'Won'],[2,'Reception desk',32000,'Won'],[5,'Lobby renovation',38000,'Lost']
  ].map(([c,title,value,stage])=>({values:[String(c),title,value*100],stage}));
  leads.find(d=>d.stage==='Lost').lossReason='Budget issue';
  const products=[['Oak desk',3200000,12],['Task chair',950000,24],['Arc lamp',430000,8]].map(values=>({values,stage:''}));
  products.forEach((product,i)=>product.barcode=['8901234567890','100002','100003'][i]);
  products.push(
    {values:['Studio monitor',1580000,6],barcode:'100004',stage:''},
    {values:['Desk plant',65000,15],barcode:'100005',stage:''},
    {values:['Storage box',48000,30],barcode:'100006',stage:''}
  );
  const docs=['Paid','Bill','Quotation'].map((stage,i)=>{
    const lines=products.slice(i===1?0:i,i===1?3:i+1).map(p=>calculateLine(p.values[0],i+1,p.values[1],500,1800));
    const amount=lines.reduce((n,l)=>n+l.total,0);
    return {stage,lines,amount,client:i,item:lines.map(l=>l.description).join(', '),created:days(-5+i),due:days(i+3),
      payments:i===2?[]:[{amount:i===0?amount:5000000,date:days(-2)}]};
  });
  for(const [client,qty,daysAgo,paid] of [[3,1,3,true],[4,3,2,false],[5,2,1,true],[7,1,0,false]]){
    const [name,rate]=products[client%3].values;
    const line=calculateLine(name,qty,rate,0,0);
    docs.push({client,item:name,lines:[line],amount:line.total,created:days(-daysAgo),due:days(1-daysAgo),
      stage:paid?'Paid':'Bill',payments:paid?[{date:days(-daysAgo),amount:line.total,method:'UPI'}]:[]});
  }
  const college={
    students:['Aarohi Shah','Kabir Rao','Naina Das','Dev Patel'].map((name,id)=>({name,roll:'CS-10'+(id+1),group:'BCA · Semester 1',fee:3500000})),
    days:[{group:'BCA · Semester 1',date:days(0),rows:[[0,'Present'],[1,'Absent'],[2,'Present'],[3,'Present']]}],
    exams:['Mathematics','Programming'].map((subject,i)=>({group:'BCA · Semester 1',title:'Midterm',subject,max:100,pass:40,rows:[[0,82+i],[1,69+i],[2,93-i],[3,39+i]]})),
    fees:[{id:0,amount:2000000,date:days(-2),method:'UPI'}],
    classes:[{group:'BCA · Semester 1',day:1,time:'09:00',subject:'Programming',teacher:'Aarav Shah',room:'Lab 1'}]
  };
  const row=(values,stage='')=>[{values,stage}];
  return {profile,customers,docs,college,erp:{leads,products,
    orders:row(['3','0',1],'Bill #4'),
    purchases:row(['0','2',10,250000],'Ordered'),
    leave:row(['0',days(3),days(4),'Personal leave'],'Requested'),
    expenses:row(['Design software','Subscriptions',185000,days(-2)],'Submitted'),
    tickets:row(['2','Desk assembly instructions','High'],'Open'),
    payroll:row(['0',days(0).slice(0,7),4200000,200000],'Draft'),
    production:row(['5',2,'0',1],'Planned'),
    journals:row([days(-1),'Studio insurance','Insurance','Bank',560000]),
    subscriptions:row(['3','Maintenance plan',75000,days(14)],'Active'),
    timesheets:row(['0','0',days(-1),120,'Room measurements'],'Submitted'),
    recruitment:row(['Diya Patel','Design associate',days(2)],'Interview'),
    maintenance:row(['Label printer','Paper feed','0',days(4)],'Requested'),
    quality:row(['1','CH-008','Check wheel alignment','0'],'Pending'),
    appointments:row(['1','0',days(0),'15:30','Design review'],'Booked'),
    fieldservice:row(['4','0',days(2),'Koramangala, Bengaluru','Set up café seating'],'Scheduled'),
    fleet:row(['Studio van 01','Delivery van','0',days(10)],'Active'),
    knowledge:row(['Returns checklist','Operations','Check the invoice and inspect the item before accepting a return.']),
    events:row(['Studio open house',days(7),'Indiranagar showroom',40],'Open'),
    registrations:row(['0','0'],'Registered'),
    rentals:row(['6','3',2,days(2),days(6)],'Booked'),
    vendors:[{values:['Willow Supply',''],stage:''}],employees:[{values:['Aarav Shah','Sales'],stage:''}],
    projects:[{values:['Studio redesign','0',days(6)],stage:'Active'}],
    tasks:[{values:['0','Confirm floor plan','0',days(1)],stage:'Open'}]}};
}
