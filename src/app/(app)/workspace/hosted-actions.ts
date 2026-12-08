"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hostedIdPattern } from "@/lib/hosted-solutions";
import { createSupabaseServer } from "@/lib/supabase-server";

export async function createHosted(_previous: string, form: FormData) {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("platform_create_hosted_solution", {
    p_title: String(form.get("title") ?? ""),
    p_description: String(form.get("description") ?? ""),
    p_template: "collections",
    p_request_key: String(form.get("request_key") ?? ""),
  });
  if (error || !hostedIdPattern.test(data?.solution_id ?? "")) return "Could not create the draft. Check the title and try again.";
  revalidatePath("/workspace");
  revalidatePath("/workspace/builder");
  redirect(`/workspace/builder/${data.solution_id}`);
}

export async function toggleHostedShare(id: string, enabled: boolean) {
  if (!hostedIdPattern.test(id)) return;
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("platform_set_hosted_share", { p_solution_id: id, p_enabled: enabled });
  if (error) throw new Error("Could not update the share link.");
  revalidatePath("/workspace/builder");
}

export async function removeHosted(id: string) {
  if (!hostedIdPattern.test(id)) return;
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("platform_remove_hosted_installation", { p_installation_id: id });
  if (error) throw new Error("Could not remove this installation.");
  revalidatePath("/workspace");
}

export async function installHosted(key: string, _previous: string) {
  if (!hostedIdPattern.test(key)) return "This share link is unavailable.";
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("platform_install_hosted_solution", { p_share_key: key });
  if (error || !hostedIdPattern.test(data ?? "")) return "Could not add this solution. Check that the link is active and you have Workspace access.";
  revalidatePath("/workspace");
  redirect(`/workspace/hosted/${data}`);
}
