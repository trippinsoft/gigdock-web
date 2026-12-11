"use client";

import { useState } from "react";
import { sendProjectInvoiceTest, shareProjectInvoice } from "../actions";

export function BillingShare({ workId, invoiceId }: { workId: string; invoiceId: string }) {
  const [token, setToken] = useState("");
  const [url, setUrl] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function change(create: boolean) {
    setBusy(true);
    try {
      const code = create ? Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("") : null;
      if (!await shareProjectInvoice(workId, invoiceId, code)) {
        setNotice("Could not update the client link.");
        return;
      }
      setToken(code ?? "");
      setUrl(code ? location.origin + "/invoice-view/" + code : "");
      setNotice(code ? "Client link is ready. Any previous link has been revoked." : "Client link revoked.");
    } catch {
      setNotice("Could not update the client link.");
    } finally {
      setBusy(false);
    }
  }

  async function testDelivery() {
    setBusy(true);
    try {
      setNotice(await sendProjectInvoiceTest(workId, invoiceId, token));
    } catch {
      setNotice("Could not send a test email.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-2">
    <div className="flex flex-wrap gap-3 text-sm underline">
      <button type="button" disabled={busy} onClick={() => void change(true)}>Create or replace client link</button>
      <button type="button" disabled={busy} onClick={() => void change(false)}>Revoke client link</button>
      {token && <button type="button" disabled={busy} onClick={() => void testDelivery()}>Send to development test inbox</button>}
    </div>
    {url && <label className="block text-sm">Client link
      <input className="block w-full rounded border border-current/25 bg-transparent p-2" value={url} readOnly onFocus={event => event.currentTarget.select()} />
    </label>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
  </div>;
}
