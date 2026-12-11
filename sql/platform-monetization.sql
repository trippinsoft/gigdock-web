CREATE TABLE platform.ai_allowances (
  plan text NOT NULL,
  experience text NOT NULL CHECK (experience IN ('assistant','builder')),
  monthly_calls integer NOT NULL CHECK (monthly_calls >= 0),
  warning_percent integer NOT NULL DEFAULT 80 CHECK (warning_percent BETWEEN 1 AND 100),
  PRIMARY KEY(plan,experience)
);
CREATE TABLE platform.ai_credit_grants (
  reference text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  experience text NOT NULL CHECK (experience IN ('assistant','builder')),
  period date NOT NULL CHECK (extract(day FROM period)=1),
  calls integer NOT NULL CHECK (calls>0)
);
CREATE TABLE platform.ai_usage (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  experience text NOT NULL CHECK (experience IN ('assistant','builder')),
  operation text NOT NULL CHECK (length(operation) BETWEEN 1 AND 80),
  provider text NOT NULL CHECK (length(provider) BETWEEN 1 AND 80),
  model text NOT NULL CHECK (length(model) BETWEEN 1 AND 120),
  funding text NOT NULL CHECK (funding IN ('gigdock','external')),
  period date NOT NULL,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  finished_at timestamptz,
  outcome text CHECK (outcome IN ('succeeded','failed')),
  input_tokens integer CHECK (input_tokens>=0),
  output_tokens integer CHECK (output_tokens>=0),
  cached_tokens integer CHECK (cached_tokens>=0),
  estimated_cost_usd numeric(16,8) CHECK (estimated_cost_usd>=0)
);
CREATE INDEX ai_usage_account_period ON platform.ai_usage(user_id,experience,period);
CREATE INDEX ai_credit_account_period ON platform.ai_credit_grants(user_id,experience,period);
ALTER TABLE platform.ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.ai_allowances ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.ai_credit_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.ai_usage,platform.ai_allowances,platform.ai_credit_grants FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.platform_begin_ai_usage(p_id uuid,p_user uuid,p_experience text,p_operation text,p_provider text,p_model text,p_funding text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE month date := date_trunc('month',timezone('UTC',now()))::date;
DECLARE chosen_plan text;
DECLARE allowance bigint;
DECLARE used bigint;
DECLARE warning integer;
BEGIN
  IF p_user IS NULL OR NOT platform.has_pilot_access(p_user)
  THEN RAISE EXCEPTION 'Workspace access denied' USING ERRCODE='42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text||':'||p_experience||':'||month,0));
  -- A repeated reservation never authorizes a second gateway call.
  IF EXISTS (SELECT 1 FROM platform.ai_usage WHERE id=p_id) THEN
    RETURN jsonb_build_object('allowed',false,'reason','duplicate');
  END IF;
  chosen_plan := CASE WHEN EXISTS (SELECT 1 FROM public.entitlements WHERE user_id=p_user
     AND lower(product) IN ('pro','premium') AND lower(status) IN ('active','trialing')
     AND (current_period_end IS NULL OR current_period_end>now())) THEN 'pro' ELSE 'free' END;
  SELECT monthly_calls,warning_percent INTO allowance,warning FROM platform.ai_allowances
  WHERE plan=chosen_plan AND experience=p_experience;
  IF p_funding='gigdock' AND allowance IS NOT NULL THEN
    allowance := allowance + coalesce((SELECT sum(calls) FROM platform.ai_credit_grants
      WHERE user_id=p_user AND experience=p_experience AND period=month),0);
    SELECT count(*) INTO used FROM platform.ai_usage
      WHERE user_id=p_user AND experience=p_experience AND period=month AND funding='gigdock';
    IF used>=allowance THEN RETURN jsonb_build_object('allowed',false,'reason','allocation'); END IF;
  END IF;
  IF p_experience='assistant' AND p_funding='gigdock' THEN
    UPDATE platform.assistant_pilot_budget SET reservations=reservations+1 WHERE singleton AND reservations<400;
    IF NOT FOUND THEN RETURN jsonb_build_object('allowed',false,'reason','pilot'); END IF;
  END IF;
  INSERT INTO platform.ai_usage(id,user_id,experience,operation,provider,model,funding,period)
  VALUES(p_id,p_user,p_experience,p_operation,p_provider,p_model,p_funding,month);
  RETURN jsonb_build_object('allowed',true,'warning',coalesce((used+1)*100>=allowance*warning,false));
END
$$;

CREATE FUNCTION public.platform_finish_ai_usage(p_id uuid,p_outcome text,p_input integer,p_output integer,p_cached integer,p_cost numeric)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  WITH finished AS (
    UPDATE platform.ai_usage SET finished_at=clock_timestamp(),outcome=p_outcome,input_tokens=p_input,
      output_tokens=p_output,cached_tokens=p_cached,estimated_cost_usd=p_cost
    WHERE id=p_id AND finished_at IS NULL AND p_outcome IN ('succeeded','failed') RETURNING id
  ) SELECT EXISTS(SELECT 1 FROM finished)
$$;

CREATE FUNCTION public.platform_ai_usage_report(p_period date)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
 SELECT coalesce(jsonb_agg(to_jsonb(rows)),'[]'::jsonb) FROM (
  SELECT experience,funding,period,provider,model,operation,count(*) AS calls,count(outcome) AS finalized,
   sum(input_tokens) AS input_tokens,sum(output_tokens) AS output_tokens,sum(cached_tokens) AS cached_tokens,
   sum(estimated_cost_usd) AS estimated_cost_usd,count(estimated_cost_usd) AS calls_with_cost
  FROM platform.ai_usage WHERE user_id=auth.uid() AND period=p_period
  GROUP BY experience,funding,period,provider,model,operation
  ORDER BY experience,funding,provider,model,operation
 ) rows
$$;
REVOKE ALL ON FUNCTION public.platform_begin_ai_usage(uuid,uuid,text,text,text,text,text),
 public.platform_finish_ai_usage(uuid,text,integer,integer,integer,numeric),public.platform_ai_usage_report(date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.platform_begin_ai_usage(uuid,uuid,text,text,text,text,text),
 public.platform_finish_ai_usage(uuid,text,integer,integer,integer,numeric) TO service_role;
GRANT EXECUTE ON FUNCTION public.platform_ai_usage_report(date) TO authenticated;

CREATE TABLE platform.commercial_fee_policy (
  channel text NOT NULL CHECK (channel IN ('marketplace','integrated_client_payment')),
  plan text NOT NULL,
  basis_points integer CHECK (basis_points BETWEEN 0 AND 10000),
  cap_cents integer CHECK (cap_cents>=0),
  PRIMARY KEY(channel,plan)
);
INSERT INTO platform.commercial_fee_policy(channel,plan,basis_points) VALUES ('marketplace','default',1500);
ALTER TABLE platform.commercial_fee_policy ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.commercial_fee_policy FROM PUBLIC,anon,authenticated;
