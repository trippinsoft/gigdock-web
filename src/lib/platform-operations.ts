const date = { type: "string", format: "date" } as const;
const id = { type: "string", format: "uuid" } as const;
const requestKey = { type: "string", minLength: 1, maxLength: 200 } as const;
const money = { type: "number" } as const;
const nullableText = { type: ["string", "null"] };
const nullableMoney = { type: ["number", "null"] };
const paymentFields = {
  request_key: requestKey, gig_id: id, pay_date: date, gross_pay: money,
  net_pay: money, notes: { type: "string", maxLength: 4000 },
};
const requiredPaymentFields = ["request_key", "gig_id", "pay_date", "gross_pay"];

function rows(properties: Record<string, Property>) {
  return { type: "array", items: schema(properties, Object.keys(properties)) };
}

type Property = {
  type?: string | string[];
  format?: string;
  enum?: readonly string[];
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  default?: number;
  anyOf?: readonly Property[];
  items?: Property;
  maxItems?: number;
};

function schema(properties: Record<string, Property>, required: string[]) {
  return { type: "object", properties, required, additionalProperties: false };
}

export function validPlatformInput(
  input: Record<string, unknown>,
  spec: ReturnType<typeof schema>,
): boolean {
  return spec.required.every((key) => Object.hasOwn(input, key)) &&
    Object.entries(input).every(([key, value]) => {
      if (!Object.hasOwn(spec.properties, key)) return false;
      const property = spec.properties[key];
      if (property.type === "array") {
        return Array.isArray(value) && value.length <= (property.maxItems ?? 200) &&
          value.every(item => validPlatformInput({ item }, schema({ item: property.items ?? {} }, ["item"])));
      }
      if (property.enum) return typeof value === "string" && property.enum.includes(value);
      if (property.type === "boolean") return typeof value === "boolean";
      if (property.type === "number" || property.type === "integer") {
        return typeof value === "number" && Number.isFinite(value) && (property.type !== "integer" || Number.isInteger(value)) &&
          value >= (property.minimum ?? -Infinity) && value <= (property.maximum ?? Infinity);
      }
      if (typeof value !== "string" || value.length < (property.minLength ?? 0) ||
          value.length > (property.maxLength ?? 4000)) return false;
      if (property.format === "uuid") return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
      if (property.format === "date") return /^\d{4}-\d{2}-\d{2}$/.test(value);
      return true;
    });
}

