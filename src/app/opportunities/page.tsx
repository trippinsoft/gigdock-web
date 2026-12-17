import type { Metadata } from "next";
import Link from "next/link";
import { getToolLayout } from "@/lib/tool-layout";
import { permanentRedirect, redirect } from "next/navigation";
import OpportunitiesFeed from "@/components/OpportunitiesFeed";
import AppShell from "@/components/AppShell";
import {
  getSessionUser,
  getPlan,
  getProfileWithWorkRoles,
  hasPerformerRole,
  hasExtraJobsBackground,
} from "@/lib/backoffice";
import { loadActiveOpportunities } from "@/lib/load-opportunities";

export const metadata: Metadata = {
  title: "Background Acting Opportunities | GigDock & ExtraJobs",
  description:
    "Looking for background acting opportunities? Browse them at ExtraJobs, or sign in to GigDock to find opportunities provided by ExtraJobs inside your gig workspace.",
  alternates: { canonical: "/opportunities" },
  openGraph: {
    title: "Background Acting Opportunities | GigDock & ExtraJobs",
    description:
      "Background acting opportunities are available at ExtraJobs and inside your GigDock account.",
    type: "website",
    siteName: "GigDock",
  },
};

// Preserve bookmarked /opportunities links: signed-out visitors see a clear
// path to ExtraJobs, while signed-in users retain the existing in-app feed.
export default async function OpportunitiesPage() {
  const user = await getSessionUser();
  const now = Date.now();

  // Public opportunity discovery now belongs to ExtraJobs. Keep the GigDock route only for signed-in users.
  if (!user) permanentRedirect("https://extrajobs.co/opportunities");

  const [plan, layout] = await Promise.all([getPlan(), getToolLayout()]);
  if (layout && !layout.extraJobsEnabled) redirect("/workspace/library/extra-jobs");
  if (!layout && !(await hasExtraJobsBackground())) {
    return (
      <AppShell userEmail={user.email} plan={plan} hasExtraJobs={false}>
        <div className="max-w-3xl mx-auto py-10">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:p-8 text-center">
            <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
              Background opportunities are turned off
            </h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-xl mx-auto">
              Your Saved opportunities, Applied history, gigs created from
              opportunities, and alert preferences are preserved. Turn
              Background opportunities back on to see the feed and
              matches again.
            </p>
            <Link
              href="/connections"
              className="mt-5 inline-flex items-center rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
            >
              Manage connections →
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const [opps, roleGate, isPerformer] = await Promise.all([
    loadActiveOpportunities(),
    getProfileWithWorkRoles(),
    hasPerformerRole(),
  ]);
  // Crew-only viewer (answered roles, no performer role) — suppress
  // GigFit UI. Users who have not yet answered roles keep the current
  // behavior.
  const workRolesSet = !!roleGate?.work_roles_set_at;
  const hideGigFit = workRolesSet && !isPerformer;
  return (
    <AppShell userEmail={user.email} plan={plan} hasExtraJobs
      hasWorkspace={!!layout}
      tools={layout?.tools.filter(t=>t.enabled).map(t=>({href:t.href,label:t.name}))}
      hasAiPanel={!!layout && process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "gigdock-v2"}>
      <OpportunitiesFeed bareChrome initialOpps={opps} now={now} hideGigFit={hideGigFit} />
    </AppShell>
  );
}
