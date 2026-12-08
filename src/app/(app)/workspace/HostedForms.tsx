"use client";

import { useActionState, useState } from "react";
import { createHosted, installHosted } from "./hosted-actions";

export function CreateHostedForm({ requestKey }: { requestKey: string }) {
  const [error, action, pending] = useActionState(createHosted, "");
  return (
    <form action={action} className="mt-3 grid max-w-lg gap-3">
      <input type="hidden" name="request_key" value={requestKey} />
      <label>Solution name<input name="title" required maxLength={100} className="mt-1 block w-full rounded-md border border-current/30 px-3 py-2" /></label>
      <label>Description (optional)<textarea name="description" maxLength={500} className="mt-1 block w-full rounded-md border border-current/30 px-3 py-2" /></label>
      <button disabled={pending} className="w-fit rounded-md bg-blue-700 px-4 py-2 text-white">Create private draft</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export function InstallHostedForm({ shareKey }: { shareKey: string }) {
  const [error, action, pending] = useActionState(installHosted.bind(null, shareKey), "");
  return (
    <form action={action}>
      <button disabled={pending} className="rounded-md bg-blue-700 px-4 py-2 text-white">Add to Workspace</button>
      {error && <p role="alert" className="mt-3">{error}</p>}
    </form>
  );
}

export function CopyShareLink({ path, label = "Copy link" }: { path: string; label?: string }) {
  const [status, setStatus] = useState("");
  async function copyLink() {
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Link copied.");
    } catch {
      setStatus(url);
    }
  }
  return <><button type="button" onClick={copyLink} className="underline">{label}</button><span role="status">{status}</span></>;
}
