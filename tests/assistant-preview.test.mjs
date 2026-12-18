import test from "node:test";
import assert from "node:assert/strict";
import { assistantPreview, assistantDatabase } from "../src/lib/assistant-preview.ts";
import { planAssistantRead } from "../src/lib/assistant-reads.ts";

test("Assistant only runs in approved previews on development data", () => {
  const env = { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "mvp-13-integration", NEXT_PUBLIC_SUPABASE_URL: assistantDatabase };
  assert.ok(assistantPreview(env));
  assert.ok(assistantPreview({...env, VERCEL_GIT_COMMIT_REF: "gigdock-v2"}));
  assert.equal(assistantPreview({...env, VERCEL_ENV: "production"}), false);
  assert.equal(assistantPreview({...env, VERCEL_GIT_COMMIT_REF: "main"}), false);
  assert.equal(assistantPreview({...env, NEXT_PUBLIC_SUPABASE_URL: "https://other.invalid"}), false);
});

test("basic earnings fallback understands the reported question", () => {
  assert.deepEqual(planAssistantRead("how much did I make this year", undefined, new Date(2026, 11, 17)),
    [{ operation: "get_earnings", start: "2026-01-01", end: "2026-12-31" }]);
});
