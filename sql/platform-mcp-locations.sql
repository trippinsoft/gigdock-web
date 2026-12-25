-- Apply after platform-freelance-billing and platform-pilot-access.
-- Existing tokens keep their original permissions. Never log address values.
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
     OR coalesce(array_ndims(p_scopes),0) <> 1 OR cardinality(p_scopes) NOT BETWEEN 1 AND 14
     OR array_position(p_scopes,NULL) IS NOT NULL
     OR NOT p_scopes <@ ARRAY['work:read','financials:read','payments:write','work:write','work_dates:write','payments:read','work_dates:read','payments:edit','solutions:write','billing:read','billing:draft','billing:projects','locations:read','locations:write'] THEN
    RAISE EXCEPTION 'Invalid solution grant' USING ERRCODE='22023';
  END IF;
  RETURN QUERY
    INSERT INTO platform.solution_grants AS grants(user_id,name,scopes,token_hash)
      VALUES(actor,btrim(p_name),p_scopes,extensions.digest(token,'sha256'))
      RETURNING grants.id,token,grants.expires_at;
END
$$;

CREATE FUNCTION public.platform_solution_get_work_location(
  p_token text, p_work_id uuid, p_work_date_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  solution platform.solution_grants := platform.authorize_solution(p_token,'locations:read');
  base_address text;
  day_address text;
BEGIN
  SELECT nullif(btrim(g.location),'') INTO base_address
    FROM public.gigs g WHERE g.id=p_work_id AND g.user_id=solution.user_id
      AND g.active AND g.deleted_at IS NULL;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  IF p_work_date_id IS NOT NULL THEN
    SELECT nullif(btrim(d.location),'') INTO day_address FROM public.gig_dates d
      WHERE d.id=p_work_date_id AND d.gig_id=p_work_id AND d.user_id=solution.user_id
        AND d.deleted_at IS NULL;
    IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  END IF;
  RETURN jsonb_build_object('work_id',p_work_id,'work_date_id',p_work_date_id,
    'gig_location',base_address,'day_location',day_address,
    'effective_location',coalesce(day_address,base_address),
    'source',CASE WHEN day_address IS NOT NULL THEN 'day'
                  WHEN base_address IS NOT NULL THEN 'gig' ELSE 'none' END);
END
$$;

CREATE FUNCTION public.platform_solution_set_work_location(
  p_token text, p_work_id uuid, p_target text, p_action text, p_request_key text,
  p_work_date_id uuid DEFAULT NULL, p_location text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  solution platform.solution_grants := platform.authorize_solution(p_token,'locations:write');
  address text := btrim(p_location);
BEGIN
  IF p_target IS NULL OR p_target NOT IN ('gig','day')
    OR (p_target='day') <> (p_work_date_id IS NOT NULL)
    OR p_action IS NULL OR p_action NOT IN ('set','clear')
    OR (p_action='clear' AND p_location IS NOT NULL)
    OR (p_action='set' AND (address IS NULL OR address !~ '[^[:space:]]' OR length(p_location)>500))
    OR p_request_key IS NULL OR length(p_request_key)>200 OR p_request_key !~ '[^[:space:]]'
  THEN RAISE invalid_parameter_value; END IF;

  PERFORM 1 FROM public.gigs g WHERE g.id=p_work_id AND g.user_id=solution.user_id
    AND g.active AND g.deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  INSERT INTO platform.solution_audit_events(grant_id,user_id,operation,request_key,target_id)
    VALUES(solution.id,solution.user_id,'set_work_location',p_request_key,coalesce(p_work_date_id,p_work_id));
  IF p_target='day' THEN
    UPDATE public.gig_dates SET location=address
      WHERE id=p_work_date_id AND gig_id=p_work_id AND user_id=solution.user_id AND deleted_at IS NULL;
  ELSE
    UPDATE public.gigs SET location=address WHERE id=p_work_id AND user_id=solution.user_id;
  END IF;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  RETURN jsonb_build_object('work_id',p_work_id,'work_date_id',p_work_date_id,'action',p_action);
END
$$;

REVOKE ALL ON FUNCTION public.platform_solution_get_work_location(text,uuid,uuid),
  public.platform_solution_set_work_location(text,uuid,text,text,text,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_solution_get_work_location(text,uuid,uuid),
  public.platform_solution_set_work_location(text,uuid,text,text,text,uuid,text) TO anon,authenticated;
