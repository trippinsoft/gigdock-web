import { createClient } from "@supabase/supabase-js";
import { assistantThreadId } from "@/lib/assistant-thread";

export function freelanceStripeTestConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const stripeKey = process.env.GIGDOCK_FREELANCE_STRIPE_TEST_KEY;
  const account = process.env.GIGDOCK_FREELANCE_STRIPE_TEST_ACCOUNT;
  const owner = process.env.GIGDOCK_FREELANCE_STRIPE_TEST_OWNER;
  const signingSecret = process.env.GIGDOCK_FREELANCE_STRIPE_TEST_WEBHOOK_SECRET;
  if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "gigdock-v2"
    || url !== "https://ztktayggiadnnbxbrigw.supabase.co" ||
    !serviceKey || !stripeKey || !/^(sk|rk)_test_/.test(stripeKey) || !account || !/^acct_[a-zA-Z0-9]+$/.test(account)
    || !owner || !assistantThreadId.test(owner) || !signingSecret?.startsWith("whsec_")) return null;
  return { stripeKey, account, owner, signingSecret,
    supabase: createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }) };
}

export async function freelanceStripeRequest<T>(
  config: { stripeKey: string; account: string },
  endpoint: string,
  body?: URLSearchParams,
  idempotency?: string,
): Promise<T | null> {
  try {
    const response = await fetch("https://api.stripe.com/v1/" + endpoint, {
      method: body ? "POST" : "GET", signal: AbortSignal.timeout(12000), cache: "no-store",
      headers: { Authorization: "Bearer " + config.stripeKey, "Stripe-Account": config.account,
        ...(body && { "Content-Type": "application/x-www-form-urlencoded" }),
        ...(idempotency && { "Idempotency-Key": idempotency }) },
      body: body?.toString(),
    });
    return response.ok ? await response.json() as T : null;
  } catch {
    return null;
  }
}
