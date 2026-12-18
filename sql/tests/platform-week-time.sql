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
select public.platform_personal_time_action('one','save',current_date,60,true,'Review');
do $$ begin
if jsonb_array_length(public.platform_week_time(current_date))<>1 or jsonb_array_length(public.platform_week_time(current_date-7))<>0 then raise exception 'week';end if;
perform set_config('request.jwt.claim.sub','ee160002-1111-1111-1111-111111111111',true);
if jsonb_array_length(public.platform_week_time(current_date))<>0 then raise exception 'access'; end if;
end $$;
select true as passed;
rollback;
