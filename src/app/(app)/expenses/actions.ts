"use server";

import { expenseCategoryKey } from "@/lib/expense-categories";
import { redirect } from "next/navigation";
import { assistantThreadId } from "@/lib/assistant-thread";
import { createSupabaseServer } from "@/lib/supabase-server";

export async function saveWorkCost(kind: "expenses" | "mileage", form: FormData) {
  if (kind !== "expenses" && kind !== "mileage") return;
  const project = String(form.get("project") ?? "");
  const projectReturn = kind === "expenses" && assistantThreadId.test(project) && project === form.get("gig");
  const path = projectReturn ? "/workspace/freelance/" + project : "/" + kind;
  const view = new URLSearchParams(String(form.get("view") ?? ""));
  const resultPath = (result: string) => {
    if (projectReturn) return path + (result === "error" ? "?error=1" : "");
    const params = new URLSearchParams({ result });
    for (const key of ["month", "role", "removed", "gig"]) {
      const value = view.get(key);
      if (value && /^[a-z0-9_-]{1,80}$/.test(value)) params.set(key, value);
    }
    return path + "?" + params;
  };
  const failure = () => redirect(resultPath("error"));
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const access = await supabase.rpc("can_use_expenses_mileage");
  if (access.data !== true) return failure();

  const text = (key: string) => String(form.get(key) ?? "").trim();
  const id = text("id");
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) return failure();
  const table = kind === "expenses" ? "work_expenses" : "work_mileage";
  const command = text("command");
  if (command === "remove" || command === "restore") {
    const state = command === "remove" ? new Date().toISOString() : null;
    const { error } = await supabase.from(table).update({ deleted_at: state }).eq("id", id).eq("user_id", user.id);
    redirect(resultPath(error ? "error" : "saved"));
  }

  const quantity = text("quantity");
  const date = text("date");
  const category = kind === "expenses" ? expenseCategoryKey(text("category")) : text("category");
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(quantity) || Number(quantity) <= 0 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) || !category || category.length > 120 ||
    (kind === "expenses" && !/^[a-z][a-z0-9_]*$/.test(category))) return failure();
  const common = { gig_id: text("gig") || null, notes: text("notes").slice(0, 2000) || null };
  const fields = kind === "expenses"
    ? { ...common, expense_date: date, amount: Number(quantity), category_key: category,
      receipt_document_id: text("receipt") || null, merchant: text("merchant").slice(0, 200) || null }
    : { ...common, trip_date: date, miles: Number(quantity), purpose: category,
      start_location: text("start").slice(0, 300) || null, end_location: text("end").slice(0, 300) || null };
  const result = command === "edit"
    ? await supabase.from(table).update(fields).eq("id", id).eq("user_id", user.id).is("deleted_at", null).select("id").maybeSingle()
    : await supabase.from(table).insert({ ...fields, id, user_id: user.id }).select("id").maybeSingle();
  if (result.error?.code === "23505" && command !== "edit") {
    const retry = await supabase.from(table).select("id").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (retry.data) redirect(resultPath("saved"));
  }
  redirect(resultPath(result.error || !result.data ? "error" : "saved"));
}
