const date = { type: "string", format: "date" } as const;
const id = { type: "string", format: "uuid" } as const;
const requestKey = { type: "string", minLength: 1, maxLength: 200 } as const;
const money = { type: "number" } as const;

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
};

function schema(properties: Record<string, Property>, required: string[]) {
  return { type: "object", properties, required, additionalProperties: false };
}

export function validPlatformInput(
  input: Record<string, unknown>,
  spec: ReturnType<typeof schema>,
) {
  return spec.required.every((key) => Object.hasOwn(input, key)) &&
    Object.entries(input).every(([key, value]) => {
      if (!Object.hasOwn(spec.properties, key)) return false;
      const property = spec.properties[key];
      if (property.enum) return typeof value === "string" && property.enum.includes(value);
      if (property.type === "boolean") return typeof value === "boolean";
      if (property.type === "number") {
        return typeof value === "number" && Number.isFinite(value) &&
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
    description: "Record a gross cash receipt against owned work. Net pay is optional.",
    input: schema({
      request_key: requestKey, gig_id: id, pay_date: date, gross_pay: money,
      net_pay: money, notes: { type: "string", maxLength: 4000 },
    }, ["request_key", "gig_id", "pay_date", "gross_pay"]),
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
