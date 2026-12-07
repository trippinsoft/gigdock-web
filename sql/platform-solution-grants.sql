CREATE TABLE platform.solution_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  scopes text[] NOT NULL,
  token_hash bytea NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '30 days',
  revoked_at timestamptz
);
CREATE INDEX solution_grants_user_idx ON platform.solution_grants(user_id, created_at DESC);

CREATE TABLE platform.solution_audit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  grant_id uuid NOT NULL REFERENCES platform.solution_grants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  operation text NOT NULL,
  request_key text NOT NULL,
  target_id uuid NOT NULL,
  happened_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(grant_id, operation, request_key)
);

ALTER TABLE platform.solution_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.solution_audit_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.solution_grants, platform.solution_audit_events FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.platform_grant_solution(p_name text, p_scopes text[])
RETURNS TABLE (grant_id uuid, access_token text, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  token text := 'gdp_' || encode(extensions.gen_random_bytes(32), 'hex');
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  IF p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 1 AND 100
     OR coalesce(array_ndims(p_scopes),0) <> 1 OR cardinality(p_scopes) NOT BETWEEN 1 AND 3
     OR array_position(p_scopes,NULL) IS NOT NULL
     OR NOT p_scopes <@ ARRAY['work:read','financials:read','payments:write'] THEN
    RAISE EXCEPTION 'Invalid solution grant' USING ERRCODE='22023';
  END IF;
  RETURN QUERY
    INSERT INTO platform.solution_grants AS grants(user_id,name,scopes,token_hash)
      VALUES(actor,btrim(p_name),p_scopes,extensions.digest(token,'sha256'))
      RETURNING grants.id,token,grants.expires_at;
END
$$;

CREATE FUNCTION public.platform_list_solution_grants()
RETURNS TABLE (grant_id uuid, name text, scopes text[], expires_at timestamptz, revoked_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT id,name,scopes,expires_at,revoked_at FROM platform.solution_grants
  WHERE user_id=auth.uid() ORDER BY created_at DESC
$$;

CREATE FUNCTION public.platform_revoke_solution(p_grant_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  WITH revoked AS (
    UPDATE platform.solution_grants SET revoked_at=now()
    WHERE id=p_grant_id AND user_id=auth.uid() AND revoked_at IS NULL RETURNING id
  )
  SELECT EXISTS(SELECT 1 FROM revoked)
$$;

CREATE FUNCTION platform.authorize_solution(token text, required_scope text)
RETURNS platform.solution_grants
LANGUAGE plpgsql SET search_path TO ''
AS $$
DECLARE solution platform.solution_grants%ROWTYPE;
BEGIN
  IF token IS NULL OR token !~ '^gdp_[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Solution access denied' USING ERRCODE='42501';
  END IF;
  SELECT * INTO solution FROM platform.solution_grants
    WHERE token_hash=extensions.digest(token,'sha256') AND revoked_at IS NULL
      AND expires_at>now() AND required_scope=ANY(scopes) FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Solution access denied' USING ERRCODE='42501'; END IF;
  RETURN solution;
END
$$;
REVOKE ALL ON FUNCTION platform.authorize_solution(text,text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.platform_solution_list_work(p_token text, p_after uuid DEFAULT NULL)
RETURNS TABLE(work_id uuid,title text,start_date date,end_date date,primary_role_key text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE solution platform.solution_grants := platform.authorize_solution(p_token,'work:read');
BEGIN
  RETURN QUERY SELECT g.id,g.title,g.start_date,g.end_date,g.primary_role_key FROM public.gigs g
    WHERE g.user_id=solution.user_id AND g.deleted_at IS NULL AND g.active
      AND (p_after IS NULL OR g.id>p_after)
    ORDER BY g.id LIMIT 100;
END
$$;


CREATE FUNCTION platform.record_payment(actor uuid, operation_name text, request_key text,
  work_id uuid, pay_date date, gross numeric, net numeric, notes text)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO ''
AS $$
DECLARE
  response jsonb;
  payment_id uuid;
BEGIN
  IF work_id IS NULL OR pay_date IS NULL OR gross IS NULL THEN
    RAISE EXCEPTION 'Missing payment details' USING ERRCODE='22023';
  END IF;
  response := platform.begin_work_request(actor,operation_name,request_key,
    jsonb_build_object('gig_id',work_id,'pay_date',pay_date,'gross_pay',gross,
                       'net_pay',net,'notes',notes));
  IF response IS NOT NULL THEN RETURN response; END IF;
  PERFORM 1 FROM public.gigs WHERE id=work_id AND user_id=actor AND deleted_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid gig' USING ERRCODE='42501'; END IF;
  INSERT INTO public.gig_payments(user_id,gig_id,pay_date,gross_pay,net_pay,notes)
    VALUES(actor,work_id,pay_date,gross,net,notes) RETURNING id INTO payment_id;
  RETURN platform.finish_work_request(actor,operation_name,request_key,
    jsonb_build_object('payment_id',payment_id));
END
$$;
REVOKE ALL ON FUNCTION platform.record_payment(uuid,text,text,uuid,date,numeric,numeric,text)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.platform_record_payment(p_request_key text, p_gig_id uuid,
  p_pay_date date, p_gross_pay numeric, p_net_pay numeric DEFAULT NULL, p_notes text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT platform.record_payment(auth.uid(),'record_payment',p_request_key,p_gig_id,
    p_pay_date,p_gross_pay,p_net_pay,p_notes)
$$;

CREATE FUNCTION public.platform_solution_record_payment(p_token text, p_request_key text, p_gig_id uuid,
  p_pay_date date, p_gross_pay numeric, p_net_pay numeric DEFAULT NULL, p_notes text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  solution platform.solution_grants := platform.authorize_solution(p_token,'payments:write');
  response jsonb;
BEGIN
  IF p_pay_date IS NOT NULL AND NOT isfinite(p_pay_date)
     OR NOT (abs(p_gross_pay) <= 100000000)
     OR (p_net_pay IS NOT NULL AND NOT (abs(p_net_pay) <= 100000000))
     OR length(p_notes)>4000 THEN
    RAISE EXCEPTION 'Invalid payment details' USING ERRCODE='22023';
  END IF;
  response := platform.record_payment(solution.user_id,'record_payment:' || solution.id::text,
    p_request_key,p_gig_id,p_pay_date,p_gross_pay,p_net_pay,p_notes);
  INSERT INTO platform.solution_audit_events(grant_id,user_id,operation,request_key,target_id)
    VALUES(solution.id,solution.user_id,'record_payment',p_request_key,(response->>'payment_id')::uuid)
    ON CONFLICT DO NOTHING;
  RETURN response;
END
$$;

CREATE FUNCTION platform.work_financials(actor uuid,work_id uuid)
RETURNS TABLE(gig_id uuid,gross_earned numeric,total_paid numeric,remaining numeric,received_percent numeric)
LANGUAGE sql STABLE SET search_path TO ''
AS $$
  WITH summary AS (
    SELECT g.id,public.calculate_gig_earned_amount(g.id) AS gross,
      coalesce((SELECT sum(p.gross_pay) FROM public.gig_payments p WHERE p.gig_id=g.id
        AND p.user_id=actor AND p.deleted_at IS NULL),0) AS paid
    FROM public.gigs g WHERE g.id=work_id AND g.user_id=actor AND g.deleted_at IS NULL
  )
  SELECT id,gross,paid,round(gross-paid,2),CASE WHEN gross>0 THEN round(paid/gross*100) ELSE 0 END FROM summary
$$;
REVOKE ALL ON FUNCTION platform.work_financials(uuid,uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.load_gig_earnings_summary(p_gig_id uuid)
RETURNS TABLE(gig_id uuid,gross_earned numeric,total_paid numeric,remaining numeric,received_percent numeric)
LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT * FROM platform.work_financials(auth.uid(),p_gig_id)
$$;

CREATE FUNCTION public.platform_solution_work_financials(p_token text,p_gig_id uuid)
RETURNS TABLE(gig_id uuid,gross_earned numeric,total_paid numeric,remaining numeric,received_percent numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE solution platform.solution_grants := platform.authorize_solution(p_token,'financials:read');
BEGIN
  RETURN QUERY SELECT * FROM platform.work_financials(solution.user_id,p_gig_id);
END
$$;

REVOKE EXECUTE ON FUNCTION public.platform_grant_solution(text,text[]),public.platform_list_solution_grants(),
  public.platform_revoke_solution(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_grant_solution(text,text[]),public.platform_list_solution_grants(),
  public.platform_revoke_solution(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.platform_solution_list_work(text,uuid),
  public.platform_solution_record_payment(text,text,uuid,date,numeric,numeric,text),
  public.platform_solution_work_financials(text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_solution_list_work(text,uuid),
  public.platform_solution_record_payment(text,text,uuid,date,numeric,numeric,text),
  public.platform_solution_work_financials(text,uuid) TO anon, authenticated;
