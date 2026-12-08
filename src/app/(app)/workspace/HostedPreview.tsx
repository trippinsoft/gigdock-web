import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { hostedIdPattern, type HostedSolution } from "@/lib/hosted-solutions";
import { createSupabaseServer } from "@/lib/supabase-server";

type Balance = { work_id: string; title: string; company: string | null; remaining: number };
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export type HostedPreviewProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ after?: string }>;
};

export async function HostedPreview({ params, searchParams, builder = false }: HostedPreviewProps & { builder?: boolean }) {
  const [{ id }, { after }] = await Promise.all([params, searchParams]);
  if (!hostedIdPattern.test(id)) notFound();
  const supabase = await createSupabaseServer();
  const { data: solutions } = await supabase.rpc("platform_list_hosted_solutions");
  const item = ((solutions ?? []) as HostedSolution[]).find((entry) => entry.id === id);
  if (!item || (builder && !item.is_creator)) notFound();
  const cursor = after && hostedIdPattern.test(after) ? after : null;
  if (item.is_creator && !builder) redirect(`/workspace/builder/${id}${cursor ? `?after=${cursor}` : ""}`);
  const { data, error } = await supabase.rpc("platform_hosted_collections", {
    p_instance_id: id, p_after: cursor,
  });
  if (error?.code === "42501") notFound();
  const balances = (data ?? []) as Balance[];
  return (
    <main className="mx-auto max-w-4xl px-5 py-8 md:py-12">
      <Link href={builder ? "/workspace/builder" : "/workspace"} className="text-sm underline">{builder ? "GigDock Builder" : "Workspace"}</Link>
      <h1 className="mt-4 text-3xl font-semibold">{item.title}</h1>
      <p className="mt-2">{item.description}</p>
      <h2 className="mt-8 text-xl font-semibold">Outstanding balances</h2>
      {error ? <p className="mt-3">Balances are unavailable.</p> : balances.length === 0 ? (
        <p className="mt-3">{after ? "No further balances." : "You have no outstanding balances."}</p>
      ) : (
        <ul className="mt-3 divide-y divide-current/20">
          {balances.map((balance) => (
            <li key={balance.work_id} className="flex justify-between gap-4 py-3">
              <div><p>{balance.title}</p>{balance.company && <p className="text-sm opacity-75">{balance.company}</p>}</div>
              <span>{dollars.format(balance.remaining)}</span>
            </li>
          ))}
        </ul>
      )}
      {balances.length === 100 && <Link className="underline" href={`?after=${balances[99].work_id}`}>Next page</Link>}
    </main>
  );
}
