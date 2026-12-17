BEGIN;
INSERT INTO auth.users(id,email) VALUES ('bf123400-1111-4111-8888-111111111114','mvp-signup@example.invalid');
INSERT INTO platform.pilot_accounts(user_id) VALUES ('bf123400-1111-4111-8888-111111111114');
SELECT public.onboarding_drafts_validate('{"work_roles":["graphic_designer"],"work_markets":[],"performer":null,"connections":{"extrajobs_background":false},"tools":["time","clients"]}'::jsonb);
SET LOCAL ROLE authenticated;
DO $$
DECLARE actor uuid := 'bf123400-1111-4111-8888-111111111114';
BEGIN
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 PERFORM public.set_work_roles(ARRAY['graphic_designer'],NULL);
 PERFORM public.set_user_connection('extrajobs_background',false);
 INSERT INTO public.platform_workspace_preferences(user_id,solution_key,enabled)
 SELECT actor,k,k IN ('time','clients') FROM unnest(ARRAY['gigs','calendar','payments','insights','expenses','mileage','documents','extrajobs','time','clients','reports','tax','invoices']) k;
 IF NOT EXISTS (SELECT FROM public.profiles WHERE user_id=actor AND work_roles=ARRAY['graphic_designer'] AND work_markets_set_at IS NULL) THEN RAISE EXCEPTION 'Unexpected occupation or markets'; END IF;
 IF (SELECT count(*) FROM public.platform_workspace_preferences WHERE enabled) <> 2 THEN RAISE EXCEPTION 'Selection lost'; END IF;
 IF (public.get_user_connection('extrajobs_background')->>'enabled')::boolean IS DISTINCT FROM false THEN RAISE EXCEPTION 'Unexpected connection'; END IF;
END $$;
ROLLBACK;
