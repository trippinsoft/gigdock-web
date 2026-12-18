import { expenseCategoryLabel } from "./expense-categories";
import { money } from "./format";

type Expense = { expense_date: string; amount: number; merchant: string | null; category_key: string; receipt_document_id: string | null };
type Trip = { trip_date: string; miles: number; purpose: string | null };
type Rate = { effective_from: string; effective_to: string; rate_per_mile: number };

// Match native workFinancials: round per trip, never carry forward an expired rate.
export function summarizeCosts(expenses: Expense[], trips: Trip[], rates: Rate[]) {
  const cents = expenses.reduce((n,e) => n + Math.round(Number(e.amount)*100), 0);
  const receipts = expenses.filter(e => e.receipt_document_id).length;
  const miles = trips.reduce((n,t) => n + Math.round(Number(t.miles)*100), 0) / 100;
  const deductions = trips.map(t => {
    const rate = rates.find(r => r.effective_from <= t.trip_date && t.trip_date < r.effective_to);
    return rate ? Math.round(Number(t.miles)*Number(rate.rate_per_mile)*100) : null;
  });
  const potential = deductions.includes(null) ? "Unknown (missing rate)"
    : money(deductions.reduce<number>((n,v) => n + (v ?? 0), 0)/100);
  const rows = [
    ...expenses.map(e => [e.expense_date, "Expense", [expenseCategoryLabel(e.category_key),e.merchant].filter(Boolean).join(" · "), money(e.amount), "—", "—", e.receipt_document_id ? "Linked" : "Missing"]),
    ...trips.map((t,i) => [t.trip_date, "Mileage", t.purpose || "—", "—", String(t.miles), deductions[i] == null ? "Unknown" : money(deductions[i]/100), "—"]),
  ].sort((a,b) => b[0].localeCompare(a[0]));
  return {
    rows, potential, miles, expenses: money(cents/100),
    checklist: [
      { label: "Expenses", count: expenses.length, desc: expenses.length ? money(cents/100)+" · "+receipts+" of "+expenses.length+" receipts linked" : "No expenses recorded" },
      { label: "Mileage", count: trips.length, desc: trips.length ? miles+" mi · Potential deduction: "+potential : "No mileage recorded" },
    ],
  };
}

export type ReportCosts = ReturnType<typeof summarizeCosts>;

// Fetch until exhausted even when PostgREST caps responses below our requested page size.
export async function allRows<T>(page: (from: number, to: number) => PromiseLike<{data:T[] | null; error:unknown}>, limit = Infinity) {
  const rows:T[] = [];
  while (rows.length < limit) {
    const {data,error} = await page(rows.length, Math.min(rows.length + 499, limit - 1));
    if (error) throw error;
    if (!data) throw new Error("Report data unavailable");
    if (!data.length) return rows;
    rows.push(...data);
  }
  return rows;
}
