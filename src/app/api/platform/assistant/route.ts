import { createSupabaseServer } from "@/lib/supabase-server";

const operations = new Set(["get_earnings", "get_earnings_by_company", "get_gig_financials", "list_gigs", "get_outstanding"]);
const filters = new Set(["payments_due", "missing_payment", "missing_dates"]);
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function validDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

function respond(status: number, body: object) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  if (origin && origin !== `${url.protocol}//${request.headers.get("host") ?? url.host}`) return respond(403, { error: "Access denied." });
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return respond(415, { error: "Expected JSON." });
  const body = await request.json().catch(() => null);
  if (!body || !operations.has(body.operation)
    || [body.start, body.end].some((date) => date !== undefined && !validDate(date))
    || (body.start && body.end && body.start > body.end)
    || (body.gig_id !== undefined && (typeof body.gig_id !== "string" || !uuid.test(body.gig_id)))
    || (body.filter !== undefined && !filters.has(body.filter))
    || [body.company, body.search].some((value) => value !== undefined && (typeof value !== "string" || value.length > 200))) {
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