export const platformOperations = {
  get_project_billing: {
    rpc: "platform_project_billing", externalRpc: "platform_solution_project_billing", scope: "billing:read",
    description: "Read invoice balances, payments received and unbilled minutes on an owned project or tracked hourly gig. A missing client or pending hourly rate must be completed before hourly invoicing.",
    input: schema({ work_id: id }, ["work_id"]),
    output: { type: "object" },
  },
  draft_project_invoice: {
    rpc: "platform_draft_project_invoice", externalRpc: "platform_solution_draft_project_invoice", scope: "billing:draft",
    description: "Reserve selected unbilled time or an installment in an invoice draft for review. This cannot issue or send invoices.",
    input: schema({ request_key: { ...requestKey, maxLength: 140 }, work_id: id, kind: { enum: ["hourly","deposit","milestone"] },
      date, due_date: date, issuer: { type: "string", maxLength: 200 }, description: { type: "string", maxLength: 2000 }, amount: money,
      time_ids: { type: "array", items: id, maxItems: 200 } }, ["request_key","work_id","kind","date","due_date","issuer"]),
    output: { type: "object" },
  },
  log_project_time: {
    rpc: "platform_log_project_time", externalRpc: "platform_solution_log_project_time", scope: "billing:draft",
    description: "Log or correct billable or nonbillable time on a work_id from list_freelance after the user confirms. Billed time is locked.",
    input: schema({ request_key: { ...requestKey, maxLength: 140 }, work_id: id, date,
      minutes: { type: "integer", minimum: 1, maximum: 1440 }, billable: { type: "boolean" },
      notes: { type: "string", maxLength: 2000 }, time_id: id }, ["request_key","work_id","date","minutes","billable"]),
    output: { type: "object" },
  },
  list_freelance: {
    rpc: "platform_list_freelance", externalRpc: "platform_solution_list_freelance", scope: "billing:read",
    description: "List owned hourly gigs, including work saved from Time Tracker, and fixed-fee engagements. Use work_id for time entries. A lightweight gig may have no client or project_id. Use get_project_billing for invoice balances.",
    input: schema({ work_id: id }, []),
    output: { type: "array", items: { type: "object" } },
  },
  start_hourly_freelance: {
    rpc: "platform_start_hourly_freelance", externalRpc: "platform_solution_start_hourly_freelance", scope: "billing:projects",
    description: "Create an hourly engagement for a new or existing client after the user confirms the details.",
    input: schema({ request_key: { ...requestKey, maxLength: 140 }, title: { type: "string", maxLength: 200 },
      hourly_rate: { ...money, minimum: 0.01, maximum: 1000000 }, accepted_on: date, scope: { type: "string", maxLength: 4000 },
      role: { type: "string" }, client_id: id, client_name: { type: "string", maxLength: 200 }, client_email: { type: "string", maxLength: 254 } },
    ["request_key", "title", "hourly_rate", "accepted_on", "scope"]),
    output: schema({ work_id: id, project_id: id, client_id: id }, ["work_id", "project_id", "client_id"]),
  },
  start_freelance: {
    rpc: "platform_start_freelance",
    description: "Create a fixed-fee engagement from accepted terms using a new or existing client.",
    input: schema({ request_key: requestKey, title: { type: "string", maxLength: 200 }, fee: { ...money, minimum: 0.01, maximum: 1000000 },
      accepted_on: date, scope: { type: "string", maxLength: 4000 }, role: { type: "string" }, client_id: id,
      client_name: { type: "string", maxLength: 200 }, client_email: { type: "string", maxLength: 254 } },
    ["request_key", "title", "fee", "accepted_on", "scope"]),
    output: schema({ work_id: id, project_id: id, client_id: id }, ["work_id", "project_id", "client_id"]),
  },
  freelance_action: {
    rpc: "platform_freelance_action",
    description: "Log or edit time, recognize a completed fixed-fee engagement, or draft and issue an invoice. Issuing does not send the invoice.",
    input: schema({ request_key: requestKey, work_id: id, action: { enum: ["log_time", "complete", "draft_invoice", "issue_invoice"] },
      date, due_date: date, minutes: { ...money, minimum: 1, maximum: 1440 }, billable: { type: "boolean" },
      notes: { type: "string", maxLength: 2000 }, issuer: { type: "string", maxLength: 200 }, time_id: id },
    ["request_key", "work_id", "action"]),
    output: schema({ work_id: id, time_id: nullableText }, ["work_id", "time_id"]),
  },
  create_hosted_solution: {
    rpc: "platform_create_hosted_solution",
    externalRpc: "platform_solution_create_hosted_solution",
    scope: "solutions:write",
    description: "Create a private hosted collections solution draft from an idea. The preview opens in Workspace. The creator can enable a share link there.",
    input: schema({
      request_key: requestKey, title: { type: "string", minLength: 1, maxLength: 100 },
      description: { type: "string", maxLength: 500 }, template: { enum: ["collections"] },
    }, ["request_key", "title", "description", "template"]),
    output: schema({ solution_id: id, preview_path: { type: "string" } }, ["solution_id", "preview_path"]),
  },
  get_period_financials: {
    rpc: "platform_get_period_financials",
    externalRpc: "platform_solution_period_financials",
    scope: "financials:read",
    description: "Read gross earned, signed cash received, gross receipts associated with work performed in the period, recorded net, and work-period outstanding for [start_date,end_date). An empty role selects unclassified work.",
    input: schema({ start_date: date, end_date: date, bucket: { enum: ["month", "year"] },
      primary_role_key: { type: "string" } }, ["start_date", "end_date", "bucket"]),
    output: schema({ gross_earned: money, gross_received: money, gross_received_for_work_period: money, net_recorded: money,
      net_complete_payments: money, payment_count: money, outstanding: money },
      ["gross_earned", "gross_received", "gross_received_for_work_period", "net_recorded", "net_complete_payments", "payment_count", "outstanding"]),
  },
  list_outstanding_work: {
    rpc: "platform_list_outstanding_work",
    externalRpc: "platform_solution_list_outstanding_work",
    scope: "financials:read",
    description: "List owned work with a positive outstanding gross balance. Includes archived work. Paginate by last work_id.",
    input: schema({ after: id }, []),
    output: rows({ work_id: id, title: { type: "string" }, company: nullableText, primary_role_key: nullableText,
      gross_earned: money, total_paid: money, remaining: money }),
  },
  list_payments: {
    rpc: "platform_list_payments",
    externalRpc: "platform_solution_list_payments",
    scope: "payments:read",
    description: "List recorded receipts and corrections for owned work, including net pay when known. Paginate by last payment_id.",
    input: schema({ gig_id: id, after: id }, ["gig_id"]),
    output: rows({ payment_id: id, pay_date: date, gross_pay: nullableMoney, net_pay: nullableMoney,
      notes: nullableText, payment_method: nullableText }),
  },
  edit_payment: {
    rpc: "platform_edit_payment",
    externalRpc: "platform_solution_edit_payment",
    scope: "payments:edit",
    description: "Replace the date, amounts, and notes on an owned receipt. Omitted net pay and notes are cleared.",
    input: schema({ ...paymentFields, payment_id: id }, [...requiredPaymentFields, "payment_id"]),
    output: schema({ payment_id: id }, ["payment_id"]),
  },
  list_work_dates: {
    rpc: "platform_list_work_dates",
    externalRpc: "platform_solution_list_work_dates",
    scope: "work_dates:read",
    description: "List owned work dates from start_date inclusive to end_date exclusive. Paginate by last work_date_id.",
    input: schema({ start_date: date, end_date: date, after: id }, ["start_date", "end_date"]),
    output: rows({ work_date_id: id, work_id: id, title: { type: "string" }, date,
      primary_role_key: nullableText, status: nullableText, hours: nullableMoney }),
  },

  set_work_active: {
    rpc: "platform_set_work_active",
    description: "Archive or reactivate an owned work record. Historical earnings, payments, and dates are preserved.",
    input: schema({ request_key: requestKey, work_id: id, active: { type: "boolean" } }, ["request_key", "work_id", "active"]),
    output: schema({ work_id: id, active: { type: "boolean" } }, ["work_id", "active"]),
  },
  create_work: {
    rpc: "platform_create_work",
    externalRpc: "platform_solution_create_work",
    scope: "work:write",
    description: "Create a work record with one booked date. An optional hourly rate is in USD gross.",
    input: schema({
      request_key: requestKey, title: { type: "string", minLength: 1, maxLength: 200 },
      date, primary_role_key: { type: "string" }, hourly_rate: { ...money, minimum: 0, maximum: 1000000 },
    }, ["request_key", "title", "date"]),
    output: schema({ work_id: id, work_date_id: id }, ["work_id", "work_date_id"]),
  },
  set_work_date: {
    rpc: "platform_set_work_date",
    externalRpc: "platform_solution_set_work_date",
    scope: "work_dates:write",
    description: "Add or update a work date on an owned work record.",
    input: schema({
      request_key: requestKey, work_id: id, date,
      status: { enum: ["availability_checked", "booked", "worked"] },
      hours: { type: "number", minimum: 0, maximum: 24, default: 0 },
    }, ["request_key", "work_id", "date", "status"]),
    output: schema({ work_date_id: id }, ["work_date_id"]),
  },
  record_payment: {
    rpc: "platform_record_payment",
    externalRpc: "platform_solution_record_payment",
    scope: "payments:write",
    description: "Record a cash receipt or a negative correction against owned work. Net pay is optional.",
    input: schema(paymentFields, requiredPaymentFields),
    output: schema({ payment_id: id }, ["payment_id"]),
  },
  get_work_financials: {
    rpc: "load_gig_earnings_summary",
    externalRpc: "platform_solution_work_financials",
    scope: "financials:read",
    description: "Read authoritative lifetime gross earnings and payments against owned work, in USD.",
    input: schema({ gig_id: id }, ["gig_id"]),
    output: {
      type: "array",
      items: schema({
        gig_id: id, gross_earned: money, total_paid: money, remaining: money, received_percent: money,
      }, ["gig_id", "gross_earned", "total_paid", "remaining", "received_percent"]),
    },
  },
  list_work: {
    rpc: null,
    externalRpc: "platform_solution_list_work",
    scope: "work:read",
    description: "List up to 100 active work records in work ID order. Pass the last ID as after for the next page.",
    input: schema({ after: id }, []),
    output: {
      type: "array",
      items: schema({
        work_id: id, title: { type: "string" }, start_date: { anyOf: [date, { type: "null" }] },
        end_date: { anyOf: [date, { type: "null" }] },
        primary_role_key: { type: ["string", "null"] },
      }, ["work_id", "title", "start_date", "end_date", "primary_role_key"]),
    },
  },
} as const;

// Location data requires its own grant. Do not expand ordinary work or date reads.
export const locationTools = {
  get_work_location: {
    externalRpc: "platform_solution_get_work_location",
    scope: "locations:read",
    description: "Read the gig address by work_id. Supply work_date_id from list_work_dates for a day override. Use effective_location (day, then gig, otherwise null).",
    input: schema({ work_id: id, work_date_id: id }, ["work_id"]),
  },
  set_work_location: {
    externalRpc: "platform_solution_set_work_location",
    scope: "locations:write",
    description: "Confirm the address and target with the user. For target day include work_date_id. For gig omit it. For set include location. For clear omit location. Clearing a day restores gig fallback. Use a unique request_key for each change.",
    input: schema({
      work_id: id, work_date_id: id, request_key: requestKey,
      target: { type: "string", enum: ["gig", "day"] },
      action: { type: "string", enum: ["set", "clear"] },
      location: { type: "string", minLength: 1, maxLength: 500 },
    }, ["work_id", "target", "action", "request_key"]),
  },
} as const;
