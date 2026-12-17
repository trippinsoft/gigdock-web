"use client";

import { useState } from "react";
import WorkRolesPicker from "@/components/app/WorkRolesPicker";
import { updateWorkRoles } from "@/lib/backoffice-actions";
import type { WorkRoleCatalogRow } from "@/lib/workRoles";

export default function ProfileRoles({ catalog, initial, detail }: {
  catalog: WorkRoleCatalogRow[];
  initial: string[];
  detail: string;
}) {
  const [selected, setSelected] = useState(() => new Set(initial));
  const [other, setOther] = useState(detail);
  const [status, setStatus] = useState<"idle" | "editing" | "saving" | "saved" | "error">("idle");
  const saving = status === "saving";

  async function save() {
    if (saving || !selected.size) return;
    setStatus("saving");
    try {
      const result = await updateWorkRoles([...selected], selected.has("other") ? other.trim() || null : null);
      setStatus(result.ok ? "saved" : "error");
    } catch {
      setStatus("error");
    }
  }

  return (
    <fieldset disabled={saving} className="min-w-0" aria-label="Work roles">
      <WorkRolesPicker catalog={catalog} selected={selected} otherDetail={other}
        onOtherDetailChange={value => { setOther(value); setStatus("editing"); }}
        onToggle={key => {
          const next = new Set(selected);
          if (next.has(key)) next.delete(key);
          else next.add(key);
          setSelected(next);
          setStatus("editing");
        }} />
      <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={save} disabled={!selected.size || saving || status === "saved"}
          className="rounded-lg bg-blue-600 px-4 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
          {saving ? "Saving…" : "Save work roles"}
        </button>
        <span role="status">{status === "saved" ? "Work roles saved." : !selected.size ? "Choose at least one role." : `${selected.size} selected`}</span>
        {status === "error" && <span role="alert">Couldn’t save your roles. Please try again.</span>}
      </div>
    </fieldset>
  );
}
