import { expenseCategoryKey } from "./expense-categories";
import type { FreelanceEngagement, ProjectBilling } from "@/lib/freelance";
import type { createSupabaseServer } from "@/lib/supabase-server";
import { presentWorkRows, type WorkQuery, type WorkRow } from "@/lib/assistant-chat";

type Supabase = Awaited<ReturnType<typeof createSupabaseServer>>;
const rows = (x: unknown): Record<string, unknown>[] => Array.isArray(x) ? x : [];
const word = (x: unknown, max = 100) => typeof x === "string" ? x.slice(0, max) : undefined;
const number = (x: unknown) => typeof x === "number" && Number.isFinite(x) ? x : undefined;

export async function readAssistantWork(supabase: Supabase, userId: string, query: WorkQuery) {
  const { dataset, start, end, gig_id } = query;
  const role = query.work_role === "unclassified" ? "" : query.work_role;
  const queryError = { error: "GigDock could not load these records." };
  const show = <T extends WorkRow>(data: T[]) => presentWorkRows(data, query);
  if (dataset === "unassigned_time") {
    if (gig_id || role !== undefined || query.category || query.filter) return { error: "Unassigned time has no project or work role." };
    const {data,error} = await supabase.rpc("platform_personal_time");
    if (error || !Array.isArray(data?.entries)) return queryError;
    const entries: NonNullable<FreelanceEngagement["time_entries"]> = data.entries;
    return show(entries.filter(t => (!start || t.worked_on >= start) && (!end || t.worked_on <= end)
      && (!query.search || t.notes.toLowerCase().includes(query.search.toLowerCase())))
      .map(t => ({date:t.worked_on, minutes:t.minutes, billable:t.billable,
        billable_minutes:t.billable ? t.minutes : 0, notes:word(t.notes)})));
  }
  if (dataset === "project_billing") {
    if (!gig_id) return { error: "Look up a freelance project work ID first." };
    if (start || end || query.work_role || query.exclude) return { error: "Project invoice balances are current. Use period financial reads for date filters." };
    const result = await supabase.rpc("platform_project_billing", { p_work_id: gig_id });
    const billing = result.data as ProjectBilling | null;
    if (result.error || !billing) return queryError;
    const issued = billing.invoices.filter(invoice => invoice.status !== "draft" && invoice.status !== "void");
    const invoiceRows = issued.map(invoice => ({
      title: invoice.number, date: invoice.invoice_date, due_date: invoice.due_date,
      gross: invoice.amount, outstanding: invoice.balance, overdue: invoice.overdue, status: invoice.status,
    }));
    return { ...show(invoiceRows), unbilled_minutes: billing.unbilled_minutes,
      outstanding: issued.reduce((sum, invoice) => sum + Math.round(invoice.balance * 100), 0) / 100,
      overdue: issued.reduce((sum, invoice) => sum + (invoice.overdue ? Math.round(invoice.balance * 100) : 0), 0) / 100 };
  }
  if (dataset === "freelance_projects" || dataset === "project_time") {
    if (query.work_role || query.category || query.filter) return { error: "Use a project name or work ID for this view." };
    if (dataset === "project_time" && !gig_id) return { error: "Look up the freelance project work ID first." };
    const { data, error } = await supabase.rpc("platform_list_freelance", { p_work_id: gig_id ?? null });
    if (error || !data) return queryError;
    const work = data as FreelanceEngagement[];
    if (dataset === "project_time") {
      const entries = (work[0]?.time_entries ?? []).filter(t => (!start || t.worked_on >= start) && (!end || t.worked_on <= end) && (!query.search || t.notes.toLowerCase().includes(query.search.toLowerCase())));
      if (query.view === "summary" && !query.exclude) {
        const minutes = entries.reduce((sum, t) => sum + t.minutes, 0);
        const billable_minutes = entries.reduce((sum, t) => sum + (t.billable ? t.minutes : 0), 0);
        return { count: entries.length, minutes, billable_minutes };
      }
      const state = await supabase.rpc("platform_project_billing", { p_work_id: gig_id });
      if (state.error) return queryError;
      const status = (state.data as ProjectBilling | null)?.time_status ?? {};
      return show(entries.map(t => ({ id: t.id, date: t.worked_on, minutes: t.minutes, billable_minutes:t.billable ? t.minutes : 0, billable: t.billable, billing_status: status[t.id], notes: word(t.notes) })));
    }
    if (start || end) return { error: "Freelance project balances are current. Use a dated earnings or payments read for period totals." };
    return show(work.filter(w => !query.search || `${w.title} ${w.client}`.toLowerCase().includes(query.search.toLowerCase()))
      .map(w => ({ id: w.work_id, title: word(w.title), client: word(w.client), gross: w.gross_earned,
        cash_received: w.total_paid, estimated_profit: w.estimated_profit, earned_outstanding: w.earned_outstanding,
        invoice_balance: w.invoice?.balance, invoice_status: w.invoice?.status, overdue: w.invoice?.overdue })));
  }
  if (dataset === "work_roles" || role) {
    const catalog = await supabase.from("work_roles_catalog").select("role_key,label").eq("is_active", true).order("sort_order");
    if (catalog.error) return queryError;
    if (dataset === "work_roles") return { roles: [...catalog.data, { role_key: "unclassified", label: "Unclassified" }] };
    if (!catalog.data.some(item => item.role_key === role)) return { error: "Unknown work role. Look up the catalog." };
  }
  if (role !== undefined && (dataset === "company_earnings" || (dataset === "gigs" && query.filter) || dataset === "gig_financials")) {
    return { error: "For an occupation, use worked_gigs, earnings_summary, outstanding, payments or gigs without the attention filter." };
  }
  if (dataset === "company_earnings" || (dataset === "gigs" && query.filter)) {
    if (dataset === "company_earnings" && !query.search) return { error: "Specify a company or client name with search." };
    if (dataset === "company_earnings" && query.exclude) return { error: "Read the individual records before excluding one." };
    if (dataset === "gigs" && (start || end)) return { error: "The attention filter applies to the active gig list without date filters." };
    const { data, error } = await supabase.rpc("platform_assistant_read", {
      p_operation: dataset === "company_earnings" ? "get_earnings_by_company" : "list_gigs",
      p_start: start ?? null, p_end: end ?? null, p_company: dataset === "company_earnings" ? query.search : null,
      p_filter: query.filter ?? null, p_search: dataset === "gigs" ? query.search ?? null : null,
    });
    if (error || !data || data.error) return queryError;
    const records = show(rows(data.gigs).map(r => ({
      id: word(r.id ?? r.gig_id), date: word(r.start_date), title: word(r.title), company: word(r.company),
      gross: number(r.gross_earned), outstanding: number(r.outstanding),
    })));
    return dataset === "company_earnings"
      ? { gross: data.gross_earned, received: data.received, outstanding: data.outstanding, ...records }
      : records;
  }
  const periodSummary = dataset === "outstanding" || dataset === "earnings_summary";
  if (periodSummary && (query.search || query.category || query.exclude || gig_id)) return { error: "Use a record dataset when selecting particular rows." };
  if (dataset === "gig_financials" || (periodSummary && role === undefined && (!start || !end))) {
    if (query.search || query.category || query.exclude || (dataset !== "gig_financials" && gig_id))
      return { error: "Use a record dataset when selecting particular rows." };
    if (dataset === "gig_financials" && !gig_id) return { error: "Look up the gig ID first." };
    const { data, error } = await supabase.rpc("platform_assistant_read", {
      p_operation: dataset === "gig_financials" ? "get_gig_financials" : dataset === "outstanding" ? "get_outstanding" : "get_earnings",
      p_start: start ?? null, p_end: end ?? null, p_gig_id: gig_id ?? null,
    });
    if (error || !data) return queryError;
    if (data.error) return { error: "The gig was not found." };
    const out = { gross: data.gross_earned, received: data.received, outstanding: data.outstanding, worked_gigs: data.gig_count, worked_days: data.days_worked ?? data.worked_days };
    if (dataset === "outstanding") return { ...out, ...show(rows(data.items).map(r => ({
      id: word(r.gig_id), title: word(r.title), outstanding: number(r.outstanding),
    }))) };
    if (dataset === "gig_financials") return { ...out, title: word(data.title), ...show(rows(data.dates).map(r => ({
      date: word(r.date), status: word(r.status), gross: number(r.earned), hours: number(r.hours), reason: word(r.reason, 130),
    }))) };
    return out;
  }
  if (dataset === "worked_gigs" || dataset === "payments" || dataset === "monthly_earnings" || periodSummary) {
    if (!start || !end) return { error: "Provide a start and end date for this dataset." };
    const next = new Date(end + "T00:00:00Z");
    next.setUTCDate(next.getUTCDate() + 1);
    const { data, error } = await supabase.rpc("load_insights_overview", {
      p_start_date: start, p_end_date: next.toISOString().slice(0, 10), p_bucket: "year", ...(role !== undefined && { p_primary_role_key: role }),
    });
    if (error || !data) return queryError;
    if (dataset === "monthly_earnings") return show(rows(data.trend).map(r => ({ date: word(r.date), gross: number(r.gross) })));
    if (dataset === "earnings_summary") return {
      gross: data.gross_earned, received: data.received, gross_received_for_work_period: rows(data.gigs).reduce((total, gig) => total + Math.round((number(gig.received) ?? 0) * 100), 0) / 100,
      paid_against_work: data.paid, outstanding: data.outstanding,
      worked_gigs: data.gigs_worked, worked_days: data.days_worked,
    };
    if (dataset === "outstanding") return { outstanding: data.outstanding, ...show(rows(data.outstanding_items).map(r => ({
      id: word(r.gig_id), title: word(r.title), date: word(r.worked_date), gross: number(r.earned), outstanding: number(r.outstanding),
    }))) };
    const key = dataset === "payments" ? "payments" : "gigs";
    return show(rows(data[key]).filter(r =>
      (!gig_id || r.gig_id === gig_id) && (!query.search || String(r.title).toLowerCase().includes(query.search.toLowerCase()))
    ).map(r => ({
      id: word(r.id ?? r.gig_id), gig_id: word(r.gig_id), title: word(r.title),
      date: word(r.pay_date ?? r.first_worked_date), gross: number(r.gross), net: number(r.net),
      days_worked: number(r.days_worked), paid_against_work: number(r.received), outstanding: number(r.outstanding),
    })));
  }

  const direct = {
    gigs: { table: "gigs", columns: "id,title,start_date,status_overall", date: "start_date" },
    work_dates: { table: "gig_dates", columns: "id,gig_id,date,status_for_day,hours_total", date: "date" },
    expenses: { table: "work_expenses", columns: "id,gig_id,expense_date,amount,category_key,merchant", date: "expense_date" },
    mileage: { table: "work_mileage", columns: "id,gig_id,trip_date,miles,purpose", date: "trip_date" },
  } as const;
  const spec = direct[dataset];
  if (dataset === "expenses" || dataset === "mileage") {
    const allowed = await supabase.rpc("can_use_expenses_mileage");
    if (allowed.data !== true) return { error: "The account does not have expense and mileage access." };
  }
  const rolePath = dataset === "gigs" ? "primary_role_key" : "gig.primary_role_key";
  const related = role !== undefined && dataset !== "gigs";
  const columns = spec.columns + (related ? ",gig:gigs!inner(primary_role_key)" : dataset === "gigs" ? ",primary_role_key" : "");
  let select = supabase.from(spec.table).select(columns).eq("user_id", userId).is("deleted_at", null);
  if (related) select = select.is("gig.deleted_at", null);
  if (role === "") select = select.is(rolePath, null);
  else if (role) select = select.eq(rolePath, role);
  if (start) select = select.gte(spec.date, start);
  if (end) select = select.lte(spec.date, end);
  if (gig_id) select = select.eq(dataset === "gigs" ? "id" : "gig_id", gig_id);
  if (query.category && (dataset === "expenses" || dataset === "mileage")) select = select.eq(dataset === "expenses" ? "category_key" : "purpose", dataset === "expenses" ? expenseCategoryKey(query.category) : query.category);
  if (query.search && (dataset === "gigs" || dataset === "expenses")) select = select.ilike(dataset === "gigs" ? "title" : "merchant", `%${query.search.replace(/[\\%_]/g, "\\$&")}%`);
  const { data, error } = await select.order(spec.date, { ascending: true }).order("id").limit(501);
  if (error) return queryError;
  if ((data?.length ?? 0) > 500) return { error: "Too many matching records. Query a shorter date range before calculating a total." };
  return show(rows(data).map(r => ({
    id: word(r.id), gig_id: word(r.gig_id), date: word(r[spec.date]), title: word(r.title ?? r.merchant),
    work_role: word(r.primary_role_key),
    status: word(r.status_overall ?? r.status_for_day), category: word(r.category_key ?? r.purpose),
    amount: number(r.amount), miles: number(r.miles), hours: number(r.hours_total),
  })));
}
