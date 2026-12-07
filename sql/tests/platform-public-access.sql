BEGIN;

DO $test$
DECLARE uri text;
BEGIN
  FOREACH uri IN ARRAY ARRAY['https://example.org/callback?a=%20', 'http://localhost:3000/callback', 'http://127.0.0.1:3000/cb', 'http://[::1]:32000/cb'] LOOP
    IF platform.oauth_redirect_host(uri) IS NULL THEN RAISE EXCEPTION 'Valid redirect rejected: %', uri; END IF;
  END LOOP;
  FOREACH uri IN ARRAY ARRAY['http://example.org/cb', 'https://example.org:70000/cb', 'https://example.org/cb#fragment', 'https://example.org/cb%ab%', 'https://user@example.org/cb', 'https://-bad.example.org/cb', 'https://example.org/a b', 'http://localhost.example.test/cb', 'http://127.0.0.10/cb'] LOOP
    IF platform.oauth_redirect_host(uri) IS NOT NULL THEN RAISE EXCEPTION 'Invalid redirect accepted'; END IF;
  END LOOP;
  IF has_function_privilege('anon', 'public.load_community_ranges()', 'EXECUTE') THEN RAISE EXCEPTION 'Anon aggregate access'; END IF;
  PERFORM * FROM public.load_community_ranges();
  PERFORM public.oauth_register_client('Platform regression', ARRAY['http://[::1]:32000/callback']);
END
$test$;

ROLLBACK;
