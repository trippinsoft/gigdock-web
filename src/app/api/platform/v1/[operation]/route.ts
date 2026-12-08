import { platformOperations, validPlatformInput } from "@/lib/platform-operations";
import { createSupabaseAnon } from "@/lib/oauth";
import { createSupabaseServer } from "@/lib/supabase-server";

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, { params }: { params: Promise<{ operation: string }> }) {
  const { operation } = await params;
  if (!Object.hasOwn(platformOperations, operation)) return reply(404, { error: "unknown_operation" });
  const spec = platformOperations[operation as keyof typeof platformOperations];

  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const host = request.headers.get("host");
  // Next can reconstruct request.url with the listener host under next dev.
  const requestOrigin = host ? `${url.protocol}//${host}` : url.origin;
  if (origin && origin !== requestOrigin) return reply(403, { error: "invalid_origin" });
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return reply(415, { error: "expected_json" });
  }

  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer (gdp_[a-f0-9]{64})$/i)?.[1];
  if (authorization && !token) return reply(401, { error: "invalid_solution_token" });
  if (token && !("externalRpc" in spec)) return reply(403, { error: "forbidden" });

  const input: unknown = await request.json().catch(() => null);
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      !validPlatformInput(input as Record<string, unknown>, spec.input)) {
    return reply(400, { error: "invalid_input" });
  }

  const args = Object.fromEntries(Object.entries(input).map(([key, value]) => [`p_${key}`, value]));
  if (token && "externalRpc" in spec) {
    const { data, error } = await createSupabaseAnon().rpc(spec.externalRpc, { ...args, p_token: token });
    return operationResult(data, error);
  }

  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return reply(401, { error: "authentication_required" });
  const { data: access } = await supabase.rpc("platform_can_access_workspace");
  if (access !== true) return reply(403, { error: "forbidden" });
  if (!spec.rpc) {
    let query = supabase.from("gigs").select("work_id:id,title,start_date,end_date,primary_role_key")
      .eq("user_id", user.id).eq("active", true).is("deleted_at", null).order("id").limit(100);
    if (typeof args.p_after === "string") query = query.gt("id", args.p_after);
    const { data, error } = await query;
    return operationResult(data, error);
  }
  const { data, error } = await supabase.rpc(spec.rpc, args);
  return operationResult(data, error);
}

function operationResult(data: unknown, error: { code?: string } | null) {
  if (!error) return reply(200, { data });
  if (error.code === "42501") return reply(403, { error: "forbidden" });
  if (error.code === "23505") return reply(409, { error: "conflict" });
  if (error.code?.startsWith("22")) return reply(400, { error: "invalid_input" });
  return reply(500, { error: "operation_failed" });
}
