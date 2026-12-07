CREATE FUNCTION public.platform_update_work(p_request_key text,p_work_id uuid,p_fields jsonb)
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
  UPDATE public.gigs SET title=btrim(fields.title), location=fields.location, notes=fields.notes,
    pay_type=fields.pay_type, pay_minimum_amount=fields.pay_minimum_amount,
    pay_minimum_hours=fields.pay_minimum_hours, pay_hourly_rate=fields.pay_hourly_rate,
    pay_flat_rate=fields.pay_flat_rate, ot_multiplier=fields.ot_multiplier, bump_rate=fields.bump_rate,
    pay_currency='USD', is_unpaid=fields.is_unpaid, gig_company_id=fields.gig_company_id,
    payroll_company_id=fields.payroll_company_id, project_id=fields.project_id, active=true
    WHERE id=p_work_id AND user_id=actor;
  RETURN platform.finish_work_request(actor,'update_work',p_request_key,jsonb_build_object('work_id',p_work_id));
END
$$;

CREATE FUNCTION public.platform_remove_work_date(p_request_key text,p_work_id uuid,p_work_date_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  response jsonb;
BEGIN
  response := platform.begin_work_request(actor,'remove_work_date',p_request_key,
    jsonb_build_object('work_id',p_work_id,'work_date_id',p_work_date_id));
  IF response IS NOT NULL THEN RETURN response; END IF;
  PERFORM 1 FROM public.gigs WHERE id=p_work_id AND user_id=actor AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Work unavailable' USING ERRCODE='42501'; END IF;
  UPDATE public.gig_dates SET deleted_at=now()
    WHERE id=p_work_date_id AND gig_id=p_work_id AND user_id=actor AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Work date unavailable' USING ERRCODE='42501'; END IF;
  RETURN platform.finish_work_request(actor,'remove_work_date',p_request_key,jsonb_build_object('work_date_id',p_work_date_id));
END
$$;

CREATE FUNCTION public.platform_update_payment(p_request_key text,p_payment_id uuid,p_fields jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  fields public.gig_payments := jsonb_populate_record(NULL::public.gig_payments,p_fields);
  response jsonb;
BEGIN
  IF fields.pay_date IS NULL OR NOT isfinite(fields.pay_date) THEN
    RAISE EXCEPTION 'Payment date is required.' USING ERRCODE='22023';
  END IF;
  response := platform.begin_work_request(actor,'update_payment',p_request_key,
    jsonb_build_object('payment_id',p_payment_id,'fields',p_fields));
  IF response IS NOT NULL THEN RETURN response; END IF;
  PERFORM 1 FROM public.gigs WHERE id=fields.gig_id AND user_id=actor AND deleted_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Work unavailable' USING ERRCODE='42501'; END IF;
  UPDATE public.gig_payments SET gig_id=fields.gig_id,pay_date=fields.pay_date,
    gross_pay=fields.gross_pay,net_pay=fields.net_pay,payment_method=fields.payment_method,notes=fields.notes,
    hours_paid=CASE WHEN p_fields ? 'hours_paid' THEN fields.hours_paid ELSE gig_payments.hours_paid END
    WHERE id=p_payment_id AND user_id=actor AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment unavailable' USING ERRCODE='42501'; END IF;
  RETURN platform.finish_work_request(actor,'update_payment',p_request_key,jsonb_build_object('payment_id',p_payment_id));
END
$$;

REVOKE EXECUTE ON FUNCTION public.platform_update_work(text,uuid,jsonb),
  public.platform_remove_work_date(text,uuid,uuid), public.platform_update_payment(text,uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_update_work(text,uuid,jsonb),
  public.platform_remove_work_date(text,uuid,uuid), public.platform_update_payment(text,uuid,jsonb) TO authenticated;
