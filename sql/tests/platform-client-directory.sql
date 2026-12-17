BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('ef170001-1111-4111-8111-111111111111','directory-owner@example.invalid'),
 ('ef170002-1111-4111-8111-111111111111','directory-other@example.invalid');
INSERT INTO platform.pilot_accounts(user_id) VALUES ('ef170001-1111-4111-8111-111111111111'),('ef170002-1111-4111-8111-111111111111');
SET LOCAL ROLE authenticated;
DO $$
DECLARE client uuid; work uuid; details jsonb;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','ef170001-1111-4111-8111-111111111111',true);
 client := (public.platform_create_client('new','Test Studio')->>'client_id')::uuid;
 IF client IS NULL OR public.platform_create_client('new','Test Studio')->>'client_id' IS DISTINCT FROM client::text
 THEN RAISE EXCEPTION 'Client retry failed'; END IF;
 BEGIN
   PERFORM public.platform_create_client('new','Changed');
   RAISE EXCEPTION 'Changed request accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 PERFORM public.platform_save_client_billing('contact',client,'Robin','robin@example.invalid');
 PERFORM public.platform_save_client_billing('second',client,'Kim','kim@example.invalid');
 PERFORM public.platform_save_client_billing('rename',client,'Studio Two',p_address=>'123 Test Street');
 details := public.platform_client_history(client);
 IF details->>'name' IS DISTINCT FROM 'Studio Two' OR jsonb_array_length(details->'contacts')<>2 OR details->'work'<>'[]'::jsonb
 THEN RAISE EXCEPTION 'Standalone client failed'; END IF;
 work := (public.platform_start_hourly_freelance('project','Design',100,'2026-11-01','Work','graphic_designer',client)->>'work_id')::uuid;
 PERFORM public.platform_log_project_time('hours',work,'2026-11-02',120,true);
 PERFORM public.platform_record_payment('payment',work,'2026-11-03',75);
 details := public.platform_client_history(client);
 IF (details#>>'{work,0,remaining}')::numeric IS DISTINCT FROM 125 OR jsonb_array_length(details->'work')<>1
 THEN RAISE EXCEPTION 'History mismatch'; END IF;
 PERFORM set_config('request.jwt.claim.sub','ef170002-1111-4111-8111-111111111111',true);
 IF public.platform_client_history(client) IS NOT NULL THEN RAISE EXCEPTION 'Client data leaked'; END IF;
 IF has_function_privilege('anon','public.platform_client_history(uuid)','EXECUTE')
 OR has_function_privilege('anon','public.platform_create_client(text,text,text)','EXECUTE')
 THEN RAISE EXCEPTION 'Anonymous access'; END IF;
END $$;
ROLLBACK;
