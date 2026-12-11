BEGIN;
INSERT INTO auth.users(id,email)
VALUES ('ee170001-1111-1111-1111-111111111111','stripe-billing-owner@example.invalid');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ee170001-1111-1111-1111-111111111111',true);
DO $$
DECLARE work uuid;
DECLARE invoice uuid;
BEGIN
 work := (public.platform_start_freelance('sandbox','Sandbox sample',100,'2027-03-01','Test terms',NULL,NULL,'Sandbox client')->>'work_id')::uuid;
 invoice := (public.platform_manage_billing('sandbox-draft',work,'draft',NULL,'deposit','2027-03-02','2027-03-10','Sandbox','Deposit',100)->>'invoice_id')::uuid;
 PERFORM public.platform_manage_billing('sandbox-issue',work,'issue',invoice);
 PERFORM public.platform_share_billing_invoice(work,invoice,repeat('c',64));
 PERFORM set_config('test.billing_work',work::text,true);
END $$;
SET LOCAL ROLE service_role;
DO $$
DECLARE attempt uuid;
DECLARE result jsonb;
BEGIN
 attempt := (public.platform_test_prepare_checkout(repeat('c',64),'ee170001-1111-1111-1111-111111111111','acct_fixture',5000)->>'id')::uuid;
 IF NOT public.platform_test_store_checkout(attempt,'acct_fixture','cs_test_fixture')
 THEN RAISE EXCEPTION 'Checkout could not be stored'; END IF;
 BEGIN
   PERFORM public.platform_test_reconcile_checkout('evt_wrong','acct_unrelated','cs_test_fixture','pi_fixture','pi_fixture',5000,'2027-03-04',175);
   RAISE EXCEPTION 'Unrelated connected account accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 result := public.platform_test_reconcile_checkout('evt_payment','acct_fixture','cs_test_fixture','pi_fixture','pi_fixture',5000,'2027-03-04',175);
 IF result->>'duplicate' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'First payment not recorded'; END IF;
 IF (public.platform_test_reconcile_checkout('evt_paymentRetry','acct_fixture','cs_test_fixture','pi_fixture','pi_fixture',5000,'2027-03-04',175)->>'duplicate') IS DISTINCT FROM 'true'
 THEN RAISE EXCEPTION 'Same PaymentIntent recorded twice'; END IF;
 PERFORM public.platform_test_reconcile_checkout('evt_refund','acct_fixture',NULL,'pi_fixture','re_fixture',-1200,'2027-03-06',NULL);
 IF (public.platform_test_reconcile_checkout('evt_refundRetry','acct_fixture',NULL,'pi_fixture','re_fixture',-1200,'2027-03-06',NULL)->>'duplicate') IS DISTINCT FROM 'true'
 THEN RAISE EXCEPTION 'Same refund recorded twice'; END IF;
END $$;
SET LOCAL ROLE authenticated;
DO $$
DECLARE work uuid := current_setting('test.billing_work')::uuid;
BEGIN
 IF NOT (public.platform_project_billing(work)->'invoices' @> '[{"balance":62,"paid":38}]')
 OR (SELECT count(*) FROM public.gig_payments WHERE gig_id=work)<>2
 THEN RAISE EXCEPTION 'Sandbox payment and refund did not reconcile'; END IF;
END $$;
ROLLBACK;
