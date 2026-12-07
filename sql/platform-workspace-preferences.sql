CREATE TABLE public.platform_workspace_preferences (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  solution_key text NOT NULL CHECK (solution_key IN ('insights','payments','calendar','gigs')),
  enabled boolean NOT NULL,
  PRIMARY KEY (user_id, solution_key)
);
ALTER TABLE public.platform_workspace_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_workspace_preferences FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.platform_workspace_preferences TO authenticated;
CREATE POLICY "Users manage their workspace preferences"
  ON public.platform_workspace_preferences FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

CREATE FUNCTION public.platform_list_solution_activity()
RETURNS TABLE(solution_name text, operation text, target_id uuid, happened_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT g.name, a.operation, a.target_id, a.happened_at
  FROM platform.solution_audit_events a
  JOIN platform.solution_grants g ON g.id=a.grant_id AND g.user_id=a.user_id
  WHERE a.user_id=auth.uid()
  ORDER BY a.happened_at DESC,a.id DESC LIMIT 20
$$;
REVOKE EXECUTE ON FUNCTION public.platform_list_solution_activity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_list_solution_activity() TO authenticated;
