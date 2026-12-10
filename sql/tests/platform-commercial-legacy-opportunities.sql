BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('ee120001-1111-1111-1111-111111111111','returning-alerts@example.invalid'),
 ('ee120002-1111-1111-1111-111111111111','lapsed-alerts@example.invalid');
INSERT INTO public.entitlements(user_id,provider,status,product,current_period_end,cancel_at_period_end) VALUES
 ('ee120001-1111-1111-1111-111111111111','stripe','active','extrajobs_alerts',now()+interval '1 day',true),
 ('ee120002-1111-1111-1111-111111111111','stripe','active','extrajobs_alerts',now()-interval '1 day',false);
INSERT INTO public.opportunities(id,title,active,status) VALUES
 ('ee120003-1111-1111-1111-111111111111','Fictional casting notice',true,'active');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ee120001-1111-1111-1111-111111111111',true);
DO $$
DECLARE
  actor uuid := auth.uid();
  casting uuid := 'ee120003-1111-1111-1111-111111111111';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.opportunities WHERE id=casting) THEN RAISE EXCEPTION 'Published casting missing'; END IF;
  IF NOT public.has_alerts_entitlement(actor) THEN RAISE EXCEPTION 'Current cancel-pending Alerts lost access'; END IF;
  INSERT INTO public.saved_opportunities(user_id,opportunity_id) VALUES (actor,casting);
  INSERT INTO public.applied_opportunities(user_id,opportunity_id) VALUES (actor,casting);
  INSERT INTO public.opportunity_alert_preferences(user_id,enabled,delivery_mode,email_enabled,push_enabled)
    VALUES (actor,true,'all',true,true) ON CONFLICT (user_id) DO UPDATE
      SET enabled=true,delivery_mode='all',email_enabled=true,push_enabled=true;
  INSERT INTO public.notification_devices(user_id,platform,expo_push_token) VALUES (actor,'ios','fictional-test-token');
  IF NOT EXISTS (SELECT 1 FROM public.saved_opportunities WHERE opportunity_id=casting)
    OR NOT EXISTS (SELECT 1 FROM public.applied_opportunities WHERE opportunity_id=casting)
    OR NOT EXISTS (SELECT 1 FROM public.opportunity_alert_preferences WHERE enabled AND email_enabled AND push_enabled)
    OR NOT EXISTS (SELECT 1 FROM public.notification_devices WHERE enabled)
    THEN RAISE EXCEPTION 'Legacy opportunity or alert preferences did not persist'; END IF;
  PERFORM set_config('request.jwt.claim.sub','ee120002-1111-1111-1111-111111111111',true);
  IF public.has_alerts_entitlement(auth.uid()) OR EXISTS (SELECT 1 FROM public.saved_opportunities WHERE opportunity_id=casting)
    OR EXISTS (SELECT 1 FROM public.applied_opportunities WHERE opportunity_id=casting)
    OR EXISTS (SELECT 1 FROM public.notification_devices WHERE user_id=actor)
    OR EXISTS (SELECT 1 FROM public.opportunity_alert_preferences WHERE user_id=actor) THEN RAISE EXCEPTION 'Lapsed or foreign-account access'; END IF;
END
$$;
ROLLBACK;
