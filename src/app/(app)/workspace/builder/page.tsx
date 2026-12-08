import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase-server";
import GrantForm from "../GrantForm";
import HostedSolutions from "../HostedSolutions";
import { CopyShareLink, CreateHostedForm } from "../HostedForms";

export default async function BuilderPage() {
  const supabase = await createSupabaseServer();
  const { data: access } = await supabase.rpc("platform_can_access_workspace");
  if (access !== true) notFound();

  return (
    <main className="mx-auto max-w-3xl px-5 py-8 md:py-12">
      <Link className="text-sm underline" href="/workspace">Workspace</Link>
      <h1 className="mt-4 text-3xl font-semibold">GigDock Builder</h1>
      <section className="mt-6 rounded-xl border border-current/20 p-5">
        <h2 className="font-semibold">Start with a collections template</h2>
        <p className="mt-2 text-sm">Create a private solution for tracking unpaid balances, then preview it before sharing.</p>
        <CreateHostedForm requestKey={randomUUID()} />
      </section>
      <HostedSolutions creator />
      <details className="mt-8 rounded-xl border border-current/20 p-5">
        <summary className="cursor-pointer font-semibold">Connect your AI</summary>
        <p className="mt-3 text-sm">Add this MCP endpoint to your AI client with the access token as a bearer token.</p>
        <div className="mt-2 break-all text-sm"><CopyShareLink path="/api/platform/v1/mcp" label="Copy MCP endpoint" /></div>
        <p className="mt-3 text-sm">Ask it to create a private collections solution and open the preview link it returns.</p>
        <GrantForm builder />
        <Link href="/workspace" className="mt-4 inline-block text-sm underline">Manage connections in Workspace</Link>
      </details>
    </main>
  );
}
