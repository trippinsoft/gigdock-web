"use server";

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
  const enabled = form.get("enabled");
  if (typeof solutionKey !== "string" || (enabled !== "true" && enabled !== "false")) return;
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { error } = await supabase.from("platform_workspace_preferences").upsert({
    user_id: user.id, solution_key: solutionKey, enabled: enabled === "true",
  });
  if (error) throw new Error("Could not update the workspace.");
  revalidatePath("/workspace");
  revalidatePath("/workspace/library/[slug]", "page");
}
