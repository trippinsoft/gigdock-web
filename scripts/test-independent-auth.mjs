// Isolated synthetic pilot only. No emails, payment collection or real users.
import {createClient} from "@supabase/supabase-js";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
const {GIGDOCK_FIXTURE_ID:id,GIGDOCK_TEST_PASSWORD:password,GIGDOCK_TEST_PUBLISHABLE_KEY:key}=process.env;
assert.match(id,/^[a-f0-9-]{36}$/);
const db=createClient("https://ztktayggiadnnbxbrigw.supabase.co",key,{auth:{persistSession:false,autoRefreshToken:false}});
const login=await db.auth.signInWithPassword({email:"independent-"+id+"@example.invalid",password});
assert.ifError(login.error);
assert.equal(login.data.user.id,id);
async function call(name,args={}){
 const {data,error}=await db.rpc("platform_"+name,args);
 if(error)throw new Error(name+" "+error.code+" "+error.message);
 return data;
}
const date="2026-01-05";
const save={p_action:"save",p_minutes:15,p_day:date,p_key:randomUUID(),p_billable:true};
const [entry,retry]=await Promise.all([call("personal_time_action",save),call("personal_time_action",save)]);
assert.equal(entry.entry,retry.entry);
assert.equal((await call("personal_time")).entries.filter(t=>t.id===entry.entry).length,1);
console.log("Concurrent time entry passed");
await call("personal_time_action",{p_action:"start",p_day:date,p_key:randomUUID()});
const {timer}=await call("personal_time");
await call("personal_time_action",{p_action:"stop",p_key:randomUUID(),p_started:timer.started_at});
assert.equal((await call("personal_time")).timer,null);
console.log("Timer start/stop passed");
const {client_id}=await call("create_client",{p_name:"Fictional Studio",p_request_key:randomUUID()});
assert.equal((await call("client_history",{p_client_id:client_id})).work.length,0);
const draft={p_date:date,p_due:"2026-02-01",p_client:client_id,p_issuer:"Fixture",p_key:randomUUID(),
 p_lines:[{description:"Service",amount:"175.00"},{description:"Review",amount:"25.00"}]};
const [a,b]=await Promise.all([call("direct_invoice",draft),call("direct_invoice",draft)]);
assert.equal(a.invoice_id,b.invoice_id);
const bill=await call("project_billing",{p_work_id:a.work_id});
assert.equal(bill.invoices.length,1);
assert.equal(bill.invoices[0].amount,200);
assert.equal(bill.invoices[0].status,"draft");
const {work}=await call("client_history",{p_client_id:client_id});
assert.equal(work.length,1);
assert.equal(work[0].received,0);
assert.equal(work[0].earned,0);
console.log("Client, concurrent invoice and financial isolation passed");
await db.auth.signOut();
