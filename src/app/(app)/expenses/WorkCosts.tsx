import ExpenseCategoryField from "@/components/app/ExpenseCategoryField";
import { expenseCategoryLabel } from "@/lib/expense-categories";
import { assistantThreadId } from "@/lib/assistant-thread";
import { getWorkRolesCatalog } from "@/lib/backoffice";
import WorkRoleOptions from "@/components/WorkRoleOptions";
import { selectedWorkRole } from "@/lib/work-role-filter";
import Link from "next/link";
import { createSupabaseServer } from "@/lib/supabase-server";
import { money } from "@/lib/format";
import { saveWorkCost } from "./actions";

type Entry = {
  id: string; gig_id: string | null; notes: string | null; deleted_at: string | null;
  amount?: number; expense_date?: string; category_key?: string; merchant?: string; receipt_document_id?: string;
  miles?: number; trip_date?: string; purpose?: string; start_location?: string; end_location?: string;
};
type Props = { searchParams: Promise<{ date?: string; month?: string; result?: string; removed?: string; role?: string; gig?: string }> };
const field = "block w-full rounded border border-current/25 bg-transparent p-2";
const button = "rounded border border-current/25 px-3 py-2";

export default async function WorkCosts({ kind, searchParams }: Props & { kind: "expenses" | "mileage" }) {
  const sp = await searchParams;
  const month = sp.month && /^20\d\d-(0[1-9]|1[0-2])$/.test(sp.month) ? sp.month : new Date().toISOString().slice(0, 7);
  const [year, index] = month.split("-").map(Number);
  const end = new Date(Date.UTC(year, index, 1)).toISOString().slice(0, 10);
  const expenses = kind === "expenses";
  const title = expenses ? "Expense Tracker" : "Mileage Tracker";
  const supabase = await createSupabaseServer();
  const { data: allowed, error: accessError } = await supabase.rpc("can_use_expenses_mileage");
  if (accessError || allowed !== true) return <section className="space-y-3"><h1 className="text-2xl font-semibold">{title}</h1>
    <p>{accessError ? "Could not check access. Try loading this page again." : "This account doesn’t currently have access to expenses and mileage."}</p>
    {!accessError && <Link className="underline" href="/settings">View your plan</Link>}</section>;
  const date = expenses ? "expense_date" : "trip_date";
  const roles = await getWorkRolesCatalog();
  const role = selectedWorkRole(sp.role, roles);
  const gigFilter = sp.gig && assistantThreadId.test(sp.gig) ? sp.gig : undefined;
  let records = supabase.from(expenses ? "work_expenses" : "work_mileage").select(role ? "*,gig:gigs!inner(primary_role_key)" : "*")
    .gte(date, month + "-01").lt(date, end).order(date, { ascending: false }).order("id");
  if (gigFilter) records = records.eq("gig_id", gigFilter);
  if (role) records = records.is("gig.deleted_at", null);
  if (role === "unclassified") records = records.is("gig.primary_role_key", null);
  else if (role) records = records.eq("gig.primary_role_key", role);
  const [entries, gigs, receipts] = await Promise.all([
    sp.removed ? records.not("deleted_at", "is", null) : records.is("deleted_at", null),
    supabase.from("gigs").select("id,title,active").is("deleted_at", null).order("title"),
    expenses ? supabase.from("documents").select("id,display_name,gig_id").eq("document_type", "receipt").is("deleted_at", null).order("display_name") : Promise.resolve({ data: [], error: null }),
  ]);
  const action = saveWorkCost.bind(null, kind);
  const rows = (entries.data ?? []) as unknown as Entry[];
  const quantity = (entry: Entry) => Number(entry.amount ?? entry.miles ?? 0);
  const total = rows.reduce((sum, entry) => sum + Math.round(quantity(entry) * 100), 0) / 100;
  const amount = (value: number) => expenses ? money(value) : value.toLocaleString(undefined, { maximumFractionDigits: 2 }) + " mi";
  const location = new URLSearchParams({ month, ...(role && { role }), ...(sp.removed && { removed: "1" }), ...(gigFilter && { gig: gigFilter }) });
  function returnState() {
    return <input type="hidden" name="view" value={location.toString()} />;
  }
  function editor(entry?: Entry) {
    const availableGigs = (gigs.data ?? []).filter(gig => gig.active || gig.id === entry?.gig_id);
    return <form action={action} className="grid gap-3 rounded border border-current/20 p-4 sm:grid-cols-2">
      {returnState()}
      <input type="hidden" name="id" value={entry?.id ?? crypto.randomUUID()} />
      <input type="hidden" name="command" value={entry ? "edit" : "create"} />
      <label>Date<input className={field} name="date" type="date" required defaultValue={entry?.expense_date ?? entry?.trip_date ?? (sp.date?.slice(0, 7) === month ? sp.date : undefined)} /></label>
      <label>{expenses ? "Amount (USD)" : "Miles"}<input className={field} name="quantity" type="number" min="0.01" max="99999999.99" step="0.01" defaultValue={entry && quantity(entry)} required /></label>
      {expenses ? <ExpenseCategoryField className={field} category={entry?.category_key} /> :
        <label>Purpose<input className={field} name="category" maxLength={120} required defaultValue={entry?.purpose} /></label>}
      <label>Related gig<select className={field} name="gig" defaultValue={entry?.gig_id ?? gigFilter ?? ""}><option value="">None</option>
        {entry?.gig_id && !availableGigs.some(gig => gig.id === entry.gig_id) && <option value={entry.gig_id}>Existing linked gig</option>}
        {availableGigs.map(gig => <option key={gig.id} value={gig.id}>{gig.title}</option>)}
      </select></label>
      {expenses ? <>
        <label>Merchant<input className={field} name="merchant" maxLength={200} defaultValue={entry?.merchant ?? ""} /></label>
        <label>Receipt<select className={field} name="receipt" defaultValue={entry?.receipt_document_id ?? ""}><option value="">None</option>
          {entry?.receipt_document_id && !receipts.data?.some(receipt => receipt.id === entry.receipt_document_id) && <option value={entry.receipt_document_id}>Existing receipt</option>}
          {receipts.data?.map(receipt => <option key={receipt.id} value={receipt.id}>{receipt.display_name}{receipt.gig_id ? " (linked to a gig)" : ""}</option>)}
        </select></label>
      </> : <>
        <label>Start location<input className={field} name="start" maxLength={300} defaultValue={entry?.start_location ?? ""} /></label>
        <label>End location<input className={field} name="end" maxLength={300} defaultValue={entry?.end_location ?? ""} /></label>
      </>}
      <label className="sm:col-span-2">Notes<textarea className={field} name="notes" maxLength={2000} defaultValue={entry?.notes ?? ""} /></label>
      <button className={button + " justify-self-start"}>{entry ? "Save changes" : expenses ? "Add expense" : "Add trip"}</button>
    </form>;
  }
  const failed = entries.error || gigs.error || receipts.error;
  return <section className="gd-tool max-w-5xl space-y-5">
    <h1 className="text-2xl font-semibold">{title}</h1>
    {sp.result === "error" && <p role="alert">Could not save. Check the fields and make sure the selected receipt matches the gig.</p>}
    {sp.result === "saved" && <p role="status">Saved.</p>}
    {failed ? <p role="alert">Could not load records. Try again.</p> : <>
      <form className="flex flex-wrap items-end gap-2">
        <label>Month<input name="month" type="month" defaultValue={month} className={field} /></label>
        {gigFilter && <input type="hidden" name="gig" value={gigFilter} />}
        {sp.removed && <input type="hidden" name="removed" value="1" />}
        <label>Work role<select className={field} name="role" defaultValue={role ?? ""}><WorkRoleOptions roles={roles} /></select></label>
        <button className={button}>Apply</button>
        <Link className="px-2 py-2 underline" href={`/${kind}?month=${month}${role ? "&role=" + encodeURIComponent(role) : ""}${gigFilter ? "&gig=" + gigFilter : ""}${sp.removed ? "" : "&removed=1"}`}>{sp.removed ? "View active records" : "View removed records"}</Link>
      </form>
      {!sp.removed && <><p className="font-semibold">Monthly total {amount(total)}</p>{editor()}</>}
      {!rows.length && <p>No records for this month.</p>}
      <ul className="space-y-3">{rows.map(entry => <li key={entry.id} className="space-y-2 rounded border border-current/20 p-3">
        <p>{entry.expense_date ?? entry.trip_date} · {entry.category_key ? [expenseCategoryLabel(entry.category_key), entry.merchant].filter(Boolean).join(" · ") : entry.purpose} · {amount(quantity(entry))}</p>
        {entry.gig_id && <Link className="text-sm underline" href={`/gigs/${entry.gig_id}`}>Open related gig</Link>}
        {!sp.removed && <details><summary className="cursor-pointer">Edit</summary>{editor(entry)}</details>}
        <form action={action}>
          {returnState()}
          <input type="hidden" name="id" value={entry.id} />
          <button className="text-sm underline" name="command" value={sp.removed ? "restore" : "remove"}>{sp.removed ? "Restore" : "Remove"}</button>
        </form>
      </li>)}</ul>
    </>}
  </section>;
}
