import { Elapsed } from "../TimeReview";
import { getCompanies } from "@/lib/backoffice";
import Link from "next/link";
import type { FreelanceEngagement, ProjectBilling, BillingInvoice } from "@/lib/freelance";
import { money } from "@/lib/format";
import { saveEngagement } from "../actions";
import { BillingShare } from "./BillingShare";

const field = "block w-full rounded border border-current/25 bg-transparent px-3 py-2";
const button = "justify-self-start rounded-md border border-current/25 px-3 py-2 text-sm font-medium";
const card = "grid gap-3 rounded-xl border border-current/20 p-4";

function Hidden({ focus, work, action, mode, invoice }: { focus?: string; work: string; action: string; mode?: string; invoice?: string }) {
  return <>
    <input type="hidden" name="tool" value={focus ?? ""} />
    <input type="hidden" name="work_id" value={work} />
    <input type="hidden" name="request_key" value={crypto.randomUUID()} />
    <input type="hidden" name="action" value={action} />
    {mode && <input type="hidden" name={action === "billing" ? "billing_action" : "timer_action"} value={mode} />}
    {invoice && <input type="hidden" name="invoice_id" value={invoice} />}
  </>;
}

function InvoiceCard({ value, billing, id, focus }: { focus:string; value: BillingInvoice; billing: ProjectBilling; id: string }) {
  return <article className={card}>
    <header>
      <h3 className="font-semibold">{value.number} · {value.kind}</h3>
      <p>{value.status.replaceAll("_", " ")}{value.overdue ? " · Overdue" : ""} · Due {value.due_date}</p>
      <p>{money(value.amount)} invoiced · {money(value.paid)} allocated · {money(value.balance)} due</p>
      {value.credit_balance > 0 && <p>{money(value.credit_balance)} unapplied credit on this invoice</p>}
    </header>
    <ul>{value.lines.map((line, index) => <li key={index} className="flex justify-between gap-2 py-1">
      <span>{line.description}{line.minutes === null ? "" : ` · ${line.minutes} min at ${money(line.hourly_rate)}/hr`}</span>
      <span>{money(line.amount)}</span></li>)}</ul>
    {value.status === "draft" ? <div className="flex flex-wrap gap-2">
      <form action={saveEngagement}><Hidden focus={focus} work={id} action="billing" mode="issue" invoice={value.id} /><button className={button}>Confirm issuance</button></form>
      <form action={saveEngagement}><Hidden focus={focus} work={id} action="billing" mode="void_draft" invoice={value.id} /><button className={button}>Void draft and release items</button></form>
    </div> : value.status !== "void" && <>
      <BillingShare workId={id} invoiceId={value.id} />
      <details><summary className="cursor-pointer font-medium">Apply a payment already received</summary>
        <form action={saveEngagement} className={card}>
          <Hidden focus={focus} work={id} action="billing" mode="allocate" invoice={value.id} />
          <label>Recorded payment<select name="payment_id" className={field} required defaultValue="">
            <option value="" disabled>Choose a payment</option>
            {billing.receipts.filter(item => item.available !== 0).map(item =>
              <option key={item.id} value={item.id}>{item.date} · {money(item.available)} available</option>)}
          </select></label>
          <label>Amount to apply (USD)<input name="amount" type="number" step="0.01" className={field} required /></label>
          <button className={button}>Apply payment</button>
        </form>
      </details>
      <details><summary className="cursor-pointer font-medium">Record a payment or refund</summary>
        <form action={saveEngagement} className={card}>
          <Hidden focus={focus} work={id} action="billing" mode="receipt" invoice={value.id} />
          <label>Payment date<input name="date" type="date" className={field} required /></label>
          <label>Amount (USD, negative for a refund)<input name="amount" type="number" step="0.01" className={field} required /></label>
          <label>Notes<input name="description" maxLength={2000} className={field} /></label>
          <button className={button}>Confirm payment or refund</button>
        </form>
      </details>
      <details><summary className="cursor-pointer font-medium">Add a credit adjustment</summary>
        <form action={saveEngagement} className={card}>
          <Hidden focus={focus} work={id} action="billing" mode="credit" invoice={value.id} />
          <label>Credit amount (USD)<input name="amount" type="number" min="0.01" step="0.01" className={field} required /></label>
          <label>Reason<input name="description" className={field} maxLength={2000} required /></label>
          <button className={button}>Confirm credit</button>
        </form>
      </details>
    </>}
  </article>;
}

