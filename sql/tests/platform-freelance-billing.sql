BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('ee160001-1111-1111-1111-111111111111','billing-owner@example.invalid'),
 ('ee160002-1111-1111-1111-111111111111','billing-other@example.invalid');
INSERT INTO public.entitlements(user_id,provider,status,product,current_period_end)
VALUES ('ee160001-1111-1111-1111-111111111111','admin','active','pro',now()+interval '1 day');
INSERT INTO platform.pilot_accounts(user_id) VALUES ('ee160001-1111-1111-1111-111111111111');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ee160001-1111-1111-1111-111111111111',true);
DO $$
DECLARE
 dev uuid; designer uuid; consultant uuid; actor_work uuid;
 dev_time1 uuid; dev_time2 uuid; consultant_time uuid; nonbillable uuid; expense uuid;
 dev_invoice1 uuid; dev_invoice2 uuid; milestone1 uuid; milestone2 uuid; deposit_invoice uuid; consult_invoice uuid;
 deposit uuid; draft jsonb; cash jsonb; data jsonb; contact uuid;
 scoped_token text;
 mcp_project uuid;
 mcp_time uuid;
 mcp_invoice uuid;
 wrong_token text;
 thread jsonb;
 revision uuid;
 token text := repeat('a',64);
BEGIN
 dev := (public.platform_start_hourly_freelance('dev','Ongoing development',120,'2027-03-01','Development','software_developer',NULL,'Development client')->>'work_id')::uuid;
 designer := (public.platform_start_freelance('design','Design project',1000,'2027-03-01','Design','graphic_designer',NULL,'Design client')->>'work_id')::uuid;
 consultant := (public.platform_start_hourly_freelance('consult','Advisory',150,'2027-03-01','Advisory','independent_consultant',NULL,'Advisory client')->>'work_id')::uuid;
 actor_work := (public.platform_create_work('acting','Background work','2027-03-02','background_actor',25)->>'work_id')::uuid;
 PERFORM public.platform_set_work_date('acting-day',actor_work,'2027-03-02','worked',8);

 dev_time1 := (public.platform_freelance_action('dev-t1',dev,'log_time','2027-03-03',NULL,120,true)->>'time_id')::uuid;
 PERFORM public.platform_freelance_action('dev-correct',dev,'log_time','2027-03-04',NULL,150,true,NULL,NULL,dev_time1);
 IF EXISTS(SELECT 1 FROM public.gig_dates WHERE gig_id=dev AND date='2027-03-03' AND status_for_day='worked')
 THEN RAISE EXCEPTION 'Moved hours left an extra worked day'; END IF;
 dev_time2 := (public.platform_freelance_action('dev-t2',dev,'log_time','2027-03-20',NULL,60,true)->>'time_id')::uuid;
 draft := public.platform_manage_billing('dev-1',dev,'draft',NULL,'hourly','2027-03-10','2027-03-24','Developer',NULL,NULL,ARRAY[dev_time1]);
 dev_invoice1 := (draft->>'invoice_id')::uuid;
 IF draft IS DISTINCT FROM public.platform_manage_billing('dev-1',dev,'draft',NULL,'hourly','2027-03-10','2027-03-24','Developer',NULL,NULL,ARRAY[dev_time1])
 THEN RAISE EXCEPTION 'Same draft request created another invoice'; END IF;
 BEGIN
   PERFORM public.platform_manage_billing('dev-duplicate',dev,'draft',NULL,'hourly','2027-03-10','2027-03-24','Developer',NULL,NULL,ARRAY[dev_time1]);
   RAISE EXCEPTION 'Same time billed twice';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 PERFORM public.platform_manage_billing('dev-issue1',dev,'issue',dev_invoice1);
 BEGIN
   PERFORM public.platform_freelance_action('dev-after',dev,'log_time','2027-03-04',NULL,30,true,NULL,NULL,dev_time1);
   RAISE EXCEPTION 'Issued time modified';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 dev_invoice2 := (public.platform_manage_billing('dev-2',dev,'draft',NULL,'hourly','2027-03-25','2027-04-10','Developer',NULL,NULL,ARRAY[dev_time2])->>'invoice_id')::uuid;
 PERFORM public.platform_manage_billing('dev-void',dev,'void_draft',dev_invoice2);
 PERFORM public.platform_freelance_action('dev-correct2',dev,'log_time','2027-03-20',NULL,90,true,NULL,NULL,dev_time2);
 dev_invoice2 := (public.platform_manage_billing('dev-2-final',dev,'draft',NULL,'hourly','2027-03-25','2027-04-10','Developer',NULL,NULL,ARRAY[dev_time2])->>'invoice_id')::uuid;
 PERFORM public.platform_manage_billing('dev-issue2',dev,'issue',dev_invoice2);
 PERFORM public.platform_manage_billing('dev-credit',dev,'credit',dev_invoice2,p_description=>'Goodwill adjustment',p_amount=>20);
 data := public.platform_project_billing(dev);
 IF (data->>'unbilled_minutes')::integer<>0 OR NOT (data->'invoices' @> '[{"amount":300,"status":"issued"},{"amount":160,"status":"issued"}]')
 THEN RAISE EXCEPTION 'Ongoing project invoices do not reconcile: %',data; END IF;

 deposit := (public.platform_record_payment('deposit-cash',designer,'2027-03-03',300)->>'payment_id')::uuid;
 deposit_invoice := (public.platform_manage_billing('deposit-draft',designer,'draft',NULL,'deposit','2027-03-02','2027-03-05','Designer','Deposit',300)->>'invoice_id')::uuid;
 PERFORM public.platform_manage_billing('deposit-issue',designer,'issue',deposit_invoice);
 PERFORM public.platform_manage_billing('deposit-allocate',designer,'allocate',deposit_invoice,p_amount=>300,p_payment_id=>deposit);
 milestone1 := (public.platform_manage_billing('milestone1',designer,'draft',NULL,'milestone','2027-03-18','2027-03-24','Designer','Concept',400)->>'invoice_id')::uuid;
 milestone2 := (public.platform_manage_billing('milestone2',designer,'draft',NULL,'milestone','2027-03-26','2027-04-10','Designer','Handoff',300)->>'invoice_id')::uuid;
 PERFORM public.platform_manage_billing('milestone-issue1',designer,'issue',milestone1);
 PERFORM public.platform_manage_billing('milestone-issue2',designer,'issue',milestone2);
 BEGIN
  PERFORM public.platform_manage_billing('overallocate',designer,'allocate',milestone1,p_amount=>1,p_payment_id=>deposit);
  RAISE EXCEPTION 'Deposit reused';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 IF (SELECT count(*) FROM public.gig_payments WHERE gig_id=designer)<>1 THEN RAISE EXCEPTION 'Allocation duplicated cash'; END IF;
 PERFORM public.platform_freelance_action('design-complete',designer,'complete','2027-03-27');

 consultant_time := (public.platform_freelance_action('consult-t1',consultant,'log_time','2027-03-06',NULL,120,true)->>'time_id')::uuid;
 nonbillable := (public.platform_freelance_action('consult-t2',consultant,'log_time','2027-03-06',NULL,60,false)->>'time_id')::uuid;
 PERFORM public.platform_freelance_timer('start',consultant,'start','2027-03-06',false);
 PERFORM public.platform_freelance_timer('stop',consultant,'stop');
 INSERT INTO public.work_expenses(user_id,gig_id,amount,category_key,expense_date)
 VALUES(auth.uid(),consultant,50,'supplies','2027-03-06') RETURNING id INTO expense;
 BEGIN
   PERFORM public.platform_manage_billing('nonbillable',consultant,'draft',NULL,'hourly','2027-03-07','2027-03-21','Consultant',NULL,NULL,ARRAY[nonbillable]);
   RAISE EXCEPTION 'Nonbillable time accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 data := public.platform_project_billing(consultant);
 contact := (public.platform_save_client_billing('contact',(data->>'client_id')::uuid,'Billing contact','billing@example.invalid')->>'contact_id')::uuid;
 consult_invoice := (public.platform_manage_billing('consult-draft',consultant,'draft',NULL,'hourly','2027-03-07','2027-03-21','Consultant',NULL,NULL,
   ARRAY[consultant_time],ARRAY[expense],NULL,contact)->>'invoice_id')::uuid;
 PERFORM public.platform_manage_billing('consult-issue',consultant,'issue',consult_invoice);
 cash := public.platform_manage_billing('consult-pay1',consultant,'receipt',consult_invoice,p_date=>'2027-03-10',p_amount=>100);
 IF cash IS DISTINCT FROM public.platform_manage_billing('consult-pay1',consultant,'receipt',consult_invoice,p_date=>'2027-03-10',p_amount=>100)
 OR NOT (public.platform_project_billing(consultant)->'invoices' @> '[{"amount":350,"balance":250,"status":"partially_paid"}]')
 THEN RAISE EXCEPTION 'Partial receipt did not reconcile'; END IF;
 PERFORM public.platform_manage_billing('consult-pay2',consultant,'receipt',consult_invoice,p_date=>'2027-03-20',p_amount=>250);
 IF NOT (public.platform_project_billing(consultant)->'invoices' @> '[{"balance":0,"status":"paid","recipient":"Billing contact"}]')
 THEN RAISE EXCEPTION 'Settlement did not reconcile'; END IF;
 PERFORM public.platform_manage_billing('consult-refund',consultant,'receipt',consult_invoice,p_date=>'2027-03-22',p_amount=>-25);
 IF NOT (public.platform_project_billing(consultant)->'invoices' @> '[{"balance":25}]')
 OR (SELECT count(*) FROM public.gig_payments WHERE gig_id=consultant)<>3 THEN RAISE EXCEPTION 'Refund reconciliation failed'; END IF;
 PERFORM public.platform_share_billing_invoice(consultant,consult_invoice,token);
 IF (public.platform_client_billing_invoice(token)->>'balance')::numeric IS DISTINCT FROM 25
 OR public.platform_client_billing_invoice(token) ? 'allocations' THEN RAISE EXCEPTION 'Invalid guest view'; END IF;
 PERFORM public.platform_share_billing_invoice(consultant,consult_invoice,NULL);
 IF public.platform_client_billing_invoice(token) IS NOT NULL THEN RAISE EXCEPTION 'Revocation failed'; END IF;
 data := public.platform_get_period_financials('2027-03-01','2027-04-01','month');
 IF (data->>'gross_earned')::numeric IS DISTINCT FROM 1980 OR (data->>'gross_received')::numeric IS DISTINCT FROM 625
 THEN RAISE EXCEPTION 'Combined earnings or cash mismatch: %',data; END IF;
 data := public.platform_get_period_financials('2027-03-01','2027-04-01','month','software_developer');
 IF (data->>'gross_earned')::numeric IS DISTINCT FROM 480 OR (data->>'gross_received')::numeric IS DISTINCT FROM 0
 THEN RAISE EXCEPTION 'Developer role report mismatch: %',data; END IF;
 SELECT access_token INTO scoped_token FROM public.platform_grant_solution('Billing test',ARRAY['billing:read','billing:draft','billing:projects']);
 SELECT access_token INTO wrong_token FROM public.platform_grant_solution('Legacy test',ARRAY['financials:read']);
 IF (public.platform_solution_project_billing(scoped_token,dev)->>'unbilled_minutes')::integer<>0
 THEN RAISE EXCEPTION 'Scoped billing read failed'; END IF;
 BEGIN
   PERFORM public.platform_solution_project_billing(wrong_token,dev);
   RAISE EXCEPTION 'Legacy grant gained billing permission';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM public.platform_solution_log_project_time(scoped_token,'mcp-log',dev,'2027-03-27',30,false);
 thread := public.platform_assistant_append_invoice(NULL,NULL,'Draft this milestone','Review',
   jsonb_build_object('work_id',designer,'kind','milestone','date','2027-03-28','due_date','2027-04-07','issuer','Designer','description','Extra'));
 revision := (thread->'invoiceDraft'->>'revision')::uuid;
 IF (thread->'invoiceDraft'->>'invoiceId') IS NOT NULL THEN RAISE EXCEPTION 'Conversation issued an invoice'; END IF;
 BEGIN
   PERFORM public.platform_assistant_confirm_invoice((thread->>'id')::uuid,revision);
   RAISE EXCEPTION 'Incomplete invoice confirmed';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 mcp_project := (public.platform_solution_start_hourly_freelance(scoped_token,'mcp-project','MCP project',100,'2027-04-01',
   'Scoped work','software_developer',NULL,'MCP client')->>'work_id')::uuid;
 mcp_time := (public.platform_solution_log_project_time(scoped_token,'mcp-time',mcp_project,'2027-04-02',60,true)->>'time_id')::uuid;
 mcp_invoice := (public.platform_solution_draft_project_invoice(scoped_token,'mcp-draft',mcp_project,'hourly','2027-04-02','2027-04-16',
   'Developer',NULL,NULL,ARRAY[mcp_time])->>'invoice_id')::uuid;
 IF mcp_invoice IS NULL OR NOT (public.platform_solution_project_billing(scoped_token,mcp_project)->'invoices' @> '[{"status":"draft","amount":100}]')
 THEN RAISE EXCEPTION 'MCP invoice draft failed'; END IF;
 PERFORM public.platform_manage_billing('mcp-void',mcp_project,'void_draft',mcp_invoice);
 thread := public.platform_assistant_append_invoice(NULL,NULL,'Draft an hourly invoice','Review',
   jsonb_build_object('work_id',mcp_project,'kind','hourly','date','2027-04-02','due_date','2027-04-16','issuer','Developer','time_ids',ARRAY[mcp_time]));
 revision := (thread->'invoiceDraft'->>'revision')::uuid;
 thread := public.platform_assistant_confirm_invoice((thread->>'id')::uuid,revision);
 IF thread->'invoiceDraft'->>'invoiceId' IS NULL OR
   public.platform_assistant_confirm_invoice((thread->>'id')::uuid,revision) IS DISTINCT FROM thread
 THEN RAISE EXCEPTION 'Assistant invoice confirmation was not idempotent'; END IF;
 PERFORM set_config('request.jwt.claim.sub','ee160002-1111-1111-1111-111111111111',true);
 IF public.platform_project_billing(dev) IS NOT NULL THEN RAISE EXCEPTION 'Foreign invoice details disclosed'; END IF;
END $$;
ROLLBACK;
