BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b4','platform-check-a@example.invalid'),
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b5','platform-check-b@example.invalid');
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
  work_id uuid;
  date_id uuid;
  payment_id uuid;
  totals record;
  response jsonb;
  fields jsonb;
BEGIN
  PERFORM set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b4',true);
  response := public.platform_create_work('create','Original','2026-12-01',NULL,25);
  work_id := (response->>'work_id')::uuid;
  date_id := (response->>'work_date_id')::uuid;
  PERFORM public.platform_set_work_date('hours',work_id,'2026-12-01','worked',8);
  fields := jsonb_build_object('title','Updated','is_unpaid',false,'pay_type','hourly','pay_hourly_rate',30);
  PERFORM public.platform_update_work('edit',work_id,fields);
  IF NOT EXISTS (SELECT 1 FROM public.gigs WHERE id=work_id AND title='Updated') THEN
    RAISE EXCEPTION 'Work edit missing';
  END IF;

  payment_id := (public.platform_record_payment('payment',work_id,'2026-12-02',75)->>'payment_id')::uuid;
  UPDATE public.gig_payments SET hours_paid=2 WHERE id=payment_id;
  fields := jsonb_build_object('gig_id',work_id,'pay_date','2026-12-02','gross_pay',100);
  PERFORM public.platform_update_payment('payment-edit',payment_id,fields);
  IF NOT EXISTS (SELECT 1 FROM public.gig_payments WHERE id=payment_id AND hours_paid=2) THEN
    RAISE EXCEPTION 'Payment edit erased hours';
  END IF;
  BEGIN
    PERFORM public.platform_update_payment('payment-edit',payment_id,fields || '{"gross_pay":150}'::jsonb);
    RAISE EXCEPTION 'Changed payment replay accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  SELECT * INTO totals FROM public.load_gig_earnings_summary(work_id);
  IF totals.gross_earned IS DISTINCT FROM 240 OR totals.remaining IS DISTINCT FROM 140 THEN
    RAISE EXCEPTION 'Edited totals failed: %', totals;
  END IF;

  response := public.platform_remove_work_date('remove',work_id,date_id);
  IF response IS DISTINCT FROM public.platform_remove_work_date('remove',work_id,date_id) THEN
    RAISE EXCEPTION 'Date removal replay differs';
  END IF;
  SELECT * INTO totals FROM public.load_gig_earnings_summary(work_id);
  IF totals.gross_earned IS DISTINCT FROM 0 OR totals.total_paid IS DISTINCT FROM 100 THEN
    RAISE EXCEPTION 'Date removal failed to reconcile: %', totals;
  END IF;
  PERFORM set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b5',true);
  BEGIN
    PERFORM public.platform_update_payment('other-payment',payment_id,fields);
    RAISE EXCEPTION 'Cross-user payment edit accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.platform_update_work('other-work',work_id,'{"title":"Other","is_unpaid":false}');
    RAISE EXCEPTION 'Cross-user work edit accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.platform_remove_work_date('other-date',work_id,date_id);
    RAISE EXCEPTION 'Cross-user date removal accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$test$;
ROLLBACK;
