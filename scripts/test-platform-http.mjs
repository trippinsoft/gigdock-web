import assert from "node:assert/strict";

const { GIGDOCK_TEST_ORIGIN: origin, GIGDOCK_TEST_TOKEN: token, GIGDOCK_TEST_WORK_ID: gigId } = process.env;
assert.ok(origin && token && gigId, "Provide the URL, token, and fictional work ID for an isolated development fixture.");

const url = new URL(origin);
assert.ok(!["gigdock.co", "www.gigdock.co"].includes(url.hostname), "Use a development instance.");
const platform = "/api/platform/v1";
const manifest = await (await fetch(new URL(platform, url))).json();
assert.equal(manifest.operations.find((op) => op.id === "record_payment").authentication.bearerScope, "payments:write");

function call(operation, input, credential = token) {
  return fetch(new URL(`${platform}/${operation}`, url), {
    method: "POST",
    headers: { "content-type": "application/json", ...(credential ? { authorization: `Bearer ${credential}` } : {}) },
    body: JSON.stringify(input),
  });
}

const listing = await call("list_work", {});
assert.equal(listing.status, 200, await listing.clone().text());
assert.ok((await listing.json()).data.some((work) => work.work_id === gigId));
assert.equal((await call("list_work", {}, null)).status, 401);
assert.equal((await call("create_work", { request_key: "blocked", title: "Blocked", date: "2026-12-01" })).status, 403);

const payment = { request_key: "http-concurrent-payment", gig_id: gigId, pay_date: "2026-12-02", gross_pay: 75 };
const responses = await Promise.all(Array.from({ length: 4 }, () => call("record_payment", payment)));
const ids = new Set();
for (const response of responses) {
  assert.equal(response.status, 200, await response.clone().text());
  ids.add((await response.json()).data.payment_id);
}
assert.equal(ids.size, 1);
assert.equal((await call("record_payment", { ...payment, gross_pay: 76 })).status, 400);

const financials = await call("get_work_financials", { gig_id: gigId });
assert.equal(financials.status, 200);
const [totals] = (await financials.json()).data;
assert.equal(totals.gross_earned, 200);
assert.equal(totals.total_paid, 75);
assert.equal(totals.remaining, 125);

const mcp = await fetch(new URL(`${platform}/mcp`, url), {
  method: "POST",
  headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
  body: JSON.stringify({
    jsonrpc: "2.0", id: 1, method: "tools/call",
    params: { name: "get_work_financials", arguments: { gig_id: gigId } },
  }),
});
assert.equal(mcp.status, 200);
assert.deepEqual((await mcp.json()).result.structuredContent.data, [totals]);

const preflight = await fetch(new URL("/api/oauth/register", url), { method: "OPTIONS" });
assert.equal(preflight.status, 204);
const workspace = await fetch(new URL("/workspace", url), { redirect: "manual" });
assert.match(workspace.headers.get("location") ?? "", /\/login/);
console.log("Capability discovery, concurrent payment, scoped MCP, OAuth preflight, and Workspace HTTP checks passed.");
