import { freelanceStripeRequest, freelanceStripeTestConfig } from "@/lib/freelance-stripe-test.server";

const origin = "https://gigdock-vision.vercel.app";
type Session = { id: string; url: string | null; livemode: boolean; status: string; amount_total: number; currency: string };

export async function POST(request: Request) {
  const config = freelanceStripeTestConfig();
  if (!config) return new Response("Sandbox checkout unavailable", { status: 404 });
  if (request.headers.get("origin") !== origin) return new Response("Invalid origin", { status: 403 });
  const form = await request.formData().catch(() => null);
  const token = form?.get("token");
  const amount = form?.get("amount");
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token) || typeof amount !== "string"
    || !/^\d{1,7}(?:\.\d{1,2})?$/.test(amount)) return new Response("Invalid payment details", { status: 400 });
  const cents = Math.round(Number(amount) * 100);
  const { data: attempt, error } = await config.supabase.rpc("platform_test_prepare_checkout", {
    p_token: token, p_owner: config.owner, p_account: config.account, p_cents: cents,
  });
  if (error || !attempt) return new Response("Sandbox checkout unavailable for this invoice or amount", { status: 409 });
  const body = new URLSearchParams({
    mode: "payment", expires_at: String(attempt.expires_at), "payment_method_types[0]": "card", "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][product_data][name]": "GigDock sandbox invoice payment",
    "line_items[0][price_data][unit_amount]": String(cents), "line_items[0][quantity]": "1",
    "metadata[gigdock_test_checkout]": attempt.id, success_url: origin + "/invoice-view/payment-return",
    cancel_url: origin + "/invoice-view/payment-return",
  });
  const checkout = attempt.session_id
    ? await freelanceStripeRequest<Session>(config, "checkout/sessions/" + attempt.session_id)
    : await freelanceStripeRequest<Session>(config, "checkout/sessions", body, "gigdock-test-invoice/" + attempt.id);
  if (!checkout || checkout.livemode !== false || checkout.status !== "open" || checkout.amount_total !== cents ||
    checkout.currency !== "usd" || !checkout.url?.startsWith("https://checkout.stripe.com/")) {
    return new Response("Sandbox checkout could not be opened", { status: 502 });
  }
  const stored = await config.supabase.rpc("platform_test_store_checkout", {
    p_attempt: attempt.id, p_account: config.account, p_session: checkout.id,
  });
  if (stored.data !== true) return new Response("Sandbox checkout could not be registered", { status: 502 });
  return Response.redirect(checkout.url, 303);
}
