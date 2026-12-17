import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const { GIGDOCK_TEST_PUBLISHABLE_KEY: key, GIGDOCK_TEST_PASSWORD: password } = process.env;
assert.ok(key && password, "Provide development credentials for the fictional storage fixture.");
const url = "https://ztktayggiadnnbxbrigw.supabase.co";
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const client = createClient(url, key, options);
const anon = createClient(url, key, options);
const expected=process.env.GIGDOCK_FIXTURE_ID || "9a293851-27a3-4ada-86e2-86aba53bd7a1";
assert.match(expected,/^[a-f0-9-]{36}$/);
const { data, error } = await client.auth.signInWithPassword({
  email: process.env.GIGDOCK_FIXTURE_ID ? `independent-${expected}@example.invalid` : "platform-http-smoke@example.invalid",
  password,
});
assert.ifError(error);
const user = data.user.id;
assert.equal(user,expected);
const outsider = "c421a6af-a28f-448d-b131-1732b192972c";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT8sAAAAASUVORK5CYII=", "base64");
const files = [
  ["documents", "platform-smoke.pdf", "application/pdf", Buffer.from("%PDF-1.4\n% before\n%%EOF"), Buffer.from("%PDF-1.4\n% after\n%%EOF")],
  ["assets", "platform-smoke.png", "image/png", png, Buffer.concat([png, Buffer.from("replacement")])],
];

for (const [bucket, filename, contentType, first, next] of files) {
  const storage = client.storage.from(bucket);
  const path = `${user}/${randomUUID()}-${filename}`;
  async function download() {
    const result = await storage.download(path, { cacheNonce: randomUUID() }, { cache: "no-store" });
    assert.ifError(result.error);
    return Buffer.from(await result.data.arrayBuffer());
  }
  try {
    const denied = await storage.upload(`${outsider}/${filename}`, first, { contentType });
    assert.ok(denied.error, "Cross-user upload accepted");
    assert.ifError((await storage.upload(path, first, { contentType, cacheControl: "0" })).error);
    assert.deepEqual(await download(), first);
    assert.ifError((await storage.upload(path, next, { contentType, upsert: true, cacheControl: "0" })).error);
    assert.deepEqual(await download(), next);
    if (bucket === "documents") {
      assert.ok((await anon.storage.from(bucket).download(path)).error, "Anonymous document read accepted");
    }
  } finally {
    assert.ifError((await storage.remove([path])).error);
  }
  assert.ok((await storage.download(path, { cacheNonce: randomUUID() })).error, "Deleted fixture was still readable");
}
console.log("Development document and profile asset upload, download, replacement, ownership and deletion passed.");
