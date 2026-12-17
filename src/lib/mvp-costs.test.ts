import { test } from "node:test";
import assert from "node:assert/strict";
import { allRows, summarizeCosts } from "./report-costs";
import { buildReport } from "./reportDefs";

const expense = {amount:12.34,expense_date:"2026-01-01",category_key:"supplies",merchant:null,receipt_document_id:"doc"};
const trip = {trip_date:"2026-01-01",miles:10,purpose:"Visit"};
const rate = {effective_from:"2026-01-01",effective_to:"2026-07-01",rate_per_mile:0.7};
test("tax checklist, report and export rows use the same expense and mileage data",()=>{
  const costs = summarizeCosts([expense,{...expense,amount:0.1,receipt_document_id:null}],[trip],[rate]);
  const report = buildReport("expenses",null,[],0,costs);
  assert.deepEqual(report.summary.map(v=>v.value),["$12.44","10 mi","$7.00"]);
  assert.equal(report.rows.length,3);
  const tax = buildReport("taxReady",null,[],0,costs);
  assert.deepEqual(tax.rows.find(r=>r[0]==="Expenses"),["Expenses","Recorded","$12.44 · 1 of 2 receipts linked"]);
  assert.match(String(tax.rows.find(r=>r[0]==="Mileage")?.[2]),/\$7.00/);
});
test("half-open rate changes, per-trip rounding and missing coverage",()=>{
  const july = {...trip,trip_date:rate.effective_to};
  assert.equal(summarizeCosts([], [trip,july],[rate]).potential,"Unknown (missing rate)");
  assert.equal(summarizeCosts([], [trip,july],[rate,{...rate,effective_from:july.trip_date,effective_to:"2027-01-01",rate_per_mile:0.75}]).potential,"$14.50");
  assert.equal(summarizeCosts([], [{...trip,miles:0.11},{...trip,miles:0.11}],[rate]).potential,"$0.16");
  assert.equal(buildReport("expenses",null,[],0,null).summary[0].value,"Unavailable");
});
test("fetch beyond 500 even with server caps and reject partial errors",async()=>{
  const data = Array.from({length:1101},(_,i)=>i);
  assert.deepEqual(await allRows(async (a,b)=>({data:data.slice(a,Math.min(b+1,a+200)),error:null})),data);
  await assert.rejects(allRows(async a=>({data:[1],error:a ? Error("denied"):null})),/denied/);
});
