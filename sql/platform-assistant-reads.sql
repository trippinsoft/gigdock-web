-- Share the original MCP read implementations with signed-in Workspace users.

CREATE FUNCTION platform.assistant_get_earnings(p_start date,p_end date)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
declare
  v_window boolean := p_start is not null or p_end is not null;
  v_start date;
  v_end_exclusive date;
  v_bucket text;
  v_insights jsonb;
  v_gross numeric;
  v_received numeric;
  v_outstanding numeric;
  v_days int;
  v_gigs int;
  v_avg numeric;
  v_scope text;
  v_year int;
  e record;
  v_work record;
begin

  if v_window then
    select win.start_date, win.end_exclusive, win.bucket
      into v_start, v_end_exclusive, v_bucket
    from public.mcp__window_exclusive(p_start, p_end) win;
    v_insights := public.load_insights_overview(v_start, v_end_exclusive, v_bucket);
    v_gross := coalesce((v_insights->>'gross_earned')::numeric, 0);
    v_received := coalesce((v_insights->>'received')::numeric, 0);
    v_outstanding := coalesce((v_insights->>'outstanding')::numeric, 0);
    v_days := coalesce((v_insights->>'days_worked')::int, 0);
    v_gigs := coalesce((v_insights->>'gigs_worked')::int, 0);
    v_avg := coalesce((v_insights->>'average_per_work_day')::numeric, 0);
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

    return jsonb_build_object(
      'answer', 'The user earned ' || public.mcp__money(v_gross) || ' gross (' || v_scope || '). Report this number. Do not recalculate it.',
      'assistant_instructions', public.mcp__assistant_guard(v_gross)
        || ' This matches Insights for the same dates.',
      'matches_screen', 'insights',
      'currency', 'USD',
      'start_date', p_start,
      'end_date', p_end,
      'gross_earned', v_gross,
      'received', v_received,
      'outstanding', v_outstanding,
      'gig_count', v_gigs,
      'days_worked', v_days,
      'avg_per_day', v_avg,
      'definitions', jsonb_build_object(
        'gross_earned', 'Insights gross for this window. Worked dates only. Additional-pay-only days earn additional pay only. Do not recompute.',
        'received', 'Payments recorded in this window. Can include pay for earlier work.',
        'outstanding', 'Period earned minus all-time received on those gigs. Same as Insights Outstanding.',
        'matches_screen', 'insights = Insights Year/Month for these dates.'
      )
    );
  end if;

  select * into e from public.load_earnings_summary(null, null);
  select * into v_work from public.load_work_summary(null, null);
  return jsonb_build_object(
    'answer', 'The user earned ' || public.mcp__money(e.gross_earned) || ' gross all-time. Report this number. Do not recalculate it.',
    'assistant_instructions', public.mcp__assistant_guard(e.gross_earned)
      || ' This is all-time, matching the Today screen totals — not Insights for a year.',
    'matches_screen', 'today_all_time',
    'currency', 'USD',
    'start_date', null,
    'end_date', null,
    'gross_earned', e.gross_earned,
    'received', e.total_paid,
    'outstanding', e.remaining,
    'received_percent', e.received_percent,
    'gig_count', e.gig_count,
    'days_worked', v_work.days_worked,
    'avg_per_day', v_work.avg_per_day,
    'avg_per_gig', v_work.avg_per_gig,
    'definitions', jsonb_build_object(
      'gross_earned', 'All-time earned from worked dates. Same as Today.',
      'outstanding', 'All-time earned minus all-time received.',
      'matches_screen', 'today_all_time = Today header, not Insights Year.'
    )
  );
