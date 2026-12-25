import { createSupabaseAnon } from "@/lib/oauth";
import { locationTools, platformOperations, validPlatformInput } from "@/lib/platform-operations";

const tools = Object.entries({ ...platformOperations, ...locationTools }).flatMap(([name, spec]) =>
  "externalRpc" in spec ? [{ name, spec }] : [],
);
const protocolVersions = ["2025-11-25", "2025-06-18", "2025-03-26"];

function reply(payload: object, status = 200) {
  return Response.json(payload, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return reply({ error: "invalid_origin" }, 403);
  const token = request.headers.get("authorization")?.match(/^Bearer (gdp_[a-f0-9]{64})$/i)?.[1];
  if (!token) return reply({ error: "solution_token_required" }, 401);

  const message = await request.json().catch(() => null);
  if (!message || message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return reply({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } }, 400);
  }
  const { id, method, params } = message;
  if (id === undefined) return new Response(null, { status: 202 });
  const success = (result: object) => reply({ jsonrpc: "2.0", id, result });
  const error = (code: number, description: string) =>
    reply({ jsonrpc: "2.0", id, error: { code, message: description } });

  let scopes: string[] = [];
  if (method === "initialize" || method === "tools/list") {
    const { data, error: failure } = await createSupabaseAnon().rpc("platform_solution_scopes", { p_token: token });
    if (failure) return reply({ error: "operation_failed" }, 500);
    if (!Array.isArray(data) || !data.length) return reply({ error: "invalid_solution_token" }, 401);
    scopes = data;
  }

  switch (method) {
    case "initialize":
      return success({
        protocolVersion: protocolVersions.includes(params?.protocolVersion) ? params.protocolVersion : protocolVersions[0],
        capabilities: { tools: {} },
        serverInfo: { name: "gigdock-platform", version: "1.0.0" },
      });
    case "ping":
      return success({});
    case "tools/list":
      return success({
        tools: tools.filter(({ spec }) => scopes.includes(spec.scope)).map(({ name, spec }) => ({
          name,
          description: `${spec.description} Requires ${spec.scope}.`,
          inputSchema: spec.input,
        })),
      });
    case "tools/call": {
      const tool = tools.find(({ name }) => name === params?.name);
      const input: unknown = params?.arguments ?? {};
      if (!tool || !input || typeof input !== "object" || Array.isArray(input) ||
          !validPlatformInput(input as Record<string, unknown>, tool.spec.input)) {
        return error(-32602, "Unknown tool or invalid arguments");
      }
      if (tool.name === "set_work_location") {
        const values = input as Record<string, unknown>;
        if ((values.target === "day") !== Object.hasOwn(values, "work_date_id") ||
            (values.action === "set") !== Object.hasOwn(values, "location") ||
            (typeof values.location === "string" && !values.location.trim()) ||
            !String(values.request_key).trim()) return error(-32602, "Invalid location target or action");
      }
      const args = Object.fromEntries(Object.entries(input).map(([key, value]) => [`p_${key}`, value]));
      const { data, error: failure } = await createSupabaseAnon().rpc(tool.spec.externalRpc, { ...args, p_token: token });
      if (failure) {
        const message = failure.code === "42501" ? "Solution access denied" : "Operation failed";
        return success({ isError: true, content: [{ type: "text", text: message }] });
      }
      return success({ content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: { data } });
    }
    default:
      return error(-32601, "Method not found");
  }
}
