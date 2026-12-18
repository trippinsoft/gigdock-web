export const datasets = ["work_roles", "freelance_projects", "project_billing", "project_time", "unassigned_time", "gigs", "worked_gigs", "work_dates", "payments", "expenses", "mileage", "monthly_earnings", "earnings_summary", "company_earnings", "outstanding", "gig_financials"] as const;
type Dataset = typeof datasets[number];
export type WorkQuery = {
  dataset: Dataset;
  start?: string;
  end?: string;
  search?: string;
  work_role?: string;
  category?: string;
  gig_id?: string;
  view?: "records" | "summary";
  exclude?: "earliest" | "latest";
  offset?: number;
  filter?: "payments_due" | "missing_payment" | "missing_dates";
};

export const gigHoursTool = {
  type: "function",
  function: {
    name: "review_gig_hours",
    description: "Prepare a review of total worked hours for one existing gig date. Use the saved workId or look up the gig first. Never guess a total.",
    parameters: {
      type: "object",
      properties: {
        work_id: { type: "string" },
        date: { type: "string", description: "YYYY-MM-DD" },
        hours: { type: "number", exclusiveMinimum: 0, maximum: 24 },
      },
      required: ["work_id", "date", "hours"],
      additionalProperties: false,
    },
  },
};

export const workTool = {
  type: "function",
  function: {
    name: "read_work_data",
    description: "Read the user's GigDock data. worked_gigs returns distinct gigs with work done in the period, their first worked date and period gross. gigs also includes booked work. payments uses receipt dates. Use summary to compute count and totals; optional exclude removes one record by chronological order first. Use records to see individual dates, amounts and titles; paginate via next_offset. earnings_summary and monthly_earnings use Insights. company_earnings uses search as a company/client name and returns authoritative totals; outstanding returns amounts due; gig_financials explains pay for a known gig ID. freelance_projects finds project and Time Tracker gig IDs, including gigs with no client. project_billing reads current invoices, overdue balances, and unbilled time for a project work ID. project_time lists logged time by work ID for a project or tracked gig. unassigned_time lists older entries still waiting for assignment. Query both separately for combined totals. Unassigned time does not earn compensation.",
    parameters: {
      type: "object",
      properties: {
        dataset: { type: "string", enum: datasets },
        start: { type: "string", description: "Inclusive YYYY-MM-DD" },
        end: { type: "string", description: "Inclusive YYYY-MM-DD" },
        work_role: { type: "string", description: "Role key from work_roles, or unclassified. Omit for all occupations." },
        search: { type: "string", description: "Literal title, company or merchant text" },
        category: { type: "string", description: "Expense category name or mileage purpose" },
        gig_id: { type: "string", description: "Gig UUID from a record" },
        view: { type: "string", enum: ["records", "summary"] },
        exclude: { type: "string", enum: ["earliest", "latest"] },
        filter: { type: "string", enum: ["payments_due", "missing_payment", "missing_dates"], description: "Optional attention filter for gigs" },
        offset: { type: "integer", minimum: 0, maximum: 500 },
      },
      required: ["dataset"],
      additionalProperties: false,
    },
  },
};

