import assert from "node:assert/strict";

const token = process.env.GIGDOCK_SOLUTION_TOKEN;
assert.ok(token, "Set a solution token with financials:read.");
const origin = new URL(process.env.GIGDOCK_ORIGIN ?? "https://www.gigdock.co");
const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
assert.ok(origin.protocol === "https:" || (loopback && origin.protocol === "http:"), "Use HTTPS outside loopback.");
assert.ok(!origin.username && !origin.password, "Use an origin without credentials.");

const manifest = await fetch(new URL("/api/platform/v1", origin), { redirect: "error" });
assert.ok(manifest.ok, `Discovery failed with HTTP ${manifest.status}.`);
const { operations } = await manifest.json();
const operation = operations.find((item) => item.id === "list_outstanding_work");
assert.ok(operation?.method === "POST" && operation.authentication?.bearerScope === "financials:read",
  "This deployment does not advertise the collections capability.");
const endpoint = new URL(operation.path, origin);
assert.equal(endpoint.origin, origin.origin, "Operation must stay on the configured origin.");

const response = await fetch(endpoint, {
  method: operation.method,
  redirect: "error",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  body: JSON.stringify(process.argv[2] ? { after: process.argv[2] } : {}),
});
const result = await response.json();
assert.ok(response.ok, `GigDock returned HTTP ${response.status}: ${result.error ?? "request failed"}.`);
console.table(result.data.map(({ title, company, gross_earned, total_paid, remaining }) => ({
  title, company, gross_earned, total_paid, remaining,
})));
if (result.data.length === 100) console.log("Next cursor:", result.data.at(-1).work_id);
