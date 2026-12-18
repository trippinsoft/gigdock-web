import ExpenseCategoryField from "@/components/app/ExpenseCategoryField";
import { saveWorkCost } from "@/app/(app)/expenses/actions";
import Link from "next/link";
import { notFound } from "next/navigation";
import { assistantThreadId } from "@/lib/assistant-thread";
import { MetricCard } from "@/components/app/ui";
import { money, shortDate } from "@/lib/format";
import { createSupabaseServer } from "@/lib/supabase-server";
import type { FreelanceEngagement, ProjectBilling } from "@/lib/freelance";
import { saveEngagement } from "../actions";
import BillingPanel from "./BillingPanel";

const field = "block w-full rounded border border-current/25 bg-transparent px-3 py-2";
const button = "justify-self-start rounded-md bg-blue-700 px-3 py-2 text-sm text-white";
const card = "grid gap-3 rounded-xl border border-current/20 p-5";

export default async function EngagementPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; tool?: string; entry?: string }>;
}) {
  const { id } = await params;
  if (!assistantThreadId.test(id)) notFound();
  const supabase = await createSupabaseServer();
  if ((await supabase.rpc("platform_can_access_workspace")).data !== true) notFound();
  const [result,billingResult] = await Promise.all([
    supabase.rpc("platform_list_freelance", { p_work_id: id }),
    supabase.rpc("platform_project_billing", { p_work_id: id }),
  ]);
  const billing = billingResult.data as ProjectBilling | null;
  const engagement = (result.data as FreelanceEngagement[] | null)?.[0];
  if (!engagement) notFound();
  const { invoice, time_entries: times } = engagement;
  const { error, tool, entry } = await searchParams;
  const focus = tool === "time" || tool === "invoices" ? tool : "";
  const base = "/workspace/freelance";
  const back = focus ? base+"?tool="+focus : base;
  const tabs = [["","Project"],["time","Time Tracker"],["invoices","Invoicing"]];
  const timeTotal = (times ?? []).reduce((sum, time) => sum + time.minutes, 0);
  const billable = (times ?? []).reduce((sum, time) => sum + (time.billable ? time.minutes : 0), 0);
  const hidden = (action: string) => <>
    <input type="hidden" name="tool" value={focus} />
    <input type="hidden" name="work_id" value={id} />
    <input type="hidden" name="action" value={action} />
    <input type="hidden" name="request_key" value={crypto.randomUUID()} />
  </>;
  const timeForm = (entry?: NonNullable<FreelanceEngagement["time_entries"]>[number]) => (
    <form action={saveEngagement} className={card+" sm:grid-cols-2"}>
      {hidden("log_time")}
      {entry && <input type="hidden" name="time_id" value={entry.id} />}
      <label>Work date<input type="date" name="date" className={field} min={engagement.accepted_on} defaultValue={entry?.worked_on} required /></label>
      <div className="grid grid-cols-2 gap-2"><label>Hours<input className={field} name="duration_hours" type="number" min="0" max="24" defaultValue={Math.floor((entry?.minutes ?? 0) / 60)} required /></label><label>Minutes<input className={field} name="duration_minutes" type="number" min="0" max="59" defaultValue={(entry?.minutes ?? 0) % 60} required /></label></div>
      <label><input name="billable" type="checkbox" defaultChecked={entry?.billable ?? true} /> Billable</label>
      <label>Notes<input name="notes" className={field} maxLength={2000} defaultValue={entry?.notes} /></label>
      <button className={button}>{entry ? "Save time entry" : "Log time"}</button>
    </form>
  );
  return <section className="gd-tool max-w-5xl space-y-6">
    <Link href={back} className="text-sm underline">← {focus==="time"?"Time Tracker":focus==="invoices"?"Invoicing":"All projects"}</Link>
    <header>
      <h1 className="text-2xl font-bold">{engagement.title}</h1>
      <p className="mt-1">{engagement.client} · {engagement.completed_on ? `Completed ${shortDate(engagement.completed_on)}` : `Started ${shortDate(engagement.accepted_on)}`}</p>
      {!focus && <p className="mt-2 whitespace-pre-wrap">{engagement.scope}</p>}
      <nav aria-label="Project views" className="mt-4 flex flex-wrap gap-2">
        {tabs.map(([key,label])=><Link key={key} href={base+"/"+id+(key?"?tool="+key:"")}
          aria-current={focus===key ? "page" : undefined}
          className="rounded-lg border border-current/20 px-3 py-2 text-sm aria-current:bg-blue-700 aria-current:text-white">{label}</Link>)}
      </nav>
    </header>
    {error && <p role="alert">Could not save the change. Review the dates, amounts, and current engagement status.</p>}
    {!focus && <>
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {[
        [billing?.hourly_rate != null ? "Hourly rate" : "Agreed fee", billing?.hourly_rate ?? engagement.fixed_fee], ["Gross earned", engagement.gross_earned],
        ["Gross cash received", engagement.total_paid], ["Outstanding earned", engagement.earned_outstanding],
        ["Recorded expenses", engagement.expenses], ["Estimated project profit", engagement.estimated_profit],
      ].map(([label, value]) => <div key={label} className="rounded-lg border border-current/20 p-3">
        <dt className="text-sm">{label}</dt><dd className="text-xl font-semibold">{typeof value === "number" ? money(value) : "Unavailable"}</dd>
      </div>)}
    </dl>
    <nav className="flex flex-wrap gap-4 text-sm underline">
      <Link href={`/gigs/${id}`}>Work record and payment history</Link>
      <Link href={`/expenses?gig=${id}`}>Project expenses</Link>
      <Link href="/insights">Period financial insights</Link>
    </nav>
    </>}
    {focus!=="invoices" && <section className="space-y-3">
      <div className="flex items-center justify-between"><h2 id="time" className="scroll-mt-20">Time</h2>
        <Link href={`/gigs/${id}`} className="underline">View gig</Link></div>
      <div className="grid grid-cols-2 gap-3">
        <MetricCard label="Hours logged" value={(timeTotal/60).toFixed(2)} />
        <MetricCard label="Billable hours" value={(billable/60).toFixed(2)} tone="blue" />
      </div>
      {!!timeTotal && !!engagement.completed_on && <p>Gross earned per logged hour {money(engagement.gross_earned * 60 / timeTotal)}</p>}
      {billing && billing.hourly_rate !== null && <p>{billing.unbilled_minutes} unbilled minutes at {money(billing.hourly_rate)}/hr</p>}
      {billing && timeForm()}
      {billing && times?.map(time => <details id={"entry-"+time.id} open={entry===time.id} key={time.id}>
        <summary className="cursor-pointer">{shortDate(time.worked_on)} · {time.minutes} minutes · {time.billable ? "Billable" : "Nonbillable"}{time.billable && billing.time_status[time.id] && " · "+billing.time_status[time.id]}{time.notes && ` · ${time.notes}`}</summary>
        {billing?.time_status[time.id] === "billed" || billing?.time_status[time.id] === "in draft"
          ? <p className="text-sm">{billing.time_status[time.id]}</p> : timeForm(time)}
      </details>)}
    </section>}
    {!billing && <div id="invoices" role="alert">Billing details unavailable. Reload before making changes.</div>}
    {billing && <BillingPanel focus={focus} engagement={engagement} billing={billing} />}
    {focus!=="time" && <>
    {!focus && engagement.expenses !== null && <form action={saveWorkCost.bind(null, "expenses")} className={card}>
      <h2 className="text-xl font-semibold">Record project expense</h2>
      <input type="hidden" name="command" value="create" />
      <input type="hidden" name="id" value={crypto.randomUUID()} />
      <input type="hidden" name="project" value={id} />
      <input type="hidden" name="gig" value={id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Expense date<input name="date" className={field} type="date" required /></label>
        <label>Expense amount (USD)<input name="quantity" className={field} type="number" min="0.01" step="0.01" required /></label>
        <ExpenseCategoryField className={field} />
        <label>Merchant<input name="merchant" className={field} maxLength={200} /></label>
      </div>
      <button className={button}>Add project expense</button>
    </form>}
    <div className="grid gap-4 md:grid-cols-2">
      <form action={saveEngagement} className={card}>
        <h2 className="text-xl font-semibold">Record an external payment</h2>
        {hidden("payment")}
        <p className="text-sm">Use a negative amount to record a refund.</p>
        <label>Receipt date<input type="date" name="date" className={field} required /></label>
        <label>Gross amount (USD)<input type="number" name="amount" className={field} step="0.01" required /></label>
        <label>Notes<input name="notes" className={field} maxLength={2000} /></label>
        <button className={button}>Record payment</button>
      </form>
      {engagement.fixed_fee !== null && !engagement.completed_on && <form action={saveEngagement} className={card}>
        <h2 className="text-xl font-semibold">Complete engagement</h2>
        {hidden("complete")}
        <p className="text-sm">The agreed fee becomes earned on the completion date.</p>
        <label>Completion date<input type="date" name="date" className={field} min={engagement.accepted_on} required /></label>
        <button className={button}>Confirm completion</button>
      </form>}
      {engagement.completed_on && (!billing || billing.has_legacy_invoice || !billing.invoices.length) && (!invoice || invoice.status === "draft") && <form action={saveEngagement} className={card}>
        <h2 className="text-xl font-semibold">{invoice ? "Edit invoice draft" : "Draft invoice"}</h2>
        {hidden("draft_invoice")}
        <label>Bill from<input name="issuer" className={field} required maxLength={200} defaultValue={invoice?.issuer} /></label>
        <label>Invoice date<input type="date" name="date" className={field} required min={engagement.completed_on} defaultValue={invoice?.invoice_date ?? engagement.completed_on} /></label>
        <label>Due date<input type="date" name="due_date" className={field} required defaultValue={invoice?.due_date} /></label>
        <button className={button}>Save invoice draft</button>
      </form>}
    </div>
    {invoice && <section className={card}>
      <h2 className="text-xl font-semibold">Invoice GD-{invoice.invoice_number}</h2>
      <p>{invoice.status.replaceAll("_", " ")}{invoice.overdue ? " · Overdue" : ""} · Due {invoice.due_date}</p>
      <p>{money(invoice.amount)} invoiced · {money(invoice.balance)} balance{invoice.credit > 0 ? ` · ${money(invoice.credit)} credit` : ""}</p>
      <Link href={`/workspace/freelance/${id}/invoice`} className="justify-self-start underline" prefetch={false}>{invoice.status === "draft" ? "Download draft" : "Download invoice"}</Link>
      {invoice.status === "draft" && <form action={saveEngagement} className="space-y-3">
        {hidden("issue_invoice")}
        <p className="text-sm">Issuing locks the invoice details. Download the issued copy to deliver it to your client.</p>
        <button className={button}>Confirm issuance</button>
      </form>}
    </section>}
    </>}
  </section>;
}
