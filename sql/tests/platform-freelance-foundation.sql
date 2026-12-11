BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('ee140001-1111-1111-1111-111111111111','freelance-owner@example.invalid'),
 ('ee140002-1111-1111-1111-111111111111','freelance-other@example.invalid');
INSERT INTO public.entitlements(user_id,provider,status,product,current_period_end)
VALUES ('ee140001-1111-1111-1111-111111111111','admin','active','pro',now()+interval '1 day');
INSERT INTO platform.pilot_accounts(user_id) VALUES ('ee140001-1111-1111-1111-111111111111');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ee140001-1111-1111-1111-111111111111',true);
DO $$
DECLARE
  original jsonb;
  work uuid;
  acting uuid;
  report jsonb;
  invoice jsonb;
  receipt uuid;
  thread jsonb;
  thread_id uuid;
  revision uuid;
  same_day uuid;
BEGIN
  original := public.platform_start_freelance('new','Website rebuild',1000,'2026-12-10','Website implementation',
      'software_developer',NULL,'Fictional Studio','studio@example.invalid');
  work := (original->>'work_id')::uuid;
  IF original IS DISTINCT FROM public.platform_start_freelance('new','Website rebuild',1000,'2026-12-10','Website implementation',
      'software_developer',NULL,'Fictional Studio','studio@example.invalid') THEN RAISE EXCEPTION 'Engagement replay mismatch'; END IF;
  acting := (public.platform_create_work('acting','Background work','2027-01-03','background_actor',25)->>'work_id')::uuid;
  PERFORM public.platform_set_work_date('acting-date',acting,'2027-01-03','worked',8);
  receipt := (public.platform_record_payment('deposit',work,'2026-12-12',300)->>'payment_id')::uuid;
  IF receipt IS DISTINCT FROM (public.platform_record_payment('deposit',work,'2026-12-12',300)->>'payment_id')::uuid
  THEN RAISE EXCEPTION 'Duplicate deposit'; END IF;
  PERFORM public.platform_freelance_action('time',work,'log_time','2026-12-20',NULL,180,true,'Implementation');
  INSERT INTO public.work_expenses(user_id,gig_id,amount,category_key,expense_date)
    VALUES (auth.uid(),work,80,'supplies','2026-12-21');
  BEGIN
    PERFORM public.platform_set_work_date('early',work,'2026-12-20','worked',2);
    RAISE EXCEPTION 'Premature earnings recognition accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  report := public.platform_get_period_financials('2026-12-01','2027-01-01','month','software_developer');
  IF (report->>'gross_earned')::numeric IS DISTINCT FROM 0 OR (report->>'gross_received')::numeric IS DISTINCT FROM 300
  THEN RAISE EXCEPTION 'Deposit improperly recognized: %',report; END IF;
  PERFORM public.platform_freelance_action('finish',work,'complete','2027-01-05');
  PERFORM public.platform_freelance_action('draft',work,'draft_invoice','2027-01-05','2027-01-19',NULL,NULL,NULL,'Developer Studio');
  invoice := public.platform_list_freelance(work)->0->'invoice';
  IF invoice->>'status'<>'draft' OR (invoice->>'balance')::numeric IS DISTINCT FROM 700
  THEN RAISE EXCEPTION 'Invoice draft failed to apply deposit: %',invoice; END IF;
  PERFORM public.platform_freelance_action('issue',work,'issue_invoice');
  invoice := public.platform_list_freelance(work)->0->'invoice';
  IF invoice->>'status' IS DISTINCT FROM 'partially_paid' THEN RAISE EXCEPTION 'Deposit status incorrect'; END IF;
  PERFORM public.platform_record_payment('settlement',work,'2027-01-12',700);
  report := public.platform_list_freelance(work)->0;
  invoice := report->'invoice';
  IF invoice->>'status' IS DISTINCT FROM 'paid' OR (invoice->>'balance')::numeric IS DISTINCT FROM 0
    OR (report->>'gross_earned')::numeric IS DISTINCT FROM 1000 OR (report->>'total_paid')::numeric IS DISTINCT FROM 1000
    OR (report->>'estimated_profit')::numeric IS DISTINCT FROM 920 OR jsonb_array_length(report->'time_entries')<>1
    OR (SELECT count(*) FROM public.gig_payments WHERE gig_id=work)<>2
  THEN RAISE EXCEPTION 'Settlement or profit mismatch: %',report; END IF;
  report := public.platform_get_period_financials('2027-01-01','2027-02-01','month');
  IF (report->>'gross_earned')::numeric IS DISTINCT FROM 1200 OR (report->>'gross_received')::numeric IS DISTINCT FROM 700
  THEN RAISE EXCEPTION 'Combined financials mismatch: %',report; END IF;
  PERFORM public.platform_record_payment('refund',work,'2027-01-13',-50);
  IF (public.platform_list_freelance(work)->0->'invoice'->>'balance')::numeric IS DISTINCT FROM 50
  THEN RAISE EXCEPTION 'Signed refund did not reopen invoice balance'; END IF;
  thread := public.platform_assistant_append_project_time(NULL,NULL,'Log time','What date?',jsonb_build_object('work_id',work,'minutes',60));
  thread_id := (thread->>'id')::uuid;
  thread := public.platform_assistant_append_project_time(thread_id,(thread->'turns'->0->>'id')::bigint,
    'Yesterday, nonbillable','Review the time entry','{"date":"2027-01-05","billable":false}');
  revision := (thread->'projectTimeDraft'->>'revision')::uuid;
  IF (public.platform_list_freelance(work)->0->'time_entries') IS NULL OR
    jsonb_array_length(public.platform_list_freelance(work)->0->'time_entries')<>1
  THEN RAISE EXCEPTION 'Draft time written without approval'; END IF;
  thread := public.platform_assistant_confirm_project_time(thread_id,revision);
  IF public.platform_assistant_confirm_project_time(thread_id,revision) IS DISTINCT FROM thread
    OR jsonb_array_length(public.platform_list_freelance(work)->0->'time_entries')<>2
  THEN RAISE EXCEPTION 'Time confirmation duplicated'; END IF;
  same_day := (public.platform_start_freelance('same-day','Same-day engagement',100,'2027-02-02','Small fix',
    'software_developer',(original->>'client_id')::uuid)->>'work_id')::uuid;
  PERFORM public.platform_freelance_action('same-day-completion',same_day,'complete','2027-02-02');
  IF (public.platform_list_freelance(same_day)->0->>'gross_earned')::numeric IS DISTINCT FROM 100
  THEN RAISE EXCEPTION 'Same-day completion did not recognize the fee'; END IF;
  BEGIN
    UPDATE public.gig_dates SET deleted_at=now() WHERE gig_id=same_day;
    RAISE EXCEPTION 'Independent completion deletion accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  PERFORM public.soft_delete_gig(same_day,true);
  PERFORM public.restore_gig(same_day);
  PERFORM set_config('request.jwt.claim.sub','ee140002-1111-1111-1111-111111111111',true);
  IF public.platform_list_freelance(work)<>'[]'::jsonb THEN RAISE EXCEPTION 'Foreign engagement disclosed'; END IF;
  BEGIN
    PERFORM public.platform_freelance_action('foreign',work,'issue_invoice');
    RAISE EXCEPTION 'Foreign engagement accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
ROLLBACK;