end;
$function$;
REVOKE ALL ON FUNCTION platform.assistant_get_earnings(date,date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.mcp_get_earnings(p_token text, p_start date DEFAULT NULL::date, p_end date DEFAULT NULL::date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.mcp__auth(p_token);
  RETURN platform.assistant_get_earnings(p_start,p_end);
END;
$function$;

CREATE FUNCTION platform.assistant_get_earnings_by_company(p_company text,p_start date,p_end date)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
declare
  v_user uuid; v_q text := nullif(btrim(coalesce(p_company, '')), '');
  v_gigs jsonb; v_gross numeric := 0; v_paid numeric := 0; v_worked int := 0; v_bump int := 0;
begin
  v_user := auth.uid();
  if v_q is null or char_length(v_q) < 2 then
    return jsonb_build_object('error', 'company_required', 'message', 'Pass a company name, casting director, or gig title (at least 2 characters).');
  end if;
  with matched as (
    select g.id, g.title, gc.name as company, pc.name as payroll_company, pr.title as project,
      case when gc.name ilike '%'||v_q||'%' then 'company' when pc.name ilike '%'||v_q||'%' then 'payroll_company' else 'title' end as matched_on,
      dt.dates,
      coalesce((select sum((d->>'earned')::numeric) from jsonb_array_elements(dt.dates) d), 0) as gross_earned,
      (select count(*)::int from jsonb_array_elements(dt.dates) d where (d->>'earns')::boolean) as worked_days,
      (select count(*)::int from jsonb_array_elements(dt.dates) d where coalesce((d->>'bump_only')::boolean, false)) as bump_only_days,
      (select coalesce(sum(gp.gross_pay), 0) from public.gig_payments gp
        where gp.gig_id = g.id and gp.user_id = v_user and gp.deleted_at is null
          and (p_start is null or gp.pay_date >= p_start) and (p_end is null or gp.pay_date <= p_end)) as received,
      public.mcp__shortcut_warning(
        g.pay_type::text, g.pay_flat_rate,
        (select count(*)::int from jsonb_array_elements(dt.dates) d where (d->>'earns')::boolean),
        coalesce((select sum((d->>'earned')::numeric) from jsonb_array_elements(dt.dates) d), 0),
        (select count(*)::int from jsonb_array_elements(dt.dates) d where coalesce((d->>'bump_only')::boolean, false))
      ) as shortcut_is_wrong
    from public.gigs g
    left join public.companies gc on gc.id = g.gig_company_id
    left join public.companies pc on pc.id = g.payroll_company_id
    left join public.projects pr on pr.id = g.project_id
    left join lateral (select public.mcp__gig_dates(g.id, p_start, p_end) as dates) dt on true
    where g.user_id = v_user and g.active = true and g.deleted_at is null
      and (coalesce(gc.name,'') ilike '%'||v_q||'%' or coalesce(pc.name,'') ilike '%'||v_q||'%' or g.title ilike '%'||v_q||'%')
  ), in_window as (
    select * from matched m where (p_start is null and p_end is null) or jsonb_array_length(m.dates) > 0
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', iw.id, 'title', iw.title, 'company', iw.company, 'payroll_company', iw.payroll_company,
      'project', iw.project, 'matched_on', iw.matched_on, 'gross_earned', iw.gross_earned,
      'received', iw.received, 'outstanding', round(iw.gross_earned - iw.received, 2),
      'worked_days', iw.worked_days, 'bump_only_days', iw.bump_only_days,
      'shortcut_is_wrong', iw.shortcut_is_wrong, 'dates', iw.dates
    ) order by iw.title), '[]'::jsonb),
    coalesce(sum(iw.gross_earned), 0), coalesce(sum(iw.received), 0),
    coalesce(sum(iw.worked_days), 0)::int, coalesce(sum(iw.bump_only_days), 0)::int
  into v_gigs, v_gross, v_paid, v_worked, v_bump from in_window iw;

  return jsonb_build_object(
    'answer', case when jsonb_array_length(coalesce(v_gigs,'[]'::jsonb)) = 0 then 'No gigs matched "'||v_q||'".'
      else 'The user earned '||public.mcp__money(v_gross)||' gross from "'||v_q||'"'
        || case when p_start is not null or p_end is not null then ' in this window' else '' end
        || case when v_bump > 0 then '. '||v_worked||' worked days, '||v_bump||' additional-pay-only (base pay turned off)' else '' end
        || '. Report this number. Do not recalculate it.' end,
    'assistant_instructions', case when jsonb_array_length(coalesce(v_gigs,'[]'::jsonb))=0 then null else public.mcp__assistant_guard(v_gross) end,
    'shortcut_is_wrong', (select g->>'shortcut_is_wrong' from jsonb_array_elements(coalesce(v_gigs,'[]'::jsonb)) g where nullif(g->>'shortcut_is_wrong','') is not null limit 1),
    'query', v_q, 'currency', 'USD', 'start_date', p_start, 'end_date', p_end,
    'gross_earned', v_gross, 'received', v_paid, 'outstanding', round(v_gross - v_paid, 2),
    'worked_days', v_worked, 'bump_only_days', v_bump,
    'gig_count', jsonb_array_length(coalesce(v_gigs,'[]'::jsonb)), 'gigs', coalesce(v_gigs,'[]'::jsonb),
    'definitions', jsonb_build_object(
      'bump_only', 'Worked day with base pay turned off. Earns additional pay only. Not an error.',
      'dates.reason', 'Why that date earned what it did. Additional-pay-only days are intentional.'
    )
  );
