import { hasSupportedDollarAmounts } from "@/lib/assistant-answer";
import { parseAssistantPlan, validAssistantRead } from "@/lib/assistant-reads";
import { createSupabaseServer } from "@/lib/supabase-server";

const instruction = `Translate a GigDock user's work-data question into JSON: {"plans":[...],"clarification":"optional brief follow-up"}.
Use only the reads needed to answer, up to four. Do not add unrelated checks or narrate what you will do. Supported plans and argument keys:
- {"operation":"list_payment_receipts","start":"YYYY-MM-DD","end":"YYYY-MM-DD"} for individual receipts, exact amounts and dates, or payment history. Both dates are required. Use the requested period or inherit it from the previous payment query. Default to current calendar year when no period is known. When the question asks for receipt details, use this instead of an earnings summary.
- {"operation":"get_earnings","start":"YYYY-MM-DD","end":"YYYY-MM-DD"} for gross earnings. Add "focus":"received" for cash received or "focus":"gigs" to count distinct gigs worked. A worked-gig count never needs payment data.
- {"operation":"get_best_month","start":"YYYY-MM-DD","end":"YYYY-MM-DD"} for highest earning month in a calendar year. Use one plan for the full year. If no year specified use current calendar year.
- {"operation":"get_outstanding","start":"YYYY-MM-DD","end":"YYYY-MM-DD"} for amounts still owed.
- {"operation":"get_earnings_by_company","company":"name or gig title","start":"YYYY-MM-DD","end":"YYYY-MM-DD"} for pay by company, client or gig name.
- {"operation":"list_gigs","search":"title or company","filter":"payments_due|missing_payment|missing_dates"} for gig discovery.
- {"operation":"get_gig_financials","gig_id":"known UUID"} for a gig's pay breakdown. If the user names a gig without an ID, use get_earnings_by_company.
Dates are optional and inclusive. Omit unknown optional fields. Resolve relative dates using the supplied local date. A month comparison needs two ordered plans with inclusive dates. Use the most relevant previous plan for a follow-up. For a partial or unsupported request, explain briefly what still needs clarification. If no supported read can help, return an empty plans array and a brief question or describe what is supported. Do not invent IDs or return figures. You cannot create, change, or delete records. Never return code or prose outside the JSON object.`;

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "gigdock-v2"
    || process.env.NEXT_PUBLIC_SUPABASE_URL !== "https://ztktayggiadnnbxbrigw.supabase.co") {
    return reply(404, { error: "pilot_disabled" });
  }
  const url = new URL(request.url);
  if (request.headers.get("origin") !== `https://${request.headers.get("host") ?? url.host}`) {
    return reply(403, { error: "invalid_origin" });
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reply(415, { error: "expected_json" });

  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > 3200) return reply(400, { error: "request_too_long" });
  const content: unknown = await new Response(raw).json().catch(() => null);
  if (!content || typeof content !== "object" || !("prompt" in content) || typeof content.prompt !== "string"
    || !content.prompt.trim() || content.prompt.length > 500) return reply(400, { error: "invalid_prompt" });
  const facts = "facts" in content ? content.facts : undefined;
  if (facts !== undefined && (!Array.isArray(facts) || !facts.length || facts.length > 4 ||
      facts.some((fact) => typeof fact !== "string" || fact.length > 260))) return reply(400, { error: "invalid_facts" });
  const previous = "previous" in content && Array.isArray(content.previous) ? content.previous.filter(validAssistantRead).slice(-4) : [];
  const localDate = "today" in content && typeof content.today === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(content.today)
    ? content.today : new Date().toISOString().slice(0, 10);

  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return reply(401, { error: "authentication_required" });
  const credential = process.env.VERCEL_OIDC_TOKEN || request.headers.get("x-vercel-oidc-token");
  if (!credential) return reply(503, { error: "model_unavailable" });
  const payload = JSON.stringify({
    model: "anthropic/claude-haiku-4.5", max_tokens: 420, temperature: 0,
    messages: [
      { role: "system", content: facts ? "Answer the question naturally using the facts provided. Choose whatever length and format best answer the question. Use the supplied facts for financial claims and say when the facts do not answer part of the question." : instruction },
      { role: "user", content: JSON.stringify(facts ? { question: content.prompt, facts } : { question: content.prompt, previous, localDate }) },
    ],
  });
  if (Buffer.byteLength(payload, "utf8") > 6000) return reply(400, { error: "request_too_long" });

  const reserved = await supabase.rpc("platform_reserve_assistant_pilot_call");
  if (reserved.error) return reply(reserved.error.code === "42501" ? 403 : 503, { error: "pilot_unavailable" });
  if (reserved.data !== true) return reply(429, { error: "pilot_limit_reached" });

  try {
    const response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST", signal: AbortSignal.timeout(12000), cache: "no-store",
      headers: { Authorization: `Bearer ${credential}`, "Content-Type": "application/json" },
      body: payload,
    });
    if (!response.ok) return reply(503, { error: "model_unavailable" });
    const output = await response.json();
    const text = output.choices?.[0]?.message?.content;
    if (facts) {
      return typeof text === "string" && text.trim() && hasSupportedDollarAmounts(text, facts)
        ? reply(200, { answer: text.trim() })
        : reply(422, { error: "unverified_answer" });
    }
    const plan = typeof text === "string" ? parseAssistantPlan(text) : null;
    return plan ? reply(200, plan) : reply(503, { error: "model_unavailable" });
  } catch {
    return reply(503, { error: "model_unavailable" });
  }
}
