import { createSupabaseServer } from "@/lib/supabase-server";
import { assistantThreadId } from "@/lib/assistant-thread";

export async function GET(request: Request) {
  const reply = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const before = url.searchParams.get("before");
  if ((id && !assistantThreadId.test(id)) || (before && (!id || !/^\d{1,15}$/.test(before)))) return reply(400, {});
  const supabase = await createSupabaseServer();
  if (!(await supabase.auth.getUser()).data.user) return reply(401, {});
  const {data,error} = id
    ? await supabase.rpc("platform_assistant_thread", {p_id:id,p_before:before ? Number(before) : null})
    : await supabase.rpc("platform_assistant_threads");
  if (error) return reply(error.code === "42501" ? 404 : 503, {});
  return reply(200, {data});
}
