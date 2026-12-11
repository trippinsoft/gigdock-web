import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase-server";

type Usage = {
  experience: "assistant" | "builder"; funding: "external" | "gigdock";
  provider: string; model: string; operation: string; calls: number; finalized: number;
  input_tokens: number | null; output_tokens: number | null; cached_tokens: number | null;
  estimated_cost_usd: number | null; calls_with_cost: number;
};

export default async function AiUsagePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const params = await searchParams;
  const month = params.month && /^20\d{2}-(0[1-9]|1[0-2])$/.test(params.month) ? params.month : new Date().toISOString().slice(0, 7);
  const supabase = await createSupabaseServer();
  if ((await supabase.rpc("platform_can_access_workspace")).data !== true) notFound();
  const result = await supabase.rpc("platform_ai_usage_report", { p_period: month + "-01" });
  const rows = (result.data ?? []) as Usage[];
  return <section className="mx-auto max-w-5xl space-y-5">
    <Link className="underline" href="/workspace">Workspace</Link>
    <h1 className="text-2xl font-semibold">AI usage</h1>
    <form className="flex flex-wrap items-end gap-2">
      <label>Month (UTC)<input className="block rounded border border-current/25 p-2" type="month" name="month" defaultValue={month} required /></label>
      <button className="rounded border border-current/25 px-3 py-2">Apply</button>
    </form>
    {result.error ? <p role="alert">Usage couldn’t load.</p> : ["assistant", "builder"].map(experience => {
      const entries = rows.filter(row => row.experience === experience);
      return <section key={experience} className="space-y-2">
        <h2 className="text-lg font-semibold">{experience === "assistant" ? "Assistant" : "Builder"}</h2>
        {entries.length === 0 ? <p>No usage recorded this month.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm [&_td]:px-2 [&_th]:px-2">
          <thead><tr>{["Model", "Operation", "Funding", "Calls", "Input tokens", "Output tokens", "Cached tokens", "Provider cost USD"].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{entries.map(row => <tr key={JSON.stringify([row.provider,row.model,row.funding,row.operation])} className="border-t border-current/20">
            <td>{row.provider}/{row.model}</td><td>{row.operation.replaceAll("_"," ")}</td><td>{row.funding === "external" ? "External" : "GigDock"}</td>
            <td>{row.calls}{row.finalized !== row.calls ? ` (${row.finalized} finalized)` : ""}</td>
            <td>{row.input_tokens?.toLocaleString() ?? "—"}</td><td>{row.output_tokens?.toLocaleString() ?? "—"}</td><td>{row.cached_tokens?.toLocaleString() ?? "—"}</td>
            <td>{row.estimated_cost_usd === null ? "Unavailable" : `$${row.estimated_cost_usd.toFixed(6)} (${row.calls_with_cost}/${row.calls} calls)`}</td>
          </tr>)}</tbody>
        </table></div>}
      </section>;
    })}
  </section>;
}
