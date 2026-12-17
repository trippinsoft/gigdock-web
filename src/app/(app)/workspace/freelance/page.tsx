import { DirectInvoice, PersonalTime } from "./Direct";
import MasterRow from "@/components/app/MasterRow";

import { notFound } from "next/navigation";
import { getCompanies, getProjects, getWorkRolesCatalog } from "@/lib/backoffice";
import { money } from "@/lib/format";
import { createSupabaseServer } from "@/lib/supabase-server";
import type { FreelanceEngagement } from "@/lib/freelance";
import { saveEngagement } from "./actions";

const field = "block w-full rounded-md border border-current/25 bg-transparent px-3 py-2";

export default async function FreelancePage({ searchParams }: { searchParams: Promise<{ error?: string; tool?: string; client?: string }> }) {
  const supabase = await createSupabaseServer();
  if ((await supabase.rpc("platform_can_access_workspace")).data !== true) notFound();
  const [projects, companies, roles, params] = await Promise.all([
    supabase.rpc("platform_list_freelance"), getCompanies(), getWorkRolesCatalog(), searchParams,
  ]);
  const focus = params.tool === "time" ? "time" : params.tool === "invoices" ? "invoices" : "";
  const [time,eligible,links] = focus==="time" ? await Promise.all([
    supabase.rpc("platform_personal_time"),supabase.rpc("platform_time_choices"),getProjects()
  ]) : [null,null,[]];
  const choices = (eligible?.data??[]) as {id:string;title:string;date:string;rate:number}[];
  const rows = (projects.data ?? []) as FreelanceEngagement[];
  return <section className="gd-tool max-w-5xl space-y-6">

    <header className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-2xl font-bold">{focus==="time" ? "Time Tracker" : focus ? "Invoicing" : "Freelance Projects"}</h1>
      {focus && rows.length>0 && <a href="#projects" className="underline">{focus==="invoices"?"Bill existing work":"View projects"} ↓</a>}
    </header>
    {focus==="time" && (!projects.error && !eligible?.error && time?.data && Array.isArray(time.data.entries)
      ? <PersonalTime key={crypto.randomUUID()} data={time.data} projects={links}
        choices={[...rows.map(row=>({id:row.work_id,title:row.title+" · "+row.client+" · "+row.accepted_on})),
          ...choices.map(g=>({id:g.id,title:g.title+" · "+g.date+" · "+money(g.rate)+"/hr"}))]}
        clients={companies.filter(c=>c.kind==="gig").map(c=>({id:c.id,name:c.name}))} roles={roles}/>
      : <p role="alert">Time records unavailable. Reload before starting a timer.</p>)}
    {focus==="invoices" && <DirectInvoice initial={params.client} clients={companies.filter(c=>c.kind==="gig").map(c=>({id:c.id,name:c.name}))} roles={roles}/>}
    {params.error && <p role="alert">Unable to save. Check dates, amounts and whether a timer is already running.</p>}
    {projects.error && <p role="alert">Could not load engagements.</p>}
    {rows.length > 0 && <section id="projects" className="scroll-mt-20">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">Gigs and projects</h2>
      <ul className="grid gap-2 sm:grid-cols-2">{rows.map(row => <li key={row.work_id}>
        <MasterRow href={`/workspace/freelance/${row.work_id}${focus ? "?tool="+focus : ""}`}
          title={row.title} subtitle={row.client} value={row.fixed_fee===null?"Hourly":money(row.fixed_fee)} />
      </li>)}</ul>
    </section>}
    <details open={!focus} className="group">
      <summary className="cursor-pointer font-semibold text-blue-600">Start an engagement</summary>
    <form id="new" action={saveEngagement} className="grid gap-4 rounded-xl border border-current/20 p-5 sm:grid-cols-2">

      <input type="hidden" name="action" value="start" />
      <input type="hidden" name="tool" value={focus} />
      <input type="hidden" name="request_key" value={crypto.randomUUID()} />
      <label>Project title<input name="title" className={field} maxLength={200} required /></label>
      <label>Existing client<select defaultValue={params.client} name="client_id" className={field}><option value="">Create a new client</option>
        {companies.filter(company => company.kind === "gig").map(company => <option value={company.id} key={company.id}>{company.name}</option>)}
      </select></label>
      <label>New client name<input name="client_name" className={field} maxLength={200} /></label>
      <label>New client email<input name="client_email" type="email" className={field} maxLength={254} /></label>
      <label>Pricing<select className={field} name="pricing" defaultValue={focus==="time" ? "hourly" : "fixed"}><option value="fixed">Fixed fee</option><option value="hourly">Hourly</option></select></label>
      <label>Agreed fee or hourly rate (USD)<input name="fee" type="number" min="0.01" max="1000000" step="0.01" className={field} required /></label>
      <label>Date accepted<input name="date" type="date" className={field} required /></label>
      <label>Work role<select name="role" className={field}><option value="">Unclassified</option>
        {roles.map(role => <option value={role.role_key} key={role.role_key}>{role.label}</option>)}
      </select></label>
      <label className="sm:col-span-2">Accepted scope<textarea name="scope" className={field} maxLength={4000} required /></label>
      <button className="justify-self-start rounded-md bg-blue-700 px-4 py-2 text-white">Create engagement</button>
    </form></details>
  </section>;
}
