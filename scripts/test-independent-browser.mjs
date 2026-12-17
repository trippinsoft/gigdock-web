// Only for a local server on 3117 configured with the isolated development project.
import {createServerClient} from "@supabase/ssr";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {randomUUID} from "node:crypto";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const {GIGDOCK_FIXTURE_ID:id,GIGDOCK_TEST_PASSWORD:password,GIGDOCK_TEST_PUBLISHABLE_KEY:key}=process.env;
assert.match(id,/^[a-f0-9-]{36}$/);
const origin="http://127.0.0.1:3117";
const cookies=new Map();
const db=createServerClient("https://ztktayggiadnnbxbrigw.supabase.co",key,{
 cookies:{getAll:()=>Array.from(cookies.values()),setAll:values=>values.forEach(({name,value})=>cookies.set(name,{name,value}))}
});
const login=await db.auth.signInWithPassword({email:"independent-"+id+"@example.invalid",password});
assert.ifError(login.error);
assert.equal(login.data.user.id,id);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox"]});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(60000);
 await page.context().addCookies([...cookies.values()].map(c=>({...c,url:origin})));
 await page.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
 const visit=async path=>{
  const r=await page.goto(origin+"/workspace/"+path,{waitUntil:"networkidle"});
  assert.equal(r.status(),200);
  assert(page.url().startsWith(origin+"/workspace/"));
 };
 const action=name=>page.getByRole("button",{name,exact:true});
 const unique=randomUUID().slice(0,8);
 const title="UX design "+unique;
 const name="Studio "+unique;
 await visit("clients");
 await page.getByText("Add a client",{exact:true}).click();
 await page.locator('input[name=name]:visible').first().fill(name);
 await action("Save client").click();
 await page.waitForURL("**/clients?client=*");
 const client=new URL(page.url()).searchParams.get("client");
 assert(client);
 await page.getByText("No linked work yet.").waitFor();
 console.log("Independent client saved");
 await visit("freelance?tool=time");
 const manual=page.locator("form").filter({has:action("Log time")});
 await manual.locator("[name=minutes]").fill("37");
 await manual.locator("[name=notes]").fill(title);
 await action("Log time").click();
 await page.getByText("37 min · Nonbillable · "+title,{exact:false}).waitFor();
 const time=await db.rpc("platform_personal_time");
 assert(time.data.entries.some(t=>t.notes===title&&t.minutes===37));
 console.log("Independent time saved");
 await page.setViewportSize({width:1440,height:900});
 await visit("freelance?tool=invoices");
 const draft=page.locator("form").filter({has:action("Create draft")});
 await draft.locator("[name=client_id]").selectOption(client);
 await draft.locator("[name=issuer]").fill("Test freelancer");
 await draft.locator("[name=due_date]").fill("2030-12-31");
 await action("Add line item").click();
 for(const [i,amount] of ["90","30"].entries()){
  await draft.locator("[name=item]").nth(i).fill(title+" "+i);
  await draft.locator("[name=amount]").nth(i).fill(amount);
 }
 await action("Create draft").click();
 await page.waitForURL("**/freelance/*?tool=invoices");
 const work=new URL(page.url()).pathname.split("/").pop();
 const {data,error}=await db.rpc("platform_project_billing",{p_work_id:work});
 assert.ifError(error);
 assert.equal(data.client_id,client);
 assert.equal(data.invoices[0].amount,120);
 assert.equal(data.invoices[0].status,"draft");
 await visit("clients?client="+client);
 await page.getByText(title+" 0",{exact:true}).first().waitFor();
 console.log("Two-line draft and linked client history passed");
}finally{await browser.close();await db.auth.signOut();}
