BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('90f5a030-ad7b-4992-9c33-8d3888f1a851','hosted-creator@example.invalid'),
 ('90f5a030-ad7b-4992-9c33-8d3888f1a852','hosted-recipient@example.invalid');
INSERT INTO platform.pilot_accounts VALUES
 ('90f5a030-ad7b-4992-9c33-8d3888f1a851'),
 ('90f5a030-ad7b-4992-9c33-8d3888f1a852');
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
  creator constant uuid := '90f5a030-ad7b-4992-9c33-8d3888f1a851';
  recipient constant uuid := '90f5a030-ad7b-4992-9c33-8d3888f1a852';
  draft uuid;
  installed uuid;
  link uuid;
  work uuid;
  credential record;
  reader text;
  result jsonb;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',creator::text,true);
  SELECT * INTO STRICT credential FROM public.platform_grant_solution('Builder',ARRAY['solutions:write']);
  SELECT access_token INTO STRICT reader FROM public.platform_grant_solution('Read only',ARRAY['work:read']);
  BEGIN
    PERFORM public.platform_solution_create_hosted_solution(reader,'draft','Collections','','collections');
    RAISE EXCEPTION 'Read grant drafted a solution';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  result := public.platform_solution_create_hosted_solution(credential.access_token,'draft','Collections','','collections');
  draft := (result->>'solution_id')::uuid;
  IF result IS DISTINCT FROM public.platform_solution_create_hosted_solution(credential.access_token,'draft','Collections','','collections')
    OR NOT EXISTS (SELECT FROM public.platform_list_hosted_solutions() WHERE id=draft AND share_key IS NULL)
    OR NOT EXISTS (SELECT FROM public.platform_list_solution_activity() WHERE target_id=draft AND operation='create_hosted_solution') THEN
    RAISE EXCEPTION 'Draft must be private, audited and idempotent';
  END IF;
  work := (public.platform_create_work('work','Creator job','2026-12-01',NULL,50)->>'work_id')::uuid;
  PERFORM public.platform_set_work_date('hours',work,'2026-12-01','worked',4);
  IF (public.platform_hosted_collections(draft)->0->>'remaining')::numeric IS DISTINCT FROM 200 THEN
    RAISE EXCEPTION 'Creator preview balance mismatch';
  END IF;
  link := public.platform_set_hosted_share(draft,true);
  SET LOCAL ROLE anon;
  IF public.platform_get_shared_solution(link) IS DISTINCT FROM
    '{"title":"Collections","description":"","template":"collections"}'::jsonb
    OR has_function_privilege('anon','public.platform_hosted_collections(uuid,uuid)','EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous share exposed private information';
  END IF;
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub',recipient::text,true);
  BEGIN
    PERFORM public.platform_hosted_collections(draft);
    RAISE EXCEPTION 'Recipient opened the creator preview';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  work := (public.platform_create_work('work','Recipient job','2026-12-01',NULL,25)->>'work_id')::uuid;
  PERFORM public.platform_set_work_date('hours',work,'2026-12-01','worked',4);
  installed := public.platform_install_hosted_solution(link);
  result := public.platform_hosted_collections(installed);
  IF installed IS DISTINCT FROM public.platform_install_hosted_solution(link)
    OR jsonb_array_length(result) <> 1 OR result->0->>'work_id' IS DISTINCT FROM work::text
    OR (result->0->>'remaining')::numeric IS DISTINCT FROM 100 THEN
    RAISE EXCEPTION 'Installation must show only recipient work';
  END IF;
  PERFORM set_config('request.jwt.claim.sub',creator::text,true);
  PERFORM public.platform_set_hosted_share(draft,false);
  PERFORM public.platform_revoke_solution(credential.grant_id);
  BEGIN
    PERFORM public.platform_solution_create_hosted_solution(credential.access_token,'after','Denied','','collections');
    RAISE EXCEPTION 'Revoked grant drafted a solution';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub',recipient::text,true);
  IF public.platform_get_shared_solution(link) IS NOT NULL OR public.platform_hosted_collections(installed) IS DISTINCT FROM result THEN
    RAISE EXCEPTION 'Disabling admission changed existing access';
  END IF;
  BEGIN
    PERFORM public.platform_install_hosted_solution(link);
    RAISE EXCEPTION 'Disabled link still installed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM public.platform_remove_hosted_installation(installed);
  BEGIN
    PERFORM public.platform_hosted_collections(installed);
    RAISE EXCEPTION 'Removed installation returned balances';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  IF (public.platform_list_outstanding_work()->0->>'remaining')::numeric IS DISTINCT FROM 100 THEN
    RAISE EXCEPTION 'Removing the installation altered financial data';
  END IF;
END
$test$;
ROLLBACK;
