import { assistantThreadId } from "@/lib/assistant-thread";
import { createSupabaseServer } from "@/lib/supabase-server";

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "gigdock-v2"
    || process.env.NEXT_PUBLIC_SUPABASE_URL !== "https://ztktayggiadnnbxbrigw.supabase.co") return reply(404, {});
  const host = request.headers.get("host") ?? new URL(request.url).host;
  if (request.headers.get("origin") !== `https://${host}`) return reply(403, {});
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reply(415, {});
  const input = await request.json().catch(() => null);
  if (typeof input?.threadId !== "string" || !assistantThreadId.test(input.threadId)
    || typeof input.revision !== "string" || !assistantThreadId.test(input.revision)) return reply(400, {});
  const supabase = await createSupabaseServer();
  if (!(await supabase.auth.getUser()).data.user) return reply(401, {});
  const { data, error } = await supabase.rpc("platform_assistant_confirm_project_time", { p_id: input.threadId, p_revision: input.revision });
  if (error) return reply(error.code === "40001" ? 409 : error.code === "42501" ? 404 : error.code === "22023" ? 422 : 503, {});
  return reply(200, { thread: data });
}
