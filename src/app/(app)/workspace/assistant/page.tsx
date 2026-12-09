import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase-server";
import WorkspaceAssistant from "./WorkspaceAssistant";

export default async function WorkspaceAssistantPage() {
  const supabase = await createSupabaseServer();
  const { data: access } = await supabase.rpc("platform_can_access_workspace");
  if (access !== true) notFound();

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col pt-4 sm:pt-6">
      <Link className="self-start text-sm underline" href="/workspace">Workspace</Link>
      <h1 className="mt-2 text-xl sm:text-2xl font-semibold">GigDock Assistant</h1>
      <WorkspaceAssistant haikuPilot={process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "gigdock-v2"} />
    </div>
  );
}
