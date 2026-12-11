CREATE TABLE platform.billing_test_checkouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES platform.billing_invoices(id),
  account_id text NOT NULL CHECK (account_id ~ '^acct_[A-Za-z0-9]+$'),
  cents bigint NOT NULL CHECK (cents BETWEEN 50 AND 100000000),
  session_id text UNIQUE,
  intent_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  settled_at timestamptz
);
CREATE INDEX billing_test_checkouts_open ON platform.billing_test_checkouts(invoice_id,created_at DESC);
CREATE TABLE platform.billing_test_stripe_events (
  event_id text PRIMARY KEY,
  checkout_id uuid NOT NULL REFERENCES platform.billing_test_checkouts(id),
  object_id text NOT NULL UNIQUE,
  receipt_id uuid NOT NULL REFERENCES public.gig_payments(id),
  provider_fee_cents bigint CHECK (provider_fee_cents >= 0)
);
ALTER TABLE platform.billing_test_checkouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.billing_test_stripe_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.billing_test_checkouts,platform.billing_test_stripe_events FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.platform_test_prepare_checkout(p_token text,p_owner uuid,p_account text,p_cents bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE inv platform.billing_invoices;
DECLARE attempt platform.billing_test_checkouts;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[a-f0-9]{64}$' OR p_cents IS NULL OR p_cents<50
  THEN RAISE EXCEPTION 'Invalid checkout' USING ERRCODE='22023'; END IF;
  SELECT i.* INTO inv FROM platform.billing_invoices i JOIN platform.freelance_engagements e ON e.work_id=i.work_id
  JOIN public.gigs g ON g.id=e.work_id
  WHERE i.view_token_hash=extensions.digest(p_token,'sha256') AND i.issued_at IS NOT NULL AND i.voided_at IS NULL
    AND g.deleted_at IS NULL AND e.user_id=p_owner FOR UPDATE OF i;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invoice unavailable' USING ERRCODE='42501'; END IF;
  IF p_cents>((platform.billing_invoice_json(inv.id)->>'balance')::numeric*100)
  THEN RAISE EXCEPTION 'Amount exceeds the invoice balance' USING ERRCODE='22023'; END IF;
  SELECT * INTO attempt FROM platform.billing_test_checkouts
  WHERE invoice_id=inv.id AND settled_at IS NULL AND created_at>clock_timestamp()-interval '36 minutes'
  ORDER BY created_at DESC LIMIT 1;
  IF FOUND AND (attempt.cents<>p_cents OR attempt.account_id<>p_account) THEN
    RAISE EXCEPTION 'A different test checkout is still open' USING ERRCODE='22023';
  ELSIF NOT FOUND THEN
    INSERT INTO platform.billing_test_checkouts(invoice_id,account_id,cents) VALUES(inv.id,p_account,p_cents) RETURNING * INTO attempt;
  END IF;
  RETURN jsonb_build_object('id',attempt.id,'session_id',attempt.session_id,'cents',attempt.cents,'expires_at',floor(extract(epoch FROM (attempt.created_at+interval '35 minutes')))::bigint);
END
$$;

CREATE FUNCTION public.platform_test_store_checkout(p_attempt uuid,p_account text,p_session text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
 IF p_session IS NULL OR p_session !~ '^cs_test_[A-Za-z0-9_]+$' THEN RETURN false; END IF;
 UPDATE platform.billing_test_checkouts SET session_id=p_session
 WHERE id=p_attempt AND account_id=p_account AND (session_id IS NULL OR session_id=p_session);
 RETURN FOUND;
END
$$;

CREATE FUNCTION public.platform_test_reconcile_checkout(
 p_event text,p_account text,p_session text,p_intent text,p_object text,p_cents bigint,p_date date,p_fee_cents bigint DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE checkout platform.billing_test_checkouts;
DECLARE e platform.freelance_engagements;
DECLARE inv platform.billing_invoices;
DECLARE receipt uuid;
DECLARE duplicate platform.billing_test_stripe_events;
DECLARE total_refunded numeric;
BEGIN
 IF p_event IS NULL OR p_event !~ '^evt_[A-Za-z0-9]+$' OR p_intent IS NULL OR p_intent !~ '^pi_[A-Za-z0-9]+$'
    OR p_object IS NULL OR p_cents IS NULL OR p_cents=0 OR p_date IS NULL OR NOT isfinite(p_date)
 THEN RAISE EXCEPTION 'Invalid test payment event' USING ERRCODE='22023'; END IF;
 SELECT * INTO checkout FROM platform.billing_test_checkouts
 WHERE account_id=p_account AND (CASE WHEN p_cents>0 THEN session_id=p_session ELSE intent_id=p_intent END) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown checkout or missing payment' USING ERRCODE='42501'; END IF;
 SELECT * INTO duplicate FROM platform.billing_test_stripe_events WHERE event_id=p_event OR object_id=p_object;
 IF FOUND THEN
   IF duplicate.checkout_id<>checkout.id THEN RAISE EXCEPTION 'Event identity mismatch' USING ERRCODE='22023'; END IF;
   RETURN jsonb_build_object('payment_id',duplicate.receipt_id,'duplicate',true);
 END IF;
 SELECT f.* INTO e FROM platform.billing_invoices i JOIN platform.freelance_engagements f ON f.work_id=i.work_id
 JOIN public.gigs g ON g.id=f.work_id WHERE i.id=checkout.invoice_id AND g.deleted_at IS NULL FOR UPDATE OF f,g;
 IF NOT FOUND THEN RAISE EXCEPTION 'Project unavailable' USING ERRCODE='42501'; END IF;
 SELECT * INTO inv FROM platform.billing_invoices WHERE id=checkout.invoice_id FOR UPDATE;
 IF p_cents>0 THEN
   IF checkout.settled_at IS NOT NULL OR checkout.cents<>p_cents OR p_object<>p_intent
   THEN RAISE EXCEPTION 'Settlement does not match test checkout' USING ERRCODE='22023'; END IF;
   UPDATE platform.billing_test_checkouts SET intent_id=p_intent,settled_at=clock_timestamp() WHERE id=checkout.id;
 ELSE
   SELECT coalesce(sum(-p.gross_pay*100),0) INTO total_refunded
   FROM platform.billing_test_stripe_events x JOIN public.gig_payments p ON p.id=x.receipt_id
   WHERE x.checkout_id=checkout.id AND p.gross_pay<0;
   IF p_object !~ '^re_[A-Za-z0-9]+$' OR total_refunded-p_cents>checkout.cents
   THEN RAISE EXCEPTION 'Refund exceeds test settlement' USING ERRCODE='22023'; END IF;
 END IF;
 receipt := (platform.record_payment(e.user_id,'stripe_test_receipt',p_object,e.work_id,p_date,p_cents::numeric/100,NULL,'Stripe sandbox') ->> 'payment_id')::uuid;
 PERFORM platform.apply_billing_receipt(e.work_id,inv.id,receipt,p_cents::numeric/100);
 INSERT INTO platform.billing_test_stripe_events VALUES(p_event,checkout.id,p_object,receipt,p_fee_cents);
 RETURN jsonb_build_object('payment_id',receipt,'duplicate',false);
END
$$;

REVOKE ALL ON FUNCTION public.platform_test_prepare_checkout(text,uuid,text,bigint),public.platform_test_store_checkout(uuid,text,text),
 public.platform_test_reconcile_checkout(text,text,text,text,text,bigint,date,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.platform_test_prepare_checkout(text,uuid,text,bigint),public.platform_test_store_checkout(uuid,text,text),
 public.platform_test_reconcile_checkout(text,text,text,text,text,bigint,date,bigint) TO service_role;
