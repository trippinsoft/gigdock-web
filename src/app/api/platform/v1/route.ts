import { platformOperations } from "@/lib/platform-operations";

export function GET() {
  return Response.json({
    version: "1",
    operations: Object.entries(platformOperations).map(([id, operation]) => ({
      id, description: operation.description, input: operation.input, output: operation.output,
      method: "POST", path: `/api/platform/v1/${id}`,
      authentication: "scope" in operation
        ? { session: true, bearerScope: operation.scope }
        : { session: true },
    })),
  });
}
