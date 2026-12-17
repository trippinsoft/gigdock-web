"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase-server";
import { assistantThreadId } from "@/lib/assistant-thread";

export async function saveClient(form: FormData) {
  const db = await createSupabaseServer();
  if ((await db.rpc("platform_can_access_workspace")).data !== true) redirect("/login");
  const read = (key: string) => String(form.get(key) ?? "").trim();
  const id = read("client_id");
  const args = {p_request_key:read("request_key"), p_name:read("name"), p_email:read("email") || null};
  const path = "/workspace/clients";
  if (!assistantThreadId.test(args.p_request_key) || (id && !assistantThreadId.test(id))) redirect(path+"?error=1");
  const result = id
    ? await db.rpc("platform_save_client_billing", {
        ...args, p_client_id:id, p_notes:read("notes") || null,
        p_contact_id:read("contact_id") || null, p_address:form.has("address") ? read("address") : null,
      })
    : await db.rpc("platform_create_client",args);
  if (result.error || !result.data?.client_id) redirect(path+"?error=1"+(id?"&client="+id:""));
  revalidatePath(path);
  revalidatePath("/companies");
  revalidatePath("/workspace/freelance","layout");
  redirect(path+"?client="+result.data.client_id);
}
