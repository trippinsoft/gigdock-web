export type GigDraftFields = {
  title?: string | null;
  date?: string | null;
  payType?: "dayRate" | "hourly" | "flatRate" | null;
  rate?: number | null;
  projectId?: string | null;
  location?: string | null;
};

export type AssistantGigDraft = {
  revision: string;
  fields: GigDraftFields;
  projectTitle: string | null;
  workId: string | null;
};

export const gigDraftTool = {
  type: "function",
  function: {
    name: "draft_new_gig",
    description: "Start or refine the current unsaved new gig. Apply only fields the user supplied or corrected. This never saves a gig. Use null to remove a field when requested.",
    parameters: {
      type: "object",
      properties: {
        title: { type: ["string", "null"] },
        date: { type: ["string", "null"], description: "First work date (YYYY-MM-DD). Ask if missing." },
        payType: { enum: ["dayRate", "hourly", "flatRate", null] },
        rate: { type: ["number", "null"], description: "USD" },
        projectName: { type: ["string", "null"], description: "Exact existing project title" },
        location: { type: ["string", "null"] },
      },
      additionalProperties: false,
    },
  },
};

type GigProposal = Omit<GigDraftFields, "projectId"> & { projectName?: string | null };

export function parseGigProposal(args: string): GigProposal | null {
  try {
    const value: GigProposal = JSON.parse(args);
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const fields = Object.entries(value);
    if (!fields.length) return null;
    for (const [key, field] of fields) {
      if (!Object.hasOwn(gigDraftTool.function.parameters.properties, key)) return null;
      if (field === null) continue;
      if (key === "rate") {
        if (typeof field !== "number" || field < 0 || field > 1_000_000 || Number(field.toFixed(2)) !== field) return null;
      } else {
        if (typeof field !== "string" || !field.trim() || field.length > (key === "location" ? 300 : 200)) return null;
        if (key === "payType" && !["dayRate", "hourly", "flatRate"].includes(field)) return null;
        if (key === "date" && (!/^\d{4}-\d{2}-\d{2}$/.test(field) || field.startsWith("0000") ||
          new Date(field + "T00:00:00Z").toISOString().slice(0, 10) !== field)) return null;
      }
    }
    return value;
  } catch {
    return null;
  }
}

export function gigDraftReady(fields: GigDraftFields) {
  return !!fields.title && !!fields.date && (!!fields.payType === (fields.rate != null));
}
