import test from 'node:test';
import assert from 'node:assert/strict';
import {validCollege,collegeResult} from './college.js';

function sample(){
  const group='BCA 1';
  return {
    students:[{name:'Asha',roll:'ST01',group,fee:10000}],
    days:[{group,date:'2026-12-28',rows:[[0,'Present']]}],
    exams:['Maths','Programming'].map((subject,i)=>({group,title:'Term 1',subject,max:100,pass:40,rows:[[0,40+i]]})),
    fees:[{id:0,date:'2026-12-28',amount:7000,method:'Cash'}],
    classes:[{group,day:1,time:'10:00',teacher:'Amit',subject:'Programming',room:'Lab'}]
  };
}
test('One attendance record per day and class, and no duplicate roll, room or teacher slots',()=>{
  assert.ok(validCollege(sample()));
  for(const key of ['students','days','exams','classes']){
    const c=sample();
    c[key].push(c[key][0]);
    assert.equal(validCollege(c),false,key);
  }
  const c=sample();
  c.days[0].rows.push([0,'Absent']);
  assert.equal(validCollege(c),false);
  c.days[0].rows=[[1,'Present']];
  assert.equal(validCollege(c),false);
});
test('Fee receipts cannot be changed or exceed student charges',()=>{
  const c=sample();
  c.fees[0].amount=6000;
  assert.equal(validCollege(c,sample()),false);
  c.fees[0].amount=7000;
  c.fees.push({...c.fees[0],amount:3000});
  assert.ok(validCollege(c,sample()));
  c.fees[1].amount++;
  assert.equal(validCollege(c,sample()),false);
});
test('Marksheet uses subject pass thresholds and distinguishes missing marks from zero',()=>{
  const c=sample(),result=()=>collegeResult(c.exams,0);
  assert.equal(result().status,'Pass');
  assert.equal(result().percent,'40.50%');
  c.exams[0].rows[0][1]=0;
  assert.equal(result().status,'Fail');
  c.exams[0].rows[0][1]=101;
  assert.equal(validCollege(c),false);
  c.exams[0].rows=[];
  assert.equal(result().status,'Incomplete');
});
