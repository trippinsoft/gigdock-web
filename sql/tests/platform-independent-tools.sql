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
DECLARE a jsonb; b jsonb; t uuid; s timestamptz; w uuid; lines jsonb:='[{"description":"Logo","amount":"195.50"},{"description":"Proof","amount":"4.50"}]';
BEGIN
 a:=public.platform_personal_time_action('one','save',current_date,60,true,'Review');
 t:=(a->>'entry')::uuid;
 PERFORM public.platform_personal_time_action('two','save',current_date,45,true,'Review',t);
 PERFORM public.platform_personal_time_action('three','start',current_date);
 s:=(public.platform_personal_time()->'timer'->>'started_at')::timestamptz;
 PERFORM public.platform_personal_time_action('four','stop',p_started=>s);
 PERFORM public.platform_personal_time_action('four','stop',p_started=>s);
 IF jsonb_array_length(public.platform_personal_time()->'entries')<>2 THEN RAISE EXCEPTION 'duplicate time'; END IF;
 a:=public.platform_direct_invoice('new','Developer',current_date,current_date+30,lines,NULL,'Studio');
 b:=public.platform_direct_invoice('new','Developer',current_date,current_date+30,lines,NULL,'Studio');
 w:=(a->>'work_id')::uuid;
 IF a IS DISTINCT FROM b OR w IS NULL OR (public.platform_list_freelance(w)->0->>'gross_earned')::numeric IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'duplicate or premature earnings'; END IF;
 b:=public.platform_project_billing(w)->'invoices'->0;
 IF jsonb_array_length(b->'lines') IS DISTINCT FROM 2 OR (b->>'amount')::numeric IS DISTINCT FROM 200 THEN RAISE EXCEPTION 'line mismatch %',b; END IF;
 BEGIN
   PERFORM public.platform_direct_invoice('new','Changed',current_date,current_date+30,lines,NULL,'Studio');
   RAISE EXCEPTION 'key conflict missed';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','ee160002-1111-1111-1111-111111111111',true);
 IF jsonb_array_length(public.platform_personal_time()->'entries') IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'leak'; END IF;
 BEGIN
   PERFORM public.platform_personal_time_action('edit','save',current_date,60,false,'Other',t);
   RAISE EXCEPTION 'cross-user edit';
 EXCEPTION WHEN no_data_found THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','ee160001-1111-1111-1111-111111111111',true);
 PERFORM public.platform_personal_time_action('assign','assign',p_entry=>t,p_project=>w);
 IF jsonb_array_length(public.platform_personal_time()->'entries')<>1 THEN RAISE EXCEPTION 'assignment'; END IF;
END $$;
ROLLBACK;
