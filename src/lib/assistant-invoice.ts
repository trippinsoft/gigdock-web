import { platformOperations, validPlatformInput } from "./platform-operations";

export type InvoiceProposal = {
  work_id?: string; title?: string; kind?: "hourly" | "deposit" | "milestone"; date?: string;
  due_date?: string; issuer?: string; description?: string; amount?: number; time_ids?: string[];
};
export type AssistantInvoiceDraft = { revision: string; fields: InvoiceProposal; invoiceId: string | null };

const { request_key: _request, ...properties } = platformOperations.draft_project_invoice.input.properties;

export const draftInvoiceTool = {
  type: "function",
  function: {
    name: "draft_project_invoice",
    description: "Propose a freelance invoice for review. Look up the work ID and unbilled time IDs. Ask for missing type, dates, issuer and line details. Do not issue or send invoices.",
    parameters: { type: "object", properties, additionalProperties: false },
  },
};

export function parseInvoiceProposal(args: string): InvoiceProposal | null {
  try {
    const value = JSON.parse(args);
    if (!value || typeof value !== "object" || Array.isArray(value) || !Object.keys(value).length ||
      !validPlatformInput(value, { type: "object", properties, required: [], additionalProperties: false })) return null;
    return value;
  } catch {
    return null;
  }
}

export function draftInvoiceReady(draft: InvoiceProposal) {
  return !!draft.work_id && !!draft.kind && !!draft.date && !!draft.due_date && !!draft.issuer &&
    (draft.kind === "hourly" ? !!draft.time_ids?.length : !!draft.description && !!draft.amount);
}
