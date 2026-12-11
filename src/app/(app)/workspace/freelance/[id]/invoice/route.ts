import { assistantThreadId } from "@/lib/assistant-thread";
import { money } from "@/lib/format";
import type { FreelanceEngagement } from "@/lib/freelance";
import { createSupabaseServer } from "@/lib/supabase-server";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const missing = () => new Response("Invoice unavailable", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!assistantThreadId.test(id)) return missing();
  const supabase = await createSupabaseServer();
  if ((await supabase.rpc("platform_can_access_workspace")).data !== true) return missing();
  const { data } = await supabase.rpc("platform_list_freelance", { p_work_id: id });
  const work = (data as FreelanceEngagement[] | null)?.[0];
  if (!work?.invoice) return missing();
  const invoice = work.invoice;
  const number = `GD-${invoice.invoice_number}`;
  const title = (invoice.status === "draft" ? "Draft invoice " : "Invoice ") + number;
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title>
<style>body{font:16px system-ui,sans-serif;max-width:44rem;margin:3rem auto;padding:0 1rem;color:#1a2430}table{width:100%;border-collapse:collapse;margin:2rem 0}td,th{text-align:left;border-bottom:1px solid #abb5bf;padding:.75rem 0}td:first-child{white-space:pre-wrap}</style>
<h1>${title}</h1><p>From ${escapeHtml(invoice.issuer)}</p><p>Bill to ${escapeHtml(invoice.recipient)}
${invoice.recipient_email ? `<br>${escapeHtml(invoice.recipient_email)}` : ""}</p>
<p>Invoice date ${escapeHtml(invoice.invoice_date)} · Due ${escapeHtml(invoice.due_date)}</p>
<table><thead><tr><th>Description</th><th>Amount (USD)</th></tr></thead><tbody>
<tr><td>${escapeHtml(invoice.description)}</td><td>${money(invoice.amount)}</td></tr>
<tr><td>Receipts applied</td><td>${money(work.total_paid)}</td></tr>
<tr><th>Balance due</th><th>${money(invoice.balance)}</th></tr>
${invoice.credit ? `<tr><td>Credit</td><td>${money(invoice.credit)}</td></tr>` : ""}</tbody></table></html>`;
  return new Response(html, { headers: {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Disposition": `attachment; filename="${number}.html"`,
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
