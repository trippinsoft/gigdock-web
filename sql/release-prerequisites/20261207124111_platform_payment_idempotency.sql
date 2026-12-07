CREATE SCHEMA IF NOT EXISTS platform;
REVOKE ALL ON SCHEMA platform FROM PUBLIC, anon, authenticated;
CREATE TABLE platform.idempotency_requests (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 operation text NOT NULL, request_key text NOT NULL CHECK(length(request_key) BETWEEN 1 AND 200),
 payload jsonb NOT NULL, result jsonb, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,operation,request_key)
);
ALTER TABLE platform.idempotency_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.idempotency_requests FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.platform_record_payment(p_request_key text,p_gig_id uuid,p_pay_date date,p_gross_pay numeric,p_net_pay numeric DEFAULT NULL,p_notes text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid(); data jsonb; previous platform.idempotency_requests%ROWTYPE; output jsonb; new_id uuid;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 IF p_request_key IS NULL OR length(btrim(p_request_key)) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Invalid request key' USING ERRCODE='22023'; END IF;
 IF p_gig_id IS NULL OR p_pay_date IS NULL OR p_gross_pay IS NULL THEN RAISE EXCEPTION 'Missing payment details' USING ERRCODE='22023'; END IF;
 data:=jsonb_build_object('gig_id',p_gig_id,'pay_date',p_pay_date,'gross_pay',p_gross_pay,'net_pay',p_net_pay,'notes',p_notes);
 INSERT INTO platform.idempotency_requests(user_id,operation,request_key,payload) VALUES(u,'record_payment',p_request_key,data) ON CONFLICT DO NOTHING;
 SELECT * INTO STRICT previous FROM platform.idempotency_requests WHERE user_id=u AND operation='record_payment' AND request_key=p_request_key FOR UPDATE;
 IF previous.payload IS DISTINCT FROM data THEN RAISE EXCEPTION 'Idempotency key already used with different input' USING ERRCODE='22023'; END IF;
 IF previous.result IS NOT NULL THEN RETURN previous.result; END IF;
 PERFORM 1 FROM public.gigs WHERE id=p_gig_id AND user_id=u AND deleted_at IS NULL FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Invalid gig' USING ERRCODE='42501'; END IF;
 INSERT INTO public.gig_payments(user_id,gig_id,pay_date,gross_pay,net_pay,notes) VALUES(u,p_gig_id,p_pay_date,p_gross_pay,p_net_pay,p_notes) RETURNING id INTO new_id;
 output:=jsonb_build_object('payment_id',new_id);
 UPDATE platform.idempotency_requests SET result=output WHERE user_id=u AND operation='record_payment' AND request_key=p_request_key;
 RETURN output;
END $fn$;
REVOKE ALL ON FUNCTION public.platform_record_payment(text,uuid,date,numeric,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_record_payment(text,uuid,date,numeric,numeric,text) TO authenticated;
