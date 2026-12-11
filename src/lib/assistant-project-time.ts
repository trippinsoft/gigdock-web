export type ProjectTimeFields = {
  work_id?: string;
  title?: string;
  date?: string;
  minutes?: number;
  billable?: boolean;
  notes?: string;
};

export type ProjectTimeDraft = { revision: string; fields: ProjectTimeFields; saved: boolean };

export const projectTimeTool = {
  type: "function",
  function: {
    name: "draft_project_time",
    description: "Propose or revise a time entry for a freelance project. Look up its work ID using freelance_projects. Ask for missing work date, minutes or billable status. Only the user can confirm.",
    parameters: {
      type: "object",
      properties: {
        work_id: { type: "string" }, date: { type: "string", description: "YYYY-MM-DD" },
        minutes: { type: "integer", minimum: 1, maximum: 1440 }, billable: { type: "boolean" },
        notes: { type: "string", maxLength: 400 },
      },
      additionalProperties: false,
    },
  },
};

export function parseProjectTime(args: string): ProjectTimeFields | null {
  try {
    const fields = JSON.parse(args);
    if (!fields || typeof fields !== "object" || Array.isArray(fields)) return null;
    const keys = Object.keys(fields);
    if (!keys.length || keys.some(key => !Object.hasOwn(projectTimeTool.function.parameters.properties, key))) return null;
    if (fields.work_id !== undefined && (typeof fields.work_id !== "string" ||
      !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(fields.work_id))) return null;
    if (fields.date !== undefined && (typeof fields.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fields.date)
      || fields.date.startsWith("0000") || new Date(fields.date + "T00:00:00Z").toISOString().slice(0, 10) !== fields.date)) return null;
    if (fields.minutes !== undefined && (!Number.isInteger(fields.minutes) || fields.minutes < 1 || fields.minutes > 1440)) return null;
    if (fields.billable !== undefined && typeof fields.billable !== "boolean") return null;
    if (fields.notes !== undefined && (typeof fields.notes !== "string" || fields.notes.length > 400)) return null;
    return fields;
  } catch {
    return null;
  }
}
