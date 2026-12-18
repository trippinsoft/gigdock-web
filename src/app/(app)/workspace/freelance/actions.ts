"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assistantThreadId } from "@/lib/assistant-thread";
import { createSupabaseServer } from "@/lib/supabase-server";

export async function saveEngagement(form: FormData) {
  const supabase = await createSupabaseServer();
  const { data: access } = await supabase.rpc("platform_can_access_workspace");
  if (access !== true) redirect("/login");
  const base = "/workspace/freelance";
  const read = (name: string) => String(form.get(name) ?? "").trim();
  const optional = (name: string) => read(name) || null;
  const work = read("work_id");
  if (work && !assistantThreadId.test(work)) redirect(base + "?error=1");
  const tool = read("tool");
  const suffix = tool === "time" || tool === "invoices" ? "?tool="+tool : "";
  const failure = (work ? base + "/" + work : base) + (suffix ? suffix+"&error=1" : "?error=1");
  const request = read("request_key");
  if (!assistantThreadId.test(request)) redirect(failure);
  const action = read("action");
  let minutes = optional("minutes");
  if (form.has("duration_hours") || form.has("duration_minutes")) {
    const hours = read("duration_hours");
    const remainder = read("duration_minutes");
    if (!/^\d+$/.test(hours) || !/^\d+$/.test(remainder) || Number(remainder) > 59) redirect(failure);
    const total = Number(hours) * 60 + Number(remainder);
    if (total < 1 || total > 1440) redirect(failure);
    minutes = String(total);
  }
  if (action.startsWith("personal_") && tool==="time" && !work) {
    const editing = action==="personal_save" && !!read("entry");
    const saved = await supabase.rpc(editing ? "platform_personal_time_action" : "platform_capture_time", {
      p_key:request, p_action:action.slice(9), p_day:optional("date"), p_minutes:minutes,
      p_billable:form.has("billable"), p_notes:read("notes"), p_entry:optional("entry"),
      p_started:optional("started"),
      ...(!editing ? {p_work:optional("target"),p_project:optional("linked_project"),
        p_client:optional("client"),p_rate:optional("rate"),p_role:optional("role")} : {}),
    });
    if (saved.error) redirect(failure);
    revalidatePath(base,"layout");
    revalidatePath("/insights");
    revalidatePath("/today");
    for (const path of ["/gigs","/calendar","/workspace/clients","/payments","/insights","/workspace/payment-monitor"]) revalidatePath(path);
    redirect(base+(saved.data?.work_id ? "/"+saved.data.work_id : "")+suffix);
  }
  const hourly = read("pricing") === "hourly";
  const amounts = form.getAll("amount");
  const result = action==="terms" && work
    ? await supabase.rpc("platform_complete_time_terms",{p_key:request,p_work:work,
      p_rate:optional("rate"),p_client:optional("client"),p_name:optional("client_name")})
    : action === "direct_invoice" && tool==="invoices" && !work
    ? await supabase.rpc("platform_direct_invoice",{
      p_key:request, p_date:read("date"), p_due:read("due_date"), p_issuer:read("issuer"),
      p_client:optional("client_id"), p_name:optional("client_name"), p_email:optional("client_email"),
      p_role:optional("role"), p_lines:form.getAll("item").map((description,i)=>({description,amount:amounts[i]})),
    })
    : action === "start" && !work
    ? await supabase.rpc(hourly ? "platform_start_hourly_freelance" : "platform_start_freelance", {
      p_request_key: request, p_title: read("title"), ...(hourly ? { p_hourly_rate: Number(read("fee")) } : { p_fee: Number(read("fee")) }), p_accepted_on: read("date"),
      p_scope: read("scope"), p_role: optional("role"), p_client_id: optional("client_id"),
      p_client_name: optional("client_name"), p_client_email: optional("client_email"),
    })
    : action === "billing" && work
    ? await supabase.rpc("platform_manage_billing", {
      p_request_key: request, p_work_id: work, p_action: read("billing_action"),
      p_invoice_id: optional("invoice_id"), p_kind: optional("kind"), p_date: optional("date"), p_due_date: optional("due_date"),
      p_issuer: optional("issuer"), p_description: optional("description"), p_amount: read("amount") ? Number(read("amount")) : null,
      p_time_ids: form.getAll("selected_time"), p_expense_ids: form.getAll("selected_expense"),
      p_payment_id: optional("payment_id"), p_contact_id: optional("contact_id"),
    })
    : action === "timer" && work
    ? await supabase.rpc("platform_freelance_timer", {
      p_request_key: request, p_work_id: work, p_action: read("timer_action"),
      p_date: optional("date"), p_billable: form.has("billable"), p_notes: optional("notes"),
    })
    : action === "client" && work
    ? await supabase.rpc("platform_save_client_billing", {
      p_request_key: request, p_client_id: read("client_id"), p_name: read("name"), p_email: optional("email"),
      p_notes: optional("notes"), p_contact_id: optional("contact_id"), p_address: form.has("address") ? read("address") : null,
    })
    : action === "payment" && work
    ? await supabase.rpc("platform_record_payment", {
      p_request_key: request, p_gig_id: work, p_pay_date: read("date"), p_gross_pay: Number(read("amount")),
      p_notes: optional("notes"),
    })
    : work && ["log_time", "complete", "draft_invoice", "issue_invoice"].includes(action)
    ? await supabase.rpc("platform_freelance_action", {
      p_request_key: request, p_work_id: work, p_action: action, p_date: optional("date"), p_due_date: optional("due_date"),
      p_minutes: minutes ? Number(minutes) : null, p_billable: form.has("billable"),
      p_notes: optional("notes"), p_issuer: optional("issuer"), p_time_id: optional("time_id"),
    })
    : null;
  if (!result || result.error) redirect(failure);
  revalidatePath(base);
  revalidatePath("/insights");
  revalidatePath("/gigs");
  revalidatePath("/workspace/clients");
  revalidatePath("/today");
  redirect(base + "/" + (work || result.data.work_id) + suffix);
}

