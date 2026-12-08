BEGIN;
UPDATE platform.pilot_settings SET restricted=true;
INSERT INTO auth.users(id,email) VALUES
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b4','platform-pilot@example.invalid'),
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b5','platform-nonpilot@example.invalid');
INSERT INTO platform.pilot_accounts VALUES ('d72b6d84-85c0-49d9-bf62-e515b78b58b4');
SET LOCAL ROLE authenticated;
DO $test$
DECLARE token text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b5',true);
  IF public.platform_can_access_workspace() THEN RAISE EXCEPTION 'Nonpilot opened Workspace'; END IF;
  BEGIN
    PERFORM public.platform_grant_solution('Forbidden test',ARRAY['work:read']);
    RAISE EXCEPTION 'Nonpilot obtained a credential';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b4',true);
  IF NOT public.platform_can_access_workspace() THEN RAISE EXCEPTION 'Pilot could not open Workspace'; END IF;
  SELECT access_token INTO STRICT token FROM public.platform_grant_solution('Pilot test',ARRAY['work:read']);
  IF public.platform_solution_scopes(token) IS DISTINCT FROM ARRAY['work:read'] THEN
    RAISE EXCEPTION 'Pilot credential did not resolve scopes';
  END IF;
  PERFORM * FROM public.platform_solution_list_work(token);
  PERFORM set_config('test.pilot_token',token,true);
END
$test$;
RESET ROLE;
DELETE FROM platform.pilot_accounts WHERE user_id='d72b6d84-85c0-49d9-bf62-e515b78b58b4';
SET LOCAL ROLE anon;
DO $test$
DECLARE token text := current_setting('test.pilot_token');
BEGIN
  IF public.platform_solution_scopes(token) IS NOT NULL THEN RAISE EXCEPTION 'Removed pilot retained discovery'; END IF;
  BEGIN
    PERFORM * FROM public.platform_solution_list_work(token);
    RAISE EXCEPTION 'Removed pilot retained credential access';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$test$;
ROLLBACK;
