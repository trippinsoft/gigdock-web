"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { money } from "@/lib/format";
import { callPlatform, listPlatformRows } from "@/lib/platform-client";

type Balance = { gross_earned: number; total_paid: number; remaining: number };
type Outstanding = Balance & { work_id: string; title: string; company: string | null };
type Receipt = { payment_id: string; pay_date: string; gross_pay: number | null; net_pay: number | null; notes: string | null };

const input = "block w-full rounded-md border border-current/25 bg-transparent px-3 py-2";
const action = "rounded-md bg-blue-700 px-3 py-2 font-medium text-white disabled:opacity-50";
const message = (error: unknown) => error instanceof Error ? error.message : "Could not load the requested data.";

export default function PaymentMonitor() {
  const [gigs, setGigs] = useState<Outstanding[]>();
  const [selected, setSelected] = useState<Outstanding>();
  const [balance, setBalance] = useState<Balance>();
  const [payments, setPayments] = useState<Receipt[]>();
  const [editing, setEditing] = useState<Receipt>();
  const [revision, refresh] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const attempt = useRef<{ payload: string; key: string } | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    void listPlatformRows<Outstanding>("list_outstanding_work", "work_id", {}, controller.signal)
      .then(setGigs)
      .catch((error: unknown) => { if (!controller.signal.aborted) setError(message(error)); });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    const args = { gig_id: selected.work_id };
    void Promise.all([
      listPlatformRows<Receipt>("list_payments", "payment_id", args, controller.signal),
      callPlatform<Balance[]>("get_work_financials", args, controller.signal),
    ]).then(([rows, totals]) => {
      setPayments(rows);
      setBalance(totals[0]);
    }).catch((error: unknown) => { if (!controller.signal.aborted) setError(message(error)); });
    return () => controller.abort();
  }, [selected, revision]);

  function select(gig: Outstanding) {
    setSelected(gig);
    setBalance(gig);
    setPayments(undefined);
    setEditing(undefined);
    setError("");
    setNotice("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    const form = new FormData(event.currentTarget);
    const net = String(form.get("net_pay"));
    const notes = String(form.get("notes")).trim();
    const payload = {
      gig_id: selected.work_id,
      pay_date: form.get("pay_date"),
      gross_pay: Number(form.get("gross_pay")),
      ...(net !== "" && { net_pay: Number(net) }),
      ...(notes !== "" && { notes }),
      ...(editing && { payment_id: editing.payment_id }),
    };
    const fingerprint = JSON.stringify(payload);
    if (attempt.current?.payload !== fingerprint) attempt.current = { payload: fingerprint, key: crypto.randomUUID() };
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await callPlatform(editing ? "edit_payment" : "record_payment", { ...payload, request_key: attempt.current.key });
      attempt.current = undefined;
      setEditing(undefined);
      setNotice(editing ? "Payment updated." : "Payment recorded.");
      refresh((previous) => previous + 1);
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 space-y-6">
      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <section aria-labelledby="outstanding">
        <h2 id="outstanding" className="text-xl font-semibold">Outstanding work</h2>
        {!gigs && !error && <p>Loading balances…</p>}
        {gigs?.length === 0 && <p>No outstanding balances.</p>}
        <ul className="divide-y divide-current/15">
          {gigs?.map((gig) => (
            <li key={gig.work_id}>
              <button className="flex w-full justify-between gap-3 py-3 text-left" onClick={() => select(gig)}
                aria-pressed={selected?.work_id === gig.work_id} disabled={busy}>
                <span>{gig.title}{gig.company && <span className="block text-sm opacity-70">{gig.company}</span>}</span>
                <span>{money(gig.remaining)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {selected && (
        <section aria-labelledby="payment-detail" className="space-y-4 rounded-xl border border-current/20 p-5">
          <h2 id="payment-detail" className="text-xl font-semibold">{selected.title}</h2>
          {balance && <dl className="grid grid-cols-3 gap-3 text-sm">
            <div><dt>Earned</dt><dd>{money(balance.gross_earned)}</dd></div>
            <div><dt>Received</dt><dd>{money(balance.total_paid)}</dd></div>
            <div><dt>Outstanding</dt><dd>{money(balance.remaining)}</dd></div>
          </dl>}
          <h3 className="font-medium">Payment history</h3>
          {payments?.length === 0 && <p>No payments yet.</p>}
          <ul>
            {payments?.map((payment) => (
              <li key={payment.payment_id} className="flex items-center justify-between gap-3 py-2">
                <span>{payment.pay_date} · {money(payment.gross_pay)}</span>
                <button className="underline" type="button" disabled={busy} onClick={() => setEditing(payment)}
                  aria-label={`Edit payment on ${payment.pay_date} for ${money(payment.gross_pay)}`}>Edit</button>
              </li>
            ))}
          </ul>
          <form key={`${selected.work_id}/${editing?.payment_id ?? "new"}/${revision}`} onSubmit={save} className="space-y-3">
            <h3 className="font-medium">{editing ? "Edit payment" : "Record payment or correction"}</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <label>Payment date<input className={input} name="pay_date" type="date" required defaultValue={editing?.pay_date} /></label>
              <label>Gross amount<input className={input} name="gross_pay" type="number" step="0.01" required defaultValue={editing?.gross_pay ?? ""} /></label>
              <label>Net amount<input className={input} name="net_pay" type="number" step="0.01" defaultValue={editing?.net_pay ?? ""} /></label>
            </div>
            <label>Notes<input className={input} name="notes" maxLength={4000} defaultValue={editing?.notes ?? ""} /></label>
            <p className="text-sm opacity-75">Use a negative amount for a refund or reversal.</p>
            <button className={action} disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Record payment"}</button>
            {editing && <button type="button" className="ml-3 underline" disabled={busy} onClick={() => setEditing(undefined)}>Cancel</button>}
          </form>
        </section>
      )}
    </div>
  );
}
