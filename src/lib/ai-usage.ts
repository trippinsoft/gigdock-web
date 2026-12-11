export function readGatewayUsage(value: unknown) {
  const usage = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const details = usage.prompt_tokens_details && typeof usage.prompt_tokens_details === "object"
    ? usage.prompt_tokens_details as Record<string, unknown> : {};
  const tokens = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 2147483647 ? n : null;
  return {
    p_input: tokens(usage.prompt_tokens),
    p_output: tokens(usage.completion_tokens),
    p_cached: tokens(details.cached_tokens),
    p_cost: typeof usage.cost === "number" && Number.isFinite(usage.cost) && usage.cost >= 0 && usage.cost < 100000000
      ? usage.cost : null,
  };
}
