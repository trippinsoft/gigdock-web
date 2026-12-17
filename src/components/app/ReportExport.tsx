"use client";

// Report export — CSV and PDF, both client-side and dependency-free.
//   • CSV  → a Blob download of the report's summary + tables.
//   • PDF  → opens a clean, standalone printable document in a new window and
//            invokes the browser's print dialog ("Save as PDF"). This avoids
//            fighting the app chrome with print CSS and produces a real report
//            document rather than a screenshot of the page.
// Rendered only for Pro users; free users get a ProLock in its place.

import { useState } from "react";
import { track } from "@/lib/analytics";

import { toCsv, printHtml, slug, type ReportData } from "@/lib/report-files";
export type { ReportTable, ReportData } from "@/lib/report-files";

export default function ReportExport({ data, reportId }: { data: ReportData; reportId?: string }) {
  const [busy, setBusy] = useState(false);
  const analyticsProps = { report: reportId ?? slug(data.title), period: data.periodLabel };

  function exportCsv() {
    const blob = new Blob([toCsv(data)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gigdock-${slug(data.title)}-${slug(data.periodLabel)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    // Mirror mobile: fire the format-specific export event and the shared event.
    track("report_export_csv", analyticsProps);
    track("report_shared", { ...analyticsProps, format: "csv" });
    if (reportId === "taxReady") track("tax_ready_report_exported", { format: "csv" });
  }

  function exportPdf() {
    setBusy(true);
    const w = window.open("", "_blank");
    if (!w) {
      setBusy(false);
      alert("Please allow pop-ups to export a PDF.");
      return;
    }
    w.document.write(printHtml(data));
    w.document.close();
    w.focus();
    // Give the new document a tick to lay out before invoking print.
    setTimeout(() => {
      w.print();
      setBusy(false);
    }, 250);
    track("report_export_pdf", analyticsProps);
    track("report_shared", { ...analyticsProps, format: "pdf" });
    if (reportId === "taxReady") track("tax_ready_report_exported", { format: "pdf" });
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={exportPdf}
        disabled={busy}
        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-colors"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9V2h12v7" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" rx="1" /></svg>
        Export PDF
      </button>
      <button
        onClick={exportCsv}
        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-medium border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></svg>
        Export CSV
      </button>
    </div>
  );
}
