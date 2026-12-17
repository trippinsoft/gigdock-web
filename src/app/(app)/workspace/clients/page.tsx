import MasterRow from "@/components/app/MasterRow";
import Link from "next/link";
import { notFound } from "next/navigation";
import { assistantThreadId } from "@/lib/assistant-thread";
import { createSupabaseServer } from "@/lib/supabase-server";
import { allRows } from "@/lib/report-costs";
import { money, shortDate } from "@/lib/format";
import type { ProjectBilling } from "@/lib/freelance";
import { ClientForms } from "../freelance/[id]/BillingPanel";
import { saveClient } from "./actions";

type History = ProjectBilling["billing_details"] & {
  contacts: ProjectBilling["contacts"];
  work: {id:string; title:string; date:string|null; freelance:boolean; earned:number; received:number; remaining:number}[];
};
const field = "min-w-0 w-full rounded-lg border border-current/25 bg-transparent p-2";
const button = "rounded-lg bg-blue-700 px-4 py-2 font-medium text-white";

export default async function Clients({searchParams}:{
  searchParams:Promise<{client?:string; q?:string; error?:string}>
}) {
  const db = await createSupabaseServer();
  if ((await db.rpc("platform_can_access_workspace")).data !== true) notFound();
  const {client, q, error} = await searchParams;
  if (client && !assistantThreadId.test(client)) notFound();
  const query = typeof q === "string" ? q.trim().slice(0,100) : "";
  const clients = await allRows((start,end)=>db.from("companies").select("id,name,email")
    .eq("kind","gig").order("name").order("id").range(start,end));
  const matches = clients.filter(c=>[c.name,c.email].some(v=>v?.toLowerCase().includes(query.toLowerCase())));
  const result = client ? await db.rpc("platform_client_history",{p_client_id:client}) : null;
  if (result?.error) throw result.error;
  const profile = result?.data as History | null;
  if (client && !profile) notFound();
  return <section className="gd-tool max-w-5xl space-y-5">
    <h1 className="text-2xl font-bold">Client Manager</h1>

    {error && <p role="alert">Could not save. Review the details and try again.</p>}
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <aside className={client ? "hidden md:block space-y-4" : "space-y-4"}>
        <form className="flex items-center gap-2">
          <input className={field} name="q" type="search" defaultValue={query} aria-label="Search clients" placeholder="Name or email" maxLength={100}/>
          <button className={button}>Search</button>
        </form>
        <details className="rounded-xl border border-current/20 p-4" open={!clients.length || (!!error && !client)}>
          <summary className="cursor-pointer font-medium">Add a client</summary>
          <form action={saveClient} className="mt-3 grid gap-3">
            <input type="hidden" name="request_key" value={crypto.randomUUID()}/>
            <label>Name<input name="name" required maxLength={200} className={field}/></label>
            <label>Email<input name="email" type="email" maxLength={254} className={field}/></label>
            <button className={button}>Save client</button>
          </form>
        </details>
        {!matches.length && <p>{query ? "No matching clients." : "Add your first client to get started."}</p>}
        <ul className="space-y-2">{matches.map(c=><li key={c.id}>
          <MasterRow href={`/workspace/clients?client=${c.id}&q=${encodeURIComponent(query)}`}
            selected={client===c.id} ariaCurrent={client===c.id} title={c.name} subtitle={c.email}/>
        </li>)}</ul>
      </aside>
      {profile && client ? <article key={client} className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 sm:p-6 min-w-0 space-y-5 break-words">
        <Link className="block underline md:hidden" href="/workspace/clients">← All clients</Link>
        <header className="flex items-center gap-3">
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-blue-50 text-lg font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">{profile.name.trim().slice(0,1).toUpperCase()}</span>
          <div className="min-w-0"><h2>{profile.name}</h2>
            <p>{[profile.email,profile.address].filter(Boolean).join(" · ")}</p>
          </div>
        </header>
        <div className="flex flex-wrap gap-2">
          <Link className="rounded-lg bg-blue-700" href={`/workspace/freelance?tool=invoices&client=${client}`}>New invoice</Link>
          <Link className="rounded-lg border border-zinc-200 px-4 py-2.5 font-semibold dark:border-zinc-700" href={`/workspace/freelance?client=${client}#new`}>New project</Link>
        </div>
        <ClientForms detail={profile} contacts={profile.contacts} clientId={client} action={saveClient}/>
        <h3 className="border-t border-zinc-200 pt-4 font-semibold dark:border-zinc-800">Work and payments</h3>
        {!profile.work.length && <p>No linked work yet.</p>}
        {profile.work.map(w=><div key={w.id} className="rounded-xl border border-current/20 p-4">
          <Link className="font-semibold underline" href={w.freelance ? "/workspace/freelance/"+w.id : "/gigs/"+w.id}>{w.title}</Link>
          <p>{w.date && shortDate(w.date)}</p>
          <dl className="my-3 grid grid-cols-2 gap-2 tabular-nums">
            <div><dt className="text-xs text-zinc-500 dark:text-zinc-400">Earned</dt><dd className="font-semibold">{money(w.earned)}</dd></div>
            <div><dt className="text-xs text-zinc-500 dark:text-zinc-400">Received</dt><dd className="font-semibold">{money(w.received)}</dd></div>
          </dl>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><span className={w.remaining>0?"font-semibold text-amber-700 dark:text-amber-400":"font-semibold text-emerald-700 dark:text-emerald-400"}>{w.remaining < 0 ? money(-w.remaining)+" credit" : money(w.remaining)+" outstanding"}</span>
          {w.freelance && <Link className="underline" href={`/workspace/freelance/${w.id}?tool=invoices`}>View invoices</Link>}</div>
        </div>)}
      </article> : <p className="hidden rounded-2xl border border-dashed border-zinc-300 p-12 text-center text-sm text-zinc-500 md:block">Choose a client to see contacts, work history and payments.</p>}
    </div>
  </section>;
}