function validDate(input: unknown) {
  if (typeof input !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(input) || input.startsWith("0000")) return false;
  const d = new Date(input + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === input && input < "9999-12-31";
}

export function parseWorkQuery(json: string): WorkQuery | null {
  try {
    const x = JSON.parse(json);
    if (!x || !datasets.includes(x.dataset) || Object.keys(x).some(k => !Object.hasOwn(workTool.function.parameters.properties, k))) return null;
    if ([x.start, x.end].some(v => v !== undefined && !validDate(v)) || (x.start && x.end && x.start > x.end)) return null;
    if ([x.search, x.category].some(v => v !== undefined && (typeof v !== "string" || v.length > 120))) return null;
    if (x.work_role !== undefined && (typeof x.work_role !== "string" || !/^[a-z][a-z0-9_]{0,79}$/.test(x.work_role))) return null;
    if (x.gig_id !== undefined && (typeof x.gig_id !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(x.gig_id))) return null;
    if (x.view !== undefined && !["records", "summary"].includes(x.view)) return null;
    if (x.exclude !== undefined && !["earliest", "latest"].includes(x.exclude)) return null;
    if (x.filter !== undefined && (x.dataset !== "gigs" || !["payments_due", "missing_payment", "missing_dates"].includes(x.filter))) return null;
    if (x.offset !== undefined && (!Number.isInteger(x.offset) || x.offset < 0 || x.offset > 500)) return null;
    return x;
  } catch {
    return null;
  }
}

export type WorkRow = { date?: string | null; title?: string; gross?: number | null; net?: number | null; amount?: number | null; miles?: number | null; hours?: number | null; minutes?: number; billable_minutes?: number; outstanding?: number | null };

export function presentWorkRows<T extends WorkRow>(input: T[], query: WorkQuery) {
  let rows = input;
  let excluded: T | undefined;
  if (query.exclude && rows.length) {
    if (rows.some(row => !row.date)) return { error: "Some matching records have no date. Ask which record to exclude." };
    const ordered = [...rows].sort((a, b) => a.date!.localeCompare(b.date!));
    const candidates = query.exclude === "earliest" ? ordered : ordered.reverse();
    if (candidates.length > 1 && candidates[0].date === candidates[1].date) {
      return { error: "More than one record has that date. Ask which to exclude.", candidates: candidates.filter(row => row.date === candidates[0].date).slice(0, 6) };
    }
    [excluded, ...rows] = candidates;
  }
  if (query.view === "summary") {
    const totals: Record<string, number> = {};
    for (const key of ["gross", "net", "amount", "miles", "hours", "minutes", "billable_minutes", "outstanding"] as const) {
      const values = rows.flatMap(row => typeof row[key] === "number" ? [row[key]] : []);
      if (values.length) totals[key] = values.reduce((sum, value) => sum + Math.round(value * 100), 0) / 100;
    }
    return { count: rows.length, totals, excluded };
  }
  const offset = query.offset ?? 0;
  const page: T[] = [];
  for (const row of rows.slice(offset, offset + 12)) {
    if (JSON.stringify([...page, row]).length > 1350) break;
    page.push(row);
  }
  const next = offset + page.length;
  return { count: rows.length, records: page, excluded, next_offset: next > offset && next < rows.length ? next : undefined };
}

export type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
};
export type ChatFailure = { status: number; error: string };

export async function runWorkChat(
  initial: ChatMessage[],
  complete: (messages: ChatMessage[], finalStep: boolean) => Promise<{ message: ChatMessage } | ChatFailure>,
  read: (query: WorkQuery) => Promise<unknown>,
  draftGig?: (args: string) => Promise<unknown>,
  draftTime?: (args: string) => Promise<unknown>,
  draftInvoice?: (args: string) => Promise<unknown>,
) {
  const messages = [...initial];
  for (let step = 0; step < 4; step++) {
    const result = await complete(messages, step === 3);
    if ("error" in result) return result;
    const assistant = result.message;
    if (!assistant.tool_calls?.length) {
      if (typeof assistant.content === "string" && assistant.content.trim()) return { answer: assistant.content.trim() };
      break;
    }
    if (assistant.tool_calls.length !== 1 || step === 3) break;
    const call = assistant.tool_calls[0];
    if (call.function?.name === "review_gig_hours") {
      try {
        const { work_id, date, hours } = JSON.parse(call.function.arguments);
        if (typeof work_id === "string" && /^[a-f0-9-]{36}$/i.test(work_id)
          && typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
          && typeof hours === "number" && hours > 0 && hours <= 24 && /^\d+(\.\d{1,2})?$/.test(String(hours))) {
          return { answer: `You requested a total of ${hours} hours for ${date}. Saving requires confirmation.`,
            gigHours: { work_id, date, hours } };
        }
      } catch {
        // Request clarification for malformed model output.
      }
      return { answer: "Which gig, date and total hours should I use?" };
    }
    const query = call.function?.name === "read_work_data" && typeof call.function.arguments === "string"
      ? parseWorkQuery(call.function.arguments) : null;
    const data = call.function?.name === "draft_new_gig" && typeof call.function.arguments === "string" && draftGig
      ? await draftGig(call.function.arguments)
      : call.function?.name === "draft_project_time" && typeof call.function.arguments === "string" && draftTime
      ? await draftTime(call.function.arguments)
      : call.function?.name === "draft_project_invoice" && typeof call.function.arguments === "string" && draftInvoice
      ? await draftInvoice(call.function.arguments)
      : query ? await read(query) : { error: "Invalid tool request. Check the operation and inputs." };
    const resultJson = JSON.stringify(data);
    messages.push({ role: "assistant", content: assistant.content ?? null, tool_calls: [call] });
    messages.push({ role: "tool", tool_call_id: call.id, content: Buffer.byteLength(resultJson) <= 1800 ? resultJson :
      JSON.stringify({ error: "Result is too large. Narrow the date range or request a summary." }) });
  }
  return { status: 503, error: "model_unavailable" };
}
