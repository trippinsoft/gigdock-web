-- Legacy paid dates represent completed work. Cash remains sourced from payments.

CREATE OR REPLACE FUNCTION public.calculate_gig_earned_amount(p_gig_id uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with target as (
    select g.* from public.gigs g where g.id=p_gig_id and g.deleted_at is null
  ), worked as (
    select gd.* from public.gig_dates gd join target g on g.id=gd.gig_id
    where gd.deleted_at is null and gd.status_for_day IN ('worked','paid')
  ), parts as (
    select g.id, g.pay_type::text pay_type, coalesce(g.pay_flat_rate,0) flat_rate,
      count(w.id) worked_count,
      count(w.id) filter (where coalesce(w.base_pay_applies,true)) base_pay_worked_count,
      coalesce(sum(case
        when w.id is null or not coalesce(w.base_pay_applies,true) then 0
        else public.calc_gig_date_gross_earned(
          g.pay_type::text,w.hours_total,g.pay_minimum_amount,
          g.pay_minimum_hours,g.pay_hourly_rate,g.pay_flat_rate,
          g.ot_starts_after_hours,g.ot_multiplier,0
        )
      end),0) base_total,
      coalesce(sum(coalesce(w.bumps,0)),0) bump_total
    from target g left join worked w on w.gig_id=g.id
    group by g.id,g.pay_type,g.pay_flat_rate
  )
  select round(case
    when worked_count=0 then 0
    when pay_type='flatRate' then
      case when base_pay_worked_count>0 then flat_rate else 0 end + bump_total
    else base_total+bump_total
  end,2)
  from parts;
$function$;

CREATE OR REPLACE FUNCTION public.load_gig_date_with_earnings(p_gig_date_id uuid)
 RETURNS TABLE(gig_date_id uuid, gig_id uuid, date date, pay_type text, hours_total numeric, base_rate_calc numeric, ot_rate_calc numeric, gross_earned_calc numeric)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
select gd.id,gd.gig_id,gd.date,g.pay_type::text,gd.hours_total,
case when not coalesce(gd.base_pay_applies,true) then 0
 when g.pay_type::text='guaranteedMin' then public.calc_base_rate_from_guarantee(g.pay_minimum_amount,g.pay_minimum_hours,g.ot_starts_after_hours,g.ot_multiplier)
 when g.pay_type::text='hourly' then coalesce(g.pay_hourly_rate,0)
 when g.pay_type::text in ('flatRate','dayRate') then coalesce(g.pay_flat_rate,0) else 0 end,
case when not coalesce(gd.base_pay_applies,true) then 0
 when g.pay_type::text='guaranteedMin' then round(public.calc_base_rate_from_guarantee(g.pay_minimum_amount,g.pay_minimum_hours,g.ot_starts_after_hours,g.ot_multiplier)*coalesce(g.ot_multiplier,1),4)
 when g.pay_type::text='hourly' then round(coalesce(g.pay_hourly_rate,0)*coalesce(g.ot_multiplier,1),4) else 0 end,
case when gd.status_for_day IS NULL OR gd.status_for_day NOT IN ('worked','paid') then 0
 when not coalesce(gd.base_pay_applies,true) then round(coalesce(gd.bumps,0),2)
 else public.calc_gig_date_gross_earned(g.pay_type::text,gd.hours_total,g.pay_minimum_amount,g.pay_minimum_hours,g.pay_hourly_rate,g.pay_flat_rate,g.ot_starts_after_hours,g.ot_multiplier,coalesce(gd.bumps,0)) end
from public.gig_dates gd join public.gigs g on g.id=gd.gig_id
where gd.id=p_gig_date_id and gd.user_id=auth.uid() and gd.deleted_at is null;
$function$;

CREATE OR REPLACE FUNCTION public.load_gig_dates_with_earnings(p_gig_id uuid)
 RETURNS TABLE(gig_date_id uuid, gig_id uuid, date date, status_for_day text, hours_total numeric, base_rate_calc numeric, ot_rate_calc numeric, gross_earned_calc numeric)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
select gd.id,gd.gig_id,gd.date,gd.status_for_day,gd.hours_total,
case when not coalesce(gd.base_pay_applies,true) then 0
 when g.pay_type::text='guaranteedMin' then public.calc_base_rate_from_guarantee(g.pay_minimum_amount,g.pay_minimum_hours,g.ot_starts_after_hours,g.ot_multiplier)
 when g.pay_type::text='hourly' then coalesce(g.pay_hourly_rate,0)
 when g.pay_type::text in ('flatRate','dayRate') then coalesce(g.pay_flat_rate,0) else 0 end,
case when not coalesce(gd.base_pay_applies,true) then 0
 when g.pay_type::text='guaranteedMin' then round(public.calc_base_rate_from_guarantee(g.pay_minimum_amount,g.pay_minimum_hours,g.ot_starts_after_hours,g.ot_multiplier)*coalesce(g.ot_multiplier,1),4)
 when g.pay_type::text='hourly' then round(coalesce(g.pay_hourly_rate,0)*coalesce(g.ot_multiplier,1),4) else 0 end,
case when not coalesce(gd.base_pay_applies,true) then round(coalesce(gd.bumps,0),2)
 else public.calc_gig_date_gross_earned(g.pay_type::text,gd.hours_total,g.pay_minimum_amount,g.pay_minimum_hours,g.pay_hourly_rate,g.pay_flat_rate,g.ot_starts_after_hours,g.ot_multiplier,coalesce(gd.bumps,0)) end
from public.gig_dates gd join public.gigs g on g.id=gd.gig_id
where gd.gig_id=p_gig_id and gd.user_id=auth.uid() and gd.status_for_day IN ('worked','paid') and gd.deleted_at is null
order by gd.date;
$function$;

CREATE OR REPLACE FUNCTION public.load_insights_overview(p_start_date date, p_end_date date, p_bucket text DEFAULT 'month'::text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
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
  where gd.user_id = auth.uid()
    and g.user_id = auth.uid()
    and g.active = true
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
  where gp.user_id = auth.uid() and gp.deleted_at is null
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
  left join gigs g on g.id = gp.gig_id and g.user_id = auth.uid()
  where gp.user_id = auth.uid()
    and gp.deleted_at is null
    and gp.pay_date >= p_start_date
    and gp.pay_date < p_end_date
    and coalesce(gp.gross_pay, 0) > 0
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
    round(coalesce(sum(net_pay) filter (where coalesce(net_pay, 0) > 0), 0), 2) net_recorded,
    count(*)::int payment_count,
    count(*) filter (where coalesce(net_pay, 0) > 0)::int net_complete_payments,
    count(distinct gig_id) filter (where gig_id is not null)::int paid_gigs
  from period_payment_rows
),
company_totals as (
  select gr.gig_company_id, coalesce(c.name, 'No company') company_name,
    round(sum(gr.period_gross), 2) gross,
    count(*)::int gig_count,
    sum(gr.days_worked)::int days_worked
  from gig_rows gr
  left join companies c on c.id = gr.gig_company_id and c.user_id = auth.uid()
  group by gr.gig_company_id, c.name
),
project_totals as (
  select gr.project_id, coalesce(p.title, 'No project') project_name,
    round(sum(gr.period_gross), 2) gross,
    count(*)::int gig_count,
    sum(gr.days_worked)::int days_worked
  from gig_rows gr
  left join projects p on p.id = gr.project_id and p.user_id = auth.uid()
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

CREATE OR REPLACE FUNCTION public.load_work_summary(p_start_date date DEFAULT NULL::date, p_end_date date DEFAULT NULL::date)
 RETURNS TABLE(gig_count integer, days_worked integer, project_count integer, member_since text, avg_per_day numeric, avg_per_gig numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  RETURN QUERY
  WITH gigs_in_range AS (
    SELECT g.*
    FROM public.gigs g
    WHERE g.user_id = auth.uid()
      AND g.active = true
      AND g.is_unpaid = false  -- ✅ Exclude unpaid gigs from earnings
      AND (
        p_start_date IS NULL
        OR EXISTS (
          SELECT 1
          FROM public.gig_dates gd
          WHERE gd.user_id = auth.uid()
            AND gd.gig_id = g.id
            AND gd.date >= p_start_date
            AND (p_end_date IS NULL OR gd.date < p_end_date)
        )
      )
  ),

  worked_days AS (
    SELECT COUNT(*) as total_days
    FROM public.gig_dates gd
    JOIN gigs_in_range g ON g.id = gd.gig_id
    WHERE gd.user_id = auth.uid()
      AND gd.status_for_day IN ('worked','paid')
      AND (p_start_date IS NULL OR gd.date >= p_start_date)
      AND (p_end_date IS NULL OR gd.date < p_end_date)
  ),

  unique_projects AS (
    SELECT COUNT(DISTINCT g.project_id) as total_projects
    FROM gigs_in_range g
    WHERE g.project_id IS NOT NULL
  ),

  -- ✅ NEW: Calculate total earnings
  total_earnings AS (
    SELECT
      COALESCE(SUM(
        CASE
          WHEN g.pay_type::text = 'flatRate' THEN
            COALESCE(g.pay_flat_rate, 0) + COALESCE((SELECT SUM(gd.bumps) FROM public.gig_dates gd WHERE gd.gig_id=g.id AND gd.user_id=auth.uid() AND gd.deleted_at IS NULL AND gd.status_for_day IN ('worked','paid') AND (p_start_date IS NULL OR gd.date>=p_start_date) AND (p_end_date IS NULL OR gd.date<p_end_date)),0)
          ELSE
            (
              SELECT COALESCE(SUM(
                public.calc_gig_date_gross_earned(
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
              ), 0)
              FROM public.gig_dates gd
              WHERE gd.gig_id = g.id
                AND gd.user_id = auth.uid()
                AND gd.status_for_day IN ('worked','paid')
                AND (p_start_date IS NULL OR gd.date >= p_start_date)
                AND (p_end_date IS NULL OR gd.date < p_end_date)
            )
        END
      ), 0) as total,
      -- ✅ Count gigs that have earnings (for avg per gig)
      COUNT(*) FILTER (
        WHERE
          (g.pay_type::text = 'flatRate' AND g.pay_flat_rate > 0)
          OR (g.pay_type::text != 'flatRate' AND (
            g.pay_hourly_rate > 0 OR g.pay_minimum_amount > 0
          ))
      ) as gigs_with_earnings
    FROM gigs_in_range g
  ),

  user_info AS (
    SELECT
      to_char(created_at, 'Mon ''YY') as member_date
    FROM auth.users
    WHERE id = auth.uid()
  )

  SELECT
    (SELECT COUNT(*)::INTEGER FROM gigs_in_range) as gig_count,
    (SELECT total_days::INTEGER FROM worked_days) as days_worked,
    (SELECT total_projects::INTEGER FROM unique_projects) as project_count,
    (SELECT member_date FROM user_info) as member_since,
    -- ✅ NEW: Avg earnings per day (total earnings / worked days)
    CASE
      WHEN (SELECT total_days FROM worked_days) > 0 THEN
        ROUND((SELECT total FROM total_earnings) / (SELECT total_days FROM worked_days), 2)
      ELSE
        NULL
    END as avg_per_day,
    -- ✅ NEW: Avg earnings per gig (total earnings / gigs with earnings)
    CASE
      WHEN (SELECT gigs_with_earnings FROM total_earnings) > 0 THEN
        ROUND((SELECT total FROM total_earnings) / (SELECT gigs_with_earnings FROM total_earnings), 2)
      ELSE
        NULL
    END as avg_per_gig;
END;
$function$;

CREATE OR REPLACE FUNCTION public.mcp_get_gig_financials(p_token text, p_gig_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid; g public.gigs; v_dates jsonb; v_gross numeric; v_paid numeric; v_date_sum numeric;
  v_worked int; v_bump_only int; v_issues jsonb := '[]'::jsonb;
begin
  v_user := public.mcp__auth(p_token);
  select * into g from public.gigs where id = p_gig_id and user_id = v_user and deleted_at is null;
  if g.id is null then
    return jsonb_build_object('error', 'gig_not_found', 'message', 'No gig with that id for this user.');
  end if;
  v_dates := public.mcp__gig_dates(g.id);
  v_gross := public.calculate_gig_earned_amount(g.id);
  select coalesce(sum(gp.gross_pay), 0) into v_paid from public.gig_payments gp
    where gp.gig_id = g.id and gp.user_id = v_user and gp.deleted_at is null;
  select coalesce(sum((d->>'earned')::numeric), 0) into v_date_sum from jsonb_array_elements(v_dates) d;
  select count(*) filter (where gd.status_for_day IN ('worked','paid')),
         count(*) filter (where gd.status_for_day IN ('worked','paid') and not coalesce(gd.base_pay_applies, true))
    into v_worked, v_bump_only
    from public.gig_dates gd where gd.gig_id = g.id and gd.user_id = v_user and gd.deleted_at is null;
  if round(v_date_sum, 2) is distinct from round(v_gross, 2) then
    v_issues := v_issues || jsonb_build_array(format('Sum of per-date earned (%s) differs from gig gross_earned (%s). Report gross_earned.', v_date_sum, v_gross));
  end if;
  return jsonb_build_object(
    'answer', 'The user earned ' || public.mcp__money(v_gross) || ' gross on "' || g.title || '"'
      || case when v_bump_only > 0 then '. ' || v_worked || ' worked days, ' || v_bump_only || ' additional-pay-only (base pay turned off)' else '' end
      || '. Report this number.',
    'assistant_instructions', public.mcp__assistant_guard(v_gross),
    'shortcut_is_wrong', public.mcp__shortcut_warning(g.pay_type::text, g.pay_flat_rate, v_worked, v_gross, v_bump_only),
    'id', g.id, 'title', g.title,
    'company', (select name from public.companies where id = g.gig_company_id),
    'payroll_company', (select name from public.companies where id = g.payroll_company_id),
    'project', (select title from public.projects where id = g.project_id),
    'status', g.status_overall, 'currency', coalesce(nullif(g.pay_currency, ''), 'USD'),
    'gross_earned', v_gross, 'received', v_paid, 'outstanding', round(v_gross - v_paid, 2),
    'worked_days', v_worked, 'bump_only_days', v_bump_only, 'dates', v_dates,
    'data_quality', case when jsonb_array_length(v_issues) > 0 then jsonb_build_object('status', 'warning', 'issues', v_issues) else jsonb_build_object('status', 'ok', 'issues', jsonb_build_array()) end,
    'definitions', jsonb_build_object(
      'answer', 'The sentence to tell the user.',
      'bump_only', 'Worked day with base pay turned off. Earns additional pay only. Not an error.',
      'dates.reason', 'Why that date earned what it did. Additional-pay-only days are intentional.'
    )
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.mcp_get_outstanding(p_token text, p_start date DEFAULT NULL::date, p_end date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid;
  v_start date;
  v_end_exclusive date;
  v_bucket text;
  v_insights jsonb;
  v_items jsonb := '[]'::jsonb;
  v_total numeric := 0;
  v_count int := 0;
  v_window boolean := p_start is not null or p_end is not null;
  v_scope text;
  v_attention record;
  v_year int;
begin
  v_user := public.mcp__auth(p_token);
  select * into v_attention from public.load_needs_attention();

  if v_window then
    select win.start_date, win.end_exclusive, win.bucket
      into v_start, v_end_exclusive, v_bucket
    from public.mcp__window_exclusive(p_start, p_end) win;
    v_insights := public.load_insights_overview(v_start, v_end_exclusive, v_bucket);
    v_items := coalesce(v_insights->'outstanding_items', '[]'::jsonb);
    v_total := coalesce((v_insights->>'outstanding')::numeric, 0);
    v_count := coalesce((v_insights->>'outstanding_gigs')::int, 0);
    if p_start is not null
      and p_end is not null
      and p_start = date_trunc('year', p_start)::date
      and p_end = (date_trunc('year', p_start) + interval '1 year' - interval '1 day')::date
    then
      v_year := extract(year from p_start)::int;
      v_scope := 'calendar year ' || v_year::text;
    else
      v_scope := coalesce(p_start::text, 'the beginning') || ' through ' || coalesce(p_end::text, 'today');
    end if;
  else
    select coalesce(jsonb_agg(item order by (item->>'outstanding')::numeric desc), '[]'::jsonb),
           coalesce(sum((item->>'outstanding')::numeric), 0),
           count(*)::int
    into v_items, v_total, v_count
    from (
      select jsonb_build_object(
        'gig_id', g.id,
        'title', g.title,
        'worked_date', (
          select min(gd.date)
          from public.gig_dates gd
          where gd.gig_id = g.id
            and gd.user_id = v_user
            and gd.deleted_at is null
            and gd.status_for_day IN ('worked','paid')
        ),
        'earned', public.calculate_gig_earned_amount(g.id),
        'received', coalesce(pt.total_paid, 0),
        'outstanding', round(public.calculate_gig_earned_amount(g.id) - coalesce(pt.total_paid, 0), 2)
      ) as item
      from public.gigs g
      left join lateral (
        select coalesce(sum(gp.gross_pay), 0) as total_paid
        from public.gig_payments gp
        where gp.gig_id = g.id
          and gp.user_id = v_user
          and gp.deleted_at is null
      ) pt on true
      where g.user_id = v_user
        and g.active = true
        and g.deleted_at is null
        and coalesce(g.is_unpaid, false) = false
        and public.calculate_gig_earned_amount(g.id) > coalesce(pt.total_paid, 0)
    ) due;
    v_scope := 'all-time';
  end if;

  return jsonb_build_object(
    'answer',
      'The user has ' || public.mcp__money(v_total)
      || ' outstanding from ' || v_count::text || ' gig'
      || case when v_count = 1 then '' else 's' end
      || ' (' || v_scope || '). Report this number. Do not recalculate it.',
    'assistant_instructions',
      'Report ' || public.mcp__money(v_total) || ' outstanding. '
      || 'That number is final. Use items[].outstanding; do not recompute from rates. '
      || case when v_window
           then 'This window matches Insights for the same dates. Additional-pay-only days earn additional pay only.'
           else 'This is all-time, matching Payments / Today — not a calendar year. For Insights Year YYYY pass start_date=YYYY-01-01 and end_date=YYYY-12-31.'
         end,
    'matches_screen', case when v_window then 'insights' else 'payments_all_time' end,
    'currency', 'USD',
    'scope', case when v_window then 'window' else 'all_time' end,
    'start_date', p_start,
    'end_date', p_end,
    'outstanding', round(v_total, 2),
    'outstanding_gigs', v_count,
    'items', coalesce(v_items, '[]'::jsonb),
    'payments_due_count', v_attention.payments_due_count,
    'payments_due_amount_all_time', v_attention.payments_due_amount,
    'missing_payment_count', v_attention.missing_payment_count,
    'missing_dates_count', v_attention.missing_dates_count,
    'definitions', jsonb_build_object(
      'answer', 'The sentence to tell the user. Use this dollar amount.',
      'outstanding', 'Earned minus received. Additional-pay-only worked days earn additional pay only, not the day/flat/hourly/guarantee rate.',
      'items', 'Gigs that still have remaining pay. Quote title + outstanding. Do not reconstruct.',
      'matches_screen', 'insights = Insights for the dates. payments_all_time = Payments outstanding / Today.',
      'payments_due_amount_all_time', 'All-time payments-due total. Ignore this when scope is window; use outstanding instead.'
    )
  );
end;
$function$;
