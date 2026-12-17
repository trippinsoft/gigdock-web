import { getToolLayout } from "@/lib/tool-layout";
import Link from "next/link";
import { notFound } from "next/navigation";
import { payChecker, solutionListings } from "@/lib/solution-listings";
import { createSupabaseServer } from "@/lib/supabase-server";
import SolutionListingHeader from "../../SolutionListing";
import { setWorkspaceSolution } from "../../actions";

export default async function SolutionListingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const listing = [...solutionListings,payChecker].find(item => item.slug === slug);
  if (!listing) notFound();
  const supabase = await createSupabaseServer();
  const { data: access } = await supabase.rpc("platform_can_access_workspace");
  if (access !== true) notFound();
  const { data, error } = await supabase.from("platform_workspace_preferences").select("enabled")
    .eq("solution_key", listing.key).maybeSingle();
  const layout = await getToolLayout();
  const enabled = layout?.tools.find(t=>t.key===listing.key)?.enabled ?? data?.enabled;
  return <section className="mx-auto max-w-3xl space-y-5 px-5 py-8">
    <Link href="/workspace#solution-library" className="text-sm underline">Tool Library</Link>
    <SolutionListingHeader listing={listing} detail />
    <p>{listing.description}</p>
    {enabled !== false ? (
      <Link href={listing.href} className="inline-block rounded bg-blue-700 px-4 py-2 font-medium text-white">Open {listing.name}</Link>
    ) : !error && (
      <form action={setWorkspaceSolution}>
        <input type="hidden" name="solution_key" value={listing.key} />
        <input type="hidden" name="enabled" value="true" />
        <button className="rounded bg-blue-700 px-4 py-2 font-medium text-white">Activate {listing.name}</button>
      </form>
    )}
  </section>;
}
