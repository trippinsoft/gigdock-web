import { getWorkRolesCatalog } from "@/lib/backoffice";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase-server";
import ReferenceSolution from "./ReferenceSolution";

const names = {
  "work-calendar": "Work Calendar",
  "gig-tracker": "Gig Tracker",
  "financial-insights": "Financial Insights",
  "pay-checker": "Pay Checker",
} as const;

export default async function ReferenceSolutionPage({ params }: { params: Promise<{ solution: string }> }) {
  const { solution } = await params;
  if (!Object.hasOwn(names, solution)) notFound();
  const kind = solution as keyof typeof names;
  const supabase = await createSupabaseServer();
  const { data: access } = await supabase.rpc("platform_can_access_workspace");
  if (access !== true) notFound();
  return (
    <main className="mx-auto max-w-5xl px-5 py-8">
      <Link href="/workspace" className="text-sm underline">Workspace</Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{names[kind]}</h1>
      <ReferenceSolution kind={kind} roles={await getWorkRolesCatalog()} />
    </main>
  );
}
