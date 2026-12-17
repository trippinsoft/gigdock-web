export type ReportTable = {
  heading?: string;
  columns: string[];
  rows: (string | number)[][];
};

export type ReportData = {
  title: string;
  periodLabel: string;
  summary: { label: string; value: string }[];
  tables: ReportTable[];
  /** Footnote shown under the report (e.g. the "never estimated" disclaimer). */
  note?: string;
};

function csvCell(v: string | number): string {
  const raw = String(v ?? "");
  // Protect spreadsheet readers from formulas in user-supplied titles and names.
  const s = typeof v === "string" && /^\s*[=+@-]/.test(raw) && !/^-\$?[0-9,]+(?:\.\d+)?$/.test(raw)
    ? "'"+raw : raw;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(data: ReportData): string {
  const lines: string[] = [];
  lines.push(csvCell(data.title));
  lines.push(csvCell(data.periodLabel));
  lines.push("");
  if (data.summary.length) {
    lines.push("Metric,Value");
    for (const s of data.summary) lines.push(`${csvCell(s.label)},${csvCell(s.value)}`);
    lines.push("");
  }
  for (const t of data.tables) {
    if (t.heading) lines.push(csvCell(t.heading));
    lines.push(t.columns.map(csvCell).join(","));
    for (const r of t.rows) lines.push(r.map(csvCell).join(","));
    lines.push("");
  }
  if (data.note) lines.push(csvCell(data.note));
  return lines.join("\n");
}

export function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function esc(v: string | number): string {
  return String(v ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));
}

export function printHtml(data: ReportData): string {
  const summary = data.summary
    .map((s) => `<div class="stat"><div class="stat-label">${esc(s.label)}</div><div class="stat-value">${esc(s.value)}</div></div>`)
    .join("");
  const tables = data.tables
    .map((t) => {
      const head = t.columns.map((c, i) => `<th class="${i === 0 ? "" : "num"}">${esc(c)}</th>`).join("");
      const body = t.rows
        .map((r) => `<tr>${r.map((c, i) => `<td class="${i === 0 ? "" : "num"}">${esc(c)}</td>`).join("")}</tr>`)
        .join("");
      return `${t.heading ? `<h2>${esc(t.heading)}</h2>` : ""}<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
    })
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(data.title)}</title>
<style>
  * { box-sizing: border-box; }
  body { font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #18181b; margin: 32px; }
  .brand { font-weight: 800; font-size: 15px; color: #2563eb; letter-spacing: -0.01em; }
  h1 { font-size: 22px; margin: 4px 0 2px; }
  .period { color: #71717a; margin-bottom: 20px; }
  .stats { display: flex; flex-wrap: wrap; gap: 24px; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid #e4e4e7; }
  .stat-label { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: #a1a1aa; }
  .stat-value { font-size: 20px; font-weight: 700; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .04em; color: #71717a; margin: 22px 0 8px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 7px 8px; border-bottom: 1px solid #ececef; }
  th { font-size: 11px; text-transform: uppercase; letter-spacing: .03em; color: #a1a1aa; }
  .num { text-align: right; }
  .note { margin-top: 20px; color: #a1a1aa; font-size: 11px; }
  td { overflow-wrap: anywhere; } tr { break-inside: avoid; }
  @media print { body { margin: 0.6in; } }
</style></head><body>
  <div class="brand">GigDock</div>
  <h1>${esc(data.title)}</h1>
  <div class="period">${esc(data.periodLabel)}</div>
  ${summary ? `<div class="stats">${summary}</div>` : ""}
  ${tables}
  ${data.note ? `<div class="note">${esc(data.note)}</div>` : ""}
</body></html>`;
}