end;
$function$;
REVOKE ALL ON FUNCTION platform.assistant_get_earnings_by_company(text,date,date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.mcp_get_earnings_by_company(p_token text, p_company text, p_start date DEFAULT NULL::date, p_end date DEFAULT NULL::date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.mcp__auth(p_token);
  RETURN platform.assistant_get_earnings_by_company(p_company,p_start,p_end);
END;
$function$;

CREATE FUNCTION platform.assistant_get_gig_financials(p_gig_id uuid)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
declare
  v_user uuid; g public.gigs; v_dates jsonb; v_gross numeric; v_paid numeric; v_date_sum numeric;
  v_worked int; v_bump_only int; v_issues jsonb := '[]'::jsonb;
begin
  v_user := auth.uid();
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
REVOKE ALL ON FUNCTION platform.assistant_get_gig_financials(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.mcp_get_gig_financials(p_token text, p_gig_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.mcp__auth(p_token);
  RETURN platform.assistant_get_gig_financials(p_gig_id);
END;
$function$;

CREATE FUNCTION platform.assistant_list_gigs(p_filter text,p_search text)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
declare
  v jsonb;
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if p_filter is not null and p_filter not in ('payments_due', 'missing_payment', 'missing_dates') then
    raise exception 'invalid_filter';
  end if;

  select coalesce(jsonb_agg(item order by sort_at desc nulls last), '[]'::jsonb)
  into v
  from (
    select
      public.mcp__gig_discovery(g) as item,
      g.updated_at as sort_at
    from public.gigs g
    left join public.companies gc on gc.id = g.gig_company_id
    left join public.companies pc on pc.id = g.payroll_company_id
    left join public.projects pr on pr.id = g.project_id
    left join lateral (
      select coalesce(sum(gp.gross_pay), 0) as total_paid
      from public.gig_payments gp
      where gp.gig_id = g.id
        and gp.user_id = auth.uid()
        and gp.deleted_at is null
    ) pt on true
    left join lateral (
      select count(*)::int as date_count
      from public.gig_dates gd
      where gd.gig_id = g.id
        and gd.user_id = auth.uid()
        and gd.deleted_at is null
    ) dc on true
    where g.user_id = auth.uid()
      and g.active = true
      and g.deleted_at is null
      and (
        v_search is null
        or g.title ilike '%' || v_search || '%'
        or coalesce(gc.name, '') ilike '%' || v_search || '%'
        or coalesce(pc.name, '') ilike '%' || v_search || '%'
        or coalesce(pr.title, '') ilike '%' || v_search || '%'
      )
      and (
        p_filter is null
        or (
          p_filter = 'payments_due'
          and coalesce(g.is_unpaid, false) = false
          and public.calculate_gig_earned_amount(g.id) > coalesce(pt.total_paid, 0)
        )
        or (
          p_filter = 'missing_payment'
          and coalesce(g.is_unpaid, false) = false
          and (
            g.pay_type is null
            or (g.pay_type::text in ('flatRate', 'dayRate') and coalesce(g.pay_flat_rate, 0) = 0)
            or (g.pay_type::text = 'hourly' and coalesce(g.pay_hourly_rate, 0) = 0)
            or (
              g.pay_type::text = 'guaranteedMin'
              and (coalesce(g.pay_minimum_amount, 0) = 0 or coalesce(g.pay_minimum_hours, 0) = 0)
            )
          )
        )
        or (p_filter = 'missing_dates' and dc.date_count = 0)
      )
  ) listed;

  return jsonb_build_object(
    'gigs', coalesce(v, '[]'::jsonb),
    'note', 'Discovery only. gross_earned is authoritative. Do not calculate pay from dates or pay_type. For a company total use get_earnings_by_company. For one gig use get_gig_financials. Only dates with earns=true (status worked) generate earnings.'
  );
end;
$function$;
REVOKE ALL ON FUNCTION platform.assistant_list_gigs(text,text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.mcp_list_gigs(p_token text, p_filter text DEFAULT NULL::text, p_search text DEFAULT NULL::text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.mcp__auth(p_token);
  RETURN platform.assistant_list_gigs(p_filter,p_search);
END;
$function$;

CREATE FUNCTION platform.assistant_get_outstanding(p_start date,p_end date)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public'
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
  v_user := auth.uid();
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
REVOKE ALL ON FUNCTION platform.assistant_get_outstanding(date,date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.mcp_get_outstanding(p_token text, p_start date DEFAULT NULL::date, p_end date DEFAULT NULL::date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.mcp__auth(p_token);
  RETURN platform.assistant_get_outstanding(p_start,p_end);
END;
$function$;

CREATE FUNCTION public.platform_assistant_read(
  p_operation text, p_start date DEFAULT NULL, p_end date DEFAULT NULL,
  p_company text DEFAULT NULL, p_gig_id uuid DEFAULT NULL,
  p_filter text DEFAULT NULL, p_search text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  IF NOT platform.has_pilot_access(auth.uid()) THEN
    RAISE EXCEPTION 'Workspace access denied' USING ERRCODE='42501';
  END IF;
  CASE p_operation
    WHEN 'get_earnings' THEN RETURN platform.assistant_get_earnings(p_start,p_end);
    WHEN 'get_earnings_by_company' THEN RETURN platform.assistant_get_earnings_by_company(p_company,p_start,p_end);
    WHEN 'get_gig_financials' THEN RETURN platform.assistant_get_gig_financials(p_gig_id);
    WHEN 'list_gigs' THEN RETURN platform.assistant_list_gigs(p_filter,p_search);
    WHEN 'get_outstanding' THEN RETURN platform.assistant_get_outstanding(p_start,p_end);
    ELSE RAISE EXCEPTION 'Unsupported read' USING ERRCODE='22023';
  END CASE;
END;
$function$;
REVOKE ALL ON FUNCTION public.platform_assistant_read(text,date,date,text,uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_assistant_read(text,date,date,text,uuid,text,text) TO authenticated;
