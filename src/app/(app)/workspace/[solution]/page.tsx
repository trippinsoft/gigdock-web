import { getWorkRolesCatalog } from "@/lib/backoffice";
import Link from "next/link";
import { solutionListings } from "@/lib/solution-listings";
import { redirect, notFound } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase-server";
import ReferenceSolution from "./ReferenceSolution";

const names = {
  "work-calendar": "Work Calendar",
  "gig-tracker": "GigTrack",
  "financial-insights": "Financial Insights",
  "pay-checker": "Pay Checker",
} as const;

export default async function ReferenceSolutionPage({ params, searchParams }: { params: Promise<{ solution: string }>; searchParams: Promise<{ view?: string }> }) {
  const { solution } = await params;
  if (!Object.hasOwn(names, solution)) notFound();
  const kind = solution as keyof typeof names;
  const supabase = await createSupabaseServer();
  const { data: access } = await supabase.rpc("platform_can_access_workspace");
  if (access !== true) notFound();
  const target = solutionListings.find(item => item.slug === solution);
  if (target && (await searchParams).view !== "quick") redirect(target.href);
  return (
    <main className="mx-auto max-w-5xl px-5 py-8">
      <Link href="/workspace" className="text-sm underline">Tool Library</Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{names[kind]}</h1>
      {kind === "work-calendar" && <Link href="/calendar" className="underline">Full calendar</Link>}
      {kind === "financial-insights" && <Link href="/insights" className="underline">Detailed insights and trends</Link>}
      <ReferenceSolution kind={kind} roles={await getWorkRolesCatalog()} />
    </main>
  );
}
