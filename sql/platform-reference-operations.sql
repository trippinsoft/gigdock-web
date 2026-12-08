CREATE FUNCTION platform.payment_history(actor uuid, work_id uuid, after_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO ''
AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.payment_id),'[]'::jsonb)
  FROM (
    SELECT gp.id AS payment_id,gp.pay_date,gp.gross_pay,gp.net_pay,gp.notes,gp.payment_method
    FROM public.gig_payments gp JOIN public.gigs g ON g.id=gp.gig_id
    WHERE g.id=work_id AND g.user_id=actor AND gp.user_id=actor
      AND g.deleted_at IS NULL AND gp.deleted_at IS NULL AND (after_id IS NULL OR gp.id>after_id)
    ORDER BY gp.id LIMIT 100
  ) p
$$;
CREATE FUNCTION platform.outstanding_work(actor uuid, after_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO ''
AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.work_id),'[]'::jsonb)
  FROM (
    SELECT g.id AS work_id,g.title,c.name AS company,f.gross_earned,f.total_paid,f.remaining
    FROM public.gigs g
    LEFT JOIN public.companies c ON c.id=g.gig_company_id AND c.user_id=actor
    CROSS JOIN LATERAL platform.work_financials(actor,g.id) f
    WHERE g.user_id=actor AND g.deleted_at IS NULL
      AND (after_id IS NULL OR g.id>after_id) AND f.remaining>0
    ORDER BY g.id LIMIT 100
  ) x
$$;
CREATE FUNCTION platform.work_dates(actor uuid, p_start_date date, p_end_date date, after_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO ''
AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.work_date_id),'[]'::jsonb)
  FROM (
    SELECT d.id AS work_date_id,d.gig_id AS work_id,g.title,d.date,d.status_for_day AS status,d.hours_total AS hours
    FROM public.gig_dates d JOIN public.gigs g ON g.id=d.gig_id
    WHERE d.user_id=actor AND g.user_id=actor AND d.deleted_at IS NULL AND g.deleted_at IS NULL
      AND d.date>=p_start_date AND d.date<p_end_date AND (after_id IS NULL OR d.id>after_id)
    ORDER BY d.id LIMIT 100
  ) x
$$;

