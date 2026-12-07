ALTER TABLE public.gigs ADD COLUMN primary_role_key text REFERENCES public.work_roles_catalog(role_key);
CREATE INDEX gigs_user_primary_role_idx ON public.gigs(user_id, primary_role_key) WHERE deleted_at IS NULL;

CREATE FUNCTION platform.begin_work_request(actor uuid, operation_name text, request_id text, input jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO ''
AS $$
DECLARE prior platform.idempotency_requests%ROWTYPE;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  IF request_id IS NULL OR length(btrim(request_id)) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Invalid request key' USING ERRCODE = '22023';
  END IF;
  INSERT INTO platform.idempotency_requests(user_id, operation, request_key, payload)
  VALUES (actor, operation_name, request_id, input) ON CONFLICT DO NOTHING;
  SELECT * INTO STRICT prior FROM platform.idempotency_requests
    WHERE user_id = actor AND operation = operation_name AND request_key = request_id FOR UPDATE;
  IF prior.payload IS DISTINCT FROM input THEN
    RAISE EXCEPTION 'Idempotency key already used with different input' USING ERRCODE = '22023';
  END IF;
  RETURN prior.result;
END
$$;

CREATE FUNCTION platform.finish_work_request(actor uuid, operation_name text, request_id text, response jsonb)
RETURNS jsonb LANGUAGE sql SET search_path TO ''
AS $$
  UPDATE platform.idempotency_requests SET result = response
    WHERE user_id = actor AND operation = operation_name AND request_key = request_id
    RETURNING result
$$;

REVOKE ALL ON FUNCTION platform.begin_work_request(uuid,text,text,jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION platform.finish_work_request(uuid,text,text,jsonb) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.platform_create_work(p_request_key text, p_title text, p_date date,
  p_primary_role_key text DEFAULT NULL, p_hourly_rate numeric DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  response jsonb;
  work_id uuid;
  work_date_id uuid;
BEGIN
  IF p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 1 AND 200 OR p_date IS NULL OR NOT isfinite(p_date)
     OR (p_hourly_rate IS NOT NULL AND NOT (p_hourly_rate BETWEEN 0 AND 1000000)) THEN
    RAISE EXCEPTION 'Invalid work details' USING ERRCODE = '22023';
  END IF;
  response := platform.begin_work_request(actor, 'create_work', p_request_key,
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
  RETURN platform.finish_work_request(actor, 'create_work', p_request_key,
    jsonb_build_object('work_id',work_id,'work_date_id',work_date_id));
END
$$;

REVOKE EXECUTE ON FUNCTION public.platform_create_work(text,text,date,text,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_create_work(text,text,date,text,numeric) TO authenticated;

CREATE FUNCTION public.platform_set_work_date(p_request_key text, p_work_id uuid, p_date date,
  p_status text, p_hours numeric DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  response jsonb;
  work_date_id uuid;
BEGIN
  IF p_work_id IS NULL OR p_date IS NULL OR NOT isfinite(p_date)
     OR p_status IS NULL OR p_status NOT IN ('availability_checked','booked','worked')
     OR p_hours IS NULL OR NOT (p_hours BETWEEN 0 AND 24) THEN
    RAISE EXCEPTION 'Invalid work date details' USING ERRCODE = '22023';
  END IF;
  response := platform.begin_work_request(actor, 'set_work_date', p_request_key,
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
  RETURN platform.finish_work_request(actor, 'set_work_date', p_request_key, jsonb_build_object('work_date_id',work_date_id));
END
$$;

REVOKE EXECUTE ON FUNCTION public.platform_set_work_date(text,uuid,date,text,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_set_work_date(text,uuid,date,text,numeric) TO authenticated;
