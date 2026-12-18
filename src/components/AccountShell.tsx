import AppShell from "@/components/AppShell";
import { getPlan, hasExtraJobsBackground } from "@/lib/backoffice";
import { getToolLayout } from "@/lib/tool-layout";

// Shared by the authenticated layout and signed-in views of public routes.
export default async function AccountShell({ userEmail, children }: {
  userEmail?: string | null;
  children: React.ReactNode;
}) {
  const [plan, layout] = await Promise.all([getPlan(), getToolLayout()]);
  const hasExtraJobs = layout?.extraJobsEnabled ?? await hasExtraJobsBackground();
  return (
    <AppShell userEmail={userEmail} plan={plan} hasExtraJobs={hasExtraJobs}
      hasWorkspace={!!layout}
      tools={layout?.tools.filter(tool => tool.enabled).map(({href,name}) => ({href,label:name}))}
      hasAiPanel={!!layout && process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "gigdock-v2"}>
      {children}
    </AppShell>
  );
}
