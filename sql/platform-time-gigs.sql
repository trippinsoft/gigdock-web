-- Keep accepted engagements intact. A lightweight gig uses its own project link,
-- without reserving a project or inventing a customer.
ALTER TABLE platform.freelance_engagements
 ADD COLUMN time_origin boolean NOT NULL DEFAULT false,
 ALTER COLUMN project_id DROP NOT NULL, ALTER COLUMN client_id DROP NOT NULL,
 DROP CONSTRAINT freelance_pricing_model,
 ADD CONSTRAINT freelance_pricing_model CHECK (
  (time_origin AND project_id IS NULL AND fixed_fee IS NULL AND hourly_rate IS NOT NULL AND hourly_rate>=0)
  OR (NOT time_origin AND project_id IS NOT NULL AND client_id IS NOT NULL AND
    ((fixed_fee IS NOT NULL AND hourly_rate IS NULL) OR
     (fixed_fee IS NULL AND hourly_rate IS NOT NULL AND hourly_rate>0))));
ALTER TABLE platform.freelance_timers ADD COLUMN capture_options jsonb;

-- GigTrack can fill missing terms on a time-created gig. Never reprice an accepted rate.
CREATE OR REPLACE FUNCTION platform.guard_freelance_terms()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE e platform.freelance_engagements;
BEGIN
 IF (new.pay_type,new.pay_flat_rate,new.pay_hourly_rate,new.is_unpaid,new.project_id,new.gig_company_id)
    IS NOT DISTINCT FROM (old.pay_type,old.pay_flat_rate,old.pay_hourly_rate,old.is_unpaid,old.project_id,old.gig_company_id)
 THEN RETURN new; END IF;
 SELECT * INTO e FROM platform.freelance_engagements WHERE work_id=old.id FOR UPDATE;
 IF NOT FOUND THEN RETURN new; END IF;
 IF NOT e.time_origin OR new.pay_type IS DISTINCT FROM old.pay_type
    OR new.pay_flat_rate IS DISTINCT FROM old.pay_flat_rate OR new.is_unpaid IS DISTINCT FROM old.is_unpaid
    OR (old.gig_company_id IS NOT NULL AND new.gig_company_id IS DISTINCT FROM old.gig_company_id)
    OR new.pay_hourly_rate IS NULL OR new.pay_hourly_rate NOT BETWEEN 0 AND 1000000
    OR round(new.pay_hourly_rate,2)<>new.pay_hourly_rate
    OR (e.hourly_rate>0 AND new.pay_hourly_rate<>e.hourly_rate)
 THEN RAISE EXCEPTION 'Accepted engagement terms are fixed' USING ERRCODE='22023'; END IF;
 UPDATE platform.freelance_engagements SET hourly_rate=new.pay_hourly_rate,client_id=new.gig_company_id WHERE work_id=old.id;
 RETURN new;
