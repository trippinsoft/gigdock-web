// Local app on port 3123, development Supabase, disposable pilot account only.
import {createServerClient} from "@supabase/ssr";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const {GIGDOCK_FIXTURE_ID:id,GIGDOCK_TEST_PASSWORD:password,GIGDOCK_TEST_PUBLISHABLE_KEY:key}=process.env;
assert.match(id,/^[a-f0-9-]{36}$/);
const origin="http://127.0.0.1:3123";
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
 await page.goto(origin+"/expenses?month=2026-12",{waitUntil:"networkidle"});
 const add=page.locator("form").filter({has:page.getByRole("button",{name:"Add expense"})});
 const category=add.locator('[name=category]');
 assert.equal(await add.locator("datalist option").count(),10);
 await add.locator('[name=date]').fill("2026-12-17");
 await add.locator('[name=quantity]').fill("200");
 await category.fill("Category");
 assert(await category.evaluate(input=>input.checkValidity()));
 await category.fill("Office Supplies");
 await add.getByRole("button",{name:"Add expense"}).click();
 await page.getByText(/Office Supplies · \$200/).waitFor();
 console.log("Created Office Supplies");
 await page.setViewportSize({width:1440,height:900});
 await page.reload({waitUntil:"networkidle"});
 await page.getByText("Edit",{exact:true}).first().click();
 const edit=page.locator("details form").filter({has:page.getByRole("button",{name:"Save changes"})});
 assert.equal(await edit.locator('[name=category]').inputValue(),"Office Supplies");
 await edit.locator('[name=category]').fill("Parking & Tolls");
 await edit.getByRole("button",{name:"Save changes"}).click();
 await page.getByText(/Parking & Tolls · \$200/).waitFor();
 const result=await db.from("work_expenses").select("category_key,amount").eq("user_id",id).single();
 assert.ifError(result.error);
 assert.deepEqual(result.data,{category_key:"parking_tolls",amount:200});
 console.log("One expense, native category key, amount unchanged");
} finally {await browser.close();await db.auth.signOut();}
