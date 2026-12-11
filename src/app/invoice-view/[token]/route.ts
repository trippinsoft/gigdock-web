import { freelanceStripeTestConfig } from "@/lib/freelance-stripe-test.server";
import { createSupabaseAnon } from "@/lib/oauth";
import type { BillingInvoice } from "@/lib/freelance";
import { money } from "@/lib/format";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self' https://checkout.stripe.com",
};

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const missing = () => new Response("Invoice unavailable", { status: 404, headers: privateHeaders });
  if (!/^[a-f0-9]{64}$/.test(token)) return missing();
  const { data } = await createSupabaseAnon().rpc("platform_client_billing_invoice", { p_token: token });
  const invoice = data as BillingInvoice | null;
  if (!invoice) return missing();
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Invoice ${escapeHtml(invoice.number)}</title>
<style>body{font:16px system-ui,sans-serif;max-width:43rem;margin:3rem auto;padding:0 1rem;color:#172235}table{width:100%;border-collapse:collapse;margin:2rem 0}td,th{text-align:left;padding:.7rem .4rem;border-bottom:1px solid #cad0d7}td:last-child,th:last-child{text-align:right}dt{font-weight:600}</style>
<main><h1>Invoice ${escapeHtml(invoice.number)}</h1><p>From ${escapeHtml(invoice.issuer)}</p><p>Bill to ${escapeHtml(invoice.recipient)}${invoice.recipient_address ? "<br>" + escapeHtml(invoice.recipient_address) : ""}</p>
<p>Invoice date ${escapeHtml(invoice.invoice_date)} · Due ${escapeHtml(invoice.due_date)}</p>
<table><thead><tr><th>Description</th><th>Amount (USD)</th></tr></thead><tbody>
${invoice.lines.map(line => `<tr><td>${escapeHtml(line.description)}${line.minutes === null ? "" : ` · ${line.minutes} minutes at ${money(line.hourly_rate)}/hr`}</td><td>${money(line.amount)}</td></tr>`).join("")}
<tr><th>Total</th><th>${money(invoice.amount)}</th></tr><tr><td>Payments applied</td><td>${money(invoice.paid)}</td></tr>
<tr><th>Balance due</th><th>${money(invoice.balance)}</th></tr></tbody></table>
${invoice.balance >= 0.5 && freelanceStripeTestConfig() ? `<form method="post" action="/api/freelance/test-checkout">
<input type="hidden" name="token" value="${escapeHtml(token)}">
<label>Test payment (USD) <input name="amount" type="number" min=".50" max="${invoice.balance.toFixed(2)}" step=".01" value="${invoice.balance.toFixed(2)}" required></label>
<button type="submit">Open sandbox checkout</button></form>` : ""}</main></html>`, {
    headers: { ...privateHeaders, "Content-Type": "text/html; charset=utf-8" },
  });
}
