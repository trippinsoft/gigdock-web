import { assistantPreview } from "@/lib/assistant-preview";
import { getToolLayout } from "@/lib/tool-layout";
import SolutionListingHeader from "./SolutionListing";
import { WorkspaceAskAi } from "@/components/AskAiPanel";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase-server";
import { revokeSolution, setWorkspaceSolution, moveItem } from "./actions";

import GrantForm, { PermissionEditor } from "./GrantForm";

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

function Controls({item, index, count}: {item:{key:string;name:string;enabled:boolean};index:number;count:number}) {
  return <div className="flex items-center gap-2 text-sm">
    <form action={setWorkspaceSolution}>
      <input type="hidden" name="solution_key" value={item.key} />
      <input type="hidden" name="enabled" value={String(!item.enabled)} />
      <button className="rounded-lg border px-3 py-2" aria-label={(item.enabled ? "Hide " : "Activate ")+item.name}>{item.enabled ? "Hide" : "Activate"}</button>
    </form>
    <form action={moveItem}>
      <input type="hidden" name="key" value={item.key}/>
      {[-1,1].map(step=><button key={step} name="move" value={step} disabled={index+step<0 || index+step>=count}
        aria-label={`Move ${item.name} ${step<0?"up":"down"}`} className="p-3 disabled:opacity-25">{step<0?"↑":"↓"}</button>)}
    </form>
  </div>;
}

export default async function WorkspacePage() {
  const supabase = await createSupabaseServer();
  const { data: access } = await supabase.rpc("platform_can_access_workspace");
  if (access !== true) notFound();
  const [grantResult, layout, activityResult] = await Promise.all([
    supabase.rpc("platform_list_solution_grants"),
    getToolLayout(),
    supabase.rpc("platform_list_solution_activity"),
  ]);
  if (!layout) return <p role="alert">Tool settings are unavailable. Please try again later.</p>;
  const activity = (activityResult.data ?? []) as Activity[];
  const grants = ((grantResult.data ?? []) as SolutionGrant[]).filter(
    (grant) => !grant.revoked_at && new Date(grant.expires_at).getTime() > Date.now(),
  );
  return (
    <section className="gd-tool max-w-6xl">
      <h1 className="mb-4 text-2xl font-bold tracking-tight">Tool Library</h1>
      {assistantPreview() && <WorkspaceAskAi />}
      <Link href="/workspace/assistant" className="mb-6 inline-block rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white">Open GigDock Assistant</Link>
      <Link href="/workspace/freelance" className="mb-6 ml-2 inline-block rounded-lg border border-zinc-200 bg-white dark:bg-zinc-900 dark:border-zinc-700 px-4 py-2 text-sm font-medium">Freelance Projects</Link>
      <Link href="/workspace/ai-usage" className="mb-6 ml-3 inline-block text-sm underline">AI usage</Link>
      <p className="mb-5 text-sm">Choose what appears in your navigation. Hiding a tool keeps your records and plan unchanged.</p>
      <h2 id="solution-library" className="mb-3 text-xl font-semibold">Tools</h2>
      <ul className="grid gap-4 sm:grid-cols-2">
        {layout.tools.map((listing,index) => (
          <li key={listing.key} className="rounded-xl border border-current/20 p-5">
            <SolutionListingHeader listing={listing} />
            <p className="mt-2 text-sm opacity-75">{listing.description}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
              {listing.enabled && <Link href={listing.href} className="rounded-lg bg-blue-700" aria-label={`Open ${listing.name}`}>Open</Link>}
              <Link className="underline" href={`/workspace/library/${listing.slug}`} aria-label={`About ${listing.name}`}>About</Link>
              <Controls item={listing} index={index} count={layout.tools.length}/>
            </div>
          </li>
        ))}
      </ul>
      <h2 id="widgets" className="mt-8 text-xl font-semibold">Today widgets</h2>
      <p className="mt-1 text-sm">Hiding a tool also hides its widgets. Your records and widget settings stay saved.</p>
      <ul className="mt-3 divide-y divide-current/15">
        {layout.modules.map((widget,index) => {
          const owner = layout.tools.find(t=>t.key===widget.owner)!;
          return <li key={widget.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>{widget.name}<small className="block opacity-70">{owner.name}{!owner.enabled && " · Tool hidden"}</small></span>
            <Controls item={widget} index={index} count={layout.modules.length}/>
          </li>;
        })}
      </ul>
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
                    <PermissionEditor id={grant.grant_id} name={grant.name} scopes={grant.scopes} />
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
    </section>
  );
}
