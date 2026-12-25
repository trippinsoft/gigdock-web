"use client";

import { useActionState } from "react";
import { grantSolution } from "./actions";

const permissions = [
  ["billing:projects", "Create hourly freelance projects and client records"],
  ["billing:read", "Read freelance billing and unbilled time"],
  ["billing:draft", "Log project time and create invoice drafts"],
  ["solutions:write", "Create private solution drafts"],
  ["work:read", "Read work records"],
  ["work:write", "Create work records"],
  ["work_dates:read", "Read work dates"],
  ["work_dates:write", "Add and update work dates"],
  ["locations:read", "Read gig and workday addresses"],
  ["locations:write", "Change or clear gig and workday addresses"],
  ["financials:read", "Read work earnings and balances"],
  ["payments:read", "Read payment history"],
  ["payments:edit", "Edit existing payments"],
  ["payments:write", "Record payments"],
] as const;

export default function GrantForm({ builder = false }: { builder?: boolean }) {
  const [result, submit, pending] = useActionState(grantSolution, {});
  return (
    <form action={submit} className="mt-4 space-y-3">
      <label className="block text-sm">
        Solution name
        <input name="name" required maxLength={100} className="mt-1 block rounded-md border border-current/30 px-3 py-2" />
      </label>
      {builder ? <input type="hidden" name="scope" value="solutions:write" /> : <fieldset>
        <legend className="text-sm font-medium">Permissions</legend>
        {permissions.map(([scope, label]) => (
          <label key={scope} className="mt-2 flex items-center gap-2 text-sm">
            <input name="scope" type="checkbox" value={scope} /> {label}
          </label>
        ))}
      </fieldset>}
      <button disabled={pending} className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
        {pending ? "Creating access…" : "Create access token"}
      </button>
      {result.error && <p role="alert">{result.error}</p>}
      {result.token && (
        <label className="block text-sm">
          Copy this token now. It expires in 30 days and is available here once.
          <input aria-label="Solution access token" readOnly value={result.token} className="mt-1 block w-full rounded-md border border-current/30 px-3 py-2 font-mono" />
        </label>
      )}
    </form>
  );
}
