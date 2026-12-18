// Requires Playwright Core and Chromium. Start Next with the local URLs in docs/mvp-implementation-ledger.md.
import { createServer } from "node:http";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const {chromium} = createRequire(import.meta.url)("playwright-core");
const base = "http://127.0.0.1:3105";
const user = {id:"11111111-1111-4111-8111-111111111111",email:"mvp@example.invalid",user_metadata:{},app_metadata:{}};
const client="22222222-2222-4222-8222-222222222222";
const work="33333333-3333-4333-8333-333333333333";
const company={id:client,name:"Example studio",kind:"gig",email:"test@example.invalid"};
const personal={entries:[],timer:null};
let submitted, lastRole;
let pro=true;
const prefs = new Map();
const db = createServer(async (req,res)=>{
  const path = req.url.split("?")[0].split("/").pop();
  let body="";
  for await(const data of req) body+=data;
  const fixture = {
    platform_personal_time:personal,platform_direct_invoice:{work_id:work},platform_capture_time:{entry:"fixture"},
    companies:Number(new URL(req.url,base).searchParams.get("offset")) ? [] : [company],
    platform_client_history:{...company,contacts:[],work:[{id:work,title:"Example engagement",freelance:true,earned:200,received:75,remaining:125,date:"2026-12-01"}]},
    platform_list_freelance:[{work_id:work,title:"Example engagement",client:company.name,accepted_on:"2026-12-01",completed_on:null,scope:"Design",fixed_fee:null,time_entries:[{id:"entry",billable:true,minutes:120,worked_on:"2026-12-01"}],expenses:0,gross_earned:200,total_paid:75,earned_outstanding:125,estimated_profit:200,invoice:null}],
    platform_project_billing:{client_id:client,billing_details:company,client_projects:[],timer:null,hourly_rate:100,unbilled_minutes:0,time_status:{entry:"billed"},expenses:[],receipts:[],contacts:[],invoices:[],has_legacy_invoice:false},
    has_active_entitlement:pro,load_insights_overview:{payments:[
      {title:"Design",pay_date:"2026-01-05",gross:200,net:null},
      {title:"Refund",pay_date:"2026-01-06",gross:-25,net:null}
    ]},
    user, platform_can_access_workspace:true,
    work_roles_catalog:[{role_key:"background_actor",label:"Background Actor"},{role_key:"graphic_designer",label:"Graphic designer"}],
    markets:[{code:"GA",name:"Georgia"}],
    get_user_connection:{enabled:false},
    platform_workspace_preferences:[...prefs.values()],
  };
  if(path==="platform_workspace_preferences" && req.method==="POST"){
    for(const row of [JSON.parse(body)].flat()) prefs.set(row.solution_key,{...prefs.get(row.solution_key),...row});
  }
  if(path==="load_insights_overview") lastRole=JSON.parse(body).p_primary_role_key;
  if(path==="platform_direct_invoice") submitted=JSON.parse(body);
  if(path==="platform_capture_time"){
    const a=JSON.parse(body);
    console.log("Time action",a.p_action);
    if(a.p_action==="start") personal.timer={started_at:new Date().toISOString(),work_id:null};
    if(a.p_action==="stop") {personal.timer=null;fixture.platform_capture_time.work_id=work;}
    if(a.p_action==="save") fixture.platform_capture_time.work_id=work;
  }
  res.setHeader("Content-Type","application/json");
  res.end(JSON.stringify(fixture[path]??[]));
});
await new Promise(resolve=>db.listen(5199,"127.0.0.1",resolve));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || "/usr/bin/chromium",args:["--no-sandbox"]});
try {
  for(const width of [390,1440]){
    const page=await browser.newPage({viewport:{width,height:900}});
    page.setDefaultTimeout(45000);
    page.on("pageerror",e=>console.log("Page exception",page.url(),e.stack));
    await page.route("**/*",r=>r.request().url().startsWith(base+"/") ? r.continue() : r.fulfill({json:{}}));
    await page.route("**/rest/v1/opportunities?**",r=>r.fulfill({json:[]}));
    await page.goto(base+"/signup",{waitUntil:"domcontentloaded"});
    await page.waitForLoadState("networkidle");
    const next=page.getByRole("button",{name:"Continue",exact:true});
    await page.getByLabel(width===390?"Graphic designer":"Background Actor").check();
    await next.click();
    await page.getByLabel("ExtraJobs").first().waitFor();
    assert.equal(await page.getByRole("checkbox").count(),13);
    assert.equal(await page.getByLabel("ExtraJobs").isChecked(),width===1440);
    await next.click();
    await page.locator(width===390?'input[type="email"]':'text=Georgia').first().waitFor();
    console.log("Signup",width);
    const session={access_token:"fixture",refresh_token:"fixture",expires_at:Math.floor(Date.now()/1000)+3600,user};
    await page.context().addCookies([{name:"sb-127-auth-token",value:"base64-"+Buffer.from(JSON.stringify(session)).toString("base64url"),url:base}]);
    await page.goto(base+"/workspace",{waitUntil:"domcontentloaded"});
    const action=name=>page.getByRole("button",{name,exact:true});
    // The fixture's legacy connection stays off throughout this test.
    await action("Activate ExtraJobs").click();
    await action("Hide ExtraJobs").waitFor();
    await action("Hide Mileage Tracker").click();
    await action("Activate Mileage Tracker").waitFor();
    await page.waitForLoadState("networkidle");
    const rail=page.locator("nav:visible").filter({has:page.locator('a[href="/workspace"]')}).first();
    const links=()=>rail.locator("a").evaluateAll(nodes=>nodes.map(a=>[a.getAttribute("href"),a.textContent]));
    if(width===390) await action("Menu").click();
    await rail.locator('a[href="/opportunities"]').waitFor();
    const before=await links();
    assert(before.some(([path])=>path==="/workspace"));
    assert(!before.some(([path])=>path==="/mileage"));
    await rail.getByRole("link",{name:"ExtraJobs",exact:true}).click();
    await page.waitForURL(base+"/opportunities");
    await page.waitForLoadState("networkidle");
    await page.getByPlaceholder("Search opportunities...").first().waitFor({state:"attached"});
    await page.getByRole("button",{name:"Saved",exact:true}).first().waitFor({state:"attached"});
    await page.getByRole("button",{name:"Applied",exact:true}).first().waitFor({state:"attached"});
    assert.equal(await page.locator('a[href="/connections"]').count(),0);
    if(width===390) await action("Menu").click();
    await rail.locator('a[href="/opportunities"]').waitFor();
    assert.deepEqual(await links(),before);
    assert.equal(await rail.locator('a[aria-current="page"]').innerText(),"ExtraJobs");
    await page.goto(base+"/connections",{waitUntil:"networkidle"});
    await page.waitForURL(base+"/workspace/library/extra-jobs");
    await page.getByRole("link",{name:"Open ExtraJobs",exact:true}).waitFor();
    await page.goto(base+"/workspace",{waitUntil:"networkidle"});
    await action("Activate Mileage Tracker").click();
    await action("Hide Mileage Tracker").waitFor();
    await action("Hide ExtraJobs").click();
    await action("Activate ExtraJobs").waitFor();
    await page.goto(base+"/opportunities",{waitUntil:"networkidle"});
    await page.waitForURL(base+"/workspace/library/extra-jobs");
    await action("Activate ExtraJobs").waitFor();
    await page.goto(base+"/workspace",{waitUntil:"networkidle"});
    console.log("ExtraJobs single activation",width);
    await action("Hide Time Tracker").click();
    await action("Activate Time Tracker").waitFor();
    await action("Activate Time Tracker").click();
    await action("Hide Time Tracker").waitFor();
    await action("Move Time Tracker up").click();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll("li h3")).findIndex(el=>el.textContent==="Time Tracker") === 8-(innerWidth===390?1:2));
    await page.waitForLoadState("networkidle");
    assert.equal(prefs.size,13);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log("Tool Library",width);
    for(const [label,path] of Object.entries({"Work Calendar":"/calendar",GigTrack:"/gigs","Financial Insights":"/insights","Payment Monitor":"/payments"})){
      const link=page.getByRole("link",{name:"Open "+label,exact:true});
      assert.equal(await link.getAttribute("href",{timeout:5000}),path);
    }
    await page.getByRole("link",{name:"Open Work Calendar",exact:true}).click();
    await page.waitForURL(base+"/calendar");
    await page.getByLabel("Next month").click();
    await page.waitForURL(/calendar\?month=/);
    const nextMonthUrl=page.url();
    await page.getByLabel("Previous month").click();
    await page.waitForURL(url=>url.href!==nextMonthUrl);
    await page.waitForLoadState("networkidle");
    const day=page.locator("button[aria-label^='20']").nth(10);
    const date=await day.getAttribute("data-date");
    await day.click();
    await page.getByText("Mark unavailable",{exact:true}).waitFor();
    await page.getByText("New gig",{exact:true}).waitFor();
    assert.equal(await page.getByRole("link",{name:"Add expense",exact:true}).getAttribute("href"),"/expenses?month="+date.slice(0,7)+"&date="+date);
    await page.getByRole("link",{name:"Add document",exact:true}).click();
    await page.waitForURL(base+"/documents?add="+date);
    await page.locator("input[type=file]").first().waitFor({state:"attached"});
    console.log("Calendar to document",width);
    const visit=async path=>{
      await page.goto(base+"/workspace/"+path,{waitUntil:"load"});
      console.log(path,width);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    };
    await visit("clients?client="+client);
    assert.match(await page.locator("body").innerText(),/\$125(?:\.00)? outstanding/);
    await page.getByRole("link",{name:"New invoice",exact:true}).click();
    await page.waitForURL("**/freelance?tool=invoices&client="+client);
    assert.equal(await page.getByLabel(/^Bill to/).inputValue(),client);
    await visit("freelance?client="+client);
    assert.equal(await page.locator('select[name="client_id"]').inputValue(),client);
    await visit("freelance/"+work+"?tool=time");
    assert.equal(await action("Start timer").count(),1);
    assert.equal(await action("Log time").count(),1);
    assert.match(await page.locator("body").innerText(),/\bbilled\b/i);
    assert.equal(await action("Save time entry").count(),0);
    await visit("freelance/"+work+"?tool=invoices");
    assert.equal(await page.getByText("Project invoices",{exact:true}).count(),1);
    assert.equal(await action("Start timer").count(),0);
    await visit("freelance?tool=time");
    await page.waitForFunction(()=>document.querySelector("form:has(button[name=action]) input[name=request_key]")?.value?.length===36);
    await action("Start timer").click();
    await page.locator('form:has(input[name=started]) input[name=request_key]:not([value=""])').waitFor({state:"attached"});
    await action("Stop and log").click();
    await page.waitForURL("**/"+work+"?tool=time");
    await visit("freelance?tool=time");
    await page.getByLabel("Description",{exact:true}).first().fill("Design review");
    await action("Manual entry").click();
    assert.equal(await page.getByLabel("Description",{exact:true}).first().inputValue(),"Design review");
    await page.locator('form:has(input[name=minutes]) input[name=request_key]:not([value=""])').first().waitFor({state:"attached"});
    await page.getByLabel("Minutes",{exact:true}).first().fill("42");
    await action("Log time").click();
    await page.waitForURL("**/"+work+"?tool=time");
    await visit("freelance?tool=invoices");
    await page.locator('form:has(button[value="direct_invoice"]) input[name=request_key]:not([value=""])').waitFor({state:"attached"});
    const draft=page.locator("form").filter({has:action("Create draft")});
    await draft.getByLabel("From",{exact:true}).fill("Taylor");
    await draft.getByLabel("Customer name").fill("Studio");
    await draft.getByLabel("Due date").fill("2030-12-01");
    await action("Add line item").click();
    for(let i=0;i<2;i++){
      await draft.getByLabel("Item "+(i+1)).fill(["Design","Review"][i]);
      await draft.locator('[name="amount"]').nth(i).fill(["180","20"][i]);
    }
    await action("Create draft").click();
    await page.waitForURL("**/"+work+"?tool=invoices");
    assert.deepEqual(submitted.p_lines,[{description:"Design",amount:"180"},{description:"Review",amount:"20"}]);
    assert.equal(submitted.p_name,"Studio");
    console.log("Standalone submissions",width);
    const report=base+"/reports/payments?mode=year&p=2026&role=graphic_designer";
    await page.goto(report,{waitUntil:"networkidle"});
    assert.equal(lastRole,"graphic_designer");
    const csv=page.waitForEvent("download");
    await action("Export CSV").click();
    const download=await csv;
    const contents=await (await import("node:fs/promises")).readFile(await download.path(),"utf8");
    for(const token of ["Graphic designer","$175.00","Refund","Not recorded"]) assert(contents.includes(token),token);
    pro=false;
    await page.goto(report,{waitUntil:"networkidle"});
    assert.equal(await action("Export CSV").count(),0);
    assert.equal(await action("Export PDF").count(),0);
    pro=true;
    console.log("Report export and free controls",width);
    await page.close();
  }
} finally {await browser.close();db.close();}
