import { createSupabaseServer } from "@/lib/supabase-server";

import { validAssistantRead } from "@/lib/assistant-reads";

function respond(status: number, body: object) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  if (origin && origin !== `${url.protocol}//${request.headers.get("host") ?? url.host}`) return respond(403, { error: "Access denied." });
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return respond(415, { error: "Expected JSON." });
  const body = await request.json().catch(() => null);
  if (!validAssistantRead(body)) {
    return respond(400, { error: "Check the search terms and date range." });
  }

  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respond(401, { error: "Sign in to query your GigDock data." });
  const { data, error } = await supabase.rpc("platform_assistant_read", {
    p_operation: body.operation, p_start: body.start ?? null, p_end: body.end ?? null,
    p_company: body.company ?? null, p_gig_id: body.gig_id ?? null,
    p_filter: body.filter ?? null, p_search: body.search ?? null,
  });
  if (error) return respond(error.code === "42501" ? 403 : 500, { error: "GigDock couldn’t load these results." });
  return respond(200, { data });
}
