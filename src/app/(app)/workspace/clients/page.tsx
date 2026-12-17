import Link from "next/link";
import { notFound } from "next/navigation";
import { assistantThreadId } from "@/lib/assistant-thread";
import { createSupabaseServer } from "@/lib/supabase-server";
import { allRows } from "@/lib/report-costs";
import { money } from "@/lib/format";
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
  return <section className="mx-auto max-w-5xl space-y-5">
    <h1 className="text-3xl font-semibold">Client Manager</h1>
    <p>Use an existing hiring company or add a client. Payroll companies stay separate.</p>
    {error && <p role="alert">Could not save. Review the details and try again.</p>}
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <aside className={client ? "order-last space-y-4 md:order-first" : "space-y-4"}>
        <form className="flex gap-2">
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
        <ul className="divide-y divide-current/15">{matches.map(c=><li key={c.id}>
          <Link href={`/workspace/clients?client=${c.id}&q=${encodeURIComponent(query)}`} prefetch={false}
            className="block break-words px-2 py-3 hover:underline aria-current:text-blue-600" aria-current={client===c.id ? "page" : undefined}>
            <strong>{c.name}</strong><span className="block text-sm opacity-75">{c.email}</span>
          </Link>
        </li>)}</ul>
      </aside>
      {profile && client ? <article key={client} className="min-w-0 space-y-5 break-words">
        <Link className="underline md:hidden" href="/workspace/clients">All clients</Link>
        <h2 className="text-2xl font-semibold">{profile.name}</h2>
        <p>{[profile.email,profile.address].filter(Boolean).join(" · ")}</p>
        <Link className="inline-block underline" href={`/workspace/freelance?client=${client}#new`}>Start a project for this client</Link>
        <ClientForms detail={profile} contacts={profile.contacts} clientId={client} action={saveClient}/>
        <h3 className="text-lg font-semibold">Work and payments</h3>
        {!profile.work.length && <p>No linked work yet.</p>}
        {profile.work.map(w=><div key={w.id} className="rounded-xl border border-current/20 p-4">
          <Link className="font-semibold underline" href={w.freelance ? "/workspace/freelance/"+w.id : "/gigs/"+w.id}>{w.title}</Link>
          <p>{w.date} · {money(w.earned)} earned · {money(w.received)} received</p>
          <p>{w.remaining < 0 ? money(-w.remaining)+" credit" : money(w.remaining)+" outstanding"}</p>
          {w.freelance && <Link className="underline" href={`/workspace/freelance/${w.id}?tool=invoices`}>View invoices</Link>}
        </div>)}
      </article> : <p className="hidden p-6 opacity-75 md:block">Choose a client to see contacts, work history and payments.</p>}
    </div>
  </section>;
}
