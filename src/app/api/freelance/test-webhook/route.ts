import { createHmac, timingSafeEqual } from "node:crypto";
import { freelanceStripeRequest, freelanceStripeTestConfig } from "@/lib/freelance-stripe-test.server";
import { assistantThreadId } from "@/lib/assistant-thread";

function verify(signature: string, raw: string, secret: string) {
  const fields = signature.split(",").map(item => item.trim());
  const time = fields.find(item => item.startsWith("t="))?.slice(2);
  if (!time || !/^\d{1,12}$/.test(time) || Math.abs(Date.now() / 1000 - Number(time)) > 300) return false;
  const hash = createHmac("sha256", secret).update(time + "." + raw).digest();
  return fields.some(item => /^v1=[a-f\d]{64}$/i.test(item) && timingSafeEqual(hash, Buffer.from(item.slice(3), "hex")));
}

export async function POST(request: Request) {
  const config = freelanceStripeTestConfig();
  if (!config) return new Response("Sandbox disabled", { status: 404 });
  const raw = await request.text();
  if (Buffer.byteLength(raw) > 180000 || !verify(request.headers.get("stripe-signature") ?? "", raw, config.signingSecret))
    return new Response("Invalid signature", { status: 400 });
  const event = await new Response(raw).json().catch(() => null);
  if (event?.livemode !== false || event.account !== config.account) return new Response("Wrong sandbox account", { status: 400 });
  const object = event.data?.object;
  const paid = event.type === "checkout.session.completed" && object?.payment_status === "paid"
    && typeof object?.metadata?.gigdock_test_checkout === "string" && assistantThreadId.test(object.metadata.gigdock_test_checkout);
  const refund = ["refund.created", "refund.updated"].includes(event.type) && object?.status === "succeeded";
  if (!paid && !refund) return new Response(null, { status: 204 });
  const cents = paid ? object.amount_total : -object.amount;
  const intent = object.payment_intent;
  if (object.currency !== "usd" || !Number.isSafeInteger(cents) || cents === 0 ||
    typeof intent !== "string" || !/^pi_[A-Za-z0-9]+$/.test(intent) || !Number.isSafeInteger(event.created) ||
    event.created < 0 || event.created > 4102444800) return new Response("Invalid event", { status: 400 });
  const charge = paid
    ? await freelanceStripeRequest<{ latest_charge?: { balance_transaction?: { fee?: number } } }>(config,
        "payment_intents/" + intent + "?expand%5B%5D=latest_charge.balance_transaction")
    : null;
  const fee = charge?.latest_charge?.balance_transaction?.fee;
  const { error } = await config.supabase.rpc("platform_test_reconcile_checkout", {
    p_event: event.id, p_account: config.account, p_session: paid ? object.id : null, p_intent: intent,
    p_object: paid ? intent : object.id, p_cents: cents, p_date: new Date(event.created * 1000).toISOString().slice(0, 10),
    p_fee_cents: Number.isSafeInteger(fee) && fee! >= 0 ? fee : null,
  });
  return new Response(error ? "Sandbox reconciliation unavailable" : null, { status: error ? 503 : 204 });
}
