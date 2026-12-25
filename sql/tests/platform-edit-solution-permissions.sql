BEGIN;
DO $test$
DECLARE
  a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); gid uuid; t text; expiry timestamptz;
  initial text[]:=ARRAY['work:read'];
  changed text[]:=ARRAY['work:read','locations:read','locations:write'];
BEGIN
  INSERT INTO auth.users(id,email) VALUES(a,a||'@example.invalid'),(b,b||'@example.invalid');
  INSERT INTO platform.pilot_accounts(user_id) VALUES(a),(b);
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SELECT grant_id, access_token, expires_at INTO gid,t,expiry FROM public.platform_grant_solution('Test',initial);
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  IF public.platform_edit_solution_permissions(gid,initial,changed) THEN RAISE EXCEPTION 'foreign edit'; END IF;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  IF NOT public.platform_edit_solution_permissions(gid,initial,changed) THEN RAISE EXCEPTION 'edit failed'; END IF;
  IF public.platform_solution_scopes(t) IS DISTINCT FROM changed THEN RAISE EXCEPTION 'token failed'; END IF;
  PERFORM platform.authorize_solution(t,'locations:read');
  PERFORM platform.authorize_solution(t,'locations:write');
  IF public.platform_edit_solution_permissions(gid,initial,initial) THEN RAISE EXCEPTION 'stale'; END IF;
  BEGIN
    PERFORM public.platform_edit_solution_permissions(gid,changed,ARRAY['bad']);
    RAISE EXCEPTION 'invalid scope';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  IF NOT public.platform_edit_solution_permissions(gid,changed,initial) THEN RAISE EXCEPTION 'remove'; END IF;
  BEGIN
    PERFORM platform.authorize_solution(t,'locations:read');
    RAISE EXCEPTION 'still allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  IF NOT EXISTS (SELECT FROM platform.solution_grants WHERE id=gid AND expires_at=expiry) THEN RAISE EXCEPTION 'expiry'; END IF;
  PERFORM public.platform_revoke_solution(gid);
  IF public.platform_edit_solution_permissions(gid,initial,changed) THEN RAISE EXCEPTION 'revoked'; END IF;
END $test$;
SELECT 'passed' AS checks;
ROLLBACK;