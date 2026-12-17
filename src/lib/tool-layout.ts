import { cache } from "react";
import { createSupabaseServer } from "@/lib/supabase-server";
import { hasExtraJobsBackground } from "@/lib/backoffice";
import { workspaceLayout } from "./solution-listings";

export const getToolLayout = cache(async () => {
  const db = await createSupabaseServer();
  if ((await db.rpc("platform_can_access_workspace")).data !== true) return null;
  const [prefs, connected] = await Promise.all([
    db.from("platform_workspace_preferences").select("solution_key,enabled,display_order"),
    hasExtraJobsBackground(),
  ]);
  if (prefs.error) return null;
  return workspaceLayout(prefs.data, connected);
});
