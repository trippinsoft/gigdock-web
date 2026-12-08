BEGIN;
INSERT INTO auth.users(id,email) VALUES ('84d3b84e-5bef-4793-875e-7437081c73d8','budget-test@example.invalid');
INSERT INTO platform.pilot_accounts(user_id) VALUES ('84d3b84e-5bef-4793-875e-7437081c73d8');
UPDATE platform.assistant_pilot_budget SET reservations=399;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','84d3b84e-5bef-4793-875e-7437081c73d8',true);
DO $test$
BEGIN
  IF NOT public.platform_reserve_assistant_pilot_call() THEN RAISE EXCEPTION 'Last reservation did not succeed'; END IF;
  IF public.platform_reserve_assistant_pilot_call() THEN RAISE EXCEPTION 'Budget allowed an extra call'; END IF;
  IF has_function_privilege('anon','public.platform_reserve_assistant_pilot_call()','EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous budget access';
  END IF;
END
$test$;
ROLLBACK;
