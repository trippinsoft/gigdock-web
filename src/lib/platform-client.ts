import type { platformOperations } from "./platform-operations";

export async function callPlatform<T>(
  operation: keyof typeof platformOperations,
  input: Record<string, unknown> = {},
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api/platform/v1/${operation}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message = body?.error?.replaceAll("_", " ") ?? "request failed";
    throw new Error(`GigDock API: ${message}.`);
  }
  return body.data as T;
}

export async function listPlatformRows<T>(
  operation: keyof typeof platformOperations,
  cursorKey: keyof T,
  input: Record<string, unknown> = {},
  signal?: AbortSignal,
): Promise<T[]> {
  const rows: T[] = [];
  let after: string | undefined;
  for (;;) {
    const page = await callPlatform<T[]>(operation, { ...input, after }, signal);
    rows.push(...page);
    if (page.length < 100) return rows;
    const cursor = page.at(-1)?.[cursorKey];
    if (typeof cursor !== "string" || cursor === after) throw new Error("GigDock API returned an invalid page cursor.");
    after = cursor;
  }
}
