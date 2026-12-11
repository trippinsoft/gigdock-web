CREATE OR REPLACE FUNCTION public.platform_begin_ai_usage(p_id uuid,p_user uuid,p_experience text,p_operation text,p_provider text,p_model text,p_funding text)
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
      WHERE user_id=p_user AND experience=p_experience AND period=month AND funding='gigdock' AND outcome IS DISTINCT FROM 'failed';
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

CREATE OR REPLACE FUNCTION public.platform_ai_usage_report(p_period date)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
 SELECT coalesce(jsonb_agg(to_jsonb(rows)),'[]'::jsonb) FROM (
  SELECT experience,funding,period,provider,model,operation,count(*) AS calls,count(outcome) AS finalized,
   count(*) FILTER (WHERE outcome='failed') AS failed_calls,
   count(*) FILTER (WHERE funding='gigdock' AND outcome='succeeded') AS successful_funded_calls,
   sum(input_tokens) AS input_tokens,sum(output_tokens) AS output_tokens,sum(cached_tokens) AS cached_tokens,
   sum(estimated_cost_usd) AS estimated_cost_usd,count(estimated_cost_usd) AS calls_with_cost
  FROM platform.ai_usage WHERE user_id=auth.uid() AND period=p_period
  GROUP BY experience,funding,period,provider,model,operation
  ORDER BY experience,funding,provider,model,operation
 ) rows
$$;