END $$;
CREATE OR REPLACE FUNCTION platform.list_freelance(actor uuid,p_work_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(rows) ORDER BY rows.accepted_on DESC,rows.work_id),'[]'::jsonb) FROM (
    SELECT e.work_id,coalesce(e.project_id,g.project_id) AS project_id,g.title,coalesce(c.name,'No client') AS client,e.fixed_fee,e.scope,e.accepted_on,e.completed_on,
      f.gross_earned,f.total_paid,greatest(f.remaining,0) AS earned_outstanding,
      expenses.amount AS expenses,
      CASE WHEN expenses.amount IS NOT NULL THEN f.gross_earned-expenses.amount END AS estimated_profit,
      CASE WHEN i.work_id IS NOT NULL THEN to_jsonb(i) || jsonb_build_object(
        'balance',greatest(i.amount-f.total_paid,0),'credit',greatest(f.total_paid-i.amount,0),
        'status',CASE WHEN i.issued_at IS NULL THEN 'draft' WHEN f.total_paid>=i.amount THEN 'paid'
                     WHEN f.total_paid>0 THEN 'partially_paid' ELSE 'issued' END,
        'overdue',i.issued_at IS NOT NULL AND i.due_date<current_date AND i.amount>f.total_paid
      ) END AS invoice,
      CASE WHEN p_work_id IS NOT NULL THEN coalesce((
        SELECT jsonb_agg(to_jsonb(t) ORDER BY t.worked_on DESC,t.id)
        FROM platform.freelance_time t WHERE t.work_id=e.work_id
      ),'[]'::jsonb) END AS time_entries
    FROM platform.freelance_engagements e
    JOIN public.gigs g ON g.id=e.work_id AND g.user_id=e.user_id
    LEFT JOIN public.companies c ON c.id=e.client_id AND c.user_id=e.user_id
    CROSS JOIN LATERAL platform.work_financials(e.user_id,e.work_id) f
    LEFT JOIN platform.freelance_invoices i ON i.work_id=e.work_id
    LEFT JOIN LATERAL (
      SELECT CASE WHEN public.can_use_expenses_mileage() THEN coalesce(sum(x.amount),0) END AS amount
      FROM public.work_expenses x WHERE x.gig_id=e.work_id AND x.user_id=e.user_id AND x.deleted_at IS NULL
    ) expenses ON true
    WHERE (e.client_id IS NULL OR c.id IS NOT NULL) AND e.user_id=actor AND g.deleted_at IS NULL AND (p_work_id IS NULL OR e.work_id=p_work_id)
  ) rows
$$;
CREATE FUNCTION platform.can_attach_time(g public.gigs) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT NOT (g.pay_type IS DISTINCT FROM 'hourly' OR coalesce(g.is_unpaid,false) OR g.pay_hourly_rate IS NULL
      OR g.pay_hourly_rate NOT BETWEEN 0 AND 1000000 OR g.pay_hourly_rate<>round(g.pay_hourly_rate,2)
      OR coalesce(g.pay_currency,'USD')<>'USD'
      OR EXISTS(SELECT FROM public.gig_dates d WHERE d.gig_id=g.id AND
        (d.deleted_at IS NOT NULL OR d.status_for_day IS DISTINCT FROM 'booked' OR coalesce(d.hours_total,0)<>0 OR NOT d.base_pay_applies))
)
$$;
REVOKE ALL ON FUNCTION platform.can_attach_time(public.gigs) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.platform_time_choices() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',g.id,'title',g.title,'date',g.start_date,'rate',g.pay_hourly_rate)
 ORDER BY g.start_date DESC,g.id),'[]'::jsonb)
 FROM public.gigs g WHERE g.user_id=auth.uid() AND g.deleted_at IS NULL AND g.active
 AND public.platform_can_access_workspace() AND platform.can_attach_time(g)
 AND NOT EXISTS(SELECT FROM platform.freelance_engagements e WHERE e.work_id=g.id)
$$;
REVOKE ALL ON FUNCTION public.platform_time_choices() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_time_choices() TO authenticated;

-- Save and attach in one transaction. Use the existing timer, ledger, and
-- personal-time assignment so only the canonical day trigger projects hours.
CREATE FUNCTION public.platform_capture_time(
 p_key text,p_action text,p_day date DEFAULT NULL,p_minutes integer DEFAULT NULL,
 p_billable boolean DEFAULT false,p_notes text DEFAULT '',p_started timestamptz DEFAULT NULL,
 p_work uuid DEFAULT NULL,p_rate numeric DEFAULT NULL,p_client uuid DEFAULT NULL,
 p_project uuid DEFAULT NULL,p_role text DEFAULT NULL,p_entry uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); prior jsonb; result jsonb; entry uuid;
 opts jsonb:=jsonb_build_object('work',p_work,'rate',p_rate,'client',p_client,'project',p_project,'role',p_role);
 g public.gigs; t platform.freelance_time; title text; target uuid;
