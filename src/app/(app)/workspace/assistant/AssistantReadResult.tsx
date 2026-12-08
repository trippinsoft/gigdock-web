import Link from "next/link";
import { money } from "@/lib/format";
import type { ReadPlan } from "@/lib/assistant-reads";

type DateDetail = { date: string; reason?: string; status?: string; status_label?: string; hours?: number | null; earned?: number };
type GigRow = {
  id?: string; gig_id?: string; title: string; company?: string | null; payroll_company?: string | null;
  project?: string | null; gross_earned?: number; received?: number; outstanding?: number; dates?: DateDetail[];
};
export type ReadResult = {
  gross_earned?: number; received?: number; outstanding?: number; days_worked?: number; worked_days?: number;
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

export default function AssistantReadResult({ result, plan, onGig, busy }: {
  result: ReadResult; plan: ReadPlan; onGig: (id: string, title: string) => void; busy: boolean;
}) {
  if (result.error) return <p>{result.message ?? "GigDock couldn’t find a matching record."}</p>;
  const title = result.title ?? plan.company ??
    (plan.operation === "list_gigs" ? "Matching gigs" : plan.operation === "get_outstanding" ? "Outstanding balances" : "Earnings summary");
  const period = plan.start || plan.end ? `${plan.start ?? "Beginning"} through ${plan.end ?? "today"}` : "All time";
  const metrics = [
    ["Gross earned", result.gross_earned, true], ["Gross received", result.received, true],
    ["Outstanding", result.outstanding, true], ["Days worked", result.days_worked ?? result.worked_days, false],
    ["Gigs", result.gig_count, false], ["Average per day", result.avg_per_day, true],
  ] as const;
  const rows = result.items ?? result.gigs;
  return (
    <article className="space-y-3">
      <h2 className="font-semibold">{title}</h2>
      {plan.operation !== "list_gigs" && <p className="text-sm opacity-75">{period}{result.includes_archived ? " · Includes archived gigs" : ""}</p>}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {metrics.map(([label, value, currency]) => value != null && (
          <div key={label} className="rounded-md border border-current/15 p-3">
            <dt className="text-xs opacity-75">{label}</dt><dd className="font-medium">{currency ? money(value) : value}</dd>
          </div>
        ))}
      </dl>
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
