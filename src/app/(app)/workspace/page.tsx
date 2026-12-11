import { solutionListings } from "@/lib/solution-listings";
import SolutionListingHeader from "./SolutionListing";
import { WorkspaceAskAi } from "@/components/AskAiPanel";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase-server";
import { revokeSolution, setWorkspaceSolution } from "./actions";
import HostedSolutions from "./HostedSolutions";
import GrantForm from "./GrantForm";

type SolutionGrant = {
  grant_id: string;
  name: string;
  scopes: string[];
  expires_at: string;
  revoked_at: string | null;
};

type Activity = { solution_name: string; operation: string; target_id: string; happened_at: string };
const activityLabel: Record<string, string> = {
  create_hosted_solution: "Created a private solution draft",
  create_work: "Created work", set_work_date: "Saved a work date", record_payment: "Recorded a payment", update_payment: "Edited a payment",
};

export default async function WorkspacePage() {
  const supabase = await createSupabaseServer();
  const { data: access } = await supabase.rpc("platform_can_access_workspace");
  if (access !== true) notFound();
  const [grantResult, preferenceResult, activityResult] = await Promise.all([
    supabase.rpc("platform_list_solution_grants"),
    supabase.from("platform_workspace_preferences").select("solution_key,enabled"),
    supabase.rpc("platform_list_solution_activity"),
  ]);
  const disabled = new Set((preferenceResult.data ?? []).filter((row) => !row.enabled).map((row) => row.solution_key));
  const activity = (activityResult.data ?? []) as Activity[];
  const grants = ((grantResult.data ?? []) as SolutionGrant[]).filter(
    (grant) => !grant.revoked_at && new Date(grant.expires_at).getTime() > Date.now(),
  );
  return (
    <main className="mx-auto max-w-4xl px-5 py-8 md:py-12">
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Workspace</h1>
      {process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "gigdock-v2" && <WorkspaceAskAi />}
      <Link href="/workspace/assistant" className="mb-6 inline-block rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white">Open GigDock Assistant</Link>
      <Link href="/workspace/builder" className="mb-6 ml-3 inline-block rounded-md border border-current/25 px-4 py-2 text-sm font-medium">Create a solution</Link>
      <Link href="/workspace/freelance" className="mb-6 ml-3 inline-block rounded-md border border-current/25 px-4 py-2 text-sm font-medium">Freelance Projects</Link>
      <Link href="/workspace/ai-usage" className="mb-6 ml-3 inline-block text-sm underline">AI usage</Link>
      <h2 id="solution-library" className="mb-3 text-xl font-semibold">Solution Library</h2>
      <ul className="grid gap-4 sm:grid-cols-2">
        {solutionListings.map(listing => (
          <li key={listing.key} className="rounded-xl border border-current/20 p-5">
            <SolutionListingHeader listing={listing} />
            <p className="mt-2 text-sm opacity-75">{listing.description}</p>
            <div className="mt-4 flex items-center gap-4 text-sm">
              {!disabled.has(listing.key) && <Link href={listing.href} className="font-medium underline" aria-label={`Open ${listing.name}`}>Open</Link>}
              <Link className="underline" href={`/workspace/library/${listing.slug}`} aria-label={`About ${listing.name}`}>About</Link>
              {!preferenceResult.error && (
                <form action={setWorkspaceSolution}>
                  <input type="hidden" name="solution_key" value={listing.key} />
                  <input type="hidden" name="enabled" value={String(disabled.has(listing.key))} />
                  <button className="rounded-md border border-current/30 px-3 py-1.5" aria-label={`${disabled.has(listing.key) ? "Activate" : "Hide"} ${listing.name}`}>
                    {disabled.has(listing.key) ? "Activate" : "Hide"}
                  </button>
                </form>
              )}
            </div>
          </li>
        ))}
      </ul>
      <HostedSolutions />
      <section className="mt-10">
        <h2 className="text-xl font-semibold">External solution access</h2>
        {grantResult.error ? <p className="mt-3 text-sm">Solution access is unavailable.</p> : (
          <>
            {grants.length > 0 && (
              <ul className="mt-4 divide-y divide-current/15">
                {grants.map((grant) => (
                  <li key={grant.grant_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="font-medium">{grant.name}</p>
                      <p className="text-sm opacity-75">{grant.scopes.join(", ")}</p>
                    </div>
                    <form action={revokeSolution}>
                      <input type="hidden" name="grant_id" value={grant.grant_id} />
                      <button className="rounded-md border border-current/30 px-3 py-1.5 text-sm">Revoke access</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <GrantForm />
          </>
        )}
      </section>
      {activity.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Recent solution activity</h2>
          <ul className="mt-4 divide-y divide-current/15">
            {activity.map((event) => (
              <li key={`${event.operation}/${event.target_id}/${event.happened_at}`} className="py-3 text-sm">
                <span className="font-medium">{event.solution_name}</span>
                <span className="ml-2">{activityLabel[event.operation] ?? event.operation}</span>
                <time className="ml-2 opacity-75" dateTime={event.happened_at}>
                  {new Date(event.happened_at).toLocaleDateString("en-US", { timeZone: "UTC" })}
                </time>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
