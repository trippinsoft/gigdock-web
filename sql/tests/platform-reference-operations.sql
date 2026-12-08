BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b4','platform-check-a@example.invalid'),
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b5','platform-check-b@example.invalid');
INSERT INTO platform.pilot_accounts VALUES ('d72b6d84-85c0-49d9-bf62-e515b78b58b4');
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
  actor constant uuid := 'd72b6d84-85c0-49d9-bf62-e515b78b58b4';
  other_actor constant uuid := 'd72b6d84-85c0-49d9-bf62-e515b78b58b5';
  w uuid;
  p uuid;
  reader text;
  editor text;
  result jsonb;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',actor::text,true);
  w := (public.platform_create_work('work','Reference fixture','2026-12-01',NULL,50)->>'work_id')::uuid;
  PERFORM public.platform_set_work_date('hours',w,'2026-12-01','worked',4);
  p := (public.platform_record_payment('receipt',w,'2026-12-02',75)->>'payment_id')::uuid;
  SELECT access_token INTO STRICT reader FROM public.platform_grant_solution('Reader fixture',ARRAY['payments:read','financials:read','work_dates:read']);
  SELECT access_token INTO STRICT editor FROM public.platform_grant_solution('Editor fixture',ARRAY['payments:edit']);
  IF (public.platform_solution_list_payments(reader,w)->0->>'payment_id')::uuid IS DISTINCT FROM p
     OR (public.platform_solution_list_outstanding_work(reader)->0->>'remaining')::numeric IS DISTINCT FROM 125
     OR (public.platform_solution_list_work_dates(reader,'2026-12-01','2027-01-01')->0->>'hours')::numeric IS DISTINCT FROM 4 THEN
    RAISE EXCEPTION 'Scoped reference reads did not reconcile';
  END IF;
  BEGIN
    PERFORM public.platform_solution_edit_payment(reader,'denied',p,w,'2026-12-02',20);
    RAISE EXCEPTION 'Reader edited a payment';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  result := public.platform_solution_edit_payment(editor,'edit',p,w,'2026-12-02',100);
  IF result IS DISTINCT FROM public.platform_solution_edit_payment(editor,'edit',p,w,'2026-12-02',100) THEN
    RAISE EXCEPTION 'Payment replay mismatch';
  END IF;
  PERFORM public.platform_record_payment('correction',w,'2026-12-03',-25);
  result := public.platform_solution_period_financials(reader,'2026-12-01','2027-01-01','month');
  IF (result->>'gross_earned')::numeric IS DISTINCT FROM 200
     OR (result->>'gross_received')::numeric IS DISTINCT FROM 75
     OR (result->>'outstanding')::numeric IS DISTINCT FROM 125 THEN
    RAISE EXCEPTION 'Period financials or correction did not reconcile: %',result;
  END IF;
  PERFORM set_config('request.jwt.claim.sub',other_actor::text,true);
  IF public.platform_list_payments(w) <> '[]'::jsonb OR public.platform_list_work_dates('2026-12-01','2027-01-01') <> '[]'::jsonb THEN
    RAISE EXCEPTION 'Cross-account reads returned data';
  END IF;
END
$test$;
ROLLBACK;
