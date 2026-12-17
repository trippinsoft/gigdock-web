BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('bf123400-1111-4111-8888-111111111111','tool-a@example.invalid'),
 ('bf123400-1111-4111-8888-111111111112','tool-b@example.invalid');
INSERT INTO platform.pilot_accounts(user_id) VALUES ('bf123400-1111-4111-8888-111111111111'),('bf123400-1111-4111-8888-111111111112');
SET LOCAL ROLE authenticated;
DO $$
DECLARE actor uuid := 'bf123400-1111-4111-8888-111111111111';
BEGIN
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 INSERT INTO public.platform_workspace_preferences VALUES(actor,'pay-checker',true);
 INSERT INTO public.platform_workspace_preferences VALUES(actor,'time',true,0),(actor,'widget-money',false,1);
 UPDATE public.platform_workspace_preferences SET enabled=false WHERE solution_key='time';
 IF (SELECT count(*) FROM public.platform_workspace_preferences WHERE NOT enabled) <> 2 THEN RAISE EXCEPTION 'Preference lost'; END IF;
 BEGIN
   INSERT INTO public.platform_workspace_preferences VALUES(actor,'unknown',true);
   RAISE EXCEPTION 'Unknown key allowed';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
 PERFORM set_config('request.jwt.claim.sub','bf123400-1111-4111-8888-111111111112',true);
 IF EXISTS(SELECT FROM public.platform_workspace_preferences) THEN RAISE EXCEPTION 'Preferences leaked'; END IF;
 UPDATE public.platform_workspace_preferences SET enabled=true WHERE user_id=actor;
 IF FOUND THEN RAISE EXCEPTION 'Cross-account update'; END IF;
END $$;
ROLLBACK;