REVOKE ALL ON FUNCTION platform.payment_history(uuid,uuid,uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.platform_list_payments(p_gig_id uuid,p_after uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$ SELECT platform.payment_history(auth.uid(),p_gig_id,p_after) $$;
REVOKE EXECUTE ON FUNCTION public.platform_list_payments(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_list_payments(uuid,uuid) TO authenticated;
CREATE FUNCTION public.platform_solution_list_payments(p_token text,p_gig_id uuid,p_after uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE solution platform.solution_grants := platform.authorize_solution(p_token,'payments:read');
BEGIN
  RETURN platform.payment_history(solution.user_id,p_gig_id,p_after);
END
$$;
REVOKE EXECUTE ON FUNCTION public.platform_solution_list_payments(text,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_solution_list_payments(text,uuid,uuid) TO anon, authenticated;

REVOKE ALL ON FUNCTION platform.outstanding_work(uuid,uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.platform_list_outstanding_work(p_after uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$ SELECT platform.outstanding_work(auth.uid(),p_after) $$;
REVOKE EXECUTE ON FUNCTION public.platform_list_outstanding_work(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_list_outstanding_work(uuid) TO authenticated;
CREATE FUNCTION public.platform_solution_list_outstanding_work(p_token text,p_after uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE solution platform.solution_grants := platform.authorize_solution(p_token,'financials:read');
BEGIN
  RETURN platform.outstanding_work(solution.user_id,p_after);
END
$$;
REVOKE EXECUTE ON FUNCTION public.platform_solution_list_outstanding_work(text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_solution_list_outstanding_work(text,uuid) TO anon, authenticated;

REVOKE ALL ON FUNCTION platform.work_dates(uuid,date,date,uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.platform_list_work_dates(p_start_date date,p_end_date date,p_after uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$ SELECT platform.work_dates(auth.uid(),p_start_date,p_end_date,p_after) $$;
REVOKE EXECUTE ON FUNCTION public.platform_list_work_dates(date,date,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_list_work_dates(date,date,uuid) TO authenticated;
CREATE FUNCTION public.platform_solution_list_work_dates(p_token text,p_start_date date,p_end_date date,p_after uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE solution platform.solution_grants := platform.authorize_solution(p_token,'work_dates:read');
BEGIN
  RETURN platform.work_dates(solution.user_id,p_start_date,p_end_date,p_after);
END
$$;
REVOKE EXECUTE ON FUNCTION public.platform_solution_list_work_dates(text,date,date,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_solution_list_work_dates(text,date,date,uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.platform_grant_solution(p_name text, p_scopes text[])
RETURNS TABLE (grant_id uuid, access_token text, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  token text := 'gdp_' || encode(extensions.gen_random_bytes(32), 'hex');
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  IF p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 1 AND 100
     OR coalesce(array_ndims(p_scopes),0) <> 1 OR cardinality(p_scopes) NOT BETWEEN 1 AND 8
     OR array_position(p_scopes,NULL) IS NOT NULL
     OR NOT p_scopes <@ ARRAY['work:read','financials:read','payments:write','work:write','work_dates:write','payments:read','work_dates:read','payments:edit'] THEN
    RAISE EXCEPTION 'Invalid solution grant' USING ERRCODE='22023';
  END IF;
  RETURN QUERY
    INSERT INTO platform.solution_grants AS grants(user_id,name,scopes,token_hash)
      VALUES(actor,btrim(p_name),p_scopes,extensions.digest(token,'sha256'))
      RETURNING grants.id,token,grants.expires_at;
END
$$;

CREATE FUNCTION platform.update_payment(actor uuid,operation_name text,p_request_key text,p_payment_id uuid,p_fields jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO ''
AS $$
DECLARE
  fields public.gig_payments := jsonb_populate_record(NULL::public.gig_payments,p_fields);
  response jsonb;
BEGIN
  IF fields.pay_date IS NULL OR NOT isfinite(fields.pay_date) THEN
    RAISE EXCEPTION 'Payment date is required.' USING ERRCODE='22023';
  END IF;
  response := platform.begin_work_request(actor,operation_name,p_request_key,
    jsonb_build_object('payment_id',p_payment_id,'fields',p_fields));
  IF response IS NOT NULL THEN RETURN response; END IF;
  PERFORM 1 FROM public.gigs WHERE id=fields.gig_id AND user_id=actor AND deleted_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Work unavailable' USING ERRCODE='42501'; END IF;
  UPDATE public.gig_payments SET gig_id=fields.gig_id,pay_date=fields.pay_date,
    gross_pay=fields.gross_pay,net_pay=fields.net_pay,
    payment_method=CASE WHEN p_fields ? 'payment_method' THEN fields.payment_method ELSE gig_payments.payment_method END,
    notes=fields.notes,
    hours_paid=CASE WHEN p_fields ? 'hours_paid' THEN fields.hours_paid ELSE gig_payments.hours_paid END
    WHERE id=p_payment_id AND user_id=actor AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment unavailable' USING ERRCODE='42501'; END IF;
  RETURN platform.finish_work_request(actor,operation_name,p_request_key,jsonb_build_object('payment_id',p_payment_id));
END
$$;


REVOKE ALL ON FUNCTION platform.update_payment(uuid,text,text,uuid,jsonb) FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.platform_update_payment(p_request_key text,p_payment_id uuid,p_fields jsonb)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$ SELECT platform.update_payment(auth.uid(),'update_payment',p_request_key,p_payment_id,p_fields) $$;

CREATE FUNCTION public.platform_edit_payment(p_request_key text,p_payment_id uuid,p_gig_id uuid,
  p_pay_date date,p_gross_pay numeric,p_net_pay numeric DEFAULT NULL,p_notes text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT platform.update_payment(auth.uid(),'update_payment',p_request_key,p_payment_id,
    jsonb_build_object('gig_id',p_gig_id,'pay_date',p_pay_date,'gross_pay',p_gross_pay,'net_pay',p_net_pay,'notes',p_notes))
$$;
REVOKE EXECUTE ON FUNCTION public.platform_edit_payment(text,uuid,uuid,date,numeric,numeric,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_edit_payment(text,uuid,uuid,date,numeric,numeric,text) TO authenticated;

CREATE FUNCTION public.platform_solution_edit_payment(p_token text,p_request_key text,p_payment_id uuid,p_gig_id uuid,
  p_pay_date date,p_gross_pay numeric,p_net_pay numeric DEFAULT NULL,p_notes text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  solution platform.solution_grants := platform.authorize_solution(p_token,'payments:edit');
  result jsonb;
BEGIN
  IF p_gross_pay IS NULL OR NOT (abs(p_gross_pay)<=100000000)
    OR (p_net_pay IS NOT NULL AND NOT (abs(p_net_pay)<=100000000)) OR length(p_notes)>4000 THEN
    RAISE EXCEPTION 'Invalid payment details' USING ERRCODE='22023';
  END IF;
  result := platform.update_payment(solution.user_id,'update_payment:'||solution.id::text,
    p_request_key,p_payment_id,jsonb_build_object('gig_id',p_gig_id,'pay_date',p_pay_date,
      'gross_pay',p_gross_pay,'net_pay',p_net_pay,'notes',p_notes));
  INSERT INTO platform.solution_audit_events(grant_id,user_id,operation,request_key,target_id)
    VALUES(solution.id,solution.user_id,'update_payment',p_request_key,p_payment_id) ON CONFLICT DO NOTHING;
  RETURN result;
END
$$;
REVOKE EXECUTE ON FUNCTION public.platform_solution_edit_payment(text,text,uuid,uuid,date,numeric,numeric,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_solution_edit_payment(text,text,uuid,uuid,date,numeric,numeric,text) TO anon,authenticated;

CREATE OR REPLACE FUNCTION platform.period_insights(actor uuid, p_start_date date, p_end_date date, p_bucket text, p_primary_role_key text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
with worked_dates as (
  select gd.id, gd.gig_id, gd.date,
    coalesce(gd.base_pay_applies, true) as base_pay_applies,
    case
      when not coalesce(gd.base_pay_applies, true) then round(coalesce(gd.bumps, 0), 2)
      when g.pay_type::text = 'flatRate' then coalesce(gd.bumps, 0)
      else public.calc_gig_date_gross_earned(
        g.pay_type::text,
        gd.hours_total,
        g.pay_minimum_amount,
        g.pay_minimum_hours,
        g.pay_hourly_rate,
        g.pay_flat_rate,
        g.ot_starts_after_hours,
        g.ot_multiplier,
        coalesce(gd.bumps, 0)
      )
    end date_gross,
    g.pay_type::text pay_type,
    coalesce(g.pay_flat_rate, 0) flat_rate,
    g.title,
    g.gig_company_id,
    g.project_id
  from gig_dates gd
  join gigs g on g.id = gd.gig_id
  where gd.user_id = actor
    and g.user_id = actor
    and (g.active or btrim(g.title) <> '')
    and (p_primary_role_key is null or g.primary_role_key is not distinct from nullif(p_primary_role_key, ''))
    and g.deleted_at is null
    and gd.deleted_at is null
    and gd.status_for_day IN ('worked','paid')
    and gd.date >= p_start_date
    and gd.date < p_end_date
),
period_gigs as (
  select gig_id,
    min(date) first_worked_date,
    max(date) last_worked_date,
    count(distinct date)::int days_worked,
    max(title) title,
    max(gig_company_id::text)::uuid gig_company_id,
    max(project_id::text)::uuid project_id,
    min(date) filter (where base_pay_applies) as flat_bucket_date,
    case
      when max(pay_type) = 'flatRate' then
        (case when bool_or(base_pay_applies) then max(flat_rate) else 0 end)
        + coalesce(sum(date_gross), 0)
      else coalesce(sum(date_gross), 0)
    end period_gross
  from worked_dates
  group by gig_id
),
payments as (
  select gp.gig_id, coalesce(sum(gp.gross_pay), 0) gross_paid,
    coalesce(sum(gp.net_pay) filter (where gp.net_pay > 0 and gp.pay_date >= p_start_date and gp.pay_date < p_end_date), 0) net_recorded,
    count(*) filter (where gp.gross_pay > 0 and gp.pay_date >= p_start_date and gp.pay_date < p_end_date)::int payment_count,
    count(*) filter (where gp.gross_pay > 0 and gp.net_pay > 0 and gp.pay_date >= p_start_date and gp.pay_date < p_end_date)::int net_payment_count
  from gig_payments gp
  join period_gigs pg on pg.gig_id = gp.gig_id
  where gp.user_id = actor and gp.deleted_at is null
  group by gp.gig_id
),
gig_rows as (
  select pg.*, coalesce(p.gross_paid, 0) gross_paid, coalesce(p.net_recorded, 0) net_recorded,
    coalesce(p.payment_count, 0) payment_count, coalesce(p.net_payment_count, 0) net_payment_count,
    least(pg.period_gross, coalesce(p.gross_paid, 0)) as paid,
    greatest(pg.period_gross - coalesce(p.gross_paid, 0), 0) outstanding
  from period_gigs pg
  left join payments p on p.gig_id = pg.gig_id
),
trend_by_gig as (
  select case
      when p_bucket = 'year' then date_trunc('month', wd.date)::date
      else (p_start_date + ((extract(day from wd.date)::int - 1) / 7) * 7)::date
    end bucket_start,
    wd.gig_id,
    case
      when max(wd.pay_type) = 'flatRate' then
        sum((case when wd.date = pg.flat_bucket_date then wd.flat_rate else 0 end) + wd.date_gross)
      else sum(wd.date_gross)
    end gross
  from worked_dates wd
  join period_gigs pg on pg.gig_id = wd.gig_id
  group by 1, wd.gig_id
),
trend_totals as (
  select bucket_start, round(sum(gross), 2) gross
  from trend_by_gig
  group by bucket_start
),
period_payment_rows as (
  select gp.id, gp.gig_id, gp.pay_date, coalesce(gp.gross_pay, 0) gross_pay, gp.net_pay,
    coalesce(g.title, 'Unassigned payment') title
  from gig_payments gp
  left join gigs g on g.id = gp.gig_id and g.user_id = actor
  where gp.user_id = actor
    and gp.deleted_at is null
    and gp.pay_date >= p_start_date
    and gp.pay_date < p_end_date
    and coalesce(gp.gross_pay, 0) <> 0
    and (p_primary_role_key is null or g.primary_role_key is not distinct from nullif(p_primary_role_key, ''))
),
payment_trend as (
  select case
      when p_bucket = 'year' then date_trunc('month', pay_date)::date
      else (p_start_date + ((extract(day from pay_date)::int - 1) / 7) * 7)::date
    end bucket_start,
    round(sum(gross_pay), 2) received
  from period_payment_rows
  group by 1
),
payment_totals as (
  select round(coalesce(sum(gross_pay), 0), 2) received,
    round(coalesce(sum(net_pay), 0), 2) net_recorded,
    count(*)::int payment_count,
    count(net_pay)::int net_complete_payments,
    count(distinct gig_id) filter (where gig_id is not null)::int paid_gigs
  from period_payment_rows
),
company_totals as (
  select gr.gig_company_id, coalesce(c.name, 'No company') company_name,
    round(sum(gr.period_gross), 2) gross,
    count(*)::int gig_count,
    sum(gr.days_worked)::int days_worked
  from gig_rows gr
  left join companies c on c.id = gr.gig_company_id and c.user_id = actor
  group by gr.gig_company_id, c.name
),
project_totals as (
  select gr.project_id, coalesce(p.title, 'No project') project_name,
    round(sum(gr.period_gross), 2) gross,
    count(*)::int gig_count,
    sum(gr.days_worked)::int days_worked
  from gig_rows gr
  left join projects p on p.id = gr.project_id and p.user_id = actor
  group by gr.project_id, p.title
),
totals as (
  select round(coalesce(sum(period_gross), 0), 2) gross_earned,
    round(coalesce(sum(net_recorded), 0), 2) net_recorded,
    count(*)::int gigs_worked,
    count(*) filter (where payment_count > 0)::int paid_gigs,
    count(*) filter (where payment_count > 0 and payment_count = net_payment_count)::int net_complete_gigs,
    round(coalesce(sum(paid), 0), 2) paid,
    round(coalesce(sum(outstanding), 0), 2) outstanding,
    count(*) filter (where outstanding > 0)::int outstanding_gigs
  from gig_rows
),
days as (
  select count(distinct date)::int days_worked from worked_dates
)
select jsonb_build_object(
  'gross_earned', t.gross_earned,
  'net_recorded', pt.net_recorded,
  'net_complete_payments', pt.net_complete_payments,
  'gigs_worked', t.gigs_worked,
  'days_worked', d.days_worked,
  'average_per_work_day', case when d.days_worked > 0 then round(t.gross_earned / d.days_worked, 2) else 0 end,
  'paid_gigs', t.paid_gigs,
  'net_complete_gigs', t.net_complete_gigs,
  'net_complete', t.paid_gigs > 0 and t.paid_gigs = t.net_complete_gigs,
  'paid', t.paid,
  'paid_percent', case when t.gross_earned > 0 then round((t.paid / t.gross_earned) * 100)::int else 0 end,
  'outstanding', t.outstanding,
  'outstanding_gigs', t.outstanding_gigs,
  'received', pt.received,
  'payment_count', pt.payment_count,
  'payment_gigs', pt.paid_gigs,
  'trend', coalesce((
    select jsonb_agg(jsonb_build_object('date', bucket_start, 'gross', gross) order by bucket_start)
    from trend_totals
  ), '[]'::jsonb),
  'payment_trend', coalesce((
    select jsonb_agg(jsonb_build_object('date', bucket_start, 'received', received) order by bucket_start)
    from payment_trend
  ), '[]'::jsonb),
  'gigs', coalesce((
    select jsonb_agg(jsonb_build_object(
      'gig_id', gig_id, 'title', title,
      'first_worked_date', first_worked_date, 'last_worked_date', last_worked_date,
      'days_worked', days_worked, 'gross', round(period_gross, 2),
      'received', round(gross_paid, 2),
      'paid', round(paid, 2),
      'outstanding', round(outstanding, 2)
    ) order by first_worked_date desc, title)
    from gig_rows
  ), '[]'::jsonb),
  'payments', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', id, 'gig_id', gig_id, 'title', title, 'pay_date', pay_date,
      'gross', round(gross_pay, 2), 'net', net_pay
    ) order by pay_date desc, id)
    from period_payment_rows
  ), '[]'::jsonb),
  'companies', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', gig_company_id, 'name', company_name, 'gross', gross,
      'gig_count', gig_count, 'days_worked', days_worked
    ) order by gross desc, company_name)
    from company_totals
  ), '[]'::jsonb),
  'projects', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', project_id, 'name', project_name, 'gross', gross,
      'gig_count', gig_count, 'days_worked', days_worked
    ) order by gross desc, project_name)
    from project_totals
  ), '[]'::jsonb),
  'outstanding_items', coalesce((
    select jsonb_agg(jsonb_build_object(
      'gig_id', gig_id, 'title', title, 'worked_date', first_worked_date,
      'earned', round(period_gross, 2), 'received', round(gross_paid, 2),
      'outstanding', round(outstanding, 2)
    ) order by outstanding desc)
    from gig_rows
    where outstanding > 0
  ), '[]'::jsonb)
)
from totals t
cross join days d
cross join payment_totals pt;
$function$;

REVOKE ALL ON FUNCTION platform.period_insights(uuid,date,date,text,text) FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.load_insights_overview(p_start_date date,p_end_date date,p_bucket text,p_primary_role_key text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT platform.period_insights(auth.uid(),p_start_date,p_end_date,p_bucket,p_primary_role_key)
$$;

CREATE FUNCTION platform.period_financials(actor uuid,start_date date,end_date date,bucket text,primary_role_key text)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path TO ''
AS $$
DECLARE totals jsonb;
BEGIN
  IF start_date IS NULL OR end_date IS NULL OR NOT isfinite(start_date) OR NOT isfinite(end_date)
     OR end_date<=start_date OR bucket IS NULL OR bucket NOT IN ('month','year') THEN
    RAISE EXCEPTION 'Invalid reporting period' USING ERRCODE='22023';
  END IF;
  totals := platform.period_insights(actor,start_date,end_date,bucket,primary_role_key);
  RETURN jsonb_build_object('gross_earned',totals->'gross_earned','gross_received',totals->'received',
    'net_recorded',totals->'net_recorded','net_complete_payments',totals->'net_complete_payments',
    'payment_count',totals->'payment_count','outstanding',totals->'outstanding');
END
$$;
REVOKE ALL ON FUNCTION platform.period_financials(uuid,date,date,text,text) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.platform_get_period_financials(p_start_date date,p_end_date date,p_bucket text,p_primary_role_key text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT platform.period_financials(auth.uid(),p_start_date,p_end_date,p_bucket,p_primary_role_key)
$$;
REVOKE EXECUTE ON FUNCTION public.platform_get_period_financials(date,date,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_get_period_financials(date,date,text,text) TO authenticated;

CREATE FUNCTION public.platform_solution_period_financials(p_token text,p_start_date date,p_end_date date,p_bucket text,p_primary_role_key text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE solution platform.solution_grants := platform.authorize_solution(p_token,'financials:read');
BEGIN
  RETURN platform.period_financials(solution.user_id,p_start_date,p_end_date,p_bucket,p_primary_role_key);
END
$$;
REVOKE EXECUTE ON FUNCTION public.platform_solution_period_financials(text,date,date,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_solution_period_financials(text,date,date,text,text) TO anon,authenticated;
