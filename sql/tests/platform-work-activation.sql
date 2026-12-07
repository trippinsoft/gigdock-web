BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b4','platform-check-a@example.invalid'),
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b5','platform-check-b@example.invalid');
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
  record_id uuid;
  snapshot jsonb;
  totals record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b4',true);
  record_id := (public.platform_create_work('new','Archive regression','2026-12-01',NULL,25)->>'work_id')::uuid;
  PERFORM public.platform_set_work_date('hours',record_id,'2026-12-01','worked',8);
  PERFORM public.platform_record_payment('receipt',record_id,'2026-12-02',75);
  snapshot := public.platform_set_work_active('archive',record_id,false);
  IF snapshot->>'active' <> 'false' THEN RAISE EXCEPTION 'Archive failed'; END IF;
  SELECT * INTO totals FROM public.load_gig_earnings_summary(record_id);
  IF totals.gross_earned IS DISTINCT FROM 200 OR totals.remaining IS DISTINCT FROM 125 THEN
    RAISE EXCEPTION 'Archive changed historical financials';
  END IF;
  PERFORM public.platform_set_work_active('reactivate',record_id,true);
  IF public.platform_set_work_active('archive',record_id,false) IS DISTINCT FROM snapshot
     OR NOT EXISTS (SELECT 1 FROM public.gigs WHERE id=record_id AND active) THEN
    RAISE EXCEPTION 'Archive replay undid reactivation';
  END IF;
  PERFORM set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b5',true);
  BEGIN
    PERFORM public.platform_set_work_active('other',record_id,false);
    RAISE EXCEPTION 'Cross-user archive accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$test$;
ROLLBACK;
