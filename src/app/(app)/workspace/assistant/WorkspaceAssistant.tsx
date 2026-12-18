"use client";

import Link from "next/link";
import Markdown from "react-markdown";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { draftInvoiceReady } from "@/lib/assistant-invoice";
import { gigDraftReady } from "@/lib/assistant-gig-draft";
import { money } from "@/lib/format";
import { callPlatform, listPlatformRows } from "@/lib/platform-client";
import { assistantIntent, followingDate, paymentAmount, suggestedPaymentAmount, workDateHours, workDateStatus, workDateStatuses, type WorkDateStatus } from "@/lib/workspace-assistant";

import { planAssistantRead, type ReadPlan } from "@/lib/assistant-reads";
import type { AssistantContext, AssistantThread, AssistantThreadListItem } from "@/lib/assistant-thread";
import AssistantReadResult, { EarningsComparison, type ReadResult } from "./AssistantReadResult";

type Work = { work_id: string; title: string; start_date?: string | null };
type Balance = Work & { remaining: number; company: string | null };
type SavedDate = { work_date_id: string; work_id: string; date: string; status: string | null; hours: number | null };
type Review =
  | { kind: "payment"; key: string; gig: Work; date: string; amount: number }
  | { kind: "workDate"; key: string; gig: Work; date: string; status: WorkDateStatus; hours: number; before: SavedDate };
type Reply =
  | { kind: "help" }
  | { kind: "read"; results: { plan: ReadPlan; result: ReadResult }[] }
  | { kind: "payment"; work: Work[]; amount: string }
  | { kind: "workDate"; work: Work[] }
  | { kind: "builder" }
  | { kind: "saved"; text: string; href: string; label: string };

const prompts = ["Which gigs still owe me money?", "Compare earnings this month vs last month", "List gigs missing dates", "Record a payment", "Update a work date"];
const field = "mt-1 block w-full rounded-md border border-current/25 bg-transparent px-3 py-2";
const primary = "rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50";
const secondary = "rounded-md border border-current/25 px-3 py-2 text-sm disabled:opacity-50";

const activeThreadKey = "gigdock.assistant.thread";

