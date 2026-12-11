import type { AssistantInvoiceDraft } from "./assistant-invoice";
import type { ProjectTimeDraft } from "./assistant-project-time";
import type { AssistantGigDraft } from "./assistant-gig-draft";

export const assistantThreadId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export type AssistantTurn = { id: number; prompt: string; answer: string };
export type AssistantThread = { id: string; title: string; turns: AssistantTurn[]; gigDraft?: AssistantGigDraft | null; projectTimeDraft?: ProjectTimeDraft | null; invoiceDraft?: AssistantInvoiceDraft | null };
export type AssistantThreadListItem = { id: string; title: string; updated_at: string };

export const assistantContextLabels = {
  workspace: "Workspace",
  gigs: "Gig Tracker",
  calendar: "Work Calendar",
  payments: "Payment Monitor",
  insights: "Financial Insights",
  projects: "Projects",
  freelance: "Freelance Projects",
  expenses: "Expenses",
} as const;

export type AssistantContext = keyof typeof assistantContextLabels;

export function assistantContextForPath(path: string): AssistantContext {
  if (/^\/(?:gigs|workspace\/gig-tracker)(?:\/|$)/.test(path)) return "gigs";
  if (/^\/(?:calendar|workspace\/work-calendar)(?:\/|$)/.test(path)) return "calendar";
  if (/^\/(?:payments|workspace\/payment-monitor)(?:\/|$)/.test(path)) return "payments";
  if (/^\/(?:insights|workspace\/financial-insights)(?:\/|$)/.test(path)) return "insights";
  if (/^\/workspace\/freelance(?:\/|$)/.test(path)) return "freelance";
  if (/^\/projects(?:\/|$)/.test(path)) return "projects";
  if (/^\/expenses(?:\/|$)/.test(path)) return "expenses";
  return "workspace";
}

export function assistantGigForPath(path: string) {
  const id = path.match(/^\/(?:gigs|workspace\/freelance)\/([^/]+)(?:\/|$)/)?.[1];
  return id && assistantThreadId.test(id) ? id : undefined;
}
