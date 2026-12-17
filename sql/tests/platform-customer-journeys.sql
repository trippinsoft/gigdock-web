BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('ee160001-1111-1111-1111-111111111111','billing-owner@example.invalid'),
 ('ee160002-1111-1111-1111-111111111111','billing-other@example.invalid');
INSERT INTO public.entitlements(user_id,provider,status,product,current_period_end)
VALUES ('ee160001-1111-1111-1111-111111111111','admin','active','pro',now()+interval '1 day');
INSERT INTO platform.pilot_accounts(user_id) VALUES ('ee160001-1111-1111-1111-111111111111');
INSERT INTO platform.pilot_accounts(user_id) VALUES ('ee160002-1111-1111-1111-111111111111');
INSERT INTO public.opportunities(id,title,active,status) VALUES
 ('ee120003-1111-1111-1111-111111111111','Fictional casting notice',true,'active');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ee160001-1111-1111-1111-111111111111',true);
DO $$
DECLARE c uuid; w uuid; a jsonb; b jsonb; t uuid;
 actor uuid:=auth.uid(); casting uuid:='ee120003-1111-1111-1111-111111111111';
 bg uuid; legacy uuid; work_date uuid; inv uuid; fresh boolean; row_check record;
 dates jsonb:='[{"date":"2026-12-01","status":"booked"}]';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.opportunities WHERE id=casting) THEN RAISE EXCEPTION 'Published casting missing'; END IF;
  INSERT INTO public.saved_opportunities(user_id,opportunity_id) VALUES (actor,casting);
  INSERT INTO public.applied_opportunities(user_id,opportunity_id) VALUES (actor,casting);

 SELECT gig_id,created INTO STRICT bg,fresh FROM public.add_opportunity_to_my_gigs(casting,dates,'guaranteedMin',150,8);
 IF fresh IS NOT TRUE OR NOT EXISTS(SELECT FROM public.gig_dates WHERE gig_id=bg AND status_for_day='booked')
 OR NOT EXISTS(SELECT FROM public.add_opportunity_to_my_gigs(casting,dates,'guaranteedMin',150,8) WHERE gig_id=bg AND created=false)
 THEN RAISE EXCEPTION 'Booking or duplicate conversion'; END IF;
  legacy := (public.platform_create_work('old','Older unclassified','2026-12-04',NULL,10)->>'work_id')::uuid;
  PERFORM public.platform_update_work('bg-edit',bg,'{"title":"Background","primary_role_key":"background_actor","pay_type":"guaranteedMin","pay_minimum_amount":150,"pay_minimum_hours":8,"ot_multiplier":1.5,"is_unpaid":false}');
  PERFORM public.platform_set_work_date('bg-date',bg,'2026-12-01','worked',10);
  SELECT id INTO work_date FROM public.gig_dates WHERE gig_id=bg;
  INSERT INTO public.gig_bumps(user_id,gig_id,gig_date_id,bump_type,amount) VALUES (actor,bg,work_date,'car',25);
  PERFORM public.platform_set_work_date('old-date',legacy,'2026-12-04','worked',4);
  PERFORM public.platform_record_payment('bg-paid',bg,'2026-12-10',100);

 INSERT INTO public.documents(user_id,gig_id,gig_day_id,document_type,display_name,storage_path,original_file_name,mime_type,file_size)
 VALUES(actor,bg,work_date,'voucher','Set voucher',actor::text||'/voucher.pdf','voucher.pdf','application/pdf',25);
 IF NOT EXISTS(SELECT FROM public.documents WHERE gig_day_id=work_date AND gig_id=bg)
 OR NOT (public.platform_list_outstanding_work() @> jsonb_build_array(jsonb_build_object('work_id',bg,'remaining',131.25)))
 THEN RAISE EXCEPTION 'Voucher or payroll'; END IF;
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

 INSERT INTO public.work_expenses(user_id,gig_id,amount,category_key,expense_date)
 VALUES(actor,w,25,'supplies','2026-12-02');
 inv:=(public.platform_manage_billing('draft',w,'draft',NULL,'hourly','2026-12-02','2026-12-31','Consultant',p_time_ids=>ARRAY[t])->>'invoice_id')::uuid;
 PERFORM public.platform_manage_billing('issue',w,'issue',inv);
 a:=public.platform_manage_billing('partial',w,'receipt',inv,p_date=>'2026-12-03',p_amount=>75);
 IF a IS DISTINCT FROM public.platform_manage_billing('partial',w,'receipt',inv,p_date=>'2026-12-03',p_amount=>75)
 OR NOT (public.platform_project_billing(w)->'invoices' @> '[{"balance":225,"status":"partially_paid"}]')
 THEN RAISE EXCEPTION 'Partial payment'; END IF;
 PERFORM public.platform_manage_billing('final',w,'receipt',inv,p_date=>'2027-01-03',p_amount=>225);
 IF NOT (public.platform_project_billing(w)->'invoices' @> '[{"balance":0,"status":"paid"}]')
 OR (public.platform_list_freelance(w)->0->>'estimated_profit')::numeric IS DISTINCT FROM 275
 THEN RAISE EXCEPTION 'Settlement or profit'; END IF;
 IF jsonb_array_length(public.platform_list_work_dates('2026-12-01','2026-12-05')) IS DISTINCT FROM 3
 OR (public.platform_get_period_financials('2027-01-01','2027-02-01','month',NULL)->>'gross_received')::numeric IS DISTINCT FROM 225
 THEN RAISE EXCEPTION 'Calendar or January cash'; END IF;
 FOR row_check IN SELECT * FROM (VALUES
 (NULL::text,571.25,175,400),('background_actor',231.25,100,100),
 ('graphic_designer',300,75,300),('',40,0,0)) v(k,earned,cash,cohort) LOOP
 b:=public.platform_get_period_financials('2026-12-01','2027-01-01','month',row_check.k);
 a:=public.load_insights_overview('2026-12-01','2027-01-01','month',row_check.k);
 IF (b->>'gross_earned')::numeric IS DISTINCT FROM row_check.earned
 OR (b->>'gross_received')::numeric IS DISTINCT FROM row_check.cash
 OR (b->>'gross_received_for_work_period')::numeric IS DISTINCT FROM row_check.cohort
 OR (a->>'received')::numeric IS DISTINCT FROM row_check.cash
 OR (b->>'outstanding')::numeric IS DISTINCT FROM row_check.earned-row_check.cohort
 OR (a->>'paid')::numeric IS DISTINCT FROM row_check.cohort
 THEN RAISE EXCEPTION 'Reconciliation % % %',row_check,b,a; END IF;
 END LOOP;
 PERFORM set_config('request.jwt.claim.sub','ee160002-1111-1111-1111-111111111111',true);
 IF EXISTS(SELECT FROM public.documents WHERE gig_id=bg) OR EXISTS(SELECT FROM public.gigs WHERE id IN (bg,w,legacy))
 THEN RAISE EXCEPTION 'Foreign records exposed'; END IF;
END $$;
ROLLBACK;
