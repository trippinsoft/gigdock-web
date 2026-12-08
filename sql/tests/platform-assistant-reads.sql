BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('82cdb826-3cfb-4a65-8a20-c2582c933901','assistant-read@example.invalid'),
 ('82cdb826-3cfb-4a65-8a20-c2582c933902','assistant-other@example.invalid');
INSERT INTO platform.pilot_accounts(user_id) VALUES
 ('82cdb826-3cfb-4a65-8a20-c2582c933901'),('82cdb826-3cfb-4a65-8a20-c2582c933902');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','82cdb826-3cfb-4a65-8a20-c2582c933901',true);
DO $test$
DECLARE work uuid; t text; summary jsonb; company jsonb; gig jsonb; gigs jsonb; due jsonb;
BEGIN
  work := (public.platform_create_work('assistant-work','Assistant Test Company','2026-12-01',NULL,50)->>'work_id')::uuid;
  PERFORM public.platform_set_work_date('assistant-hours',work,'2026-12-01','worked',4);
  PERFORM public.platform_record_payment('assistant-payment',work,'2026-12-02',75);
  SELECT token INTO t FROM public.mcp_create_token('Assistant parity');
  summary := public.platform_assistant_read('get_earnings','2026-12-01','2026-12-31');
  company := public.platform_assistant_read('get_earnings_by_company',p_company=>'Test Company');
  gig := public.platform_assistant_read('get_gig_financials',p_gig_id=>work);
  gigs := public.platform_assistant_read('list_gigs',p_filter=>'payments_due',p_search=>'Test Company');
  due := public.platform_assistant_read('get_outstanding');
  IF (summary->>'gross_earned')::numeric IS DISTINCT FROM 200
    OR (company->>'gross_earned')::numeric IS DISTINCT FROM 200
    OR (gig->'dates'->0->>'earned')::numeric IS DISTINCT FROM 200
    OR (gigs->'gigs'->0->>'id')::uuid IS DISTINCT FROM work
    OR (due->>'outstanding')::numeric IS DISTINCT FROM 125 THEN
    RAISE EXCEPTION 'Assistant financial reads did not reconcile: %, %, %, %, %',summary,company,gig,gigs,due;
  END IF;
  SET LOCAL ROLE service_role;
  PERFORM set_config('request.jwt.claim.sub','',true);
  IF summary IS DISTINCT FROM public.mcp_get_earnings(t,'2026-12-01','2026-12-31')
    OR company IS DISTINCT FROM public.mcp_get_earnings_by_company(t,'Test Company')
    OR gig IS DISTINCT FROM public.mcp_get_gig_financials(t,work)
    OR gigs IS DISTINCT FROM public.mcp_list_gigs(t,'payments_due','Test Company')
    OR due IS DISTINCT FROM public.mcp_get_outstanding(t) THEN
    RAISE EXCEPTION 'Assistant and MCP responses diverged';
  END IF;
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub','82cdb826-3cfb-4a65-8a20-c2582c933902',true);
  IF public.platform_assistant_read('get_gig_financials',p_gig_id=>work)->>'error' IS DISTINCT FROM 'gig_not_found' THEN
    RAISE EXCEPTION 'Assistant disclosed work across accounts';
  END IF;
  IF has_function_privilege('anon','public.platform_assistant_read(text,date,date,text,uuid,text,text)','EXECUTE')
    OR has_function_privilege('authenticated','public.mcp_get_earnings(text,date,date)','EXECUTE') THEN
    RAISE EXCEPTION 'Assistant changed public or MCP access';
  END IF;
END
$test$;
ROLLBACK;
