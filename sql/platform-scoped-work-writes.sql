CREATE FUNCTION platform.create_work(actor uuid, operation_name text, p_request_key text, p_title text, p_date date,
  p_primary_role_key text, p_hourly_rate numeric)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO ''
AS $$
DECLARE
  response jsonb;
  work_id uuid;
  work_date_id uuid;
BEGIN
  IF p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 1 AND 200 OR p_date IS NULL OR NOT isfinite(p_date)
     OR (p_hourly_rate IS NOT NULL AND NOT (p_hourly_rate BETWEEN 0 AND 1000000)) THEN
    RAISE EXCEPTION 'Invalid work details' USING ERRCODE = '22023';
  END IF;
  response := platform.begin_work_request(actor, operation_name, p_request_key,
    jsonb_build_object('title', btrim(p_title), 'date', p_date, 'primary_role_key', p_primary_role_key,
                       'hourly_rate', p_hourly_rate));
  IF response IS NOT NULL THEN RETURN response; END IF;
  IF p_primary_role_key IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.work_roles_catalog WHERE role_key = p_primary_role_key AND is_active
  ) THEN RAISE EXCEPTION 'Invalid primary role' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.gigs(user_id,title,start_date,end_date,primary_role_key,pay_type,pay_hourly_rate)
    VALUES (actor,btrim(p_title),p_date,p_date,p_primary_role_key,
      CASE WHEN p_hourly_rate IS NOT NULL THEN 'hourly'::public.gig_pay_type END,p_hourly_rate)
    RETURNING id INTO work_id;
  INSERT INTO public.gig_dates(user_id,gig_id,date,status_for_day)
    VALUES (actor,work_id,p_date,'booked') RETURNING id INTO work_date_id;
  RETURN platform.finish_work_request(actor, operation_name, p_request_key,
    jsonb_build_object('work_id',work_id,'work_date_id',work_date_id));
END
$$;
REVOKE ALL ON FUNCTION platform.create_work(uuid,text,text,text,date,text,numeric) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.platform_create_work(p_request_key text, p_title text, p_date date,
  p_primary_role_key text DEFAULT NULL, p_hourly_rate numeric DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT platform.create_work(auth.uid(),'create_work',p_request_key,p_title,p_date,p_primary_role_key,p_hourly_rate)
$$;

CREATE FUNCTION public.platform_solution_create_work(p_token text, p_request_key text, p_title text, p_date date,
  p_primary_role_key text DEFAULT NULL, p_hourly_rate numeric DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  solution platform.solution_grants := platform.authorize_solution(p_token,'work:write');
  response jsonb;
BEGIN
  response := platform.create_work(solution.user_id,'create_work:' || solution.id::text,p_request_key,p_title,p_date,p_primary_role_key,p_hourly_rate);
  INSERT INTO platform.solution_audit_events(grant_id,user_id,operation,request_key,target_id)
    VALUES(solution.id,solution.user_id,'create_work',p_request_key,(response->>'work_id')::uuid)
    ON CONFLICT DO NOTHING;
  RETURN response;
END
$$;
REVOKE EXECUTE ON FUNCTION public.platform_solution_create_work(text,text,text,date,text,numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_solution_create_work(text,text,text,date,text,numeric) TO anon, authenticated;

CREATE FUNCTION platform.set_work_date(actor uuid, operation_name text, p_request_key text, p_work_id uuid, p_date date,
  p_status text, p_hours numeric)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO ''
AS $$
DECLARE
  response jsonb;
  work_date_id uuid;
BEGIN
  IF p_work_id IS NULL OR p_date IS NULL OR NOT isfinite(p_date)
     OR p_status IS NULL OR p_status NOT IN ('availability_checked','booked','worked')
     OR p_hours IS NULL OR NOT (p_hours BETWEEN 0 AND 24) THEN
    RAISE EXCEPTION 'Invalid work date details' USING ERRCODE = '22023';
  END IF;
  response := platform.begin_work_request(actor, operation_name, p_request_key,
    jsonb_build_object('work_id',p_work_id,'date',p_date,'status',p_status,'hours',p_hours));
  IF response IS NOT NULL THEN RETURN response; END IF;
  PERFORM 1 FROM public.gigs WHERE id=p_work_id AND user_id=actor AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Work unavailable' USING ERRCODE = '42501'; END IF;
  INSERT INTO public.gig_dates(user_id,gig_id,date,status_for_day,hours_total)
    VALUES (actor,p_work_id,p_date,p_status,p_hours)
  ON CONFLICT (gig_id,date) DO UPDATE SET
    status_for_day=excluded.status_for_day, hours_total=excluded.hours_total
    WHERE gig_dates.user_id=actor AND gig_dates.deleted_at IS NULL
  RETURNING id INTO work_date_id;
  IF work_date_id IS NULL THEN RAISE EXCEPTION 'Work date unavailable' USING ERRCODE = '22023'; END IF;
  UPDATE public.gigs SET start_date=least(start_date,p_date), end_date=greatest(end_date,p_date)
    WHERE id=p_work_id AND (start_date IS NULL OR start_date > p_date OR end_date IS NULL OR end_date < p_date);
  RETURN platform.finish_work_request(actor, operation_name, p_request_key, jsonb_build_object('work_date_id',work_date_id));
END
$$;
REVOKE ALL ON FUNCTION platform.set_work_date(uuid,text,text,uuid,date,text,numeric) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.platform_set_work_date(p_request_key text, p_work_id uuid, p_date date,
  p_status text, p_hours numeric DEFAULT 0)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT platform.set_work_date(auth.uid(),'set_work_date',p_request_key,p_work_id,p_date,p_status,p_hours)
$$;

CREATE FUNCTION public.platform_solution_set_work_date(p_token text, p_request_key text, p_work_id uuid, p_date date,
  p_status text, p_hours numeric DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  solution platform.solution_grants := platform.authorize_solution(p_token,'work_dates:write');
  response jsonb;
BEGIN
  response := platform.set_work_date(solution.user_id,'set_work_date:' || solution.id::text,p_request_key,p_work_id,p_date,p_status,p_hours);
  INSERT INTO platform.solution_audit_events(grant_id,user_id,operation,request_key,target_id)
    VALUES(solution.id,solution.user_id,'set_work_date',p_request_key,(response->>'work_date_id')::uuid)
    ON CONFLICT DO NOTHING;
  RETURN response;
END
$$;
REVOKE EXECUTE ON FUNCTION public.platform_solution_set_work_date(text,text,uuid,date,text,numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_solution_set_work_date(text,text,uuid,date,text,numeric) TO anon, authenticated;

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
     OR coalesce(array_ndims(p_scopes),0) <> 1 OR cardinality(p_scopes) NOT BETWEEN 1 AND 5
     OR array_position(p_scopes,NULL) IS NOT NULL
     OR NOT p_scopes <@ ARRAY['work:read','financials:read','payments:write','work:write','work_dates:write'] THEN
    RAISE EXCEPTION 'Invalid solution grant' USING ERRCODE='22023';
  END IF;
  RETURN QUERY
    INSERT INTO platform.solution_grants AS grants(user_id,name,scopes,token_hash)
      VALUES(actor,btrim(p_name),p_scopes,extensions.digest(token,'sha256'))
      RETURNING grants.id,token,grants.expires_at;
END
$$;
