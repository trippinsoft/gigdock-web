create function public.platform_week_time(p_start date) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(r) order by r.worked_on desc,r.id),'[]'::jsonb)
 from (
   select t.id,t.worked_on,t.minutes,t.notes,t.billable,t.work_id,g.title,c.name as client,
     case when b.issued_at is not null then 'Billed' when b.id is not null then 'In draft'
       when t.billable then 'Unbilled' else 'Nonbillable' end as state
   from platform.freelance_time t
   left join platform.freelance_engagements e on e.work_id=t.work_id and e.user_id=auth.uid()
   left join public.gigs g on g.id=e.work_id and g.user_id=auth.uid() and g.deleted_at is null
   left join public.companies c on c.id=e.client_id and c.user_id=auth.uid()
   left join platform.billing_lines l on l.time_id=t.id and not l.released
   left join platform.billing_invoices b on b.id=l.invoice_id
   where t.worked_on>=p_start and t.worked_on<p_start+7
     and (g.id is not null or t.standalone_owner=auth.uid())
 ) r where public.platform_can_access_workspace()
$$;
revoke all on function public.platform_week_time(date) from public,anon;
grant execute on function public.platform_week_time(date) to authenticated;
