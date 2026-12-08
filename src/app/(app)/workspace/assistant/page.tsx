import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase-server";
import WorkspaceAssistant from "./WorkspaceAssistant";

export default async function WorkspaceAssistantPage() {
  const supabase = await createSupabaseServer();
  const { data: access } = await supabase.rpc("platform_can_access_workspace");
  if (access !== true) notFound();

  return (
    <main className="mx-auto max-w-3xl px-5 py-8 md:py-12">
      <Link className="text-sm underline" href="/workspace">Workspace</Link>
      <h1 className="mt-4 text-3xl font-semibold">GigDock Assistant</h1>
      <WorkspaceAssistant haikuPilot={process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "gigdock-v2"} />
    </main>
  );
}
