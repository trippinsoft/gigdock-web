import type { ReadPlan } from "./assistant-reads";

export type MonthlyEarnings = { date: string; gross: number };

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const month = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export function monthLabel(date: string) {
  return month.format(new Date(date + "T00:00:00Z"));
}

export function periodLabel(plan: ReadPlan) {
  if (!plan.start && !plan.end) return "All time";
  if (!plan.start) return `Through ${day.format(new Date(plan.end! + "T00:00:00Z"))}`;
  if (!plan.end) return `Since ${day.format(new Date(plan.start + "T00:00:00Z"))}`;
  if (plan.start.endsWith("-01-01") && plan.end === plan.start.slice(0, 4) + "-12-31") return plan.start.slice(0, 4);
  if (plan.start.endsWith("-01") && plan.end.slice(0, 7) === plan.start.slice(0, 7) &&
      new Date(plan.end + "T23:59:59Z").getUTCDate() ===
      new Date(Date.UTC(Number(plan.start.slice(0, 4)), Number(plan.start.slice(5, 7)), 0)).getUTCDate()) return monthLabel(plan.start);
  return `${day.format(new Date(plan.start + "T00:00:00Z"))} – ${day.format(new Date(plan.end + "T00:00:00Z"))}`;
}

export function bestMonthAnswer(months: MonthlyEarnings[], period: string) {
  if (!months.length) return `No earnings were recorded for ${period}.`;
  const highest = Math.max(...months.map((row) => row.gross));
  const winners = months.filter((row) => row.gross === highest).map((row) => monthLabel(row.date));
  if (winners.length === 1) return `Your highest-earning month was ${winners[0]} at ${usd.format(highest)} gross.`;
  return `${new Intl.ListFormat("en-US").format(winners)} tied at ${usd.format(highest)} gross each.`;
}

/** Check explicit USD amounts without enforcing the model's phrasing or formatting. */
export function hasSupportedDollarAmounts(answer: string, facts: string[]) {
  const amounts = (text: string) => Array.from(
    text.matchAll(/(-?)(?:\$|\bUSD\s+)(-?)\s*(\d[\d,]*(?:\.\d+)?)(?![\d]|\.\d)/gi),
    ([, leadingSign, trailingSign, digits]) => Number(digits.replaceAll(",", "")) * (leadingSign || trailingSign ? -1 : 1),
  );
  const known = new Set(facts.flatMap(amounts));
  return amounts(answer).every((amount) => known.has(amount));
}
