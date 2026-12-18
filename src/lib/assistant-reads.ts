export type ReadPlan = {
  operation: "list_payment_receipts" | "get_best_month" | "get_earnings" | "get_earnings_by_company" | "get_gig_financials" | "list_gigs" | "get_outstanding";
  focus?: "gigs" | "received";
  start?: string;
  end?: string;
  company?: string;
  gig_id?: string;
  search?: string;
  filter?: "payments_due" | "missing_payment" | "missing_dates";
};

const allowedFields = {
  get_best_month: ["start", "end"],
  list_payment_receipts: ["start", "end"],
  get_earnings: ["start", "end", "focus"],
  get_earnings_by_company: ["start", "end", "company"],
  get_gig_financials: ["gig_id"],
  list_gigs: ["search", "filter"],
  get_outstanding: ["start", "end"],
} as const;
const filters = new Set(["payments_due", "missing_payment", "missing_dates"]);

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

export function validAssistantRead(value: unknown): value is ReadPlan {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const plan = value as Record<string, unknown> & { operation?: unknown };
  if (typeof plan.operation !== "string" || !Object.hasOwn(allowedFields, plan.operation)) return false;
  const operation = plan.operation as ReadPlan["operation"];
  const fields: readonly string[] = allowedFields[operation];
  for (const [key, item] of Object.entries(plan)) {
    if (key === "operation") continue;
    if (!fields.includes(key) || typeof item !== "string" || !item.trim() || item.length > 200) return false;
    if ((key === "start" || key === "end") && !validDate(item)) return false;
    if (key === "focus" && item !== "gigs" && item !== "received") return false;
    if (key === "filter" && !filters.has(item)) return false;
    if (key === "gig_id" && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(item)) return false;
  }
  if (operation === "list_payment_receipts" && (!plan.start || !plan.end)) return false;
  if (operation === "get_best_month" && (!plan.start || !plan.end ||
      Date.parse(String(plan.end)) - Date.parse(String(plan.start)) > 366 * 86400000)) return false;
  if (operation === "get_gig_financials" && !plan.gig_id) return false;
  if (operation === "get_earnings_by_company" && (typeof plan.company !== "string" || plan.company.trim().length < 2)) return false;
  return typeof plan.start !== "string" || typeof plan.end !== "string" || plan.start <= plan.end;
}

export function parseAssistantPlan(text: string): { plans: ReadPlan[]; clarification?: string } | null {
  try {
    const value = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""));
    if (!value || !Array.isArray(value.plans) || value.plans.length > 4 || !value.plans.every(validAssistantRead)) return null;
    const clarification = typeof value.clarification === "string" ? value.clarification.trim().slice(0, 240) : undefined;
    if (!value.plans.length && !clarification) return null;
    return { plans: value.plans, clarification };
  } catch {
    return null;
  }
}

const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

