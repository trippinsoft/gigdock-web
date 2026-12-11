BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('ee180001-1111-1111-1111-111111111111','ai-usage@example.invalid'),
 ('ee180002-1111-1111-1111-111111111111','ai-other@example.invalid');
INSERT INTO platform.pilot_accounts(user_id) VALUES ('ee180001-1111-1111-1111-111111111111');
DO $$
BEGIN
  IF (SELECT count(*) FROM platform.ai_allowances
    WHERE plan IN ('free','pro') AND experience='builder' AND monthly_calls=0) <> 2
  THEN RAISE EXCEPTION 'Both plans must start with zero included Builder calls'; END IF;
END $$;
INSERT INTO platform.ai_allowances VALUES ('free','assistant',1,80)
ON CONFLICT (plan,experience) DO UPDATE SET monthly_calls=excluded.monthly_calls, warning_percent=excluded.warning_percent;
INSERT INTO platform.ai_credit_grants VALUES (
 'test-credit','ee180001-1111-1111-1111-111111111111','builder',date_trunc('month',timezone('UTC',now()))::date,1);
SET LOCAL ROLE service_role;
DO $$
DECLARE owner uuid := 'ee180001-1111-1111-1111-111111111111';
DECLARE call_id uuid := gen_random_uuid();
DECLARE failed_id uuid := gen_random_uuid();
BEGIN
  IF NOT (public.platform_begin_ai_usage(failed_id,owner,'assistant','work_chat','anthropic','haiku','gigdock') @> '{"allowed":true}')
    OR NOT public.platform_finish_ai_usage(failed_id,'failed',NULL,NULL,NULL,0.002)
  THEN RAISE EXCEPTION 'Failed attempt could not be metered'; END IF;
  IF NOT (public.platform_begin_ai_usage(call_id,owner,'assistant','work_chat','anthropic','haiku','gigdock') @> '{"allowed":true,"warning":true}') THEN
    RAISE EXCEPTION 'Assistant warning or reservation missing'; END IF;
  IF public.platform_begin_ai_usage(call_id,owner,'assistant','work_chat','anthropic','haiku','gigdock')->>'reason'<>'duplicate'
  OR public.platform_begin_ai_usage(gen_random_uuid(),owner,'assistant','work_chat','anthropic','haiku','gigdock')->>'reason'<>'allocation'
  THEN RAISE EXCEPTION 'Duplicate or over-limit reservation accepted'; END IF;
  IF NOT public.platform_finish_ai_usage(call_id,'succeeded',100,20,10,0.001)
  OR public.platform_finish_ai_usage(call_id,'succeeded',999,999,NULL,NULL)
  THEN RAISE EXCEPTION 'Finalization is not idempotent'; END IF;
  IF NOT (public.platform_begin_ai_usage(gen_random_uuid(),owner,'builder','build','anthropic','fixture','external') @> '{"allowed":true}')
  OR NOT (public.platform_begin_ai_usage(gen_random_uuid(),owner,'builder','build','anthropic','fixture','gigdock') @> '{"allowed":true}')
  OR public.platform_begin_ai_usage(gen_random_uuid(),owner,'builder','build','anthropic','fixture','gigdock')->>'reason'<>'allocation'
  THEN RAISE EXCEPTION 'Builder credit or external funding isolation failed'; END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ee180001-1111-1111-1111-111111111111',true);
DO $$
DECLARE month date := date_trunc('month',timezone('UTC',now()))::date;
BEGIN
  IF NOT (public.platform_ai_usage_report(month) @> '[{"experience":"assistant","calls":2,"failed_calls":1,"successful_funded_calls":1,"input_tokens":100,"cached_tokens":10,"estimated_cost_usd":0.003}]')
    OR has_function_privilege('authenticated','public.platform_finish_ai_usage(uuid,text,integer,integer,integer,numeric)','EXECUTE')
  THEN RAISE EXCEPTION 'Usage report or accounting permissions incorrect'; END IF;
  PERFORM set_config('request.jwt.claim.sub','ee180002-1111-1111-1111-111111111111',true);
  IF public.platform_ai_usage_report(month)<>'[]' THEN RAISE EXCEPTION 'Usage leaked across accounts'; END IF;
END $$;
ROLLBACK;
