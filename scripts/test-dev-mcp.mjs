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
const origin="http://127.0.0.1:3117";
const work=await call("create_work",{p_request_key:randomUUID(),p_title:"Fictional API work",p_date:"2026-12-01",p_hourly_rate:25});
await call("set_work_date",{p_request_key:randomUUID(),p_work_id:work.work_id,p_date:"2026-12-01",p_status:"worked",p_hours:8});
const [grant]=await call("grant_solution",{p_name:"Fictional test",p_scopes:["work:read","payments:write","financials:read"]});
const discover=()=>fetch(origin+"/api/platform/v1/mcp",{
 method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+grant.access_token},
 body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/list"})
});
try{
 const listing=await discover();
 assert.equal(listing.status,200);
 const tools=(await listing.json()).result.tools.map(t=>t.name);
 assert(tools.includes("record_payment")&&!tools.includes("create_work"));
 process.env.GIGDOCK_TEST_ORIGIN=origin;
 process.env.GIGDOCK_TEST_TOKEN=grant.access_token;
 process.env.GIGDOCK_TEST_WORK_ID=work.work_id;
 await import("./test-platform-http.mjs");
}finally{
 assert.equal(await call("revoke_solution",{p_grant_id:grant.grant_id}),true);
 await db.auth.signOut();
}
assert.equal((await discover()).status,401);
console.log("MCP discovery, least privilege and revocation passed");
