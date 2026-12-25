"use server";

import { getToolLayout } from "@/lib/tool-layout";
import { solutionListings, widgets, payChecker } from "@/lib/solution-listings";
import { revalidatePath } from "next/cache";
import { createSupabaseServer } from "@/lib/supabase-server";

export type GrantResult = { token?: string; error?: string };

export async function grantSolution(_previous: GrantResult, form: FormData): Promise<GrantResult> {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("platform_grant_solution", {
    p_name: String(form.get("name") ?? ""),
    p_scopes: form.getAll("scope").map(String),
  });
  if (error || !data?.[0]?.access_token) return { error: "Choose a name and at least one permission." };
  revalidatePath("/workspace");
  return { token: data[0].access_token };
}

export async function revokeSolution(form: FormData) {
  const id = form.get("grant_id");
  if (typeof id !== "string") return;
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("platform_revoke_solution", { p_grant_id: id });
  if (error || !data) throw new Error("Could not revoke solution access.");
  revalidatePath("/workspace");
}

export async function setWorkspaceSolution(form: FormData) {
  const solutionKey = form.get("solution_key");
  if (![...solutionListings, ...widgets, payChecker].some(item=>item.key===solutionKey)) return;
  const enabled = form.get("enabled");
  if (typeof solutionKey !== "string" || (enabled !== "true" && enabled !== "false")) return;
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { error } = await supabase.from("platform_workspace_preferences").upsert({
    user_id: user.id, solution_key: solutionKey, enabled: enabled === "true",
  });
  if (error) throw new Error("Could not update the workspace.");
  if (solutionKey === "extrajobs") {
    revalidatePath("/opportunities");
    revalidatePath("/workspace/library/extra-jobs");
  }
  revalidatePath("/workspace");
  revalidatePath("/", "layout");
}

export async function moveItem(form: FormData) {
  const key = form.get("key");
  const delta = Number(form.get("move"));
  if (typeof key !== "string" || ![1,-1].includes(delta)) return;
  const layout = await getToolLayout();
  if (!layout) throw new Error("Could not load current settings.");
  const items = key.startsWith("widget-") ? [...layout.modules] : [...layout.tools];
  const i = items.findIndex(item=>item.key === key);
  if (i < 0 || !items[i+delta]) return;
  const db = await createSupabaseServer();
  const {data:{user}} = await db.auth.getUser();
  if (!user) return;
  const rows = items.map(({key,enabled})=>({solution_key:key,enabled,user_id:user.id}));
  rows.splice(i+delta,0,...rows.splice(i,1));
  const {error} = await db.from("platform_workspace_preferences").upsert(
    rows.map((row,display_order)=>({...row,display_order}))
  );
  if (error) throw new Error("Could not update order.");
  revalidatePath("/", "layout");
}

type EditResult = { error?: string; saved?: boolean };

export async function editPermissions(_previous: EditResult, form: FormData): Promise<EditResult> {
  const scopes = form.getAll("scope").map(String);
  if (!scopes.length) return { error: "Choose at least one permission or revoke access." };
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("platform_edit_solution_permissions", {
    p_grant_id: String(form.get("grant_id") ?? ""),
    p_expected: form.getAll("expected").map(String),
    p_scopes: scopes,
  });
  if (error || data !== true) return { error: "Permissions could not be updated. Reload to check current access." };
  revalidatePath("/workspace");
  return { saved: true };
}
