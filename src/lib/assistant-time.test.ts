import assert from "node:assert/strict";
import test from "node:test";
import {readAssistantWork} from "./assistant-chat-data";
import {parseWorkQuery} from "./assistant-chat";

test("personal time respects ownership boundary, dates, search, billability and exclusions", async()=>{
  let calls=0;
  const db={rpc:async(name:string)=>{
    assert.equal(name,"platform_personal_time");
    calls++;
    return {data:{entries:[
      {worked_on:"2026-01-01",minutes:10,billable:true,notes:"Design"},
      {worked_on:"2026-01-02",minutes:30,billable:false,notes:"Design review"},
      {worked_on:"2026-01-03",minutes:90,billable:true,notes:"Admin"},
      {worked_on:"2026-02-01",minutes:60,billable:true,notes:"Design"},
    ]}};
  }} as unknown as Parameters<typeof readAssistantWork>[0];
  const q=parseWorkQuery('{"dataset":"unassigned_time","view":"summary","search":"design","end":"2026-01-31"}');
  assert(q);
  assert.deepEqual(await readAssistantWork(db,"ignored",q),{count:2,totals:{minutes:40,billable_minutes:10},excluded:undefined});
  const result=await readAssistantWork(db,"ignored",{...q,exclude:"earliest"});
  assert.deepEqual("totals" in result && result.totals,{minutes:30,billable_minutes:0});
  assert("error" in await readAssistantWork(db,"ignored",{...q,work_role:"unclassified"}));
  assert.equal(calls,2);
});
