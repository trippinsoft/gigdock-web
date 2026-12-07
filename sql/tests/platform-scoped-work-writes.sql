BEGIN;

INSERT INTO auth.users(id,email) VALUES ('d72b6d84-85c0-49d9-bf62-e515b78b58b4','platform-check-a@example.invalid');
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
  credential record;
  payload jsonb;
  dates jsonb;
  totals record;
  work_id uuid;
BEGIN
  PERFORM set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b4',true);
  SELECT * INTO credential FROM public.platform_grant_solution('Work editor',ARRAY['work:write','work_dates:write']);
  payload := public.platform_solution_create_work(credential.access_token,'create-1','Scoped work','2026-12-01',NULL,25);
  IF payload IS DISTINCT FROM public.platform_solution_create_work(credential.access_token,'create-1','Scoped work','2026-12-01',NULL,25) THEN RAISE EXCEPTION 'Work replay changed'; END IF;
  work_id := (payload->>'work_id')::uuid;
  dates := public.platform_solution_set_work_date(credential.access_token,'date-1',work_id,'2026-12-01','worked',8);
  IF dates IS DISTINCT FROM public.platform_solution_set_work_date(credential.access_token,'date-1',work_id,'2026-12-01','worked',8) THEN RAISE EXCEPTION 'Date replay changed'; END IF;
  SELECT * INTO totals FROM public.load_gig_earnings_summary(work_id);
  IF totals.gross_earned IS DISTINCT FROM 200 THEN RAISE EXCEPTION 'Scoped work did not earn 200'; END IF;
END
$test$;
ROLLBACK;
