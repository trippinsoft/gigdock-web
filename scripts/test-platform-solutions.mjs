import assert from "node:assert/strict";
import { createServerClient } from "@supabase/ssr";

const {
  GIGDOCK_TEST_PUBLISHABLE_KEY: key, GIGDOCK_TEST_PASSWORD: password,
  GIGDOCK_TEST_WORK_ID: gigId, GIGDOCK_TEST_ORIGIN: origin,
  GIGDOCK_TEST_EMAIL: email = "platform-http-smoke@example.invalid",
  GIGDOCK_TEST_USER_ID: userId = "9a293851-27a3-4ada-86e2-86aba53bd7a1",
} = process.env;
assert.ok(key && password && gigId && origin, "Provide the existing fictional development fixture.");
assert.equal(new URL(origin).hostname, "127.0.0.1");
assert.ok(email.endsWith("@example.invalid"), "Use a fictional development account.");

const cookies = new Map();
const supabase = createServerClient("https://ztktayggiadnnbxbrigw.supabase.co", key, {
  cookies: {
    getAll: () => [...cookies].map(([name, value]) => ({ name, value })),
    setAll: (entries) => entries.forEach(({ name, value }) => cookies.set(name, value)),
  },
});
const { data, error } = await supabase.auth.signInWithPassword({
  email, password,
});
assert.ifError(error);
assert.equal(data.user.id, userId);
const cookie = [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");

async function page(path, expected) {
  const response = await fetch(new URL(path, origin), { headers: { cookie }, redirect: "manual" });
  assert.equal(response.status, 200, path);
  const html = await response.text();
  for (const match of expected) assert.ok(html.includes(match), `${path} missing ${match}`);
}

await page("/workspace", ["Financial Insights", "Payment Monitor", "Work Calendar", "Gig Tracker", "HTTP smoke fixture"]);
await page(`/gigs/${gigId}`, ["Platform HTTP Fixture"]);
await page("/calendar?month=2026-12", ["Platform HTTP Fixture"]);
await page("/insights?mode=year&p=2026", ["$200", "$75", "$125"]);
await page(`/payments/${gigId}`, ["$125"]);

const photographer = "http://127.0.0.1:4317";
const assignment = `/assignments/${gigId}`;
const list = await fetch(photographer);
assert.equal(list.status, 200);
assert.match(await list.text(), /Platform HTTP Fixture/);
const detail = await (await fetch(photographer + assignment)).text();
assert.match(detail, /\$125\.00/);
const requestKey = detail.match(/name="request_key" value="([^"]+)"/)?.[1];
assert.ok(requestKey);
const form = new URLSearchParams({ request_key: requestKey, pay_date: "2026-12-03", gross_pay: "25" });
const receipt = await fetch(photographer + assignment, {
  method: "POST", redirect: "manual", headers: { origin: photographer }, body: form,
});
assert.equal(receipt.status, 303, await receipt.clone().text());
const confirmation = await fetch(new URL(receipt.headers.get("location"), photographer));
assert.match(await confirmation.text(), /\$100\.00/);
await page("/insights?mode=year&p=2026", ["$200", "$100"]);
await page(`/payments/${gigId}`, ["$100"]);

const grants = await supabase.rpc("platform_list_solution_grants");
assert.ifError(grants.error);
const grant = grants.data.find((item) => item.name === "HTTP smoke fixture" && !item.revoked_at);
assert.ok(grant);
const revoked = await supabase.rpc("platform_revoke_solution", { p_grant_id: grant.grant_id });
assert.ifError(revoked.error);
assert.equal(revoked.data, true);
const denied = await fetch(photographer + assignment);
assert.equal(denied.status, 403);
await page(`/payments/${gigId}`, ["$100"]);
console.log("The four GigDock views and independent photographer solution shared the same work and balance. Revocation preserved the data.");
