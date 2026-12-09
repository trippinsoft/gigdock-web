"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import WorkspaceAssistant from "@/app/(app)/workspace/assistant/WorkspaceAssistant";
import { assistantContextForPath, assistantContextLabels, assistantGigForPath } from "@/lib/assistant-thread";

const openAssistantEvent = "gigdock:ask-ai";

export function WorkspaceAskAi() {
  const [prompt, setPrompt] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!prompt.trim()) return;
    window.dispatchEvent(new CustomEvent(openAssistantEvent, { detail: prompt.trim() }));
    setPrompt("");
  }
  return (
    <form onSubmit={submit} className="mb-6 flex max-w-2xl items-end gap-2">
      <label className="min-w-0 flex-1 text-sm">Ask AI about your work
        <input value={prompt} onChange={event => setPrompt(event.target.value)} maxLength={500} required
          className="mt-1 block w-full rounded-md border border-current/25 bg-transparent px-3 py-2" />
      </label>
      <button className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white">Ask AI</button>
    </form>
  );
}

export default function AskAiPanel({ pathname }: { pathname: string }) {
  const [opened, setOpened] = useState<{ prompt: string }>();
  const dialog = useRef<HTMLDialogElement>(null);
  const context = assistantContextForPath(pathname);
  useEffect(() => {
    function open(event: Event) {
      const detail = (event as CustomEvent<unknown>).detail;
      setOpened({ prompt: typeof detail === "string" ? detail : "" });
    }
    window.addEventListener(openAssistantEvent, open);
    return () => window.removeEventListener(openAssistantEvent, open);
  }, []);
  useEffect(() => {
    if (opened && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [opened]);

  return (
    <>
      <button type="button" onClick={() => setOpened({ prompt: "" })}
        className="fixed bottom-4 right-4 z-30 rounded-full bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-lg focus-visible:outline focus-visible:outline-2">Ask AI</button>
      {opened && (
        <dialog ref={dialog} onClose={() => setOpened(undefined)} aria-labelledby="ask-ai-title"
          className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-lg flex-col overflow-hidden open:flex border-l border-current/20 bg-white px-4 pt-4 sm:px-5 sm:pt-5 text-zinc-900 shadow-xl backdrop:bg-black/35 dark:bg-zinc-950 dark:text-zinc-100">
          <div className="flex items-start justify-between gap-3">
            <div><h2 id="ask-ai-title" className="text-lg font-semibold">GigDock Assistant</h2><p className="text-sm opacity-70">{assistantContextLabels[context]}</p></div>
            <button type="button" className="rounded-md border border-current/25 px-3 py-1 text-sm" onClick={() => dialog.current?.close()}>Close</button>
          </div>
          <Link href="/workspace/assistant" className="mt-2 self-start text-sm underline" onClick={() => dialog.current?.close()}>Open full Assistant</Link>
          <WorkspaceAssistant haikuPilot context={context} contextGigId={assistantGigForPath(pathname)} initialPrompt={opened.prompt} compactPanel />
        </dialog>
      )}
    </>
  );
}