export async function shareProjectInvoice(work: string, invoice: string, token: string | null) {
  if (!assistantThreadId.test(work) || !assistantThreadId.test(invoice) || (token !== null && !/^[a-f0-9]{64}$/.test(token))) return false;
  const supabase = await createSupabaseServer();
  if ((await supabase.rpc("platform_can_access_workspace")).data !== true) return false;
  const { data } = await supabase.rpc("platform_share_billing_invoice", {
    p_work_id: work, p_invoice_id: invoice, p_token: token,
  });
  return data === true;
}

export async function sendProjectInvoiceTest(work: string, invoice: string, token: string) {
  const address = process.env.GIGDOCK_BILLING_TEST_RECIPIENT;
  const sender = process.env.GIGDOCK_BILLING_TEST_SENDER;
  const credential = process.env.GIGDOCK_BILLING_TEST_RESEND_KEY;
  if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "gigdock-v2"
    || process.env.NEXT_PUBLIC_SUPABASE_URL !== "https://ztktayggiadnnbxbrigw.supabase.co"
    || !address || !sender || !credential || !/^[^\s@,;]+@[^\s@,;]+$/.test(address)) return "Test delivery is unavailable.";
  if (!assistantThreadId.test(work) || !assistantThreadId.test(invoice) || !/^[a-f0-9]{64}$/.test(token)) return "Invalid invoice link.";
  const supabase = await createSupabaseServer();
  if ((await supabase.rpc("platform_can_access_workspace")).data !== true) return "Invoice unavailable.";
  const [billing, shared] = await Promise.all([
    supabase.rpc("platform_project_billing", { p_work_id: work }),
    supabase.rpc("platform_client_billing_invoice", { p_token: token }),
  ]);
  if (!billing.data?.invoices?.some((item: { id: string }) => item.id === invoice) || shared.data?.id !== invoice) return "Invoice unavailable.";
  const url = "https://gigdock-vision.vercel.app/invoice-view/" + token;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(10000),
      headers: { Authorization: "Bearer " + credential, "Content-Type": "application/json", "Idempotency-Key": "invoice-test/" + invoice },
      body: JSON.stringify({ from: sender, to: [address], subject: "GigDock development invoice delivery test",
        text: "You have an invoice from a GigDock development test. View the invoice at " + url }),
    });
    return response.ok ? "Email accepted by the test provider." : "The test provider rejected the request.";
  } catch {
    return "The test provider did not respond.";
  }
}
