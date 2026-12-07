BEGIN;

INSERT INTO auth.users(id,email) VALUES
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b4','platform-check-a@example.invalid'),
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b5','platform-check-b@example.invalid');
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
  created jsonb;
  work_record_id uuid;
  totals record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b4',true);
  created := public.platform_create_work('create-1','Regression job','2026-12-01',NULL,25);
  work_record_id := (created->>'work_id')::uuid;
  IF created IS DISTINCT FROM public.platform_create_work('create-1','Regression job','2026-12-01',NULL,25)
  THEN RAISE EXCEPTION 'Work retry returned different ID'; END IF;
  BEGIN
    PERFORM public.platform_create_work('create-1','Different job','2026-12-01',NULL,25);
    RAISE EXCEPTION 'Changed replay accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  PERFORM public.platform_set_work_date('date-1',work_record_id,'2026-12-01','worked',8);
  PERFORM public.platform_record_payment('payment-1',work_record_id,'2026-12-02',75);
  PERFORM public.platform_record_payment('payment-1',work_record_id,'2026-12-02',75);
  UPDATE public.gig_dates SET status_for_day='paid' WHERE gig_id=work_record_id;
  SELECT * INTO totals FROM public.load_gig_earnings_summary(work_record_id);
  IF totals.gross_earned IS DISTINCT FROM 200 OR totals.total_paid IS DISTINCT FROM 75 OR totals.remaining IS DISTINCT FROM 125 THEN
    RAISE EXCEPTION 'Financial reconciliation failed: %', totals;
  END IF;
  PERFORM public.platform_record_payment('payment-2',work_record_id,'2026-12-02',150);
  SELECT * INTO totals FROM public.load_gig_earnings_summary(work_record_id);
  IF totals.remaining IS DISTINCT FROM -25 THEN RAISE EXCEPTION 'Overpayment balance lost'; END IF;
  PERFORM public.platform_record_payment('payment-3',work_record_id,'2026-12-03',-30);
  SELECT * INTO totals FROM public.load_gig_earnings_summary(work_record_id);
  IF totals.remaining IS DISTINCT FROM 5 THEN RAISE EXCEPTION 'Refund not included'; END IF;
  UPDATE public.gig_dates SET deleted_at=now() WHERE gig_id=work_record_id;
  SELECT * INTO totals FROM public.load_gig_earnings_summary(work_record_id);
  IF totals.gross_earned IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'Deleted date included'; END IF;
  PERFORM set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b5',true);
  BEGIN
    PERFORM public.platform_set_work_date('date-1',work_record_id,'2026-12-01','worked',8);
    RAISE EXCEPTION 'Cross-user work date accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$test$;

ROLLBACK;
