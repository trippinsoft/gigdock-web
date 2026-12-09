import Link from "next/link";
import { money } from "@/lib/format";
import { bestMonthAnswer, monthLabel, periodLabel, type MonthlyEarnings } from "@/lib/assistant-answer";
import type { ReadPlan } from "@/lib/assistant-reads";

type DateDetail = { date: string; reason?: string; status?: string; status_label?: string; hours?: number | null; earned?: number };
type GigRow = {
  id?: string; gig_id?: string; title: string; company?: string | null; payroll_company?: string | null;
  project?: string | null; gross_earned?: number; received?: number; outstanding?: number; dates?: DateDetail[];
};
export type ReadResult = {
  months?: MonthlyEarnings[]; gross_earned?: number; received?: number; outstanding?: number; days_worked?: number; worked_days?: number;
  gig_count?: number; avg_per_day?: number; gigs?: GigRow[]; items?: GigRow[]; dates?: DateDetail[];
  title?: string; error?: string; message?: string; includes_archived?: boolean;
};

function DateBreakdown({ dates }: { dates: DateDetail[] }) {
  return (
    <ul className="mt-2 divide-y divide-current/15 text-sm">
      {dates.map((date) => (
        <li key={date.date} className="py-2">
          <p>{date.date} · {date.status_label ?? date.status}{date.hours != null ? ` · ${date.hours} h` : ""}{date.earned != null ? ` · ${money(date.earned)}` : ""}</p>
          {date.reason && <p className="opacity-75">{date.reason}</p>}
        </li>
      ))}
    </ul>
  );
}

export function answerFact(plan: ReadPlan, result: ReadResult) {
  const period = periodLabel(plan);
  if (result.error) return "GigDock could not find a matching record.";
  if (result.months) return bestMonthAnswer(result.months, period);
  if (plan.focus === "gigs" && result.gig_count != null)
    return `You worked ${result.gig_count} ${result.gig_count === 1 ? "gig" : "gigs"} in ${period}.`;
  if (plan.focus === "received" && result.received != null) return `You received ${money(result.received)} gross (${period}).`;
  if (plan.operation === "get_outstanding" && result.outstanding != null)
    return `You have ${money(result.outstanding)} outstanding (${period}).`;
  if (result.gross_earned != null) return `You earned ${money(result.gross_earned)} gross (${plan.company ?? result.title ?? period}).`;
  const rows = result.items ?? result.gigs;
  return rows ? `${rows.length} matching ${rows.length === 1 ? "gig" : "gigs"}.` : "No matching results.";
}

export function EarningsComparison({ entries }: { entries: { plan: ReadPlan; result: ReadResult }[] }) {
  const periods = entries.filter(({ plan, result }) => plan.operation === "get_earnings" && !result.error);
  if (periods.length < 2) return null;
  return (
    <table className="w-full table-fixed text-left text-sm">
      <thead><tr className="border-b border-current/20"><th scope="col" className="pb-2">Period</th><th scope="col" className="pb-2 text-right">Result</th></tr></thead>
      <tbody>{periods.map(({ plan, result }, index) => (
        <tr key={index} className="border-b border-current/10">
          <th scope="row" className="py-2 font-normal">{periodLabel(plan)}</th>
          <td className="py-2 text-right tabular-nums">{plan.focus === "gigs" ? `${result.gig_count ?? 0} gigs` :
            plan.focus === "received" ? `${money(result.received)} received` : `${money(result.gross_earned)} earned`}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}

export default function AssistantReadResult({ result, plan, onGig, busy, compact = false, narrated = false }: {
  result: ReadResult; plan: ReadPlan; onGig: (id: string, title: string) => void; busy: boolean; compact?: boolean; narrated?: boolean;
}) {
  if (result.error) return <p>{result.message ?? "GigDock couldn’t find a matching record."}</p>;
  const metrics = [
    ["Gross earned", result.gross_earned, true], ["Gross received", result.received, true],
    ["Outstanding", result.outstanding, true], ["Days worked", result.days_worked ?? result.worked_days, false],
    ["Gigs", result.gig_count, false], ["Average per day", result.avg_per_day, true],
  ] as const;
  const rows = result.items ?? result.gigs;
  return (
    <article className="space-y-3">
      {!compact && !narrated && <p className="font-medium">{answerFact(plan, result)}</p>}
      {narrated && <details className="text-sm">
        <summary className="cursor-pointer underline">Verified result</summary>
        <p className="mt-2">{answerFact(plan, result)}</p>
      </details>}
      {!!result.months?.length && <details className="text-sm">
        <summary className="cursor-pointer underline">Monthly breakdown</summary>
        <ul className="mt-2 divide-y divide-current/15">{result.months.map(row => <li key={row.date} className="flex justify-between gap-3 py-2"><span>{monthLabel(row.date)}</span><span>{money(row.gross)}</span></li>)}</ul>
      </details>}
      {metrics.some(([, value]) => value != null) && <details className="text-sm">
        <summary className="cursor-pointer underline">{compact ? `${periodLabel(plan)} details` : "Details"}</summary>
        <dl className="mt-2 divide-y divide-current/15">
          {metrics.map(([label, value, currency]) => value != null && (
            <div key={label} className="flex justify-between gap-3 py-1">
              <dt>{label}</dt><dd className="tabular-nums">{currency ? money(value) : value}</dd>
            </div>
          ))}
        </dl>
      </details>}
      {result.dates && <DateBreakdown dates={result.dates} />}
      {rows && (rows.length === 0 ? <p className="text-sm">No matching gigs.</p> : (
        <ul className="divide-y divide-current/15">
          {rows.map((gig) => {
            const id = gig.id ?? gig.gig_id;
            return (
              <li key={id ?? gig.title} className="py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  {id ? <Link className="font-medium underline" href={`/gigs/${id}`}>{gig.title}</Link> : <span>{gig.title}</span>}
                  {id && <button type="button" className="text-sm underline" disabled={busy} onClick={() => onGig(id, gig.title)}>Explain pay</button>}
                </div>
                {[gig.company, gig.payroll_company, gig.project].filter(Boolean).length > 0 &&
                  <p className="text-sm opacity-75">{[gig.company, gig.payroll_company, gig.project].filter(Boolean).join(" · ")}</p>}
                <p className="text-sm">
                  {gig.gross_earned != null && <span className="mr-3">{money(gig.gross_earned)} earned</span>}
                  {gig.received != null && <span className="mr-3">{money(gig.received)} received</span>}
                  {gig.outstanding != null && <span>{money(gig.outstanding)} outstanding</span>}
                </p>
                {!!gig.dates?.length && <details className="mt-2"><summary className="cursor-pointer text-sm">Work dates</summary><DateBreakdown dates={gig.dates} /></details>}
              </li>
            );
          })}
        </ul>
      ))}
    </article>
  );
}
