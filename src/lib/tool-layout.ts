import { cache } from "react";
import { createSupabaseServer } from "@/lib/supabase-server";
import { hasExtraJobsBackground } from "@/lib/backoffice";
import { workspaceLayout } from "./solution-listings";

export const getToolLayout = cache(async () => {
  const db = await createSupabaseServer();
  if ((await db.rpc("platform_can_access_workspace")).data !== true) return null;
  const prefs = await db.from("platform_workspace_preferences").select("solution_key,enabled,display_order");
  if (prefs.error) return null;
  // Existing users inherit their connection until Workspace has a saved preference.
  const selected = prefs.data.find(row => row.solution_key === "extrajobs");
  return workspaceLayout(prefs.data, selected?.enabled ?? await hasExtraJobsBackground());
});
