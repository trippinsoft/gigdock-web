"use client";

import Link from "next/link";
import WorkRoleOptions from "@/components/WorkRoleOptions";
import { matchesWorkRole, type RoleOption } from "@/lib/work-role-filter";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { callPlatform, listPlatformRows } from "@/lib/platform-client";
import { money } from "@/lib/format";

type Kind = "work-calendar" | "gig-tracker" | "financial-insights" | "pay-checker";
type Work = { primary_role_key: string | null; work_id: string; title: string; start_date: string | null };
type WorkDate = { primary_role_key: string | null; work_date_id: string; work_id: string; title: string; date: string; status: string | null; hours: number | null };
type Totals = { gross_earned: number; gross_received: number; gross_received_for_work_period: number; net_recorded: number; outstanding: number };
const inputClass = "block w-full rounded-md border border-current/25 bg-transparent px-3 py-2";
const buttonClass = "rounded-md bg-blue-700 px-3 py-2 font-medium text-white disabled:opacity-50";

function period(month: string) {
  const [year, number] = month.split("-").map(Number);
  const next = new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 10);
  return { start_date: `${month}-01`, end_date: next };
}

export default function ReferenceSolution({ kind, roles }: { kind: Kind; roles: RoleOption[] }) {
  const [role, setRole] = useState("");
  const [check, setCheck] = useState("");
  const [breakdown, setBreakdown] = useState<{ gross_earned: number; total_paid: number; remaining: number }>();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [revision, refresh] = useState(0);
  const [work, setWork] = useState<Work[]>();
  const [dates, setDates] = useState<WorkDate[]>();
  const [totals, setTotals] = useState<Totals>();
  const [editing, setEditing] = useState<WorkDate>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const attempt = useRef<{ fingerprint: string; key: string } | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const reportError = (error: unknown) => {
      if (!signal.aborted) setError(error instanceof Error ? error.message : "Could not load GigDock data.");
    };
    if (kind === "gig-tracker" || kind === "pay-checker") {
      void listPlatformRows<Work>("list_work", "work_id", {}, signal).then(setWork).catch(reportError);
    } else if (kind === "work-calendar") {
      void listPlatformRows<WorkDate>("list_work_dates", "work_date_id", period(month), signal)
        .then((rows) => setDates(rows.sort((a, b) => a.date.localeCompare(b.date)))).catch(reportError);
    } else {
      void callPlatform<Totals>("get_period_financials", { ...period(month), bucket: "month", ...(role && { primary_role_key: role === "unclassified" ? "" : role }) }, signal)
        .then(setTotals).catch(reportError);
    }
    return () => controller.abort();
  }, [kind, month, revision, role]);

  useEffect(() => {
    if (kind !== "pay-checker" || !check) return;
    const controller = new AbortController();
    void callPlatform<NonNullable<typeof breakdown>[]>("get_work_financials", { gig_id: check }, controller.signal)
      .then(rows => { if (!controller.signal.aborted) setBreakdown(rows[0]); })
      .catch(() => { if (!controller.signal.aborted) setError("Could not check pay for this gig."); });
    return () => controller.abort();
  }, [check, kind]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const rate = form.get("hourly_rate");
    const primaryRole = form.get("primary_role_key");
    const payload = editing
      ? { work_id: editing.work_id, date: editing.date, status: form.get("status"), hours: Number(form.get("hours")) }
      : { title: form.get("title"), date: form.get("date"), ...(rate && { hourly_rate: Number(rate) }), ...(primaryRole && { primary_role_key: primaryRole }) };
    const fingerprint = JSON.stringify(payload);
    if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, key: crypto.randomUUID() };
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await callPlatform(editing ? "set_work_date" : "create_work", { ...payload, request_key: attempt.current.key });
      attempt.current = undefined;
      setNotice(editing ? "Work date saved." : "Work created.");
      setEditing(undefined);
      refresh((previous) => previous + 1);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  const filteredWork = work?.filter(item => matchesWorkRole(item.primary_role_key, role));
  const filteredDates = dates?.filter(item => matchesWorkRole(item.primary_role_key, role));
  return (
    <div className="mt-6 space-y-5">
      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <label className="block max-w-xs">Work role
        <select className={inputClass} value={role} disabled={busy} onChange={event => {
          setRole(event.target.value); setTotals(undefined); setEditing(undefined); setCheck(""); setBreakdown(undefined);
        }}><WorkRoleOptions roles={roles} /></select>
      </label>
      {kind === "pay-checker" && <>
        <label className="block max-w-xs">Gig
          <select className={inputClass} value={check} onChange={event => { setCheck(event.target.value); setBreakdown(undefined); setError(""); }}>
            <option value="">Choose a gig</option>
            {filteredWork?.map(item => <option key={item.work_id} value={item.work_id}>{item.title}</option>)}
          </select>
        </label>
        {breakdown && <section className="space-y-2">
          <p>Gross earned {money(breakdown.gross_earned)}</p>
          <p>Gross paid {money(breakdown.total_paid)}</p>
          <p>Remaining balance {money(breakdown.remaining)}</p>
          <Link className="underline" href={`/gigs/${check}`}>Open gig for work dates and compensation details</Link>
        </section>}
      </>}
      {(kind === "work-calendar" || kind === "financial-insights") && <label className="block max-w-xs">Month
        <input className={inputClass} type="month" value={month} min="2000-01" max="2100-12"
          onChange={(event) => {
            if (!event.target.value) return;
            setDates(undefined);
            setTotals(undefined);
            setEditing(undefined);
            setError("");
            setMonth(event.target.value);
          }} />
      </label>}
      {kind === "financial-insights" && (totals ? (
        <dl className="grid gap-3 sm:grid-cols-2">
          {[
            ["Gross earned", totals.gross_earned], ["Gross cash received", totals.gross_received],
            ["Gross receipts for work in this period", totals.gross_received_for_work_period], ["Recorded net", totals.net_recorded], ["Outstanding on work in this period", totals.outstanding],
          ].map(([label, value]) => <div key={label} className="rounded-md border border-current/20 p-4">
            <dt>{label}</dt><dd className="text-xl font-semibold">{money(Number(value))}</dd>
          </div>)}
        </dl>
      ) : !error && <p>Loading period totals…</p>)}
      {kind === "gig-tracker" && <>
        <form key={revision} onSubmit={save} className="space-y-3 rounded-lg border border-current/20 p-4">
          <h2 className="font-semibold">Create work</h2>
          <label>Title<input className={inputClass} name="title" maxLength={200} required /></label>
          <label>Booked date<input className={inputClass} name="date" type="date" required /></label>
          <label>Hourly rate<input className={inputClass} name="hourly_rate" type="number" min="0" max="1000000" step="0.01" /></label>
          <label>Work role<select name="primary_role_key" className={inputClass}>
            <option value="">Unclassified</option>
            {roles.map(item => <option key={item.role_key} value={item.role_key}>{item.label}</option>)}
          </select></label>
          <button className={buttonClass} disabled={busy}>Create work</button>
          <Link href="/gigs" className="ml-3 underline">Open full Gig Tracker</Link>
        </form>
        {!work && !error && <p>Loading work…</p>}
        {filteredWork?.length === 0 && <p>No active work.</p>}
        <ul className="divide-y divide-current/15">
          {filteredWork?.map((item) => <li key={item.work_id} className="flex justify-between py-2"><Link className="underline" href={`/gigs/${item.work_id}`}>{item.title}</Link><time>{item.start_date}</time></li>)}
        </ul>
      </>}
      {kind === "work-calendar" && <>
        {!dates && !error && <p>Loading work dates…</p>}
        {filteredDates?.length === 0 && <p>No work dates this month.</p>}
        <ul className="divide-y divide-current/15">
          {filteredDates?.map((item) => <li key={item.work_date_id} className="flex flex-wrap justify-between gap-2 py-2">
            <span>{item.date} · {item.title} · {item.status?.replaceAll("_", " ")} · {item.hours ?? 0} h</span>
            <button type="button" className="underline" disabled={busy || item.status === "paid"} onClick={() => setEditing(item)}
              aria-label={`Edit ${item.title} on ${item.date}`}>Edit</button>
          </li>)}
        </ul>
        {editing && <form key={editing.work_date_id} onSubmit={save} className="space-y-3 rounded-lg border border-current/20 p-4">
          <h2 className="font-semibold">{editing.title} · {editing.date}</h2>
          <div><label htmlFor="reference-work-status">Status</label><select id="reference-work-status" className={inputClass} name="status" defaultValue={editing.status ?? "booked"}>
            <option value="booked">Booked</option><option value="worked">Worked</option>
            <option value="availability_checked">Availability check</option>
          </select></div>
          <label>Hours<input className={inputClass} name="hours" type="number" min="0" max="24" step="0.25" required defaultValue={editing.hours ?? 0} /></label>
          <button className={buttonClass} disabled={busy}>Save work date</button>
          <button type="button" className="ml-3 underline" disabled={busy} onClick={() => setEditing(undefined)}>Cancel</button>
        </form>}
      </>}
    </div>
  );
}
