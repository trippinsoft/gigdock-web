// Local app on port 3117, development Supabase, disposable pilot account only.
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
 const page=await browser.newPage({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
 page.setDefaultTimeout(60000);
 await page.context().addCookies([...cookies.values()].map(c=>({...c,url:origin})));
 await page.route("**/*",route=>["https://ztktayggiadnnbxbrigw.supabase.co",origin].includes(new URL(route.request().url()).origin)?route.continue():route.fulfill({status:204}));
 // Dedicated disposable development user with one market and no work roles.
 const read=async()=>{
   const result=await db.from("profiles").select("work_roles,work_roles_other,work_markets").eq("user_id",id).single();
   assert.ifError(result.error);
   return result.data;
 };
 const before=await read();
 assert(before.work_markets.length && !before.work_roles?.length);
 const visit=path=>page.goto(origin+path,{waitUntil:"networkidle"});
 const button=name=>page.getByRole("button",{name,exact:true});
 await visit("/today");
 const prompt=page.getByRole("link",{name:"Choose work roles"});
 await prompt.click();
 await page.waitForURL(origin+"/profile#work-roles");
 await button("Background Actor").waitFor();
 assert(await page.locator("#work-roles").evaluate(el=>el.getBoundingClientRect().top < innerHeight));
 console.log("Today opened role picker");
 assert(await button("Save work roles").isDisabled());
 for(const role of ["Background Actor","Graphic designer","Other"]) await button(role).click();
 await page.locator("#work-roles input").fill("Set Decorator");
 const save=async()=>{
   await button("Save work roles").click();
   await page.getByText("Work roles saved.",{exact:true}).waitFor();
 };
 await save();
 await page.reload({waitUntil:"networkidle"});
 for(const role of ["Background Actor","Graphic designer","Other"])
   assert.equal(await button(role).getAttribute("aria-pressed"),"true");
 assert.equal(await page.locator("#work-roles input").inputValue(),"Set Decorator");
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log("Mobile reload retained all roles");
 await page.setViewportSize({width:1440,height:900});
 await button("Other").click();
 await save();
 const after=await read();
 assert.equal(after.work_roles_other,null);
 assert.deepEqual(after.work_roles.sort(),["background_actor","graphic_designer"]);
 assert.deepEqual(after.work_markets,before.work_markets);
 await visit("/today");
 await page.getByText("Customize Today",{exact:true}).first().waitFor();
 assert.equal(await prompt.count(),0);
 console.log("Desktop edit preserved markets and cleared Today prompt");
}finally{await browser.close();await db.auth.signOut();}