export default async function BillingPanel({ billing, engagement, focus }: { focus:string; billing: ProjectBilling; engagement: FreelanceEngagement }) {
  const id = engagement.work_id;
  const hourly = billing.hourly_rate !== null;
  const time = (engagement.time_entries ?? []).filter(t => billing.time_status[t.id] === "unbilled");
  const detail = billing.billing_details;
  const missing = !billing.client_id || billing.hourly_rate===0;
  const clients = !billing.client_id ? (await getCompanies()).filter(c=>c.kind==="gig") : [];
  return <>
    {missing && <form action={saveEngagement} className={card}>
      <Hidden focus={focus} work={id} action="terms"/>
      <h2 className="font-semibold">Complete billing details</h2>
      {billing.hourly_rate===0 && <>
        <label>Hourly rate (USD)<input name="rate" type="number" className={field} min="0.01" max="1000000" step="0.01" required/></label>
        <p>This rate applies to all billable time on this gig, including previous entries.</p>
      </>}
      {!billing.client_id && <>
        <label>Existing client<select name="client" className={field}><option value="">Choose a client</option>
          {clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select></label>
        <label>Or add a new client<input className={field} maxLength={200} name="client_name"/></label>
      </>}
      <button className={button}>Confirm billing details</button>
    </form>}
    {focus!=="invoices" && <section className="space-y-3">
      <h2 className="text-xl font-semibold">Project timer</h2>
      {billing.timer?.work_id === id ? <div className="flex flex-wrap items-center gap-3">
        <Elapsed start={billing.timer.started_at}/><p>Running since <time dateTime={billing.timer.started_at}>{billing.timer.started_at.replace("T", " ").slice(0, 16)} UTC</time></p>
        <form action={saveEngagement}><Hidden focus={focus} work={id} action="timer" mode="stop" /><button className={button}>Stop and log</button></form>
        <form action={saveEngagement}><Hidden focus={focus} work={id} action="timer" mode="cancel" /><button className={button}>Discard timer</button></form>
      </div> : billing.timer && !billing.timer.work_id ? <Link className="underline" href="/workspace/freelance?tool=time">Open unassigned timer</Link> : billing.timer ? <Link className="underline" href={`/workspace/freelance/${billing.timer.work_id}`}>Open the project with the running timer</Link>
      : <form action={saveEngagement} className={card}>
        <Hidden focus={focus} work={id} action="timer" mode="start" />
        <label>Timer work date<input type="date" name="date" className={field} min={engagement.accepted_on} required /></label>
        <label><input type="checkbox" name="billable" defaultChecked /> Billable</label>
        <label>Timer notes<input name="notes" className={field} maxLength={2000} /></label>
        <button className={button}>Start timer</button>
      </form>}
    </section>}
    {focus!=="time" && <>
    <section className="space-y-3">
      <h2 id="invoices" className="scroll-mt-20 text-xl font-semibold">Project invoices</h2>
      {hourly && <p>{(billing.unbilled_minutes / 60).toFixed(2)} unbilled hours · {money(billing.hourly_rate)} per hour</p>}
      {missing ? <p>Set a client and rate before drafting an invoice.</p> : billing.has_legacy_invoice ? <p className="text-sm">This project uses its existing final invoice below.</p> :
        <form action={saveEngagement} className={card}>
          <Hidden focus={focus} work={id} action="billing" mode="draft" />
          <h3 className="font-semibold">Draft a project invoice</h3>
          {hourly ? <>
            <input type="hidden" name="kind" value="hourly" />
            <fieldset className="space-y-1"><legend className="font-medium">Select unbilled time</legend>
              {time.map(entry => <label className="block" key={entry.id}><input type="checkbox" name="selected_time" value={entry.id} /> {entry.worked_on} · {entry.minutes} minutes · {entry.notes}</label>)}
              {!time.length && <p>No unbilled entries.</p>}
            </fieldset>
          </> : <>
            <label>Invoice type<select name="kind" className={field}><option value="milestone">Milestone</option><option value="deposit">Deposit</option></select></label>
            <label>Line description<input name="description" className={field} required maxLength={2000} /></label>
            <label>Installment amount (USD)<input name="amount" type="number" min="0.01" step="0.01" className={field} required /></label>
          </>}
          {billing.expenses.length > 0 && <fieldset className="space-y-1"><legend className="font-medium">Approve expenses for reimbursement</legend>
            {billing.expenses.map(x => <label className="block" key={x.id}><input type="checkbox" name="selected_expense" value={x.id} /> {x.date} · {x.label} · {money(x.amount)}</label>)}
          </fieldset>}
          <label>Bill from<input name="issuer" className={field} required maxLength={200} /></label>
          <label>Bill to<select name="contact_id" className={field}><option value="">{engagement.client}</option>
            {billing.contacts.map(contact => <option key={contact.id} value={contact.id}>{contact.name}</option>)}
          </select></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>Invoice date<input name="date" type="date" className={field} min={engagement.accepted_on} required /></label>
            <label>Due date<input name="due_date" type="date" className={field} required /></label>
          </div>
          <button className={button} disabled={hourly && !time.length}>Create invoice draft</button>
        </form>}
      {billing.invoices.map(value => <InvoiceCard focus={focus} key={value.id} value={value} billing={billing} id={id} />)}
    </section>
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Client billing and contacts</h2>
      {detail && billing.client_id && <ClientForms focus={focus} work={id} clientId={billing.client_id} detail={detail} contacts={billing.contacts} action={saveEngagement} />}
      <h3 className="font-semibold">Client projects</h3>
      <ul>{billing.client_projects.map(project => <li key={project.id}><Link className="underline" href={`/workspace/freelance/${project.id}`}>{project.title}</Link></li>)}</ul>
    </section>
    </>}
  </>;
}

export function ClientForms({detail,contacts,clientId,action,work="",focus=""}: {
  detail: NonNullable<ProjectBilling["billing_details"]>; contacts:ProjectBilling["contacts"]; clientId:string;
  action:(form:FormData)=>Promise<void>; work?:string; focus?:string;
}) {
  return <div className="space-y-3">
      <details><summary className="cursor-pointer font-medium">Edit client billing information</summary>
        <form action={action} className={card}>
          <Hidden focus={focus} work={work} action="client" />
          <input type="hidden" name="client_id" value={clientId} />
          <label>Client name<input name="name" className={field} defaultValue={detail.name} required maxLength={200} /></label>
          <label>Billing email<input name="email" type="email" className={field} defaultValue={detail.email ?? ""} /></label>
          <label>Billing address<input name="address" className={field} defaultValue={detail.address ?? ""} maxLength={250} /></label>
          <label>Client notes<input name="notes" className={field} defaultValue={detail.notes ?? ""} maxLength={2000} /></label>
          <button className={button}>Save billing information</button>
        </form>
      </details>
      {[null, ...contacts].map(contact => <details key={contact?.id ?? "new"}>
        <summary className="cursor-pointer font-medium">{contact ? contact.name : "Add a contact"}</summary>
        <form action={action} className={card}>
          <Hidden focus={focus} work={work} action="client" />
          <input type="hidden" name="client_id" value={clientId} />
          {contact && <input type="hidden" name="contact_id" value={contact.id} />}
          <label>Contact name<input name="name" className={field} defaultValue={contact?.name} required maxLength={200} /></label>
          <label>Contact email<input name="email" type="email" className={field} defaultValue={contact?.email ?? ""} /></label>
          <label>Contact notes<input name="notes" className={field} defaultValue={contact?.notes ?? ""} maxLength={2000} /></label>
          <button className={button}>Save contact</button>
        </form>
      </details>)}
  </div>;
}
