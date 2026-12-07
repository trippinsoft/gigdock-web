BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b4','platform-check-a@example.invalid'),
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b5','platform-check-b@example.invalid');
INSERT INTO public.entitlements(user_id,provider,status,product,current_period_end)
VALUES ('d72b6d84-85c0-49d9-bf62-e515b78b58b4','stripe','active','pro',now()+interval '1 day');
SET LOCAL ROLE authenticated;

DO $test$
DECLARE
  actor constant uuid := 'd72b6d84-85c0-49d9-bf62-e515b78b58b4';
  other_actor constant uuid := 'd72b6d84-85c0-49d9-bf62-e515b78b58b5';
  work_id uuid;
  removed_id uuid;
  unclassified_id uuid;
  occupation text;
  summary jsonb;
  totals record;
  expense_id uuid;
  mileage_id uuid;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',actor::text,true);
  SELECT role_key INTO STRICT occupation FROM public.work_roles_catalog WHERE is_active ORDER BY role_key LIMIT 1;
  work_id := (public.platform_create_work('period','Period fixture','2026-11-30',occupation,25)->>'work_id')::uuid;
  unclassified_id := (public.platform_create_work('unclassified','Unclassified fixture','2026-12-03',NULL,10)->>'work_id')::uuid;
  PERFORM public.platform_set_work_date('nov',work_id,'2026-11-30','worked',8);
  PERFORM public.platform_set_work_date('dec',work_id,'2026-12-01','worked',4);
  PERFORM public.platform_set_work_date('other-earnings',unclassified_id,'2026-12-03','worked',2);
  PERFORM public.platform_record_payment('receipt',work_id,'2026-12-01',75,60);
  removed_id := (public.platform_record_payment('removed',work_id,'2026-12-01',90)->>'payment_id')::uuid;
  UPDATE public.gig_payments SET deleted_at=now()-interval '1 second' WHERE id=removed_id;
  summary := public.load_insights_overview('2026-11-01','2026-12-01','month');
  IF (summary->>'gross_earned')::numeric IS DISTINCT FROM 200 OR (summary->>'received')::numeric IS DISTINCT FROM 0 THEN
    RAISE EXCEPTION 'November earnings and receipts reconciliation failed';
  END IF;
  summary := public.load_insights_overview('2026-12-01','2027-01-01','month');
  IF (summary->>'gross_earned')::numeric IS DISTINCT FROM 120 OR (summary->>'received')::numeric IS DISTINCT FROM 75
     OR (summary->>'net_recorded')::numeric IS DISTINCT FROM 60 THEN
    RAISE EXCEPTION 'December gross and net reconciliation failed';
  END IF;
  IF (SELECT sum(public.calculate_gig_earned_amount(id)) FROM public.gigs WHERE primary_role_key=occupation) IS DISTINCT FROM 300
     OR (SELECT sum(public.calculate_gig_earned_amount(id)) FROM public.gigs WHERE primary_role_key IS NULL) IS DISTINCT FROM 20 THEN
    RAISE EXCEPTION 'Occupation grouping failed';
  END IF;
  PERFORM public.platform_set_work_active('archive',work_id,false);
  SELECT * INTO totals FROM public.load_gig_earnings_summary(work_id);
  IF totals.gross_earned IS DISTINCT FROM 300 OR totals.remaining IS DISTINCT FROM 225 THEN
    RAISE EXCEPTION 'Archiving changed lifetime financials';
  END IF;
  PERFORM public.platform_record_payment('refund',work_id,'2026-12-02',-15,-10);
  summary := public.load_insights_overview('2026-12-01','2027-01-01','month');
  IF (summary->>'gross_earned')::numeric IS DISTINCT FROM 120
     OR (summary->>'received')::numeric IS DISTINCT FROM 60
     OR (summary->>'net_recorded')::numeric IS DISTINCT FROM 50 THEN
    RAISE EXCEPTION 'Archived work and refund failed period reconciliation: %', summary;
  END IF;
  summary := public.load_insights_overview('2026-12-01','2027-01-01','month',occupation);
  IF (summary->>'gross_earned')::numeric IS DISTINCT FROM 100
     OR (summary->>'received')::numeric IS DISTINCT FROM 60 THEN
    RAISE EXCEPTION 'Classified occupation failed period reconciliation';
  END IF;
  summary := public.load_insights_overview('2026-12-01','2027-01-01','month','');
  IF (summary->>'gross_earned')::numeric IS DISTINCT FROM 20
     OR (summary->>'received')::numeric IS DISTINCT FROM 0 THEN
    RAISE EXCEPTION 'Unclassified occupation failed period reconciliation';
  END IF;
  PERFORM public.platform_set_work_active('active',work_id,true);
  PERFORM public.soft_delete_gig(work_id,true);
  IF EXISTS(SELECT 1 FROM public.load_gig_earnings_summary(work_id)) THEN RAISE EXCEPTION 'Deleted work remained in financial summary'; END IF;
  PERFORM public.restore_gig(work_id);
  SELECT * INTO totals FROM public.load_gig_earnings_summary(work_id);
  IF totals.gross_earned IS DISTINCT FROM 300 OR totals.total_paid IS DISTINCT FROM 60 THEN
    RAISE EXCEPTION 'Restore resurrected an independently deleted payment';
  END IF;

  INSERT INTO public.work_expenses(user_id,gig_id,amount,category_key,expense_date)
    VALUES (actor,work_id,30,'supplies','2026-12-01') RETURNING id INTO expense_id;
  INSERT INTO public.work_mileage(user_id,gig_id,miles,purpose,trip_date)
    VALUES (actor,work_id,12,'Fictional trip','2026-12-01') RETURNING id INTO mileage_id;
  UPDATE public.work_expenses SET amount=35 WHERE id=expense_id;
  UPDATE public.work_mileage SET miles=15 WHERE id=mileage_id;
  IF NOT EXISTS(SELECT 1 FROM public.work_expenses WHERE id=expense_id AND amount=35 AND expense_date='2026-12-01')
     OR NOT EXISTS(SELECT 1 FROM public.work_mileage WHERE id=mileage_id AND miles=15 AND trip_date='2026-12-01') THEN
    RAISE EXCEPTION 'Entitled owner could not maintain expenses and mileage';
  END IF;
  PERFORM set_config('request.jwt.claim.sub',other_actor::text,true);
  IF EXISTS(SELECT 1 FROM public.work_expenses) OR EXISTS(SELECT 1 FROM public.work_mileage) THEN
    RAISE EXCEPTION 'Financial records leaked to another user';
  END IF;
  BEGIN
    INSERT INTO public.work_mileage(user_id,miles,purpose) VALUES(other_actor,1,'No entitlement');
    RAISE EXCEPTION 'Non-entitled user created mileage';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$test$;
RESET ROLE;
UPDATE public.entitlements SET status='expired' WHERE user_id='d72b6d84-85c0-49d9-bf62-e515b78b58b4';
SET LOCAL ROLE authenticated;
DO $test$
BEGIN
  PERFORM set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b4',true);
  IF EXISTS(SELECT 1 FROM public.work_expenses) OR EXISTS(SELECT 1 FROM public.work_mileage) THEN
    RAISE EXCEPTION 'Expired account retained access despite current entitlement policy';
  END IF;
END
$test$;
ROLLBACK;
