CREATE TABLE platform.pilot_settings (
  singleton boolean PRIMARY KEY CHECK (singleton),
  restricted boolean NOT NULL
);
INSERT INTO platform.pilot_settings VALUES (true, true);

CREATE TABLE platform.pilot_accounts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);

ALTER TABLE platform.pilot_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.pilot_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.pilot_settings, platform.pilot_accounts FROM PUBLIC, anon, authenticated;

CREATE FUNCTION platform.has_pilot_access(actor uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path TO ''
AS $$
  SELECT actor IS NOT NULL AND (
    EXISTS (SELECT 1 FROM platform.pilot_settings WHERE singleton AND NOT restricted)
    OR (
      EXISTS (SELECT 1 FROM platform.pilot_settings WHERE singleton)
      AND EXISTS (SELECT 1 FROM platform.pilot_accounts WHERE user_id=actor)
    )
  )
$$;
REVOKE ALL ON FUNCTION platform.has_pilot_access(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.platform_can_access_workspace()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$ SELECT platform.has_pilot_access(auth.uid()) $$;
REVOKE ALL ON FUNCTION public.platform_can_access_workspace() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_can_access_workspace() TO authenticated;

CREATE FUNCTION platform.guard_pilot_solution_grant()
RETURNS trigger LANGUAGE plpgsql SET search_path TO ''
AS $$
BEGIN
  IF NOT platform.has_pilot_access(NEW.user_id) THEN
    RAISE EXCEPTION 'Solution access denied' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION platform.guard_pilot_solution_grant() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_pilot_solution_grant BEFORE INSERT ON platform.solution_grants
FOR EACH ROW EXECUTE FUNCTION platform.guard_pilot_solution_grant();

CREATE OR REPLACE FUNCTION platform.authorize_solution(token text, required_scope text)
RETURNS platform.solution_grants
LANGUAGE plpgsql SET search_path TO ''
AS $$
DECLARE solution platform.solution_grants%ROWTYPE;
BEGIN
  IF token IS NULL OR token !~ '^gdp_[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Solution access denied' USING ERRCODE='42501';
  END IF;
  SELECT * INTO solution FROM platform.solution_grants
    WHERE token_hash=extensions.digest(token,'sha256') AND revoked_at IS NULL
      AND expires_at>now() AND required_scope=ANY(scopes)
      AND platform.has_pilot_access(user_id) FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Solution access denied' USING ERRCODE='42501'; END IF;
  RETURN solution;
END
$$;

CREATE OR REPLACE FUNCTION public.platform_solution_scopes(p_token text)
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT scopes FROM platform.solution_grants
  WHERE p_token ~ '^gdp_[0-9a-f]{64}$'
    AND token_hash=extensions.digest(p_token,'sha256')
    AND revoked_at IS NULL AND expires_at>now()
    AND platform.has_pilot_access(user_id)
$$;

ALTER POLICY "Users manage their workspace preferences" ON public.platform_workspace_preferences
  USING (user_id=(SELECT auth.uid()) AND (SELECT public.platform_can_access_workspace()))
  WITH CHECK (user_id=(SELECT auth.uid()) AND (SELECT public.platform_can_access_workspace()));
