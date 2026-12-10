BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('ee110001-1111-1111-1111-111111111111','commercial@example.invalid'),
 ('ee110002-1111-1111-1111-111111111111','commercial-other@example.invalid');
INSERT INTO public.entitlements(user_id,provider,status,product,current_period_end,cancel_at_period_end)
VALUES ('ee110001-1111-1111-1111-111111111111','stripe','active','pro',now()+interval '1 day',true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ee110001-1111-1111-1111-111111111111',true);
DO $$
DECLARE
  actor uuid := auth.uid();
  bg uuid;
  voice uuid;
  design uuid;
  legacy uuid;
  work_date uuid;
  receipt uuid;
  summary jsonb;
  role text;
  expected numeric;
BEGIN
  IF NOT public.can_use_expenses_mileage() THEN RAISE EXCEPTION 'Cancel-pending Pro lost access'; END IF;
  bg := (public.platform_create_work('bg','Background','2026-12-01')->>'work_id')::uuid;
  voice := (public.platform_create_work('vo','Voiceover','2026-12-02')->>'work_id')::uuid;
  design := (public.platform_create_work('gd','Graphic design','2026-12-03',NULL,50)->>'work_id')::uuid;
  legacy := (public.platform_create_work('old','Older unclassified','2026-12-04',NULL,10)->>'work_id')::uuid;
  PERFORM public.platform_update_work('bg-edit',bg,'{"title":"Background","primary_role_key":"background_actor","pay_type":"guaranteedMin","pay_minimum_amount":150,"pay_minimum_hours":8,"ot_multiplier":1.5,"is_unpaid":false}');
  PERFORM public.platform_update_work('voice-edit',voice,'{"title":"Voiceover","primary_role_key":"voice_actor","pay_type":"flatRate","pay_flat_rate":300,"is_unpaid":false}');
  PERFORM public.platform_update_work('design-edit',design,'{"title":"Graphic design","primary_role_key":"graphic_designer","pay_type":"hourly","pay_hourly_rate":50,"is_unpaid":false}');
  PERFORM public.platform_update_work('design-old-client',design,'{"title":"Graphic design","pay_type":"hourly","pay_hourly_rate":50,"is_unpaid":false}');
  PERFORM public.platform_set_work_date('bg-date',bg,'2026-12-01','worked',10);
  SELECT id INTO work_date FROM public.gig_dates WHERE gig_id=bg;
  INSERT INTO public.gig_bumps(user_id,gig_id,gig_date_id,bump_type,amount) VALUES (actor,bg,work_date,'car',25);
  PERFORM public.platform_set_work_date('vo-date',voice,'2026-12-02','worked',2);
  PERFORM public.platform_set_work_date('gd-date',design,'2026-12-03','worked',4);
  PERFORM public.platform_set_work_date('old-date',legacy,'2026-12-04','worked',4);
  PERFORM public.platform_record_payment('bg-paid',bg,'2026-12-10',100);
  PERFORM public.platform_record_payment('voice-paid',voice,'2026-12-10',300);
  PERFORM public.platform_record_payment('design-paid',design,'2027-01-02',50);

  INSERT INTO public.documents(user_id,gig_id,document_type,display_name,storage_path,original_file_name,mime_type,file_size)
    VALUES (actor,design,'receipt','Design receipt',actor::text||'/fictional.pdf','fictional.pdf','application/pdf',25) RETURNING id INTO receipt;
  INSERT INTO public.work_expenses(user_id,gig_id,receipt_document_id,amount,category_key,expense_date)
    VALUES (actor,design,receipt,25,'supplies','2026-12-03');
  INSERT INTO public.work_mileage(user_id,gig_id,miles,purpose,trip_date)
    VALUES (actor,bg,13,'Travel to set','2026-12-01');

  FOREACH role IN ARRAY ARRAY[NULL,'background_actor','voice_actor','graphic_designer','']::text[] LOOP
    expected := CASE WHEN role IS NULL THEN 771.25 WHEN role='background_actor' THEN 231.25
      WHEN role='voice_actor' THEN 300 WHEN role='graphic_designer' THEN 200 ELSE 40 END;
    summary := public.platform_get_period_financials('2026-12-01','2027-01-01','month',role);
    IF (summary->>'gross_earned')::numeric IS DISTINCT FROM expected THEN
      RAISE EXCEPTION 'Role % expected %, got %',role,expected,summary;
    END IF;
  END LOOP;
  summary := public.platform_get_period_financials('2026-12-01','2027-01-01','month','graphic_designer');
  IF (summary->>'gross_received')::numeric IS DISTINCT FROM 0
    OR (summary->>'gross_received_for_work_period')::numeric IS DISTINCT FROM 50 THEN
    RAISE EXCEPTION 'Platform cash and cohort receipts disagree: %',summary;
  END IF;
  summary := public.load_insights_overview('2026-12-01','2027-01-01','month','graphic_designer');
  IF (summary->>'received')::numeric IS DISTINCT FROM 0 OR (summary->>'paid')::numeric IS DISTINCT FROM 50
    THEN RAISE EXCEPTION 'Cash date and work cohort did not reconcile: %',summary; END IF;
  IF jsonb_array_length(public.platform_list_work_dates('2026-12-01','2027-01-01')) <> 4
    OR NOT (public.platform_list_work_dates('2026-12-01','2027-01-01') @> '[{"primary_role_key":"graphic_designer"}]')
    OR NOT (public.platform_list_outstanding_work() @> '[{"primary_role_key":"background_actor","remaining":131.25},{"primary_role_key":"graphic_designer","remaining":150},{"primary_role_key":null,"remaining":40}]')
    THEN RAISE EXCEPTION 'Calendar or outstanding roles disagree'; END IF;
  PERFORM set_config('request.jwt.claim.sub','ee110002-1111-1111-1111-111111111111',true);
  IF EXISTS (SELECT 1 FROM public.documents WHERE id=receipt) OR EXISTS (SELECT 1 FROM public.work_expenses WHERE gig_id=design)
    OR public.platform_list_outstanding_work() <> '[]'::jsonb THEN RAISE EXCEPTION 'Cross-account commercial data visible'; END IF;
END
$$;
ROLLBACK;
