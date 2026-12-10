CREATE OR REPLACE FUNCTION public.platform_update_work(p_request_key text,p_work_id uuid,p_fields jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  fields public.gigs := jsonb_populate_record(NULL::public.gigs,p_fields);
  response jsonb;
  was_active boolean;
BEGIN
  IF btrim(fields.title) IS NULL OR btrim(fields.title)='' OR fields.is_unpaid IS NULL THEN
    RAISE EXCEPTION 'A title and pay status are required.' USING ERRCODE='22023';
  END IF;
  response := platform.begin_work_request(actor,'update_work',p_request_key,
    jsonb_build_object('work_id',p_work_id,'fields',p_fields));
  IF response IS NOT NULL THEN RETURN response; END IF;
  SELECT active INTO was_active FROM public.gigs
    WHERE id=p_work_id AND user_id=actor AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Work unavailable' USING ERRCODE='42501'; END IF;
  IF NOT was_active AND NOT EXISTS (
    SELECT 1 FROM public.gig_dates WHERE gig_id=p_work_id AND user_id=actor AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Add and save at least one gig date before saving the gig.' USING ERRCODE='22023';
  END IF;
  IF p_fields ? 'primary_role_key' AND fields.primary_role_key IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.work_roles_catalog r WHERE r.role_key=fields.primary_role_key AND r.is_active)
    AND NOT EXISTS (SELECT 1 FROM public.gigs g WHERE g.id=p_work_id AND g.primary_role_key=fields.primary_role_key)
  THEN RAISE EXCEPTION 'Invalid work role' USING ERRCODE='22023'; END IF;
  UPDATE public.gigs SET primary_role_key=CASE WHEN p_fields ? 'primary_role_key' THEN fields.primary_role_key ELSE primary_role_key END, title=btrim(fields.title), location=fields.location, notes=fields.notes,
    pay_type=fields.pay_type, pay_minimum_amount=fields.pay_minimum_amount,
    pay_minimum_hours=fields.pay_minimum_hours, pay_hourly_rate=fields.pay_hourly_rate,
    pay_flat_rate=fields.pay_flat_rate, ot_multiplier=fields.ot_multiplier, bump_rate=fields.bump_rate,
    pay_currency='USD', is_unpaid=fields.is_unpaid, gig_company_id=fields.gig_company_id,
    payroll_company_id=fields.payroll_company_id, project_id=fields.project_id, active=true
    WHERE id=p_work_id AND user_id=actor;
  RETURN platform.finish_work_request(actor,'update_work',p_request_key,jsonb_build_object('work_id',p_work_id));
END
$$;

CREATE OR REPLACE FUNCTION platform.outstanding_work(actor uuid, after_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO ''
AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.work_id),'[]'::jsonb)
  FROM (
    SELECT g.id AS work_id,g.title,g.primary_role_key,c.name AS company,f.gross_earned,f.total_paid,f.remaining
    FROM public.gigs g
    LEFT JOIN public.companies c ON c.id=g.gig_company_id AND c.user_id=actor
    CROSS JOIN LATERAL platform.work_financials(actor,g.id) f
    WHERE g.user_id=actor AND g.deleted_at IS NULL
      AND (after_id IS NULL OR g.id>after_id) AND f.remaining>0
    ORDER BY g.id LIMIT 100
  ) x
$$;
CREATE OR REPLACE FUNCTION platform.work_dates(actor uuid, p_start_date date, p_end_date date, after_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO ''
AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.work_date_id),'[]'::jsonb)
  FROM (
    SELECT d.id AS work_date_id,d.gig_id AS work_id,g.title,g.primary_role_key,d.date,d.status_for_day AS status,d.hours_total AS hours
    FROM public.gig_dates d JOIN public.gigs g ON g.id=d.gig_id
    WHERE d.user_id=actor AND g.user_id=actor AND d.deleted_at IS NULL AND g.deleted_at IS NULL
      AND d.date>=p_start_date AND d.date<p_end_date AND (after_id IS NULL OR d.id>after_id)
    ORDER BY d.id LIMIT 100
  ) x
$$;

INSERT INTO public.work_roles_catalog(role_key,label,category,is_performer,sort_order)
VALUES ('graphic_designer','Graphic designer','other',false,140)
ON CONFLICT (role_key) DO NOTHING;

ALTER TABLE public.platform_workspace_preferences
  DROP CONSTRAINT platform_workspace_preferences_solution_key_check,
  ADD CONSTRAINT platform_workspace_preferences_solution_key_check
    CHECK (solution_key IN ('insights','payments','calendar','gigs','documents','expenses','mileage','pay-checker'));

CREATE OR REPLACE FUNCTION platform.period_financials(actor uuid,start_date date,end_date date,bucket text,primary_role_key text)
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
    'gross_received_for_work_period',(SELECT coalesce(sum((gig->>'received')::numeric),0) FROM jsonb_array_elements(totals->'gigs') gig),
    'net_recorded',totals->'net_recorded','net_complete_payments',totals->'net_complete_payments',
    'payment_count',totals->'payment_count','outstanding',totals->'outstanding');
END
$$;
