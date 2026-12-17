// Requires Playwright Core and Chromium. Start Next with the local URLs in docs/mvp-implementation-ledger.md.
import { createServer } from "node:http";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const {chromium} = createRequire(import.meta.url)("playwright-core");
const base = "http://127.0.0.1:3105";
const user = {id:"11111111-1111-4111-8111-111111111111",email:"mvp@example.invalid",user_metadata:{},app_metadata:{}};
const prefs = new Map();
const db = createServer(async (req,res)=>{
  const path = req.url.split("?")[0].split("/").pop();
  let body="";
  for await(const data of req) body+=data;
  const fixture = {
    user, platform_can_access_workspace:true,
    work_roles_catalog:[{role_key:"background_actor",label:"Background Actor"},{role_key:"graphic_designer",label:"Graphic designer"}],
    markets:[{code:"GA",name:"Georgia"}],
    get_user_connection:[{enabled:false}],
    platform_workspace_preferences:[...prefs.values()],
  };
  if(path==="platform_workspace_preferences" && req.method==="POST"){
    for(const row of [JSON.parse(body)].flat()) prefs.set(row.solution_key,{...prefs.get(row.solution_key),...row});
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
    await page.route("**/*",r=>r.request().url().startsWith(base+"/") ? r.continue() : r.fulfill({json:{}}));
    await page.goto(base+"/signup",{waitUntil:"networkidle"});
    const next=page.getByRole("button",{name:"Continue",exact:true});
    await page.getByLabel(width===390?"Graphic designer":"Background Actor").check();
    await next.click();
    assert.equal(await page.getByRole("checkbox").count(),13);
    assert.equal(await page.getByLabel("ExtraJobs").isChecked(),width===1440);
    await next.click();
    await page.locator(width===390?'input[type="email"]':'text=Georgia').first().waitFor();
    console.log("Signup",width);
    const session={access_token:"fixture",refresh_token:"fixture",expires_at:Math.floor(Date.now()/1000)+3600,user};
    await page.context().addCookies([{name:"sb-127-auth-token",value:"base64-"+Buffer.from(JSON.stringify(session)).toString("base64url"),url:base}]);
    await page.goto(base+"/workspace",{waitUntil:"networkidle"});
    const action=name=>page.getByRole("button",{name,exact:true});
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
    await page.close();
  }
} finally {await browser.close();db.close();}
