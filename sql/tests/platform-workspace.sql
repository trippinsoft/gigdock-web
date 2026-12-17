BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b4','platform-check-a@example.invalid'),
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b5','platform-check-b@example.invalid');
-- Both synthetic users must reach the pilot so ownership checks are meaningful.
INSERT INTO platform.pilot_accounts(user_id) VALUES
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b4'), ('d72b6d84-85c0-49d9-bf62-e515b78b58b5');
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
  actor uuid := 'd72b6d84-85c0-49d9-bf62-e515b78b58b4';
  other_user uuid := 'd72b6d84-85c0-49d9-bf62-e515b78b58b5';
BEGIN
  PERFORM set_config('request.jwt.claim.sub',actor::text,true);
  INSERT INTO public.platform_workspace_preferences VALUES(actor,'calendar',false);
  UPDATE public.platform_workspace_preferences SET enabled=true WHERE solution_key='calendar';
  IF NOT EXISTS(SELECT 1 FROM public.platform_workspace_preferences WHERE solution_key='calendar' AND enabled) THEN
    RAISE EXCEPTION 'Activation failed';
  END IF;
  PERFORM set_config('request.jwt.claim.sub',other_user::text,true);
  IF EXISTS(SELECT 1 FROM public.platform_workspace_preferences WHERE user_id=actor) THEN
    RAISE EXCEPTION 'Workspace preferences leaked';
  END IF;
  BEGIN
    INSERT INTO public.platform_workspace_preferences VALUES(actor,'gigs',false);
    RAISE EXCEPTION 'Cross-user preference write allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  IF EXISTS(SELECT 1 FROM public.platform_list_solution_activity()) THEN
    RAISE EXCEPTION 'Fictional user received other activity';
  END IF;
END
$test$;
ROLLBACK;
