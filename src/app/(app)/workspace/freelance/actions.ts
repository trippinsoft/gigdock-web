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
  const href = work ? base + "/" + work : base;
  const request = read("request_key");
  if (!assistantThreadId.test(request)) redirect(href + "?error=1");
  const action = read("action");
  const result = action === "start" && !work
    ? await supabase.rpc("platform_start_freelance", {
      p_request_key: request, p_title: read("title"), p_fee: Number(read("fee")), p_accepted_on: read("date"),
      p_scope: read("scope"), p_role: optional("role"), p_client_id: optional("client_id"),
      p_client_name: optional("client_name"), p_client_email: optional("client_email"),
    })
    : action === "payment" && work
    ? await supabase.rpc("platform_record_payment", {
      p_request_key: request, p_gig_id: work, p_pay_date: read("date"), p_gross_pay: Number(read("amount")),
      p_notes: optional("notes"),
    })
    : work && ["log_time", "complete", "draft_invoice", "issue_invoice"].includes(action)
    ? await supabase.rpc("platform_freelance_action", {
      p_request_key: request, p_work_id: work, p_action: action, p_date: optional("date"), p_due_date: optional("due_date"),
      p_minutes: read("minutes") ? Number(read("minutes")) : null, p_billable: form.has("billable"),
      p_notes: optional("notes"), p_issuer: optional("issuer"), p_time_id: optional("time_id"),
    })
    : null;
  if (!result || result.error) redirect(href + "?error=1");
  revalidatePath(base);
  revalidatePath("/insights");
  revalidatePath("/gigs");
  redirect(base + "/" + (work || result.data.work_id));
}
