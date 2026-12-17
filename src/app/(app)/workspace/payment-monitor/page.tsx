import { getWorkRolesCatalog } from "@/lib/backoffice";
import Link from "next/link";
import { solutionListings } from "@/lib/solution-listings";
import { redirect, notFound } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase-server";
import PaymentMonitor from "./PaymentMonitor";

export default async function PaymentMonitorPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const supabase = await createSupabaseServer();
  const { data: access } = await supabase.rpc("platform_can_access_workspace");
  if (access !== true) notFound();

  const target = solutionListings.find(item => item.slug === "payment-monitor");
  if (target && (await searchParams).view !== "quick") redirect(target.href);
  return (
    <main className="mx-auto max-w-5xl px-5 py-8">
      <Link href="/workspace" className="text-sm underline">Tool Library</Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Payment Monitor</h1>
      <div className="flex gap-4 underline"><Link href="/workspace/pay-checker">Pay Checker</Link><Link href="/payments">All payment views</Link></div>
      <PaymentMonitor roles={await getWorkRolesCatalog()} />
    </main>
  );
}
