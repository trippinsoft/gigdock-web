import Link from "next/link";
import { createSupabaseServer } from "@/lib/supabase-server";
import type { HostedSolution } from "@/lib/hosted-solutions";
import { CopyShareLink } from "./HostedForms";
import { removeHosted, toggleHostedShare } from "./hosted-actions";

export default async function HostedSolutions({ creator = false }: { creator?: boolean }) {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("platform_list_hosted_solutions");
  if (error) return <p className="mt-10">Hosted solutions are unavailable.</p>;
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold">{creator ? "Your drafts" : "My solutions"}</h2>
      <ul className="mt-3 space-y-3">
        {((data ?? []) as HostedSolution[]).filter((item) => item.is_creator === creator).map((item) => (
          <li key={item.id} className="rounded-xl border border-current/20 p-4">
            <Link href={`/workspace/${creator ? "builder" : "hosted"}/${item.id}`} className="font-semibold underline">{item.title}</Link>
            <p className="mt-1 text-sm opacity-75">{item.description}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              {item.is_creator ? (
                <>
                  <form action={toggleHostedShare.bind(null, item.id, !item.share_key)}>
                    <button className="underline">{item.share_key ? "Disable share link" : "Enable share link"}</button>
                  </form>
                  {item.share_key && (
                    <>
                      <Link href={`/share/${item.share_key}`} className="underline" prefetch={false}>Open share page</Link>
                      <CopyShareLink path={`/share/${item.share_key}`} />
                    </>
                  )}
                </>
              ) : (
                <form action={removeHosted.bind(null, item.id)}>
                  <button className="underline">Remove from Workspace</button>
                </form>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
