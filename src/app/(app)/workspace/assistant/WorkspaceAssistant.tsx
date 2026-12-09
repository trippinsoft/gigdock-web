"use client";

import Link from "next/link";
import Markdown from "react-markdown";
import { useRef, useState, type FormEvent } from "react";
import { money } from "@/lib/format";
import { callPlatform, listPlatformRows } from "@/lib/platform-client";
import { assistantIntent, followingDate, paymentAmount, suggestedPaymentAmount, workDateHours, workDateStatus, workDateStatuses, type WorkDateStatus } from "@/lib/workspace-assistant";

import { directAssistantRead, parseAssistantPlan, planAssistantRead, type ReadPlan } from "@/lib/assistant-reads";
import AssistantReadResult, { answerFact, EarningsComparison, type ReadResult } from "./AssistantReadResult";

type Work = { work_id: string; title: string; start_date?: string | null };
type Balance = Work & { remaining: number; company: string | null };
type SavedDate = { work_date_id: string; work_id: string; status: string | null; hours: number | null };
type Review =
  | { kind: "payment"; key: string; gig: Work; date: string; amount: number }
  | { kind: "workDate"; key: string; gig: Work; date: string; status: WorkDateStatus; hours: number; before: SavedDate };
type Reply =
  | { kind: "help" }
  | { kind: "read"; results: { plan: ReadPlan; result: ReadResult }[]; answer?: string }
  | { kind: "payment"; work: Work[]; amount: string }
  | { kind: "workDate"; work: Work[] }
  | { kind: "builder" }
  | { kind: "saved"; text: string; href: string; label: string };

const prompts = ["Which gigs still owe me money?", "Compare earnings this month vs last month", "List gigs missing dates", "Record a payment", "Update a work date"];
const field = "mt-1 block w-full rounded-md border border-current/25 bg-transparent px-3 py-2";
const primary = "rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50";
const secondary = "rounded-md border border-current/25 px-3 py-2 text-sm disabled:opacity-50";