function dateString(year: number, month: number, day: number) {
  return [String(year), String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
}

function dateWindow(text: string, today: Date): Pick<ReadPlan, "start" | "end"> | undefined {
  if (/\b(?:all[ -]time|ever)\b/i.test(text)) return {};
  const dates = text.match(/\b\d{4}-\d{2}-\d{2}\b/g);
  if (dates?.length) {
    if (dates.length > 1) return { start: dates[0], end: dates[1] };
    if (/\b(?:before|until|through|by)\b/i.test(text)) return { end: dates[0] };
    if (/\b(?:since|after|from)\b/i.test(text)) return { start: dates[0] };
    return { start: dates[0], end: dates[0] };
  }
  const year = today.getFullYear();
  if (/\b(?:last|this) week\b/i.test(text)) {
    const monday = new Date(year, today.getMonth(), today.getDate() - (today.getDay() + 6) % 7 - 7 * Number(/last week/i.test(text)));
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    const format = (date: Date) => dateString(date.getFullYear(), date.getMonth() + 1, date.getDate());
    return { start: format(monday), end: format(sunday) };
  }
  const explicitYear = text.match(/\b(?:19|20)\d{2}\b/)?.[0];
  const explicitMonth = months.findIndex((month) => new RegExp(`\\b${month}\\b`, "i").test(text));
  if (/\b(?:last|this) month\b/i.test(text) || explicitMonth >= 0) {
    const first = explicitMonth >= 0 ? new Date(Number(explicitYear ?? year), explicitMonth, 1) :
      new Date(year, today.getMonth() - Number(/last month/i.test(text)), 1);
    const month = first.getMonth();
    const y = first.getFullYear();
    return { start: dateString(y, month + 1, 1), end: dateString(y, month + 1, new Date(y, month + 1, 0).getDate()) };
  }
  if (/\bthis year\b/i.test(text) || /\blast year\b/i.test(text) || explicitYear) {
    const selected = Number(explicitYear ?? year - Number(/last year/i.test(text)));
    return { start: dateString(selected, 1, 1), end: dateString(selected, 12, 31) };
  }
  return undefined;
}

export function directAssistantRead(prompt: string, today = new Date(), previous?: ReadPlan): ReadPlan | undefined {
  const window = dateWindow(prompt, today);
  const year = today.getFullYear();
  const range = { start: `${year}-01-01`, end: `${year}-12-31` };
  const receiptDetails = /\b(?:payments?|receipts?)\b/i.test(prompt) &&
    /\b(?:exact|individual|itemiz\w*|dates?|when|history|breakdown|list|details?)\b/i.test(prompt);
  const priorReceipts = previous && (previous.operation === "list_payment_receipts" ||
    (previous.operation === "get_earnings" && previous.focus === "received"));
  const followUp = /^\s*(?:(?:show|give) me (?:the )?)?(?:details|payment dates|when(?: exactly)?|break (?:it|that) down)[?!.]*\s*$/i.test(prompt);
  if ((receiptDetails || (priorReceipts && followUp)) &&
    !/\b(?:then|also|versus|compare|for|from)\b/i.test(prompt) &&
    !/\band\s+(?!when\b|dates?\b|how much\b)/i.test(prompt)) {
    return {
      operation: "list_payment_receipts",
      start: window?.start ?? (window?.end ? "1900-01-01" : priorReceipts ? previous.start : undefined) ?? range.start,
      end: window?.end ?? (window?.start ? dateString(year, today.getMonth() + 1, today.getDate()) : priorReceipts ? previous.end : undefined) ?? range.end,
    };
  }
  if (/\b(?:and|also|then|or|versus)\b/i.test(prompt)) return;
  if (/\bmonth\b/i.test(prompt) && /\b(?:most|highest|best|top)\b/i.test(prompt)
    && /\b(?:made|make|earn\w*|income)\b/i.test(prompt)) {
    if (/\b(?:all[ -]time|ever)\b/i.test(prompt)) return;
    return { operation: "get_best_month", ...range, ...window };
  }
  if (/\b(?:how many|count)\b.*\b(?:gigs|jobs)\b.*\bwork\w*\b/i.test(prompt)
    && !/\b(?:for|from|with|at)\b/i.test(prompt)) {
    return { operation: "get_earnings", focus: "gigs", ...(window ?? range) };
  }
}

export function planAssistantRead(prompt: string, previous?: ReadPlan, today = new Date()): ReadPlan[] {
  const comparison = /\bcompare\b/i.test(prompt)
    ? /\s+(?:versus|vs\.?|compared (?:with|to)|and)\s+/i
    : /\s+(?:versus|vs\.?|compared (?:with|to))\s+/i;
  const fragments = prompt.split(comparison);
  const direct = directAssistantRead(prompt, today, previous);
  if (direct) return [direct];
  const plans: ReadPlan[] = [];
  for (const fragment of fragments.slice(0, 2)) {
    const text = fragment.trim().replace(/[?!.]+$/, "");
    const context = plans[0] ?? previous;
    const window = dateWindow(text.replace(/["“][^"”]+["”]/g, ""), today);
    const quoted = text.match(/["“]([^"”]+)["”]/)?.[1]?.trim();
    const search = quoted ?? text.match(/\b(?:matching|named|called|for|from|with|at)\s+(.+?)(?=\s+(?:this|last) (?:week|month|year)\b|\s+(?:in|during)\s+(?:19|20)\d{2}\b|$)/i)?.[1]?.trim();
    const named = quoted ?? (search && !dateWindow(search, today) && !/^(?:me|my gigs|my work)$/i.test(search) ? search : undefined);
    const isFollowUp = /^(?:and|what about|how about)\b/i.test(text);
    const filter = /\bmissing (?:pay(?:ment)?|compensation)\b/i.test(text) ? "missing_payment"
      : /\bmissing (?:work )?dates\b/i.test(text) ? "missing_dates" : undefined;
    if (isFollowUp && named && context && ["get_earnings", "get_earnings_by_company"].includes(context.operation)) {
      plans.push({ operation: "get_earnings_by_company", start: context.start, end: context.end, company: named, ...window });
    } else if (context?.operation === "get_gig_financials" && /^(?:why|how was|break (?:it|that) down)\b/i.test(text)) {
      plans.push(context);
    } else if (filter || /\b(?:list|find|search|show)\b.*\b(?:gigs|jobs|work records)\b/i.test(text) && !/\b(?:owe|outstanding|unpaid|earnings)\b/i.test(text)) {
      plans.push({ operation: "list_gigs", filter, search: named });
    } else if (named && /\b(?:earn\w*|paid|pay|receiv\w*|financials|income)\b/i.test(text)) {
      plans.push({ operation: "get_earnings_by_company", company: named, ...window });
    } else if (/\b(?:outstanding|unpaid|owe(?:s|d)?|receivables)\b/i.test(text)) {
      plans.push({ operation: "get_outstanding", ...window });
    } else if (/\b(?:earn\w*|paid|pay|receiv\w*|income|made|(?:did|do)\s+(?:I|we)\s+make|gross|payments)\b/i.test(text)) {
      plans.push({ operation: "get_earnings", ...window });
    } else if (window && context && ["get_earnings", "get_earnings_by_company", "get_outstanding"].includes(context.operation)) {
      plans.push({ ...context, start: undefined, end: undefined, ...window });
    } else if (window && !context && fragments.length > 1) {
      plans.push({ operation: "get_earnings", ...window });
    }
  }
  return plans;
}