BEGIN
 IF actor IS NULL OR public.platform_can_access_workspace() IS NOT TRUE THEN RAISE insufficient_privilege; END IF;
 IF p_action IS NULL OR p_action NOT IN ('save','start','stop','cancel','attach') THEN RAISE invalid_parameter_value; END IF;
 prior:=platform.begin_work_request(actor,'capture_time',p_key,jsonb_build_array(p_action,p_day,p_minutes,p_billable,p_notes,p_started,opts,p_entry));
 IF prior IS NOT NULL THEN RETURN prior; END IF;
 IF p_action='stop' THEN
   SELECT capture_options INTO STRICT opts FROM platform.freelance_timers
    WHERE user_id=actor AND started_at=p_started AND work_id IS NULL FOR UPDATE;
   p_work:=(opts->>'work')::uuid; p_rate:=(opts->>'rate')::numeric;
   p_client:=(opts->>'client')::uuid; p_project:=(opts->>'project')::uuid; p_role:=opts->>'role';
 END IF;
 IF p_work IS NOT NULL AND num_nonnulls(p_rate,p_client,p_project,p_role)>0 THEN RAISE invalid_parameter_value; END IF;
 IF p_rate IS NOT NULL AND (p_rate NOT BETWEEN 0 AND 1000000 OR p_rate<>round(p_rate,2)) THEN RAISE invalid_parameter_value; END IF;
 IF p_client IS NOT NULL AND NOT EXISTS(SELECT FROM public.companies WHERE id=p_client AND user_id=actor AND kind='gig')
 OR p_project IS NOT NULL AND NOT EXISTS(SELECT FROM public.projects WHERE id=p_project AND user_id=actor)
 OR p_role IS NOT NULL AND NOT EXISTS(SELECT FROM public.work_roles_catalog WHERE role_key=p_role AND is_active)
 THEN RAISE insufficient_privilege; END IF;
 IF p_work IS NOT NULL THEN
   SELECT * INTO g FROM public.gigs WHERE id=p_work AND user_id=actor AND deleted_at IS NULL AND active FOR UPDATE;
   IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
   IF p_action='start' AND NOT EXISTS(SELECT FROM platform.freelance_engagements WHERE work_id=p_work AND user_id=actor AND (time_origin OR accepted_on<=p_day))
      AND platform.can_attach_time(g) IS NOT TRUE THEN RAISE invalid_parameter_value; END IF;
 END IF;
 IF p_action='attach' THEN
   entry:=p_entry;
 ELSE
   result:=public.platform_personal_time_action(gen_random_uuid()::text,p_action,p_day,p_minutes,p_billable,p_notes,NULL,NULL,p_started);
   IF p_action='start' THEN
     UPDATE platform.freelance_timers SET capture_options=opts WHERE user_id=actor;
   END IF;
   IF p_action IN ('start','cancel') THEN RETURN platform.finish_work_request(actor,'capture_time',p_key,result); END IF;
   entry:=(result->>'entry')::uuid;
 END IF;
 SELECT * INTO STRICT t FROM platform.freelance_time WHERE id=entry AND standalone_owner=actor FOR UPDATE;
 target:=p_work;
 IF target IS NULL THEN
   title:=coalesce(nullif(left(btrim(t.notes),200),''),'Work on '||to_char(t.worked_on,'YYYY-MM-DD'));
   target:=(public.platform_create_work(gen_random_uuid()::text,title,t.worked_on,p_role,coalesce(p_rate,0))->>'work_id')::uuid;
   UPDATE public.gigs SET gig_company_id=p_client,project_id=p_project,is_unpaid=false,pay_currency='USD'
    WHERE id=target AND user_id=actor RETURNING * INTO STRICT g;
 END IF;
 IF NOT EXISTS(SELECT FROM platform.freelance_engagements WHERE work_id=target AND user_id=actor) THEN
   -- Do not project over legacy hours or special compensation.
   IF platform.can_attach_time(g) IS NOT TRUE
   THEN RAISE EXCEPTION 'Gig already has work dates or special terms' USING ERRCODE='22023'; END IF;
   INSERT INTO platform.freelance_engagements(work_id,user_id,client_id,hourly_rate,scope,accepted_on,time_origin)
    VALUES(target,actor,g.gig_company_id,g.pay_hourly_rate,g.title,least(g.start_date,t.worked_on),true);
 END IF;
 UPDATE platform.freelance_engagements SET accepted_on=t.worked_on
 WHERE work_id=target AND time_origin AND accepted_on>t.worked_on;
 PERFORM public.platform_personal_time_action(gen_random_uuid()::text,'assign',p_entry=>entry,p_project=>target);
 RETURN platform.finish_work_request(actor,'capture_time',p_key,jsonb_build_object('entry',entry,'work_id',target));