export default function WorkspaceAssistant({ haikuPilot = false, context = "workspace", contextGigId, initialPrompt = "", compactPanel = false }: {
  haikuPilot?: boolean; context?: AssistantContext; contextGigId?: string; initialPrompt?: string; compactPanel?: boolean;
}) {
  const composerId = useId();
  const [prompt, setPrompt] = useState(initialPrompt);
  const [threads, setThreads] = useState<AssistantThreadListItem[]>([]);
  const [thread, setThread] = useState<AssistantThread>();
  const [loadingThread, setLoadingThread] = useState(haikuPilot);
  const [older, setOlder] = useState(false);
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState<Reply>();
  const [review, setReview] = useState<Review>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const lock = useRef(false);
  const previousReads = useRef<ReadPlan[]>([]);

  const [notice, setNotice] = useState("");
  const messages = useRef<HTMLDivElement>(null);
  const lastTurn = thread?.turns.at(-1)?.id;
  const draft = thread?.gigDraft;
  const invoiceDraft = thread?.invoiceDraft;
  const timeDraft = thread?.projectTimeDraft;

  useEffect(() => {
    const scrollArea = messages.current;
    if (scrollArea) scrollArea.scrollTop = scrollArea.scrollHeight;
  }, [thread?.id, lastTurn, question, reply, review, error]);

  useEffect(() => {
    if (!haikuPilot) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/platform/assistant/threads", { signal: controller.signal });
        if (!response.ok) throw new Error("Conversation list unavailable");
        const { data } = await response.json() as { data: AssistantThreadListItem[] };
        if (controller.signal.aborted) return;
        setThreads(data);
        const selected = data.find(item => item.id === localStorage.getItem(activeThreadKey));
        if (selected) {
          const saved = await fetch(`/api/platform/assistant/threads?id=${selected.id}`, { signal: controller.signal });
          if (!saved.ok) throw new Error("Conversation unavailable");
          const { data: restored } = await saved.json() as { data: AssistantThread };
          if (!controller.signal.aborted) {
            setThread(restored);
            setOlder(restored.turns.length === 25);
          }
        }
      } catch {
        if (!controller.signal.aborted) setNotice("Saved conversations couldn’t load.");
      } finally {
        if (!controller.signal.aborted) setLoadingThread(false);
      }
    })();
    return () => controller.abort();
  }, [haikuPilot]);

  const composerInput = useRef<HTMLInputElement>(null);
  const focusOnEntry = useRef(true);

  useEffect(() => {
    if (!focusOnEntry.current || loadingThread || busy || review) return;
    focusOnEntry.current = false;
    composerInput.current?.focus({ preventScroll: true });
  }, [loadingThread, busy, review]);

  async function openThread(id: string) {
    // Focus within the click event so mobile browsers can open the keyboard.
    if (!id) composerInput.current?.focus({ preventScroll: true });
    setLoadingThread(true);
    setNotice("");
    try {
      if (!id) {
        setThread(undefined);
        setOlder(false);
        localStorage.removeItem(activeThreadKey);
      } else {
        const response = await fetch(`/api/platform/assistant/threads?id=${id}`);
        if (!response.ok) throw new Error("Conversation unavailable");
        const { data } = await response.json() as { data: AssistantThread };
        setThread(data);
        setOlder(data.turns.length === 25);
        localStorage.setItem(activeThreadKey, id);
      }
      setReply(undefined);
      setQuestion("");
      setPrompt("");
    } catch {
      setNotice("That conversation couldn’t load.");
    } finally {
      setLoadingThread(false);
    }
  }

  async function loadEarlier() {
    if (!thread || !thread.turns.length) return;
    setLoadingThread(true);
    try {
      const response = await fetch(`/api/platform/assistant/threads?id=${thread.id}&before=${thread.turns[0].id}`);
      if (!response.ok) throw new Error("Earlier messages unavailable");
      const { data } = await response.json() as { data: AssistantThread };
      setThread({ ...thread, turns: [...data.turns, ...thread.turns] });
      setOlder(data.turns.length === 25);
    } catch {
      setNotice("Earlier messages couldn’t load.");
    } finally {
      setLoadingThread(false);
    }
  }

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

  async function read(plans: ReadPlan[], includeArchived = false) {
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

  }

  function explainGig(id: string, title: string) {
    if (review || lock.current) return;
    setQuestion(`Explain pay for ${title}`);
    void run(() => read([{ operation: "get_gig_financials", gig_id: id }]), "GigDock couldn’t load this gig’s financials.");
  }

  function showSavedThread(saved: AssistantThread) {
    localStorage.setItem(activeThreadKey, saved.id);
    setThread(saved);
    setOlder(saved.turns.length === 25);
    setThreads(current => [{ id: saved.id, title: saved.title, updated_at: new Date().toISOString() },
      ...current.filter(item => item.id !== saved.id)].slice(0, 50));
    setQuestion("");
  }

  function saveDraft(kind: "gig" | "project-time" | "invoice") {
    const proposed = kind === "gig" ? draft : kind === "invoice" ? invoiceDraft : timeDraft;
    if (!thread || !proposed || review || lock.current) return;
    const { id } = thread;
    setNotice("");
    void run(async () => {
      const response = await fetch(`/api/platform/assistant/confirm-${kind}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId: id, revision: proposed.revision }),
      });
      if (response.status === 409) {
        setNotice("This draft changed elsewhere. Reopen the conversation to review it again.");
        return;
      }
      if (!response.ok) throw new Error("Gig draft save failed");
      const { thread: saved } = await response.json() as { thread: AssistantThread };
      showSavedThread(saved);
      setReply(undefined);
    }, "GigDock couldn’t confirm the save. You can retry from this draft.");
  }

  async function reviewHours(workId: string, date: string, hours: number) {
    const end = followingDate(date);
    if (!end) {
      setNotice("Enter a valid work date. No hours were saved.");
      return;
    }
    const [work, dates] = await Promise.all([
      listPlatformRows<Work>("list_work", "work_id"),
      listPlatformRows<SavedDate>("list_work_dates", "work_date_id", { start_date: date, end_date: end }),
    ]);
    const gig = work.find(row => row.work_id === workId);
    const before = dates.find(row => row.work_id === workId && row.date === date);
    if (!gig || !before || !workDateStatus(before.status ?? "")) {
      setNotice("I couldn’t find an editable work date for that gig. No hours were saved.");
      return;
    }
    setReview({ kind: "workDate", key: crypto.randomUUID(), gig, date, status: "worked", hours, before });
  }

  function ask(text: string) {
    if (!text.trim() || review || lock.current || loadingThread) return;
    setQuestion(text.trim());
    setNotice("");
    setPrompt("");
    setReply(undefined);
    void run(async () => {
      const intent = assistantIntent(text);
      const hoursFollowUp = text.trim().match(/^I worked (\d+(?:\.\d+)?) hours? (?:that day|on (\d{4}-\d{2}-\d{2}))[.!]?$/i);
      if (hoursFollowUp && draft?.workId && draft.fields.date) {
        const hours = workDateHours(hoursFollowUp[1]);
        if (hours === null || hours === 0) {
          setNotice("Enter worked hours greater than 0 and no more than 24.");
          return;
        }
        const date = hoursFollowUp[2] ?? draft.fields.date;
        await reviewHours(draft.workId, date, hours);
      } else if (intent === "payment") {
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
        if (haikuPilot) {
          const today = new Intl.DateTimeFormat("sv-SE").format(new Date());
          const response = await fetch("/api/platform/assistant/chat", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt: text, threadId: thread?.id, context, contextGigId, today }),
          });
          if (response.ok) {
            const { thread: saved, usageWarning, gigHours } = await response.json() as { thread: AssistantThread; usageWarning?: boolean; gigHours?: { work_id: string; date: string; hours: number } };
            if (saved?.id) {
              showSavedThread(saved);
              if (gigHours) await reviewHours(gigHours.work_id, gigHours.date, gigHours.hours);
              if (usageWarning) setNotice("You’re approaching this month’s Assistant allowance.");
              return;
            }
          }
          setPrompt(text);
          const failure = await response.json().catch(() => null);
          setNotice(response.status === 409
            ? "This conversation was updated elsewhere. Reopen it before sending again."
            : response.status === 429
            ? failure?.error === "assistant_allocation_reached" ? "This month’s Assistant allowance has been used." : "The AI pilot allowance has been used."
            : failure?.error === "request_too_broad" ? "This conversation is too long. Try a new chat."
            : response.status === 401 ? "Please sign in again to continue."
            : ["pilot_unavailable", "usage_unavailable"].includes(failure?.error) ? "Assistant usage checks are unavailable. Your question is still here."
            : failure?.error === "thread_save_failed" ? "The conversation couldn’t be saved. Please try again."
            : "The Assistant is temporarily unavailable. Your question is still here. Please try again.");
          return;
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
        setReply({ kind: "saved", text: `Saved ${review.hours} hours for ${review.gig.title} on ${review.date} (${review.status.replaceAll("_", " ")}).`,
          href: "/calendar", label: "Open Work Calendar" });
      }
      setReview(undefined);
      setSaveFailed(false);
    }, "GigDock couldn’t confirm the save. Retry from this review to reuse the same request.");
  }

  return (
    <div className="mt-3 flex min-h-0 flex-1 flex-col">
      {haikuPilot && (
        <div className="flex shrink-0 items-end gap-2 pb-2">
          <label className="min-w-0 flex-1 text-sm" htmlFor={composerId + "-thread"}>Conversation
            <select id={composerId + "-thread"} className={field} value={thread?.id ?? ""}
              disabled={busy || loadingThread || !!review} onChange={event => void openThread(event.target.value)}>
              <option value="">New conversation</option>
              {threads.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>
          <button type="button" className={secondary} disabled={busy || loadingThread || !!review || !thread} onClick={() => void openThread("")}>New chat</button>
        </div>
      )}
      <div ref={messages} className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain py-3 [scrollbar-gutter:stable]"
        role="region" aria-label="Chat history" tabIndex={0}>
        {!thread && !compactPanel && <div className="flex flex-wrap gap-2">
          {prompts.map((example) => (
            <button type="button" key={example} className={secondary} onClick={() => ask(example)} disabled={busy || loadingThread || !!review}>{example}</button>
          ))}
        </div>}
        {thread && (
          <div aria-label="Conversation messages" className="space-y-4">
            {older && <button type="button" className={secondary} disabled={busy || loadingThread} onClick={() => void loadEarlier()}>Load earlier messages</button>}
            {thread.turns.map(turn => (
              <div key={turn.id} className="space-y-2">
                <p className="ml-auto w-fit max-w-[90%] break-words rounded-xl bg-zinc-100 px-4 py-2 dark:bg-zinc-800">{turn.prompt}</p>
                <div className="break-words rounded-xl border border-current/20 p-4 [&_p+p]:mt-3 [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-5 [&_ol]:pl-5">
                  <Markdown skipHtml disallowedElements={["a", "img"]} unwrapDisallowed>{turn.answer}</Markdown>
                </div>
              </div>
            ))}
          </div>
        )}


        {draft && (
          <section aria-label="Gig draft" className="space-y-3 rounded-xl border border-current/25 p-4">
            <h2 className="font-semibold">{draft.workId ? "Saved gig" : "Review new gig"}</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm [&_dd]:break-words">
              <dt>Title</dt><dd>{draft.fields.title ?? "Needed"}</dd>
              <dt>Work date</dt><dd>{draft.fields.date ?? "Needed"}</dd>
              <dt>Pay</dt><dd>{draft.fields.rate == null ? "—" : money(draft.fields.rate)}
                {draft.fields.payType && ` · ${{ dayRate: "per day", hourly: "per hour", flatRate: "flat rate" }[draft.fields.payType]}`}</dd>
              {draft.projectTitle && <><dt>Project</dt><dd>{draft.projectTitle}</dd></>}
              {draft.fields.location && <><dt>Location</dt><dd>{draft.fields.location}</dd></>}
            </dl>
            {draft.workId ? <Link className="text-sm underline" href={`/gigs/${draft.workId}`}>Open gig</Link> : (
              <>
                <p className="text-sm">Send another message to change these details.</p>
                <button type="button" className={primary} onClick={() => saveDraft("gig")}
                  disabled={busy || loadingThread || !!review || !gigDraftReady(draft.fields)}>Confirm and save gig</button>
              </>
            )}
          </section>
        )}
        {timeDraft && !timeDraft.saved && <section aria-label="Project time draft" className="space-y-3 rounded-xl border border-current/25 p-4">
          <h2 className="font-semibold">Review project time</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt>Project</dt><dd>{timeDraft.fields.title ?? "Needed"}</dd>
            <dt>Date</dt><dd>{timeDraft.fields.date ?? "Needed"}</dd>
            <dt>Minutes</dt><dd>{timeDraft.fields.minutes ?? "Needed"}</dd>
            <dt>Billable</dt><dd>{timeDraft.fields.billable === undefined ? "Needed" : timeDraft.fields.billable ? "Yes" : "No"}</dd>
            {timeDraft.fields.notes && <><dt>Notes</dt><dd>{timeDraft.fields.notes}</dd></>}
          </dl>
          <button type="button" className={primary} onClick={() => saveDraft("project-time")}
            disabled={busy || loadingThread || !!review || !timeDraft.fields.work_id || !timeDraft.fields.date ||
              !timeDraft.fields.minutes || timeDraft.fields.billable === undefined}>Confirm and log time</button>
        </section>}
        {invoiceDraft && !invoiceDraft.invoiceId && <section aria-label="Invoice draft" className="space-y-3 rounded-xl border border-current/25 p-4">
          <h2 className="font-semibold">Review invoice draft</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt>Project</dt><dd>{invoiceDraft.fields.title ?? "Needed"}</dd>
            <dt>Invoice type</dt><dd>{invoiceDraft.fields.kind ?? "Needed"}</dd>
            <dt>Invoice date</dt><dd>{invoiceDraft.fields.date ?? "Needed"}</dd>
            <dt>Due date</dt><dd>{invoiceDraft.fields.due_date ?? "Needed"}</dd>
            <dt>Bill from</dt><dd>{invoiceDraft.fields.issuer ?? "Needed"}</dd>
            {invoiceDraft.fields.kind === "hourly" ? <><dt>Time entries</dt><dd>{invoiceDraft.fields.time_ids?.length ?? 0} selected</dd></>
              : <><dt>Amount</dt><dd>{invoiceDraft.fields.amount ? money(invoiceDraft.fields.amount) : "Needed"}</dd>
                <dt>Description</dt><dd>{invoiceDraft.fields.description ?? "Needed"}</dd></>}
          </dl>
          <button type="button" className={primary} onClick={() => saveDraft("invoice")}
            disabled={busy || loadingThread || !!review || !draftInvoiceReady(invoiceDraft.fields)}>Confirm and save invoice draft</button>
        </section>}
        {invoiceDraft?.invoiceId && invoiceDraft.fields.work_id && <Link className="text-sm underline" href={`/workspace/freelance/${invoiceDraft.fields.work_id}`}>Open saved invoice draft</Link>}
        {question && <p className="ml-auto w-fit rounded-xl bg-zinc-100 px-4 py-2 dark:bg-zinc-800">{question}</p>}
        {busy && <p role="status">{review ? "Saving…" : "Looking that up…"}</p>}
        {error && <p role="alert" className="text-red-700 dark:text-red-400">{error}</p>}
        {notice && <p role="status" className="text-sm">{notice}</p>}
        {reply && (
          <section aria-label="Assistant response" className="space-y-3 rounded-xl border border-current/20 p-5">
            {reply.kind === "help" && <p>Try asking about earnings last year, pay from a company, missing gig details, or outstanding balances. You can also record a payment or update a work date.</p>}
            {reply.kind === "builder" && <p>Create and share solutions in <Link className="underline" href="/workspace/builder">GigDock Builder</Link>.</p>}
            {reply.kind === "read" && <div className="space-y-4">
              <EarningsComparison entries={reply.results} />
              {reply.results.map(({ plan, result }, index) => (
                <AssistantReadResult key={index} result={result} plan={plan} onGig={explainGig} busy={busy}
                  compact={plan.operation === "get_earnings" && !result.error &&
                    reply.results.filter((entry) => entry.plan.operation === "get_earnings" && !entry.result.error).length > 1} />
              ))}
            </div>}
            {(reply.kind === "payment" || reply.kind === "workDate") && reply.work.length === 0 && <p>Add a gig before recording a payment.</p>}
            {(reply.kind === "payment" || reply.kind === "workDate") && reply.work.length > 0 && (
              <form onSubmit={prepare} className="space-y-3">
                <fieldset disabled={busy || loadingThread || !!review} className="space-y-3">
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
      <form className="flex shrink-0 items-end gap-2 border-t border-current/15 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" onSubmit={(event) => { event.preventDefault(); ask(prompt); }}>
        <label className="min-w-0 flex-1 text-sm">Ask GigDock
          <input ref={composerInput} className={field + " text-base"} value={prompt} maxLength={500} required disabled={busy || loadingThread || !!review}
            onChange={(event) => setPrompt(event.target.value)} placeholder="Which gigs still owe me money?" />
        </label>
        <button className={primary} disabled={busy || loadingThread || !!review}>Send</button>
      </form>
    </div>
  );
}
