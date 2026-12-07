import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const { GIGDOCK_TEST_PUBLISHABLE_KEY: key, GIGDOCK_TEST_PASSWORD: password, GIGDOCK_TEST_ORIGIN: origin } = process.env;
assert.ok(key && password && origin, "Provide the local development origin and fictional test credentials.");
assert.equal(new URL(origin).hostname, "127.0.0.1");
const client = createClient("https://ztktayggiadnnbxbrigw.supabase.co", key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data: login, error: loginError } = await client.auth.signInWithPassword({
  email: "platform-http-smoke@example.invalid", password,
});
assert.ifError(loginError);
assert.equal(login.user.id, "9a293851-27a3-4ada-86e2-86aba53bd7a1");

function post(path, body) {
  return fetch(new URL(path, origin), {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
}

const redirectUri = "http://127.0.0.1:4399/callback";
const registration = await post("/api/oauth/register", { client_name: "GigDock platform OAuth concurrency fixture", redirect_uris: [redirectUri] });
assert.equal(registration.status, 201, await registration.clone().text());
const { client_id: clientId } = await registration.json();

const verifier = randomBytes(48).toString("base64url");
const challenge = createHash("sha256").update(verifier).digest("base64url");
const { data: code, error } = await client.rpc("oauth_issue_code", {
  p_client_id: clientId, p_redirect_uri: redirectUri, p_code_challenge: challenge, p_scope: "read",
});
assert.ifError(error);

async function oneSuccessfulExchange(body) {
  const attempts = await Promise.all(Array.from({ length: 4 }, () => post("/api/oauth/token", body)));
  assert.equal(attempts.filter((response) => response.status === 200).length, 1);
  for (const failure of attempts.filter((response) => response.status !== 200)) {
    assert.equal(failure.status, 400);
    assert.equal((await failure.json()).error, "invalid_grant");
  }
  return attempts.find((response) => response.ok).json();
}

const issued = await oneSuccessfulExchange({
  grant_type: "authorization_code", code, code_verifier: verifier, client_id: clientId, redirect_uri: redirectUri,
});
const rotated = await oneSuccessfulExchange({
  grant_type: "refresh_token", refresh_token: issued.refresh_token, client_id: clientId,
});
assert.notEqual(rotated.access_token, issued.access_token);
assert.notEqual(rotated.refresh_token, issued.refresh_token);
console.log("Four simultaneous code exchanges and refreshes each returned exactly one valid token response.");
