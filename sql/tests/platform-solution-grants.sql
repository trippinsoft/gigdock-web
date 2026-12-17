BEGIN;

INSERT INTO auth.users(id,email) VALUES
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b4','platform-check-a@example.invalid'),
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b5','platform-check-b@example.invalid');
-- Both synthetic users must reach the pilot so ownership checks are meaningful.
INSERT INTO platform.pilot_accounts(user_id) VALUES
 ('d72b6d84-85c0-49d9-bf62-e515b78b58b4'), ('d72b6d84-85c0-49d9-bf62-e515b78b58b5');
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
  created jsonb;
  id uuid;
  totals record;
  credential record;
  read_credential record;
  payment jsonb;
BEGIN
  PERFORM set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b4',true);
  created := public.platform_create_work('create-1','Regression job','2026-12-01',NULL,25);
  id := (created->>'work_id')::uuid;
  IF created IS DISTINCT FROM public.platform_create_work('create-1','Regression job','2026-12-01',NULL,25)
  THEN RAISE EXCEPTION 'Work retry returned different ID'; END IF;
  BEGIN
    PERFORM public.platform_create_work('create-1','Different job','2026-12-01',NULL,25);
    RAISE EXCEPTION 'Changed replay accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  PERFORM public.platform_set_work_date('date-1',id,'2026-12-01','worked',8);
  SELECT * INTO credential FROM public.platform_grant_solution('Regression solution',ARRAY['work:read','financials:read','payments:write']);
  SELECT * INTO read_credential FROM public.platform_grant_solution('Read-only solution',ARRAY['work:read']);
  IF NOT EXISTS (SELECT 1 FROM public.platform_solution_list_work(credential.access_token) WHERE work_id=id) THEN
    RAISE EXCEPTION 'Work not returned';
  END IF;
  BEGIN
    PERFORM public.platform_solution_record_payment(read_credential.access_token,'payment-1',id,'2026-12-02',75);
    RAISE EXCEPTION 'Read-only grant wrote a payment';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  payment := public.platform_solution_record_payment(credential.access_token,'payment-1',id,'2026-12-02',75);
  IF payment IS DISTINCT FROM public.platform_solution_record_payment(credential.access_token,'payment-1',id,'2026-12-02',75) THEN
    RAISE EXCEPTION 'External retry returned different payment';
  END IF;
  SELECT * INTO totals FROM public.platform_solution_work_financials(credential.access_token,id);
  IF totals.remaining IS DISTINCT FROM 125 THEN RAISE EXCEPTION 'External financial reconciliation failed'; END IF;
  IF NOT public.platform_revoke_solution(credential.grant_id) THEN RAISE EXCEPTION 'Revocation failed'; END IF;
  BEGIN
    PERFORM * FROM public.platform_solution_list_work(credential.access_token);
    RAISE EXCEPTION 'Revoked grant retained access';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  SELECT * INTO totals FROM public.load_gig_earnings_summary(id);
  IF totals.gross_earned IS DISTINCT FROM 200 OR totals.total_paid IS DISTINCT FROM 75 OR totals.remaining IS DISTINCT FROM 125 THEN
    RAISE EXCEPTION 'Financial reconciliation failed: %', totals;
  END IF;
  PERFORM set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b5',true);
  BEGIN
    PERFORM public.platform_set_work_date('date-1',id,'2026-12-01','worked',8);
    RAISE EXCEPTION 'Cross-user work date accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$test$;

ROLLBACK;
