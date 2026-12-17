BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('ee160001-1111-1111-1111-111111111111','billing-owner@example.invalid'),
 ('ee160002-1111-1111-1111-111111111111','billing-other@example.invalid');
INSERT INTO public.entitlements(user_id,provider,status,product,current_period_end)
VALUES ('ee160001-1111-1111-1111-111111111111','admin','active','pro',now()+interval '1 day');
INSERT INTO platform.pilot_accounts(user_id) VALUES ('ee160001-1111-1111-1111-111111111111');
INSERT INTO platform.pilot_accounts(user_id) VALUES ('ee160002-1111-1111-1111-111111111111');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ee160001-1111-1111-1111-111111111111',true);
DO $$
DECLARE c uuid; w uuid; a jsonb; b jsonb; s timestamptz; t uuid; other uuid;
BEGIN
 c:=(public.platform_create_client('c','Studio')->>'client_id')::uuid;
 a:=public.platform_capture_time('a','save','2026-12-01',120,true,'Consultation',p_rate=>150,p_client=>c,p_role=>'graphic_designer');
 w:=(a->>'work_id')::uuid; t:=(a->>'entry')::uuid;
 IF w IS NULL OR a IS DISTINCT FROM public.platform_capture_time('a','save','2026-12-01',120,true,'Consultation',p_rate=>150,p_client=>c,p_role=>'graphic_designer')
 THEN RAISE EXCEPTION 'retry'; END IF;
 PERFORM public.platform_capture_time('b','save','2026-12-01',30,false,'Admin',p_work=>w);
 b:=public.platform_list_freelance(w)->0;
 IF (b->>'gross_earned')::numeric IS DISTINCT FROM 300 OR jsonb_array_length(b->'time_entries')<>2 THEN RAISE EXCEPTION 'earnings %',b; END IF;
 IF NOT EXISTS(SELECT FROM public.gigs WHERE id=w AND title='Consultation' AND pay_hourly_rate=150 AND primary_role_key='graphic_designer')
 OR NOT (public.platform_list_outstanding_work() @> jsonb_build_array(jsonb_build_object('work_id',w,'remaining',300)))
 OR (public.platform_client_history(c)->'work'->0->>'earned')::numeric IS DISTINCT FROM 300
 THEN RAISE EXCEPTION 'shared records %',public.platform_list_outstanding_work(); END IF;
 IF NOT EXISTS(SELECT FROM public.gig_dates WHERE gig_id=w AND hours_total=2 AND status_for_day='worked')
 OR jsonb_array_length(public.platform_list_work_dates('2026-12-01','2026-12-02'))<>1
 THEN RAISE EXCEPTION 'calendar'; END IF;
 PERFORM public.platform_manage_billing('draft',w,'draft',NULL,'hourly','2026-12-02','2026-12-31','Consultant',p_time_ids=>ARRAY[t]);
 IF (public.platform_project_billing(w)->'invoices'->0->>'amount')::numeric IS DISTINCT FROM 300 THEN RAISE EXCEPTION 'invoice'; END IF;
 PERFORM public.platform_record_payment('payment',w,'2026-12-03',75);
 b:=public.platform_get_period_financials('2026-12-01','2027-01-01','month','graphic_designer');
 IF (b->>'gross_earned')::numeric IS DISTINCT FROM 300 OR (b->>'gross_received')::numeric IS DISTINCT FROM 75 THEN RAISE EXCEPTION 'period'; END IF;
 PERFORM public.platform_capture_time('start','start','2026-12-04',NULL,false,'Admin');
 s:=(public.platform_personal_time()->'timer'->>'started_at')::timestamptz;
 a:=public.platform_capture_time('stop','stop',p_started=>s);
 other:=(a->>'work_id')::uuid;
 IF (public.platform_list_freelance(other)->0->>'gross_earned')::numeric IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'unrated'; END IF;
 UPDATE public.gigs SET title='Updated',gig_company_id=c,pay_hourly_rate=80 WHERE id=other;
 PERFORM public.platform_capture_time('later','save','2026-12-04',60,true,'Review',p_work=>other);
 IF (public.platform_list_freelance(other)->0->>'gross_earned')::numeric IS DISTINCT FROM 80 THEN RAISE EXCEPTION 'later'; END IF;
 a:=public.platform_create_work('old','Existing hourly','2026-12-05',NULL,60);
 other:=(a->>'work_id')::uuid;
 IF NOT public.platform_time_choices() @> jsonb_build_array(jsonb_build_object('id',other)) THEN RAISE EXCEPTION 'choice'; END IF;
 PERFORM public.platform_capture_time('attach','save','2026-12-05',45,true,'First',p_work=>other);
 PERFORM public.platform_complete_time_terms('terms',other,NULL,NULL,'Agency');
 IF (public.platform_list_freelance(other)->0->>'gross_earned')::numeric IS DISTINCT FROM 45
 OR public.platform_list_freelance(other)->0->>'client' IS DISTINCT FROM 'Agency' THEN RAISE EXCEPTION 'existing'; END IF;
 BEGIN
   UPDATE public.gigs SET pay_hourly_rate=99 WHERE id=w;
   RAISE EXCEPTION 'rate mutated';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 PERFORM public.platform_capture_time('run','start','2026-12-06',NULL,true,'Timed',p_rate=>120,p_client=>c);
 s:=(public.platform_personal_time()->'timer'->>'started_at')::timestamptz;
 a:=public.platform_capture_time('end','stop',p_started=>s);
 IF (public.platform_list_freelance((a->>'work_id')::uuid)->0->>'gross_earned')::numeric IS DISTINCT FROM 2
 OR a IS DISTINCT FROM public.platform_capture_time('end','stop',p_started=>s)
 THEN RAISE EXCEPTION 'timer rate and retry'; END IF;
 PERFORM public.platform_capture_time('unused','start','2026-12-04',NULL,false,'Cancelled');
 s:=(public.platform_personal_time()->'timer'->>'started_at')::timestamptz;
 PERFORM public.platform_capture_time('cancel','cancel',p_started=>s);
 IF EXISTS(SELECT FROM public.gigs WHERE title='Cancelled') THEN RAISE EXCEPTION 'cancelled gig'; END IF;
 other:=(public.platform_create_work('existing','Legacy','2026-12-06',NULL,50)->>'work_id')::uuid;
 PERFORM public.platform_set_work_date('date',other,'2026-12-06','worked',4);
 BEGIN
   PERFORM public.platform_capture_time('overwrite','save','2026-12-06',60,true,'Other',p_work=>other);
   RAISE EXCEPTION 'legacy overwritten';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 IF NOT EXISTS(SELECT FROM public.gig_dates WHERE gig_id=other AND hours_total=4) THEN RAISE EXCEPTION 'lost time'; END IF;
 PERFORM set_config('request.jwt.claim.sub','ee160002-1111-1111-1111-111111111111',true);
 BEGIN
   PERFORM public.platform_capture_time('denied','save','2026-12-04',60,true,'Other',p_work=>other);
   RAISE EXCEPTION 'owner';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
