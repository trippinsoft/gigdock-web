import Link from "next/link";
import { notFound } from "next/navigation";
import { hostedIdPattern } from "@/lib/hosted-solutions";
import { createSupabaseServer } from "@/lib/supabase-server";
import { InstallHostedForm } from "@/app/(app)/workspace/HostedForms";

export const metadata = { title: "Shared GigDock solution", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function SharedSolutionPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!hostedIdPattern.test(key)) notFound();
  const supabase = await createSupabaseServer();
  const [{ data: solution }, { data: { user } }] = await Promise.all([
    supabase.rpc("platform_get_shared_solution", { p_share_key: key }),
    supabase.auth.getUser(),
  ]);
  if (!solution) notFound();
  return (
    <main className="mx-auto max-w-lg px-5 py-12">
      <h1 className="text-3xl font-semibold">{solution.title}</h1>
      <p className="mt-3">{solution.description}</p>
      <p className="my-5 text-sm">This solution shows outstanding balances from your own GigDock account. Adding it does not give the creator access to your data.</p>
      {user ? <InstallHostedForm shareKey={key} /> : <Link className="underline" href={`/login?next=/share/${key}`}>Sign in to add this solution</Link>}
    </main>
  );
}