export default function WorkspaceAssistant({ haikuPilot = false }: { haikuPilot?: boolean }) {
  const [prompt, setPrompt] = useState("");
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState<Reply>();
  const [review, setReview] = useState<Review>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const lock = useRef(false);
  const previousReads = useRef<ReadPlan[]>([]);
  const [notice, setNotice] = useState("");

  async function run(action: () => Promise<void>, failure: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError(failure);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function read(plans: ReadPlan[], includeArchived = false, prompt = "") {
    const results = await Promise.all(plans.map(async (plan): Promise<{ plan: ReadPlan; result: ReadResult }> => {
      if (includeArchived && plan.operation === "get_outstanding" && !plan.start && !plan.end) {
        const balances = await listPlatformRows<Balance>("list_outstanding_work", "work_id");
        const items = balances.map((gig) => ({ ...gig, id: gig.work_id, outstanding: gig.remaining }));
        return { plan, result: { includes_archived: true, items } };
      }
      const response = await fetch("/api/platform/assistant", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(plan),
      });
      if (!response.ok) throw new Error("Query failed");
      const { data } = await response.json() as { data: ReadResult };
      return { plan, result: data };
    }));
    previousReads.current = plans;
    setReply({ kind: "read", results });
    if (haikuPilot && prompt && results.every(({ plan, result }) => !result.error && plan.operation !== "list_gigs" && plan.operation !== "list_payment_receipts")) {
      try {
        const response = await fetch("/api/platform/assistant/plan", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, facts: results.map(({ plan, result }) => answerFact(plan, result)) }),
        });
        if (response.ok) {
          const { answer } = await response.json();
          if (typeof answer === "string") setReply({ kind: "read", results, answer });
        }
      } catch {
        // The verified result is already visible.
      }
    }
  }

  function explainGig(id: string, title: string) {
    if (review || lock.current) return;
    setQuestion(`Explain pay for ${title}`);
    void run(() => read([{ operation: "get_gig_financials", gig_id: id }]), "GigDock couldn’t load this gig’s financials.");
  }

  function ask(text: string) {
    if (!text.trim() || review || lock.current) return;
    setQuestion(text.trim());
    setNotice("");
    setPrompt("");
    setReply(undefined);
    void run(async () => {
      const intent = assistantIntent(text);
      if (intent === "payment") {
        const [active, outstanding] = await Promise.all([
          listPlatformRows<Work>("list_work", "work_id"),
          listPlatformRows<Balance>("list_outstanding_work", "work_id"),
        ]);
        const work = [...new Map([...outstanding, ...active].map((gig) => [gig.work_id, gig])).values()];
        work.sort((a, b) => a.title.localeCompare(b.title));
        setReply({ kind: "payment", work, amount: suggestedPaymentAmount(text) });
      } else if (intent === "workDate") {
        const work = await listPlatformRows<Work>("list_work", "work_id");
        work.sort((a, b) => a.title.localeCompare(b.title));
        setReply({ kind: "workDate", work });
      } else if (intent === "builder") {
        setReply({ kind: "builder" });
      } else {
        const direct = directAssistantRead(text, new Date(), previousReads.current.at(-1));
        if (direct) {
          await read([direct], false, text);
          return;
        }
        if (haikuPilot) {
          try {
            const today = new Intl.DateTimeFormat("sv-SE").format(new Date());
            const response = await fetch("/api/platform/assistant/plan", {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ prompt: text, previous: previousReads.current, today }),
            });
            if (response.ok) {
              const plan = parseAssistantPlan(await response.text());
              if (plan) {
                if (plan.plans.length) await read(plan.plans, /\barchived\b/i.test(text), text);
                if (plan.clarification && !plan.plans.length) setNotice(plan.clarification);
                return;
              }
            }
            setNotice(response.status === 429
              ? "The AI pilot allowance has been used. Basic queries are still available."
              : "The AI pilot is unavailable. Basic queries are still available.");
          } catch {
            setNotice("The AI pilot is unavailable. Basic queries are still available.");
          }
        }
        const plans = planAssistantRead(text, previousReads.current.at(-1));
        if (plans.length) await read(plans, /\barchived\b/i.test(text));
        else setReply({ kind: "help" });
      }
    }, "The assistant couldn’t load this request. Please try again.");
  }

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || review) return;
    const form = new FormData(event.currentTarget);
    setError("");
    setSaveFailed(false);
    if (reply?.kind !== "payment" && reply?.kind !== "workDate") return;
    const gig = reply.work.find((item) => item.work_id === form.get("gig"));
    const date = String(form.get("date") ?? "");
    const end = followingDate(date);
    if (!gig || !end) {
      setError("Choose a gig and enter a valid date.");
      return;
    }
    if (reply.kind === "payment") {
      const amount = paymentAmount(String(form.get("amount") ?? ""));
      if (amount === null) {
        setError("Enter a positive gross payment amount.");
        return;
      }
      setReview({ kind: "payment", key: crypto.randomUUID(), gig, date, amount });
      return;
    }
    const status = String(form.get("status"));
    const hours = workDateHours(String(form.get("hours") ?? ""));
    if (!workDateStatus(status) || hours === null) {
      setError("Choose a status and enter hours from 0 to 24.");
      return;
    }
    void run(async () => {
      const dates = await listPlatformRows<SavedDate>("list_work_dates", "work_date_id", { start_date: date, end_date: end });
      const before = dates.find((item) => item.work_id === gig.work_id);
      if (!before || !workDateStatus(before.status ?? "")) {
        setError("Choose an existing availability-checked, booked, or worked date. Open Work Calendar for other dates.");
        return;
      }
      setReview({ kind: "workDate", key: crypto.randomUUID(), gig, date, status, hours, before });
    }, "GigDock couldn’t load the work date. Please try again.");
  }

  function confirm() {
    if (!review) return;
    void run(async () => {
      setSaveFailed(true);
      if (review.kind === "payment") {
        await callPlatform("record_payment", {
          request_key: review.key, gig_id: review.gig.work_id, pay_date: review.date, gross_pay: review.amount,
        });
        setReply({ kind: "saved", text: `Recorded ${money(review.amount)} for ${review.gig.title}.`,
          href: `/gigs/${review.gig.work_id}`, label: "View gig" });
      } else {
        await callPlatform("set_work_date", {
          request_key: review.key, work_id: review.gig.work_id, date: review.date, status: review.status, hours: review.hours,
        });
        setReply({ kind: "saved", text: `Updated ${review.gig.title} on ${review.date}.`,
          href: "/workspace/work-calendar", label: "Open Work Calendar" });
      }
      setReview(undefined);
      setSaveFailed(false);
    }, "GigDock couldn’t confirm the save. Retry from this review to reuse the same request.");
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-wrap gap-2">
        {prompts.map((example) => (
          <button type="button" key={example} className={secondary} onClick={() => ask(example)} disabled={busy || !!review}>{example}</button>
        ))}
      </div>
      <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); ask(prompt); }}>
        <label className="min-w-0 flex-1 text-sm">Ask GigDock
          <input className={field} value={prompt} maxLength={500} required disabled={busy || !!review}
            onChange={(event) => setPrompt(event.target.value)} placeholder="Which gigs still owe me money?" />
        </label>
        <button className={primary} disabled={busy || !!review}>Send</button>
      </form>

      {question && <p className="ml-auto w-fit rounded-xl bg-zinc-100 px-4 py-2 dark:bg-zinc-800">{question}</p>}
      {busy && <p role="status">{review ? "Saving…" : "Looking that up…"}</p>}
      {error && <p role="alert" className="text-red-700 dark:text-red-400">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {reply && (
        <section aria-label="Assistant response" className="space-y-3 rounded-xl border border-current/20 p-5">
          {reply.kind === "help" && <p>Try asking about earnings last year, pay from a company, missing gig details, or outstanding balances. You can also record a payment or update a work date.</p>}
          {reply.kind === "builder" && <p>Create and share solutions in <Link className="underline" href="/workspace/builder">GigDock Builder</Link>.</p>}
          {reply.kind === "read" && <div className="space-y-4">
            {reply.answer && (
              <div className="break-words [&_p+p]:mt-3 [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-5 [&_ol]:pl-5 [&_li+li]:mt-1">
                <Markdown skipHtml disallowedElements={["a", "img"]} unwrapDisallowed>{reply.answer}</Markdown>
              </div>
            )}
            <EarningsComparison entries={reply.results} />
            {reply.results.map(({ plan, result }, index) => (
              <AssistantReadResult key={index} result={result} plan={plan} onGig={explainGig} busy={busy} narrated={!!reply.answer}
                compact={plan.operation === "get_earnings" && !result.error &&
                  reply.results.filter((entry) => entry.plan.operation === "get_earnings" && !entry.result.error).length > 1} />
            ))}
          </div>}
          {(reply.kind === "payment" || reply.kind === "workDate") && reply.work.length === 0 && <p>Add a gig before recording a payment.</p>}
          {(reply.kind === "payment" || reply.kind === "workDate") && reply.work.length > 0 && (
            <form onSubmit={prepare} className="space-y-3">
              <fieldset disabled={busy || !!review} className="space-y-3">
                <legend className="font-semibold">{reply.kind === "payment" ? "Payment details" : "Work-date details"}</legend>
                <div>
                  <label htmlFor="assistant-payment-gig" className="block text-sm">Gig</label>
                  <select id="assistant-payment-gig" name="gig" className={field} defaultValue="" required>
                    <option value="" disabled>Choose a gig</option>
                    {reply.work.map((gig) => (
                      <option value={gig.work_id} key={gig.work_id}>{gig.title}{gig.start_date ? ` · ${gig.start_date}` : ""}</option>
                    ))}
                  </select>
                </div>
                <label className="block text-sm">{reply.kind === "payment" ? "Payment date" : "Work date"}
                  <input type="date" name="date" className={field} required />
                </label>
                {reply.kind === "payment" ? (
                  <label className="block text-sm">Gross amount (USD)
                    <input name="amount" inputMode="decimal" className={field} defaultValue={reply.amount} maxLength={12} required />
                  </label>
                ) : (
                  <>
                    <label htmlFor="assistant-date-status" className="block text-sm">New status</label>
                    <select id="assistant-date-status" name="status" className={field} defaultValue="" required>
                      <option value="" disabled>Choose a status</option>
                      {workDateStatuses.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}
                    </select>
                    <label className="block text-sm">New total hours
                      <input type="number" name="hours" className={field} min={0} max={24} step="0.01" required />
                    </label>
                  </>
                )}
                <button className={primary}>{reply.kind === "payment" ? "Review payment" : "Review work date"}</button>
              </fieldset>
            </form>
          )}
          {reply.kind === "saved" && <p role="status">{reply.text} <Link className="underline" href={reply.href}>{reply.label}</Link></p>}
        </section>
      )}
      {review && (
        <section aria-label="Confirm change" className="space-y-3 rounded-xl border border-current/30 p-5">
          <h2 className="font-semibold">{review.kind === "payment" ? "Confirm payment" : "Confirm work-date update"}</h2>
          {review.kind === "payment" ? (
            <p>{money(review.amount)} gross for <Link className="underline" href={`/gigs/${review.gig.work_id}`}>{review.gig.title}</Link> on {review.date}.</p>
          ) : (
            <div>
              <p>{review.gig.title} on {review.date}</p>
              <p>Current: {review.before.status?.replaceAll("_", " ")}, {review.before.hours ?? "no"} hours</p>
              <p>New: {review.status.replaceAll("_", " ")}, {review.hours} hours</p>
            </div>
          )}
          <div className="flex gap-2">
            <button type="button" className={primary} disabled={busy} onClick={confirm}>
              {busy ? "Saving…" : saveFailed ? "Retry save" : review.kind === "payment" ? "Record payment" : "Save work-date update"}
            </button>
            {!saveFailed && <button type="button" className={secondary} disabled={busy} onClick={() => setReview(undefined)}>Back to details</button>}
          </div>
        </section>
      )}
    </div>
  );
}
