import test from 'node:test';
import assert from 'node:assert/strict';
import ledger from './ledger.js';
import charts from './dashboard.js';

test('Line-level rounding, discounts, tax and invoice totals',()=>{
  const line=ledger.calculateLine('Desk',1,100000,500,1800);
  assert.deepEqual([line.off,line.levy,line.total],[5000,17100,112100]);
  assert.equal(ledger.calculateLine('Item',3,15,1000,0).off,5);
  assert.equal(ledger.validLines({lines:[line],amount:112100}),true);
  assert.equal(ledger.validLines({lines:[line],amount:112101}),false);
  assert.equal(ledger.validLines({lines:[{...line,levy:0}],amount:112100}),false);
  assert.equal(ledger.validLines({lines:[],amount:1}),false);
});
test('Payment must match document stage and cannot exceed invoice',()=>{
  const paid=(stage,amount)=>ledger.validPayments({stage,amount:500,payments:[{date:'2026-01-02',amount}]});
  assert.equal(paid('Paid',500),true);
  assert.equal(paid('Paid',499),false);
  assert.equal(paid('Bill',499),true);
  assert.equal(paid('Bill',501),false);
  assert.equal(paid('Quotation',100),false);
});
test('Use actual local payment dates, skip quotes and respect period boundaries',()=>{
  const now=new Date(2026,0,2,0,1);
  const docs=[
    {stage:'Bill',created:'2025-12-01',amount:990,payments:[{date:now.toISOString(),amount:550}]},
    {stage:'Bill',created:'2025-12-27',amount:50},
    {stage:'Quotation',created:'2026-01-01',amount:12500},
    {stage:'Bill',created:'2026-01-03',amount:400}
  ];
  for(const period of ['7d','30d','6m']){
    const points=charts.cashSeries(docs,period,now);
    assert.equal(points.at(-1).received,550);
    assert.equal(points.reduce((n,p)=>n+p.billed,0),period==='6m'?1040:50);
  }
});
test('CSV protects spreadsheet formulas and quotes embedded commas and quotes',()=>{
  assert.equal(charts.csvText([['A, "B"', '=1+1','123.40']]),'\uFEFF"A, ""B""","\'=1+1","123.40"');
});