END $$;
REVOKE ALL ON FUNCTION public.platform_capture_time(text,text,date,integer,boolean,text,timestamptz,uuid,numeric,uuid,uuid,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_capture_time(text,text,date,integer,boolean,text,timestamptz,uuid,numeric,uuid,uuid,text,uuid) TO authenticated;

-- Complete missing terms from either Time Tracker or Invoicing.
CREATE FUNCTION public.platform_complete_time_terms(p_key text,p_work uuid,p_client uuid,p_rate numeric,p_name text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); prior jsonb; g public.gigs;
BEGIN
 IF actor IS NULL OR public.platform_can_access_workspace() IS NOT TRUE THEN RAISE insufficient_privilege; END IF;
 prior:=platform.begin_work_request(actor,'time_terms',p_key,jsonb_build_array(p_work,p_client,p_rate,p_name));
 IF prior IS NOT NULL THEN RETURN prior; END IF;
 SELECT * INTO STRICT g FROM public.gigs WHERE id=p_work AND user_id=actor AND deleted_at IS NULL FOR UPDATE;
 IF NOT EXISTS(SELECT FROM platform.freelance_engagements WHERE user_id=actor AND work_id=p_work AND time_origin)
 THEN RAISE insufficient_privilege; END IF;
 IF p_client IS NOT NULL AND NOT EXISTS(SELECT FROM public.companies WHERE user_id=actor AND id=p_client AND kind='gig')
 THEN RAISE insufficient_privilege; END IF;
 IF p_name IS NOT NULL THEN
   IF p_client IS NOT NULL OR g.gig_company_id IS NOT NULL THEN RAISE invalid_parameter_value; END IF;
   p_client:=(public.platform_create_client(gen_random_uuid()::text,p_name)->>'client_id')::uuid;
 END IF;
 UPDATE public.gigs SET gig_company_id=coalesce(p_client,g.gig_company_id),pay_hourly_rate=coalesce(p_rate,g.pay_hourly_rate)
 WHERE id=p_work AND user_id=actor;
 RETURN platform.finish_work_request(actor,'time_terms',p_key,jsonb_build_object('work_id',p_work));
END $$;
REVOKE ALL ON FUNCTION public.platform_complete_time_terms(text,uuid,uuid,numeric,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_complete_time_terms(text,uuid,uuid,numeric,text) TO authenticated;

-- Zero is a pending rate, never a billable price. Apply to all invoice paths.
CREATE FUNCTION platform.require_time_terms() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT FROM platform.freelance_engagements WHERE work_id=new.work_id AND time_origin AND (hourly_rate=0 OR client_id IS NULL))
 THEN RAISE EXCEPTION 'Set the client and hourly rate before invoicing' USING ERRCODE='22023'; END IF;
 RETURN new;
END $$;
REVOKE ALL ON FUNCTION platform.require_time_terms() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER require_time_terms BEFORE INSERT ON platform.billing_invoices
FOR EACH ROW EXECUTE FUNCTION platform.require_time_terms();
